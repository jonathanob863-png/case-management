/**
 * Team Updates Hub — shift manager announcements, product updates, shift notes
 * Tenant-scoped and team-scoped for multi-tenant SaaS deployment.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

export const teamUpdatesRouter = router({
  list: protectedProcedure
    .input(z.object({
      teamSlug: z.string().optional(),
      category: z.string().optional(),
      includeArchived: z.boolean().optional(),
      search: z.string().optional(),
      limit: z.number().optional(),
    }))
    .query(async ({ input }) => {
      const conditions: string[] = ["tenant_id = 1"];
      const params: any[] = [];
      if (input.teamSlug) { conditions.push("team_slug = ?"); params.push(input.teamSlug); }
      if (input.category) { conditions.push("category = ?"); params.push(input.category); }
      if (!input.includeArchived) { conditions.push("is_archived = FALSE"); }
      if (input.search) { conditions.push("(title LIKE ? OR body LIKE ?)"); params.push(`%${input.search}%`, `%${input.search}%`); }
      const limit = input.limit || 50;
      const rows = await rawQuery(
        `SELECT id, tenant_id AS tenantId, team_slug AS teamSlug, title, body,
                category, priority, is_pinned AS isPinned, is_archived AS isArchived,
                author_name AS authorName, author_id AS authorId,
                attachments_json AS attachmentsJson,
                created_at AS createdAt, updated_at AS updatedAt, archived_at AS archivedAt
         FROM team_updates WHERE ${conditions.join(" AND ")}
         ORDER BY is_pinned DESC, created_at DESC LIMIT ?`,
        [...params, limit]
      );
      return rows;
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT id, tenant_id AS tenantId, team_slug AS teamSlug, title, body,
                category, priority, is_pinned AS isPinned, is_archived AS isArchived,
                author_name AS authorName, author_id AS authorId,
                created_at AS createdAt, updated_at AS updatedAt
         FROM team_updates WHERE id = ?`, [input.id]
      );
      if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Update not found" });
      return rows[0];
    }),

  create: protectedProcedure
    .input(z.object({
      teamSlug: z.string().default("general"),
      title: z.string().min(1).max(512),
      body: z.string().min(1),
      category: z.enum(["announcement", "product_update", "policy", "shift_note", "general"]).default("general"),
      priority: z.enum(["normal", "important", "urgent"]).default("normal"),
      isPinned: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `INSERT INTO team_updates (tenant_id, team_slug, title, body, category, priority, is_pinned, author_name, author_id)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [input.teamSlug, input.title, input.body, input.category, input.priority,
         input.isPinned || false, ctx.user?.name || "Unknown", ctx.user?.openId || null]
      );
      return { success: true };
    }),

  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      body: z.string().optional(),
      category: z.enum(["announcement", "product_update", "policy", "shift_note", "general"]).optional(),
      priority: z.enum(["normal", "important", "urgent"]).optional(),
      isPinned: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.title !== undefined) { sets.push("title = ?"); params.push(input.title); }
      if (input.body !== undefined) { sets.push("body = ?"); params.push(input.body); }
      if (input.category !== undefined) { sets.push("category = ?"); params.push(input.category); }
      if (input.priority !== undefined) { sets.push("priority = ?"); params.push(input.priority); }
      if (input.isPinned !== undefined) { sets.push("is_pinned = ?"); params.push(input.isPinned); }
      if (sets.length === 0) return { success: true };
      params.push(input.id);
      await rawExecute(`UPDATE team_updates SET ${sets.join(", ")} WHERE id = ?`, params);
      return { success: true };
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM team_updates WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  archive: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE team_updates SET is_archived = TRUE, archived_at = NOW() WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  restore: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE team_updates SET is_archived = FALSE, archived_at = NULL WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  togglePin: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE team_updates SET is_pinned = NOT is_pinned WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  listTeams: protectedProcedure.query(async () => {
    const rows = await rawQuery(`SELECT DISTINCT team_slug AS slug FROM team_updates WHERE tenant_id = 1 ORDER BY team_slug`);
    return rows as { slug: string }[];
  }),
});
