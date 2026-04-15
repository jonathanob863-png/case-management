/**
 * Ops Health Router
 *
 * Exposes the Operations Health Dashboard, Safety Guardrails,
 * and Canary Monitoring to the frontend.
 *
 * Inspired by show-me-the-money's Business Health Score pattern.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import {
  ensureOpsHealthTables,
  computeHealthScore,
  saveHealthSnapshot,
  evaluateGuardrail,
  logGuardrailEvent,
  createCanaryBaseline,
  checkCanaryStatus,
  getThresholdForRole,
  applyRoleThreshold,
  DEFAULT_ROLE_THRESHOLDS,
} from "../services/opsHealth";
import { TRPCError } from "@trpc/server";

// Ensure tables on import
ensureOpsHealthTables().catch(console.error);

export const opsHealthRouter = router({
  // ─── Health Score ───────────────────────────────────────────────────────────

  // Get current composite health score with all dimensions
  getCurrentHealth: protectedProcedure.query(async () => {
    const health = await computeHealthScore();
    // Save snapshot for trend tracking (non-blocking)
    saveHealthSnapshot(health).catch(() => {});
    return health;
  }),

  // Get health history for trend charts
  getHealthHistory: protectedProcedure
    .input(z.object({ days: z.number().default(30) }))
    .query(async ({ input }) => {
      const since = Date.now() - input.days * 86400000;
      return rawQuery(
        `SELECT id, compositeScore, razorScore, caseScore, reportScore, opsScore, teamScore, bottleneck, trend, createdAt
         FROM ops_health_history WHERE createdAt > ?
         ORDER BY createdAt ASC`,
        [since]
      );
    }),

  // ─── Safety Guardrails ──────────────────────────────────────────────────────

  // Check if an action triggers a guardrail (role-aware)
  checkGuardrail: protectedProcedure
    .input(z.object({ actionDescription: z.string() }))
    .query(async ({ input, ctx }) => {
      const baseCheck = evaluateGuardrail(input.actionDescription);
      const role = ctx.user.role ?? "user";
      const threshold = await getThresholdForRole(role);
      const result = applyRoleThreshold(baseCheck, threshold);
      return { ...result, userRole: role, threshold };
    }),

  // Confirm a guardrailed action
  confirmGuardrailedAction: protectedProcedure
    .input(z.object({
      actionType: z.string(),
      actionDescription: z.string(),
      riskLevel: z.enum(["low", "medium", "high", "critical"]),
    }))
    .mutation(async ({ input, ctx }) => {
      await logGuardrailEvent({
        actionType: input.actionType,
        actionDescription: input.actionDescription,
        riskLevel: input.riskLevel,
        userId: ctx.user.openId,
        userName: ctx.user.name || "Unknown",
        confirmed: true,
      });
      return { confirmed: true };
    }),

  // Get guardrail event history
  getGuardrailHistory: protectedProcedure
    .input(z.object({ limit: z.number().default(50) }))
    .query(async ({ input }) => {
      return rawQuery(
        "SELECT * FROM safety_guardrail_logs ORDER BY createdAt DESC LIMIT ?",
        [input.limit]
      );
    }),

  // ─── Role-Based Threshold Management ──────────────────────────────────────

  // Get all role thresholds (admin only)
  listThresholds: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    const rows = await rawQuery(
      `SELECT role, config_json, updated_by, updated_at FROM guardrail_role_thresholds ORDER BY role`
    ) as any[];
    const thresholds: Record<string, { bypassBelow: string; requireTypedConfirm: string; description: string; updatedBy: string | null; updatedAt: number | null; isDefault: boolean }> = {};
    for (const role of ["admin", "manager", "analyst", "user", "requester"]) {
      const row = rows.find((r: any) => r.role === role);
      const def = DEFAULT_ROLE_THRESHOLDS[role] || DEFAULT_ROLE_THRESHOLDS.user;
      if (row) {
        try {
          const config = JSON.parse(row.config_json);
          thresholds[role] = {
            bypassBelow: config.bypassBelow || def.bypassBelow,
            requireTypedConfirm: config.requireTypedConfirm || def.requireTypedConfirm,
            description: def.description,
            updatedBy: row.updated_by,
            updatedAt: row.updated_at,
            isDefault: false,
          };
        } catch {
          thresholds[role] = { ...def, updatedBy: null, updatedAt: null, isDefault: true };
        }
      } else {
        thresholds[role] = { ...def, updatedBy: null, updatedAt: null, isDefault: true };
      }
    }
    return thresholds;
  }),

  // Update threshold for a specific role (admin only)
  updateThreshold: protectedProcedure
    .input(z.object({
      role: z.enum(["admin", "manager", "analyst", "user", "requester"]),
      bypassBelow: z.enum(["low", "medium", "high", "critical"]),
      requireTypedConfirm: z.enum(["low", "medium", "high", "critical"]),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      const now = Date.now();
      const configJson = JSON.stringify({ bypassBelow: input.bypassBelow, requireTypedConfirm: input.requireTypedConfirm });
      const existing = await rawQuery(`SELECT id FROM guardrail_role_thresholds WHERE role = ?`, [input.role]) as any[];
      if (existing.length) {
        await rawExecute(
          `UPDATE guardrail_role_thresholds SET config_json = ?, updated_by = ?, updated_at = ? WHERE role = ?`,
          [configJson, ctx.user.name ?? ctx.user.openId, now, input.role]
        );
      } else {
        await rawExecute(
          `INSERT INTO guardrail_role_thresholds (role, config_json, updated_by, updated_at) VALUES (?, ?, ?, ?)`,
          [input.role, configJson, ctx.user.name ?? ctx.user.openId, now]
        );
      }
      return { success: true };
    }),

  // Reset a role's threshold to built-in default (admin only)
  resetThreshold: protectedProcedure
    .input(z.object({ role: z.enum(["admin", "manager", "analyst", "user", "requester"]) }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await rawExecute(`DELETE FROM guardrail_role_thresholds WHERE role = ?`, [input.role]);
      return { success: true };
    }),

  // Get current user's effective threshold
  getMyThreshold: protectedProcedure.query(async ({ ctx }) => {
    const role = ctx.user.role ?? "user";
    const threshold = await getThresholdForRole(role);
    return { role, ...threshold };
  }),

  // ─── Canary Monitoring ──────────────────────────────────────────────────────

  // Create a canary baseline before a change
  createCanary: protectedProcedure
    .input(z.object({
      changeDescription: z.string(),
      monitoringHours: z.number().default(24),
    }))
    .mutation(async ({ input, ctx }) => {
      return createCanaryBaseline({
        changeDescription: input.changeDescription,
        createdBy: ctx.user.name || ctx.user.openId,
        monitoringHours: input.monitoringHours,
      });
    }),

  // Check canary status (run a health comparison)
  checkCanary: protectedProcedure
    .input(z.object({ canaryId: z.number() }))
    .query(async ({ input }) => {
      return checkCanaryStatus(input.canaryId);
    }),

  // List all canary baselines
  listCanaries: protectedProcedure
    .input(z.object({
      status: z.enum(["monitoring", "passed", "failed", "expired", "all"]).default("all"),
      limit: z.number().default(20),
    }))
    .query(async ({ input }) => {
      let sql = "SELECT * FROM canary_baselines";
      const params: any[] = [];
      if (input.status !== "all") {
        sql += " WHERE status = ?";
        params.push(input.status);
      }
      sql += " ORDER BY createdAt DESC LIMIT ?";
      params.push(input.limit);
      return rawQuery(sql, params);
    }),
});
