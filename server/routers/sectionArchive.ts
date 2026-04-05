/**
 * Section Archive Router — universal archive/restore for any module section
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";

export const sectionArchiveRouter = router({
  /** Archive a section's content */
  archive: protectedProcedure
    .input(z.object({
      module: z.string(),
      recordId: z.number(),
      sectionKey: z.string(),
      content: z.string(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO section_archives (module, record_id, section_key, content, archived_by, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [input.module, input.recordId, input.sectionKey, input.content, ctx.user?.name || ctx.user?.openId || "unknown", input.notes || null]
      );
      return { success: true };
    }),

  /** List archived versions for a section */
  list: protectedProcedure
    .input(z.object({
      module: z.string(),
      recordId: z.number(),
      sectionKey: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const conditions = ["module = ?", "record_id = ?"];
      const params: any[] = [input.module, input.recordId];
      if (input.sectionKey) {
        conditions.push("section_key = ?");
        params.push(input.sectionKey);
      }
      const rows = await rawQuery(
        `SELECT id, module, record_id AS recordId, section_key AS sectionKey, content,
                archived_by AS archivedBy, archived_at AS archivedAt,
                restored_at AS restoredAt, restored_by AS restoredBy, notes
         FROM section_archives
         WHERE ${conditions.join(" AND ")}
         ORDER BY archived_at DESC
         LIMIT 100`,
        params
      );
      return rows;
    }),

  /** Restore an archived version (marks it as restored, returns the content) */
  restore: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT content, section_key AS sectionKey FROM section_archives WHERE id = ?`,
        [input.id]
      );
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Archive not found" });
      await rawExecute(
        `UPDATE section_archives SET restored_at = NOW(), restored_by = ? WHERE id = ?`,
        [ctx.user?.name || ctx.user?.openId || "unknown", input.id]
      );
      return { content: (rows[0] as any).content, sectionKey: (rows[0] as any).sectionKey };
    }),

  /** Delete an archived version permanently */
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM section_archives WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  /** Get archive count for a record (for badges) */
  count: protectedProcedure
    .input(z.object({
      module: z.string(),
      recordId: z.number(),
    }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT section_key AS sectionKey, COUNT(*) AS cnt
         FROM section_archives
         WHERE module = ? AND record_id = ?
         GROUP BY section_key`,
        [input.module, input.recordId]
      );
      const counts: Record<string, number> = {};
      (rows as any[]).forEach(r => { counts[r.sectionKey] = Number(r.cnt); });
      return counts;
    }),
});
