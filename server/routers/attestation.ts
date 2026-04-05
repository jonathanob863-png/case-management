/**
 * attestation.ts — MCA/RCSA Attestation Workflow
 *
 * Actual DB schema:
 *   attestation_cycles: id, title, type, status, startDate, endDate, description, framework, totalAssessments, completedAssessments, createdBy, createdAt, updatedAt
 *   control_assessments: id, cycleId, controlId, controlName, controlDescription, category, riskLevel, assessor, status, effectivenessRating, findings, remediationPlan, remediationDueDate, evidence, attestedBy, attestedAt, createdAt, updatedAt
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";

// ─── DB Init ─────────────────────────────────────────────────────────────────
export async function ensureAttestationTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS attestation_cycles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(300) NOT NULL,
      type VARCHAR(50) NOT NULL DEFAULT 'MCA',
      status VARCHAR(50) NOT NULL DEFAULT 'Draft',
      startDate BIGINT NOT NULL,
      endDate BIGINT NOT NULL,
      description TEXT,
      framework VARCHAR(100),
      totalAssessments INT NOT NULL DEFAULT 0,
      completedAssessments INT NOT NULL DEFAULT 0,
      createdBy VARCHAR(200),
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS control_assessments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      cycleId INT NOT NULL,
      controlId VARCHAR(100) NOT NULL,
      controlName VARCHAR(300) NOT NULL,
      controlDescription TEXT,
      category VARCHAR(100),
      riskLevel VARCHAR(50) DEFAULT 'Medium',
      assessor VARCHAR(200),
      status VARCHAR(50) NOT NULL DEFAULT 'Pending',
      effectivenessRating VARCHAR(50),
      findings TEXT,
      remediationPlan TEXT,
      remediationDueDate BIGINT,
      evidence TEXT,
      attestedBy VARCHAR(200),
      attestedAt BIGINT,
      createdAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL
    )
  `);
}

export const attestationRouter = router({
  // List all attestation cycles
  listCycles: protectedProcedure.query(async () => {
    return rawQuery("SELECT * FROM attestation_cycles ORDER BY createdAt DESC LIMIT 200");
  }),

  // Get a single cycle with its control assessments
  getCycle: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const [cycle] = await rawQuery("SELECT * FROM attestation_cycles WHERE id = ?", [input.id]);
      if (!cycle) return null;
      const controls = await rawQuery(
        "SELECT * FROM control_assessments WHERE cycleId = ? ORDER BY controlId",
        [input.id]
      );
      return { ...cycle, controls };
    }),

  // Create a new attestation cycle
  createCycle: protectedProcedure
    .input(z.object({
      title: z.string(),
      type: z.string(),
      description: z.string().optional(),
      framework: z.string().optional(),
      startDate: z.number(),
      endDate: z.number(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `INSERT INTO attestation_cycles (title, type, status, startDate, endDate, description, framework, totalAssessments, completedAssessments, createdBy, createdAt, updatedAt) VALUES (?, ?, 'Draft', ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
        [input.title, input.type, input.startDate, input.endDate, input.description || null, input.framework || input.type, ctx.user.name || ctx.user.openId, now, now]
      );
      return { success: true };
    }),

  // Update cycle status
  updateCycleStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.string() }))
    .mutation(async ({ input }) => {
      await rawExecute("UPDATE attestation_cycles SET status = ?, updatedAt = ? WHERE id = ?", [input.status, Date.now(), input.id]);
      return { success: true };
    }),

  // Add control assessment to a cycle
  addControl: protectedProcedure
    .input(z.object({
      cycleId: z.number(),
      controlId: z.string(),
      controlName: z.string(),
      controlDescription: z.string().optional(),
      category: z.string().optional(),
      riskLevel: z.string().optional(),
      assessor: z.string().optional(),
      remediationDueDate: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      await rawExecute(
        `INSERT INTO control_assessments (cycleId, controlId, controlName, controlDescription, category, riskLevel, assessor, status, remediationDueDate, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?)`,
        [input.cycleId, input.controlId, input.controlName, input.controlDescription || null, input.category || null, input.riskLevel || 'Medium', input.assessor || null, input.remediationDueDate || null, now, now]
      );
      await rawExecute("UPDATE attestation_cycles SET totalAssessments = (SELECT COUNT(*) FROM control_assessments WHERE cycleId = ?), updatedAt = ? WHERE id = ?", [input.cycleId, now, input.cycleId]);
      return { success: true };
    }),

  // Submit control assessment
  submitAssessment: protectedProcedure
    .input(z.object({
      id: z.number(),
      effectivenessRating: z.string(),
      findings: z.string().optional(),
      remediationPlan: z.string().optional(),
      evidence: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `UPDATE control_assessments SET status = 'Submitted', effectivenessRating = ?, findings = ?, remediationPlan = ?, evidence = ?, attestedBy = ?, attestedAt = ?, updatedAt = ? WHERE id = ?`,
        [input.effectivenessRating, input.findings || null, input.remediationPlan || null, input.evidence || null, ctx.user.name || ctx.user.openId, now, now, input.id]
      );
      const [ctrl] = await rawQuery("SELECT cycleId FROM control_assessments WHERE id = ?", [input.id]);
      if (ctrl) {
        await rawExecute(
          "UPDATE attestation_cycles SET completedAssessments = (SELECT COUNT(*) FROM control_assessments WHERE cycleId = ? AND status IN ('Submitted','Reviewed','Attested')), updatedAt = ? WHERE id = ?",
          [ctrl.cycleId, now, ctrl.cycleId]
        );
      }
      return { success: true };
    }),

  // Review a control assessment
  reviewAssessment: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      await rawExecute(
        `UPDATE control_assessments SET status = ?, updatedAt = ? WHERE id = ?`,
        [input.status, now, input.id]
      );
      return { success: true };
    }),

  // Get attestation summary stats
  getSummary: protectedProcedure.query(async () => {
    const cycles = await rawQuery("SELECT * FROM attestation_cycles ORDER BY createdAt DESC LIMIT 10");
    const [totalControls] = await rawQuery("SELECT COUNT(*) as cnt FROM control_assessments");
    const [pendingControls] = await rawQuery("SELECT COUNT(*) as cnt FROM control_assessments WHERE status = 'Pending'");
    const [submittedControls] = await rawQuery("SELECT COUNT(*) as cnt FROM control_assessments WHERE status = 'Submitted'");
    const [reviewedControls] = await rawQuery("SELECT COUNT(*) as cnt FROM control_assessments WHERE status IN ('Reviewed','Attested')");
    const [highRiskControls] = await rawQuery("SELECT COUNT(*) as cnt FROM control_assessments WHERE riskLevel = 'High' AND status = 'Pending'");
    const categoryBreakdown = await rawQuery(
      "SELECT category, COUNT(*) as total, SUM(CASE WHEN status IN ('Submitted','Reviewed','Attested') THEN 1 ELSE 0 END) as completed FROM control_assessments GROUP BY category"
    );
    const riskBreakdown = await rawQuery(
      "SELECT riskLevel, COUNT(*) as total, SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pending FROM control_assessments GROUP BY riskLevel"
    );
    return {
      cycles,
      totalControls: totalControls?.cnt || 0,
      pendingControls: pendingControls?.cnt || 0,
      submittedControls: submittedControls?.cnt || 0,
      reviewedControls: reviewedControls?.cnt || 0,
      highRiskPending: highRiskControls?.cnt || 0,
      categoryBreakdown,
      riskBreakdown,
    };
  }),

  // Bulk add controls from template
  bulkAddControls: protectedProcedure
    .input(z.object({
      cycleId: z.number(),
      controls: z.array(z.object({
        controlId: z.string(),
        controlName: z.string(),
        category: z.string(),
        riskLevel: z.string(),
      })),
    }))
    .mutation(async ({ input }) => {
      const now = Date.now();
      for (const ctrl of input.controls) {
        await rawExecute(
          `INSERT INTO control_assessments (cycleId, controlId, controlName, category, riskLevel, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, 'Pending', ?, ?)`,
          [input.cycleId, ctrl.controlId, ctrl.controlName, ctrl.category, ctrl.riskLevel, now, now]
        );
      }
      await rawExecute(
        "UPDATE attestation_cycles SET totalAssessments = (SELECT COUNT(*) FROM control_assessments WHERE cycleId = ?), updatedAt = ? WHERE id = ?",
        [input.cycleId, now, input.cycleId]
      );
      return { success: true, count: input.controls.length };
    }),
});
