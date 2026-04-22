import { logger } from "../logger";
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
import { rawQuery, rawExecute, getSlowQueryRing, getSlowQueryAlertStatus } from "../rawDb";
import {
  ensureOpsHealthTables,
  computeHealthScore,
  saveHealthSnapshot,
  evaluateGuardrail,
  evaluateGuardrailWithCustomRules,
  logGuardrailEvent,
  createCanaryBaseline,
  checkCanaryStatus,
  getThresholdForRole,
  applyRoleThreshold,
  DEFAULT_ROLE_THRESHOLDS,
  logThresholdChange,
  getThresholdAuditLog,
  getAllCustomRules,
  createCustomRule,
  updateCustomRule,
  deleteCustomRule,
} from "../services/opsHealth";
import { TRPCError } from "@trpc/server";

// Ensure tables on import
ensureOpsHealthTables().catch((e: any) => logger.error(e));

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

  // Check if an action triggers a guardrail (role-aware, includes custom rules)
  checkGuardrail: protectedProcedure
    .input(z.object({ actionDescription: z.string() }))
    .query(async ({ input, ctx }) => {
      const baseCheck = await evaluateGuardrailWithCustomRules(input.actionDescription);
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
      // Log the change
      const oldThreshold = await getThresholdForRole(input.role);
      if (oldThreshold.bypassBelow !== input.bypassBelow) {
        await logThresholdChange({ role: input.role, fieldChanged: "bypassBelow", oldValue: oldThreshold.bypassBelow, newValue: input.bypassBelow, changedBy: ctx.user.name ?? ctx.user.openId, changedById: ctx.user.openId });
      }
      if (oldThreshold.requireTypedConfirm !== input.requireTypedConfirm) {
        await logThresholdChange({ role: input.role, fieldChanged: "requireTypedConfirm", oldValue: oldThreshold.requireTypedConfirm, newValue: input.requireTypedConfirm, changedBy: ctx.user.name ?? ctx.user.openId, changedById: ctx.user.openId });
      }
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
      // Log the reset
      const oldThreshold = await getThresholdForRole(input.role);
      const def = DEFAULT_ROLE_THRESHOLDS[input.role] || DEFAULT_ROLE_THRESHOLDS.user;
      await logThresholdChange({ role: input.role, fieldChanged: "bypassBelow", oldValue: oldThreshold.bypassBelow, newValue: def.bypassBelow, changedBy: ctx.user.name ?? ctx.user.openId, changedById: ctx.user.openId });
      await logThresholdChange({ role: input.role, fieldChanged: "requireTypedConfirm", oldValue: oldThreshold.requireTypedConfirm, newValue: def.requireTypedConfirm, changedBy: ctx.user.name ?? ctx.user.openId, changedById: ctx.user.openId });
      await rawExecute(`DELETE FROM guardrail_role_thresholds WHERE role = ?`, [input.role]);
      return { success: true };
    }),

  // Get current user's effective threshold
  getMyThreshold: protectedProcedure.query(async ({ ctx }) => {
    const role = ctx.user.role ?? "user";
    const threshold = await getThresholdForRole(role);
    return { role, ...threshold };
  }),

  // ─── Threshold Change Audit Log ──────────────────────────────────────────

  // Get threshold change history (admin only)
  getThresholdAuditLog: protectedProcedure
    .input(z.object({ role: z.string().optional(), limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return getThresholdAuditLog(input.role, input.limit);
    }),

  // ─── Custom Guardrail Rules ──────────────────────────────────────────────

  // List all custom rules (admin only)
  listCustomRules: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    return getAllCustomRules();
  }),

  // Create a custom rule (admin only)
  createCustomRule: protectedProcedure
    .input(z.object({
      pattern: z.string().min(2),
      riskLevel: z.enum(["low", "medium", "high", "critical"]),
      reason: z.string().min(5),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      // Validate regex
      try { new RegExp(input.pattern, "i"); } catch { throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid regex pattern" }); }
      await createCustomRule({ ...input, createdBy: ctx.user.name ?? ctx.user.openId });
      return { success: true };
    }),

  // Update a custom rule (admin only)
  updateCustomRule: protectedProcedure
    .input(z.object({
      id: z.number(),
      pattern: z.string().min(2).optional(),
      riskLevel: z.enum(["low", "medium", "high", "critical"]).optional(),
      reason: z.string().min(5).optional(),
      enabled: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      if (input.pattern) { try { new RegExp(input.pattern, "i"); } catch { throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid regex pattern" }); } }
      const { id, ...opts } = input;
      await updateCustomRule(id, opts);
      return { success: true };
    }),

  // Delete a custom rule (admin only)
  deleteCustomRule: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await deleteCustomRule(input.id);
      return { success: true };
    }),

  // Test a regex pattern against a sample action (no DB write)
  testCustomRulePattern: protectedProcedure
    .input(z.object({ pattern: z.string(), testAction: z.string() }))
    .query(({ input }) => {
      try {
        const regex = new RegExp(input.pattern, "i");
        const matches = regex.test(input.testAction);
        return { valid: true, matches, error: null };
      } catch (e: any) {
        return { valid: false, matches: false, error: e.message };
      }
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

  // ─── Slow Query Monitor ─────────────────────────────────────────────────────

  /** Get slow query alert status */
  getSlowQueryAlertStatus: protectedProcedure.query(async () => {
    return getSlowQueryAlertStatus();
  }),

  /** Get recent slow queries from in-memory ring buffer (last 200) */
  getSlowQueriesLive: protectedProcedure.query(async () => {
    const ring = getSlowQueryRing();
    return ring.map(e => ({
      sql: e.sql,
      durationMs: Math.round(e.durationMs),
      timestamp: e.timestamp.toISOString(),
      caller: e.caller,
    })).reverse(); // newest first
  }),

  /** Get persisted slow queries from DB with pagination */
  getSlowQueriesHistory: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().min(0).default(0),
      minDuration: z.number().min(0).default(500),
      caller: z.string().optional(),
    }))
    .query(async ({ input }) => {
      let sql = 'SELECT * FROM slow_query_log WHERE duration_ms >= ?';
      const params: any[] = [input.minDuration];
      if (input.caller) {
        sql += ' AND caller LIKE ?';
        params.push(`%${input.caller}%`);
      }
      sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      params.push(input.limit, input.offset);

      const [rows, countResult] = await Promise.all([
        rawQuery(sql, params),
        rawQuery(
          'SELECT COUNT(*) as total FROM slow_query_log WHERE duration_ms >= ?',
          [input.minDuration]
        ),
      ]);
      return { rows, total: (countResult[0] as any)?.total ?? 0 };
    }),

  /** Get slow query stats summary */
  getSlowQueryStats: protectedProcedure.query(async () => {
    const [stats] = await rawQuery(`
      SELECT
        COUNT(*) as totalCount,
        ROUND(AVG(duration_ms)) as avgDuration,
        MAX(duration_ms) as maxDuration,
        COUNT(DISTINCT caller) as uniqueCallers,
        (
          SELECT caller FROM slow_query_log
          GROUP BY caller ORDER BY COUNT(*) DESC LIMIT 1
        ) as topCaller,
        (
          SELECT COUNT(*) FROM slow_query_log
          WHERE created_at >= DATE_SUB(NOW(), INTERVAL 1 HOUR)
        ) as lastHourCount,
        (
          SELECT COUNT(*) FROM slow_query_log
          WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        ) as last24hCount
      FROM slow_query_log
    `);
    return stats || {
      totalCount: 0, avgDuration: 0, maxDuration: 0,
      uniqueCallers: 0, topCaller: null, lastHourCount: 0, last24hCount: 0,
    };
  }),

  /** Purge old slow query logs */
  purgeSlowQueries: protectedProcedure
    .input(z.object({
      olderThanDays: z.number().min(1).max(365).default(30),
    }))
    .mutation(async ({ input }) => {
      const result = await rawExecute(
        'DELETE FROM slow_query_log WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)',
        [input.olderThanDays]
      );
      return { deleted: result.affectedRows };
    }),

  // ─── API Response Time Tracking ───────────────────────────────────────────

  /** Get global latency overview (p50/p95/p99) */
  getGlobalLatency: protectedProcedure.query(async () => {
    const { getGlobalLatencyStats } = await import("../responseTimeTracker.js");
    return getGlobalLatencyStats();
  }),

  /** Get per-endpoint percentile breakdown */
  getEndpointLatencies: protectedProcedure
    .input(z.object({
      sortBy: z.enum(['p99', 'p95', 'p50', 'avg', 'totalRequests']).default('p99'),
      limit: z.number().min(1).max(100).default(50),
    }).optional())
    .query(async ({ input }) => {
      const { getEndpointPercentiles } = await import("../responseTimeTracker.js");
      return getEndpointPercentiles(input?.sortBy ?? 'p99', input?.limit ?? 50);
    }),

  /** Reset all response time tracking data */
  resetResponseTimeStats: protectedProcedure.mutation(async () => {
    const { resetResponseTimeStats } = await import("../responseTimeTracker.js");
    resetResponseTimeStats();
    return { success: true };
  }),

  // ─── Response Time Alert Config ────────────────────────────────────────────
  getRtAlertConfig: protectedProcedure.query(async () => {
    const { getRtAlertConfig } = await import("../responseTimeTracker.js");
    return getRtAlertConfig();
  }),

  setRtAlertConfig: protectedProcedure
    .input(z.object({
      thresholdMs: z.number().min(100).max(30000).optional(),
      enabled: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const { setRtAlertConfig } = await import("../responseTimeTracker.js");
      setRtAlertConfig(input);
      return { success: true };
    }),

  // ─── Historical Latency Snapshots ──────────────────────────────────────────
  getLatencyHistory: protectedProcedure
    .input(z.object({
      hours: z.number().min(1).max(720).default(24),
    }).optional())
    .query(async ({ input }) => {
      const hours = input?.hours ?? 24;
      const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
      try {
        const rows = await rawQuery<{
          id: number;
          p50: number;
          p95: number;
          p99: number;
          avg_ms: number;
          min_ms: number;
          max_ms: number;
          total_requests: number;
          tracked_endpoints: number;
          error_rate: number;
          sample_count: number;
          created_at: string;
        }>(
          `SELECT * FROM latency_snapshots WHERE created_at >= ? ORDER BY created_at ASC`,
          [cutoff]
        );
        return rows;
      } catch {
        return [];
      }
    }),

  purgeLatencyHistory: protectedProcedure
    .input(z.object({ olderThanDays: z.number().min(1).max(365).default(30) }))
    .mutation(async ({ input }) => {
      const cutoff = new Date(Date.now() - input.olderThanDays * 24 * 60 * 60 * 1000)
        .toISOString().slice(0, 19).replace('T', ' ');
      const result = await rawExecute(
        `DELETE FROM latency_snapshots WHERE created_at < ?`,
        [cutoff]
      );
      return { deleted: result.affectedRows };
    }),

  // ─── Endpoint-specific staleTime Overrides ───────────────────────────────
  getStaleTimeOverrides: protectedProcedure.query(async () => {
    try {
      await rawExecute(`
        CREATE TABLE IF NOT EXISTS stale_time_overrides (
          id INT AUTO_INCREMENT PRIMARY KEY,
          endpoint_pattern VARCHAR(255) NOT NULL UNIQUE,
          stale_time_ms INT NOT NULL,
          label VARCHAR(100) DEFAULT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      const rows = await rawQuery<{
        id: number;
        endpoint_pattern: string;
        stale_time_ms: number;
        label: string | null;
        created_at: string;
        updated_at: string;
      }>('SELECT * FROM stale_time_overrides ORDER BY endpoint_pattern ASC');
      return rows;
    } catch {
      return [];
    }
  }),

  upsertStaleTimeOverride: protectedProcedure
    .input(z.object({
      endpointPattern: z.string().min(1).max(255),
      staleTimeMs: z.number().min(1000).max(3600000),
      label: z.string().max(100).optional(),
    }))
    .mutation(async ({ input }) => {
      await rawExecute(`
        CREATE TABLE IF NOT EXISTS stale_time_overrides (
          id INT AUTO_INCREMENT PRIMARY KEY,
          endpoint_pattern VARCHAR(255) NOT NULL UNIQUE,
          stale_time_ms INT NOT NULL,
          label VARCHAR(100) DEFAULT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      await rawExecute(
        `INSERT INTO stale_time_overrides (endpoint_pattern, stale_time_ms, label)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE stale_time_ms = VALUES(stale_time_ms), label = VALUES(label)`,
        [input.endpointPattern, input.staleTimeMs, input.label ?? null]
      );
      return { success: true };
    }),

  deleteStaleTimeOverride: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute('DELETE FROM stale_time_overrides WHERE id = ?', [input.id]);
      return { success: true };
    }),
});
