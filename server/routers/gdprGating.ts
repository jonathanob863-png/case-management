import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { notifyOwner } from "../_core/notification";
import mysql from "mysql2/promise";

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

/* ── Table creation ────────────────────────────────────────────────── */
export async function ensureGdprGatingTables() {
  const conn = await getConn();
  try {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS gdpr_self_reports (
        id INT AUTO_INCREMENT PRIMARY KEY,
        reportedBy VARCHAR(256) NOT NULL,
        reporterEmail VARCHAR(320),
        incidentDate TIMESTAMP NOT NULL,
        description TEXT NOT NULL,
        dataSubjectsAffected VARCHAR(512),
        dataCategories VARCHAR(512),
        severity ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
        immediateActions TEXT,
        status ENUM('submitted','acknowledged','investigating','resolved','escalated') NOT NULL DEFAULT 'submitted',
        managerAcknowledgedAt TIMESTAMP NULL,
        managerName VARCHAR(256),
        resolution TEXT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS gdpr_approved_analysts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        analystName VARCHAR(256) NOT NULL,
        analystEmail VARCHAR(320) NOT NULL,
        approvedRegions VARCHAR(512) NOT NULL DEFAULT 'EMEA,APAC,AMER,LATAM',
        gdprTrainingCompletedAt TIMESTAMP NULL,
        approvedBy VARCHAR(256),
        approvedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        isActive TINYINT(1) NOT NULL DEFAULT 1,
        notes TEXT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS gdpr_case_approvals (
        id INT AUTO_INCREMENT PRIMARY KEY,
        caseId INT NOT NULL,
        caseRef VARCHAR(64),
        requestedBy VARCHAR(256) NOT NULL,
        lawfulBasis VARCHAR(256),
        justification TEXT,
        status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
        approvedBy VARCHAR(256),
        approvedAt TIMESTAMP NULL,
        rejectionReason TEXT,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    // Add isGdprRestricted column to cases table if not exists
    try {
      await conn.execute(`ALTER TABLE cases ADD COLUMN isGdprRestricted TINYINT(1) NOT NULL DEFAULT 0`);
    } catch (e: any) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
    try {
      await conn.execute(`ALTER TABLE cases ADD COLUMN gdprApprovalStatus VARCHAR(32) DEFAULT NULL`);
    } catch (e: any) {
      if (!e.message?.includes("Duplicate column")) throw e;
    }
  } finally {
    await conn.end();
  }
}

export const gdprGatingRouter = router({
  /* ── SELF-REPORTING ──────────────────────────────────────────────── */
  submitSelfReport: protectedProcedure
    .input(z.object({
      incidentDate: z.string(),
      description: z.string().min(10),
      dataSubjectsAffected: z.string().optional(),
      dataCategories: z.string().optional(),
      severity: z.enum(["low", "medium", "high", "critical"]),
      immediateActions: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [result] = await conn.execute(
          `INSERT INTO gdpr_self_reports (reportedBy, reporterEmail, incidentDate, description,
            dataSubjectsAffected, dataCategories, severity, immediateActions)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [ctx.user.name, ctx.user.email || null, input.incidentDate, input.description,
           input.dataSubjectsAffected || null, input.dataCategories || null,
           input.severity, input.immediateActions || null]
        );
        // Notify manager
        await notifyOwner({
          title: `GDPR Self-Report: ${input.severity.toUpperCase()} severity incident`,
          content: `Reported by: ${ctx.user.name}\nDate: ${input.incidentDate}\nSeverity: ${input.severity}\n\nDescription: ${input.description}\n\nImmediate Actions: ${input.immediateActions || 'None specified'}`,
        });
        return { success: true, id: (result as any).insertId };
      } finally {
        await conn.end();
      }
    }),

  listSelfReports: protectedProcedure
    .input(z.object({ status: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const conn = await getConn();
      try {
        let q = "SELECT * FROM gdpr_self_reports ORDER BY createdAt DESC";
        const params: any[] = [];
        if (input?.status) {
          q = "SELECT * FROM gdpr_self_reports WHERE status = ? ORDER BY createdAt DESC";
          params.push(input.status);
        }
        const [rows] = await conn.execute(q, params);
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  acknowledgeSelfReport: protectedProcedure
    .input(z.object({ id: z.number(), resolution: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          `UPDATE gdpr_self_reports SET status = 'acknowledged', managerAcknowledgedAt = NOW(),
           managerName = ?, resolution = ? WHERE id = ?`,
          [ctx.user.name, input.resolution || null, input.id]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  updateSelfReportStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.enum(["investigating", "resolved", "escalated"]), resolution: z.string().optional() }))
    .mutation(async ({ input }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          `UPDATE gdpr_self_reports SET status = ?, resolution = COALESCE(?, resolution) WHERE id = ?`,
          [input.status, input.resolution || null, input.id]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  /* ── APPROVED ANALYSTS REGISTRY ──────────────────────────────────── */
  listApprovedAnalysts: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [rows] = await conn.execute(
        "SELECT * FROM gdpr_approved_analysts WHERE isActive = 1 ORDER BY analystName"
      );
      return rows as any[];
    } finally {
      await conn.end();
    }
  }),

  addApprovedAnalyst: protectedProcedure
    .input(z.object({
      analystName: z.string(),
      analystEmail: z.string(),
      approvedRegions: z.string(),
      gdprTrainingCompletedAt: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          `INSERT INTO gdpr_approved_analysts (analystName, analystEmail, approvedRegions,
            gdprTrainingCompletedAt, approvedBy, notes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [input.analystName, input.analystEmail, input.approvedRegions,
           input.gdprTrainingCompletedAt || null, ctx.user.name, input.notes || null]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  removeApprovedAnalyst: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const conn = await getConn();
      try {
        await conn.execute("UPDATE gdpr_approved_analysts SET isActive = 0 WHERE id = ?", [input.id]);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  /* ── CASE GATING ─────────────────────────────────────────────────── */
  flagCaseGdpr: protectedProcedure
    .input(z.object({ caseId: z.number(), lawfulBasis: z.string(), justification: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          "UPDATE cases SET isGdprRestricted = 1, gdprApprovalStatus = 'pending' WHERE id = ?",
          [input.caseId]
        );
        // Get case ref
        const [caseRows] = await conn.execute("SELECT caseRef FROM cases WHERE id = ?", [input.caseId]) as [any[], any];
        const caseRef = caseRows[0]?.caseRef || `#${input.caseId}`;
        await conn.execute(
          `INSERT INTO gdpr_case_approvals (caseId, caseRef, requestedBy, lawfulBasis, justification)
           VALUES (?, ?, ?, ?, ?)`,
          [input.caseId, caseRef, ctx.user.name, input.lawfulBasis, input.justification || null]
        );
        await notifyOwner({
          title: `GDPR Case Approval Required: ${caseRef}`,
          content: `Case ${caseRef} has been flagged as GDPR-restricted by ${ctx.user.name}.\nLawful Basis: ${input.lawfulBasis}\nJustification: ${input.justification || 'Not provided'}\n\nPlease review and approve or reject in the platform.`,
        });
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  approveCaseGdpr: protectedProcedure
    .input(z.object({ approvalId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [rows] = await conn.execute("SELECT caseId FROM gdpr_case_approvals WHERE id = ?", [input.approvalId]) as [any[], any];
        if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Approval not found" });
        await conn.execute(
          "UPDATE gdpr_case_approvals SET status = 'approved', approvedBy = ?, approvedAt = NOW() WHERE id = ?",
          [ctx.user.name, input.approvalId]
        );
        await conn.execute(
          "UPDATE cases SET gdprApprovalStatus = 'approved' WHERE id = ?",
          [rows[0].caseId]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  rejectCaseGdpr: protectedProcedure
    .input(z.object({ approvalId: z.number(), reason: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [rows] = await conn.execute("SELECT caseId FROM gdpr_case_approvals WHERE id = ?", [input.approvalId]) as [any[], any];
        if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Approval not found" });
        await conn.execute(
          "UPDATE gdpr_case_approvals SET status = 'rejected', approvedBy = ?, approvedAt = NOW(), rejectionReason = ? WHERE id = ?",
          [ctx.user.name, input.reason, input.approvalId]
        );
        await conn.execute(
          "UPDATE cases SET gdprApprovalStatus = 'rejected' WHERE id = ?",
          [rows[0].caseId]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  listCaseApprovals: protectedProcedure
    .input(z.object({ status: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const conn = await getConn();
      try {
        let q = "SELECT * FROM gdpr_case_approvals ORDER BY createdAt DESC";
        const params: any[] = [];
        if (input?.status) {
          q = "SELECT * FROM gdpr_case_approvals WHERE status = ? ORDER BY createdAt DESC";
          params.push(input.status);
        }
        const [rows] = await conn.execute(q, params);
        return rows as any[];
      } finally {
        await conn.end();
      }
    }),

  /* ── DASHBOARD STATS ─────────────────────────────────────────────── */
  getDashboard: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [selfReports] = await conn.execute("SELECT COUNT(*) as total, SUM(status='submitted') as pending, SUM(status='acknowledged') as acknowledged, SUM(status='resolved') as resolved, SUM(status='escalated') as escalated FROM gdpr_self_reports") as [any[], any];
      const [approvals] = await conn.execute("SELECT COUNT(*) as total, SUM(status='pending') as pending, SUM(status='approved') as approved, SUM(status='rejected') as rejected FROM gdpr_case_approvals") as [any[], any];
      const [analysts] = await conn.execute("SELECT COUNT(*) as total FROM gdpr_approved_analysts WHERE isActive = 1") as [any[], any];
      const [gdprCases] = await conn.execute("SELECT COUNT(*) as total FROM cases WHERE isGdprRestricted = 1") as [any[], any];
      return {
        selfReports: selfReports[0],
        approvals: approvals[0],
        approvedAnalysts: analysts[0].total,
        gdprRestrictedCases: gdprCases[0].total,
      };
    } finally {
      await conn.end();
    }
  }),
});
