/**
 * whitepaper.ts — White paper download request lead capture
 *
 * Public endpoint for submitting white paper requests (no auth required).
 * Protected endpoints for viewing/managing leads (admin/manager only).
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { notifyOwner } from "../_core/notification";
import { enqueueDripEmails } from "../emailDrip";
import { logger } from "../logger";

/** Generate a unique reference number like WP-20260406-B4K9 */
function generateRefNumber(): string {
  const date = new Date();
  const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  return `WP-${dateStr}-${suffix}`;
}

export const whitepaperRouter = router({
  // Public: submit a white paper request (no auth required)
  requestDownload: publicProcedure
    .input(z.object({
      name: z.string().min(1, "Name is required").max(256),
      email: z.string().email("Valid email required").max(320),
      company: z.string().min(1, "Company is required").max(256),
      role: z.string().max(128).optional(),
      teamSize: z.string().max(64).optional(),
      gdprConsent: z.boolean().refine(val => val === true, "GDPR consent is required"),
    }))
    .mutation(async ({ input }) => {
      const refNumber = generateRefNumber();

      await rawExecute(
        `INSERT INTO whitepaper_leads (refNumber, name, email, company, role, teamSize, gdprConsent, status, createdAt)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [
          refNumber,
          input.name,
          input.email,
          input.company,
          input.role || null,
          input.teamSize || null,
          input.gdprConsent ? 1 : 0,
          "new",
          Date.now(),
        ]
      );

      // Notify the owner about the new white paper request
      try {
        await notifyOwner({
          title: `White Paper Request from ${input.name}`,
          content: `**Reference:** ${refNumber}\n**Name:** ${input.name}\n**Email:** ${input.email}\n**Company:** ${input.company}\n**Role:** ${input.role || "N/A"}\n**Team Size:** ${input.teamSize || "N/A"}\n\nThis prospect has requested the TriveraCore white paper. Follow up within 24 hours.`,
        });
      } catch (e) {
        logger.error({ err: e }, "[Whitepaper] Failed to notify owner:");
      }

      // Enqueue drip email sequence
      try {
        await enqueueDripEmails({
          triggerEvent: "whitepaper_download",
          recipientEmail: input.email,
          recipientName: input.name,
          company: input.company,
          metadata: { refNumber, role: input.role, teamSize: input.teamSize },
        });
      } catch (e) {
        logger.error({ err: e }, "[Whitepaper] Failed to enqueue drip emails:");
      }

      return {
        success: true,
        refNumber,
        message: "Thank you for your interest. The white paper has been sent to your email address.",
      };
    }),

  // Protected: list all white paper leads (admin/manager)
  listLeads: protectedProcedure
    .input(z.object({
      status: z.enum(["new", "contacted", "converted", "all"]).default("all"),
      limit: z.number().default(100),
    }))
    .query(async ({ input, ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const statusFilter = input.status !== "all" ? `WHERE status = ?` : "";
      const params = input.status !== "all" ? [input.status, input.limit] : [input.limit];
      return rawQuery(
        `SELECT * FROM whitepaper_leads ${statusFilter} ORDER BY createdAt DESC LIMIT ?`,
        params
      );
    }),

  // Protected: update lead status
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["new", "contacted", "converted"]),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await rawExecute(
        `UPDATE whitepaper_leads SET status=?, notes=COALESCE(?, notes), updatedAt=? WHERE id=?`,
        [input.status, input.notes || null, Date.now(), input.id]
      );
      return { success: true };
    }),
});
