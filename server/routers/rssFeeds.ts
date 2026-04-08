/**
 * RSS Feed Sources Router — manage feed sources, health monitoring, and OPML import
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { getFeedCircuitStatus, resetAllCircuits } from "../rssCircuitBreaker";

export const rssFeedsRouter = router({
  // List all feed sources
  list: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      "SELECT * FROM rss_feed_sources ORDER BY monitor_id, name"
    ) as any[];
    return rows;
  }),

  // Add a new feed source
  create: protectedProcedure
    .input(z.object({
      monitorId: z.string().max(1024),
      name: z.string().min(1),
      feedUrl: z.string().url(),
      region: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        "INSERT INTO rss_feed_sources (monitor_id, name, feed_url, region, is_active, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, NOW(), NOW())",
        [input.monitorId, input.name, input.feedUrl, input.region ?? "GLOBAL", ctx.user.id]
      );
      return { success: true };
    }),

  // Toggle active status
  toggle: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input }) => {
      await rawExecute(
        "UPDATE rss_feed_sources SET is_active = ?, updated_at = NOW() WHERE id = ?",
        [input.isActive ? 1 : 0, input.id]
      );
      return { success: true };
    }),

  // Delete a feed source
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("DELETE FROM rss_feed_sources WHERE id = ?", [input.id]);
      return { success: true };
    }),

  // Manually trigger a poll
  pollNow: protectedProcedure.mutation(async () => {
    const { pollRssFeeds } = await import("../rssIngestion.js");
    const result = await pollRssFeeds();
    return result;
  }),

  // ═══ FEED HEALTH MONITOR ═══════════════════════════════════════════════════
  // Returns combined DB stats + in-memory circuit breaker diagnostics for every feed
  healthStatus: protectedProcedure.query(async () => {
    // DB-level stats: last_polled_at, error_count, last_error, total_entries_created
    const dbFeeds = await rawQuery(
      `SELECT id, name, feed_url, monitor_id, region, is_active,
              last_polled_at, error_count, last_error, total_entries_created, last_entry_count
       FROM rss_feed_sources ORDER BY error_count DESC, name`
    ) as any[];

    // In-memory circuit breaker status
    const circuitStates = getFeedCircuitStatus();
    const circuitMap = new Map(circuitStates.map(s => [s.feedUrl, s]));

    const now = Date.now();
    const STALE_THRESHOLD_MS = 6 * 60 * 60 * 1000; // 6 hours — feed should poll every 4h

    const enriched = dbFeeds.map((feed: any) => {
      const circuit = circuitMap.get(feed.feed_url);
      const lastPolled = feed.last_polled_at ? new Date(feed.last_polled_at).getTime() : 0;
      const isStale = lastPolled > 0 && (now - lastPolled) > STALE_THRESHOLD_MS;
      const isSuspended = circuit?.isSuspended ?? false;

      let healthStatus: "healthy" | "warning" | "error" | "stale" | "disabled" = "healthy";
      if (!feed.is_active) healthStatus = "disabled";
      else if (isSuspended) healthStatus = "error";
      else if ((feed.error_count || 0) >= 3) healthStatus = "error";
      else if (isStale) healthStatus = "stale";
      else if ((feed.error_count || 0) > 0) healthStatus = "warning";

      return {
        id: feed.id,
        name: feed.name,
        feedUrl: feed.feed_url,
        monitorId: feed.monitor_id,
        region: feed.region,
        isActive: !!feed.is_active,
        lastPolledAt: feed.last_polled_at,
        errorCount: feed.error_count || 0,
        lastError: feed.last_error || null,
        totalEntriesCreated: feed.total_entries_created || 0,
        lastEntryCount: feed.last_entry_count || 0,
        isSuspended,
        isStale,
        cooldownRemainingMs: circuit?.cooldownRemainingMs ?? 0,
        consecutiveFailures: circuit?.consecutiveFailures ?? 0,
        healthStatus,
      };
    });

    // Summary counts
    const summary = {
      total: enriched.length,
      healthy: enriched.filter(f => f.healthStatus === "healthy").length,
      warning: enriched.filter(f => f.healthStatus === "warning").length,
      error: enriched.filter(f => f.healthStatus === "error").length,
      stale: enriched.filter(f => f.healthStatus === "stale").length,
      disabled: enriched.filter(f => f.healthStatus === "disabled").length,
    };

    return { feeds: enriched, summary };
  }),

  // Auto-disable feeds with persistent errors (>= threshold) and notify owner
  autoDisableUnhealthy: protectedProcedure
    .input(z.object({ errorThreshold: z.number().min(1).default(5) }))
    .mutation(async ({ input }) => {
      // Find active feeds with error_count >= threshold
      const unhealthy = await rawQuery(
        `SELECT id, name, feed_url, error_count, last_error FROM rss_feed_sources
         WHERE is_active = 1 AND error_count >= ?`,
        [input.errorThreshold]
      ) as any[];

      if (unhealthy.length === 0) return { disabled: 0, feeds: [] };

      // Disable them
      const ids = unhealthy.map((f: any) => f.id);
      await rawExecute(
        `UPDATE rss_feed_sources SET is_active = 0, updated_at = NOW() WHERE id IN (${ids.map(() => "?").join(",")})`,
        ids
      );

      // Notify owner
      try {
        const { notifyOwner } = await import("../_core/notification.js");
        const feedList = unhealthy.map((f: any) => `• ${f.name} (${f.error_count} errors): ${f.last_error || "unknown"}`).join("\n");
        await notifyOwner({
          title: `Feed Health Alert: ${unhealthy.length} feeds auto-disabled`,
          content: `The following feeds exceeded the error threshold (${input.errorThreshold}) and have been automatically disabled:\n\n${feedList}\n\nReview and re-enable from Feed Health Monitor when the upstream issues are resolved.`,
        });
      } catch (e) {
        console.error("[FeedHealth] Failed to notify owner:", e);
      }

      return { disabled: unhealthy.length, feeds: unhealthy.map((f: any) => ({ id: f.id, name: f.name, errorCount: f.error_count })) };
    }),

  // Reset circuit breakers (admin action)
  resetCircuitBreakers: protectedProcedure.mutation(async () => {
    resetAllCircuits();
    // Also reset error_count in DB for all feeds
    await rawExecute("UPDATE rss_feed_sources SET error_count = 0, last_error = NULL, updated_at = NOW() WHERE error_count > 0");
    return { success: true };
  }),

  // Re-enable a single disabled feed
  reenable: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(
        "UPDATE rss_feed_sources SET is_active = 1, error_count = 0, last_error = NULL, updated_at = NOW() WHERE id = ?",
        [input.id]
      );
      return { success: true };
    }),

  // ═══ BULK OPML IMPORT ═══════════════════════════════════════════════════════
  // Parse OPML XML and return preview of feeds found
  previewOpml: protectedProcedure
    .input(z.object({ opmlContent: z.string().min(10) }))
    .mutation(async ({ input }) => {
      const feeds = parseOpmlContent(input.opmlContent);
      // Check which already exist
      const existingRows = await rawQuery("SELECT feed_url FROM rss_feed_sources") as any[];
      const existingUrls = new Set(existingRows.map((r: any) => r.feed_url));
      const enriched = feeds.map(f => ({
        ...f,
        alreadyExists: existingUrls.has(f.feedUrl),
      }));
      return {
        total: enriched.length,
        newFeeds: enriched.filter(f => !f.alreadyExists).length,
        duplicates: enriched.filter(f => f.alreadyExists).length,
        feeds: enriched,
      };
    }),

  // ═══ LLM AUTO-CATEGORISATION ═══════════════════════════════════════════════
  // Use LLM to auto-detect the best monitor + region for a batch of feeds
  autoCategorise: protectedProcedure
    .input(z.object({
      feeds: z.array(z.object({
        name: z.string(),
        feedUrl: z.string(),
        category: z.string().optional(),
      })).max(50),
    }))
    .mutation(async ({ input }) => {
      const { invokeLLM } = await import("../_core/llm.js");

      const MONITORS = [
        { id: "elections", desc: "Elections, politics, government, legislation, policy" },
        { id: "worldleaders", desc: "World leaders, heads of state, diplomacy, summits" },
        { id: "protest", desc: "Protests, civil unrest, riots, demonstrations, activism" },
        { id: "cyber", desc: "Cybersecurity, hacking, data breaches, malware, vulnerabilities" },
        { id: "naval", desc: "Naval, maritime, shipping, ports, piracy, coast guard" },
        { id: "idc", desc: "General intelligence, defence, military, counterterrorism" },
        { id: "insider", desc: "Insider threats, corporate espionage, fraud, whistleblowers" },
      ];

      const REGIONS = ["AMER", "EMEA", "APAC", "LATAM", "GLOBAL"];

      // Batch feeds into a single LLM call for efficiency
      const feedList = input.feeds.map((f, i) => `${i + 1}. "${f.name}" (${f.category || "unknown"}) — ${f.feedUrl}`).join("\n");

      try {
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are an intelligence analyst categorising RSS feeds into monitoring categories and geographic regions.

Available monitors:\n${MONITORS.map(m => `- ${m.id}: ${m.desc}`).join("\n")}

Available regions: ${REGIONS.join(", ")}

For each feed, determine the best monitor and region based on the feed name, URL, and category. If unsure, default to monitor "idc" and region "GLOBAL".`
            },
            {
              role: "user",
              content: `Categorise these ${input.feeds.length} feeds:\n\n${feedList}`
            }
          ],
          response_format: {
            type: "json_schema" as const,
            json_schema: {
              name: "feed_categorisation",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  feeds: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        index: { type: "integer", description: "1-based index of the feed" },
                        monitorId: { type: "string", description: "Best matching monitor ID" },
                        region: { type: "string", description: "Best matching region code" },
                        confidence: { type: "string", enum: ["high", "medium", "low"], description: "Confidence level" },
                      },
                      required: ["index", "monitorId", "region", "confidence"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["feeds"],
                additionalProperties: false,
              },
            },
          },
        });

        const rawContent = response.choices?.[0]?.message?.content;
        const content = typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent);
        if (!content) return { results: input.feeds.map((f, i) => ({ index: i, name: f.name, monitorId: "idc", region: "GLOBAL", confidence: "low" as const })) };

        const parsed = JSON.parse(content) as { feeds: { index: number; monitorId: string; region: string; confidence: string }[] };

        // Map back to input feeds with validation
        const validMonitorIds = new Set(MONITORS.map(m => m.id));
        const validRegions = new Set(REGIONS);

        const results = input.feeds.map((f, i) => {
          const match = parsed.feeds.find(r => r.index === i + 1);
          return {
            index: i,
            name: f.name,
            feedUrl: f.feedUrl,
            monitorId: match && validMonitorIds.has(match.monitorId) ? match.monitorId : "idc",
            region: match && validRegions.has(match.region) ? match.region : "GLOBAL",
            confidence: (match?.confidence || "low") as "high" | "medium" | "low",
          };
        });

        return { results };
      } catch (err) {
        console.error("[AutoCategorise] LLM error:", err);
        // Fallback: return defaults
        return {
          results: input.feeds.map((f, i) => ({
            index: i,
            name: f.name,
            feedUrl: f.feedUrl,
            monitorId: "idc",
            region: "GLOBAL",
            confidence: "low" as const,
          })),
        };
      }
    }),

  // Import selected feeds from OPML preview
  importOpml: protectedProcedure
    .input(z.object({
      feeds: z.array(z.object({
        name: z.string(),
        feedUrl: z.string(),
        monitorId: z.string().default("idc"),
        region: z.string().default("GLOBAL"),
      })),
    }))
    .mutation(async ({ input, ctx }) => {
      let imported = 0;
      let skipped = 0;
      for (const feed of input.feeds) {
        try {
          await rawExecute(
            `INSERT IGNORE INTO rss_feed_sources (monitor_id, name, feed_url, region, is_active, created_by, created_at, updated_at)
             VALUES (?, ?, ?, ?, 1, ?, NOW(), NOW())`,
            [feed.monitorId, feed.name, feed.feedUrl, feed.region, ctx.user.id]
          );
          imported++;
        } catch {
          skipped++;
        }
      }
      return { imported, skipped, total: input.feeds.length };
    }),

  // ── Feed Deduplication Detection ───────────────────────────────────────────
  detectDuplicates: protectedProcedure.query(async () => {
    // Find feeds that share the same domain across different monitors
    const allFeeds = await rawQuery(
      "SELECT id, monitor_id, name, feed_url, region, is_active FROM rss_feed_sources ORDER BY monitor_id, name"
    ) as any[];

    // Extract domain from feed URL
    const extractDomain = (url: string): string => {
      try {
        return new URL(url).hostname.replace(/^www\./, "");
      } catch {
        return url;
      }
    };

    // Group by domain
    const domainMap = new Map<string, any[]>();
    for (const feed of allFeeds) {
      const domain = extractDomain(feed.feed_url);
      if (!domainMap.has(domain)) domainMap.set(domain, []);
      domainMap.get(domain)!.push({ ...feed, domain });
    }

    // Find duplicates (same domain appearing in 2+ monitors)
    const crossMonitorDupes: { domain: string; feeds: any[]; monitorCount: number }[] = [];
    const exactUrlDupes: { url: string; feeds: any[] }[] = [];

    // Exact URL duplicates
    const urlMap = new Map<string, any[]>();
    for (const feed of allFeeds) {
      const norm = feed.feed_url.replace(/\/+$/, "").toLowerCase();
      if (!urlMap.has(norm)) urlMap.set(norm, []);
      urlMap.get(norm)!.push(feed);
    }
    for (const [url, feeds] of urlMap) {
      if (feeds.length > 1) {
        exactUrlDupes.push({ url, feeds });
      }
    }

    // Cross-monitor domain duplicates
    for (const [domain, feeds] of domainMap) {
      const monitors = new Set(feeds.map((f: any) => f.monitor_id));
      if (monitors.size > 1) {
        crossMonitorDupes.push({
          domain,
          feeds,
          monitorCount: monitors.size,
        });
      }
    }

    // Sort by most duplicated first
    crossMonitorDupes.sort((a, b) => b.monitorCount - a.monitorCount);
    exactUrlDupes.sort((a, b) => b.feeds.length - a.feeds.length);

    return {
      totalFeeds: allFeeds.length,
      uniqueDomains: domainMap.size,
      crossMonitorDuplicates: crossMonitorDupes,
      exactUrlDuplicates: exactUrlDupes,
      duplicateCount: crossMonitorDupes.length + exactUrlDupes.length,
      savingsEstimate: exactUrlDupes.reduce((sum, d) => sum + d.feeds.length - 1, 0),
    };
  }),

  // Remove a duplicate feed by ID
  removeDuplicate: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("DELETE FROM rss_feed_sources WHERE id = ?", [input.id]);
      return { success: true };
    }),
});

// ── OPML Parser Helper ──────────────────────────────────────────────────────
function parseOpmlContent(xml: string): { name: string; feedUrl: string; category: string }[] {
  const feeds: { name: string; feedUrl: string; category: string }[] = [];
  // Match <outline> elements with xmlUrl attribute (RSS feeds)
  const outlineRegex = /<outline[^>]*\bxmlUrl\s*=\s*"([^"]+)"[^>]*/gi;
  let match;
  while ((match = outlineRegex.exec(xml)) !== null) {
    const fullTag = match[0];
    const feedUrl = match[1];
    // Extract title/text
    const titleMatch = fullTag.match(/\btitle\s*=\s*"([^"]+)"/i) || fullTag.match(/\btext\s*=\s*"([^"]+)"/i);
    const name = titleMatch ? decodeXmlEntities(titleMatch[1]) : new URL(feedUrl).hostname;
    // Try to extract category from parent outline
    const categoryMatch = fullTag.match(/\bcategory\s*=\s*"([^"]+)"/i);
    const category = categoryMatch ? categoryMatch[1] : "Uncategorized";
    if (feedUrl.startsWith("http")) {
      feeds.push({ name, feedUrl, category });
    }
  }
  return feeds;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
