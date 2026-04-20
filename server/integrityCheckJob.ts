/**
 * Scheduled Daily Integrity Check Job
 *
 * Runs a configurable daily scan (default 02:00 UTC) that re-hashes all
 * evidence items and compares against stored hashes. Results are persisted
 * in integrity_check_runs and the owner is notified with a summary report.
 *
 * Uses the shared connection pool (rawQuery/rawExecute) for reliability.
 */

import { rawQuery, rawExecute } from "./rawDb";
import { notifyOwner } from "./_core/notification";
import { dispatchComplianceWebhooks } from "./routers/aiTimeline";
import crypto from "crypto";
import { logger } from "./logger";

const CHECK_INTERVAL_MS = 60 * 1000; // Check every minute if it's time to run

interface IntegrityConfig {
  enabled: boolean;
  cronHour: number;
  cronMinute: number;
  lastRunAt: string | null;
}

async function getConfig(): Promise<IntegrityConfig> {
  try {
    const rows: any[] = await rawQuery(
      `SELECT enabled, cronHour, cronMinute, lastRunAt FROM integrity_check_config ORDER BY id ASC LIMIT 1`
    );
    if (rows.length > 0) {
      return {
        enabled: !!rows[0].enabled,
        cronHour: rows[0].cronHour ?? 2,
        cronMinute: rows[0].cronMinute ?? 0,
        lastRunAt: rows[0].lastRunAt,
      };
    }
  } catch { /* table may not exist */ }
  return { enabled: true, cronHour: 2, cronMinute: 0, lastRunAt: null };
}

function computeHash(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

async function runIntegrityCheck(): Promise<void> {
  try {
    const config = await getConfig();
    if (!config.enabled) return;

    const now = new Date();
    const utcHour = now.getUTCHours();
    const utcMinute = now.getUTCMinutes();

    // Only run at the configured time (within a 1-minute window)
    if (utcHour !== config.cronHour || utcMinute !== config.cronMinute) return;

    // Prevent duplicate runs — check if we already ran today
    if (config.lastRunAt) {
      const lastRun = new Date(config.lastRunAt);
      const todayStr = now.toISOString().slice(0, 10);
      const lastRunStr = lastRun.toISOString().slice(0, 10);
      if (todayStr === lastRunStr) return; // Already ran today
    }

    logger.info("[IntegrityCheck] Starting scheduled daily integrity check...");

    // Fetch all evidence items
    const items: any[] = await rawQuery(
      `SELECT id, title, description, category, classification, registeredByName, integrityHash
       FROM evidence_chain WHERE deletedAt IS NULL`
    );

    let passed = 0;
    let failed = 0;
    let missingHash = 0;
    const tamperedIds: number[] = [];

    for (const item of items) {
      if (!item.integrityHash) {
        missingHash++;
        continue;
      }
      const payload = `${item.id}|${item.title}|${item.description || ""}|${item.category || ""}|${item.classification || ""}|${item.registeredByName || ""}`;
      const computed = computeHash(payload);
      if (computed === item.integrityHash) {
        passed++;
      } else {
        failed++;
        tamperedIds.push(item.id);
      }
    }

    const totalChecked = items.length;

    // Store the run result
    await rawExecute(
      `INSERT INTO integrity_check_runs (runType, totalChecked, passed, failed, missingHash, tamperedIds, triggeredBy, completedAt, notificationSent)
       VALUES ('scheduled', ?, ?, ?, ?, ?, 'system', NOW(), 1)`,
      [totalChecked, passed, failed, missingHash, JSON.stringify(tamperedIds)]
    );

    // Update last run timestamp
    await rawExecute(
      `UPDATE integrity_check_config SET lastRunAt = NOW() WHERE id = (SELECT id FROM (SELECT id FROM integrity_check_config ORDER BY id ASC LIMIT 1) AS t)`
    );

    // Notify owner with summary
    const statusEmoji = failed > 0 ? "🚨" : "✅";
    const summary = `${statusEmoji} **Daily Evidence Integrity Check — ${now.toISOString().slice(0, 10)}**

**Results:**
- Total items checked: ${totalChecked}
- Passed: ${passed}
- Failed (tampered): ${failed}
- Missing hash: ${missingHash}

${failed > 0 ? `**⚠️ TAMPERED ITEMS DETECTED**\nItem IDs: ${tamperedIds.slice(0, 20).join(", ")}${tamperedIds.length > 20 ? ` ...and ${tamperedIds.length - 20} more` : ""}\n\nImmediate investigation recommended.` : "All evidence items passed integrity verification. No tampering detected."}

_Automated scan — configured to run daily at ${String(config.cronHour).padStart(2, "0")}:${String(config.cronMinute).padStart(2, "0")} UTC_`;

    await notifyOwner({
      title: `${statusEmoji} Daily Integrity Check: ${failed > 0 ? `${failed} tampered items found` : "All clear"}`,
      content: summary,
    });

    logger.info(`[IntegrityCheck] Complete — checked: ${totalChecked}, passed: ${passed}, failed: ${failed}, missing: ${missingHash}`);

    // Dispatch compliance webhooks — integrity_tamper if failures detected
    if (failed > 0) {
      try {
        await dispatchComplianceWebhooks({
          eventType: "integrity_tamper",
          severity: "critical",
          title: `Integrity Tamper Detected: ${failed} evidence item(s)`,
          description: `Daily integrity check found ${failed} tampered evidence item(s) out of ${totalChecked} checked. Item IDs: ${tamperedIds.slice(0, 20).join(", ")}${tamperedIds.length > 20 ? ` ...and ${tamperedIds.length - 20} more` : ""}. Immediate investigation recommended.`,
          metadata: { totalChecked, passed, failed, missingHash, tamperedIds: tamperedIds.slice(0, 50) },
        });
      } catch { /* webhook dispatch should never block main flow */ }
    }
  } catch (err: any) {
    logger.error({ err: err.message }, "[IntegrityCheck] Scheduled check error:");
  }
}

let integrityIntervalHandle: ReturnType<typeof setInterval> | null = null;

export function startIntegrityCheckJob() {
  integrityIntervalHandle = setInterval(() => {
    runIntegrityCheck().catch((e: any) => logger.error(e));
  }, CHECK_INTERVAL_MS);

  logger.info("[IntegrityCheck] Daily integrity check scheduler started — checks every minute for configured run time");
}

export function stopIntegrityCheckJob() {
  if (integrityIntervalHandle) {
    clearInterval(integrityIntervalHandle);
    integrityIntervalHandle = null;
  }
}
