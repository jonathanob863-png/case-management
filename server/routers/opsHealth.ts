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
} from "../services/opsHealth";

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

  // Check if an action triggers a guardrail
  checkGuardrail: protectedProcedure
    .input(z.object({ actionDescription: z.string() }))
    .query(async ({ input }) => {
      return evaluateGuardrail(input.actionDescription);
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
