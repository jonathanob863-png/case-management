import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import mysql from "mysql2/promise";
import { cacheDel } from "../cache";

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

const REGION_LABELS: Record<string, string> = {
  EU_EEA: "EU / EEA (GDPR)",
  UK: "United Kingdom (UK GDPR)",
  US: "United States",
  APAC: "Asia-Pacific (PDPA/PIPL/APPI)",
  LATAM: "Latin America",
  GLOBAL: "Global (Best Practice)",
};

const BASIS_LABELS: Record<string, string> = {
  legitimate_interest: "Legitimate Interest",
  legal_obligation: "Legal Obligation",
  vital_interests: "Vital Interests",
  public_task: "Public Task",
  consent: "Consent",
  contract: "Contract",
};

export const gdprComplianceRouter = router({

  // ── Get retention rule for region + type + basis ─────────────────────────
  getRetentionRule: protectedProcedure
    .input(z.object({
      region: z.enum(["EU_EEA", "UK", "US", "APAC", "LATAM", "GLOBAL"]),
      recordType: z.enum(["orp", "ddrs", "monitoring", "case", "entity", "investigation", "other"]),
      lawfulBasis: z.enum(["legitimate_interest", "legal_obligation", "vital_interests", "public_task", "consent", "contract"]),
    }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        // Try exact match first, then fall back to GLOBAL
        const [[rule]] = await conn.execute(
          `SELECT * FROM gdpr_retention_rules
           WHERE region = ? AND record_type = ? AND lawful_basis = ?
           LIMIT 1`,
          [input.region, input.recordType, input.lawfulBasis]
        ) as [any[], any];
        if (rule) return { ...rule, regionLabel: REGION_LABELS[rule.region], basisLabel: BASIS_LABELS[rule.lawful_basis] };
        // Fallback to GLOBAL
        const [[fallback]] = await conn.execute(
          `SELECT * FROM gdpr_retention_rules
           WHERE region = 'GLOBAL' AND record_type = ? AND lawful_basis = ?
           LIMIT 1`,
          [input.recordType, input.lawfulBasis]
        ) as [any[], any];
        if (fallback) return { ...fallback, regionLabel: REGION_LABELS["GLOBAL"], basisLabel: BASIS_LABELS[fallback.lawful_basis] };
        // Ultimate fallback
        return { retention_days: 90, legal_reference: "Global best practice — 90 days", regionLabel: REGION_LABELS["GLOBAL"], basisLabel: BASIS_LABELS[input.lawfulBasis] };
      } finally { await conn.end(); }
    }),

  // ── Get all retention rules (for settings page) ───────────────────────────
  getAllRetentionRules: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      const [rows] = await conn.execute(
        "SELECT * FROM gdpr_retention_rules ORDER BY region, record_type, lawful_basis"
      ) as [any[], any];
      return rows.map(r => ({
        ...r,
        regionLabel: REGION_LABELS[r.region] ?? r.region,
        basisLabel: BASIS_LABELS[r.lawful_basis] ?? r.lawful_basis,
      }));
    } finally { await conn.end(); }
  }),

  // ── Create a GDPR compliance record ──────────────────────────────────────
  createRecord: protectedProcedure
    .input(z.object({
      subjectName: z.string().min(1),
      subjectType: z.enum(["person", "organisation", "vessel", "domain", "other"]).default("person"),
      region: z.enum(["EU_EEA", "UK", "US", "APAC", "LATAM", "GLOBAL"]),
      lawfulBasis: z.enum(["legitimate_interest", "legal_obligation", "vital_interests", "public_task", "consent", "contract"]),
      lawfulBasisNotes: z.string().max(1024).optional(),
      retentionDays: z.number().int().positive(),
      recordType: z.enum(["orp", "ddrs", "monitoring", "case", "entity", "investigation", "other"]),
      linkedRecordId: z.number().optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const reviewDue = new Date(Date.now() + (input.retentionDays * 0.75) * 86400000); // 75% of retention
        const purgeDue = new Date(Date.now() + input.retentionDays * 86400000);
        const [result] = await conn.execute(
          `INSERT INTO gdpr_compliance_records
           (subject_name, subject_type, region, lawful_basis, lawful_basis_notes,
            retention_days, record_type, linked_record_id, status,
            created_by, review_due_at, purge_due_at, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'compliant', ?, ?, ?, ?)`,
          [
            input.subjectName, input.subjectType, input.region, input.lawfulBasis,
            input.lawfulBasisNotes ?? null, input.retentionDays, input.recordType,
            input.linkedRecordId ?? null, ctx.user.email, reviewDue, purgeDue, input.notes ?? null,
          ]
        ) as [any, any];
        return { id: result.insertId, reviewDue, purgeDue };
      } finally { await conn.end(); }
    }),

  // ── Get compliance record by ID ───────────────────────────────────────────
  getRecord: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[record]] = await conn.execute(
          "SELECT * FROM gdpr_compliance_records WHERE id = ?", [input.id]
        ) as [any[], any];
        if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Record not found" });
        // Log access
        await conn.execute(
          "INSERT INTO gdpr_access_log (compliance_record_id, accessed_by, access_type) VALUES (?, ?, 'view')",
          [input.id, ctx.user.email]
        );
        const daysRemaining = record.purge_due_at
          ? Math.ceil((new Date(record.purge_due_at).getTime() - Date.now()) / 86400000)
          : null;
        return {
          ...record,
          daysRemaining,
          regionLabel: REGION_LABELS[record.region] ?? record.region,
          basisLabel: BASIS_LABELS[record.lawful_basis] ?? record.lawful_basis,
          isOverdue: daysRemaining !== null && daysRemaining < 0,
          isWarning: daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 14,
        };
      } finally { await conn.end(); }
    }),

  // ── List compliance records with filters ─────────────────────────────────
  listRecords: protectedProcedure
    .input(z.object({
      recordType: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      status: z.string().max(1024).optional(),
      search: z.string().max(1024).optional(),
      limit: z.number().default(50),
    }).optional())
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM gdpr_compliance_records";
        const params: any[] = [];
        const conditions: string[] = [];
        if (input?.recordType) { conditions.push("record_type = ?"); params.push(input.recordType); }
        if (input?.region) { conditions.push("region = ?"); params.push(input.region); }
        if (input?.status) { conditions.push("status = ?"); params.push(input.status); }
        if (input?.search) { conditions.push("subject_name LIKE ?"); params.push(`%${input.search}%`); }
        if (conditions.length) sql += " WHERE " + conditions.join(" AND ");
        const safeLimit = Math.max(1, Math.min(Number(input?.limit ?? 50), 500));
        sql += ` ORDER BY purge_due_at ASC LIMIT ${safeLimit}`;
        const [rows] = await conn.query(sql, params) as [any[], any];
        return rows.map(r => {
          const daysRemaining = r.purge_due_at
            ? Math.ceil((new Date(r.purge_due_at).getTime() - Date.now()) / 86400000)
            : null;
          return {
            ...r,
            daysRemaining,
            regionLabel: REGION_LABELS[r.region] ?? r.region,
            basisLabel: BASIS_LABELS[r.lawful_basis] ?? r.lawful_basis,
            isOverdue: daysRemaining !== null && daysRemaining < 0,
            isWarning: daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 14,
          };
        });
      } finally { await conn.end(); }
    }),

  // ── Mark as reviewed ─────────────────────────────────────────────────────
  markReviewed: protectedProcedure
    .input(z.object({
      id: z.number(),
      extendDays: z.number().optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [[record]] = await conn.execute(
          "SELECT * FROM gdpr_compliance_records WHERE id = ?", [input.id]
        ) as [any[], any];
        if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Record not found" });
        const updates: string[] = ["last_reviewed_by = ?", "last_reviewed_at = NOW()", "status = 'compliant'"];
        const params: any[] = [ctx.user.email];
        if (input.extendDays) {
          const newPurge = new Date(Date.now() + input.extendDays * 86400000);
          const newReview = new Date(Date.now() + (input.extendDays * 0.75) * 86400000);
          updates.push("purge_due_at = ?", "review_due_at = ?", "retention_days = ?");
          params.push(newPurge, newReview, input.extendDays);
        }
        if (input.notes) { updates.push("notes = ?"); params.push(input.notes); }
        params.push(input.id);
        await conn.execute(`UPDATE gdpr_compliance_records SET ${updates.join(", ")} WHERE id = ?`, params);
        await conn.execute(
          "INSERT INTO gdpr_access_log (compliance_record_id, accessed_by, access_type, notes) VALUES (?, ?, 'view', 'Marked as reviewed')",
          [input.id, ctx.user.email]
        );
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Initiate purge ────────────────────────────────────────────────────────
  initiatePurge: protectedProcedure
    .input(z.object({ id: z.number(), reason: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        await conn.execute(
          `UPDATE gdpr_compliance_records
           SET status = 'purged', purged_by = ?, purged_at = NOW(), notes = CONCAT(IFNULL(notes,''), '\n[PURGED] ', ?)
           WHERE id = ?`,
          [ctx.user.email, input.reason ?? "Data purged per retention policy", input.id]
        );
        await conn.execute(
          "INSERT INTO gdpr_access_log (compliance_record_id, accessed_by, access_type, notes) VALUES (?, ?, 'purge_check', ?)",
          [input.id, ctx.user.email, input.reason ?? "Data purged"]
        );
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Get dashboard stats ───────────────────────────────────────────────────
  getDashboard: protectedProcedure.query(async () => {
    const conn = await getConn();
    try {
      // Update statuses first
      await conn.execute(`
        UPDATE gdpr_compliance_records
        SET status = 'purge_due'
        WHERE status = 'compliant' AND purge_due_at <= NOW()
      `);
      await conn.execute(`
        UPDATE gdpr_compliance_records
        SET status = 'review_due'
        WHERE status = 'compliant' AND review_due_at <= NOW() AND purge_due_at > NOW()
      `);
      const [[stats]] = await conn.execute(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'compliant' THEN 1 ELSE 0 END) as compliant,
          SUM(CASE WHEN status = 'review_due' THEN 1 ELSE 0 END) as review_due,
          SUM(CASE WHEN status = 'purge_due' THEN 1 ELSE 0 END) as purge_due,
          SUM(CASE WHEN status = 'purged' THEN 1 ELSE 0 END) as purged,
          SUM(CASE WHEN purge_due_at BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 14 DAY) THEN 1 ELSE 0 END) as expiring_soon
        FROM gdpr_compliance_records WHERE status != 'purged'
      `) as [any[], any];
      const [byRegion] = await conn.execute(`
        SELECT region, COUNT(*) as cnt, SUM(CASE WHEN status = 'purge_due' THEN 1 ELSE 0 END) as purge_due
        FROM gdpr_compliance_records WHERE status != 'purged'
        GROUP BY region
      `) as [any[], any];
      const [upcoming] = await conn.execute(`
        SELECT * FROM gdpr_compliance_records
        WHERE status != 'purged' AND purge_due_at <= DATE_ADD(NOW(), INTERVAL 30 DAY)
        ORDER BY purge_due_at ASC LIMIT 20
      `) as [any[], any];
      // DSAR stats
      const [[dsarStats]] = await conn.execute(`
        SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'received' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN deadline_at < NOW() AND status NOT IN ('completed','rejected') THEN 1 ELSE 0 END) as overdue
        FROM gdpr_dsar_requests
      `) as [any[], any];
      return {
        stats,
        byRegion: (byRegion as any[]).map(r => ({ ...r, regionLabel: REGION_LABELS[r.region] ?? r.region })),
        upcoming: (upcoming as any[]).map(r => ({
          ...r,
          daysRemaining: Math.ceil((new Date(r.purge_due_at).getTime() - Date.now()) / 86400000),
          regionLabel: REGION_LABELS[r.region] ?? r.region,
        })),
        dsarStats,
      };
    } finally { await conn.end(); }
  }),

  // ── DSAR: create request ──────────────────────────────────────────────────
  createDsar: protectedProcedure
    .input(z.object({
      subjectName: z.string().min(1),
      subjectEmail: z.string().email().optional(),
      requestType: z.enum(["access", "erasure", "rectification", "portability", "restriction", "objection"]),
      assignedTo: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const deadline = new Date(Date.now() + 30 * 86400000); // 30 days per GDPR
        const [result] = await conn.execute(
          `INSERT INTO gdpr_dsar_requests
           (subject_name, subject_email, request_type, status, deadline_at, assigned_to, created_by)
           VALUES (?, ?, ?, 'received', ?, ?, ?)`,
          [input.subjectName, input.subjectEmail ?? null, input.requestType, deadline, input.assignedTo ?? null, ctx.user.email]
        ) as [any, any];
        return { id: result.insertId, deadline };
      } finally { await conn.end(); }
    }),

  // ── DSAR: list requests ───────────────────────────────────────────────────
  listDsars: protectedProcedure
    .input(z.object({ status: z.string().optional() }).optional())
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        let sql = "SELECT * FROM gdpr_dsar_requests";
        const params: any[] = [];
        if (input?.status) { sql += " WHERE status = ?"; params.push(input.status); }
        sql += " ORDER BY received_at DESC";
        const [rows] = await conn.query(sql, params) as [any[], any];
        return rows.map(r => ({
          ...r,
          daysToDeadline: r.deadline_at
            ? Math.ceil((new Date(r.deadline_at).getTime() - Date.now()) / 86400000)
            : null,
          isOverdue: r.deadline_at && new Date(r.deadline_at) < new Date() && !["completed", "rejected"].includes(r.status),
        }));
      } finally { await conn.end(); }
    }),

  // ── DSAR: update status ───────────────────────────────────────────────────
  updateDsar: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["received", "in_progress", "completed", "rejected", "partially_completed"]),
      responseSummary: z.string().max(1024).optional(),
      rejectionReason: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const updates: string[] = ["status = ?"];
        const params: any[] = [input.status];
        if (input.status === "completed" || input.status === "rejected") {
          updates.push("completed_at = NOW()");
        }
        if (input.responseSummary) { updates.push("response_summary = ?"); params.push(input.responseSummary); }
        if (input.rejectionReason) { updates.push("rejection_reason = ?"); params.push(input.rejectionReason); }
        params.push(input.id);
        await conn.execute(`UPDATE gdpr_dsar_requests SET ${updates.join(", ")} WHERE id = ?`, params);
        await cacheDel(`hub:liveMetrics:${ctx.user.tenantId ?? 0}`);
        return { success: true };
      } finally { await conn.end(); }
    }),

  // ── Get access log for a record ───────────────────────────────────────────
  getAccessLog: protectedProcedure
    .input(z.object({ complianceRecordId: z.number() }))
    .query(async ({ input, ctx }) => {
      const conn = await getConn();
      try {
        const [rows] = await conn.execute(
          "SELECT * FROM gdpr_access_log WHERE compliance_record_id = ? ORDER BY accessed_at DESC LIMIT 50",
          [input.complianceRecordId]
        ) as [any[], any];
        return rows;
      } finally { await conn.end(); }
    }),
});
