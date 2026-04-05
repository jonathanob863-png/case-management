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
      const result = await rawExecute(
        `INSERT INTO inquiries (name, email, company, phone, message, source, status) VALUES (?,?,?,?,?,?,?)`,
        [input.name, input.email, input.company || null, input.phone || null, input.message, input.source || "landing_page", "new"]
      );

      // Notify the owner about the new inquiry
      try {
        await notifyOwner({
          title: `New Contact Inquiry from ${input.name}`,
          content: `**Name:** ${input.name}\n**Email:** ${input.email}\n**Company:** ${input.company || "N/A"}\n**Phone:** ${input.phone || "N/A"}\n\n**Message:**\n${input.message}`,
        });
      } catch (e) {
        console.error("[Inquiries] Failed to notify owner:", e);
      }

      return { success: true, message: "Thank you for your inquiry. We'll be in touch shortly." };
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
});
