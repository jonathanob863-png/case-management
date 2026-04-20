/**
 * RSS Feed Sources Router — manage feed sources, health monitoring, and OPML import
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { getFeedCircuitStatus, resetAllCircuits } from "../rssCircuitBreaker";
import { searchGNews, searchNewsData, searchGuardian } from "../services/publicApis";
import { logger } from "../logger";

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
        logger.error({ err: e }, "[FeedHealth] Failed to notify owner:");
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
        logger.error({ err: err }, "[AutoCategorise] LLM error:");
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

  // ═══ FEED QUALITY SCORING ═══════════════════════════════════════════════════
  // Rank feeds by article frequency, freshness, and error rate
  qualityScores: protectedProcedure.query(async () => {
    const feeds = await rawQuery(
      `SELECT id, name, feed_url, monitor_id, region, is_active,
              last_polled_at, error_count, total_entries_created, last_entry_count,
              created_at, updated_at
       FROM rss_feed_sources ORDER BY monitor_id, name`
    ) as any[];

    const now = Date.now();
    const scored = feeds.map((feed: any) => {
      // 1. Frequency score (0-40): based on total_entries_created relative to age
      const ageMs = now - new Date(feed.created_at || feed.updated_at || now).getTime();
      const ageDays = Math.max(ageMs / 86400000, 1);
      const entriesPerDay = (feed.total_entries_created || 0) / ageDays;
      const frequencyScore = Math.min(Math.round(entriesPerDay * 10), 40);

      // 2. Freshness score (0-30): how recently the feed was polled with results
      const lastPolled = feed.last_polled_at ? new Date(feed.last_polled_at).getTime() : 0;
      const hoursSincePolled = lastPolled > 0 ? (now - lastPolled) / 3600000 : 999;
      let freshnessScore = 0;
      if (hoursSincePolled < 6) freshnessScore = 30;
      else if (hoursSincePolled < 12) freshnessScore = 25;
      else if (hoursSincePolled < 24) freshnessScore = 20;
      else if (hoursSincePolled < 48) freshnessScore = 10;
      else if (hoursSincePolled < 168) freshnessScore = 5;

      // 3. Reliability score (0-30): inverse of error rate
      const errorCount = feed.error_count || 0;
      let reliabilityScore = 30;
      if (errorCount >= 10) reliabilityScore = 0;
      else if (errorCount >= 5) reliabilityScore = 5;
      else if (errorCount >= 3) reliabilityScore = 10;
      else if (errorCount >= 1) reliabilityScore = 20;

      const totalScore = frequencyScore + freshnessScore + reliabilityScore;

      let grade: "A" | "B" | "C" | "D" | "F" = "F";
      if (totalScore >= 80) grade = "A";
      else if (totalScore >= 60) grade = "B";
      else if (totalScore >= 40) grade = "C";
      else if (totalScore >= 20) grade = "D";

      return {
        id: feed.id,
        name: feed.name,
        feedUrl: feed.feed_url,
        monitorId: feed.monitor_id,
        region: feed.region,
        isActive: !!feed.is_active,
        totalEntriesCreated: feed.total_entries_created || 0,
        lastEntryCount: feed.last_entry_count || 0,
        errorCount,
        lastPolledAt: feed.last_polled_at,
        frequencyScore,
        freshnessScore,
        reliabilityScore,
        totalScore,
        grade,
        entriesPerDay: Math.round(entriesPerDay * 100) / 100,
        hoursSincePolled: Math.round(hoursSincePolled * 10) / 10,
      };
    });

    // Sort by total score descending
    scored.sort((a, b) => b.totalScore - a.totalScore);

    // Summary stats
    const gradeDistribution = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    scored.forEach(s => { gradeDistribution[s.grade]++; });
    const avgScore = scored.length > 0 ? Math.round(scored.reduce((sum, s) => sum + s.totalScore, 0) / scored.length) : 0;

    return {
      feeds: scored,
      summary: {
        total: scored.length,
        avgScore,
        gradeDistribution,
        topPerformers: scored.slice(0, 5).map(s => ({ name: s.name, score: s.totalScore, grade: s.grade })),
        bottomPerformers: scored.slice(-5).reverse().map(s => ({ name: s.name, score: s.totalScore, grade: s.grade })),
      },
    };
  }),

  // ═══ FEED COVERAGE HEATMAP ═══════════════════════════════════════════════════
  // Returns monitor × region matrix with article counts for the last 24h
  coverageHeatmap: protectedProcedure.query(async () => {
    const since = Date.now() - 86400000; // 24h ago

    // Get article counts grouped by monitor_id and region
    const rows = await rawQuery(
      `SELECT monitor_id, region, COUNT(*) as cnt
       FROM razor_osint_entries
       WHERE created_at > ?
       GROUP BY monitor_id, region`,
      [since]
    ) as any[];

    // Get all feed source counts per monitor × region
    const feedCounts = await rawQuery(
      `SELECT monitor_id, region, COUNT(*) as cnt
       FROM rss_feed_sources
       WHERE is_active = 1
       GROUP BY monitor_id, region`
    ) as any[];

    // Build matrix
    const MONITORS = [
      "cyber", "financial", "geopolitical", "physical",
      "insider", "reputational", "sanctions", "supply_chain", "darkweb",
      // Legacy monitor IDs from RSS seeds
      "elections", "worldleaders", "protest", "naval", "idc",
    ];
    const REGIONS = ["AMER", "EMEA", "APAC", "LATAM", "GLOBAL"];

    const articleMatrix: Record<string, Record<string, number>> = {};
    const feedMatrix: Record<string, Record<string, number>> = {};

    MONITORS.forEach(m => {
      articleMatrix[m] = {};
      feedMatrix[m] = {};
      REGIONS.forEach(r => {
        articleMatrix[m][r] = 0;
        feedMatrix[m][r] = 0;
      });
    });

    rows.forEach((r: any) => {
      if (articleMatrix[r.monitor_id]) {
        articleMatrix[r.monitor_id][r.region || "GLOBAL"] = Number(r.cnt);
      }
    });

    feedCounts.forEach((r: any) => {
      if (feedMatrix[r.monitor_id]) {
        feedMatrix[r.monitor_id][r.region || "GLOBAL"] = Number(r.cnt);
      }
    });

    // Flatten for easy consumption
    const cells: { monitorId: string; region: string; articles24h: number; feedCount: number }[] = [];
    let maxArticles = 0;
    MONITORS.forEach(m => {
      REGIONS.forEach(r => {
        const articles24h = articleMatrix[m][r];
        const feedCount = feedMatrix[m][r];
        if (articles24h > maxArticles) maxArticles = articles24h;
        cells.push({ monitorId: m, region: r, articles24h, feedCount });
      });
    });

    // Region totals
    const regionTotals: Record<string, number> = {};
    REGIONS.forEach(r => {
      regionTotals[r] = cells.filter(c => c.region === r).reduce((sum, c) => sum + c.articles24h, 0);
    });

    // Monitor totals
    const monitorTotals: Record<string, number> = {};
    MONITORS.forEach(m => {
      monitorTotals[m] = cells.filter(c => c.monitorId === m).reduce((sum, c) => sum + c.articles24h, 0);
    });

    return {
      monitors: MONITORS,
      regions: REGIONS,
      cells,
      maxArticles,
      regionTotals,
      monitorTotals,
      totalArticles24h: cells.reduce((sum, c) => sum + c.articles24h, 0),
    };
  }),

  // ═══ OPML EXPORT ═══════════════════════════════════════════════════════════
  // Export all feed sources as OPML XML
  exportOpml: protectedProcedure
    .input(z.object({
      monitorId: z.string().optional(),
      region: z.string().optional(),
      activeOnly: z.boolean().default(true),
    }))
    .query(async ({ input }) => {
      let sql = "SELECT * FROM rss_feed_sources WHERE 1=1";
      const params: any[] = [];
      if (input.activeOnly) { sql += " AND is_active = 1"; }
      if (input.monitorId) { sql += " AND monitor_id = ?"; params.push(input.monitorId); }
      if (input.region) { sql += " AND region = ?"; params.push(input.region); }
      sql += " ORDER BY monitor_id, region, name";

      const feeds = await rawQuery(sql, params) as any[];

      // Group feeds by monitor_id for OPML outline hierarchy
      const grouped = new Map<string, any[]>();
      feeds.forEach((f: any) => {
        const key = f.monitor_id || "uncategorized";
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key)!.push(f);
      });

      const now = new Date().toUTCString();
      const lines: string[] = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<opml version="2.0">',
        '  <head>',
        '    <title>TriveraCore Feed Library Export</title>',
        `    <dateCreated>${now}</dateCreated>`,
        `    <dateModified>${now}</dateModified>`,
        '    <docs>http://opml.org/spec2.opml</docs>',
        '  </head>',
        '  <body>',
      ];

      for (const [monitorId, monitorFeeds] of grouped) {
        lines.push(`    <outline text="${escapeXml(monitorId)}" title="${escapeXml(monitorId)}">`);
        for (const feed of monitorFeeds) {
          const name = escapeXml(feed.name || "Untitled");
          const url = escapeXml(feed.feed_url || "");
          const region = escapeXml(feed.region || "GLOBAL");
          lines.push(`      <outline type="rss" text="${name}" title="${name}" xmlUrl="${url}" category="${region}" />`);
        }
        lines.push('    </outline>');
      }

      lines.push('  </body>');
      lines.push('</opml>');

      return {
        opml: lines.join("\n"),
        feedCount: feeds.length,
        monitorCount: grouped.size,
      };
    }),

  // ── Feed Health Alerting ────────────────────────────────────────────────────

  // Get/update alert configuration
  alertConfigGet: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT * FROM feed_alert_config ORDER BY id DESC LIMIT 1`
    ) as any[];
    if (rows.length === 0) {
      return {
        enabled: false,
        staleThresholdHours: 24,
        errorThreshold: 3,
        qualityScoreThreshold: 40,
        notifyOnStale: true,
        notifyOnError: true,
        notifyOnQualityDrop: true,
        digestMode: "immediate" as const,
        lastDigestAt: null as number | null,
      };
    }
    const c = rows[0];
    return {
      enabled: !!c.enabled,
      staleThresholdHours: c.stale_threshold_hours ?? 24,
      errorThreshold: c.error_threshold ?? 3,
      qualityScoreThreshold: c.quality_score_threshold ?? 40,
      notifyOnStale: !!c.notify_on_stale,
      notifyOnError: !!c.notify_on_error,
      notifyOnQualityDrop: !!c.notify_on_quality_drop,
      digestMode: (c.digest_mode ?? "immediate") as "immediate" | "daily" | "weekly",
      lastDigestAt: c.last_digest_at ? Number(c.last_digest_at) : null,
    };
  }),

  alertConfigUpdate: protectedProcedure
    .input(z.object({
      enabled: z.boolean(),
      staleThresholdHours: z.number().min(1).max(168).default(24),
      errorThreshold: z.number().min(1).max(50).default(3),
      qualityScoreThreshold: z.number().min(0).max(100).default(40),
      notifyOnStale: z.boolean().default(true),
      notifyOnError: z.boolean().default(true),
      notifyOnQualityDrop: z.boolean().default(true),
      digestMode: z.enum(["immediate", "daily", "weekly"]).default("immediate"),
    }))
    .mutation(async ({ input }) => {
      // Upsert config (single row)
      await rawExecute(`DELETE FROM feed_alert_config`);
      await rawExecute(
        `INSERT INTO feed_alert_config (enabled, stale_threshold_hours, error_threshold, quality_score_threshold, notify_on_stale, notify_on_error, notify_on_quality_drop, digest_mode, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.enabled ? 1 : 0, input.staleThresholdHours, input.errorThreshold, input.qualityScoreThreshold,
         input.notifyOnStale ? 1 : 0, input.notifyOnError ? 1 : 0, input.notifyOnQualityDrop ? 1 : 0,
         input.digestMode, Date.now()]
      );
      return { success: true };
    }),

  // Get alert history
  alertHistoryGet: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(200).default(50) }).optional())
    .query(async ({ input }) => {
      const limit = input?.limit ?? 50;
      const rows = await rawQuery(
        `SELECT * FROM feed_alert_history ORDER BY created_at DESC LIMIT ?`,
        [limit]
      ) as any[];
      return rows.map((r: any) => ({
        id: r.id,
        alertType: r.alert_type,
        feedId: r.feed_id,
        feedName: r.feed_name,
        message: r.message,
        severity: r.severity,
        acknowledged: !!r.acknowledged,
        createdAt: Number(r.created_at),
      }));
    }),

  // Acknowledge an alert
  alertAcknowledge: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE feed_alert_history SET acknowledged = 1 WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  // Run health check scan — checks all feeds and generates alerts
  alertRunScan: protectedProcedure.mutation(async () => {
    // Get config
    const configRows = await rawQuery(`SELECT * FROM feed_alert_config LIMIT 1`) as any[];
    const config = configRows[0] ?? { enabled: 0, stale_threshold_hours: 24, error_threshold: 3, quality_score_threshold: 40, notify_on_stale: 1, notify_on_error: 1, notify_on_quality_drop: 1 };

    if (!config.enabled) return { scanned: 0, alerts: 0, message: "Alerting is disabled" };

    const feeds = await rawQuery(`SELECT * FROM rss_feed_sources WHERE is_active = 1`) as any[];
    const now = Date.now();
    const staleMs = (config.stale_threshold_hours ?? 24) * 60 * 60 * 1000;
    const alerts: Array<{ alertType: string; feedId: number; feedName: string; message: string; severity: string }> = [];

    for (const feed of feeds) {
      // Check stale
      if (config.notify_on_stale) {
        const lastPoll = feed.last_polled_at ? new Date(feed.last_polled_at).getTime() : 0;
        if (lastPoll > 0 && (now - lastPoll) > staleMs) {
          alerts.push({
            alertType: "stale",
            feedId: feed.id,
            feedName: feed.name,
            message: `Feed has not been polled for ${Math.round((now - lastPoll) / 3600000)}h (threshold: ${config.stale_threshold_hours}h)`,
            severity: "warning",
          });
        }
      }

      // Check errors
      if (config.notify_on_error && (feed.error_count ?? 0) >= (config.error_threshold ?? 3)) {
        alerts.push({
          alertType: "error",
          feedId: feed.id,
          feedName: feed.name,
          message: `Feed has ${feed.error_count} consecutive errors (threshold: ${config.error_threshold}). Last error: ${feed.last_error || "unknown"}`,
          severity: "critical",
        });
      }
    }

    // Check quality scores
    if (config.notify_on_quality_drop) {
      const qualityRows = await rawQuery(
        `SELECT s.id, s.name, COUNT(e.id) as article_count,
                MAX(e.published_at) as latest_article
         FROM rss_feed_sources s
         LEFT JOIN razor_osint_entries e ON e.source_id = s.id AND e.published_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
         WHERE s.is_active = 1
         GROUP BY s.id, s.name`
      ) as any[];

      for (const row of qualityRows) {
        const articleCount = Number(row.article_count ?? 0);
        const latestArticle = row.latest_article ? new Date(row.latest_article).getTime() : 0;
        // Simple quality score: frequency (0-40) + freshness (0-30) + reliability (0-30)
        const freqScore = Math.min(40, articleCount * 4);
        const freshScore = latestArticle > 0 ? Math.max(0, 30 - Math.floor((now - latestArticle) / 86400000) * 5) : 0;
        const reliabilityScore = 30; // assume reliable if active
        const totalScore = freqScore + freshScore + reliabilityScore;

        if (totalScore < (config.quality_score_threshold ?? 40)) {
          alerts.push({
            alertType: "quality_drop",
            feedId: row.id,
            feedName: row.name,
            message: `Feed quality score dropped to ${totalScore}/100 (threshold: ${config.quality_score_threshold}). ${articleCount} articles in last 7 days.`,
            severity: totalScore < 20 ? "critical" : "warning",
          });
        }
      }
    }

    // Store alerts
    for (const alert of alerts) {
      // Avoid duplicate alerts within 24h
      const existing = await rawQuery(
        `SELECT id FROM feed_alert_history WHERE alert_type = ? AND feed_id = ? AND created_at > ? LIMIT 1`,
        [alert.alertType, alert.feedId, now - 86400000]
      ) as any[];
      if (existing.length === 0) {
        await rawExecute(
          `INSERT INTO feed_alert_history (alert_type, feed_id, feed_name, message, severity, acknowledged, created_at)
           VALUES (?, ?, ?, ?, ?, 0, ?)`,
          [alert.alertType, alert.feedId, alert.feedName, alert.message, alert.severity, now]
        );
      }
    }

    // Send notification if there are new alerts
    if (alerts.length > 0) {
      try {
        const { notifyOwner } = await import("../_core/notification.js");
        const alertList = alerts.map(a => `[${a.severity.toUpperCase()}] ${a.feedName}: ${a.message}`).join("\n");
        await notifyOwner({
          title: `Feed Health Alert: ${alerts.length} issue${alerts.length > 1 ? "s" : ""} detected`,
          content: `Feed health scan completed. ${alerts.length} alert${alerts.length > 1 ? "s" : ""} generated:\n\n${alertList}`,
        });
      } catch (e) {
        logger.error({ err: e }, "[FeedAlert] Failed to notify owner:");
      }
    }

    return { scanned: feeds.length, alerts: alerts.length, details: alerts };
  }),

  // ─── On-Demand News API Search ───────────────────────────────────────────

  /** GNews — search 30K+ news sources */
  searchGNews: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), lang: z.string().optional(), country: z.string().optional() }))
    .mutation(async ({ input }) => searchGNews(input.query, input.lang, input.country)),

  /** NewsData — live breaking news with sentiment */
  searchNewsData: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), lang: z.string().optional() }))
    .mutation(async ({ input }) => searchNewsData(input.query, input.lang)),

  /** The Guardian — adverse media search */
  searchGuardian: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), section: z.string().optional() }))
    .mutation(async ({ input }) => searchGuardian(input.query, input.section)),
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

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
