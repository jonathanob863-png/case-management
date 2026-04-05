/**
 * mcpSecurity.ts
 *
 * MCP (Model Context Protocol) Security Controls — showcase module.
 * Manages zero-trust access control for AI connections to external data sources.
 *
 * Features:
 *   - Connection registry (name, provider, endpoint, auth type, status)
 *   - Access policies (allow/deny rules per connection per role)
 *   - Audit log of all AI data access events
 *   - Risk scoring per connection
 *   - Data classification tags (PII, Confidential, Public, Internal)
 */
import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { rawQuery } from "../rawDb";
import { TRPCError } from "@trpc/server";

// ─── migration ──────────────────────────────────────────────────────────────

export async function migrateMcpSecurity() {
  await rawQuery(`CREATE TABLE IF NOT EXISTS mcp_connections (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    provider VARCHAR(100) NOT NULL DEFAULT 'custom',
    endpoint VARCHAR(500) NOT NULL,
    authType ENUM('api_key','oauth2','bearer','mtls','none') NOT NULL DEFAULT 'api_key',
    status ENUM('active','paused','revoked','pending_review') NOT NULL DEFAULT 'pending_review',
    dataClassification ENUM('public','internal','confidential','pii','restricted') NOT NULL DEFAULT 'internal',
    riskScore INT NOT NULL DEFAULT 50,
    description TEXT,
    lastHealthCheck DATETIME,
    healthStatus ENUM('healthy','degraded','unreachable','unknown') NOT NULL DEFAULT 'unknown',
    allowedModels TEXT,
    maxRequestsPerMin INT NOT NULL DEFAULT 60,
    createdBy VARCHAR(255),
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deletedAt DATETIME
  )`);

  await rawQuery(`CREATE TABLE IF NOT EXISTS mcp_access_policies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    connectionId INT NOT NULL,
    policyType ENUM('allow','deny','rate_limit','audit_only') NOT NULL DEFAULT 'allow',
    scope ENUM('all_users','admin_only','specific_roles','specific_users') NOT NULL DEFAULT 'admin_only',
    scopeValue TEXT,
    conditions TEXT,
    priority INT NOT NULL DEFAULT 100,
    isActive TINYINT(1) NOT NULL DEFAULT 1,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`);

  await rawQuery(`CREATE TABLE IF NOT EXISTS mcp_audit_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    connectionId INT NOT NULL,
    userId VARCHAR(255),
    action VARCHAR(100) NOT NULL,
    requestType VARCHAR(50),
    dataClassification VARCHAR(50),
    statusCode INT,
    responseTimeMs INT,
    blocked TINYINT(1) NOT NULL DEFAULT 0,
    blockReason VARCHAR(255),
    metadata TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
}

// ─── router ─────────────────────────────────────────────────────────────────

export const mcpSecurityRouter = router({

  // ── Connections CRUD ──────────────────────────────────────────────────────

  listConnections: protectedProcedure.query(async () => {
    const rows = await rawQuery<any>(
      `SELECT * FROM mcp_connections WHERE deletedAt IS NULL ORDER BY riskScore DESC, name ASC`
    );
    return rows;
  }),

  getConnection: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>(
        `SELECT * FROM mcp_connections WHERE id = ? AND deletedAt IS NULL`, [input.id]
      );
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Connection not found" });
      return rows[0];
    }),

  createConnection: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(255),
      provider: z.string().max(100).default("custom"),
      endpoint: z.string().min(1).max(500),
      authType: z.enum(["api_key", "oauth2", "bearer", "mtls", "none"]).default("api_key"),
      dataClassification: z.enum(["public", "internal", "confidential", "pii", "restricted"]).default("internal"),
      description: z.string().optional(),
      maxRequestsPerMin: z.number().int().min(1).max(10000).default(60),
      allowedModels: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      // Auto-calculate risk score based on classification and auth type
      let riskScore = 50;
      if (input.dataClassification === "pii") riskScore = 90;
      else if (input.dataClassification === "restricted") riskScore = 95;
      else if (input.dataClassification === "confidential") riskScore = 75;
      else if (input.dataClassification === "internal") riskScore = 40;
      else if (input.dataClassification === "public") riskScore = 15;
      if (input.authType === "none") riskScore = Math.min(100, riskScore + 20);
      if (input.authType === "mtls") riskScore = Math.max(0, riskScore - 10);

      await rawQuery(
        `INSERT INTO mcp_connections (name, provider, endpoint, authType, dataClassification, riskScore, description, maxRequestsPerMin, allowedModels, createdBy)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.name, input.provider, input.endpoint, input.authType, input.dataClassification, riskScore, input.description ?? null, input.maxRequestsPerMin, input.allowedModels ?? null, ctx.user?.openId ?? "system"]
      );
      return { success: true };
    }),

  updateConnectionStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["active", "paused", "revoked", "pending_review"]),
    }))
    .mutation(async ({ input }) => {
      await rawQuery(`UPDATE mcp_connections SET status = ? WHERE id = ? AND deletedAt IS NULL`, [input.status, input.id]);
      return { success: true };
    }),

  deleteConnection: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawQuery(`UPDATE mcp_connections SET deletedAt = NOW() WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  // ── Access Policies ───────────────────────────────────────────────────────

  listPolicies: protectedProcedure
    .input(z.object({ connectionId: z.number().optional() }))
    .query(async ({ input }) => {
      if (input.connectionId) {
        return await rawQuery<any>(
          `SELECT * FROM mcp_access_policies WHERE connectionId = ? ORDER BY priority ASC`, [input.connectionId]
        );
      }
      return await rawQuery<any>(`SELECT * FROM mcp_access_policies ORDER BY connectionId, priority ASC`);
    }),

  createPolicy: protectedProcedure
    .input(z.object({
      connectionId: z.number(),
      policyType: z.enum(["allow", "deny", "rate_limit", "audit_only"]).default("allow"),
      scope: z.enum(["all_users", "admin_only", "specific_roles", "specific_users"]).default("admin_only"),
      scopeValue: z.string().optional(),
      conditions: z.string().optional(),
      priority: z.number().int().min(1).max(1000).default(100),
    }))
    .mutation(async ({ input }) => {
      await rawQuery(
        `INSERT INTO mcp_access_policies (connectionId, policyType, scope, scopeValue, conditions, priority)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [input.connectionId, input.policyType, input.scope, input.scopeValue ?? null, input.conditions ?? null, input.priority]
      );
      return { success: true };
    }),

  togglePolicy: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input }) => {
      await rawQuery(`UPDATE mcp_access_policies SET isActive = ? WHERE id = ?`, [input.isActive ? 1 : 0, input.id]);
      return { success: true };
    }),

  deletePolicy: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawQuery(`DELETE FROM mcp_access_policies WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  // ── Audit Log ─────────────────────────────────────────────────────────────

  getAuditLog: protectedProcedure
    .input(z.object({
      connectionId: z.number().optional(),
      limit: z.number().int().min(1).max(500).default(100),
      blockedOnly: z.boolean().default(false),
    }))
    .query(async ({ input }) => {
      let sql = `SELECT al.*, mc.name as connectionName FROM mcp_audit_log al LEFT JOIN mcp_connections mc ON mc.id = al.connectionId WHERE 1=1`;
      const params: any[] = [];
      if (input.connectionId) { sql += ` AND al.connectionId = ?`; params.push(input.connectionId); }
      if (input.blockedOnly) { sql += ` AND al.blocked = 1`; }
      sql += ` ORDER BY al.createdAt DESC LIMIT ?`;
      params.push(input.limit);
      return await rawQuery<any>(sql, params);
    }),

  // ── Dashboard Stats ───────────────────────────────────────────────────────

  getDashboardStats: protectedProcedure.query(async () => {
    const totalConns = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM mcp_connections WHERE deletedAt IS NULL`);
    const activeConns = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM mcp_connections WHERE deletedAt IS NULL AND status = 'active'`);
    const highRisk = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM mcp_connections WHERE deletedAt IS NULL AND riskScore >= 75`);
    const blockedToday = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM mcp_audit_log WHERE blocked = 1 AND DATE(createdAt) = CURDATE()`);
    const totalRequests24h = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM mcp_audit_log WHERE createdAt >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`);
    const byClassification = await rawQuery<any>(`SELECT dataClassification, COUNT(*) as cnt FROM mcp_connections WHERE deletedAt IS NULL GROUP BY dataClassification`);
    const byStatus = await rawQuery<any>(`SELECT status, COUNT(*) as cnt FROM mcp_connections WHERE deletedAt IS NULL GROUP BY status`);

    return {
      totalConnections: Number(totalConns[0]?.cnt || 0),
      activeConnections: Number(activeConns[0]?.cnt || 0),
      highRiskConnections: Number(highRisk[0]?.cnt || 0),
      blockedToday: Number(blockedToday[0]?.cnt || 0),
      totalRequests24h: Number(totalRequests24h[0]?.cnt || 0),
      byClassification: byClassification as any[],
      byStatus: byStatus as any[],
    };
  }),

  // ── Health Check (simulate) ───────────────────────────────────────────────

  runHealthCheck: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      // Simulate health check — in production this would ping the endpoint
      const statuses = ["healthy", "healthy", "healthy", "degraded", "unreachable"] as const;
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      await rawQuery(
        `UPDATE mcp_connections SET healthStatus = ?, lastHealthCheck = NOW() WHERE id = ?`,
        [status, input.id]
      );
      return { status };
    }),
});
