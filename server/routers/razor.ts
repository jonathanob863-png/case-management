/**
 * RAZOR Intelligence Dashboard — tRPC Router
 * Covers: monitor configs, OSINT feed, escalations, watchlist, shift brief, AI Sentinel, AI Threat Classifier
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { notifyOwner } from "../_core/notification";
import { makeRequest, GeocodingResult } from "../_core/map";
import mysql from "mysql2/promise";
import { cacheDel } from "../cache";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

/** Geocode a location string to lat/lng using the Maps proxy. Returns null on failure. */
async function geocodeLocation(location: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const result = await makeRequest<GeocodingResult>("/maps/api/geocode/json", { address: location });
    if (result.status === "OK" && result.results.length > 0) {
      const { lat, lng } = result.results[0].geometry.location;
      return { lat, lng };
    }
    return null;
  } catch {
    return null;
  }
}

// ── Monitor configurations ─────────────────────────────────────────────────
// Generic, universally applicable intelligence streams — configurable per deployment
const MONITOR_CONFIGS = [
  { id: "cyber",        name: "Cyber Threats & Vulnerabilities", icon: "💻", region: "GLOBAL", category: "Cyber" },
  { id: "financial",   name: "Financial Crime & Fraud",         icon: "💰", region: "GLOBAL", category: "Financial Crime" },
  { id: "geopolitical",name: "Geopolitical Risk",               icon: "🌐", region: "GLOBAL", category: "Geopolitical" },
  { id: "physical",    name: "Physical Security Events",        icon: "🛡️", region: "GLOBAL", category: "Physical Security" },
  { id: "insider",     name: "Insider Threat Indicators",       icon: "🔍", region: "GLOBAL", category: "Insider" },
  { id: "reputational",name: "Reputational & Adverse Media",    icon: "📰", region: "GLOBAL", category: "Reputational" },
  { id: "sanctions",   name: "Sanctions & Regulatory Actions",  icon: "⚖️", region: "GLOBAL", category: "Compliance" },
  { id: "supply_chain",name: "Supply Chain & Third-Party Risk", icon: "🔗", region: "GLOBAL", category: "Supply Chain" },
  { id: "darkweb",     name: "Dark Web & Data Leak Monitoring", icon: "🕵️", region: "GLOBAL", category: "Cyber" },
];

export const razorRouter = router({
  // ── Monitor Configs ──────────────────────────────────────────────────────
  getMonitorConfigs: protectedProcedure.query(() => MONITOR_CONFIGS),

  // ── OSINT Feed ───────────────────────────────────────────────────────────
  getOsintFeed: protectedProcedure
    .input(z.object({
      monitorId: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      severity: z.string().max(1024).optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        let sql = `SELECT * FROM razor_osint_entries WHERE 1=1`;
        const params: any[] = [];
        if (input.monitorId) { sql += ` AND monitor_id = ?`; params.push(input.monitorId); }
        if (input.region) { sql += ` AND region = ?`; params.push(input.region); }
        if (input.severity) { sql += ` AND severity = ?`; params.push(input.severity); }
        const limitVal = Math.floor(Number(input.limit)) || 50;
        sql += ` ORDER BY created_at DESC LIMIT ${limitVal}`;
        const [rows] = await conn.execute(sql, params) as any[];
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  createOsintEntry: protectedProcedure
    .input(z.object({
      monitorId: z.string().max(1024),
      title: z.string().min(1),
      summary: z.string().max(100000),
      source: z.string().max(1024).optional(),
      sourceUrl: z.string().max(2048).optional(),
      region: z.string().max(1024).optional(),
      severity: z.enum(["low", "medium", "high", "critical"]).default("low"),
      category: z.string().max(1024).optional(),
      location: z.string().max(1024).optional(),
      lat: z.number().optional(),
      lng: z.number().optional(),
      escalated: z.boolean().default(false),
      dismissed: z.boolean().default(false),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        // Auto-geocode: if location provided but lat/lng missing, resolve coordinates
        let resolvedLat = input.lat ?? null;
        let resolvedLng = input.lng ?? null;
        if (input.location && (resolvedLat === null || resolvedLng === null)) {
          const coords = await geocodeLocation(input.location);
          if (coords) {
            resolvedLat = coords.lat;
            resolvedLng = coords.lng;
          }
        }

        const [result] = await conn.execute(`
          INSERT INTO razor_osint_entries
            (monitor_id, title, summary, source, source_url, region, severity, category, location, lat, lng, escalated, dismissed, analyst, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          input.monitorId, input.title, input.summary, input.source ?? null,
          input.sourceUrl ?? null, input.region ?? null, input.severity,
          input.category ?? null, input.location ?? null,
          resolvedLat, resolvedLng,
          input.escalated ? 1 : 0, input.dismissed ? 1 : 0,
          ctx.user.name ?? ctx.user.email ?? "Unknown", Date.now()
        ]) as any[];
        const newId = (result as any).insertId as number;
        if (input.escalated) {
          // Notify owner
          await notifyOwner({
            title: `🚨 RAZOR Escalation: ${input.title}`,
            content: `Monitor: ${input.monitorId}\nSeverity: ${input.severity}\nRegion: ${input.region ?? "Unknown"}\nSummary: ${input.summary}`,
          });
          // Send in-app notification to all team members
          try {
            await conn.execute(
              `INSERT INTO in_app_notifications (title, message, type, \`read\`, link, created_at)
               VALUES (?, ?, 'escalation', 0, ?, NOW())`,
              [
                `RAZOR Escalation: ${input.title}`,
                `${input.severity?.toUpperCase()} — ${input.region ?? 'GLOBAL'}: ${input.summary}`,
                `/razor`
              ]
            );
          } catch { /* non-blocking */ }
          // Send workspace notification (Slack/Teams/webhook)
          try {
            const { sendWorkspaceNotification } = await import('./workspaceIntegrations');
            await sendWorkspaceNotification(
              'razor_escalation',
              `🚨 RAZOR Escalation: ${input.title}`,
              `Severity: ${input.severity?.toUpperCase()}\nRegion: ${input.region ?? 'GLOBAL'}\nSummary: ${input.summary}`,
              input.severity === 'critical' ? 'critical' : 'warning',
              '/razor'
            );
          } catch { /* non-blocking */ }
        }
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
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
      dismissReason: z.string().max(500).optional(),
      severity: z.enum(["low", "medium", "high", "critical"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const { id, ...rest } = input;
        const sets: string[] = [];
        const params: any[] = [];
        if (rest.escalated !== undefined) { sets.push("escalated = ?"); params.push(rest.escalated ? 1 : 0); }
        if (rest.dismissed !== undefined) { sets.push("dismissed = ?"); params.push(rest.dismissed ? 1 : 0); }
        if (rest.dismissReason !== undefined) { sets.push("dismiss_reason = ?"); params.push(rest.dismissReason); }
        if (rest.severity !== undefined) { sets.push("severity = ?"); params.push(rest.severity); }
        if (sets.length === 0) return { success: true };
        params.push(id);
        await conn.execute(`UPDATE razor_osint_entries SET ${sets.join(", ")} WHERE id = ?`, params);
        // If escalated, send team notification
        if (rest.escalated === true) {
          try {
            const [rows] = await conn.execute(`SELECT title, summary, severity, region FROM razor_osint_entries WHERE id = ?`, [id]);
            const entry = (rows as any[])[0];
            if (entry) {
              await conn.execute(
                `INSERT INTO in_app_notifications (title, message, type, \`read\`, link, created_at) VALUES (?, ?, 'escalation', 0, ?, NOW())`,
                [`RAZOR Escalation: ${entry.title}`, `${(entry.severity || 'medium').toUpperCase()} \u2014 ${entry.region ?? 'GLOBAL'}: ${entry.summary}`, `/razor`]
              );
              const { sendWorkspaceNotification } = await import('./workspaceIntegrations');
              await sendWorkspaceNotification('razor_escalation', `\ud83d\udea8 RAZOR Escalation: ${entry.title}`, `Severity: ${(entry.severity || 'medium').toUpperCase()}\nRegion: ${entry.region ?? 'GLOBAL'}\nSummary: ${entry.summary}`, entry.severity === 'critical' ? 'critical' : 'warning', '/razor');
            }
          } catch { /* non-blocking */ }
        }
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // ── Watchlist ────────────────────────────────────────────────────────────
  getWatchlist: protectedProcedure
    .input(z.object({ category: z.string().max(1024).optional(), status: z.string().optional() }))
    .query(async ({ input, ctx }) => {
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
      description: z.string().max(100000).optional(),
      aliases: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
      linkedMonitors: z.string().max(1024).optional(),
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
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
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
    .mutation(async ({ input, ctx }) => {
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
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // ── Shift Brief ──────────────────────────────────────────────────────────
  getShiftBriefs: protectedProcedure
    .input(z.object({ limit: z.number().default(10) }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const shiftLimit = Math.floor(Number(input.limit)) || 10;
        const [rows] = await conn.execute(
          `SELECT * FROM razor_shift_briefs ORDER BY created_at DESC LIMIT ${shiftLimit}`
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
      title: z.string().max(512),
      summary: z.string().max(100000),
      monitorId: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      source: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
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
      monitorId: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      lookbackHours: z.number().default(72),
    }))
    .mutation(async ({ input, ctx }) => {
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
      context: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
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
  // ── Export Shift Brief to Google Slides ─────────────────────────────────────
  exportBriefToSlides: protectedProcedure
    .input(z.object({ briefId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const { exec } = await import("child_process");
      const { promisify } = await import("util");
      const execAsync = promisify(exec);
      const conn = await getRawConn();
      try {
        const [[brief]] = await conn.execute(
          `SELECT * FROM razor_shift_briefs WHERE id = ?`, [input.briefId]
        ) as any[];
        if (!brief) throw new TRPCError({ code: "NOT_FOUND", message: "Brief not found" });

        const briefContent = (brief as any).content as string;
        const shiftType = (brief as any).shift_type as string;
        const generatedBy = (brief as any).generated_by as string;
        const createdAt = new Date(Number((brief as any).created_at)).toLocaleString();

        // Parse sections from the brief content
        const lines = briefContent.split("\n");
        const sections: { title: string; body: string }[] = [];
        let currentTitle = "";
        let currentBody: string[] = [];
        for (const line of lines) {
          if (line.startsWith("## ")) {
            if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join("\n").trim() });
            currentTitle = line.replace("## ", "").trim();
            currentBody = [];
          } else if (!line.startsWith("# ")) {
            currentBody.push(line);
          }
        }
        if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join("\n").trim() });

        // Create a blank presentation
        const titleStr = "RAZOR " + shiftType + " Brief - " + createdAt;
        const { stdout: createStdout } = await execAsync(
          `gws slides presentations create --json '{"title": "${titleStr.replace(/'/g, "")}"}'`
        );
        const createResult = JSON.parse(createStdout);
        const presentationId = createResult.presentationId;
        const firstSlide = createResult.slides?.[0];

        const requests: any[] = [];

        // Update title slide
        if (firstSlide) {
          const titleEl = firstSlide.pageElements?.find((e: any) =>
            e.shape?.placeholder?.type === "CENTERED_TITLE" || e.shape?.placeholder?.type === "TITLE"
          );
          const subtitleEl = firstSlide.pageElements?.find((e: any) =>
            e.shape?.placeholder?.type === "SUBTITLE" || e.shape?.placeholder?.type === "BODY"
          );
          if (titleEl) {
            requests.push({ deleteText: { objectId: titleEl.objectId, textRange: { type: "ALL" } } });
            requests.push({ insertText: { objectId: titleEl.objectId, text: "RAZOR " + shiftType + " Brief", insertionIndex: 0 } });
          }
          if (subtitleEl) {
            requests.push({ deleteText: { objectId: subtitleEl.objectId, textRange: { type: "ALL" } } });
            requests.push({ insertText: { objectId: subtitleEl.objectId, text: "Generated: " + createdAt + "\nBy: " + generatedBy, insertionIndex: 0 } });
          }
        }

        // Add one slide per section (max 8)
        for (const section of sections.slice(0, 8)) {
          const ts = Date.now().toString(36);
          const rand = Math.random().toString(36).slice(2, 6);
          const newSlideId = "slide_" + ts + "_" + rand;
          const titleId = "title_" + newSlideId;
          const bodyId = "body_" + newSlideId;
          requests.push({
            createSlide: {
              objectId: newSlideId,
              slideLayoutReference: { predefinedLayout: "TITLE_AND_BODY" },
              placeholderIdMappings: [
                { layoutPlaceholder: { type: "TITLE" }, objectId: titleId },
                { layoutPlaceholder: { type: "BODY" }, objectId: bodyId },
              ],
            },
          });
          requests.push({ insertText: { objectId: titleId, text: section.title, insertionIndex: 0 } });
          const bodyText = section.body.replace(/^[*-] /gm, "\u2022 ").slice(0, 2000);
          requests.push({ insertText: { objectId: bodyId, text: bodyText || "No content", insertionIndex: 0 } });
        }

        if (requests.length > 0) {
          const batchBody = JSON.stringify({ requests });
          const safeBody = batchBody.replace(/'/g, "\'");
          await execAsync(
            `gws slides presentations batchUpdate --params '{"presentationId": "${presentationId}"}' --json '${safeBody}'`
          );
        }

        return {
          success: true,
          presentationId,
          url: "https://docs.google.com/presentation/d/" + presentationId + "/edit",
        };
      } finally {
        await conn.end();
      }
    }),

  /** Backfill lat/lng for existing entries that have a location but no coordinates */
  backfillGeocode: protectedProcedure
    .mutation(async ({ ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT id, location FROM razor_osint_entries WHERE lat IS NULL AND location IS NOT NULL AND location != '' LIMIT 50`
        ) as any[];
        let updated = 0;
        let failed = 0;
        for (const row of rows as any[]) {
          const coords = await geocodeLocation(row.location);
          if (coords) {
            await conn.execute(
              `UPDATE razor_osint_entries SET lat = ?, lng = ? WHERE id = ?`,
              [coords.lat, coords.lng, row.id]
            );
            updated++;
          } else {
            failed++;
          }
          // Small delay to avoid rate limiting
          await new Promise(r => setTimeout(r, 100));
        }
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true, updated, failed, remaining: (rows as any[]).length - updated - failed };
      } finally {
        await conn.end();
      }
    }),

  // ── MonitorCore Globe Data ─────────────────────────────────────────────────
  getGlobeData: protectedProcedure
    .input(z.object({
      layers: z.array(z.string()).default(["conflicts","hotspots","sanctions","military","cyber","natural"]),
      timeRange: z.enum(["24h","7d","30d","90d"]).default("7d"),
    }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const hoursMap: Record<string,number> = { "24h": 24, "7d": 168, "30d": 720, "90d": 2160 };
        const hours = hoursMap[input.timeRange] || 168;
        const cutoff = Date.now() - hours * 3600 * 1000;

        const REGION_COORDS: Record<string,[number,number]> = {
          "EMEA": [48.0, 15.0], "APAC": [25.0, 115.0], "AMER": [37.0, -95.0],
          "GLOBAL": [20.0, 0.0], "LATAM": [-15.0, -60.0],
          "MEA": [25.0, 45.0], "EU": [50.0, 10.0], "NA": [40.0, -100.0],
          "APAC-EAST": [35.0, 135.0], "APAC-SE": [10.0, 105.0],
        };

        const MONITOR_LAYER: Record<string,string> = {
          "cyber": "cyber", "insider": "cyber", "darkweb": "cyber",
          "financial": "sanctions", "sanctions": "sanctions",
          "geopolitical": "conflicts", "idc": "conflicts",
          "physical": "hotspots", "protest": "hotspots",
          "reputational": "hotspots", "supply_chain": "hotspots",
          "naval": "military", "worldleaders": "hotspots",
          "elections": "hotspots", "weather": "natural",
        };

        const [rows] = await conn.execute(
          `SELECT id, monitor_id, title, summary, severity, region, lat, lng, source, created_at
           FROM razor_osint_entries
           WHERE created_at >= ?
           ORDER BY created_at DESC
           LIMIT 600`,
          [cutoff]
        ) as any[];

        const jitter = () => (Math.random() - 0.5) * 10;
        const events = (rows as any[]).map((r: any) => {
          let lat = r.lat ? parseFloat(r.lat) : null;
          let lng = r.lng ? parseFloat(r.lng) : null;
          if (lat === null || lng === null || isNaN(lat) || isNaN(lng)) {
            const region = (r.region || "GLOBAL").toUpperCase();
            const coords = REGION_COORDS[region] || REGION_COORDS["GLOBAL"];
            lat = coords[0] + jitter();
            lng = coords[1] + jitter();
          }
          const layer = MONITOR_LAYER[r.monitor_id] || "hotspots";
          return {
            id: r.id, title: r.title, summary: r.summary, severity: r.severity,
            region: r.region, lat, lng, source: r.source, monitorId: r.monitor_id,
            layer, createdAt: r.created_at
          };
        }).filter((e: any) => input.layers.includes(e.layer));

        const [riskRows] = await conn.execute(
          `SELECT country_name AS country, iso_code,
            CASE risk_rating WHEN 'CRITICAL' THEN 95 WHEN 'HIGH' THEN 75 WHEN 'MEDIUM' THEN 50 WHEN 'LOW' THEN 25 ELSE 10 END AS risk_score,
            risk_rating AS risk_level
           FROM country_risk_register ORDER BY risk_score DESC LIMIT 250`
        ) as any[];

        const counts = { critical: 0, high: 0, severe: 0, medium: 0, low: 0, total: 0 };
        for (const e of events) {
          counts.total++;
          const s = (e.severity || "low").toLowerCase();
          if (s === "critical") counts.critical++;
          else if (s === "high") counts.high++;
          else if (s === "severe") counts.severe++;
          else if (s === "medium") counts.medium++;
          else counts.low++;
        }

        // Build choropleth map: iso_code → risk_score for the globe polygon layer
        const choropleth: Record<string, number> = {};
        for (const r of riskRows as any[]) {
          if (r.iso_code) choropleth[r.iso_code] = r.risk_score;
        }

        const watchlist = (riskRows as any[])
          .filter((r: any) => r.risk_score >= 70)
          .slice(0, 12)
          .map((r: any) => ({ country: r.country, riskScore: r.risk_score, riskLevel: r.risk_level }));

        const [feedRows] = await conn.execute(
          `SELECT id, monitor_id, title, summary, severity, region, source, created_at
           FROM razor_osint_entries
           WHERE dismissed = 0
           ORDER BY created_at DESC
           LIMIT 20`
        ) as any[];

        return { events, countryRisk: riskRows, choropleth, counts, watchlist, recentFeed: feedRows };
      } finally {
        await conn.end();
      }
    }),

  // ── Monitor Tile Management ────────────────────────────────────────────────
  getMonitorTiles: protectedProcedure
    .query(async () => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          'SELECT * FROM razor_monitor_tiles ORDER BY sort_order ASC'
        ) as any[];
        return (rows as any[]).map((r: any) => ({
          id: r.id, monitorId: r.monitor_id, label: r.label,
          description: r.description, layer: r.layer, icon: r.icon,
          region: r.region, active: !!r.active, sortOrder: r.sort_order,
          createdAt: r.created_at, updatedAt: r.updated_at,
        }));
      } finally { await conn.end(); }
    }),

  createMonitorTile: protectedProcedure
    .input(z.object({
      monitorId: z.string().min(1).max(64),
      label: z.string().min(1).max(128),
      description: z.string().optional().default(''),
      layer: z.enum(['conflicts','hotspots','cyber','sanctions','military','natural']).default('hotspots'),
      icon: z.string().optional().default('radio'),
      region: z.string().optional().default('GLOBAL'),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const ts = Date.now();
        const [maxRow] = await conn.execute('SELECT COALESCE(MAX(sort_order),0)+1 as next_order FROM razor_monitor_tiles') as any[];
        const nextOrder = (maxRow as any[])[0]?.next_order ?? 1;
        const [result] = await conn.execute(
          'INSERT INTO razor_monitor_tiles (monitor_id,label,description,layer,icon,region,active,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,1,?,?,?)',
          [input.monitorId, input.label, input.description, input.layer, input.icon, input.region, nextOrder, ts, ts]
        ) as any;
        return { success: true, id: (result as any).insertId };
      } finally { await conn.end(); }
    }),

  updateMonitorTile: protectedProcedure
    .input(z.object({
      id: z.number(),
      label: z.string().min(1).max(128).optional(),
      description: z.string().optional(),
      layer: z.enum(['conflicts','hotspots','cyber','sanctions','military','natural']).optional(),
      icon: z.string().optional(),
      region: z.string().optional(),
      active: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const ts = Date.now();
        const sets: string[] = ['updated_at = ?'];
        const vals: any[] = [ts];
        if (input.label !== undefined) { sets.push('label = ?'); vals.push(input.label); }
        if (input.description !== undefined) { sets.push('description = ?'); vals.push(input.description); }
        if (input.layer !== undefined) { sets.push('layer = ?'); vals.push(input.layer); }
        if (input.icon !== undefined) { sets.push('icon = ?'); vals.push(input.icon); }
        if (input.region !== undefined) { sets.push('region = ?'); vals.push(input.region); }
        if (input.active !== undefined) { sets.push('active = ?'); vals.push(input.active ? 1 : 0); }
        vals.push(input.id);
        await conn.execute(`UPDATE razor_monitor_tiles SET ${sets.join(', ')} WHERE id = ?`, vals);
        return { success: true };
      } finally { await conn.end(); }
    }),

  deleteMonitorTile: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        await conn.execute('DELETE FROM razor_monitor_tiles WHERE id = ?', [input.id]);
        return { success: true };
      } finally { await conn.end(); }
    }),

  reorderMonitorTiles: protectedProcedure
    .input(z.object({ orderedIds: z.array(z.number()) }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const ts = Date.now();
        for (let i = 0; i < input.orderedIds.length; i++) {
          await conn.execute(
            'UPDATE razor_monitor_tiles SET sort_order = ?, updated_at = ? WHERE id = ?',
            [i + 1, ts, input.orderedIds[i]]
          );
        }
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Globe Arc Data ─────────────────────────────────────────────────────────
  getGlobeArcs: protectedProcedure
    .input(z.object({
      timeRange: z.enum(['24h','7d','30d','90d']).default('7d'),
    }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const hoursMap: Record<string,number> = { '24h': 24, '7d': 168, '30d': 720, '90d': 2160 };
        const hours = hoursMap[input.timeRange] || 168;
        const cutoff = Date.now() - hours * 3600 * 1000;
        const [rows] = await conn.execute(
          `SELECT id, title, severity, region, lat, lng, monitor_id
           FROM razor_osint_entries
           WHERE created_at >= ? AND lat IS NOT NULL AND lng IS NOT NULL
             AND UPPER(severity) IN ('CRITICAL','HIGH','SEVERE')
           ORDER BY created_at DESC LIMIT 200`,
          [cutoff]
        ) as any[];
        const entries = (rows as any[]).map((r: any) => ({
          id: r.id, title: r.title, severity: r.severity,
          region: r.region, lat: parseFloat(r.lat), lng: parseFloat(r.lng),
          monitorId: r.monitor_id,
        }));
        const arcs: any[] = [];
        const used = new Set<number>();
        for (let i = 0; i < entries.length && arcs.length < 40; i++) {
          if (used.has(i)) continue;
          for (let j = i + 1; j < entries.length && arcs.length < 40; j++) {
            if (used.has(j)) continue;
            const a = entries[i], b = entries[j];
            const dlat = Math.abs(a.lat - b.lat);
            const dlng = Math.abs(a.lng - b.lng);
            if (dlat > 5 || dlng > 5) {
              const isCritical = (a.severity || '').toLowerCase() === 'critical' || (b.severity || '').toLowerCase() === 'critical';
              arcs.push({
                startLat: a.lat, startLng: a.lng,
                endLat: b.lat, endLng: b.lng,
                color: isCritical ? '#ef4444' : '#f97316',
                label: `${a.title} → ${b.title}`,
              });
              used.add(i); used.add(j);
              break;
            }
          }
        }
        return { arcs };
      } finally { await conn.end(); }
    }),

  // ── User Dashboard Layout ──────────────────────────────────────────────────
  getDashboardLayout: protectedProcedure
    .query(async ({ ctx }) => {
      const conn = await getRawConn();
      try {
        const userId = String((ctx.user as any).openId ?? ctx.user.id);
        const [rows] = await conn.execute(
          'SELECT layout_json FROM user_dashboard_layouts WHERE user_id = ?',
          [userId]
        ) as any[];
        if ((rows as any[]).length === 0) return { layout: null };
        return { layout: JSON.parse((rows as any[])[0].layout_json) };
      } finally { await conn.end(); }
    }),

  saveDashboardLayout: protectedProcedure
    .input(z.object({ layout: z.array(z.object({
      id: z.string(),
      enabled: z.boolean(),
      order: z.number(),
      size: z.enum(['sm','md','lg']).optional().default('md'),
    })) }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getRawConn();
      try {
        const userId = String((ctx.user as any).openId ?? ctx.user.id);
        const ts = Date.now();
        await conn.execute(
          `INSERT INTO user_dashboard_layouts (user_id, layout_json, updated_at)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE layout_json = VALUES(layout_json), updated_at = VALUES(updated_at)`,
          [userId, JSON.stringify(input.layout), ts]
        );
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Platform Configurator ─────────────────────────────────────────────────
  savePlatformConfig: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(80),
      tagline: z.string().max(120).default(''),
      accentColor: z.string().max(20).default('blue'),
      selectedModules: z.array(z.string()),
      defaultLanding: z.string().max(100).default('my-dashboard'),
    }))
    .mutation(async ({ ctx, input }) => {
      const conn = await getRawConn();
      try {
        const userId = String((ctx.user as any).openId ?? ctx.user.id);
        await conn.execute(
          `CREATE TABLE IF NOT EXISTS platform_configs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id VARCHAR(255) NOT NULL,
            config_name VARCHAR(80) NOT NULL,
            config_json TEXT NOT NULL,
            created_at BIGINT NOT NULL,
            INDEX idx_user (user_id)
          )` as any
        );
        await conn.execute(
          `INSERT INTO platform_configs (user_id, config_name, config_json, created_at) VALUES (?, ?, ?, ?)`,
          [userId, input.name, JSON.stringify(input), Date.now()]
        );
        return { success: true };
      } finally { await conn.end(); }
    }),

  getPlatformConfigs: protectedProcedure
    .query(async ({ ctx }) => {
      const conn = await getRawConn();
      try {
        const userId = String((ctx.user as any).openId ?? ctx.user.id);
        // Table may not exist yet — create it silently
        await conn.execute(
          `CREATE TABLE IF NOT EXISTS platform_configs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id VARCHAR(255) NOT NULL,
            config_name VARCHAR(80) NOT NULL,
            config_json TEXT NOT NULL,
            created_at BIGINT NOT NULL,
            INDEX idx_user (user_id)
          )` as any
        );
        const [rows] = await conn.execute(
          `SELECT config_json, created_at FROM platform_configs WHERE user_id = ? ORDER BY created_at DESC LIMIT 5`,
          [userId]
        ) as any[];
        return (rows as any[]).map((r: any) => {
          try { return { ...JSON.parse(r.config_json), createdAt: r.created_at }; }
          catch { return null; }
        }).filter(Boolean);
      } finally { await conn.end(); }
    }),

  // ── Org-level Platform Config (tenant white-label) ───────────────────────────
  saveOrgPlatformConfig: protectedProcedure
    .input(z.object({
      platformName: z.string().min(1).max(80),
      platformTagline: z.string().max(120).default(''),
      accentColor: z.string().max(20).default('blue'),
      activeModules: z.array(z.string()),
      defaultLanding: z.string().max(100).default('my-dashboard'),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
      const conn = await getRawConn();
      try {
        await conn.execute(
          `CREATE TABLE IF NOT EXISTS tenant_platform_configs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            config_json TEXT NOT NULL,
            updated_at BIGINT NOT NULL,
            updated_by VARCHAR(255) NOT NULL
          )` as any
        );
        const userId = String((ctx.user as any).openId ?? ctx.user.id);
        const ts = Date.now();
        const configJson = JSON.stringify({ ...input, updatedAt: ts, updatedBy: userId });
        // Upsert: delete old row and insert new (single-row table)
        await conn.execute(`DELETE FROM tenant_platform_configs` as any);
        await conn.execute(
          `INSERT INTO tenant_platform_configs (config_json, updated_at, updated_by) VALUES (?, ?, ?)`,
          [configJson, ts, userId]
        );
        // Update in-memory cache immediately
        const { setCachedOrgConfig } = await import('../moduleGating');
        setCachedOrgConfig({ ...input, updatedAt: ts, updatedBy: userId });
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Uploaded Location Sets ───────────────────────────────────────────
  bulkSaveLocationSet: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(512).optional(),
      locations: z.array(z.object({
        id: z.string(),
        name: z.string(),
        lat: z.number(),
        lng: z.number(),
        type: z.string().optional(),
        country: z.string().optional(),
        notes: z.string().optional(),
        riskLevel: z.string().optional(),
      })),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const now = Date.now();
        await conn.execute(
          `INSERT INTO uploaded_location_sets (userId, name, description, locations, locationCount, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [ctx.user.id, input.name, input.description ?? null, JSON.stringify(input.locations), input.locations.length, now, now]
        );
        return { success: true };
      } finally { await conn.end(); }
    }),

  getLocationSets: protectedProcedure
    .query(async ({ ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT id, name, description, locationCount, createdAt, updatedAt FROM uploaded_location_sets WHERE userId = ? ORDER BY createdAt DESC LIMIT 50`,
          [ctx.user.id]
        ) as any[];
        return rows as Array<{ id: number; name: string; description: string | null; locationCount: number; createdAt: number; updatedAt: number }>;
      } finally { await conn.end(); }
    }),

  getLocationSet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT * FROM uploaded_location_sets WHERE id = ? AND userId = ?`,
          [input.id, ctx.user.id]
        ) as any[];
        const row = (rows as any[])[0];
        if (!row) throw new TRPCError({ code: 'NOT_FOUND' });
        return { ...row, locations: JSON.parse(row.locations) };
      } finally { await conn.end(); }
    }),

  deleteLocationSet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute(
          `DELETE FROM uploaded_location_sets WHERE id = ? AND userId = ?`,
          [input.id, ctx.user.id]
        );
        return { success: true };
      } finally { await conn.end(); }
    }),

  getOrgPlatformConfig: protectedProcedure
    .query(async () => {
      const conn = await getRawConn();
      try {
        await conn.execute(
          `CREATE TABLE IF NOT EXISTS tenant_platform_configs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            config_json TEXT NOT NULL,
            updated_at BIGINT NOT NULL,
            updated_by VARCHAR(255) NOT NULL
          )` as any
        );
        const [rows] = await conn.execute(
          `SELECT config_json FROM tenant_platform_configs ORDER BY updated_at DESC LIMIT 1`
        ) as any[];
        if (!(rows as any[]).length) return null;
        try {
          const cfg = JSON.parse((rows as any[])[0].config_json);
          // Warm the in-memory cache
          const { setCachedOrgConfig } = await import('../moduleGating');
          setCachedOrgConfig(cfg);
          return cfg;
        } catch { return null; }
      } finally { await conn.end(); }
    }),

  // ── Saved Searches ──────────────────────────────────────────────────────────
  listSavedSearches: protectedProcedure
    .query(async ({ ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT * FROM razor_saved_searches ORDER BY created_at DESC`
        ) as any[];
        return (rows as any[]).map((r: any) => ({
          id: r.id, name: r.name, description: r.description,
          query: r.query_text, region: r.region, severity: r.severity,
          monitors: r.monitors, cadence: r.cadence, isActive: !!r.is_active,
          lastRunAt: r.last_run_at, nextRunAt: r.next_run_at,
          createdBy: r.created_by, createdAt: r.created_at,
        }));
      } finally { await conn.end(); }
    }),

  createSavedSearch: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(1024).optional(),
      query: z.string().max(2048),
      region: z.string().max(64).optional(),
      severity: z.string().max(64).optional(),
      monitors: z.string().max(1024).optional(),
      cadence: z.enum(["manual", "hourly", "daily", "weekly"]).default("manual"),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const now = Date.now();
        let nextRun: number | null = null;
        if (input.cadence !== "manual") {
          const intervals: Record<string, number> = { hourly: 3600000, daily: 86400000, weekly: 604800000 };
          nextRun = now + (intervals[input.cadence] ?? 86400000);
        }
        const [result] = await conn.execute(
          `INSERT INTO razor_saved_searches (name, description, query_text, region, severity, monitors, cadence, is_active, last_run_at, next_run_at, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, NULL, ?, ?, ?)`,
          [input.name, input.description ?? null, input.query, input.region ?? null,
           input.severity ?? null, input.monitors ?? null, input.cadence,
           nextRun, ctx.user.name ?? ctx.user.email ?? "Unknown", now]
        ) as any[];
        return { success: true, id: (result as any).insertId };
      } finally { await conn.end(); }
    }),

  updateSavedSearch: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(256).optional(),
      cadence: z.enum(["manual", "hourly", "daily", "weekly"]).optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const sets: string[] = [];
        const params: any[] = [];
        if (input.name !== undefined) { sets.push("name = ?"); params.push(input.name); }
        if (input.cadence !== undefined) {
          sets.push("cadence = ?"); params.push(input.cadence);
          if (input.cadence !== "manual") {
            const intervals: Record<string, number> = { hourly: 3600000, daily: 86400000, weekly: 604800000 };
            sets.push("next_run_at = ?"); params.push(Date.now() + (intervals[input.cadence] ?? 86400000));
          } else {
            sets.push("next_run_at = NULL");
          }
        }
        if (input.isActive !== undefined) { sets.push("is_active = ?"); params.push(input.isActive ? 1 : 0); }
        if (sets.length === 0) return { success: true };
        params.push(input.id);
        await conn.execute(`UPDATE razor_saved_searches SET ${sets.join(", ")} WHERE id = ?`, params);
        return { success: true };
      } finally { await conn.end(); }
    }),

  deleteSavedSearch: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const conn = await getRawConn();
      try {
        await conn.beginTransaction();
        await conn.execute(`DELETE FROM razor_search_results WHERE search_id = ?`, [input.id]);
        await conn.execute(`DELETE FROM razor_saved_searches WHERE id = ?`, [input.id]);
        await conn.commit();
        return { success: true };
      } catch (txErr) {
        await conn.rollback();
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete search' });
      } finally { await conn.end(); }
    }),

  // ── Execute Search & Store Results ──────────────────────────────────────────
  executeSearch: protectedProcedure
    .input(z.object({
      searchId: z.number().optional(),
      query: z.string().max(2048),
      region: z.string().max(64).optional(),
      severity: z.string().max(64).optional(),
      monitors: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        // Build the search query against razor_osint_entries
        let sql = `SELECT id, monitor_id, title, summary, source, source_url, region, severity, category, location, lat, lng, escalated, dismissed, analyst, created_at
                   FROM razor_osint_entries WHERE dismissed = 0`;
        const params: any[] = [];

        if (input.query) {
          sql += ` AND (title LIKE ? OR summary LIKE ?)`;
          const like = `%${input.query}%`;
          params.push(like, like);
        }
        if (input.region && input.region !== "ALL") {
          sql += ` AND region = ?`; params.push(input.region);
        }
        if (input.severity && input.severity !== "ALL") {
          sql += ` AND severity = ?`; params.push(input.severity);
        }
        if (input.monitors) {
          const monitorList = input.monitors.split(",").map(m => m.trim()).filter(Boolean);
          if (monitorList.length > 0) {
            sql += ` AND monitor_id IN (${monitorList.map(() => "?").join(",")})`;
            params.push(...monitorList);
          }
        }
        sql += ` ORDER BY created_at DESC LIMIT 200`;

        const [rows] = await conn.execute(sql, params) as any[];
        const results = rows as any[];
        const now = Date.now();

        // Store search results in the database
        const resultSummary = results.map((r: any) => ({
          id: r.id, title: r.title, severity: r.severity,
          region: r.region, monitor_id: r.monitor_id,
          source: r.source, created_at: r.created_at,
        }));

        await conn.execute(
          `INSERT INTO razor_search_results (search_id, query_text, region, severity, monitors, result_count, results_json, executed_by, executed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.searchId ?? null, input.query, input.region ?? null,
           input.severity ?? null, input.monitors ?? null,
           results.length, JSON.stringify(resultSummary),
           ctx.user.name ?? ctx.user.email ?? "Unknown", now]
        );

        // Update last_run_at on the saved search if applicable
        if (input.searchId) {
          const [[search]] = await conn.execute(
            `SELECT cadence FROM razor_saved_searches WHERE id = ?`, [input.searchId]
          ) as any[];
          const cadence = (search as any)?.cadence;
          const intervals: Record<string, number> = { hourly: 3600000, daily: 86400000, weekly: 604800000 };
          const nextRun = cadence && cadence !== "manual" ? now + (intervals[cadence] ?? 86400000) : null;
          await conn.execute(
            `UPDATE razor_saved_searches SET last_run_at = ?, next_run_at = ? WHERE id = ?`,
            [now, nextRun, input.searchId]
          );
        }

        return { resultCount: results.length, results, executedAt: now };
      } finally { await conn.end(); }
    }),

  // ── Search Results History ──────────────────────────────────────────────────
  listSearchResults: protectedProcedure
    .input(z.object({
      searchId: z.number().optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        let sql = `SELECT id, search_id, query_text, region, severity, monitors, result_count, executed_by, executed_at FROM razor_search_results`;
        const params: any[] = [];
        if (input.searchId !== undefined) {
          sql += ` WHERE search_id = ?`; params.push(input.searchId);
        }
        const resultLimit = Math.floor(Number(input.limit)) || 50;
        sql += ` ORDER BY executed_at DESC LIMIT ${resultLimit}`;
        const [rows] = await conn.execute(sql, params) as any[];
        return (rows as any[]).map((r: any) => ({
          id: r.id, searchId: r.search_id, query: r.query_text,
          region: r.region, severity: r.severity, monitors: r.monitors,
          resultCount: r.result_count, executedBy: r.executed_by, executedAt: r.executed_at,
        }));
      } finally { await conn.end(); }
    }),

  getSearchResultDetail: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const [[row]] = await conn.execute(
          `SELECT * FROM razor_search_results WHERE id = ?`, [input.id]
        ) as any[];
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Search result not found" });
        return {
          id: (row as any).id, searchId: (row as any).search_id,
          query: (row as any).query_text, region: (row as any).region,
          severity: (row as any).severity, monitors: (row as any).monitors,
          resultCount: (row as any).result_count,
          results: JSON.parse((row as any).results_json || "[]"),
          executedBy: (row as any).executed_by, executedAt: (row as any).executed_at,
        };
      } finally { await conn.end(); }
    }),

  // ── Request → RAZOR Pipeline ──────────────────────────────────────────────
  /** Create a RAZOR OSINT entry from a service request */
  createFromRequest: protectedProcedure
    .input(z.object({
      requestId: z.number(),
      monitorId: z.string().max(64).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        // Fetch the service request
        const [[sr]] = await conn.execute(
          `SELECT id, requestRef, requesterName, requestType, priority, region, subjectName, subjectType, subjectRegion, sr_title, sr_description, linkedCaseId FROM service_requests WHERE id = ?`,
          [input.requestId]
        ) as any[];
        if (!sr) throw new TRPCError({ code: 'NOT_FOUND', message: 'Service request not found' });

        const title = (sr as any).sr_title || (sr as any).subjectName || `Request ${(sr as any).requestRef}`;
        const summary = (sr as any).sr_description || `Service request ${(sr as any).requestRef} — ${(sr as any).requestType}`;
        const region = (sr as any).subjectRegion || (sr as any).region || 'GLOBAL';
        const severity = (sr as any).priority === 'critical' ? 'critical' : (sr as any).priority === 'high' ? 'high' : 'medium';
        const monitorId = input.monitorId || 'service-requests';
        const now = Date.now();

        // Create OSINT entry
        await conn.execute(
          `INSERT INTO razor_osint_entries (monitor_id, title, summary, severity, region, source, source_url, location, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [monitorId, title, summary, severity, region, `Service Request: ${(sr as any).requestRef}`, null, (sr as any).subjectRegion || null, ctx.user.openId, now]
        );

        // Get the new entry ID
        const [[newEntry]] = await conn.execute(`SELECT LAST_INSERT_ID() as id`) as any[];
        const entryId = (newEntry as any).id;

        // Link the service request to the RAZOR entry
        await conn.execute(
          `UPDATE service_requests SET additionalNotes = CONCAT(COALESCE(additionalNotes, ''), ?) WHERE id = ?`,
          [`\n[RAZOR Entry #${entryId} created at ${new Date(now).toISOString()}]`, input.requestId]
        );

        return { success: true, entryId, title };
      } finally { await conn.end(); }
    }),

  /** Get service requests that can be linked to RAZOR */
  getLinkedRequests: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).optional() }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT id, requestRef, requesterName, requestType, priority, region, subjectName, subjectType, sr_title, sr_status, createdAt
           FROM service_requests
           WHERE sr_status IN ('approved', 'active') AND deletedAt IS NULL
           ORDER BY createdAt DESC LIMIT ?`,
          [input.limit ?? 20]
        );
        return (rows as any[]).map(r => ({
          id: r.id, requestRef: r.requestRef, requesterName: r.requesterName,
          requestType: r.requestType, priority: r.priority, region: r.region,
          subjectName: r.subjectName, subjectType: r.subjectType,
          title: r.sr_title, status: r.sr_status, createdAt: r.createdAt,
        }));
      } finally { await conn.end(); }
    }),

  /** Get cases linked to RAZOR entries */
  getLinkedCases: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).optional() }))
    .query(async ({ input }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(
          `SELECT c.id, c.caseRef, c.title, c.status, c.priority, c.region, c.serviceType, c.analyst, c.createdAt, c.razor_entry_id
           FROM cases c
           WHERE c.razor_entry_id IS NOT NULL AND c.deletedAt IS NULL
           ORDER BY c.createdAt DESC LIMIT ?`,
          [input.limit ?? 20]
        );
        return rows as any[];
      } finally { await conn.end(); }
    }),
});

// ─── RSS Feed Source Management (appended) ────────────────────────────────────
// Note: These are added as a separate export to be merged into razorRouter above
// They are accessed via trpc.razor.* after wiring in routers.ts
