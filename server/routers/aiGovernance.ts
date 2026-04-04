import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureAiGovernanceTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ai_usage_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      userId VARCHAR(256),
      userName VARCHAR(256),
      modelName VARCHAR(128),
      feature VARCHAR(128),
      promptTokens INT DEFAULT 0,
      completionTokens INT DEFAULT 0,
      totalTokens INT DEFAULT 0,
      estimatedCost DECIMAL(10,4) DEFAULT 0,
      responseTime INT DEFAULT 0,
      status VARCHAR(32) DEFAULT 'success',
      errorMessage TEXT,
      createdAt BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ai_model_registry (
      id INT AUTO_INCREMENT PRIMARY KEY,
      modelName VARCHAR(256) NOT NULL,
      provider VARCHAR(128),
      version VARCHAR(64),
      status VARCHAR(64) NOT NULL DEFAULT 'Active',
      approvedFor TEXT,
      riskTier VARCHAR(32) DEFAULT 'Medium',
      notes TEXT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ai_bias_audits (
      id INT AUTO_INCREMENT PRIMARY KEY,
      modelId INT NOT NULL,
      auditType VARCHAR(128) NOT NULL,
      auditDate BIGINT NOT NULL,
      auditor VARCHAR(256),
      status VARCHAR(64) NOT NULL DEFAULT 'Scheduled',
      fairnessScore DECIMAL(5,2),
      biasDetected TINYINT DEFAULT 0,
      biasCategories TEXT,
      findings TEXT,
      recommendations TEXT,
      remediationStatus VARCHAR(64),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ai_incidents (
      id INT AUTO_INCREMENT PRIMARY KEY,
      modelId INT,
      incidentType VARCHAR(128) NOT NULL,
      severity VARCHAR(32) NOT NULL DEFAULT 'Medium',
      status VARCHAR(64) NOT NULL DEFAULT 'Open',
      title VARCHAR(512) NOT NULL,
      description TEXT,
      impactAssessment TEXT,
      rootCause TEXT,
      correctiveAction TEXT,
      reportedBy VARCHAR(256),
      reportedAt BIGINT NOT NULL,
      resolvedAt BIGINT,
      resolvedBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ai_policy_compliance (
      id INT AUTO_INCREMENT PRIMARY KEY,
      policyName VARCHAR(256) NOT NULL,
      framework VARCHAR(128) NOT NULL,
      category VARCHAR(128),
      requirement TEXT NOT NULL,
      status VARCHAR(64) NOT NULL DEFAULT 'Not Started',
      assignee VARCHAR(256),
      evidence TEXT,
      dueDate BIGINT,
      completedAt BIGINT,
      notes TEXT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
}

export const aiGovernanceRouter = router({
  // Get usage summary stats
  getUsageSummary: protectedProcedure.query(async () => {
    const [totalRequests] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_usage_logs");
    const [totalTokens] = await rawQuery("SELECT COALESCE(SUM(totalTokens), 0) as total FROM ai_usage_logs");
    const [totalCost] = await rawQuery("SELECT COALESCE(SUM(estimatedCost), 0) as total FROM ai_usage_logs");
    const [errorCount] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_usage_logs WHERE status = 'error'");
    const [avgResponseTime] = await rawQuery("SELECT COALESCE(AVG(responseTime), 0) as avg FROM ai_usage_logs WHERE status = 'success'");

    // Usage by feature
    const byFeature = await rawQuery(
      "SELECT feature, COUNT(*) as requests, COALESCE(SUM(totalTokens), 0) as tokens, COALESCE(SUM(estimatedCost), 0) as cost FROM ai_usage_logs GROUP BY feature ORDER BY requests DESC"
    );

    // Usage by model
    const byModel = await rawQuery(
      "SELECT modelName, COUNT(*) as requests, COALESCE(SUM(totalTokens), 0) as tokens, COALESCE(SUM(estimatedCost), 0) as cost FROM ai_usage_logs GROUP BY modelName ORDER BY requests DESC"
    );

    // Usage by user
    const byUser = await rawQuery(
      "SELECT userName, COUNT(*) as requests, COALESCE(SUM(totalTokens), 0) as tokens FROM ai_usage_logs GROUP BY userName ORDER BY requests DESC LIMIT 20"
    );

    // Daily usage trend (last 30 days)
    const thirtyDaysAgo = Date.now() - 30 * 86400000;
    const dailyTrend = await rawQuery(
      "SELECT DATE(FROM_UNIXTIME(createdAt / 1000)) as day, COUNT(*) as requests, COALESCE(SUM(totalTokens), 0) as tokens, COALESCE(SUM(estimatedCost), 0) as cost FROM ai_usage_logs WHERE createdAt > ? GROUP BY day ORDER BY day",
      [thirtyDaysAgo]
    );

    return {
      totalRequests: totalRequests?.cnt || 0,
      totalTokens: totalTokens?.total || 0,
      totalCost: parseFloat(totalCost?.total || 0),
      errorCount: errorCount?.cnt || 0,
      avgResponseTime: Math.round(avgResponseTime?.avg || 0),
      errorRate: totalRequests?.cnt > 0 ? ((errorCount?.cnt / totalRequests?.cnt) * 100).toFixed(1) : "0",
      byFeature,
      byModel,
      byUser,
      dailyTrend,
    };
  }),

  // Get recent usage logs
  getRecentLogs: protectedProcedure
    .input(z.object({ limit: z.number().optional() }).optional())
    .query(async ({ input }) => {
      const limit = input?.limit || 50;
      return rawQuery("SELECT * FROM ai_usage_logs ORDER BY createdAt DESC LIMIT ?", [limit]);
    }),

  // Get model registry
  getModelRegistry: protectedProcedure.query(async () => {
    return rawQuery("SELECT * FROM ai_model_registry ORDER BY modelName");
  }),

  // Add/update model in registry
  upsertModel: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      modelName: z.string(),
      provider: z.string(),
      version: z.string().optional(),
      status: z.string(),
      approvedFor: z.string().optional(),
      riskTier: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      if (input.id) {
        await rawExecute(
          "UPDATE ai_model_registry SET modelName = ?, provider = ?, version = ?, status = ?, approvedFor = ?, riskTier = ?, notes = ?, updatedAt = ? WHERE id = ?",
          [input.modelName, input.provider, input.version || null, input.status, input.approvedFor || null, input.riskTier || null, input.notes || null, now, input.id]
        );
      } else {
        await rawExecute(
          "INSERT INTO ai_model_registry (modelName, provider, version, status, approvedFor, riskTier, notes, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [input.modelName, input.provider, input.version || null, input.status, input.approvedFor || null, input.riskTier || null, input.notes || null, now, now]
        );
      }
      return { success: true };
    }),

  // Log AI usage (called from other routers when AI is used)
  logUsage: protectedProcedure
    .input(z.object({
      modelName: z.string(),
      feature: z.string(),
      promptTokens: z.number(),
      completionTokens: z.number(),
      totalTokens: z.number(),
      estimatedCost: z.number(),
      responseTime: z.number(),
      status: z.string(),
      errorMessage: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        "INSERT INTO ai_usage_logs (userId, userName, modelName, feature, promptTokens, completionTokens, totalTokens, estimatedCost, responseTime, status, errorMessage, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [ctx.user.openId, ctx.user.name || "Unknown", input.modelName, input.feature, input.promptTokens, input.completionTokens, input.totalTokens, input.estimatedCost, input.responseTime, input.status, input.errorMessage || null, Date.now()]
      );
      return { success: true };
    }),

  // ─── Bias Audits ────────────────────────────────────────────────────────────────
  getAudits: protectedProcedure.query(async () => {
    return rawQuery("SELECT a.*, m.modelName FROM ai_bias_audits a LEFT JOIN ai_model_registry m ON a.modelId = m.id ORDER BY a.auditDate DESC LIMIT 30");
  }),

  scheduleAudit: protectedProcedure
    .input(z.object({
      modelId: z.number(),
      auditType: z.string(),
      auditDate: z.number(),
      auditor: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      await rawExecute(
        `INSERT INTO ai_bias_audits (modelId, auditType, auditDate, auditor, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, 'Scheduled', ?, ?)`,
        [input.modelId, input.auditType, input.auditDate, input.auditor || null, now, now]
      );
      return { success: true };
    }),

  completeAudit: protectedProcedure
    .input(z.object({
      id: z.number(),
      fairnessScore: z.number().optional(),
      biasDetected: z.boolean().optional(),
      findings: z.string().optional(),
      recommendations: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      await rawExecute(
        `UPDATE ai_bias_audits SET status = 'Completed', fairnessScore = ?, biasDetected = ?, findings = ?, recommendations = ?, updatedAt = ? WHERE id = ?`,
        [input.fairnessScore || null, input.biasDetected ? 1 : 0, input.findings || null, input.recommendations || null, now, input.id]
      );
      return { success: true };
    }),

  // ─── Incidents ─────────────────────────────────────────────────────────────────
  getIncidents: protectedProcedure.query(async () => {
    return rawQuery("SELECT i.*, m.modelName FROM ai_incidents i LEFT JOIN ai_model_registry m ON i.modelId = m.id ORDER BY i.reportedAt DESC LIMIT 30");
  }),

  reportIncident: protectedProcedure
    .input(z.object({
      modelId: z.number().optional(),
      incidentType: z.string(),
      severity: z.string(),
      title: z.string(),
      description: z.string().optional(),
      impactAssessment: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `INSERT INTO ai_incidents (modelId, incidentType, severity, status, title, description, impactAssessment, reportedBy, reportedAt, createdAt, updatedAt) VALUES (?, ?, ?, 'Open', ?, ?, ?, ?, ?, ?, ?)`,
        [input.modelId || null, input.incidentType, input.severity, input.title, input.description || null, input.impactAssessment || null, ctx.user.name || ctx.user.openId, now, now, now]
      );
      return { success: true };
    }),

  resolveIncident: protectedProcedure
    .input(z.object({
      id: z.number(),
      rootCause: z.string().optional(),
      correctiveAction: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `UPDATE ai_incidents SET status = 'Resolved', rootCause = ?, correctiveAction = ?, resolvedBy = ?, resolvedAt = ?, updatedAt = ? WHERE id = ?`,
        [input.rootCause || null, input.correctiveAction || null, ctx.user.name || ctx.user.openId, now, now, input.id]
      );
      return { success: true };
    }),

  // ─── Policy Compliance ────────────────────────────────────────────────────────
  getPolicies: protectedProcedure.query(async () => {
    return rawQuery("SELECT * FROM ai_policy_compliance ORDER BY framework, category");
  }),

  addPolicy: protectedProcedure
    .input(z.object({
      policyName: z.string(),
      framework: z.string(),
      category: z.string().optional(),
      requirement: z.string(),
      assignee: z.string().optional(),
      dueDate: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      await rawExecute(
        `INSERT INTO ai_policy_compliance (policyName, framework, category, requirement, status, assignee, dueDate, createdAt, updatedAt) VALUES (?, ?, ?, ?, 'Not Started', ?, ?, ?, ?)`,
        [input.policyName, input.framework, input.category || null, input.requirement, input.assignee || null, input.dueDate || null, now, now]
      );
      return { success: true };
    }),

  updatePolicyStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.string(), evidence: z.string().optional() }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      const completedAt = input.status === "Compliant" ? now : null;
      await rawExecute(
        `UPDATE ai_policy_compliance SET status = ?, evidence = COALESCE(?, evidence), completedAt = ?, updatedAt = ? WHERE id = ?`,
        [input.status, input.evidence || null, completedAt, now, input.id]
      );
      return { success: true };
    }),

  // ─── Governance Summary (full dashboard) ─────────────────────────────────────
  getGovernanceSummary: protectedProcedure.query(async () => {
    const models = await rawQuery("SELECT * FROM ai_model_registry ORDER BY createdAt DESC");
    const [totalModels] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_model_registry");
    const [highRiskModels] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_model_registry WHERE riskTier IN ('High','Critical')");
    const [openIncidents] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_incidents WHERE status = 'Open'");
    const [pendingAudits] = await rawQuery("SELECT COUNT(*) as cnt FROM ai_bias_audits WHERE status = 'Scheduled'");
    const recentIncidents = await rawQuery("SELECT i.*, m.modelName FROM ai_incidents i LEFT JOIN ai_model_registry m ON i.modelId = m.id ORDER BY i.reportedAt DESC LIMIT 5");
    const riskDistribution = await rawQuery("SELECT riskTier, COUNT(*) as cnt FROM ai_model_registry GROUP BY riskTier");
    const policyProgress = await rawQuery("SELECT framework, COUNT(*) as total, SUM(CASE WHEN status = 'Compliant' THEN 1 ELSE 0 END) as compliant FROM ai_policy_compliance GROUP BY framework");
    return {
      models,
      totalModels: totalModels?.cnt || 0,
      highRiskModels: highRiskModels?.cnt || 0,
      openIncidents: openIncidents?.cnt || 0,
      pendingAudits: pendingAudits?.cnt || 0,
      recentIncidents,
      riskDistribution,
      policyProgress,
    };
  }),

  // ─── Seed policy templates ────────────────────────────────────────────────────
  seedPolicies: protectedProcedure
    .input(z.object({
      framework: z.string(),
      policies: z.array(z.object({
        policyName: z.string(),
        category: z.string(),
        requirement: z.string(),
      })),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      for (const p of input.policies) {
        await rawExecute(
          `INSERT INTO ai_policy_compliance (policyName, framework, category, requirement, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, 'Not Started', ?, ?)`,
          [p.policyName, input.framework, p.category, p.requirement, now, now]
        );
      }
      return { success: true, count: input.policies.length };
    }),
});
