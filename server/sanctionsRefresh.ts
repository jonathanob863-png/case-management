/**
 * Sanctions List Auto-Refresh
 * Scheduled job that pulls the latest entries from public OFAC, UN, EU, and HMT
 * sanctions lists and upserts them into the sanctions_entries table.
 *
 * Schedule: daily at 02:00 UTC
 * Manual trigger: POST /api/trpc/finInvestigations.refreshSanctionsList
 */
import mysql from "mysql2/promise";
import { logSanctionsRefresh } from "./siemLogger";
import { logger } from "./logger";

interface SanctionsEntry {
  name: string;
  aliases?: string;
  nationality?: string;
  entity_type: "individual" | "entity" | "vessel" | "aircraft";
  list_name: string;
  list_id?: string;
  reason?: string;
  date_listed?: string;
  status: "active";
}

// ─── OFAC SDN List (XML → JSON via public API) ───────────────────────────────
async function fetchOFAC(): Promise<SanctionsEntry[]> {
  try {
    // OFAC publishes a JSON-formatted SDN list
    const res = await fetch(
      "https://data.treasury.gov/ofac/downloads/sdn.xml",
      { signal: AbortSignal.timeout(30_000) }
    );
    if (!res.ok) throw new Error(`OFAC HTTP ${res.status}`);
    const xml = await res.text();

    const entries: SanctionsEntry[] = [];
    // Parse sdnEntry blocks
    const entryRegex = /<sdnEntry>([\s\S]*?)<\/sdnEntry>/g;
    const nameRegex = /<lastName>(.*?)<\/lastName>/;
    const firstRegex = /<firstName>(.*?)<\/firstName>/;
    const typeRegex = /<sdnType>(.*?)<\/sdnType>/;
    const idRegex = /<uid>(.*?)<\/uid>/;
    const programRegex = /<program>(.*?)<\/program>/;
    const akaRegex = /<aka>([\s\S]*?)<\/aka>/g;
    const akaLastRegex = /<lastName>(.*?)<\/lastName>/;

    let match;
    while ((match = entryRegex.exec(xml)) !== null) {
      const block = match[1];
      const last = nameRegex.exec(block)?.[1] ?? "";
      const first = firstRegex.exec(block)?.[1] ?? "";
      const fullName = first ? `${first} ${last}`.trim() : last;
      if (!fullName) continue;

      const sdnType = typeRegex.exec(block)?.[1] ?? "Individual";
      const uid = idRegex.exec(block)?.[1];
      const program = programRegex.exec(block)?.[1] ?? "";

      // Collect AKAs
      const akas: string[] = [];
      let akaMatch;
      const akaBlock = block;
      const akaBlockRegex = /<aka>([\s\S]*?)<\/aka>/g;
      while ((akaMatch = akaBlockRegex.exec(akaBlock)) !== null) {
        const akaName = akaLastRegex.exec(akaMatch[1])?.[1];
        if (akaName) akas.push(akaName);
      }

      const entityType: SanctionsEntry["entity_type"] =
        sdnType.toLowerCase().includes("vessel") ? "vessel" :
        sdnType.toLowerCase().includes("aircraft") ? "aircraft" :
        sdnType.toLowerCase().includes("entity") ? "entity" : "individual";

      entries.push({
        name: fullName,
        aliases: akas.join("; ") || undefined,
        entity_type: entityType,
        list_name: "OFAC SDN",
        list_id: uid,
        reason: program,
        status: "active",
      });
    }
    return entries;
  } catch (err) {
    logger.error({ err: err }, "[SanctionsRefresh] OFAC fetch failed:");
    return [];
  }
}

// ─── UN Consolidated List (XML) ──────────────────────────────────────────────
async function fetchUN(): Promise<SanctionsEntry[]> {
  try {
    const res = await fetch(
      "https://scsanctions.un.org/resources/xml/en/consolidated.xml",
      { signal: AbortSignal.timeout(30_000) }
    );
    if (!res.ok) throw new Error(`UN HTTP ${res.status}`);
    const xml = await res.text();

    const entries: SanctionsEntry[] = [];
    const indivRegex = /<INDIVIDUAL>([\s\S]*?)<\/INDIVIDUAL>/g;
    const entityRegex = /<ENTITY>([\s\S]*?)<\/ENTITY>/g;
    const firstRegex = /<FIRST_NAME>(.*?)<\/FIRST_NAME>/;
    const secondRegex = /<SECOND_NAME>(.*?)<\/SECOND_NAME>/;
    const thirdRegex = /<THIRD_NAME>(.*?)<\/THIRD_NAME>/;
    const entityNameRegex = /<FIRST_NAME>(.*?)<\/FIRST_NAME>/;
    const datumIdRegex = /<DATAID>(.*?)<\/DATAID>/;
    const nationRegex = /<NATIONALITY>[\s\S]*?<VALUE>(.*?)<\/VALUE>/;
    const listedRegex = /<LISTED_ON>(.*?)<\/LISTED_ON>/;

    let m;
    while ((m = indivRegex.exec(xml)) !== null) {
      const b = m[1];
      const first = firstRegex.exec(b)?.[1] ?? "";
      const second = secondRegex.exec(b)?.[1] ?? "";
      const third = thirdRegex.exec(b)?.[1] ?? "";
      const fullName = [first, second, third].filter(Boolean).join(" ").trim();
      if (!fullName) continue;
      entries.push({
        name: fullName,
        nationality: nationRegex.exec(b)?.[1],
        entity_type: "individual",
        list_name: "UN Consolidated",
        list_id: datumIdRegex.exec(b)?.[1],
        date_listed: listedRegex.exec(b)?.[1],
        status: "active",
      });
    }
    while ((m = entityRegex.exec(xml)) !== null) {
      const b = m[1];
      const name = entityNameRegex.exec(b)?.[1] ?? "";
      if (!name) continue;
      entries.push({
        name,
        entity_type: "entity",
        list_name: "UN Consolidated",
        list_id: datumIdRegex.exec(b)?.[1],
        date_listed: listedRegex.exec(b)?.[1],
        status: "active",
      });
    }
    return entries;
  } catch (err) {
    logger.error({ err: err }, "[SanctionsRefresh] UN fetch failed:");
    return [];
  }
}

// ─── HMT UK Sanctions List (CSV) ─────────────────────────────────────────────
async function fetchHMT(): Promise<SanctionsEntry[]> {
  try {
    const res = await fetch(
      "https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/ConList.csv",
      { signal: AbortSignal.timeout(30_000) }
    );
    if (!res.ok) throw new Error(`HMT HTTP ${res.status}`);
    const csv = await res.text();
    const lines = csv.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return [];

    const delim = ",";
    const headers = lines[0].split(delim).map(h => h.trim().replace(/^"|"$/g, "").toLowerCase());
    const nameIdx = headers.findIndex(h => h.includes("name") && h.includes("6"));
    const aliasIdx = headers.findIndex(h => h.includes("alias"));
    const natIdx = headers.findIndex(h => h.includes("nationality"));
    const typeIdx = headers.findIndex(h => h.includes("group type"));
    const reasonIdx = headers.findIndex(h => h.includes("regime"));

    const entries: SanctionsEntry[] = [];
    for (let i = 1; i < Math.min(lines.length, 5000); i++) {
      const vals = lines[i].split(delim).map(v => v.trim().replace(/^"|"$/g, ""));
      const name = nameIdx >= 0 ? vals[nameIdx] : vals[0];
      if (!name || name.length < 2) continue;
      entries.push({
        name,
        aliases: aliasIdx >= 0 ? vals[aliasIdx] : undefined,
        nationality: natIdx >= 0 ? vals[natIdx] : undefined,
        entity_type: (typeIdx >= 0 && vals[typeIdx]?.toLowerCase().includes("entity")) ? "entity" : "individual",
        list_name: "HMT",
        reason: reasonIdx >= 0 ? vals[reasonIdx] : undefined,
        status: "active",
      });
    }
    return entries;
  } catch (err) {
    logger.error({ err: err }, "[SanctionsRefresh] HMT fetch failed:");
    return [];
  }
}

// ─── EU Consolidated List (XML) ──────────────────────────────────────────────
async function fetchEU(): Promise<SanctionsEntry[]> {
  try {
    const res = await fetch(
      "https://webgate.ec.europa.eu/fsd/fsf/public/files/xmlFullSanctionsList_1_1/content?token=dG9rZW4tMjAxNw",
      { signal: AbortSignal.timeout(30_000) }
    );
    if (!res.ok) throw new Error(`EU HTTP ${res.status}`);
    const xml = await res.text();

    const entries: SanctionsEntry[] = [];
    const subjectRegex = /<sanctionEntity>([\s\S]*?)<\/sanctionEntity>/g;
    const nameRegex = /<wholeName>(.*?)<\/wholeName>/;
    const typeRegex = /<subjectType>([\s\S]*?)<\/subjectType>/;
    const typeCodeRegex = /code="([^"]+)"/;
    const logNumRegex = /<logicalId>(.*?)<\/logicalId>/;
    const regDateRegex = /<regulationDate>(.*?)<\/regulationDate>/;

    let m;
    while ((m = subjectRegex.exec(xml)) !== null) {
      const b = m[1];
      const name = nameRegex.exec(b)?.[1] ?? "";
      if (!name) continue;
      const typeBlock = typeRegex.exec(b)?.[1] ?? "";
      const typeCode = typeCodeRegex.exec(typeBlock)?.[1] ?? "";
      const entityType: SanctionsEntry["entity_type"] =
        typeCode === "P" ? "individual" : typeCode === "E" ? "entity" : "individual";
      entries.push({
        name,
        entity_type: entityType,
        list_name: "EU",
        list_id: logNumRegex.exec(b)?.[1],
        date_listed: regDateRegex.exec(b)?.[1],
        status: "active",
      });
    }
    return entries;
  } catch (err) {
    logger.error({ err: err }, "[SanctionsRefresh] EU fetch failed:");
    return [];
  }
}

// ─── Main refresh function ────────────────────────────────────────────────────
export async function refreshSanctionsList(listName?: string): Promise<{
  success: boolean;
  results: Array<{ list: string; added: number; updated: number; total: number; error?: string }>;
}> {
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);
  const results: Array<{ list: string; added: number; updated: number; total: number; error?: string }> = [];
  try {
  const listsToRefresh = listName
    ? [listName]
    : ["OFAC SDN", "UN Consolidated", "HMT", "EU"];

  for (const list of listsToRefresh) {
    let entries: SanctionsEntry[] = [];
    let fetchError: string | undefined;

    try {
      if (list === "OFAC SDN") entries = await fetchOFAC();
      else if (list === "UN Consolidated") entries = await fetchUN();
      else if (list === "HMT") entries = await fetchHMT();
      else if (list === "EU") entries = await fetchEU();
    } catch (err: any) {
      fetchError = err?.message ?? String(err);
    }

    let added = 0;
    let updated = 0;

    // Capture before-count for version history
    const [[beforeRow]] = await conn.execute<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) as cnt FROM sanctions_entries WHERE list_name = ? AND status = 'active'",
      [list]
    ) as any;
    const beforeCount: number = beforeRow?.cnt ?? 0;

    if (entries.length > 0) {
      // Batch upsert in chunks of 500
      const chunkSize = 500;
      for (let i = 0; i < entries.length; i += chunkSize) {
        const chunk = entries.slice(i, i + chunkSize);
        for (const entry of chunk) {
          try {
            const [existing] = await conn.execute<mysql.RowDataPacket[]>(
              "SELECT id FROM sanctions_entries WHERE name = ? AND list_name = ? LIMIT 1",
              [entry.name, entry.list_name]
            );
            if (existing.length > 0) {
              await conn.execute(
                `UPDATE sanctions_entries SET aliases=?, nationality=?, entity_type=?, list_id=?, reason=?, date_listed=?, status=?, updated_at=NOW()
                 WHERE id=?`,
                [entry.aliases ?? null, entry.nationality ?? null, entry.entity_type, entry.list_id ?? null, entry.reason ?? null, entry.date_listed ?? null, "active", existing[0].id]
              );
              updated++;
            } else {
              await conn.execute(
                `INSERT INTO sanctions_entries (name, aliases, nationality, entity_type, list_name, list_id, reason, date_listed, status, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
                [entry.name, entry.aliases ?? null, entry.nationality ?? null, entry.entity_type, entry.list_name, entry.list_id ?? null, entry.reason ?? null, entry.date_listed ?? null, "active"]
              );
              added++;
            }
          } catch (_) { /* skip individual row errors */ }
        }
      }
    }

    // Capture after-count for version history
    const [[afterRow]] = await conn.execute<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) as cnt FROM sanctions_entries WHERE list_name = ? AND status = 'active'",
      [list]
    ) as any;
    const afterCount: number = afterRow?.cnt ?? 0;
    const netDelta = afterCount - beforeCount;

    // Log the refresh with version history
    await conn.execute(
      `INSERT INTO sanctions_refresh_log (list_name, status, records_added, records_updated, records_total, before_count, after_count, net_delta, error_message, refreshed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [list, fetchError ? "failed" : entries.length === 0 ? "partial" : "success", added, updated, entries.length, beforeCount, afterCount, netDelta, fetchError ?? null]
    );

    results.push({ list, added, updated, total: entries.length, error: fetchError });
    logger.info(`[SanctionsRefresh] ${list}: +${added} added, ${updated} updated, ${entries.length} total${fetchError ? ` (error: ${fetchError})` : ""}`);
    // SIEM: log sanctions refresh event
    logSanctionsRefresh({
      list_name: list,
      status: fetchError ? "failed" : entries.length === 0 ? "partial" : "success",
      records_added: added,
      records_updated: updated,
      records_total: entries.length,
      before_count: beforeCount,
      after_count: afterCount,
    }).catch(() => {});
  }

  return { success: results.every(r => !r.error), results };
  } finally {
    await conn.end().catch(() => {});
  }
}

// ─── Scheduler: run daily at 02:00 UTC ───────────────────────────────────────
export function startSanctionsRefreshScheduler() {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;

  const scheduleNext = () => {
    const now = new Date();
    const next2am = new Date(now);
    next2am.setUTCHours(2, 0, 0, 0);
    if (next2am <= now) next2am.setUTCDate(next2am.getUTCDate() + 1);
    const delay = next2am.getTime() - now.getTime();
    logger.info(`[SanctionsRefresh] Next refresh scheduled in ${Math.round(delay / 3600000)}h`);
    setTimeout(async () => {
      logger.info("[SanctionsRefresh] Starting daily refresh...");
      await refreshSanctionsList();
      scheduleNext();
    }, delay);
  };

  scheduleNext();
}
