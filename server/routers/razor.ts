/**
 * RAZOR Intelligence Dashboard — tRPC Router
 * Covers: monitor configs, OSINT feed, escalations, watchlist, shift brief, AI Sentinel, AI Threat Classifier
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { notifyOwner } from "../_core/notification";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

// ── Monitor configurations ─────────────────────────────────────────────────
const MONITOR_CONFIGS = [
  { id: "idc", name: "IDC Threat & Anti-DC", icon: "🏢", region: "GLOBAL", category: "Infrastructure" },
  { id: "protest", name: "Protest Monitoring", icon: "📢", region: "GLOBAL", category: "Physical Security" },
  { id: "marketplace", name: "Marketplace & eBay", icon: "🛒", region: "GLOBAL", category: "Marketplace" },
  { id: "worldleaders", name: "World Leaders", icon: "👔", region: "GLOBAL", category: "Geopolitical" },
  { id: "elections", name: "EU Elections", icon: "🗳️", region: "EMEA", category: "Geopolitical" },
  { id: "schoolthreats", name: "Bay Area Schools", icon: "🏫", region: "MPK", category: "Physical Security" },
  { id: "insider", name: "Insider Threat", icon: "🔍", region: "GLOBAL", category: "Insider" },
  { id: "naval", name: "Naval & Maritime", icon: "⚓", region: "APAC", category: "Geopolitical" },
  { id: "cyber", name: "Cyber Threats", icon: "💻", region: "GLOBAL", category: "Cyber" },
];

export const razorRouter = router({
  // ── Monitor Configs ──────────────────────────────────────────────────────
  getMonitorConfigs: protectedProcedure.query(() => MONITOR_CONFIGS),

  // ── OSINT Feed ───────────────────────────────────────────────────────────
  getOsintFeed: protectedProcedure
    .input(z.object({
      monitorId: z.string().optional(),
      region: z.string().optional(),
      severity: z.string().optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        let sql = `SELECT * FROM razor_osint_entries WHERE 1=1`;
        const params: any[] = [];
        if (input.monitorId) { sql += ` AND monitor_id = ?`; params.push(input.monitorId); }
        if (input.region) { sql += ` AND region = ?`; params.push(input.region); }
        if (input.severity) { sql += ` AND severity = ?`; params.push(input.severity); }
        sql += ` ORDER BY created_at DESC LIMIT ?`;
        params.push(input.limit);
        const [rows] = await conn.execute(sql, params) as any[];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  createOsintEntry: protectedProcedure
    .input(z.object({
      monitorId: z.string(),
      title: z.string().min(1),
      summary: z.string(),
      source: z.string().optional(),
      sourceUrl: z.string().optional(),
      region: z.string().optional(),
      severity: z.enum(["low", "medium", "high", "critical"]).default("low"),
      category: z.string().optional(),
      location: z.string().optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
      escalated: z.boolean().default(false),
      dismissed: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [result] = await conn.execute(`
          INSERT INTO razor_osint_entries
            (monitor_id, title, summary, source, source_url, region, severity, category, location, lat, lng, escalated, dismissed, analyst, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          input.monitorId, input.title, input.summary, input.source ?? null,
          input.sourceUrl ?? null, input.region ?? null, input.severity,
          input.category ?? null, input.location ?? null,
          input.lat ?? null, input.lng ?? null,
          input.escalated ? 1 : 0, input.dismissed ? 1 : 0,
          ctx.user.name ?? ctx.user.email ?? "Unknown", Date.now()
        ]) as any[];
        const newId = (result as any).insertId as number;
        if (input.escalated) {
          await notifyOwner({
            title: `🚨 RAZOR Escalation: ${input.title}`,
            content: `Monitor: ${input.monitorId}\nSeverity: ${input.severity}\nRegion: ${input.region ?? "Unknown"}\nSummary: ${input.summary}`,
          });
        }
        return { success: true, id: newId };
      } finally {
        await conn.end();
      }
    }),

  updateOsintEntry: protectedProcedure
    .input(z.object({
      id: z.number(),
      escalated: z.boolean().optional(),
      dismissed: z.boolean().optional(),
      severity: z.enum(["low", "medium", "high", "critical"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const { id, ...rest } = input;
        const sets: string[] = [];
        const params: any[] = [];
        if (rest.escalated !== undefined) { sets.push("escalated = ?"); params.push(rest.escalated ? 1 : 0); }
        if (rest.dismissed !== undefined) { sets.push("dismissed = ?"); params.push(rest.dismissed ? 1 : 0); }
        if (rest.severity !== undefined) { sets.push("severity = ?"); params.push(rest.severity); }
        if (sets.length === 0) return { success: true };
        params.push(id);
        await conn.execute(`UPDATE razor_osint_entries SET ${sets.join(", ")} WHERE id = ?`, params);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // ── Watchlist ────────────────────────────────────────────────────────────
  getWatchlist: protectedProcedure
    .input(z.object({ category: z.string().optional(), status: z.string().optional() }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        let sql = `SELECT * FROM razor_watchlist WHERE 1=1`;
        const params: any[] = [];
        if (input.category) { sql += ` AND category = ?`; params.push(input.category); }
        if (input.status) { sql += ` AND status = ?`; params.push(input.status); }
        sql += ` ORDER BY priority DESC, created_at DESC`;
        const [rows] = await conn.execute(sql, params) as any[];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  createWatchlistEntry: protectedProcedure
    .input(z.object({
      subject: z.string().min(1),
      category: z.enum(["person", "location", "organisation", "keyword", "vessel", "vehicle"]),
      description: z.string().optional(),
      aliases: z.string().optional(),
      region: z.string().optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
      linkedMonitors: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute(`
          INSERT INTO razor_watchlist
            (subject, category, description, aliases, region, priority, linked_monitors, status, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
        `, [
          input.subject, input.category, input.description ?? null,
          input.aliases ?? null, input.region ?? null, input.priority,
          input.linkedMonitors ?? null, ctx.user.name ?? ctx.user.email ?? "Unknown", Date.now()
        ]);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  updateWatchlistEntry: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["active", "inactive", "archived"]).optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const { id, ...rest } = input;
        const sets: string[] = [];
        const params: any[] = [];
        if (rest.status !== undefined) { sets.push("status = ?"); params.push(rest.status); }
        if (rest.priority !== undefined) { sets.push("priority = ?"); params.push(rest.priority); }
        if (sets.length === 0) return { success: true };
        params.push(id);
        await conn.execute(`UPDATE razor_watchlist SET ${sets.join(", ")} WHERE id = ?`, params);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // ── Shift Brief ──────────────────────────────────────────────────────────
  getShiftBriefs: protectedProcedure
    .input(z.object({ limit: z.number().default(10) }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT * FROM razor_shift_briefs ORDER BY created_at DESC LIMIT ?`,
          [input.limit]
        ) as any[];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  generateShiftBrief: protectedProcedure
    .input(z.object({ shiftType: z.string().default("Day Shift") }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [recentEntries] = await conn.execute(`
          SELECT title, summary, monitor_id, severity, region, location
          FROM razor_osint_entries
          WHERE created_at > ? AND dismissed = 0
          ORDER BY severity DESC, created_at DESC
          LIMIT 20
        `, [Date.now() - 24 * 60 * 60 * 1000]) as any[];

        const [escalations] = await conn.execute(`
          SELECT title, summary, monitor_id, severity, region
          FROM razor_osint_entries
          WHERE escalated = 1 AND dismissed = 0
          ORDER BY created_at DESC
          LIMIT 10
        `) as any[];

        const [watchlistActive] = await conn.execute(`
          SELECT subject, category, priority, region
          FROM razor_watchlist
          WHERE status = 'active' AND priority IN ('high', 'critical')
          ORDER BY priority DESC
          LIMIT 10
        `) as any[];

        const entrySummary = (recentEntries as any[]).length > 0
          ? (recentEntries as any[]).map((e: any) => `[${e.severity?.toUpperCase()}] ${e.title} (${e.monitor_id}): ${e.summary}`).join("\n")
          : "No significant events in the last 24 hours.";

        const escalationSummary = (escalations as any[]).length > 0
          ? (escalations as any[]).map((e: any) => `• ${e.title} — ${e.severity?.toUpperCase()} (${e.region ?? "GLOBAL"})`).join("\n")
          : "No active escalations.";

        const watchlistSummary = (watchlistActive as any[]).length > 0
          ? (watchlistActive as any[]).map((w: any) => `• ${w.subject} [${w.category}] — ${w.priority?.toUpperCase()} (${w.region ?? "GLOBAL"})`).join("\n")
          : "No high-priority watchlist items.";

        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are RAZOR, an intelligence briefing system for a global security operations centre. Generate a concise, professional shift brief for the incoming analyst team. Structure it with:\n\n## SITUATION OVERVIEW\n## KEY DEVELOPMENTS\n## ACTIVE ESCALATIONS\n## HIGH-PRIORITY WATCHLIST\n## RECOMMENDED ACTIONS FOR THIS SHIFT\n\nUse bullet points. Keep it under 500 words. Be specific and actionable." },
            { role: "user", content: `Shift: ${input.shiftType}\nDate/Time: ${new Date().toUTCString()}\nGenerated by: ${ctx.user.name ?? "System"}\n\n--- RECENT INTELLIGENCE (LAST 24H) ---\n${entrySummary}\n\n--- ACTIVE ESCALATIONS ---\n${escalationSummary}\n\n--- HIGH-PRIORITY WATCHLIST ---\n${watchlistSummary}` },
          ],
        });

        const briefContent = response.choices[0]?.message?.content ?? "Brief generation failed.";

        await conn.execute(`
          INSERT INTO razor_shift_briefs (shift_type, content, generated_by, created_at)
          VALUES (?, ?, ?, ?)
        `, [input.shiftType, briefContent, ctx.user.name ?? ctx.user.email ?? "Unknown", Date.now()]);

        return { content: briefContent };
      } finally {
        await conn.end();
      }
    }),

  // ─── AGENTIC AI: Threat Classifier ────────────────────────────────────────
  aiClassifyThreat: protectedProcedure
    .input(z.object({
      entryId: z.number().optional(),
      title: z.string(),
      summary: z.string(),
      monitorId: z.string().optional(),
      region: z.string().optional(),
      source: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const resp = await invokeLLM({
        messages: [
          { role: "system", content: "You are an expert threat intelligence analyst. Classify the provided intelligence entry and return structured JSON analysis." },
          { role: "user", content: `Classify this intelligence entry:\n\nTitle: ${input.title}\nSummary: ${input.summary}\nMonitor: ${input.monitorId ?? "Unknown"}\nRegion: ${input.region ?? "Unknown"}\nSource: ${input.source ?? "Unknown"}` },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "threat_classification", strict: true,
            schema: {
              type: "object",
              properties: {
                severity: { type: "string", description: "low, medium, high, or critical" },
                threatType: { type: "string", description: "Primary threat category (e.g., Physical, Cyber, Insider, Geopolitical, Reputational)" },
                confidence: { type: "string", description: "Confidence level: low, medium, high" },
                immediateRisk: { type: "boolean", description: "Whether this poses an immediate risk requiring urgent action" },
                affectedRegions: { type: "string", description: "Comma-separated list of affected regions" },
                recommendedAction: { type: "string", description: "Specific recommended action for the analyst" },
                escalateToSom: { type: "boolean", description: "Whether this should be escalated to the Security Operations Manager" },
                rationale: { type: "string", description: "Brief explanation of the classification decision" },
                relatedThreatVectors: { type: "string", description: "Comma-separated related threat vectors or TTPs" },
              },
              required: ["severity", "threatType", "confidence", "immediateRisk", "affectedRegions", "recommendedAction", "escalateToSom", "rationale", "relatedThreatVectors"],
              additionalProperties: false,
            },
          },
        },
      });
      const classification = JSON.parse(String(resp.choices?.[0]?.message?.content ?? "{}"));

      // Auto-update severity in DB if entryId provided
      if (input.entryId && classification.severity) {
        const conn = await getRawConn();
        try {
          await conn.execute(
            `UPDATE razor_osint_entries SET severity = ? WHERE id = ?`,
            [classification.severity, input.entryId]
          );
        } finally {
          await conn.end();
        }
      }

      return classification;
    }),

  // ─── AGENTIC AI: Pattern Analyser ─────────────────────────────────────────
  aiAnalysePatterns: protectedProcedure
    .input(z.object({
      monitorId: z.string().optional(),
      region: z.string().optional(),
      lookbackHours: z.number().default(72),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const since = Date.now() - input.lookbackHours * 60 * 60 * 1000;
        let sql = `SELECT title, summary, monitor_id, severity, region, location, created_at FROM razor_osint_entries WHERE created_at > ? AND dismissed = 0`;
        const params: any[] = [since];
        if (input.monitorId) { sql += ` AND monitor_id = ?`; params.push(input.monitorId); }
        if (input.region) { sql += ` AND region = ?`; params.push(input.region); }
        sql += ` ORDER BY created_at DESC LIMIT 50`;
        const [entries] = await conn.execute(sql, params) as any[];

        if ((entries as any[]).length === 0) {
          return { analysis: "Insufficient data for pattern analysis in the selected timeframe.", patterns: [], riskScore: 0 };
        }

        const entryText = (entries as any[]).map((e: any) =>
          `[${new Date(e.created_at).toLocaleDateString()}] [${e.severity?.toUpperCase()}] ${e.title}: ${e.summary}`
        ).join("\n");

        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior threat intelligence analyst. Analyse the provided intelligence entries for patterns, trends, and emerging threats. Identify correlations, escalating patterns, and potential coordinated activity. Reply with JSON." },
            { role: "user", content: `Analyse patterns in these ${(entries as any[]).length} intelligence entries from the last ${input.lookbackHours} hours:\n\n${entryText}` },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "pattern_analysis", strict: true,
              schema: {
                type: "object",
                properties: {
                  analysis: { type: "string", description: "Narrative analysis of patterns and trends" },
                  patterns: { type: "string", description: "JSON array as string: [{pattern: string, frequency: string, significance: string}]" },
                  riskScore: { type: "number", description: "Overall risk score 0-100" },
                  emergingThreats: { type: "string", description: "Description of any emerging or escalating threats" },
                  recommendedFocus: { type: "string", description: "Recommended monitoring focus areas" },
                },
                required: ["analysis", "patterns", "riskScore", "emergingThreats", "recommendedFocus"],
                additionalProperties: false,
              },
            },
          },
        });
        return JSON.parse(String(resp.choices?.[0]?.message?.content ?? "{}"));
      } finally {
        await conn.end();
      }
    }),

  // ── RAZOR AI Sentinel ────────────────────────────────────────────────────
  askSentinel: protectedProcedure
    .input(z.object({
      question: z.string().min(1),
      context: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const response = await invokeLLM({
        messages: [
          { role: "system", content: "You are RAZOR Sentinel, an advanced AI intelligence analyst for a global security operations centre. You assist analysts with threat assessment, pattern recognition, OSINT analysis, and intelligence synthesis. Provide concise, actionable intelligence analysis. Always cite your reasoning. Flag when information is insufficient for a confident assessment." },
          { role: "user", content: input.context ? `Context:\n${input.context}\n\nQuestion: ${input.question}` : input.question },
        ],
      });
      return { answer: response.choices[0]?.message?.content ?? "No response from Sentinel." };
    }),

  // ── Dashboard Stats ──────────────────────────────────────────────────────
  getDashboardStats: protectedProcedure.query(async () => {
    const conn = await getRawConn();
    try {
      const last24h = Date.now() - 24 * 60 * 60 * 1000;
      const [[statsRow]] = await conn.execute(`
        SELECT
          COUNT(*) as total_entries,
          SUM(CASE WHEN created_at > ? THEN 1 ELSE 0 END) as entries_24h,
          SUM(CASE WHEN escalated = 1 AND dismissed = 0 THEN 1 ELSE 0 END) as active_escalations,
          SUM(CASE WHEN severity = 'critical' AND dismissed = 0 THEN 1 ELSE 0 END) as critical_count,
          SUM(CASE WHEN severity = 'high' AND dismissed = 0 THEN 1 ELSE 0 END) as high_count
        FROM razor_osint_entries
      `, [last24h]) as any[];

      const [[watchlistRow]] = await conn.execute(`
        SELECT COUNT(*) as active_watchlist FROM razor_watchlist WHERE status = 'active'
      `) as any[];

      return {
        totalEntries: Number((statsRow as any).total_entries ?? 0),
        entries24h: Number((statsRow as any).entries_24h ?? 0),
        activeEscalations: Number((statsRow as any).active_escalations ?? 0),
        criticalCount: Number((statsRow as any).critical_count ?? 0),
        highCount: Number((statsRow as any).high_count ?? 0),
        activeWatchlist: Number((watchlistRow as any).active_watchlist ?? 0),
      };
    } finally {
      await conn.end();
    }
  }),
});
