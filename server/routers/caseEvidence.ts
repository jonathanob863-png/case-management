import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { storagePut } from "../storage";
import { TRPCError } from "@trpc/server";
import crypto from "crypto";

const EVIDENCE_CATEGORIES = [
  "witness_statement", "cctv_footage", "email_correspondence", "financial_record",
  "identity_document", "contract", "screenshot", "audio_recording",
  "forensic_report", "legal_document", "other"
] as const;

const CLASSIFICATIONS = ["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"] as const;

export const caseEvidenceRouter = router({
  /** List all evidence files for a case */
  list: protectedProcedure
    .input(z.object({ caseId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>(
        `SELECT id, caseId, caseRef, fileName, fileUrl, fileSize, mimeType, category,
                description, classification, uploadedById, uploadedByName, isoAuditId, createdAt
         FROM case_evidence_files
         WHERE caseId = ? AND deletedAt IS NULL
         ORDER BY createdAt DESC`,
        [input.caseId]
      );
      return rows;
    }),

  /** Upload evidence file to S3 and record metadata */
  upload: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseRef: z.string(),
      fileName: z.string().min(1).max(512),
      fileData: z.string().max(35_000_000), // base64 encoded (~25 MB decoded)
      mimeType: z.string().default("application/octet-stream"),
      category: z.enum(EVIDENCE_CATEGORIES).default("other"),
      description: z.string().max(2000).optional(),
      classification: z.enum(CLASSIFICATIONS).default("RESTRICTED"),
      isoAuditId: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const buffer = Buffer.from(input.fileData, "base64");
      const maxSize = 25 * 1024 * 1024; // 25 MB limit per file
      if (buffer.length > maxSize) {
        throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "File exceeds 25 MB limit" });
      }
      // Block dangerous executable MIME types
      const blockedMimePatterns = ['application/x-executable', 'application/x-msdownload', 'application/x-msdos-program', 'application/x-sh', 'application/x-shellscript'];
      const blockedExtensions = ['.exe', '.bat', '.cmd', '.com', '.msi', '.scr', '.ps1', '.sh', '.bash'];
      if (blockedMimePatterns.some(p => input.mimeType.toLowerCase().includes(p))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Executable file types are not allowed" });
      }
      const ext = input.fileName.toLowerCase().split('.').pop() ?? '';
      if (blockedExtensions.includes('.' + ext)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `File extension .${ext} is not allowed` });
      }

      const suffix = crypto.randomBytes(6).toString("hex");
      const safeFileName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileKey = `evidence/${input.caseRef}/${safeFileName}-${suffix}`;

      const { url } = await storagePut(fileKey, buffer, input.mimeType);

      await rawExecute(
        `INSERT INTO case_evidence_files
         (caseId, caseRef, fileName, fileKey, fileUrl, fileSize, mimeType, category, description, classification, uploadedById, uploadedByName, isoAuditId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.caseId, input.caseRef, input.fileName, fileKey, url,
          buffer.length, input.mimeType, input.category,
          input.description ?? null, input.classification,
          ctx.user.openId, ctx.user.name ?? "Unknown",
          input.isoAuditId ?? null,
        ]
      );

      return { success: true, url, fileName: input.fileName, fileSize: buffer.length };
    }),

  /** Soft-delete an evidence file */
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(
        "UPDATE case_evidence_files SET deletedAt = NOW() WHERE id = ?",
        [input.id]
      );
      return { success: true };
    }),

  /** Update evidence metadata (category, description, classification) */
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      category: z.enum(EVIDENCE_CATEGORIES).optional(),
      description: z.string().max(2000).optional(),
      classification: z.enum(CLASSIFICATIONS).optional(),
      isoAuditId: z.number().nullable().optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const vals: any[] = [];
      if (input.category !== undefined) { sets.push("category = ?"); vals.push(input.category); }
      if (input.description !== undefined) { sets.push("description = ?"); vals.push(input.description); }
      if (input.classification !== undefined) { sets.push("classification = ?"); vals.push(input.classification); }
      if (input.isoAuditId !== undefined) { sets.push("isoAuditId = ?"); vals.push(input.isoAuditId); }
      if (sets.length === 0) return { success: true };
      vals.push(input.id);
      await rawExecute(`UPDATE case_evidence_files SET ${sets.join(", ")} WHERE id = ?`, vals);
      return { success: true };
    }),

  /** Get evidence stats for a case (count, total size, categories) */
  stats: protectedProcedure
    .input(z.object({ caseId: z.number() }))
    .query(async ({ input }) => {
      const [row] = await rawQuery<any>(
        `SELECT COUNT(*) as fileCount, COALESCE(SUM(fileSize), 0) as totalSize
         FROM case_evidence_files WHERE caseId = ? AND deletedAt IS NULL`,
        [input.caseId]
      );
      const categories = await rawQuery<any>(
        `SELECT category, COUNT(*) as cnt
         FROM case_evidence_files WHERE caseId = ? AND deletedAt IS NULL
         GROUP BY category ORDER BY cnt DESC`,
        [input.caseId]
      );
      return {
        fileCount: row?.fileCount ?? 0,
        totalSize: row?.totalSize ?? 0,
        categories: categories ?? [],
      };
    }),
});
