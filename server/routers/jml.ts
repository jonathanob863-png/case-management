import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { getRawDb } from "../rawDb";
import { logSecurityEvent } from "../siemLogger";

// ─── Default checklist templates ─────────────────────────────────────────────

const JOINER_CHECKLIST = [
  { task_name: "Create user account in system", task_category: "access" },
  { task_name: "Assign initial IAM role (Onboarding User)", task_category: "access" },
  { task_name: "Send welcome email with login instructions", task_category: "communication" },
  { task_name: "Provision laptop / workstation", task_category: "equipment" },
  { task_name: "Grant access to required systems (CMS, RAZOR, etc.)", task_category: "systems" },
  { task_name: "Enrol in mandatory compliance training", task_category: "training" },
  { task_name: "Complete AML/KYC awareness module", task_category: "compliance" },
  { task_name: "Schedule 1:1 with line manager", task_category: "communication" },
  { task_name: "Add to team distribution lists", task_category: "communication" },
  { task_name: "Review and sign data handling policy", task_category: "compliance" },
  { task_name: "Complete onboarding portal checklist", task_category: "training" },
  { task_name: "Verify identity documents (Right to Work)", task_category: "compliance" },
];

const MOVER_CHECKLIST = [
  { task_name: "Review and update IAM role assignment", task_category: "access" },
  { task_name: "Revoke access to previous department systems", task_category: "access" },
  { task_name: "Grant access to new department systems", task_category: "access" },
  { task_name: "Update org chart and directory listing", task_category: "communication" },
  { task_name: "Notify previous team of departure date", task_category: "communication" },
  { task_name: "Notify new team of start date", task_category: "communication" },
  { task_name: "Transfer open cases/tasks to new owner", task_category: "systems" },
  { task_name: "Complete role-specific compliance training for new position", task_category: "training" },
  { task_name: "Update email signatures and distribution lists", task_category: "communication" },
  { task_name: "Brief new manager on outstanding work", task_category: "communication" },
];

const LEAVER_CHECKLIST = [
  { task_name: "Revoke all system access immediately", task_category: "offboarding" },
  { task_name: "Disable user account", task_category: "access" },
  { task_name: "Revoke all IAM role assignments", task_category: "access" },
  { task_name: "Collect company equipment (laptop, badge, etc.)", task_category: "equipment" },
  { task_name: "Transfer all open cases to another analyst", task_category: "systems" },
  { task_name: "Archive user data per retention policy", task_category: "offboarding" },
  { task_name: "Remove from all distribution lists", task_category: "communication" },
  { task_name: "Conduct exit interview", task_category: "communication" },
  { task_name: "Process final payroll and expenses", task_category: "offboarding" },
  { task_name: "Notify IT to wipe/reclaim devices", task_category: "equipment" },
  { task_name: "Remove from external system accounts (Slack, email, etc.)", task_category: "systems" },
  { task_name: "Confirm NDA and confidentiality obligations acknowledged", task_category: "compliance" },
  { task_name: "Update SIEM security log with offboarding event", task_category: "compliance" },
];

// ─── JML Router ──────────────────────────────────────────────────────────────

export const jmlRouter = router({

  // ── List / Stats ───────────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      type: z.enum(["joiner", "mover", "leaver", "all"]).optional(),
      status: z.string().max(1024).optional(),
      limit: z.number().optional(),
    }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      let sql = `SELECT j.*, u.name as creator_name
                 FROM jml_events j
                 LEFT JOIN users u ON u.id = j.created_by
                 WHERE 1=1`;
      const params: any[] = [];
      if (input.type && input.type !== "all") {
        sql += " AND j.event_type = ?";
        params.push(input.type);
      }
      if (input.status) {
        sql += " AND j.status = ?";
        params.push(input.status);
      }
      sql += " ORDER BY j.created_at DESC";
      if (input.limit) {
        sql += " LIMIT ?";
        params.push(input.limit);
      }
      const [rows] = await (db as any).execute(sql, params) as any;
      return rows as any[];
    }),

  getStats: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { joiners: 0, movers: 0, leavers: 0, pending: 0, inProgress: 0, overdue: 0 };
    const [[joiners]] = await (db as any).execute("SELECT COUNT(*) as c FROM jml_events WHERE event_type = 'joiner'") as any;
    const [[movers]] = await (db as any).execute("SELECT COUNT(*) as c FROM jml_events WHERE event_type = 'mover'") as any;
    const [[leavers]] = await (db as any).execute("SELECT COUNT(*) as c FROM jml_events WHERE event_type = 'leaver'") as any;
    const [[pending]] = await (db as any).execute("SELECT COUNT(*) as c FROM jml_events WHERE status = 'pending'") as any;
    const [[inProgress]] = await (db as any).execute("SELECT COUNT(*) as c FROM jml_events WHERE status = 'in_progress'") as any;
    const now = Date.now();
    const [[overdue]] = await (db as any).execute(
      "SELECT COUNT(*) as c FROM jml_events WHERE status IN ('pending','in_progress') AND effective_date < ?",
      [now]
    ) as any;
    return {
      joiners: joiners.c, movers: movers.c, leavers: leavers.c,
      pending: pending.c, inProgress: inProgress.c, overdue: overdue.c,
    };
  }),

  // ── Get single event with checklist ───────────────────────────────────────
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return null;
      const [events] = await (db as any).execute(
        "SELECT * FROM jml_events WHERE id = ?",
        [input.id]
      ) as any;
      const event = (events as any[])[0];
      if (!event) return null;
      const [items] = await (db as any).execute(
        "SELECT * FROM jml_checklist_items WHERE jml_event_id = ? ORDER BY id",
        [input.id]
      ) as any;
      return { ...event, checklist: items as any[] };
    }),

  // ── Create JML event ──────────────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      event_type: z.enum(["joiner", "mover", "leaver"]),
      user_name: z.string().min(1),
      user_email: z.string().email().optional(),
      department: z.string().max(1024).optional(),
      job_title: z.string().max(1024).optional(),
      effective_date: z.number(),
      new_role_id: z.number().optional(),
      previous_role_id: z.number().optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const now = Date.now();
      const [result] = await (db as any).execute(
        `INSERT INTO jml_events (event_type, user_name, user_email, department, job_title,
          effective_date, new_role_id, previous_role_id, status, notes, created_by, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [input.event_type, input.user_name, input.user_email ?? null, input.department ?? null,
         input.job_title ?? null, input.effective_date, input.new_role_id ?? null,
         input.previous_role_id ?? null, "pending", input.notes ?? null, ctx.user.id, now, now]
      ) as any;
      const eventId = result.insertId;

      // Auto-generate checklist based on event type
      const template = input.event_type === "joiner" ? JOINER_CHECKLIST
        : input.event_type === "mover" ? MOVER_CHECKLIST
        : LEAVER_CHECKLIST;

      for (const item of template) {
        await (db as any).execute(
          `INSERT INTO jml_checklist_items (jml_event_id, task_name, task_category, status, created_at)
           VALUES (?,?,?,?,?)`,
          [eventId, item.task_name, item.task_category, "pending", now]
        );
      }

      // SIEM log
      await logSecurityEvent({
        event_type: `jml.${input.event_type}_created`,
        severity: input.event_type === "leaver" ? "high" : "medium",
        actor_id: String(ctx.user.id),
        actor_name: ctx.user.name,
        outcome: "success",
        details: { userName: input.user_name, eventType: input.event_type, effectiveDate: input.effective_date },
      });

      return { success: true, eventId };
    }),

  // ── Update event status ────────────────────────────────────────────────────
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["pending", "in_progress", "completed", "cancelled"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await (db as any).execute(
        "UPDATE jml_events SET status = ?, updated_at = ? WHERE id = ?",
        [input.status, Date.now(), input.id]
      );
      return { success: true };
    }),

  // ── Update checklist item ──────────────────────────────────────────────────
  updateChecklistItem: protectedProcedure
    .input(z.object({
      itemId: z.number(),
      status: z.enum(["pending", "in_progress", "completed", "skipped", "blocked"]),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const completedAt = input.status === "completed" ? Date.now() : null;
      await (db as any).execute(
        `UPDATE jml_checklist_items SET status = ?, notes = ?, completed_at = ?, completed_by = ? WHERE id = ?`,
        [input.status, input.notes ?? null, completedAt, completedAt ? ctx.user.id : null, input.itemId]
      );

      // Auto-complete the JML event if all items are done
      const [item] = await (db as any).execute("SELECT jml_event_id FROM jml_checklist_items WHERE id = ?", [input.itemId]) as any;
      const eventId = (item as any[])[0]?.jml_event_id;
      if (eventId) {
        const [remaining] = await (db as any).execute(
          "SELECT COUNT(*) as c FROM jml_checklist_items WHERE jml_event_id = ? AND status NOT IN ('completed','skipped')",
          [eventId]
        ) as any;
        if ((remaining as any[])[0]?.c === 0) {
          await (db as any).execute(
            "UPDATE jml_events SET status = 'completed', updated_at = ? WHERE id = ?",
            [Date.now(), eventId]
          );
        } else {
          // Move to in_progress if not already
          await (db as any).execute(
            "UPDATE jml_events SET status = 'in_progress', updated_at = ? WHERE id = ? AND status = 'pending'",
            [Date.now(), eventId]
          );
        }
      }
      return { success: true };
    }),

  // ── Add custom checklist item ──────────────────────────────────────────────
  addChecklistItem: protectedProcedure
    .input(z.object({
      eventId: z.number(),
      task_name: z.string().min(1),
      task_category: z.enum(["access", "systems", "equipment", "training", "compliance", "communication", "offboarding"]),
      assigned_to: z.string().max(1024).optional(),
      due_date: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      await (db as any).execute(
        `INSERT INTO jml_checklist_items (jml_event_id, task_name, task_category, assigned_to, due_date, status, created_at)
         VALUES (?,?,?,?,?,?,?)`,
        [input.eventId, input.task_name, input.task_category, input.assigned_to ?? null, input.due_date ?? null, "pending", Date.now()]
      );
      return { success: true };
    }),

  // ── Delete event ───────────────────────────────────────────────────────────
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const pool = await getRawDb();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute("DELETE FROM jml_checklist_items WHERE jml_event_id = ?", [input.id]);
        await conn.execute("DELETE FROM jml_events WHERE id = ?", [input.id]);
        await conn.commit();
      } catch (txErr) {
        await conn.rollback();
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Failed to delete JML event' });
      } finally {
        conn.release();
      }
      return { success: true };
    }),
});
