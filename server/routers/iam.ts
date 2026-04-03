import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { logSecurityEvent } from "../siemLogger";

// ─── IAM / IGA Router ────────────────────────────────────────────────────────

export const iamRouter = router({

  // ── Roles ──────────────────────────────────────────────────────────────────
  listRoles: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const [rows] = await (db as any).execute(
      "SELECT * FROM iam_roles ORDER BY category, name"
    ) as any;
    return (rows as any[]).map((r: any) => ({
      ...r,
      permissions: (() => { try { return JSON.parse(r.permissions); } catch { return []; } })(),
    }));
  }),

  createRole: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      description: z.string().max(100000).optional(),
      category: z.enum(["core", "intelligence", "compliance", "admin", "operations", "financial"]),
      permissions: z.array(z.string().max(512)),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const now = Date.now();
      await (db as any).execute(
        "INSERT INTO iam_roles (name, description, category, permissions, is_system, created_at, updated_at) VALUES (?,?,?,?,0,?,?)",
        [input.name, input.description ?? "", input.category, JSON.stringify(input.permissions), now, now]
      );
      await logSecurityEvent({
        event_type: "admin.role_created",
        severity: "medium",
        actor_id: String(ctx.user.id),
        actor_name: ctx.user.name,
        outcome: "success",
        details: { roleName: input.name, category: input.category },
      });
      return { success: true };
    }),

  updateRole: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).optional(),
      description: z.string().max(100000).optional(),
      category: z.enum(["core", "intelligence", "compliance", "admin", "operations", "financial"]).optional(),
      permissions: z.array(z.string().max(512)).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...rest } = input;
      const updates: string[] = [];
      const values: any[] = [];
      if (rest.name) { updates.push("name = ?"); values.push(rest.name); }
      if (rest.description !== undefined) { updates.push("description = ?"); values.push(rest.description); }
      if (rest.category) { updates.push("category = ?"); values.push(rest.category); }
      if (rest.permissions) { updates.push("permissions = ?"); values.push(JSON.stringify(rest.permissions)); }
      updates.push("updated_at = ?");
      values.push(Date.now());
      values.push(id);
      await (db as any).execute(`UPDATE iam_roles SET ${updates.join(", ")} WHERE id = ?`, values);
      return { success: true };
    }),

  deleteRole: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      // Don't delete system roles
      const [rows] = await (db as any).execute("SELECT is_system FROM iam_roles WHERE id = ?", [input.id]) as any;
      if ((rows as any[])[0]?.is_system) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Cannot delete system roles" });
      await (db as any).execute("DELETE FROM iam_roles WHERE id = ?", [input.id]);
      await logSecurityEvent({
        event_type: "admin.role_deleted",
        severity: "high",
        actor_id: String(ctx.user.id),
        actor_name: ctx.user.name,
        outcome: "success",
        details: { roleId: input.id },
      });
      return { success: true };
    }),

  // ── User Role Assignments ──────────────────────────────────────────────────
  getUserRoles: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const [rows] = await (db as any).execute(
        `SELECT ur.*, r.name as role_name, r.category, r.permissions, r.description as role_description
         FROM iam_user_roles ur
         JOIN iam_roles r ON r.id = ur.role_id
         WHERE ur.user_id = ? AND ur.status = 'active'
         ORDER BY r.category, r.name`,
        [input.userId]
      ) as any;
      return (rows as any[]).map((r: any) => ({
        ...r,
        permissions: (() => { try { return JSON.parse(r.permissions); } catch { return []; } })(),
      }));
    }),

  getAllUserRoles: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const [rows] = await (db as any).execute(
      `SELECT ur.*, r.name as role_name, r.category, u.name as user_name, u.email as user_email
       FROM iam_user_roles ur
       JOIN iam_roles r ON r.id = ur.role_id
       LEFT JOIN users u ON u.id = ur.user_id
       WHERE ur.status = 'active'
       ORDER BY u.name, r.name`
    ) as any;
    return rows as any[];
  }),

  assignRole: protectedProcedure
    .input(z.object({
      userId: z.number(),
      roleId: z.number(),
      expiresAt: z.number().optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const now = Date.now();
      await (db as any).execute(
        `INSERT INTO iam_user_roles (user_id, role_id, assigned_by, assigned_at, expires_at, status, notes)
         VALUES (?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE status = 'active', assigned_by = ?, assigned_at = ?, expires_at = ?, notes = ?`,
        [input.userId, input.roleId, ctx.user.id, now, input.expiresAt ?? null, "active", input.notes ?? null,
         ctx.user.id, now, input.expiresAt ?? null, input.notes ?? null]
      );
      await logSecurityEvent({
        event_type: "admin.role_assigned",
        severity: "medium",
        actor_id: String(ctx.user.id),
        actor_name: ctx.user.name,
        outcome: "success",
        details: { targetUserId: input.userId, roleId: input.roleId },
      });
      return { success: true };
    }),

  revokeRole: protectedProcedure
    .input(z.object({ userId: z.number(), roleId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await (db as any).execute(
        "UPDATE iam_user_roles SET status = 'revoked' WHERE user_id = ? AND role_id = ?",
        [input.userId, input.roleId]
      );
      await logSecurityEvent({
        event_type: "admin.role_revoked",
        severity: "high",
        actor_id: String(ctx.user.id),
        actor_name: ctx.user.name,
        outcome: "success",
        details: { targetUserId: input.userId, roleId: input.roleId },
      });
      return { success: true };
    }),

  // ── Access Reviews ─────────────────────────────────────────────────────────
  listAccessReviews: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    const [rows] = await (db as any).execute(
      `SELECT ar.*, u.name as reviewer_name,
        (SELECT COUNT(*) FROM iam_review_decisions rd WHERE rd.review_id = ar.id) as total_decisions,
        (SELECT COUNT(*) FROM iam_review_decisions rd WHERE rd.review_id = ar.id AND rd.decision = 'pending') as pending_decisions
       FROM iam_access_reviews ar
       LEFT JOIN users u ON u.id = ar.reviewer_id
       ORDER BY ar.created_at DESC`
    ) as any;
    return rows as any[];
  }),

  createAccessReview: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      description: z.string().max(100000).optional(),
      reviewerId: z.number().optional(),
      dueDate: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const now = Date.now();
      const [result] = await (db as any).execute(
        "INSERT INTO iam_access_reviews (name, description, reviewer_id, status, due_date, created_at) VALUES (?,?,?,?,?,?)",
        [input.name, input.description ?? "", input.reviewerId ?? ctx.user.id, "draft", input.dueDate ?? null, now]
      ) as any;
      const reviewId = result.insertId;

      // Auto-populate with all active user-role assignments
      const [assignments] = await (db as any).execute(
        "SELECT user_id, role_id FROM iam_user_roles WHERE status = 'active'"
      ) as any;
      for (const a of assignments as any[]) {
        await (db as any).execute(
          "INSERT IGNORE INTO iam_review_decisions (review_id, user_id, role_id, decision, created_at) VALUES (?,?,?,?,?)",
          [reviewId, a.user_id, a.role_id, "pending", now]
        );
      }
      return { success: true, reviewId };
    }),

  startAccessReview: protectedProcedure
    .input(z.object({ reviewId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await (db as any).execute(
        "UPDATE iam_access_reviews SET status = 'active', started_at = ? WHERE id = ?",
        [Date.now(), input.reviewId]
      );
      return { success: true };
    }),

  getReviewDecisions: protectedProcedure
    .input(z.object({ reviewId: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const [rows] = await (db as any).execute(
        `SELECT rd.*, r.name as role_name, r.category, u.name as user_name, u.email as user_email
         FROM iam_review_decisions rd
         JOIN iam_roles r ON r.id = rd.role_id
         LEFT JOIN users u ON u.id = rd.user_id
         WHERE rd.review_id = ?
         ORDER BY u.name, r.name`,
        [input.reviewId]
      ) as any;
      return rows as any[];
    }),

  submitDecision: protectedProcedure
    .input(z.object({
      reviewId: z.number(),
      userId: z.number(),
      roleId: z.number(),
      decision: z.enum(["approve", "revoke"]),
      justification: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const now = Date.now();
      await (db as any).execute(
        `UPDATE iam_review_decisions SET decision = ?, decided_by = ?, decided_at = ?, justification = ?
         WHERE review_id = ? AND user_id = ? AND role_id = ?`,
        [input.decision, ctx.user.id, now, input.justification ?? null, input.reviewId, input.userId, input.roleId]
      );
      // If revoke, immediately revoke the role
      if (input.decision === "revoke") {
        await (db as any).execute(
          "UPDATE iam_user_roles SET status = 'revoked' WHERE user_id = ? AND role_id = ?",
          [input.userId, input.roleId]
        );
        await logSecurityEvent({
          event_type: "admin.role_revoked",
          severity: "high",
          actor_id: String(ctx.user.id),
          actor_name: ctx.user.name,
          outcome: "success",
          details: { targetUserId: input.userId, roleId: input.roleId, source: "access_review", reviewId: input.reviewId },
        });
      }
      return { success: true };
    }),

  completeAccessReview: protectedProcedure
    .input(z.object({ reviewId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await (db as any).execute(
        "UPDATE iam_access_reviews SET status = 'completed', completed_at = ? WHERE id = ?",
        [Date.now(), input.reviewId]
      );
      await logSecurityEvent({
        event_type: "admin.access_review_completed",
        severity: "medium",
        actor_id: String(ctx.user.id),
        actor_name: ctx.user.name,
        outcome: "success",
        details: { reviewId: input.reviewId },
      });
      return { success: true };
    }),

  // ── Stats ──────────────────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { totalRoles: 0, totalAssignments: 0, activeReviews: 0, pendingDecisions: 0, expiringSoon: 0 };
    const [[roles]] = await (db as any).execute("SELECT COUNT(*) as c FROM iam_roles") as any;
    const [[assignments]] = await (db as any).execute("SELECT COUNT(*) as c FROM iam_user_roles WHERE status = 'active'") as any;
    const [[reviews]] = await (db as any).execute("SELECT COUNT(*) as c FROM iam_access_reviews WHERE status = 'active'") as any;
    const [[pending]] = await (db as any).execute("SELECT COUNT(*) as c FROM iam_review_decisions WHERE decision = 'pending'") as any;
    const soon = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const [[expiring]] = await (db as any).execute(
      "SELECT COUNT(*) as c FROM iam_user_roles WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < ?",
      [soon]
    ) as any;
    return {
      totalRoles: roles.c,
      totalAssignments: assignments.c,
      activeReviews: reviews.c,
      pendingDecisions: pending.c,
      expiringSoon: expiring.c,
    };
  }),
});
