/**
 * RSS Feed Ingestion — Background Job
 * Polls configured RSS/Atom feeds and creates RAZOR OSINT entries automatically.
 * AI-classifies severity for each new article.
 */
import Parser from "rss-parser";
import mysql from "mysql2/promise";
import { invokeLLM } from "./_core/llm";

const parser = new Parser({ timeout: 10000, maxRedirects: 5 });

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

// Default RSS feeds seeded per monitor category
export const DEFAULT_RSS_FEEDS: Array<{
  monitorId: string;
  name: string;
  feedUrl: string;
  region: string;
}> = [
  // Global threat intel
  { monitorId: "cyber", name: "Krebs on Security", feedUrl: "https://krebsonsecurity.com/feed/", region: "GLOBAL" },
  { monitorId: "cyber", name: "The Hacker News", feedUrl: "https://feeds.feedburner.com/TheHackersNews", region: "GLOBAL" },
  { monitorId: "cyber", name: "Bleeping Computer", feedUrl: "https://www.bleepingcomputer.com/feed/", region: "GLOBAL" },
  // Protest / civil unrest
  { monitorId: "protest", name: "BBC World News", feedUrl: "https://feeds.bbci.co.uk/news/world/rss.xml", region: "GLOBAL" },
  { monitorId: "protest", name: "DW News", feedUrl: "https://rss.dw.com/rdf/rss-en-world", region: "GLOBAL" },
  // Geopolitical
  { monitorId: "worldleaders", name: "Al Jazeera", feedUrl: "https://www.aljazeera.com/xml/rss/all.xml", region: "GLOBAL" },
  { monitorId: "elections", name: "EUobserver", feedUrl: "https://euobserver.com/rss", region: "EMEA" },
  // Maritime / naval
  { monitorId: "naval", name: "Naval Today", feedUrl: "https://navaltoday.com/feed/", region: "APAC" },
  // Infrastructure / IDC
  { monitorId: "idc", name: "Data Center Dynamics", feedUrl: "https://www.datacenterdynamics.com/en/rss/", region: "GLOBAL" },
  // Insider threat
  { monitorId: "insider", name: "Dark Reading", feedUrl: "https://www.darkreading.com/rss.xml", region: "GLOBAL" },
];

async function classifySeverity(title: string, summary: string, monitorId: string): Promise<string> {
  try {
    const resp = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `You are a security intelligence analyst. Classify the severity of this news article for a ${monitorId} monitor. Reply with ONLY one word: low, medium, high, or critical. Base your decision on: potential impact, immediacy of threat, and relevance to corporate security operations.`,
        },
        { role: "user", content: `Title: ${title}\n\nSummary: ${summary?.slice(0, 400) ?? "No summary"}` },
      ],
    });
    const raw = String(resp.choices?.[0]?.message?.content ?? "").trim().toLowerCase();
    if (["low", "medium", "high", "critical"].includes(raw)) return raw;
    return "medium";
  } catch {
    return "medium";
  }
}

export async function pollRssFeeds(): Promise<{ processed: number; created: number; errors: number }> {
  const conn = await getRawConn();
  let processed = 0;
  let created = 0;
  let errors = 0;

  try {
    // Get all active feed sources from DB
    const [rows] = await conn.execute(
      "SELECT * FROM rss_feed_sources WHERE is_active = 1"
    ) as [any[], any];

    for (const feed of rows) {
      try {
        const feedUrl = feed.feed_url || feed.url;
        if (!feedUrl) {
          // Skip feeds with no URL configured — non-fatal, just warn
          console.warn(`[RSS] Skipping feed "${feed.name}" (id=${feed.id}) — no URL configured`);
          continue;
        }
        const feedData = await parser.parseURL(feedUrl);
        const items = feedData.items?.slice(0, 10) ?? []; // max 10 per poll
        let newCount = 0;

        for (const item of items) {
          if (!item.title) continue;
          processed++;

          // Check if already ingested (by source URL)
          const sourceUrl = item.link ?? item.guid ?? "";
          if (sourceUrl) {
            const [existing] = await conn.execute(
              "SELECT id FROM razor_osint_entries WHERE source_url = ? LIMIT 1",
              [sourceUrl]
            ) as [any[], any];
            if (existing.length > 0) continue;
          }

          // AI classify severity
          const summary = item.contentSnippet ?? item.content ?? item.summary ?? "";
          const severity = await classifySeverity(item.title, summary, feed.monitor_id);

          // Insert into RAZOR feed
          await conn.execute(
            `INSERT INTO razor_osint_entries 
             (monitor_id, title, summary, source, source_url, region, severity, category, escalated, dismissed, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
            [
              feed.monitor_id,
              item.title.slice(0, 500),
              summary.slice(0, 2000),
              feed.name,
              sourceUrl.slice(0, 1024),
              feed.region ?? "GLOBAL",
              severity,
              "RSS Ingestion",
              Date.now(),
            ]
          );
          newCount++;
          created++;

          // Evaluate notification rules for this new RAZOR entry (non-fatal)
          try {
            const [activeRules] = await conn.execute(
              "SELECT id, name, trigger_type, trigger_value, notify_via_owner, created_by FROM notification_rules WHERE is_active = 1 AND trigger_type IN ('razor_severity','razor_keyword','razor_country')"
            ) as [any[], any];
            const SEV_ORDER = ["info", "low", "medium", "high", "critical"];
            const entryTitle = item.title.slice(0, 500);
            const entryRegion = (feed.region ?? "GLOBAL").toLowerCase();
            for (const rule of activeRules) {
              let shouldFire = false;
              if (rule.trigger_type === "razor_severity" && rule.trigger_value) {
                shouldFire = SEV_ORDER.indexOf(severity) >= SEV_ORDER.indexOf(rule.trigger_value.toLowerCase());
              } else if (rule.trigger_type === "razor_keyword" && rule.trigger_value) {
                const kw = rule.trigger_value.toLowerCase();
                shouldFire = entryTitle.toLowerCase().includes(kw) || summary.toLowerCase().includes(kw);
              } else if (rule.trigger_type === "razor_country" && rule.trigger_value) {
                shouldFire = entryRegion.includes(rule.trigger_value.toLowerCase()) || entryTitle.toLowerCase().includes(rule.trigger_value.toLowerCase());
              }
              if (shouldFire) {
                await conn.execute(
                  `INSERT INTO notification_rule_logs (rule_id, event_type, event_data, fired_at) VALUES (?, ?, ?, NOW())`,
                  [rule.id, "razor_new", JSON.stringify({ title: entryTitle, severity, region: entryRegion })]
                ).catch(() => {});
                if (rule.notify_via_owner) {
                  const { notifyOwner } = await import("./_core/notification.js");
                  await notifyOwner({
                    title: `RAZOR Alert: ${rule.name}`,
                    content: `Rule "${rule.name}" fired.\nNew RAZOR entry: ${entryTitle}\nSeverity: ${severity} | Region: ${entryRegion}`,
                  }).catch(() => {});
                }
              }
            }
          } catch { /* non-fatal */ }
        }

        // Update feed source stats
        await conn.execute(
          `UPDATE rss_feed_sources SET last_polled_at = NOW(), last_entry_count = ?, total_entries_created = total_entries_created + ?, error_count = 0, last_error = NULL, updated_at = NOW() WHERE id = ?`,
          [items.length, newCount, feed.id]
        );
      } catch (feedErr: any) {
        errors++;
        await conn.execute(
          `UPDATE rss_feed_sources SET error_count = error_count + 1, last_error = ?, updated_at = NOW() WHERE id = ?`,
          [String(feedErr?.message ?? "Unknown error").slice(0, 500), feed.id]
        );
      }
    }
  } finally {
    await conn.end();
  }

  return { processed, created, errors };
}

export async function seedDefaultFeeds(): Promise<void> {
  const conn = await getRawConn();
  try {
    for (const feed of DEFAULT_RSS_FEEDS) {
      const [existing] = await conn.execute(
        "SELECT id FROM rss_feed_sources WHERE feed_url = ? LIMIT 1",
        [feed.feedUrl]  // feedUrl is from the in-memory DEFAULT_RSS_FEEDS array (camelCase OK here)
      ) as [any[], any];
      if (existing.length > 0) continue;

      await conn.execute(
        `INSERT INTO rss_feed_sources (monitor_id, name, feed_url, region, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, NOW(), NOW())`,
        [feed.monitorId, feed.name, feed.feedUrl, feed.region]
      );
    }
  } finally {
    await conn.end();
  }
}
