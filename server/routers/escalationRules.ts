/**
 * Escalation Rules — tRPC Router
 * CRUD for auto-escalation rules + stats + manual trigger
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { evaluateAndEscalate, seedDefaultEscalationRules } from "../services/autoEscalation";

export const escalationRulesRouter = router({
  /** List all escalation rules */
  listRules: protectedProcedure.query(async () => {
    const rows = await rawQuery(
      "SELECT * FROM escalation_rules ORDER BY created_at DESC"
    ) as any[];
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      description: r.description,
      severityThreshold: r.severity_threshold,
      confidenceMin: Number(r.confidence_min),
      categoryFilter: parseJson(r.category_filter),
      workspaceFilter: parseJson(r.workspace_filter),
      regionFilter: parseJson(r.region_filter),
      keywordFilter: parseJson(r.keyword_filter),
      autoEscalate: !!r.auto_escalate,
      notifyOwner: !!r.notify_owner,
      enabled: !!r.enabled,
      escalationCount: r.escalation_count,
      lastTriggeredAt: r.last_triggered_at ? new Date(r.last_triggered_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
    }));
  }),

  /** Create a new escalation rule */
  createRule: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(2000).optional(),
      severityThreshold: z.enum(["low", "medium", "high", "critical"]),
      confidenceMin: z.number().min(0).max(1),
      categoryFilter: z.array(z.string()).optional(),
      workspaceFilter: z.array(z.string()).optional(),
      regionFilter: z.array(z.string()).optional(),
      keywordFilter: z.array(z.string()).optional(),
      autoEscalate: z.boolean().default(true),
      notifyOwner: z.boolean().default(true),
    }))
    .mutation(async ({ input }) => {
      const result = await rawExecute(
        `INSERT INTO escalation_rules (name, description, severity_threshold, confidence_min, category_filter, workspace_filter, region_filter, keyword_filter, auto_escalate, notify_owner, enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          input.name,
          input.description ?? null,
          input.severityThreshold,
          input.confidenceMin,
          input.categoryFilter ? JSON.stringify(input.categoryFilter) : null,
          input.workspaceFilter ? JSON.stringify(input.workspaceFilter) : null,
          input.regionFilter ? JSON.stringify(input.regionFilter) : null,
          input.keywordFilter ? JSON.stringify(input.keywordFilter) : null,
          input.autoEscalate ? 1 : 0,
          input.notifyOwner ? 1 : 0,
        ]
      );
      return { id: result.insertId, success: true };
    }),

  /** Update an existing escalation rule */
  updateRule: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).max(256).optional(),
      description: z.string().max(2000).optional(),
      severityThreshold: z.enum(["low", "medium", "high", "critical"]).optional(),
      confidenceMin: z.number().min(0).max(1).optional(),
      categoryFilter: z.array(z.string()).nullable().optional(),
      workspaceFilter: z.array(z.string()).nullable().optional(),
      regionFilter: z.array(z.string()).nullable().optional(),
      keywordFilter: z.array(z.string()).nullable().optional(),
      autoEscalate: z.boolean().optional(),
      notifyOwner: z.boolean().optional(),
      enabled: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.name !== undefined) { sets.push("name = ?"); params.push(input.name); }
      if (input.description !== undefined) { sets.push("description = ?"); params.push(input.description); }
      if (input.severityThreshold !== undefined) { sets.push("severity_threshold = ?"); params.push(input.severityThreshold); }
      if (input.confidenceMin !== undefined) { sets.push("confidence_min = ?"); params.push(input.confidenceMin); }
      if (input.categoryFilter !== undefined) { sets.push("category_filter = ?"); params.push(input.categoryFilter ? JSON.stringify(input.categoryFilter) : null); }
      if (input.workspaceFilter !== undefined) { sets.push("workspace_filter = ?"); params.push(input.workspaceFilter ? JSON.stringify(input.workspaceFilter) : null); }
      if (input.regionFilter !== undefined) { sets.push("region_filter = ?"); params.push(input.regionFilter ? JSON.stringify(input.regionFilter) : null); }
      if (input.keywordFilter !== undefined) { sets.push("keyword_filter = ?"); params.push(input.keywordFilter ? JSON.stringify(input.keywordFilter) : null); }
      if (input.autoEscalate !== undefined) { sets.push("auto_escalate = ?"); params.push(input.autoEscalate ? 1 : 0); }
      if (input.notifyOwner !== undefined) { sets.push("notify_owner = ?"); params.push(input.notifyOwner ? 1 : 0); }
      if (input.enabled !== undefined) { sets.push("enabled = ?"); params.push(input.enabled ? 1 : 0); }
      if (sets.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "No fields to update" });
      params.push(input.id);
      await rawExecute(`UPDATE escalation_rules SET ${sets.join(", ")} WHERE id = ?`, params);
      return { success: true };
    }),

  /** Delete an escalation rule */
  deleteRule: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("DELETE FROM escalation_rules WHERE id = ?", [input.id]);
      return { success: true };
    }),

  /** Toggle rule enabled/disabled */
  toggleRule: protectedProcedure
    .input(z.object({ id: z.number(), enabled: z.boolean() }))
    .mutation(async ({ input }) => {
      await rawExecute("UPDATE escalation_rules SET enabled = ? WHERE id = ?", [input.enabled ? 1 : 0, input.id]);
      return { success: true };
    }),

  /** Get escalation stats */
  getStats: protectedProcedure.query(async () => {
    const [totalRules] = await rawQuery("SELECT COUNT(*) as cnt FROM escalation_rules") as any[];
    const [activeRules] = await rawQuery("SELECT COUNT(*) as cnt FROM escalation_rules WHERE enabled = 1") as any[];
    const [totalEscalations] = await rawQuery("SELECT COALESCE(SUM(escalation_count), 0) as cnt FROM escalation_rules") as any[];
    const [recentEscalations] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM escalations WHERE platform = 'RAZOR Auto-Escalation' AND createdAt >= DATE_SUB(NOW(), INTERVAL 24 HOUR)"
    ) as any[];
    const [lastTriggered] = await rawQuery(
      "SELECT MAX(last_triggered_at) as ts FROM escalation_rules"
    ) as any[];
    return {
      totalRules: Number(totalRules?.cnt ?? 0),
      activeRules: Number(activeRules?.cnt ?? 0),
      totalEscalations: Number(totalEscalations?.cnt ?? 0),
      recentEscalations24h: Number(recentEscalations?.cnt ?? 0),
      lastTriggeredAt: lastTriggered?.ts ? new Date(lastTriggered.ts).toISOString() : null,
    };
  }),

  /** Get recent auto-escalation events */
  recentEvents: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(20) }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        "SELECT id, subject, description, severity, status, platform, sourceUrl, notes, createdAt FROM escalations WHERE platform = 'RAZOR Auto-Escalation' ORDER BY createdAt DESC LIMIT ?",
        [input.limit]
      ) as any[];
      return rows.map(r => ({
        id: r.id,
        subject: r.subject,
        description: r.description,
        severity: r.severity,
        status: r.status,
        sourceUrl: r.sourceUrl,
        notes: r.notes,
        createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : null,
      }));
    }),

  /** Seed default rules (if none exist) */
  seedDefaults: protectedProcedure.mutation(async () => {
    await seedDefaultEscalationRules();
    return { success: true };
  }),

  /** Manually trigger evaluation of a specific OSINT entry against all rules */
  manualEvaluate: protectedProcedure
    .input(z.object({ entryId: z.number() }))
    .mutation(async ({ input }) => {
      const rows = await rawQuery(
        "SELECT id, title, summary, region, source, ai_severity, ai_confidence, ai_category, ai_workspace, ai_tags, ai_reasoning FROM razor_osint_entries WHERE id = ?",
        [input.entryId]
      ) as any[];
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "OSINT entry not found" });
      const row = rows[0];
      const classification = {
        severity: row.ai_severity || "medium",
        confidence: Number(row.ai_confidence || 0.5),
        category: row.ai_category || "unknown",
        workspace: row.ai_workspace || "general",
        tags: parseJson(row.ai_tags) || [],
        reasoning: row.ai_reasoning || "",
      };
      const triggered = await evaluateAndEscalate(
        input.entryId,
        classification,
        { id: input.entryId, title: row.title, summary: row.summary, region: row.region, source: row.source },
      );
      return { triggered, count: triggered.length };
    }),
});

function parseJson(val: any): string[] | null {
  if (!val) return null;
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try { return JSON.parse(val); } catch { return null; }
  }
  return null;
}
