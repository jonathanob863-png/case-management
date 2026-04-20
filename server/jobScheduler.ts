/**
 * Background Job Scheduler
 *
 * Runs periodic jobs for:
 * 1. RAZOR saved searches — executes active searches on their configured cadence
 * 2. Executive Intelligence cadence — runs auto-search for exec monitoring profiles
 * 3. GDPR retention enforcement — handled by gdprNotificationJob.ts (already running)
 *
 * All jobs log to console and use notifyOwner for critical alerts.
 */
import mysql from "mysql2/promise";
import { notifyOwner } from "./_core/notification";
import { logger } from "./logger";

const DB_URL = process.env.DATABASE_URL!;

// ─── RAZOR Saved Search Runner ──────────────────────────────────────────────

interface SavedSearch {
  id: number;
  name: string;
  query_text: string;
  region: string | null;
  severity: string | null;
  monitors: string | null;
  cadence: "manual" | "hourly" | "daily" | "weekly";
  is_active: number;
  last_run_at: number | null;
}

function getCadenceMs(cadence: string): number {
  switch (cadence) {
    case "hourly":
      return 60 * 60 * 1000;
    case "daily":
      return 24 * 60 * 60 * 1000;
    case "weekly":
      return 7 * 24 * 60 * 60 * 1000;
    default:
      return Infinity; // manual — never auto-run
  }
}

async function runSavedSearches(): Promise<{
  checked: number;
  executed: number;
  matched: number;
}> {
  const conn = await mysql.createConnection(DB_URL);
  try {
    const [searches] = (await conn.execute(
      "SELECT * FROM razor_saved_searches WHERE is_active = 1 AND cadence != 'manual'"
    )) as [SavedSearch[], any];

    let executed = 0;
    let totalMatched = 0;
    const now = Date.now();

    for (const search of searches) {
      const interval = getCadenceMs(search.cadence);
      const lastRun = search.last_run_at ?? 0;

      if (now - lastRun < interval) continue; // not due yet

      // Execute the search: match query_text against existing RAZOR entries
      const queryLike = `%${search.query_text}%`;
      let sql =
        "SELECT id, title, severity FROM razor_osint_entries WHERE (title LIKE ? OR summary LIKE ?)";
      const params: any[] = [queryLike, queryLike];

      if (search.region && search.region !== "GLOBAL") {
        sql += " AND region = ?";
        params.push(search.region);
      }
      if (search.severity) {
        sql += " AND severity = ?";
        params.push(search.severity);
      }

      // Only match entries created since last run
      if (search.last_run_at) {
        sql += " AND created_at > ?";
        params.push(search.last_run_at);
      }

      sql += " ORDER BY created_at DESC LIMIT 50";

      const [matches] = (await conn.execute(sql, params)) as [any[], any];
      totalMatched += matches.length;

      // Update last_run_at and next_run_at
      const nextRun = now + interval;
      await conn.execute(
        "UPDATE razor_saved_searches SET last_run_at = ?, next_run_at = ? WHERE id = ?",
        [now, nextRun, search.id]
      );

      executed++;

      // If matches found, notify
      if (matches.length > 0) {
        const matchSummary = matches
          .slice(0, 5)
          .map(
            (m: any) =>
              `- [${m.severity?.toUpperCase()}] ${m.title}`
          )
          .join("\n");

        await notifyOwner({
          title: `RAZOR Saved Search: "${search.name}" — ${matches.length} new match${matches.length > 1 ? "es" : ""}`,
          content: `**Saved Search:** ${search.name}\n**Query:** ${search.query_text}\n**Cadence:** ${search.cadence}\n**New Matches:** ${matches.length}\n\n${matchSummary}${matches.length > 5 ? `\n\n...and ${matches.length - 5} more` : ""}`,
        });
      }

      logger.info(
        `[SavedSearch] "${search.name}" executed — ${matches.length} matches`
      );
    }

    return { checked: searches.length, executed, matched: totalMatched };
  } finally {
    await conn.end();
  }
}

// ─── Executive Intelligence Cadence Runner ──────────────────────────────────

interface ExecCadence {
  id: number;
  execId: number;
  cadenceType: string;
  isActive: number;
  autoSearchEnabled: number;
  searchKeywords: string | null;
  lastDailyRun: Date | null;
  lastWeeklyRun: Date | null;
  lastMonthlyRun: Date | null;
  lastQuarterlyRun: Date | null;
}

function isExecCadenceDue(cadence: ExecCadence): boolean {
  const now = Date.now();
  const type = cadence.cadenceType;

  if (type === "daily") {
    const last = cadence.lastDailyRun
      ? new Date(cadence.lastDailyRun).getTime()
      : 0;
    return now - last > 24 * 60 * 60 * 1000;
  }
  if (type === "weekly") {
    const last = cadence.lastWeeklyRun
      ? new Date(cadence.lastWeeklyRun).getTime()
      : 0;
    return now - last > 7 * 24 * 60 * 60 * 1000;
  }
  if (type === "monthly") {
    const last = cadence.lastMonthlyRun
      ? new Date(cadence.lastMonthlyRun).getTime()
      : 0;
    return now - last > 30 * 24 * 60 * 60 * 1000;
  }
  if (type === "quarterly") {
    const last = cadence.lastQuarterlyRun
      ? new Date(cadence.lastQuarterlyRun).getTime()
      : 0;
    return now - last > 90 * 24 * 60 * 60 * 1000;
  }
  return false;
}

async function runExecIntelCadence(): Promise<{
  checked: number;
  executed: number;
}> {
  const conn = await mysql.createConnection(DB_URL);
  try {
    const [cadences] = (await conn.execute(
      "SELECT * FROM exec_cadence_config WHERE isActive = 1"
    )) as [ExecCadence[], any];

    let executed = 0;

    for (const cadence of cadences) {
      if (!isExecCadenceDue(cadence)) continue;

      // Get exec info
      const [execs] = (await conn.execute(
        "SELECT ep.id, ep.fullName as name, ec.companyName as company FROM exec_profiles ep LEFT JOIN exec_companies ec ON ep.companyId = ec.id WHERE ep.id = ?",
        [cadence.execId]
      )) as [any[], any];

      if (execs.length === 0) continue;

      const exec = execs[0];
      const lastRunCol = `last${cadence.cadenceType.charAt(0).toUpperCase() + cadence.cadenceType.slice(1)}Run`;

      // Update last run timestamp
      await conn.execute(
        `UPDATE exec_cadence_config SET ${lastRunCol} = NOW() WHERE id = ?`,
        [cadence.id]
      );

      // If auto-search is enabled and keywords exist, run search against RAZOR
      if (cadence.autoSearchEnabled && cadence.searchKeywords) {
        const keywords = cadence.searchKeywords
          .split(",")
          .map((k) => k.trim());
        let totalHits = 0;

        for (const keyword of keywords.slice(0, 5)) {
          const [hits] = (await conn.execute(
            `SELECT COUNT(*) as cnt FROM razor_osint_entries 
             WHERE (title LIKE ? OR summary LIKE ?) 
             AND created_at > ?`,
            [
              `%${keyword}%`,
              `%${keyword}%`,
              Date.now() - getCadenceMs(cadence.cadenceType),
            ]
          )) as [any[], any];
          totalHits += hits[0].cnt;
        }

        if (totalHits > 0) {
          await notifyOwner({
            title: `Exec Intel Alert: ${exec.name} (${exec.company}) — ${totalHits} new mentions`,
            content: `**Executive:** ${exec.name}\n**Company:** ${exec.company}\n**Cadence:** ${cadence.cadenceType}\n**Keywords:** ${cadence.searchKeywords}\n**New RAZOR Mentions:** ${totalHits}\n\nReview the Executive Intelligence dashboard for details.`,
          });
        }
      }

      executed++;
      logger.info(
        `[ExecIntel] Cadence run for ${exec.name} (${cadence.cadenceType})`
      );
    }

    return { checked: cadences.length, executed };
  } finally {
    await conn.end();
  }
}

// ─── Master Scheduler ───────────────────────────────────────────────────────

export function startJobScheduler() {
  logger.info("[JobScheduler] Starting background job scheduler...");

  // RAZOR Saved Searches — check every 15 minutes
  const savedSearchInterval = setInterval(async () => {
    try {
      const result = await runSavedSearches();
      if (result.executed > 0) {
        logger.info(
          `[SavedSearch] Cycle complete — checked: ${result.checked}, executed: ${result.executed}, matched: ${result.matched}`
        );
      }
    } catch (e: any) {
      logger.error({ err: e.message }, "[SavedSearch] Error:");
    }
  }, 15 * 60 * 1000);

  // Exec Intel Cadence — check every 30 minutes
  const execIntelInterval = setInterval(async () => {
    try {
      const result = await runExecIntelCadence();
      if (result.executed > 0) {
        logger.info(
          `[ExecIntel] Cycle complete — checked: ${result.checked}, executed: ${result.executed}`
        );
      }
    } catch (e: any) {
      logger.error({ err: e.message }, "[ExecIntel] Error:");
    }
  }, 30 * 60 * 1000);

  // Run initial check after 60 seconds (let server settle)
  setTimeout(async () => {
    try {
      const ssResult = await runSavedSearches();
      logger.info(
        `[SavedSearch] Initial run — checked: ${ssResult.checked}, executed: ${ssResult.executed}, matched: ${ssResult.matched}`
      );
    } catch (e: any) {
      logger.error({ err: e.message }, "[SavedSearch] Initial run error:");
    }

    try {
      const eiResult = await runExecIntelCadence();
      logger.info(
        `[ExecIntel] Initial run — checked: ${eiResult.checked}, executed: ${eiResult.executed}`
      );
    } catch (e: any) {
      logger.error({ err: e.message }, "[ExecIntel] Initial run error:");
    }
  }, 60 * 1000);

  logger.info(
    "[JobScheduler] Scheduled: RAZOR saved searches (15m), Exec Intel cadence (30m)"
  );

  // Return cleanup function
  return () => {
    clearInterval(savedSearchInterval);
    clearInterval(execIntelInterval);
  };
}
