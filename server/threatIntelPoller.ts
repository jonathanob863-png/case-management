/**
 * Threat Intelligence Poller
 * Polls AlienVault OTX and NIST NVD public APIs for new IOCs and CVEs.
 * Runs every 4 hours. On new items, creates threat_intel_alerts and
 * pushes a notification to the platform owner.
 *
 * Uses: threat_intel_feeds + threat_intel_alerts tables (already managed by threatIntel router)
 */
import mysql from "mysql2/promise";
import { safeLLM } from "./llmCircuitBreaker";
import { notifyOwner } from "./_core/notification";
import { logger } from "./logger";

// ─── Feed definitions ────────────────────────────────────────────────────────

interface ThreatFeed {
  id: string;       // matches feedId in threat_intel_feeds table
  name: string;
  apiUrl: string;
  parser: (data: any) => ThreatItem[];
}

interface ThreatItem {
  title: string;
  description: string;
  sourceUrl: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  indicators: string[];
  publishedAt: string;
}

// ─── OTX parser ──────────────────────────────────────────────────────────────

function parseOtxPulses(data: any): ThreatItem[] {
  if (!data?.results || !Array.isArray(data.results)) return [];
  return data.results.slice(0, 15).map((pulse: any) => {
    const indicatorCount = pulse.indicator_count ?? 0;
    let severity: ThreatItem["severity"] = "low";
    if (indicatorCount > 50) severity = "critical";
    else if (indicatorCount > 20) severity = "high";
    else if (indicatorCount > 5) severity = "medium";

    const tags: string[] = (pulse.tags ?? []).slice(0, 8);
    return {
      title: `OTX Pulse — ${(pulse.name ?? "Unknown").slice(0, 200)}`,
      description: (pulse.description ?? "").slice(0, 1000),
      sourceUrl: `https://otx.alienvault.com/pulse/${pulse.id}`,
      severity,
      indicators: [...tags, `${indicatorCount} IOCs`],
      publishedAt: pulse.created ?? new Date().toISOString(),
    };
  });
}

// ─── NVD parser ──────────────────────────────────────────────────────────────

function parseNvdCves(data: any): ThreatItem[] {
  if (!data?.vulnerabilities || !Array.isArray(data.vulnerabilities)) return [];
  return data.vulnerabilities.slice(0, 15).map((entry: any) => {
    const cve = entry.cve ?? {};
    const cveId = cve.id ?? "CVE-UNKNOWN";
    const desc = (cve.descriptions ?? []).find((d: any) => d.lang === "en")?.value ?? "";
    const metrics = cve.metrics ?? {};
    const cvssV31 = metrics.cvssMetricV31?.[0]?.cvssData;
    const cvssV2  = metrics.cvssMetricV2?.[0]?.cvssData;
    const cvssScore = cvssV31?.baseScore ?? cvssV2?.baseScore ?? 0;

    let severity: ThreatItem["severity"] = "low";
    if (cvssScore >= 9.0) severity = "critical";
    else if (cvssScore >= 7.0) severity = "high";
    else if (cvssScore >= 4.0) severity = "medium";

    const indicators = [cveId, `CVSS ${cvssScore}`];
    if (cvssV31?.attackVector) indicators.push(cvssV31.attackVector);

    return {
      title: `NVD — ${cveId} (CVSS ${cvssScore})`,
      description: desc.slice(0, 1000),
      sourceUrl: `https://nvd.nist.gov/vuln/detail/${cveId}`,
      severity,
      indicators,
      publishedAt: cve.published ?? new Date().toISOString(),
    };
  });
}

// ─── Hybrid Analysis parser ──────────────────────────────────────────────────

function parseHybridAnalysis(data: any): ThreatItem[] {
  if (!data || !Array.isArray(data)) return [];
  return data.slice(0, 15).map((sample: any) => {
    const threatScore = sample.threat_score ?? sample.av_detect ?? 0;
    let severity: ThreatItem["severity"] = "low";
    if (threatScore >= 80) severity = "critical";
    else if (threatScore >= 60) severity = "high";
    else if (threatScore >= 30) severity = "medium";

    const indicators: string[] = [];
    if (sample.sha256) indicators.push(`SHA256: ${sample.sha256.slice(0, 16)}...`);
    if (sample.type_short) indicators.push(sample.type_short);
    if (sample.verdict) indicators.push(`Verdict: ${sample.verdict}`);
    if (sample.vx_family) indicators.push(`Family: ${sample.vx_family}`);
    indicators.push(`Score: ${threatScore}/100`);

    return {
      title: `HA — ${(sample.vx_family || sample.type_short || sample.sha256?.slice(0, 16) || "Unknown sample")}`,
      description: `${sample.type_short ?? "File"} analysis: verdict=${sample.verdict ?? "unknown"}, threat_score=${threatScore}, AV detections=${sample.av_detect ?? 0}/${sample.total_signatures ?? 0}. ${sample.tags ? "Tags: " + (Array.isArray(sample.tags) ? sample.tags.join(", ") : sample.tags) : ""}`.slice(0, 1000),
      sourceUrl: sample.sha256 ? `https://hybrid-analysis.com/sample/${sample.sha256}` : "https://hybrid-analysis.com/",
      severity,
      indicators,
      publishedAt: sample.analysis_start_time ?? new Date().toISOString(),
    };
  });
}

// ─── Feed registry ───────────────────────────────────────────────────────────

const THREAT_FEEDS: ThreatFeed[] = [
  {
    id: "TIF-013",
    name: "AlienVault OTX",
    apiUrl: "https://otx.alienvault.com/api/v1/pulses/subscribed?limit=15&modified_since=",
    parser: parseOtxPulses,
  },
  {
    id: "TIF-014",
    name: "NVD (NIST)",
    apiUrl: "https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=15&pubStartDate=",
    parser: parseNvdCves,
  },
  {
    id: "TIF-015",
    name: "Hybrid Analysis",
    apiUrl: "https://hybrid-analysis.com/api/v2/feed/latest?_timestamp=",
    parser: parseHybridAnalysis,
  },
];

// ─── DB helpers ──────────────────────────────────────────────────────────────

async function getLastPolled(conn: mysql.Connection, feedId: string): Promise<string | null> {
  const [rows] = await conn.execute<mysql.RowDataPacket[]>(
    "SELECT lastPolledAt FROM threat_intel_feeds WHERE feedId = ?",
    [feedId]
  );
  const ts = rows[0]?.lastPolledAt;
  return ts ? new Date(Number(ts)).toISOString() : null;
}

async function updateFeedPolled(conn: mysql.Connection, feedId: string, alertCount: number) {
  const now = Date.now();
  await conn.execute(
    "UPDATE threat_intel_feeds SET lastPolledAt = ?, lastAlertAt = IF(? > 0, ?, lastAlertAt), alertCount = alertCount + ?, updatedAt = ? WHERE feedId = ?",
    [now, alertCount, now, alertCount, now, feedId]
  );
}

async function getFeedDbId(conn: mysql.Connection, feedId: string): Promise<number | null> {
  const [rows] = await conn.execute<mysql.RowDataPacket[]>(
    "SELECT id FROM threat_intel_feeds WHERE feedId = ?",
    [feedId]
  );
  return rows[0]?.id ?? null;
}

async function alertExists(conn: mysql.Connection, alertRef: string): Promise<boolean> {
  const [rows] = await conn.execute<mysql.RowDataPacket[]>(
    "SELECT 1 FROM threat_intel_alerts WHERE alertRef = ? LIMIT 1",
    [alertRef]
  );
  return (rows as any[]).length > 0;
}

// ─── AI severity/relevance triage ────────────────────────────────────────────

async function triageItem(item: ThreatItem, feedName: string): Promise<{ summary: string; frameworks: string[] }> {
  try {
    const resp = await safeLLM({
      messages: [
        {
          role: "system",
          content: `You are a cyber threat intelligence analyst. Given a threat item from ${feedName}, provide a concise 1-2 sentence assessment of its relevance to a financial services / intelligence organisation. Also list affected frameworks (MITRE ATT&CK, NIST CSF, ISO 27001, PCI DSS, etc). Return JSON: { "summary": "...", "frameworks": ["..."] }`,
        },
        {
          role: "user",
          content: `Title: ${item.title}\nDescription: ${item.description.slice(0, 500)}\nSeverity: ${item.severity}\nIndicators: ${item.indicators.join(", ")}`,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "threat_triage",
          strict: true,
          schema: {
            type: "object",
            properties: {
              summary: { type: "string" },
              frameworks: { type: "array", items: { type: "string" } },
            },
            required: ["summary", "frameworks"],
            additionalProperties: false,
          },
        },
      },
    });
    const content = resp.choices[0]?.message?.content as string;
    return JSON.parse(content);
  } catch {
    return { summary: item.description.slice(0, 200), frameworks: [] };
  }
}

// ─── Main poll function ──────────────────────────────────────────────────────

export async function runThreatIntelPoller(): Promise<{ checked: number; alerts: number }> {
  let conn: mysql.Connection | null = null;
  let totalAlerts = 0;
  let totalChecked = 0;

  try {
    conn = await mysql.createConnection(process.env.DATABASE_URL!);
    const newAlerts: Array<{ feedName: string; item: ThreatItem; triage: { summary: string; frameworks: string[] } }> = [];

    for (const feed of THREAT_FEEDS) {
      const dbId = await getFeedDbId(conn, feed.id);
      if (!dbId) continue; // feed not in DB yet

      const lastPolled = await getLastPolled(conn, feed.id);
      // Build date param: default to 24h ago
      const since = lastPolled
        ? lastPolled.replace(/\.\d{3}Z$/, "Z")
        : new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");

      let apiUrl = feed.apiUrl + encodeURIComponent(since);

      let data: any;
      try {
        const res = await fetch(apiUrl, {
          headers: {
            "User-Agent": "TriveraCore-ThreatIntelPoller/1.0",
            "Accept": "application/json",
          },
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) {
          logger.info(`[ThreatIntelPoller] ${feed.name} HTTP ${res.status}`);
          continue;
        }
        data = await res.json();
      } catch (fetchErr: any) {
        logger.info(`[ThreatIntelPoller] ${feed.name} fetch error: ${fetchErr?.message}`);
        continue;
      }

      const items = feed.parser(data);
      totalChecked += items.length;

      let feedAlertCount = 0;
      for (const item of items) {
        // Generate a deterministic alertRef from title hash
        const alertRef = `TIA-AUTO-${feed.id}-${simpleHash(item.title)}`;
        if (await alertExists(conn, alertRef)) continue;

        const triage = await triageItem(item, feed.name);
        const now = Date.now();

        await conn.execute(
          `INSERT IGNORE INTO threat_intel_alerts (alertRef, feedId, severity, title, summary, frameworks, indicators, sourceUrl, status, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?)`,
          [alertRef, dbId, item.severity, item.title, triage.summary, JSON.stringify(triage.frameworks), JSON.stringify(item.indicators), item.sourceUrl, now, now]
        );

        if (item.severity === "high" || item.severity === "critical") {
          newAlerts.push({ feedName: feed.name, item, triage });
        }
        feedAlertCount++;
        totalAlerts++;
      }

      await updateFeedPolled(conn, feed.id, feedAlertCount);
    }

    // Send consolidated notification for high/critical alerts
    if (newAlerts.length > 0) {
      const lines: string[] = [
        `TriveraCore Threat Intel Poller detected ${newAlerts.length} high/critical item${newAlerts.length > 1 ? "s" : ""} requiring attention.\n`,
      ];

      for (const a of newAlerts) {
        const icon = a.item.severity === "critical" ? "🔴" : "🟠";
        lines.push(`${icon} [${a.feedName}] ${a.item.title}`);
        lines.push(`  ${a.triage.summary}`);
        if (a.triage.frameworks.length) lines.push(`  Frameworks: ${a.triage.frameworks.join(", ")}`);
        if (a.item.sourceUrl) lines.push(`  ${a.item.sourceUrl}`);
        lines.push("");
      }

      await notifyOwner({
        title: `🛡️ Threat Intel — ${newAlerts.length} new high/critical alert${newAlerts.length > 1 ? "s" : ""}`,
        content: lines.join("\n"),
      });
    }

    await conn.end();
    return { checked: totalChecked, alerts: totalAlerts };
  } catch (err: any) {
    if (conn) { try { await conn.end(); } catch {} }
    logger.error({ err: err.message }, "[ThreatIntelPoller] Error:");
    return { checked: totalChecked, alerts: 0 };
  }
}

// ─── Utility ─────────────────────────────────────────────────────────────────

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + ch;
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}
