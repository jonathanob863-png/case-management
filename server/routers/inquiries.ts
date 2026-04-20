/**
 * inquiries.ts — Contact form submissions from the landing page
 *
 * Public endpoint for submitting inquiries (no auth required).
 * Protected endpoints for viewing/managing inquiries (admin/manager only).
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { notifyOwner } from "../_core/notification";
import { logger } from "../logger";

/** Generate a unique reference number like INQ-20260405-A3X7 */
function generateRefNumber(): string {
  const date = new Date();
  const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  return `INQ-${dateStr}-${suffix}`;
}

export const inquiriesRouter = router({
  // Public: submit a contact form inquiry (no auth required)
  submit: publicProcedure
    .input(z.object({
      name: z.string().min(1, "Name is required").max(256),
      email: z.string().email("Valid email required").max(320),
      company: z.string().max(256).optional(),
      phone: z.string().max(64).optional(),
      message: z.string().min(10, "Message must be at least 10 characters").max(5000),
      source: z.string().max(64).optional(),
    }))
    .mutation(async ({ input }) => {
      const refNumber = generateRefNumber();

      await rawExecute(
        `INSERT INTO inquiries (refNumber, name, email, company, phone, message, source, status) VALUES (?,?,?,?,?,?,?,?)`,
        [refNumber, input.name, input.email, input.company || null, input.phone || null, input.message, input.source || "landing_page", "new"]
      );

      // Notify the owner about the new inquiry
      try {
        await notifyOwner({
          title: `New Contact Inquiry from ${input.name}`,
          content: `**Reference:** ${refNumber}\n**Name:** ${input.name}\n**Email:** ${input.email}\n**Company:** ${input.company || "N/A"}\n**Phone:** ${input.phone || "N/A"}\n\n**Message:**\n${input.message}`,
        });
      } catch (e) {
        logger.error({ err: e }, "[Inquiries] Failed to notify owner:");
      }

      return {
        success: true,
        refNumber,
        message: `Thank you for your inquiry. Your reference number is ${refNumber}. We'll be in touch shortly.`,
      };
    }),

  // Public: check inquiry status by reference number (no auth required)
  checkStatus: publicProcedure
    .input(z.object({
      refNumber: z.string().min(1),
    }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT refNumber, status, createdAt, updatedAt FROM inquiries WHERE refNumber = ? LIMIT 1`,
        [input.refNumber]
      ) as any[];
      if (!rows.length) return null;
      return rows[0];
    }),

  // Protected: list all inquiries (admin/manager)
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["new", "contacted", "closed", "all"]).default("all"),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const statusFilter = input.status !== "all" ? `WHERE status = ?` : "";
      const params = input.status !== "all" ? [input.status, input.limit] : [input.limit];
      return rawQuery(
        `SELECT * FROM inquiries ${statusFilter} ORDER BY createdAt DESC LIMIT ?`,
        params
      );
    }),

  // Protected: get inquiry stats (admin/manager)
  stats: protectedProcedure
    .query(async ({ ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const rows = await rawQuery(
        `SELECT status, COUNT(*) as count FROM inquiries GROUP BY status`,
        []
      ) as any[];
      const stats: Record<string, number> = { new: 0, contacted: 0, closed: 0, total: 0 };
      rows.forEach((r: any) => {
        stats[r.status] = Number(r.count);
        stats.total += Number(r.count);
      });
      return stats;
    }),

  // Protected: update inquiry status
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["new", "contacted", "closed"]),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await rawExecute(
        `UPDATE inquiries SET status=?, notes=COALESCE(?, notes) WHERE id=?`,
        [input.status, input.notes || null, input.id]
      );
      return { success: true };
    }),

  // Protected: delete inquiry
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await rawExecute(`DELETE FROM inquiries WHERE id=?`, [input.id]);
      return { success: true };
    }),
});
