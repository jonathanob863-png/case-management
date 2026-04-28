/**
 * RAZOR Intelligence Dashboard — tRPC Router
 * Covers: monitor configs, OSINT feed, escalations, watchlist, shift brief, AI Sentinel, AI Threat Classifier
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { disciplinedLLM } from "../services/aiDiscipline";
import { notifyOwner } from "../_core/notification";
import { makeRequest, GeocodingResult } from "../_core/map";
import { rawQuery, rawExecute, rawTransaction } from "../rawDb";
import { getDb } from "../db";
import {
  razorOsintEntries, razorWatchlist, razorShiftBriefs,
  razorSearchResults, razorSavedSearches,
} from "../../drizzle/schema";
import { eq, desc, and, sql, inArray, isNull, or, like, gte, lte } from "drizzle-orm";
import { cacheDel } from "../cache";
import { US_NEWS_DOMAIN_SET, US_NEWS_DOMAINS } from "../usNewsDomains";
import { logger } from "../logger";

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
  { id: "cyber",        name: "Monitoring Task 1", icon: "💻", region: "GLOBAL", category: "Cyber" },
  { id: "financial",   name: "Monitoring Task 2", icon: "💰", region: "GLOBAL", category: "Financial Crime" },
  { id: "geopolitical",name: "Monitoring Task 3", icon: "🌐", region: "GLOBAL", category: "Geopolitical" },
  { id: "physical",    name: "Monitoring Task 4", icon: "🛡️", region: "GLOBAL", category: "Physical Security" },
  { id: "insider",     name: "Monitoring Task 5", icon: "🔍", region: "GLOBAL", category: "Insider" },
  { id: "reputational",name: "Monitoring Task 6", icon: "📰", region: "GLOBAL", category: "Reputational" },
  { id: "sanctions",   name: "Monitoring Task 7", icon: "⚖️", region: "GLOBAL", category: "Compliance" },
  { id: "supply_chain",name: "Monitoring Task 8", icon: "🔗", region: "GLOBAL", category: "Supply Chain" },
  { id: "darkweb",     name: "Monitoring Task 9", icon: "🕵️", region: "GLOBAL", category: "Cyber" },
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
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return { items: [], total: 0 };
        const conditions: any[] = [];
        if (input.monitorId) conditions.push(eq(razorOsintEntries.monitorId, input.monitorId));
        if (input.region) conditions.push(eq(razorOsintEntries.region, input.region));
        if (input.severity) conditions.push(eq(razorOsintEntries.severity, input.severity as any));
        const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
        const limitVal = Math.floor(Number(input.limit)) || 50;
        const offsetVal = Math.floor(Number(input.offset)) || 0;
        const [rows, countResult] = await Promise.all([
          db.select().from(razorOsintEntries)
            .where(whereClause)
            .orderBy(desc(razorOsintEntries.createdAt))
            .limit(limitVal)
            .offset(offsetVal),
          db.select({ count: sql<number>`count(*)` }).from(razorOsintEntries)
            .where(whereClause),
        ]);
        return { items: rows as any[], total: Number(countResult[0]?.count ?? 0) };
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

        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const result = await db.insert(razorOsintEntries).values({
          monitorId: input.monitorId,
          title: input.title,
          summary: input.summary,
          source: input.source ?? null,
          sourceUrl: input.sourceUrl ?? null,
          region: input.region ?? null,
          severity: input.severity as any,
          category: input.category ?? null,
          location: input.location ?? null,
          lat: resolvedLat?.toString() ?? null,
          lng: resolvedLng?.toString() ?? null,
          escalated: input.escalated ? 1 : 0,
          dismissed: input.dismissed ? 1 : 0,
          analyst: ctx.user.name ?? ctx.user.email ?? "Unknown",
          createdAt: Date.now(),
        });
        const newId = Number(result[0].insertId);
        if (input.escalated) {
          // Notify owner
          await notifyOwner({
            title: `🚨 RAZOR Escalation: ${input.title}`,
            content: `Monitor: ${input.monitorId}\nSeverity: ${input.severity}\nRegion: ${input.region ?? "Unknown"}\nSummary: ${input.summary}`,
          });
          // Send in-app notification to all team members
          try {
            await rawExecute(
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
          // SSE broadcast for real-time dashboard
          import("../sseEventBus.js").then(({ sseBroadcast }) =>
            sseBroadcast("razor:escalation", { id: newId, title: input.title, severity: input.severity, region: input.region })
          ).catch(() => {});
        }
        // SSE broadcast for new RAZOR entry
        import("../sseEventBus.js").then(({ sseBroadcast }) =>
          sseBroadcast("razor:created", { id: newId, title: input.title, escalated: input.escalated })
        ).catch(() => {});
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true, id: newId };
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
        const { id, ...rest } = input;
        const sets: string[] = [];
        const params: any[] = [];
        if (rest.escalated !== undefined) { sets.push("escalated = ?"); params.push(rest.escalated ? 1 : 0); }
        if (rest.dismissed !== undefined) { sets.push("dismissed = ?"); params.push(rest.dismissed ? 1 : 0); }
        if (rest.dismissReason !== undefined) { sets.push("dismiss_reason = ?"); params.push(rest.dismissReason); }
        if (rest.severity !== undefined) { sets.push("severity = ?"); params.push(rest.severity); }
        if (sets.length === 0) return { success: true };
        params.push(id);
        await rawExecute(`UPDATE razor_osint_entries SET ${sets.join(", ")} WHERE id = ?`, params);
        // If escalated, send team notification
        if (rest.escalated === true) {
          try {
            const rows = await rawQuery(`SELECT title, summary, severity, region FROM razor_osint_entries WHERE id = ?`, [id]) as any[];
            const entry = (rows as any[])[0];
            if (entry) {
              await rawExecute(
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
    }),

  // ── Watchlist ────────────────────────────────────────────────────────────
  getWatchlist: protectedProcedure
    .input(z.object({ category: z.string().max(1024).optional(), status: z.string().optional() }))
    .query(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return [];
        const conditions: any[] = [];
        if (input.category) conditions.push(eq(razorWatchlist.category, input.category as any));
        if (input.status) conditions.push(eq(razorWatchlist.status, input.status as any));
        const rows = await db.select().from(razorWatchlist)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(razorWatchlist.priority), desc(razorWatchlist.createdAt));
        return rows as any[];
    }),

  createWatchlistEntry: protectedProcedure
    .input(z.object({
      subject: z.string().min(1),
      category: z.enum(["person", "location", "organisation", "keyword", "vessel", "vehicle"]),
      description: z.string().max(100000).optional(),
      aliases: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      priority: z.enum(['low', 'medium', 'high']).default('medium'),
      status: z.enum(['active', 'inactive', 'archived']).default('active'),
      assignee: z.string().max(256).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const result = await db.insert(razorWatchlist).values({
          subject: input.subject,
          category: input.category as any,
          description: input.description ?? null,
          aliases: input.aliases ?? null,
          region: input.region ?? null,
          priority: input.priority as any,
          status: input.status as any,
          createdBy: ctx.user.name ?? ctx.user.email ?? "Unknown",
          createdAt: Date.now(),
        });
        return { success: true, id: Number(result[0].insertId) };
    }),

  updateWatchlistEntry: protectedProcedure
    .input(z.object({
      id: z.number(),
      priority: z.enum(['low', 'medium', 'high']).optional(),
      status: z.enum(['active', 'inactive', 'archived']).optional(),
      assignee: z.string().max(256).optional(),
    }))
    .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const updateData: Record<string, any> = {};
        if (input.priority) updateData.priority = input.priority;
        if (input.status) updateData.status = input.status;
        if (Object.keys(updateData).length === 0) return { success: true };
        await db.update(razorWatchlist).set(updateData).where(eq(razorWatchlist.id, input.id));
        return { success: true };
    }),

  deleteWatchlistEntry: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.delete(razorWatchlist).where(eq(razorWatchlist.id, input.id));
        return { success: true };
    }),

  // ── Shift Brief ──────────────────────────────────────────────────────────
  getShiftBriefs: protectedProcedure
    .query(async () => {
        const db = await getDb();
        if (!db) return [];
        const rows = await db.select().from(razorShiftBriefs)
          .orderBy(desc(razorShiftBriefs.createdAt))
          .limit(100);
        return rows as any[];
    }),

  getShiftBrief: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const rows = await db.select().from(razorShiftBriefs).where(eq(razorShiftBriefs.id, input.id));
        if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Brief not found" });
        return rows[0] as any;
    }),

  generateShiftBrief: protectedProcedure
    .input(z.object({
      shiftType: z.string().min(1).max(256),
      customInstructions: z.string().max(4096).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
        const osintRows = await rawQuery(`
          SELECT title, summary, severity, region, source, created_at
          FROM razor_osint_entries
          WHERE dismissed = 0 AND created_at >= ?
          ORDER BY created_at DESC
          LIMIT 100
        `, [Date.now() - 24 * 3600 * 1000]) as any[];

        const watchlistRows = await rawQuery(`
          SELECT subject, category, description, priority, status, assignee, created_at
          FROM razor_watchlist
          WHERE status = 'active'
          ORDER BY priority DESC, created_at DESC
          LIMIT 50
        `) as any[];

        const recentEscalations = await rawQuery(`
          SELECT title, summary, severity, region
          FROM razor_osint_entries
          WHERE escalated = 1 AND created_at >= ?
          ORDER BY created_at DESC
          LIMIT 20
        `, [Date.now() - 7 * 24 * 3600 * 1000]) as any[];

        const osintContext = osintRows.map((r: any) => `- ${r.title} (Severity: ${r.severity}, Region: ${r.region})`).join("\n");
        const watchlistContext = watchlistRows.map((r: any) => `- ${r.subject} (Category: ${r.category}, Priority: ${r.priority})`).join("\n");
        const escalationContext = recentEscalations.map((r: any) => `- ${r.title} (Severity: ${r.severity}, Region: ${r.region})`).join("\n");

        const prompt = `
          Generate a concise shift brief for a security operations center. The brief should be in Markdown format.

          Shift Type: ${input.shiftType}
          Date: ${new Date().toISOString()}

          ## Key Intelligence Summary (Last 24 Hours)
          Summarize the most critical OSINT alerts from the past day. Focus on high-impact events.
          ${osintContext}

          ## Watchlist & High-Risk Entities
          Provide updates on key entities being monitored. Note any changes in status or priority.
          ${watchlistContext}

          ## Recent Escalations (Last 7 Days)
          List any items that were recently escalated for further action.
          ${escalationContext}

          ## Analyst Actions & Recommendations
          Based on the above, suggest 3-5 priority actions for the incoming shift.

          ${input.customInstructions ? `\n## Special Instructions\n${input.customInstructions}` : ""}
        `;

        const llmResponse = await invokeLLM({
          messages: [
            { role: "system", content: "You are an intelligence operations shift briefing generator. Produce concise, actionable shift handover briefs." },
            { role: "user", content: prompt },
          ],
        });
        const briefContent = llmResponse.choices?.[0]?.message?.content ?? "";

        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const result = await db.insert(razorShiftBriefs).values({
          shiftType: input.shiftType,
          content: briefContent,
          generatedBy: ctx.user.name ?? ctx.user.email ?? "Unknown",
          createdAt: Date.now(),
        });

        return { success: true, id: Number(result[0].insertId), content: briefContent };
    }),

  deleteShiftBrief: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.delete(razorShiftBriefs).where(eq(razorShiftBriefs.id, input.id));
        return { success: true };
    }),
  // ── Shift Brief Acknowledgement ──────────────────────────────────────────
  acknowledgeBrief: protectedProcedure
    .input(z.object({ briefId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `CREATE TABLE IF NOT EXISTS razor_shift_acks (
          id INT AUTO_INCREMENT PRIMARY KEY,
          brief_id INT NOT NULL,
          user_id INT NOT NULL,
          user_name VARCHAR(200),
          acknowledged_at BIGINT NOT NULL,
          UNIQUE KEY uq_ack (brief_id, user_id)
        )` as any
      );
      try {
        await rawExecute(
          `INSERT IGNORE INTO razor_shift_acks (brief_id, user_id, user_name, acknowledged_at) VALUES (?, ?, ?, ?)`,
          [input.briefId, ctx.user.id, ctx.user.name ?? "Unknown", Date.now()]
        );
      } catch { /* duplicate — already acked */ }
      return { success: true };
    }),

  getBriefAcks: protectedProcedure
    .input(z.object({ briefId: z.number() }))
    .query(async ({ input }) => {
      try {
        const rows = await rawQuery(
          `SELECT user_id, user_name, acknowledged_at FROM razor_shift_acks WHERE brief_id = ? ORDER BY acknowledged_at ASC`,
          [input.briefId]
        ) as any[];
        return rows.map((r: any) => ({ userId: r.user_id, userName: r.user_name, acknowledgedAt: Number(r.acknowledged_at) }));
      } catch {
        return [];
      }
    }),

  getAckSummary: protectedProcedure
    .input(z.object({ briefId: z.number() }))
    .query(async ({ input }) => {
      try {
        const acks = await rawQuery(
          `SELECT user_id, user_name, acknowledged_at FROM razor_shift_acks WHERE brief_id = ? ORDER BY acknowledged_at ASC`,
          [input.briefId]
        ) as any[];
        // Get all team members who should acknowledge (users who logged in within last 7 days)
        const activeUsers = await rawQuery(
          `SELECT id, name FROM users WHERE last_login_at > ? ORDER BY name ASC`,
          [Date.now() - 7 * 24 * 60 * 60 * 1000]
        ) as any[];
        const ackedIds = new Set(acks.map((a: any) => a.user_id));
        const pending = activeUsers.filter((u: any) => !ackedIds.has(u.id)).map((u: any) => ({ userId: u.id, userName: u.name }));
        return {
          total: activeUsers.length,
          acknowledged: acks.length,
          pending: pending.length,
          acks: acks.map((a: any) => ({ userId: a.user_id, userName: a.user_name, acknowledgedAt: Number(a.acknowledged_at) })),
          pendingUsers: pending,
        };
      } catch {
        return { total: 0, acknowledged: 0, pending: 0, acks: [], pendingUsers: [] };
      }
    }),

  // ── Export Shift Brief to Google Slides ─────────────────────────────────────
  exportBriefToSlides: protectedProcedure
    .input(z.object({ briefId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const { exec } = await import("child_process");
      const { promisify } = await import("util");
      const execAsync = promisify(exec);
        const _rows = await rawQuery(
          `SELECT * FROM razor_shift_briefs WHERE id = ?`, [input.briefId]
        ) as any[];
        const brief = _rows[0];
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
          const safeBody = batchBody.replace(/'/g, "\\'");
          await execAsync(
            `gws slides presentations batchUpdate --params '{"presentationId": "${presentationId}"}' --json '${safeBody}'`
          );
        }

        return {
          success: true,
          presentationId,
          url: "https://docs.google.com/presentation/d/" + presentationId + "/edit",
        };
    }),

  /** Backfill lat/lng for existing entries that have a location but no coordinates */
  backfillGeocode: protectedProcedure
    .mutation(async ({ ctx }) => {
        const db = await getDb();
        if (!db) return { success: false, updated: 0, failed: 0, remaining: 0 };
        const rows = await db.select({ id: razorOsintEntries.id, location: razorOsintEntries.location })
          .from(razorOsintEntries)
          .where(and(
            isNull(razorOsintEntries.lat),
            sql`${razorOsintEntries.location} IS NOT NULL AND ${razorOsintEntries.location} != ''`
          ))
          .limit(50);
        let updated = 0;
        let failed = 0;
        for (const row of rows) {
          const coords = await geocodeLocation(row.location!);
          if (coords) {
            await db.update(razorOsintEntries)
              .set({ lat: coords.lat.toString(), lng: coords.lng.toString() })
              .where(eq(razorOsintEntries.id, row.id));
            updated++;
          } else {
            failed++;
          }
          await new Promise(r => setTimeout(r, 100));
        }
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true, updated, failed, remaining: rows.length - updated - failed };
    }),

  // ── MonitorCore Globe Data ─────────────────────────────────────────────────
  getGlobeData: protectedProcedure
    .input(z.object({
      layers: z.array(z.string()).default(["conflicts","hotspots","sanctions","military","cyber","natural"]),
      timeRange: z.enum(["24h","7d","30d","90d"]).default("7d"),
    }))
    .query(async ({ input }) => {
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

        const rows = await rawQuery(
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

        const riskRows = await rawQuery(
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

        const feedRows = await rawQuery(
          `SELECT id, monitor_id, title, summary, severity, region, source, created_at
           FROM razor_osint_entries
           WHERE dismissed = 0
           ORDER BY created_at DESC
           LIMIT 20`
        ) as any[];

        return { events, countryRisk: riskRows, choropleth, counts, watchlist, recentFeed: feedRows };
    }),

  // ── Monitor Tile Management ────────────────────────────────────────────────
  getMonitorTiles: protectedProcedure
    .query(async () => {
        const rows = await rawQuery(`SELECT * FROM razor_monitor_tiles ORDER BY sort_order ASC`) as any[];
        return (rows as any[]).map(r => ({
          id: String(r.id),
          monitorId: r.monitor_id,
          title: r.label,
          type: r.layer,
          order: r.sort_order,
          active: !!r.active,
          description: r.description,
          icon: r.icon,
          region: r.region,
          params: {},
        }));
    }),

  saveMonitorTiles: protectedProcedure
    .input(z.array(z.object({
      id: z.string(),
      title: z.string(),
      type: z.string(),
      order: z.number(),
      params: z.any(),
    })))
    .mutation(async ({ input }) => {
        try {
          await rawTransaction(async (conn) => {
            await conn.execute("DELETE FROM razor_monitor_tiles", []);
            for (const tile of input) {
              await conn.execute(
                `INSERT INTO razor_monitor_tiles (monitor_id, label, layer, sort_order, active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)`,
                [tile.id, tile.title, tile.type, tile.order, Date.now(), Date.now()]
              );
            }
          });
          return { success: true };
        } catch (err) {
          throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to save tiles' });
        }
    }),

  // ── AI Sentinel ──────────────────────────────────────────────────────────
  getSentinelConfig: protectedProcedure
    .query(async () => {
        const rows = await rawQuery(`SELECT config_json FROM razor_sentinel_config ORDER BY updated_at DESC LIMIT 1`) as any[];
        if (!(rows as any[]).length) return null;
        try {
          return JSON.parse((rows as any[])[0].config_json);
        } catch { return null; }
    }),

  saveSentinelConfig: protectedProcedure
    .input(z.any())
    .mutation(async ({ input, ctx }) => {
        const userId = ctx.user.name ?? ctx.user.email ?? "Unknown";
        const ts = Date.now();
        const configJson = JSON.stringify({ ...input, updatedAt: ts, updatedBy: userId });
        // Upsert: delete old row and insert new (single-row table)
        await rawExecute(`DELETE FROM razor_sentinel_config`);
        await rawExecute(
          `INSERT INTO razor_sentinel_config (config_json, updated_at, updated_by) VALUES (?, ?, ?)`,
          [configJson, ts, userId]
        );
        return { success: true };
    }),

  // ── AI Threat Classifier ───────────────────────────────────────────────────
  getThreatClassifierConfig: protectedProcedure
    .query(async () => {
        const rows = await rawQuery(`SELECT config_json FROM tenant_platform_configs ORDER BY updated_at DESC LIMIT 1`) as any[];
        if (!(rows as any[]).length) return null;
        try {
          return JSON.parse((rows as any[])[0].config_json);
        } catch { return null; }
    }),

  saveThreatClassifierConfig: protectedProcedure
    .input(z.any())
    .mutation(async ({ input, ctx }) => {
        const userId = ctx.user.name ?? ctx.user.email ?? "Unknown";
        const ts = Date.now();
        const configJson = JSON.stringify({ ...input, updatedAt: ts, updatedBy: userId });
        // Upsert: delete old row and insert new (single-row table)
        await rawExecute(`DELETE FROM tenant_platform_configs` as any);
        await rawExecute(
          `INSERT INTO tenant_platform_configs (config_json, updated_at, updated_by) VALUES (?, ?, ?)`,
          [configJson, ts, userId]
        );
        // Update in-memory cache immediately
        const { setCachedOrgConfig } = await import('../moduleGating');
        setCachedOrgConfig({ ...input, updatedAt: ts, updatedBy: userId });
        return { success: true };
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
        const now = Date.now();
        await rawExecute(
          `INSERT INTO uploaded_location_sets (userId, name, description, locations, locationCount, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [ctx.user.id, input.name, input.description ?? null, JSON.stringify(input.locations), input.locations.length, now, now]
        );
        return { success: true };
    }),

  getLocationSets: protectedProcedure
    .query(async ({ ctx }) => {
        const rows = await rawQuery(
          `SELECT id, name, description, locationCount, createdAt, updatedAt FROM uploaded_location_sets WHERE userId = ? ORDER BY createdAt DESC LIMIT 50`,
          [ctx.user.id]
        ) as any[];
        return rows as Array<{ id: number; name: string; description: string | null; locationCount: number; createdAt: number; updatedAt: number }>;
    }),

  getLocationSet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
        const rows = await rawQuery(
          `SELECT * FROM uploaded_location_sets WHERE id = ? AND userId = ?`,
          [input.id, ctx.user.id]
        ) as any[];
        const row = (rows as any[])[0];
        if (!row) throw new TRPCError({ code: 'NOT_FOUND' });
        return { ...row, locations: JSON.parse(row.locations) };
    }),

  deleteLocationSet: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
        await rawExecute(
          `DELETE FROM uploaded_location_sets WHERE id = ? AND userId = ?`,
          [input.id, ctx.user.id]
        );
        return { success: true };
    }),

  getOrgPlatformConfig: protectedProcedure
    .query(async () => {
        await rawExecute(
          `CREATE TABLE IF NOT EXISTS tenant_platform_configs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            config_json TEXT NOT NULL,
            updated_at BIGINT NOT NULL,
            updated_by VARCHAR(255) NOT NULL
          )` as any
        );
        const rows = await rawQuery(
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
    }),

  // ── Saved Searches ──────────────────────────────────────────────────────────
  listSavedSearches: protectedProcedure
    .query(async ({ ctx }) => {
        const rows = await rawQuery(
          `SELECT * FROM razor_saved_searches ORDER BY created_at DESC`
        ) as any[];
        return (rows as any[]).map((r: any) => ({
          id: r.id, name: r.name, description: r.description,
          query: r.query_text, region: r.region, severity: r.severity,
          monitors: r.monitors, cadence: r.cadence, isActive: !!r.is_active,
          lastRunAt: r.last_run_at, nextRunAt: r.next_run_at,
          createdBy: r.created_by, createdAt: r.created_at,
        }));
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
        const now = Date.now();
        let nextRun: number | null = null;
        if (input.cadence !== "manual") {
          const intervals: Record<string, number> = { hourly: 3600000, daily: 86400000, weekly: 604800000 };
          nextRun = now + (intervals[input.cadence] ?? 86400000);
        }
        const result = await rawExecute(
          `INSERT INTO razor_saved_searches (name, description, query_text, region, severity, monitors, cadence, is_active, last_run_at, next_run_at, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, NULL, ?, ?, ?)`,
          [input.name, input.description ?? null, input.query, input.region ?? null,
           input.severity ?? null, input.monitors ?? null, input.cadence,
           nextRun, ctx.user.name ?? ctx.user.email ?? "Unknown", now]
        ) as any;
        return { success: true, id: (result as any).insertId };
    }),

  updateSavedSearch: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(256).optional(),
      cadence: z.enum(["manual", "hourly", "daily", "weekly"]).optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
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
        await rawExecute(`UPDATE razor_saved_searches SET ${sets.join(", ")} WHERE id = ?`, params);
        return { success: true };
    }),

  deleteSavedSearch: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      try {
        await rawTransaction(async (conn) => {
          await conn.execute(`DELETE FROM razor_search_results WHERE search_id = ?`, [input.id]);
          await conn.execute(`DELETE FROM razor_saved_searches WHERE id = ?`, [input.id]);
        });
        return { success: true };
      } catch (txErr) {
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete search' });
      }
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

        const rows = await rawQuery(sql, params) as any[];
        const results = rows as any[];
        const now = Date.now();

        // Store search results in the database
        const resultSummary = results.map((r: any) => ({
          id: r.id, title: r.title, severity: r.severity,
          region: r.region, monitor_id: r.monitor_id,
          source: r.source, created_at: r.created_at,
        }));

        await rawExecute(
          `INSERT INTO razor_search_results (search_id, query_text, region, severity, monitors, result_count, results_json, executed_by, executed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.searchId ?? null, input.query, input.region ?? null,
           input.severity ?? null, input.monitors ?? null,
           results.length, JSON.stringify(resultSummary),
           ctx.user.name ?? ctx.user.email ?? "Unknown", now]
        );

        // Update last_run_at on the saved search if applicable
        if (input.searchId) {
          const _rows = await rawQuery(
            `SELECT cadence FROM razor_saved_searches WHERE id = ?`,
            [input.searchId]
          ) as any[];
          const search = _rows[0];
          if (search) {
            let nextRunUpdate = "";
            const nextRunParams: any[] = [];
            if (search.cadence !== "manual") {
              const intervals: Record<string, number> = { hourly: 3600000, daily: 86400000, weekly: 604800000 };
              const nextRun = now + (intervals[search.cadence] ?? 86400000);
              nextRunUpdate = ", next_run_at = ?";
              nextRunParams.push(nextRun);
            }
            await rawExecute(
              `UPDATE razor_saved_searches SET last_run_at = ?${nextRunUpdate} WHERE id = ?`,
              [now, ...nextRunParams, input.searchId]
            );
          }
        }

        return { success: true, results };
    }),

  getSearchResults: protectedProcedure
    .input(z.object({ searchId: z.number() }))
    .query(async ({ input }) => {
        const rows = await rawQuery(
          `SELECT * FROM razor_search_results WHERE search_id = ? ORDER BY executed_at DESC LIMIT 50`,
          [input.searchId]
        ) as any[];
        return (rows as any[]).map((r: any) => ({
          ...r,
          results: JSON.parse(r.results_json),
        }));
    }),

  // ── Dashboard Stats ──────────────────────────────────────────────────────
  getDashboardStats: protectedProcedure.query(async ({ ctx }) => {
    const [osintRows] = [await rawQuery(`SELECT COUNT(*) as cnt FROM razor_osint_entries`) as any[]];
    const [watchRows] = [await rawQuery(`SELECT COUNT(*) as cnt FROM razor_watchlist`) as any[]];
    const [briefRows] = [await rawQuery(`SELECT COUNT(*) as cnt FROM razor_shift_briefs`) as any[]];
    const [alertRows] = [await rawQuery(`SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE severity IN ('high','critical') AND created_at > ?`, [Date.now() - 86400000]) as any[]];
    return {
      totalOsint: osintRows[0]?.cnt ?? 0,
      totalWatchlist: watchRows[0]?.cnt ?? 0,
      totalBriefs: briefRows[0]?.cnt ?? 0,
      criticalAlerts24h: alertRows[0]?.cnt ?? 0,
    };
  }),

  // ── Linked Service Requests ──────────────────────────────────────────────
  getLinkedRequests: protectedProcedure
    .input(z.object({ limit: z.number().default(10) }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT * FROM service_requests ORDER BY createdAt DESC LIMIT ?`,
        [input.limit]
      ) as any[];
      return rows;
    }),

  createFromRequest: protectedProcedure
    .input(z.object({ requestId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const rows = await rawQuery(`SELECT * FROM service_requests WHERE id = ?`, [input.requestId]) as any[];
      if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'Request not found' });
      return { success: true, caseId: input.requestId };
    }),

  // ── AI Classification & Analysis ─────────────────────────────────────────
  aiClassifyThreat: protectedProcedure
    .input(z.object({ entryId: z.number(), content: z.string() }))
    .mutation(async ({ input }) => {
      try {
        // Log via discipline framework for analytics, but use structured JSON for classification
        disciplinedLLM({
          feature: "razor_classify",
          systemContext: "Threat intelligence classification request",
          userPrompt: `Classify: ${input.content.slice(0, 200)}`,
        }).catch(() => {}); // fire-and-forget for logging

        const llmRes = await invokeLLM({
          messages: [
            { role: "system", content: "You are a threat intelligence classifier. Classify the given intelligence item into exactly one category and severity. Return ONLY valid JSON." },
            { role: "user", content: `Classify this intelligence item:\n\n${input.content}\n\nReturn JSON with fields: category (one of: geopolitical, cyber, financial, physical, reputational, regulatory), severity (one of: low, medium, high, critical), confidence (integer 0-100), reasoning (one sentence explaining classification).` },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "threat_classification",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  category: { type: "string", enum: ["geopolitical", "cyber", "financial", "physical", "reputational", "regulatory"] },
                  severity: { type: "string", enum: ["low", "medium", "high", "critical"] },
                  confidence: { type: "integer" },
                  reasoning: { type: "string" },
                },
                required: ["category", "severity", "confidence", "reasoning"],
                additionalProperties: false,
              },
            },
          },
        });
        const parsed = JSON.parse(String(llmRes.choices?.[0]?.message?.content ?? "{}"));
        // Persist classification to DB
        await rawExecute(
          `UPDATE razor_osint_entries SET category = ?, severity = ? WHERE id = ?`,
          [parsed.category, parsed.severity, input.entryId]
        );
        return { category: parsed.category ?? "unknown", severity: parsed.severity ?? "medium", confidence: parsed.confidence ?? 75, reasoning: parsed.reasoning ?? "AI classification" };
      } catch (e) {
        logger.error({ err: e }, "[RAZOR AI] Classification failed:");
        return { category: "unknown", severity: "medium", confidence: 50, reasoning: "Classification failed — fallback result" };
      }
    }),

  aiAnalysePatterns: protectedProcedure
    .input(z.object({ entries: z.array(z.number()) }))
    .mutation(async ({ input }) => {
      try {
        // Fetch recent OSINT entries for pattern analysis
        const rows = input.entries.length > 0
          ? await rawQuery(`SELECT id, title, summary, severity, region, category, created_at FROM razor_osint_entries WHERE id IN (${input.entries.map(() => '?').join(',')}) ORDER BY created_at DESC`, input.entries) as any[]
          : await rawQuery(`SELECT id, title, summary, severity, region, category, created_at FROM razor_osint_entries WHERE dismissed = 0 ORDER BY created_at DESC LIMIT 50`, []) as any[];
        const context = rows.map((r: any) => `[${r.severity}] ${r.title} — ${r.summary} (Region: ${r.region}, Category: ${r.category ?? 'unclassified'})`).join("\n");
        const llmRes = await invokeLLM({
          messages: [
            { role: "system", content: "You are an intelligence analyst specialising in pattern recognition across threat data. Identify trends, correlations, and emerging threats." },
            { role: "user", content: `Analyse these ${rows.length} intelligence entries for patterns:\n\n${context}\n\nReturn JSON with: patterns (array of {type: 'trend'|'correlation'|'escalation'|'geographic', description: string, confidence: integer 0-100}), summary (string, 2-3 sentences).` },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "pattern_analysis",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  patterns: { type: "array", items: { type: "object", properties: { type: { type: "string" }, description: { type: "string" }, confidence: { type: "integer" } }, required: ["type", "description", "confidence"], additionalProperties: false } },
                  summary: { type: "string" },
                },
                required: ["patterns", "summary"],
                additionalProperties: false,
              },
            },
          },
        });
        const parsed = JSON.parse(String(llmRes.choices?.[0]?.message?.content ?? "{}"));
        return { patterns: parsed.patterns ?? [], summary: parsed.summary ?? `Analysed ${rows.length} entries.` };
      } catch (e) {
        logger.error({ err: e }, "[RAZOR AI] Pattern analysis failed:");
        return { patterns: [], summary: `Pattern analysis failed. ${input.entries.length} entries submitted.` };
      }
    }),

  aiSuggestEscalation: protectedProcedure
    .input(z.object({ entryId: z.number() }))
    .mutation(async ({ input }) => {
      try {
        const rows = await rawQuery(`SELECT id, title, summary, severity, region, category, source FROM razor_osint_entries WHERE id = ?`, [input.entryId]) as any[];
        if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND' });
        const entry = rows[0];
        const llmRes = await invokeLLM({
          messages: [
            { role: "system", content: "You are a security operations escalation advisor. Assess whether an intelligence item should be escalated and to whom." },
            { role: "user", content: `Assess this intelligence item for escalation:\n\nTitle: ${entry.title}\nSummary: ${entry.summary}\nSeverity: ${entry.severity}\nRegion: ${entry.region}\nCategory: ${entry.category ?? 'unclassified'}\nSource: ${entry.source}\n\nReturn JSON with: shouldEscalate (boolean), priority ('low'|'medium'|'high'|'critical'), escalateTo (string — team or role), reasoning (string, 2-3 sentences), suggestedActions (array of strings, 2-4 items).` },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "escalation_suggestion",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  shouldEscalate: { type: "boolean" },
                  priority: { type: "string" },
                  escalateTo: { type: "string" },
                  reasoning: { type: "string" },
                  suggestedActions: { type: "array", items: { type: "string" } },
                },
                required: ["shouldEscalate", "priority", "escalateTo", "reasoning", "suggestedActions"],
                additionalProperties: false,
              },
            },
          },
        });
        const parsed = JSON.parse(String(llmRes.choices?.[0]?.message?.content ?? "{}"));
        return parsed;
      } catch (e: any) {
        if (e?.code === 'NOT_FOUND') throw e;
        logger.error({ err: e }, "[RAZOR AI] Escalation suggestion failed:");
        return { shouldEscalate: false, priority: 'medium', escalateTo: 'SOC Team', reasoning: 'AI assessment unavailable — manual review recommended.', suggestedActions: ['Review manually', 'Check related entries'] };
      }
    }),

  askSentinel: protectedProcedure
    .input(z.object({ question: z.string(), context: z.string().optional() }))
    .mutation(async ({ input }) => {
      try {
        // Fetch recent OSINT for context
        const recentRows = await rawQuery(`SELECT title, summary, severity, region FROM razor_osint_entries WHERE dismissed = 0 ORDER BY created_at DESC LIMIT 30`, []) as any[];
        const feedContext = recentRows.map((r: any) => `- [${r.severity}] ${r.title}: ${r.summary} (${r.region})`).join("\n");
        const llmRes = await invokeLLM({
          messages: [
            { role: "system", content: "You are Sentinel, an AI intelligence analyst embedded in a security operations centre. You have access to the latest OSINT feed data. Answer questions concisely and cite specific entries when relevant. Use Markdown formatting." },
            { role: "user", content: `Recent OSINT feed (last 30 entries):\n${feedContext}\n\n${input.context ? `Additional context: ${input.context}\n\n` : ""}Question: ${input.question}` },
          ],
        });
        const answer = llmRes.choices?.[0]?.message?.content ?? "Unable to generate response.";
        return { answer, sources: recentRows.slice(0, 5).map((r: any) => r.title), confidence: 85 };
      } catch (e) {
        logger.error({ err: e }, "[RAZOR AI] Sentinel query failed:");
        return { answer: "Sentinel is temporarily unavailable. Please try again.", sources: [], confidence: 0 };
      }
    }),

  // ── Monitor Tile CRUD ────────────────────────────────────────────────────
  createMonitorTile: protectedProcedure
    .input(z.object({
      title: z.string(),
      type: z.string(),
      params: z.any(),
    }))
    .mutation(async ({ input }) => {
      const id = `tile_${Date.now()}`;
      const maxOrder = await rawQuery(`SELECT COALESCE(MAX(sort_order), 0) as mx FROM razor_monitor_tiles`) as any[];
      const order = (maxOrder[0]?.mx ?? 0) + 1;
      await rawExecute(
        `INSERT INTO razor_monitor_tiles (monitor_id, label, layer, sort_order, active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)`,
        [id, input.title, input.type, order, Date.now(), Date.now()]
      );
      return { id, success: true };
    }),

  updateMonitorTile: protectedProcedure
    .input(z.object({
      id: z.string(),
      title: z.string().optional(),
      type: z.string().optional(),
      params: z.any().optional(),
    }))
    .mutation(async ({ input }) => {
      const updates: string[] = [];
      const params: any[] = [];
      if (input.title) { updates.push('label = ?'); params.push(input.title); }
      if (input.type) { updates.push('layer = ?'); params.push(input.type); }
      updates.push('updated_at = ?'); params.push(Date.now());
      if (updates.length === 0) return { success: true };
      params.push(input.id);
      await rawExecute(`UPDATE razor_monitor_tiles SET ${updates.join(', ')} WHERE id = ?`, params);
      return { success: true };
    }),

  deleteMonitorTile: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM razor_monitor_tiles WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  reorderMonitorTiles: protectedProcedure
    .input(z.array(z.object({ id: z.string(), order: z.number() })))
    .mutation(async ({ input }) => {
      for (const tile of input) {
        await rawExecute(`UPDATE razor_monitor_tiles SET sort_order = ? WHERE id = ?`, [tile.order, tile.id]);
      }
      return { success: true };
    }),

  // ── Dashboard Layout ─────────────────────────────────────────────────────
  getDashboardLayout: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery(
      `SELECT layout_json FROM razor_dashboard_layouts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1`,
      [ctx.user.id]
    ) as any[];
    if (!rows.length) return null;
    try { return JSON.parse(rows[0].layout_json); } catch { return null; }
  }),

  saveDashboardLayout: protectedProcedure
    .input(z.object({ layout: z.any() }))
    .mutation(async ({ ctx, input }) => {
      await rawExecute(
        `CREATE TABLE IF NOT EXISTS razor_dashboard_layouts (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL,
          layout_json TEXT NOT NULL,
          updated_at BIGINT NOT NULL
        )` as any
      );
      const existing = await rawQuery(`SELECT id FROM razor_dashboard_layouts WHERE user_id = ?`, [ctx.user.id]) as any[];
      if (existing.length) {
        await rawExecute(
          `UPDATE razor_dashboard_layouts SET layout_json = ?, updated_at = ? WHERE user_id = ?`,
          [JSON.stringify(input.layout), Date.now(), ctx.user.id]
        );
      } else {
        await rawExecute(
          `INSERT INTO razor_dashboard_layouts (user_id, layout_json, updated_at) VALUES (?, ?, ?)`,
          [ctx.user.id, JSON.stringify(input.layout), Date.now()]
        );
      }
      return { success: true };
    }),

  // ── Globe Arcs ───────────────────────────────────────────────────────────
  getGlobeArcs: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      `SELECT lat as source_lat, lng as source_lng, lat as target_lat, lng as target_lng, title as label, severity
       FROM razor_osint_entries
       WHERE lat IS NOT NULL AND lng IS NOT NULL
       ORDER BY created_at DESC LIMIT 200`
    ) as any[];
    return rows;
  }),

  // ── Platform Configs ─────────────────────────────────────────────────────
  getPlatformConfigs: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery(
      `SELECT config_json FROM user_platform_configs WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1`,
      [ctx.user.id]
    ) as any[];
    if (!rows.length) return null;
    try { return JSON.parse(rows[0].config_json); } catch { return null; }
  }),

  savePlatformConfig: protectedProcedure
    .input(z.object({ config: z.any() }))
    .mutation(async ({ ctx, input }) => {
      await rawExecute(
        `CREATE TABLE IF NOT EXISTS user_platform_configs (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL,
          config_json TEXT NOT NULL,
          updated_at BIGINT NOT NULL
        )` as any
      );
      const existing = await rawQuery(`SELECT id FROM user_platform_configs WHERE user_id = ?`, [ctx.user.id]) as any[];
      if (existing.length) {
        await rawExecute(
          `UPDATE user_platform_configs SET config_json = ?, updated_at = ? WHERE user_id = ?`,
          [JSON.stringify(input.config), Date.now(), ctx.user.id]
        );
      } else {
        await rawExecute(
          `INSERT INTO user_platform_configs (user_id, config_json, updated_at) VALUES (?, ?, ?)`,
          [ctx.user.id, JSON.stringify(input.config), Date.now()]
        );
      }
      return { success: true };
    }),

  saveOrgPlatformConfig: protectedProcedure
    .input(z.object({ config: z.any() }))
    .mutation(async ({ ctx, input }) => {
      await rawExecute(
        `CREATE TABLE IF NOT EXISTS tenant_platform_configs (
          id INT AUTO_INCREMENT PRIMARY KEY,
          config_json TEXT NOT NULL,
          updated_at BIGINT NOT NULL,
          updated_by VARCHAR(255) NOT NULL
        )` as any
      );
      const existing = await rawQuery(`SELECT id FROM tenant_platform_configs LIMIT 1`) as any[];
      if (existing.length) {
        await rawExecute(
          `UPDATE tenant_platform_configs SET config_json = ?, updated_at = ?, updated_by = ? WHERE id = ?`,
          [JSON.stringify(input.config), Date.now(), ctx.user.email, existing[0].id]
        );
      } else {
        await rawExecute(
          `INSERT INTO tenant_platform_configs (config_json, updated_at, updated_by) VALUES (?, ?, ?)`,
          [JSON.stringify(input.config), Date.now(), ctx.user.email]
        );
      }
      const { setCachedOrgConfig } = await import('../moduleGating');
      setCachedOrgConfig(input.config);
      return { success: true };
    }),

  // ── Cyber Recon History Log ──────────────────────────────────────────────
  logReconSearch: protectedProcedure
    .input(z.object({
      queryType: z.string().max(32),
      queryValue: z.string().max(512),
      toolsLaunched: z.array(z.string()),
      toolCount: z.number().int().min(0),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `INSERT INTO recon_history (userId, queryType, queryValue, toolsLaunched, toolCount, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
        [ctx.user.id, input.queryType, input.queryValue, JSON.stringify(input.toolsLaunched), input.toolCount, now]
      );
      return { success: true };
    }),

  getReconHistory: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(200).default(50) }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT rh.*, u.name as userName FROM recon_history rh LEFT JOIN users u ON rh.userId = u.id ORDER BY rh.createdAt DESC LIMIT ?`,
        [input.limit]
      ) as any[];
      return rows.map((r: any) => ({
        ...r,
        toolsLaunched: r.toolsLaunched ? JSON.parse(r.toolsLaunched) : [],
      }));
    }),

  // ── RAZOR Monitor Tile Customisation ───────────────────────────────────
  getMonitorCustomNames: protectedProcedure.query(async ({ ctx }) => {
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery(
      `SELECT monitorId, customName, customIcon FROM razor_monitor_custom_names WHERE tenantId = ?`,
      [tid]
    ) as any[];
    const map: Record<string, { name: string; icon?: string }> = {};
    for (const r of rows) map[r.monitorId] = { name: r.customName, icon: r.customIcon };
    return map;
  }),

  renameMonitor: protectedProcedure
    .input(z.object({
      monitorId: z.string().max(64),
      customName: z.string().min(1).max(255),
      customIcon: z.string().max(16).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user.tenantId ?? 1;
      const now = Date.now();
      await rawExecute(
        `INSERT INTO razor_monitor_custom_names (tenantId, monitorId, customName, customIcon, updatedAt) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE customName = VALUES(customName), customIcon = COALESCE(VALUES(customIcon), customIcon), updatedAt = VALUES(updatedAt)`,
        [tid, input.monitorId, input.customName, input.customIcon ?? null, now]
      );
       return { success: true };
    }),

  // ── US News Outlets Domain Lookup ──────────────────────────────────────────
  checkNewsOutlet: protectedProcedure
    .input(z.object({ domain: z.string().min(2) }))
    .query(({ input }) => {
      const d = input.domain.toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0];
      const isKnown = US_NEWS_DOMAIN_SET.has(d);
      // Also check if it's a subdomain of a known outlet
      const parentMatch = isKnown ? d : US_NEWS_DOMAINS.find(nd => d.endsWith("." + nd)) || null;
      return {
        domain: d,
        isNewsOutlet: isKnown || !!parentMatch,
        matchedDomain: isKnown ? d : parentMatch,
        datasetSize: US_NEWS_DOMAINS.length,
        source: "US News Outlets Dataset (CHOUAKIsalim/US_News_Outlets_Dataset)",
      };
    }),

  searchNewsOutlets: protectedProcedure
    .input(z.object({ query: z.string().min(2), limit: z.number().min(1).max(100).default(25) }))
    .query(({ input }) => {
      const q = input.query.toLowerCase();
      const matches = US_NEWS_DOMAINS.filter(d => d.includes(q)).slice(0, input.limit);
      return { query: q, matches, total: matches.length, datasetSize: US_NEWS_DOMAINS.length };
    }),

  // ── Escalate to Requester / Team ───────────────────────────────────────────
  /**
   * Look up the linked case for a RAZOR entry, then find the service request
   * and requester. Send notification to the requester/team rather than creating
   * a new case.
   */
  escalateToRequester: protectedProcedure
    .input(z.object({
      entryId: z.number(),
      message: z.string().min(1).max(5000),
      linkedCaseId: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      // 1. Mark the OSINT entry as escalated
      await rawExecute(`UPDATE razor_osint_entries SET escalated = 1 WHERE id = ?`, [input.entryId]);

      // 2. Get the entry details
      const entryRows = await rawQuery(`SELECT * FROM razor_osint_entries WHERE id = ?`, [input.entryId]) as any[];
      const entry = entryRows[0];
      if (!entry) throw new TRPCError({ code: 'NOT_FOUND', message: 'RAZOR entry not found' });

      // 3. Find the linked case — either from input or by looking up cases with this razor_entry_id
      let linkedCase: any = null;
      let serviceRequest: any = null;

      if (input.linkedCaseId) {
        const caseRows = await rawQuery(`SELECT * FROM cases WHERE id = ?`, [input.linkedCaseId]) as any[];
        linkedCase = caseRows[0];
      } else {
        // Try to find a case linked to this RAZOR entry
        const caseRows = await rawQuery(`SELECT * FROM cases WHERE razor_entry_id = ? LIMIT 1`, [input.entryId]) as any[];
        linkedCase = caseRows[0];
      }

      // 4. If we have a case, try to find the service request that created it
      if (linkedCase) {
        const srRows = await rawQuery(`SELECT * FROM service_requests WHERE linkedCaseId = ? LIMIT 1`, [linkedCase.id]) as any[];
        serviceRequest = srRows[0];
      }

      // 5. Build the notification
      const requesterName = serviceRequest?.requesterName ?? linkedCase?.analyst ?? 'Team';
      const requesterEmail = serviceRequest?.requesterEmail ?? linkedCase?.analystEmail ?? null;
      const caseRef = linkedCase?.caseRef ?? 'N/A';
      const notifTitle = `🚨 RAZOR Escalation: ${entry.title}`;
      const notifBody = `Case: ${caseRef}\nMonitor: ${entry.monitor_id}\nSeverity: ${(entry.severity || 'medium').toUpperCase()}\nRegion: ${entry.region ?? 'GLOBAL'}\n\n${input.message}`;

      // 6. Create in-app notification
      try {
        await rawExecute(
          `INSERT INTO in_app_notifications (title, message, type, \`read\`, link, created_at) VALUES (?, ?, 'escalation', 0, ?, NOW())`,
          [notifTitle, notifBody, linkedCase ? `/cms/cases/${linkedCase.id}` : '/razor']
        );
      } catch { /* non-blocking */ }

      // 7. Add a note to the linked case if it exists
      if (linkedCase) {
        try {
          await rawExecute(
            `INSERT INTO case_notes (caseId, content, type, authorName, authorEmail, createdBy, createdAt, tenantId) VALUES (?, ?, 'escalation', ?, ?, ?, NOW(), ?)`,
            [
              linkedCase.id,
              `**RAZOR Escalation**\n\n${input.message}\n\n---\n*Entry:* ${entry.title}\n*Severity:* ${(entry.severity || 'medium').toUpperCase()}\n*Monitor:* ${entry.monitor_id}\n*Region:* ${entry.region ?? 'GLOBAL'}`,
              ctx.user.name ?? ctx.user.email ?? 'System',
              ctx.user.email ?? null,
              ctx.user.id,
              ctx.user.tenantId ?? 1,
            ]
          );
        } catch { /* non-blocking */ }
      }

      // 8. Send workspace notification (Slack/Teams/webhook)
      try {
        const { sendWorkspaceNotification } = await import('./workspaceIntegrations');
        await sendWorkspaceNotification(
          'razor_escalation',
          notifTitle,
          `To: ${requesterName}${requesterEmail ? ` (${requesterEmail})` : ''}\nCase: ${caseRef}\n${notifBody}`,
          entry.severity === 'critical' ? 'critical' : 'warning',
          linkedCase ? `/cms/cases/${linkedCase.id}` : '/razor'
        );
      } catch { /* non-blocking */ }

      // 9. Notify owner
      await notifyOwner({
        title: notifTitle,
        content: `Escalated to: ${requesterName}\nCase: ${caseRef}\n\n${notifBody}`,
      });

      await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);

      return {
        success: true,
        requesterName,
        requesterEmail,
        caseRef,
        linkedCaseId: linkedCase?.id ?? null,
      };
    }),

  // ── Find linked case for a RAZOR entry ─────────────────────────────────────
  getLinkedCase: protectedProcedure
    .input(z.object({ entryId: z.number() }))
    .query(async ({ input }) => {
      // Look up cases linked to this RAZOR entry
      const caseRows = await rawQuery(
        `SELECT c.id, c.caseRef, c.title, c.status, c.region, c.analyst, c.analystEmail, sr.requesterName, sr.requesterEmail, sr.requesterDepartment
         FROM cases c
         LEFT JOIN service_requests sr ON sr.linkedCaseId = c.id
         WHERE c.razor_entry_id = ? LIMIT 1`,
        [input.entryId]
      ) as any[];
      if (caseRows.length > 0) return caseRows[0];

      // Also check if any monitoring-type case references this entry in notes
      const monitorCases = await rawQuery(
        `SELECT c.id, c.caseRef, c.title, c.status, c.region, c.analyst, c.analystEmail, sr.requesterName, sr.requesterEmail, sr.requesterDepartment
         FROM cases c
         LEFT JOIN service_requests sr ON sr.linkedCaseId = c.id
         WHERE c.isMonitoring = 1 AND c.status IN ('new', 'in_progress', 'in_review')
         ORDER BY c.createdAt DESC LIMIT 5`,
        []
      ) as any[];
      return monitorCases.length > 0 ? { ...monitorCases[0], isApproxMatch: true, candidates: monitorCases } : null;
    }),

  // ── OSINT Auto-Classification ─────────────────────────────────────────────

  /** Re-classify a single OSINT entry (manual override trigger) */
  reclassifyEntry: protectedProcedure
    .input(z.object({ entryId: z.number() }))
    .mutation(async ({ input }) => {
      const { classifyOsintEntry: classify, persistClassification: persist } = await import("../services/osintClassifier");
      const rows = await rawQuery(
        "SELECT id, title, summary, monitor_id, region, source FROM razor_osint_entries WHERE id = ?",
        [input.entryId]
      ) as any[];
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Entry not found" });
      const entry = rows[0];
      const result = await classify(entry.title, entry.summary ?? "", entry.monitor_id, entry.region, entry.source);
      await persist(entry.id, result);
      return result;
    }),

  /** Batch classify unclassified entries */
  batchClassify: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(200).default(50) }))
    .mutation(async ({ input }) => {
      const { batchClassify: batch } = await import("../services/osintClassifier");
      return batch(input.limit);
    }),

  /** Get classification statistics */
  classificationStats: protectedProcedure.query(async () => {
    const { getClassificationStats } = await import("../services/osintClassifier");
    return getClassificationStats();
  }),

  /** List entries filtered by AI workspace routing */
  listByWorkspace: protectedProcedure
    .input(z.object({
      workspace: z.string().max(100),
      limit: z.number().default(50),
      offset: z.number().default(0),
      minConfidence: z.number().default(0),
    }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT id, monitor_id, title, summary, severity, region, source, source_url,
                ai_category, ai_severity, ai_confidence, ai_reasoning, ai_workspace, ai_tags, classified_at, created_at
         FROM razor_osint_entries
         WHERE ai_workspace = ? AND (ai_confidence >= ? OR ai_confidence IS NULL) AND dismissed = 0
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
        [input.workspace, input.minConfidence, input.limit, input.offset]
      ) as any[];
      const [countRow] = await rawQuery(
        "SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE ai_workspace = ? AND dismissed = 0",
        [input.workspace]
      ) as any[];
      return { items: rows, total: Number(countRow?.cnt ?? 0) };
    }),

  /** Override AI classification manually */
  overrideClassification: protectedProcedure
    .input(z.object({
      entryId: z.number(),
      category: z.string().max(100).optional(),
      severity: z.enum(["low", "medium", "high", "critical"]).optional(),
      workspace: z.string().max(100).optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.category) { sets.push("ai_category = ?"); params.push(input.category); }
      if (input.severity) { sets.push("ai_severity = ?"); params.push(input.severity); sets.push("severity = ?"); params.push(input.severity); }
      if (input.workspace) { sets.push("ai_workspace = ?"); params.push(input.workspace); }
      if (sets.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "No fields to update" });
      sets.push("ai_reasoning = ?"); params.push("Manually overridden by analyst");
      sets.push("classified_at = ?"); params.push(Date.now());
      params.push(input.entryId);
      await rawExecute(`UPDATE razor_osint_entries SET ${sets.join(", ")} WHERE id = ?`, params);
      return { success: true };
    }),

  // ── Shift Handover Automation ─────────────────────────────────────────────
  getShiftHandoverConfig: protectedProcedure.query(async () => {
    await rawExecute(`CREATE TABLE IF NOT EXISTS razor_shift_handover_config (
      id INT AUTO_INCREMENT PRIMARY KEY,
      enabled TINYINT DEFAULT 0,
      shift_times JSON DEFAULT NULL,
      notify_emails TEXT DEFAULT NULL,
      auto_generate TINYINT DEFAULT 1,
      auto_email TINYINT DEFAULT 1,
      auto_sse TINYINT DEFAULT 1,
      escalation_minutes INT DEFAULT 30,
      updated_at BIGINT DEFAULT 0
    )` as any);
    // Ensure escalation_minutes column exists on older installs
    try { await rawExecute(`ALTER TABLE razor_shift_handover_config ADD COLUMN escalation_minutes INT DEFAULT 30` as any); } catch { /* already exists */ }
    const rows = await rawQuery(`SELECT * FROM razor_shift_handover_config ORDER BY id DESC LIMIT 1`) as any[];
    if (rows.length === 0) {
      return {
        enabled: false,
        shiftTimes: ["06:00", "14:00", "22:00"],
        notifyEmails: "",
        autoGenerate: true,
        autoEmail: true,
        autoSse: true,
        escalationMinutes: 30,
      };
    }
    const r = rows[0];
    return {
      enabled: !!r.enabled,
      shiftTimes: r.shift_times ? JSON.parse(r.shift_times) : ["06:00", "14:00", "22:00"],
      notifyEmails: r.notify_emails ?? "",
      autoGenerate: !!r.auto_generate,
      autoEmail: !!r.auto_email,
      autoSse: !!r.auto_sse,
      escalationMinutes: r.escalation_minutes ?? 30,
    };
  }),

  saveShiftHandoverConfig: protectedProcedure
    .input(z.object({
      enabled: z.boolean(),
      shiftTimes: z.array(z.string()).min(1).max(6),
      notifyEmails: z.string().max(2048),
      autoGenerate: z.boolean(),
      autoEmail: z.boolean(),
      autoSse: z.boolean(),
      escalationMinutes: z.number().min(5).max(120).optional(),
    }))
    .mutation(async ({ input }) => {
      await rawExecute(`CREATE TABLE IF NOT EXISTS razor_shift_handover_config (
        id INT AUTO_INCREMENT PRIMARY KEY,
        enabled TINYINT DEFAULT 0,
        shift_times JSON DEFAULT NULL,
        notify_emails TEXT DEFAULT NULL,
        auto_generate TINYINT DEFAULT 1,
        auto_email TINYINT DEFAULT 1,
        auto_sse TINYINT DEFAULT 1,
        escalation_minutes INT DEFAULT 30,
        updated_at BIGINT DEFAULT 0
      )` as any);
      try { await rawExecute(`ALTER TABLE razor_shift_handover_config ADD COLUMN escalation_minutes INT DEFAULT 30` as any); } catch { /* already exists */ }
      await rawExecute(`DELETE FROM razor_shift_handover_config` as any);
      await rawExecute(
        `INSERT INTO razor_shift_handover_config (enabled, shift_times, notify_emails, auto_generate, auto_email, auto_sse, escalation_minutes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.enabled ? 1 : 0, JSON.stringify(input.shiftTimes), input.notifyEmails, input.autoGenerate ? 1 : 0, input.autoEmail ? 1 : 0, input.autoSse ? 1 : 0, input.escalationMinutes ?? 30, Date.now()]
      );
      return { success: true };
    }),

  triggerShiftHandover: protectedProcedure
    .input(z.object({ shiftType: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      return await executeShiftHandover(input.shiftType ?? "Manual Trigger", ctx.user.name ?? "System");
    }),
});

// ── Shift Handover Execution Logic ──────────────────────────────────────────
async function executeShiftHandover(shiftType: string, triggeredBy: string) {
  try {
    // 1. Generate the brief using LLM
    const osintRows = await rawQuery(`
      SELECT title, summary, severity, region, source, created_at
      FROM razor_osint_entries
      WHERE dismissed = 0 AND created_at >= ?
      ORDER BY created_at DESC LIMIT 100
    `, [Date.now() - 24 * 3600 * 1000]) as any[];

    const watchlistRows = await rawQuery(`
      SELECT subject, category, description, priority, status, assignee
      FROM razor_watchlist WHERE status = 'active'
      ORDER BY priority DESC LIMIT 50
    `) as any[];

    const escalations = await rawQuery(`
      SELECT title, summary, severity, region
      FROM razor_osint_entries
      WHERE escalated = 1 AND created_at >= ?
      ORDER BY created_at DESC LIMIT 20
    `, [Date.now() - 7 * 24 * 3600 * 1000]) as any[];

    const openCases = await rawQuery(`
      SELECT case_ref, title, priority, status, region
      FROM cms_cases WHERE status NOT IN ('closed','archived')
      ORDER BY priority DESC LIMIT 30
    `) as any[];

    const prompt = `Generate a concise shift handover brief for a security operations center. Format in Markdown.

Shift: ${shiftType} | Date: ${new Date().toISOString()} | Triggered by: ${triggeredBy}

## OSINT Feed (Last 24h) — ${osintRows.length} items
${osintRows.slice(0, 20).map((r: any) => `- ${r.title} (${r.severity}, ${r.region})`).join("\n")}

## Active Watchlist — ${watchlistRows.length} subjects
${watchlistRows.slice(0, 15).map((r: any) => `- ${r.subject} (${r.category}, ${r.priority})`).join("\n")}

## Recent Escalations (7d) — ${escalations.length}
${escalations.slice(0, 10).map((r: any) => `- ${r.title} (${r.severity}, ${r.region})`).join("\n")}

## Open Cases — ${openCases.length}
${openCases.slice(0, 15).map((r: any) => `- ${r.case_ref}: ${r.title} (${r.priority}, ${r.status})`).join("\n")}

Provide: Key Intelligence Summary, Priority Actions (3-5), Watchlist Updates, Open Case Status, Recommendations for incoming shift.`;

    const llmResponse = await invokeLLM({
      messages: [
        { role: "system", content: "You are an intelligence operations shift briefing generator. Produce concise, actionable shift handover briefs for the incoming team." },
        { role: "user", content: prompt },
      ],
    });
    const briefContent = llmResponse.choices?.[0]?.message?.content ?? "Brief generation failed.";

    // 2. Save to DB
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
    const result = await db.insert(razorShiftBriefs).values({
      shiftType,
      content: briefContent,
      generatedBy: triggeredBy,
      createdAt: Date.now(),
    });
    const briefId = Number(result[0].insertId);

    // 3. SSE broadcast
    try {
      const { sseBroadcast } = await import("../sseEventBus.js");
      sseBroadcast("shift:handover", { briefId, shiftType, generatedBy: triggeredBy, timestamp: Date.now() });
    } catch { /* SSE optional */ }

    // 4. Email notification
    try {
      const configRows = await rawQuery(`SELECT * FROM razor_shift_handover_config ORDER BY id DESC LIMIT 1`) as any[];
      const config = configRows[0];
      if (config?.auto_email && config?.notify_emails) {
        const emails = config.notify_emails.split(",").map((e: string) => e.trim()).filter(Boolean);
        if (emails.length > 0) {
          const { notifyOwner } = await import("../_core/notification.js");
          await notifyOwner({
            title: `RAZOR Shift Handover: ${shiftType}`,
            content: `Automated shift brief generated at ${new Date().toLocaleString()}.\n\nTriggered by: ${triggeredBy}\n\n${briefContent.slice(0, 500)}...`,
          });
        }
      }
    } catch { /* Email optional */ }

    console.log(`[ShiftHandover] Brief generated: ${shiftType} by ${triggeredBy} (ID: ${briefId})`);
    return { success: true, briefId, content: briefContent };
  } catch (e: any) {
    console.error(`[ShiftHandover] Error:`, e?.message);
    return { success: false, briefId: 0, content: "" };
  }
}

// ── Shift Handover Scheduler ────────────────────────────────────────────────
let shiftHandoverInterval: ReturnType<typeof setInterval> | null = null;

export async function startShiftHandoverScheduler() {
  // Ensure table exists on startup
  try {
    await rawExecute(`CREATE TABLE IF NOT EXISTS razor_shift_handover_config (
      id INT AUTO_INCREMENT PRIMARY KEY,
      enabled TINYINT DEFAULT 0,
      shift_times JSON DEFAULT NULL,
      notify_emails TEXT DEFAULT NULL,
      auto_generate TINYINT DEFAULT 1,
      auto_email TINYINT DEFAULT 1,
      auto_sse TINYINT DEFAULT 1,
      updated_at BIGINT DEFAULT 0
    )` as any);
  } catch { /* table may already exist */ }

  // Check every minute if it's time for a shift handover
  shiftHandoverInterval = setInterval(async () => {
    try {
      const configRows = await rawQuery(`SELECT * FROM razor_shift_handover_config ORDER BY id DESC LIMIT 1`) as any[];
      if (!configRows.length || !configRows[0].enabled) return;
      const config = configRows[0];
      const shiftTimes: string[] = config.shift_times ? JSON.parse(config.shift_times) : [];
      if (!shiftTimes.length) return;

      const now = new Date();
      const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      if (shiftTimes.includes(currentTime)) {
        // Check if we already generated a brief in the last 30 minutes to avoid duplicates
        const recent = await rawQuery(
          `SELECT id FROM razor_shift_briefs WHERE createdAt >= ? ORDER BY createdAt DESC LIMIT 1`,
          [Date.now() - 30 * 60 * 1000]
        ) as any[];
        if (recent.length > 0) return; // Already generated recently

        console.log(`[ShiftHandover] Scheduled trigger at ${currentTime}`);
        await executeShiftHandover(`Scheduled (${currentTime})`, "Automated Scheduler");
      }

      // ── Escalation check: notify owner if briefs unacknowledged after configured window ──
      try {
        const escalationMinutes = config.escalation_minutes ?? 30;
        const ESCALATION_WINDOW_MS = escalationMinutes * 60 * 1000;
        const cutoff = Date.now() - ESCALATION_WINDOW_MS;
        const recentBriefs = await rawQuery(
          `SELECT id, title, createdAt FROM razor_shift_briefs WHERE createdAt >= ? AND createdAt <= ? ORDER BY createdAt DESC`,
          [cutoff - 60 * 60 * 1000, cutoff] // Briefs created within escalation window
        ) as any[];

        for (const brief of recentBriefs) {
          // Check if we already escalated this brief
          const escalatedKey = `shift_esc_${brief.id}`;
          const alreadyEscalated = await rawQuery(
            `SELECT id FROM razor_shift_acks WHERE brief_id = ? AND user_name = 'ESCALATION_SENT'`,
            [brief.id]
          ) as any[];
          if (alreadyEscalated.length > 0) continue;

          // Count acknowledgements
          const acks = await rawQuery(
            `SELECT COUNT(*) as cnt FROM razor_shift_acks WHERE brief_id = ? AND user_name != 'ESCALATION_SENT'`,
            [brief.id]
          ) as any[];
          const ackCount = acks[0]?.cnt ?? 0;

          // Get active team members (logged in within 7 days)
          const activeUsers = await rawQuery(
            `SELECT COUNT(*) as cnt FROM users WHERE lastLoginAt >= ?`,
            [Date.now() - 7 * 24 * 60 * 60 * 1000]
          ) as any[];
          const totalActive = activeUsers[0]?.cnt ?? 0;

          if (totalActive > 0 && ackCount === 0) {
            // Zero acknowledgements after configured window — escalate
            const { notifyOwner, notifyTeamEmails } = await import('../_core/notification.js');
            const { broadcast } = await import('../sseEventBus.js');
            const briefAge = Math.round((Date.now() - Number(brief.createdAt)) / 60000);
            const escalationTitle = `⚠️ Shift Handover Unacknowledged (${briefAge}min)`;
            const briefName = brief.title || `Shift Brief #${brief.id}`;
            const escalationContent = `Shift brief "${briefName}" was generated ${briefAge} minutes ago but has 0 acknowledgements from ${totalActive} active team members. Please follow up with the incoming shift team.`;

            // Build rich HTML email template
            const escalationHtml = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#0f1117;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0f1117;padding:32px 16px">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="background:#1a1d27;border-radius:12px;overflow:hidden;border:1px solid #2a2d3a">
      <!-- Header -->
      <tr><td style="background:linear-gradient(135deg,#dc2626 0%,#b91c1c 100%);padding:24px 32px">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="color:#fff;font-size:13px;font-weight:600;letter-spacing:1px;text-transform:uppercase">⚠️ ESCALATION ALERT</td>
            <td align="right" style="color:rgba(255,255,255,0.8);font-size:12px">${new Date().toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
          </tr>
        </table>
      </td></tr>
      <!-- Body -->
      <tr><td style="padding:32px">
        <h1 style="margin:0 0 8px;color:#f1f5f9;font-size:20px;font-weight:700">Shift Handover Unacknowledged</h1>
        <p style="margin:0 0 24px;color:#94a3b8;font-size:14px;line-height:1.5">A shift brief has exceeded the escalation threshold with zero acknowledgements.</p>
        <!-- Detail card -->
        <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f1117;border-radius:8px;border:1px solid #2a2d3a;margin-bottom:24px">
          <tr><td style="padding:20px">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="color:#64748b;font-size:12px;padding-bottom:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px">Brief Title</td>
                <td align="right" style="color:#f1f5f9;font-size:14px;padding-bottom:12px;font-weight:600">${briefName}</td>
              </tr>
              <tr><td colspan="2" style="border-top:1px solid #1e2030"></td></tr>
              <tr>
                <td style="color:#64748b;font-size:12px;padding-top:12px;padding-bottom:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px">Time Elapsed</td>
                <td align="right" style="color:#ef4444;font-size:14px;padding-top:12px;padding-bottom:12px;font-weight:700">${briefAge} minutes</td>
              </tr>
              <tr><td colspan="2" style="border-top:1px solid #1e2030"></td></tr>
              <tr>
                <td style="color:#64748b;font-size:12px;padding-top:12px;padding-bottom:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px">Acknowledgements</td>
                <td align="right" style="color:#ef4444;font-size:14px;padding-top:12px;padding-bottom:12px;font-weight:700">0 of ${totalActive} active members</td>
              </tr>
              <tr><td colspan="2" style="border-top:1px solid #1e2030"></td></tr>
              <tr>
                <td style="color:#64748b;font-size:12px;padding-top:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px">Escalation Window</td>
                <td align="right" style="color:#f59e0b;font-size:14px;padding-top:12px;font-weight:600">${escalationMinutes} min threshold</td>
              </tr>
            </table>
          </td></tr>
        </table>
        <!-- Action -->
        <p style="margin:0 0 16px;color:#94a3b8;font-size:13px;line-height:1.6"><strong style="color:#f1f5f9">Required Action:</strong> Please contact the incoming shift team immediately to confirm handover receipt and ensure operational continuity.</p>
      </td></tr>
      <!-- Footer -->
      <tr><td style="padding:16px 32px;border-top:1px solid #2a2d3a;background:#12141e">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="color:#475569;font-size:11px">TriveraCore — Intelligence Operations Platform</td>
            <td align="right" style="color:#475569;font-size:11px">Automated Escalation Alert</td>
          </tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

            // Notify owner with rich HTML
            await notifyOwner({ title: escalationTitle, content: escalationHtml });

            // Also email the configured notify-emails list
            if (config.notify_emails) {
              const teamEmails = config.notify_emails.split(',').map((e: string) => e.trim()).filter(Boolean);
              if (teamEmails.length > 0) {
                const result = await notifyTeamEmails(teamEmails, { title: escalationTitle, content: escalationHtml });
                console.log(`[ShiftHandover] Escalation email sent to ${result.sent} team members (${result.failed} failed)`);
              }
            }

            broadcast('shift:escalation', {
              briefId: brief.id,
              title: brief.title,
              minutesElapsed: briefAge,
              pendingCount: totalActive
            });
            // Mark as escalated to prevent repeat notifications
            await rawQuery(
              `INSERT IGNORE INTO razor_shift_acks (brief_id, user_id, user_name, acknowledged_at) VALUES (?, 0, 'ESCALATION_SENT', ?)`,
              [brief.id, Date.now()]
            );
            console.log(`[ShiftHandover] Escalation sent for brief #${brief.id} — 0/${totalActive} acks after ${briefAge}min`);
          }
        }
      } catch (escErr: any) {
        // Non-fatal — don't break the main scheduler loop
        console.error('[ShiftHandover] Escalation check error:', escErr?.message);
      }
    } catch (e: any) {
      console.error("[ShiftHandover] Scheduler error:", e?.message);
    }
  }, 60 * 1000); // Check every minute
  console.log("[ShiftHandover] Scheduler started — checking every minute for configured shift times + escalation");
}

export function stopShiftHandoverScheduler() {
  if (shiftHandoverInterval) {
    clearInterval(shiftHandoverInterval);
    shiftHandoverInterval = null;
  }
}
