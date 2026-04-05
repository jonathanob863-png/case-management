import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import mysql from "mysql2/promise";

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

// ─── Search Query Schema ──────────────────────────────────────────────────────
const SearchQuerySchema = z.object({
  query: z.string().max(1024),
  label: z.string().max(512),
  active: z.boolean().default(true),
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getWeekKey(d: Date = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function nextRunDate(schedule: string): Date {
  const now = new Date();
  switch (schedule) {
    case "daily": return new Date(now.getTime() + 86400000);
    case "weekly": return new Date(now.getTime() + 7 * 86400000);
    case "fortnightly": return new Date(now.getTime() + 14 * 86400000);
    case "monthly": return new Date(now.getTime() + 30 * 86400000);
    default: return new Date(now.getTime() + 7 * 86400000);
  }
}

// ─── Fetch search results via DuckDuckGo HTML scraping ───────────────────────
async function fetchSearchResults(query: string): Promise<Array<{
  title: string; url: string; snippet: string; source: string;
}>> {
  try {
    const encoded = encodeURIComponent(query);
    const res = await fetch(
      `https://html.duckduckgo.com/html/?q=${encoded}&kl=wt-wt`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; IntelBot/1.0)" } }
    );
    const html = await res.text();
    const results: Array<{ title: string; url: string; snippet: string; source: string }> = [];
    // Parse result blocks
    const blockRe = /<div class="result[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/g;
    const titleRe = /<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/;
    const snippetRe = /<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/;
    let m;
    while ((m = blockRe.exec(html)) !== null && results.length < 8) {
      const block = m[1];
      const tm = titleRe.exec(block);
      const sm = snippetRe.exec(block);
      if (!tm) continue;
      const rawUrl = tm[1];
      const title = tm[2].replace(/<[^>]+>/g, "").trim();
      const snippet = sm ? sm[1].replace(/<[^>]+>/g, "").trim() : "";
      // Decode DuckDuckGo redirect URL
      let url = rawUrl;
      try {
        const uddg = new URL("https://duckduckgo.com" + rawUrl).searchParams.get("uddg");
        if (uddg) url = decodeURIComponent(uddg);
      } catch (e: any) { console.warn("[non-critical]", e?.message ?? e); }
      const source = (() => { try { return new URL(url).hostname.replace("www.", ""); } catch { return "unknown"; } })();
      if (title && url) results.push({ title, url, snippet, source });
    }
    return results;
  } catch {
    return [];
  }
}

// ─── AI Sentiment Classification ─────────────────────────────────────────────
async function classifySentiment(title: string, snippet: string, subjectName: string): Promise<{
  sentiment: "positive" | "negative" | "neutral" | "unknown";
  score: number;
  reasoning: string;
}> {
  try {
    const resp = await invokeLLM({
      messages: [
        {
          role: "system" as const,
          content: "You are a sentiment analysis engine for intelligence monitoring. Classify the sentiment of a search result about a subject. Return JSON only.",
        },
        {
          role: "user" as const,
          content: `Subject: "${subjectName}"\nTitle: "${title}"\nSnippet: "${snippet}"\n\nClassify the sentiment of this result in relation to the subject. Return JSON:\n{"sentiment": "positive"|"negative"|"neutral"|"unknown", "score": 0.0-1.0, "reasoning": "one sentence"}`,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "sentiment",
          strict: true,
          schema: {
            type: "object",
            properties: {
              sentiment: { type: "string", enum: ["positive", "negative", "neutral", "unknown"] },
              score: { type: "number" },
              reasoning: { type: "string" },
            },
            required: ["sentiment", "score", "reasoning"],
            additionalProperties: false,
          },
        },
      },
    });
    const content = resp.choices?.[0]?.message?.content;
    if (content) return JSON.parse(String(content));
  } catch (e: any) { console.warn("[non-critical]", e?.message ?? e); }
  return { sentiment: "unknown", score: 0, reasoning: "Classification failed" };
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const subjectMonitoringRouter = router({
  // List all monitoring profiles
  list: protectedProcedure
    .input(z.object({
      activeOnly: z.boolean().optional(),
      search: z.string().max(1024).optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM subject_monitoring_profiles";
        const params: any[] = [];
        const conditions: string[] = [];
        if (input?.activeOnly) conditions.push("is_active = 1");
        if (input?.search) { conditions.push("subject_name LIKE ?"); params.push(`%${input.search}%`); }
        if (conditions.length) sql += " WHERE " + conditions.join(" AND ");
        sql += " ORDER BY created_at DESC";
        const [rows] = await conn.execute(sql, params) as [any[], any];
        return rows.map(r => ({
          ...r,
          search_queries: typeof r.search_queries === "string" ? JSON.parse(r.search_queries) : r.search_queries,
        }));
      } finally { await conn.end(); }
    }),

  // Get single profile with recent results
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[profile]] = await conn.execute(
          "SELECT * FROM subject_monitoring_profiles WHERE id = ?", [input.id]
        ) as [any[], any];
        if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found" });
        const [results] = await conn.execute(
          "SELECT * FROM subject_monitoring_results WHERE profile_id = ? ORDER BY found_at DESC LIMIT 100",
          [input.id]
        ) as [any[], any];
        // Sentiment breakdown
        const sentimentCounts = { positive: 0, negative: 0, neutral: 0, unknown: 0 };
        for (const r of results) { sentimentCounts[r.sentiment as keyof typeof sentimentCounts]++; }
        return {
          ...profile,
          search_queries: typeof profile.search_queries === "string"
            ? JSON.parse(profile.search_queries) : profile.search_queries,
          results,
          sentimentCounts,
          totalResults: results.length,
          flaggedCount: results.filter((r: any) => r.is_flagged).length,
        };
      } finally { await conn.end(); }
    }),

  // Create a new monitoring profile
  create: protectedProcedure
    .input(z.object({
      subjectName: z.string().min(1),
      subjectType: z.enum(["person", "organisation", "vessel", "domain", "other"]).default("person"),
      linkedOrpId: z.number().optional(),
      linkedDdrsId: z.number().optional(),
      linkedCaseId: z.number().optional(),
      searchQueries: z.array(SearchQuerySchema).min(1),
      schedule: z.enum(["daily", "weekly", "fortnightly", "monthly"]).default("weekly"),
      sentimentThreshold: z.enum(["all", "negative_only", "high_risk_only"]).default("all"),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const nextRun = nextRunDate(input.schedule);
        const [result] = await conn.execute(
          `INSERT INTO subject_monitoring_profiles
           (subject_name, subject_type, linked_orp_id, linked_ddrs_id, linked_case_id,
            search_queries, schedule, sentiment_threshold, is_active, created_by, next_run_at, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
          [
            input.subjectName, input.subjectType,
            input.linkedOrpId ?? null, input.linkedDdrsId ?? null, input.linkedCaseId ?? null,
            JSON.stringify(input.searchQueries), input.schedule, input.sentimentThreshold,
            ctx.user.email, nextRun, input.notes ?? null,
          ]
        ) as [any, any];
        return { id: result.insertId, success: true };
      } finally { await conn.end(); }
    }),

  // Update a profile
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      subjectName: z.string().max(1024).optional(),
      searchQueries: z.array(SearchQuerySchema).optional(),
      schedule: z.enum(["daily", "weekly", "fortnightly", "monthly"]).optional(),
      sentimentThreshold: z.enum(["all", "negative_only", "high_risk_only"]).optional(),
      isActive: z.boolean().optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const updates: string[] = [];
        const params: any[] = [];
        if (input.subjectName !== undefined) { updates.push("subject_name = ?"); params.push(input.subjectName); }
        if (input.searchQueries !== undefined) { updates.push("search_queries = ?"); params.push(JSON.stringify(input.searchQueries)); }
        if (input.schedule !== undefined) { updates.push("schedule = ?"); params.push(input.schedule); }
        if (input.sentimentThreshold !== undefined) { updates.push("sentiment_threshold = ?"); params.push(input.sentimentThreshold); }
        if (input.isActive !== undefined) { updates.push("is_active = ?"); params.push(input.isActive ? 1 : 0); }
        if (input.notes !== undefined) { updates.push("notes = ?"); params.push(input.notes); }
        if (!updates.length) return { success: true };
        params.push(input.id);
        await conn.execute(`UPDATE subject_monitoring_profiles SET ${updates.join(", ")} WHERE id = ?`, params);
        return { success: true };
      } finally { await conn.end(); }
    }),

  // Delete a profile and its results
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        await conn.beginTransaction();
        await conn.execute("DELETE FROM subject_monitoring_results WHERE profile_id = ?", [input.id]);
        await conn.execute("DELETE FROM subject_monitoring_profiles WHERE id = ?", [input.id]);
        await conn.commit();
        return { success: true };
      } catch (txErr) {
        await conn.rollback();
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete profile' });
      } finally { await conn.end(); }
    }),

  // Run monitoring searches NOW for a profile
  runNow: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[profile]] = await conn.execute(
          "SELECT * FROM subject_monitoring_profiles WHERE id = ?", [input.id]
        ) as [any[], any];
        if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found" });
        const queries: Array<{ query: string; label: string; active: boolean }> =
          typeof profile.search_queries === "string"
            ? JSON.parse(profile.search_queries) : profile.search_queries;
        const activeQueries = queries.filter(q => q.active);
        let totalInserted = 0;
        for (const q of activeQueries) {
          const results = await fetchSearchResults(q.query);
          for (const r of results) {
            // Check if already stored (same URL for this profile)
            const [[existing]] = await conn.execute(
              "SELECT id FROM subject_monitoring_results WHERE profile_id = ? AND result_url = ?",
              [input.id, r.url]
            ) as [any[], any];
            if (existing) continue;
            // Classify sentiment
            const sentiment = await classifySentiment(r.title, r.snippet, profile.subject_name);
            // Apply threshold filter
            if (profile.sentiment_threshold === "negative_only" && sentiment.sentiment !== "negative") continue;
            if (profile.sentiment_threshold === "high_risk_only" && (sentiment.sentiment !== "negative" || sentiment.score < 0.7)) continue;
            await conn.execute(
              `INSERT INTO subject_monitoring_results
               (profile_id, query_label, search_query, result_title, result_url, result_snippet,
                source_domain, sentiment, sentiment_score, sentiment_reasoning, is_flagged)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                input.id, q.label, q.query, r.title, r.url, r.snippet, r.source,
                sentiment.sentiment, sentiment.score, sentiment.reasoning,
                sentiment.sentiment === "negative" && sentiment.score > 0.7 ? 1 : 0,
              ]
            );
            totalInserted++;
          }
        }
        // Update last_run and next_run
        const nextRun = nextRunDate(profile.schedule);
        await conn.execute(
          "UPDATE subject_monitoring_profiles SET last_run_at = NOW(), next_run_at = ? WHERE id = ?",
          [nextRun, input.id]
        );
        return { success: true, newResults: totalInserted };
      } finally { await conn.end(); }
    }),

  // Flag / unflag a result
  flagResult: protectedProcedure
    .input(z.object({ resultId: z.number(), flagged: z.boolean(), reason: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          "UPDATE subject_monitoring_results SET is_flagged = ?, flag_reason = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?",
          [input.flagged ? 1 : 0, input.reason ?? null, ctx.user.email, input.resultId]
        );
        return { success: true };
      } finally { await conn.end(); }
    }),

  // Get sentiment timeline for a profile (grouped by week)
  getSentimentTimeline: protectedProcedure
    .input(z.object({ id: z.number(), weeks: z.number().default(8) }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [rows] = await conn.execute(
          `SELECT
             YEARWEEK(found_at, 1) as yw,
             DATE_FORMAT(MIN(found_at), '%Y-W%v') as week_key,
             sentiment,
             COUNT(*) as cnt
           FROM subject_monitoring_results
           WHERE profile_id = ? AND found_at > DATE_SUB(NOW(), INTERVAL ? WEEK)
           GROUP BY yw, sentiment
           ORDER BY yw ASC`,
          [input.id, input.weeks]
        ) as [any[], any];
        return rows;
      } finally { await conn.end(); }
    }),

  // Generate a monitoring report (AI narrative + all results)
  generateReport: protectedProcedure
    .input(z.object({
      id: z.number(),
      fromDate: z.string().max(1024).optional(),
      toDate: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[profile]] = await conn.execute(
          "SELECT * FROM subject_monitoring_profiles WHERE id = ?", [input.id]
        ) as [any[], any];
        if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found" });
        let sql = "SELECT * FROM subject_monitoring_results WHERE profile_id = ?";
        const params: any[] = [input.id];
        if (input.fromDate) { sql += " AND found_at >= ?"; params.push(input.fromDate); }
        if (input.toDate) { sql += " AND found_at <= ?"; params.push(input.toDate); }
        sql += " ORDER BY found_at DESC";
        const [results] = await conn.execute(sql, params) as [any[], any];
        const sentimentCounts = { positive: 0, negative: 0, neutral: 0, unknown: 0 };
        for (const r of results) sentimentCounts[r.sentiment as keyof typeof sentimentCounts]++;
        const flagged = results.filter((r: any) => r.is_flagged);
        const resultsSummary = results.slice(0, 20).map((r: any) =>
          `[${r.sentiment.toUpperCase()}] ${r.result_title} (${r.source_domain}) — ${r.result_snippet?.slice(0, 120)}`
        ).join("\n");
        const resp = await invokeLLM({
          messages: [
            {
              role: "system" as const,
              content: "You are a professional intelligence analyst writing a subject monitoring report. Write in a formal, objective tone. Structure the report with: Executive Summary, Sentiment Analysis, Key Findings, Flagged Items, and Recommendations.",
            },
            {
              role: "user" as const,
              content: `Subject: ${profile.subject_name} (${profile.subject_type})
Monitoring Period: ${input.fromDate ?? "All time"} to ${input.toDate ?? "Present"}
Total Results: ${results.length}
Sentiment Breakdown: ${JSON.stringify(sentimentCounts)}
Flagged Items: ${flagged.length}

Top Results:
${resultsSummary}

Generate a comprehensive monitoring report.`,
            },
          ],
        });
        const narrative = resp.choices?.[0]?.message?.content ?? "";
        return {
          profile,
          results,
          sentimentCounts,
          flaggedCount: flagged.length,
          narrative,
          generatedAt: new Date().toISOString(),
        };
      } finally { await conn.end(); }
    }),

  // Get all profiles due for a scheduled run
  getDueProfiles: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [rows] = await conn.execute(
        "SELECT id, subject_name, schedule FROM subject_monitoring_profiles WHERE is_active = 1 AND (next_run_at IS NULL OR next_run_at <= NOW())"
      ) as [any[], any];
      return rows;
    } finally { await conn.end(); }
  }),

  // Get dashboard summary (all active profiles with latest result counts)
  getDashboard: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [profiles] = await conn.execute(
        "SELECT * FROM subject_monitoring_profiles WHERE is_active = 1 ORDER BY updated_at DESC"
      ) as [any[], any];
      const enriched = await Promise.all(profiles.map(async (p: any) => {
        const [[counts]] = await conn.execute(
          `SELECT
             COUNT(*) as total,
             SUM(CASE WHEN sentiment = 'negative' THEN 1 ELSE 0 END) as negative,
             SUM(CASE WHEN sentiment = 'positive' THEN 1 ELSE 0 END) as positive,
             SUM(CASE WHEN sentiment = 'neutral' THEN 1 ELSE 0 END) as neutral,
             SUM(CASE WHEN is_flagged = 1 THEN 1 ELSE 0 END) as flagged,
             MAX(found_at) as latest_result
           FROM subject_monitoring_results WHERE profile_id = ?`,
          [p.id]
        ) as [any[], any];
        return {
          ...p,
          search_queries: typeof p.search_queries === "string" ? JSON.parse(p.search_queries) : p.search_queries,
          resultStats: counts,
        };
      }));
      return enriched;
    } finally { await conn.end(); }
  }),
});
