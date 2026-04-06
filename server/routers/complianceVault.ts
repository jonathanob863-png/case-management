/**
 * complianceVault.ts — Compliance Document Vault backend router
 * Upload, version, categorise, expire, archive, and restore compliance documents.
 */
import { z } from "zod";
import { router } from "../_core/trpc";
import { protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { storagePut } from "../storage";

const CATEGORIES = [
  "Policies & Procedures",
  "Audit Reports",
  "Certifications",
  "Risk Assessments",
  "Training Records",
  "Incident Reports",
  "Regulatory Filings",
  "Due Diligence Records",
  "Board Minutes",
  "SOP / Working Instructions",
] as const;

export const complianceVaultRouter = router({
  /** List all documents (optionally filtered) */
  list: protectedProcedure
    .input(z.object({
      category: z.string().optional(),
      status: z.enum(["active", "archived", "expired", "draft"]).optional(),
      search: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      let sql = `SELECT * FROM compliance_documents WHERE deletedAt IS NULL`;
      const params: any[] = [];
      if (input?.category) { sql += ` AND category = ?`; params.push(input.category); }
      if (input?.status) { sql += ` AND status = ?`; params.push(input.status); }
      if (input?.search) { sql += ` AND (title LIKE ? OR description LIKE ? OR fileName LIKE ?)`; params.push(`%${input.search}%`, `%${input.search}%`, `%${input.search}%`); }
      sql += ` ORDER BY updatedAt DESC`;
      return rawQuery(sql, params);
    }),

  /** Get a single document by ID */
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(`SELECT * FROM compliance_documents WHERE id = ? AND deletedAt IS NULL`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Document not found" });
      return rows[0];
    }),

  /** Get version history for a document */
  getVersionHistory: protectedProcedure
    .input(z.object({ parentDocId: z.number() }))
    .query(async ({ input }) => {
      return rawQuery(
        `SELECT * FROM compliance_documents WHERE (id = ? OR parentDocId = ?) ORDER BY version DESC`,
        [input.parentDocId, input.parentDocId]
      );
    }),

  /** Upload a new document */
  upload: protectedProcedure
    .input(z.object({
      title: z.string().min(1),
      category: z.string().default("General"),
      subcategory: z.string().optional(),
      description: z.string().optional(),
      fileName: z.string(),
      fileData: z.string().max(35_000_000), // base64 encoded (~25 MB decoded)
      mimeType: z.string().optional(),
      expiryDate: z.string().optional(), // ISO date string
      expiryAlertDays: z.number().optional(),
      tags: z.array(z.string()).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const buffer = Buffer.from(input.fileData, "base64");
      const { randomBytes } = await import('crypto');
      const suffix = randomBytes(8).toString('hex');
      const fileKey = `compliance-vault/${Date.now()}-${suffix}-${input.fileName}`;
      const { url } = await storagePut(fileKey, buffer, input.mimeType || "application/octet-stream");

      const result = await rawExecute(
        `INSERT INTO compliance_documents 
         (title, category, subcategory, description, fileUrl, fileKey, fileName, fileSize, mimeType, version, status, expiryDate, expiryAlertDays, tags, uploadedById, uploadedByName, notes)
         VALUES (?,?,?,?,?,?,?,?,?,1,'active',?,?,?,?,?,?)`,
        [
          input.title,
          input.category,
          input.subcategory || null,
          input.description || null,
          url,
          fileKey,
          input.fileName,
          buffer.length,
          input.mimeType || null,
          input.expiryDate ? new Date(input.expiryDate) : null,
          input.expiryAlertDays || 30,
          input.tags ? JSON.stringify(input.tags) : null,
          ctx.user.id,
          ctx.user.name || ctx.user.email,
          input.notes || null,
        ]
      );
      return { id: result.insertId, url, fileKey };
    }),

  /** Upload a new version of an existing document */
  uploadVersion: protectedProcedure
    .input(z.object({
      parentDocId: z.number(),
      fileName: z.string(),
      fileData: z.string().max(35_000_000), // base64 (~25 MB decoded)
      mimeType: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const parent = await rawQuery(`SELECT * FROM compliance_documents WHERE id = ?`, [input.parentDocId]);
      if (!parent[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Parent document not found" });
      const p = parent[0] as any;

      const buffer = Buffer.from(input.fileData, "base64");
      const { randomBytes } = await import('crypto');
      const suffix = randomBytes(8).toString('hex');
      const fileKey = `compliance-vault/${Date.now()}-${suffix}-${input.fileName}`;
      const { url } = await storagePut(fileKey, buffer, input.mimeType || "application/octet-stream");

      // Get max version
      const maxV = await rawQuery(
        `SELECT MAX(version) as maxV FROM compliance_documents WHERE id = ? OR parentDocId = ?`,
        [input.parentDocId, input.parentDocId]
      );
      const nextVersion = ((maxV[0] as any)?.maxV || 1) + 1;

      // Archive old version
      await rawExecute(`UPDATE compliance_documents SET status = 'archived' WHERE id = ?`, [input.parentDocId]);

      // Insert new version
      const result = await rawExecute(
        `INSERT INTO compliance_documents 
         (title, category, subcategory, description, fileUrl, fileKey, fileName, fileSize, mimeType, version, parentDocId, status, expiryDate, expiryAlertDays, tags, uploadedById, uploadedByName, notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,'active',?,?,?,?,?,?)`,
        [
          p.title, p.category, p.subcategory, p.description,
          url, fileKey, input.fileName, buffer.length, input.mimeType || p.mimeType,
          nextVersion, input.parentDocId,
          p.expiryDate, p.expiryAlertDays,
          p.tags, ctx.user.id, ctx.user.name || ctx.user.email,
          input.notes || null,
        ]
      );
      return { id: result.insertId, version: nextVersion, url };
    }),

  /** Update document metadata */
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      category: z.string().optional(),
      subcategory: z.string().optional(),
      description: z.string().optional(),
      expiryDate: z.string().nullable().optional(),
      expiryAlertDays: z.number().optional(),
      tags: z.array(z.string()).optional(),
      notes: z.string().optional(),
      status: z.enum(["active", "archived", "expired", "draft"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.title !== undefined) { sets.push("title=?"); params.push(input.title); }
      if (input.category !== undefined) { sets.push("category=?"); params.push(input.category); }
      if (input.subcategory !== undefined) { sets.push("subcategory=?"); params.push(input.subcategory); }
      if (input.description !== undefined) { sets.push("description=?"); params.push(input.description); }
      if (input.expiryDate !== undefined) { sets.push("expiryDate=?"); params.push(input.expiryDate ? new Date(input.expiryDate) : null); }
      if (input.expiryAlertDays !== undefined) { sets.push("expiryAlertDays=?"); params.push(input.expiryAlertDays); }
      if (input.tags !== undefined) { sets.push("tags=?"); params.push(JSON.stringify(input.tags)); }
      if (input.notes !== undefined) { sets.push("notes=?"); params.push(input.notes); }
      if (input.status !== undefined) { sets.push("status=?"); params.push(input.status); }
      if (sets.length === 0) return { ok: true };
      params.push(input.id);
      await rawExecute(`UPDATE compliance_documents SET ${sets.join(",")} WHERE id=?`, params);
      return { ok: true };
    }),

  /** Approve a document */
  approve: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE compliance_documents SET approvedById=?, approvedByName=?, approvedAt=NOW(), status='active' WHERE id=?`,
        [ctx.user.id, ctx.user.name || ctx.user.email, input.id]
      );
      return { ok: true };
    }),

  /** Archive a document */
  archive: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE compliance_documents SET status='archived' WHERE id=?`, [input.id]);
      return { ok: true };
    }),

  /** Restore an archived document */
  restore: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE compliance_documents SET status='active' WHERE id=?`, [input.id]);
      return { ok: true };
    }),

  /** Soft-delete a document */
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE compliance_documents SET deletedAt=NOW() WHERE id=?`, [input.id]);
      return { ok: true };
    }),

  /** Get documents expiring soon */
  getExpiringSoon: protectedProcedure
    .input(z.object({ days: z.number().default(30) }))
    .query(async ({ input }) => {
      return rawQuery(
        `SELECT * FROM compliance_documents 
         WHERE status='active' AND expiryDate IS NOT NULL 
         AND expiryDate <= DATE_ADD(NOW(), INTERVAL ? DAY) 
         AND deletedAt IS NULL
         ORDER BY expiryDate ASC`,
        [input.days]
      );
    }),

  /** Get document stats */
  stats: protectedProcedure.query(async () => {
    const total = await rawQuery(`SELECT COUNT(*) as c FROM compliance_documents WHERE deletedAt IS NULL`);
    const byCategory = await rawQuery(
      `SELECT category, COUNT(*) as count FROM compliance_documents WHERE deletedAt IS NULL AND status='active' GROUP BY category ORDER BY count DESC`
    );
    const expiringSoon = await rawQuery(
      `SELECT COUNT(*) as c FROM compliance_documents WHERE status='active' AND expiryDate IS NOT NULL AND expiryDate <= DATE_ADD(NOW(), INTERVAL 30 DAY) AND deletedAt IS NULL`
    );
    const archived = await rawQuery(`SELECT COUNT(*) as c FROM compliance_documents WHERE status='archived' AND deletedAt IS NULL`);
    return {
      total: (total[0] as any)?.c || 0,
      byCategory,
      expiringSoon: (expiringSoon[0] as any)?.c || 0,
      archived: (archived[0] as any)?.c || 0,
    };
  }),

  /** List available categories */
  categories: protectedProcedure.query(() => CATEGORIES),
});
