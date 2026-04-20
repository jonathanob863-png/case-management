/**
 * RSS Feed Ingestion — Background Job
 * Polls configured RSS/Atom feeds and creates RAZOR OSINT entries automatically.
 * AI-classifies severity for each new article.
 *
 * Uses the shared connection pool (rawQuery/rawExecute) for reliability.
 */
import Parser from "rss-parser";
import { rawQuery, rawExecute } from "./rawDb";
import { safeLLM } from "./llmCircuitBreaker";
import { isFeedSuspended, recordFeedSuccess, recordFeedFailure } from "./rssCircuitBreaker";
import { AWESOME_RSS_FEEDS } from "./awesomeRssFeeds";
import { classifyOsintEntry, persistClassification } from "./services/osintClassifier";
import { evaluateAndEscalate } from "./services/autoEscalation";
import { logger, rssLog } from "./logger";

const parser = new Parser({ timeout: 10000, maxRedirects: 5 });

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
    const resp = await safeLLM({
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
  let processed = 0;
  let created = 0;
  let errors = 0;

  // Get all active feed sources from DB
  // Select feeds that are due for polling based on their adaptive interval
  // Falls back to fetch_interval_mins if adaptive_interval_mins is not yet set
  const rows = await rawQuery(
    `SELECT * FROM rss_feed_sources WHERE is_active = 1 
     AND (last_polled_at IS NULL 
       OR TIMESTAMPDIFF(MINUTE, last_polled_at, NOW()) >= COALESCE(adaptive_interval_mins, fetch_interval_mins, 60))`
  ) as any[];

  for (const feed of rows) {
    try {
      const feedUrl = feed.feed_url || feed.url;
      if (!feedUrl) {
        rssLog.warn(`[RSS] Skipping feed "${feed.name}" (id=${feed.id}) — no URL configured`);
        continue;
      }

      // Circuit breaker check — skip feeds that have failed too many times
      if (isFeedSuspended(feedUrl)) {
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
          const existing = await rawQuery(
            "SELECT id FROM razor_osint_entries WHERE source_url = ? LIMIT 1",
            [sourceUrl]
          ) as any[];
          if (existing.length > 0) continue;
        }

        // AI classify severity (fast single-word classification)
        const summary = item.contentSnippet ?? item.content ?? item.summary ?? "";
        const severity = await classifySeverity(item.title, summary, feed.monitor_id);

        // Insert into RAZOR feed (tenant-scoped via feed's tenantId if available)
        const tenantId = feed.tenantId ?? 1;
        await rawExecute(
          `INSERT INTO razor_osint_entries 
           (monitor_id, title, summary, source, source_url, region, severity, category, escalated, dismissed, created_at, tenantId)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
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
            tenantId,
          ]
        );
        newCount++;
        created++;

        // ── AI Auto-Classification (category, workspace, tags) ──────────
        // Runs asynchronously after insert to avoid blocking the ingestion loop.
        // Uses the newly inserted entry's ID to persist classification results.
        try {
          const lastIdRows = await rawQuery("SELECT LAST_INSERT_ID() as id") as any[];
          const newEntryId = Number(lastIdRows?.[0]?.id);
          if (newEntryId > 0) {
            // Fire-and-forget classification — non-blocking
            classifyOsintEntry(
              item.title.slice(0, 500),
              summary.slice(0, 600),
              feed.monitor_id,
              feed.region ?? "GLOBAL",
              feed.name,
            ).then(async (classification) => {
              await persistClassification(newEntryId, classification);
              // ── Auto-Escalation Evaluation ──────────────────────
              // After classification, evaluate against escalation rules.
              // If any rule matches, the entry is auto-escalated.
              try {
                await evaluateAndEscalate(
                  newEntryId,
                  classification,
                  {
                    id: newEntryId,
                    title: (item.title ?? "").slice(0, 500),
                    summary: summary.slice(0, 600),
                    region: feed.region ?? "GLOBAL",
                    source: feed.name,
                  }
                );
              } catch (escErr) {
                rssLog.warn({ err: escErr }, `[RSS] Auto-escalation evaluation failed for entry ${newEntryId}:`);
              }
            }).catch((classErr) => {
              rssLog.warn({ err: classErr }, `[RSS] Auto-classification failed for entry ${newEntryId}:`);
            });
          }
        } catch { /* non-fatal — classification is best-effort */ }

        // Evaluate notification rules for this new RAZOR entry (non-fatal)
        try {
          const activeRules = await rawQuery(
            "SELECT id, name, trigger_type, trigger_value, notify_via_owner, created_by FROM notification_rules WHERE is_active = 1 AND trigger_type IN ('razor_severity','razor_keyword','razor_country')"
          ) as any[];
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
              await rawExecute(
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

      // Update feed source stats, adaptive polling metrics, and record success
      recordFeedSuccess(feedUrl);
      const prevPollCount = Number(feed.poll_count || 0);
      const prevAvg = Number(feed.avg_items_per_poll || 0);
      const newPollCount = prevPollCount + 1;
      // Exponential moving average of items per poll
      const newAvg = prevPollCount === 0 ? newCount : (prevAvg * 0.7 + newCount * 0.3);
      // Activity score: 0.0 (dormant) to 1.0 (very active)
      const activityScore = Math.min(1.0, Math.max(0.0, newAvg / 5));
      // Adaptive interval: active feeds poll more often (15min), dormant feeds less (240min)
      const baseInterval = Number(feed.fetch_interval_mins || 60);
      const adaptiveInterval = activityScore > 0.6
        ? Math.max(15, Math.round(baseInterval * 0.5))
        : activityScore > 0.2
          ? baseInterval
          : Math.min(240, Math.round(baseInterval * 2));

      await rawExecute(
        `UPDATE rss_feed_sources SET 
          last_polled_at = NOW(), 
          last_entry_count = ?, 
          total_entries_created = total_entries_created + ?, 
          error_count = 0, 
          last_error = NULL, 
          poll_count = ?,
          avg_items_per_poll = ?,
          activity_score = ?,
          adaptive_interval_mins = ?,
          ${newCount > 0 ? 'last_new_item_at = NOW(),' : ''}
          updated_at = NOW() 
        WHERE id = ?`,
        [items.length, newCount, newPollCount, newAvg, activityScore, adaptiveInterval, feed.id]
      );
    } catch (feedErr: any) {
      errors++;
      const feedUrl = feed.feed_url || feed.url;
      if (feedUrl) recordFeedFailure(feedUrl, String(feedErr?.message ?? "Unknown error"));
      await rawExecute(
        `UPDATE rss_feed_sources SET error_count = error_count + 1, last_error = ?, updated_at = NOW() WHERE id = ?`,
        [String(feedErr?.message ?? "Unknown error").slice(0, 500), feed.id]
      ).catch(() => {});
    }
  }

  // ── Auto-disable unhealthy feeds after polling ──────────────────────────────
  try {
    const ERROR_THRESHOLD = 5;
    const unhealthy = await rawQuery(
      `SELECT id, name, feed_url, error_count, last_error FROM rss_feed_sources
       WHERE is_active = 1 AND error_count >= ?`,
      [ERROR_THRESHOLD]
    ) as any[];

    if (unhealthy.length > 0) {
      const ids = unhealthy.map((f: any) => f.id);
      await rawExecute(
        `UPDATE rss_feed_sources SET is_active = 0, updated_at = NOW() WHERE id IN (${ids.map(() => "?").join(",")})`,
        ids
      );
      rssLog.info(`[RSS] Auto-disabled ${unhealthy.length} unhealthy feeds (threshold: ${ERROR_THRESHOLD})`);

      // Notify owner
      try {
        const { notifyOwner } = await import("./_core/notification.js");
        const feedList = unhealthy.map((f: any) => `\u2022 ${f.name} (${f.error_count} errors): ${f.last_error || "unknown"}`).join("\n");
        await notifyOwner({
          title: `\u26A0\uFE0F Feed Health Alert: ${unhealthy.length} feeds auto-disabled`,
          content: `The following feeds exceeded ${ERROR_THRESHOLD} consecutive errors and have been automatically disabled after the latest polling cycle:\n\n${feedList}\n\nReview and re-enable from Feed Health Monitor when upstream issues are resolved.`,
        });
      } catch (notifyErr) {
        rssLog.error({ err: notifyErr }, "[RSS] Failed to send health alert notification:");
      }
    }
  } catch (healthErr) {
    rssLog.error({ err: healthErr }, "[RSS] Auto-disable health check failed:");
  }

  return { processed, created, errors };
}

export async function seedDefaultFeeds(): Promise<void> {
  // Seed built-in defaults + awesome-rss-feeds (303 curated regional sources)
  const allFeeds = [...DEFAULT_RSS_FEEDS, ...AWESOME_RSS_FEEDS];
  for (const feed of allFeeds) {
    const existing = await rawQuery(
      "SELECT id FROM rss_feed_sources WHERE feed_url = ? LIMIT 1",
      [feed.feedUrl]
    ) as any[];
    if (existing.length > 0) continue;

    await rawExecute(
      `INSERT INTO rss_feed_sources (monitor_id, name, feed_url, region, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, NOW(), NOW())`,
      [feed.monitorId, feed.name, feed.feedUrl, feed.region]
    );
  }
}
