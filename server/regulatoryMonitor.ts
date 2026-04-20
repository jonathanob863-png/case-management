/**
 * Regulatory Change Monitor
 * Polls FATF, FCA, FinCEN, and EBA RSS/news feeds for new guidance.
 * Runs every 6 hours. On new items, uses AI to assess relevance and
 * pushes a notification to the platform owner.
 *
 * Tracked in: regulatory_monitor_state table (key/value store)
 */
import mysql from "mysql2/promise";
import { safeLLM } from "./llmCircuitBreaker";
import { notifyOwner } from "./_core/notification";
import { logger } from "./logger";

// ─── Feed definitions ────────────────────────────────────────────────────────

interface RegFeed {
  id: string;
  name: string;
  url: string;
  baseUrl: string;
}

const REG_FEEDS: RegFeed[] = [
  {
    id: "fatf",
    name: "FATF",
    url: "https://www.fatf-gafi.org/en/publications.rss",
    baseUrl: "https://www.fatf-gafi.org",
  },
  {
    id: "fca",
    name: "FCA",
    url: "https://www.fca.org.uk/news/rss.xml",
    baseUrl: "https://www.fca.org.uk",
  },
  {
    id: "fincen",
    name: "FinCEN",
    url: "https://www.fincen.gov/news/rss.xml",
    baseUrl: "https://www.fincen.gov",
  },
  {
    id: "eba",
    name: "EBA",
    url: "https://www.eba.europa.eu/rss/news",
    baseUrl: "https://www.eba.europa.eu",
  },
];

// ─── DB helpers ──────────────────────────────────────────────────────────────

async function ensureTable(conn: mysql.Connection) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS regulatory_monitor_state (
      \`key\` VARCHAR(255) PRIMARY KEY,
      \`value\` TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS regulatory_alerts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      feed_id VARCHAR(50) NOT NULL,
      feed_name VARCHAR(100) NOT NULL,
      item_title TEXT NOT NULL,
      item_url TEXT,
      item_date VARCHAR(100),
      relevance_summary TEXT,
      relevance_score INT DEFAULT 0,
      frameworks_affected TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function getLastSeen(conn: mysql.Connection, feedId: string): Promise<string | null> {
  const [rows] = await conn.execute<mysql.RowDataPacket[]>(
    "SELECT `value` FROM regulatory_monitor_state WHERE `key` = ?",
    [`last_seen_${feedId}`]
  );
  return rows[0]?.value ?? null;
}

async function setLastSeen(conn: mysql.Connection, feedId: string, value: string) {
  await conn.execute(
    "INSERT INTO regulatory_monitor_state (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = ?, updated_at = NOW()",
    [`last_seen_${feedId}`, value, value]
  );
}

// ─── RSS parser ──────────────────────────────────────────────────────────────

interface FeedItem {
  title: string;
  link: string;
  pubDate: string;
  description: string;
}

async function fetchFeedItems(feed: RegFeed): Promise<FeedItem[]> {
  try {
    const res = await fetch(feed.url, {
      headers: { "User-Agent": "TriveraCore-RegMonitor/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const xml = await res.text();

    const items: FeedItem[] = [];
    const itemMatches = Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g));
    for (const match of itemMatches) {
      const block = match[1];
      const title = (block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) ?? [])[1]?.trim() ?? "";
      const link  = (block.match(/<link[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/) ?? [])[1]?.trim() ?? "";
      const pubDate = (block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/) ?? [])[1]?.trim() ?? "";
      const desc = (block.match(/<description[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/) ?? [])[1]?.trim() ?? "";
      if (title) items.push({ title, link, pubDate, description: desc.replace(/<[^>]+>/g, "").slice(0, 500) });
    }
    return items.slice(0, 20); // Latest 20 items
  } catch {
    return [];
  }
}

// ─── AI relevance assessment ─────────────────────────────────────────────────

interface RelevanceResult {
  score: number;           // 0-100
  summary: string;
  frameworks: string[];    // e.g. ["AML", "FATF R.10", "ISO 27001"]
  actionRequired: boolean;
}

async function assessRelevance(item: FeedItem, feedName: string): Promise<RelevanceResult> {
  try {
    const resp = await safeLLM({
      messages: [
        {
          role: "system",
          content: `You are a financial compliance expert. Assess whether a regulatory news item is relevant to an organisation operating in financial services, intelligence, and compliance. 
Return JSON with: score (0-100, where 100=critical action required), summary (1-2 sentences on what changed and why it matters), frameworks (array of affected frameworks like AML, KYC, FATF, FCA, FinCEN, ISO 27001, SOX, GDPR, DORA, ITIL), actionRequired (boolean).`,
        },
        {
          role: "user",
          content: `Source: ${feedName}\nTitle: ${item.title}\nDate: ${item.pubDate}\nDescription: ${item.description}`,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "relevance",
          strict: true,
          schema: {
            type: "object",
            properties: {
              score:           { type: "integer" },
              summary:         { type: "string" },
              frameworks:      { type: "array", items: { type: "string" } },
              actionRequired:  { type: "boolean" },
            },
            required: ["score", "summary", "frameworks", "actionRequired"],
            additionalProperties: false,
          },
        },
      },
    });
    const content = resp.choices[0]?.message?.content as string;
    return JSON.parse(content) as RelevanceResult;
  } catch {
    return { score: 30, summary: item.description.slice(0, 200), frameworks: [], actionRequired: false };
  }
}

// ─── Main poll function ───────────────────────────────────────────────────────

export async function runRegulatoryMonitor(): Promise<{ checked: number; alerts: number }> {
  let conn: mysql.Connection | null = null;
  let totalAlerts = 0;
  let totalChecked = 0;

  try {
    conn = await mysql.createConnection(process.env.DATABASE_URL!);
    await ensureTable(conn);

    const newAlerts: Array<{ feedName: string; item: FeedItem; relevance: RelevanceResult }> = [];

    for (const feed of REG_FEEDS) {
      const items = await fetchFeedItems(feed);
      if (!items.length) continue;

      const lastSeen = await getLastSeen(conn, feed.id);
      const newItems = lastSeen
        ? items.filter(i => i.title !== lastSeen && i.pubDate !== lastSeen)
        : items.slice(0, 3); // First run: only check latest 3

      totalChecked += newItems.length;

      for (const item of newItems) {
        const relevance = await assessRelevance(item, feed.name);

        // Store in DB
        await conn.execute(
          `INSERT INTO regulatory_alerts (feed_id, feed_name, item_title, item_url, item_date, relevance_summary, relevance_score, frameworks_affected)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [feed.id, feed.name, item.title, item.link, item.pubDate, relevance.summary, relevance.score, relevance.frameworks.join(", ")]
        );

        if (relevance.score >= 40) {
          newAlerts.push({ feedName: feed.name, item, relevance });
          totalAlerts++;
        }
      }

      // Update last seen to the latest item's title
      if (items.length > 0) {
        await setLastSeen(conn, feed.id, items[0].title);
      }
    }

    // Send consolidated notification if there are relevant alerts
    if (newAlerts.length > 0) {
      const criticalAlerts = newAlerts.filter(a => a.relevance.score >= 70);
      const moderateAlerts = newAlerts.filter(a => a.relevance.score >= 40 && a.relevance.score < 70);

      const lines: string[] = [
        `TriveraCore Regulatory Monitor detected ${newAlerts.length} new item${newAlerts.length > 1 ? "s" : ""} requiring attention.\n`,
      ];

      if (criticalAlerts.length > 0) {
        lines.push(`🔴 CRITICAL / HIGH PRIORITY (${criticalAlerts.length}):`);
        for (const a of criticalAlerts) {
          lines.push(`• [${a.feedName}] ${a.item.title}`);
          lines.push(`  ${a.relevance.summary}`);
          if (a.relevance.frameworks.length) lines.push(`  Frameworks: ${a.relevance.frameworks.join(", ")}`);
          if (a.item.link) lines.push(`  ${a.item.link}`);
          lines.push("");
        }
      }

      if (moderateAlerts.length > 0) {
        lines.push(`🟡 MODERATE PRIORITY (${moderateAlerts.length}):`);
        for (const a of moderateAlerts) {
          lines.push(`• [${a.feedName}] ${a.item.title}`);
          lines.push(`  ${a.relevance.summary}`);
          lines.push("");
        }
      }

      await notifyOwner({
        title: `📋 Regulatory Update — ${newAlerts.length} new item${newAlerts.length > 1 ? "s" : ""} detected`,
        content: lines.join("\n"),
      });
    }

    await conn.end();
    return { checked: totalChecked, alerts: totalAlerts };
  } catch (err: any) {
    if (conn) { try { await conn.end(); } catch {} }
    logger.error({ err: err.message }, "[RegMonitor] Error:");
    return { checked: totalChecked, alerts: 0 };
  }
}

// ─── tRPC-accessible: get recent alerts ──────────────────────────────────────

export async function getRecentAlerts(limit = 50): Promise<any[]> {
  let conn: mysql.Connection | null = null;
  try {
    conn = await mysql.createConnection(process.env.DATABASE_URL!);
    await ensureTable(conn);
    const [rows] = await conn.execute<mysql.RowDataPacket[]>(
      `SELECT * FROM regulatory_alerts ORDER BY created_at DESC LIMIT ?`,
      [limit]
    );
    await conn.end();
    return rows;
  } catch {
    if (conn) { try { await conn.end(); } catch {} }
    return [];
  }
}
