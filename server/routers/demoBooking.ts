/**
 * demoBooking.ts — Demo booking form submissions
 *
 * Public endpoint for booking a demo (no auth required).
 * Protected endpoints for viewing/managing bookings (admin/manager only).
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { notifyOwner } from "../_core/notification";
import { enqueueDripEmails } from "../emailDrip";
import { logger } from "../logger";

/** Generate a unique reference number like DEMO-20260407-B4K9 */
function generateRefNumber(): string {
  const date = new Date();
  const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  return `DEMO-${dateStr}-${suffix}`;
}

export const demoBookingRouter = router({
  // Public: submit a demo booking request
  book: publicProcedure
    .input(z.object({
      name: z.string().min(1, "Name is required").max(256),
      email: z.string().email("Valid email required").max(320),
      company: z.string().min(1, "Company is required").max(256),
      role: z.string().max(256).optional(),
      teamSize: z.string().max(64).optional(),
      phone: z.string().max(64).optional(),
      preferredDate: z.string().max(64).optional(),
      preferredTime: z.string().max(64).optional(),
      timezone: z.string().max(128).optional(),
      interests: z.array(z.string()).optional(),
      message: z.string().max(2000).optional(),
    }))
    .mutation(async ({ input }) => {
      const refNumber = generateRefNumber();

      await rawExecute(
        `INSERT INTO demo_bookings (refNumber, name, email, company, role, teamSize, phone, preferredDate, preferredTime, timezone, interests, message, status)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          refNumber, input.name, input.email, input.company,
          input.role || null, input.teamSize || null, input.phone || null,
          input.preferredDate || null, input.preferredTime || null,
          input.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
          input.interests ? JSON.stringify(input.interests) : null,
          input.message || null, "pending",
        ]
      );

      // Notify the owner
      try {
        const interestsList = input.interests?.length ? input.interests.join(", ") : "Not specified";
        await notifyOwner({
          title: `New Demo Booking from ${input.name} (${input.company})`,
          content: `**Reference:** ${refNumber}\n**Name:** ${input.name}\n**Email:** ${input.email}\n**Company:** ${input.company}\n**Role:** ${input.role || "N/A"}\n**Team Size:** ${input.teamSize || "N/A"}\n**Phone:** ${input.phone || "N/A"}\n**Preferred Date:** ${input.preferredDate || "Flexible"}\n**Preferred Time:** ${input.preferredTime || "Flexible"}\n**Timezone:** ${input.timezone || "N/A"}\n**Interests:** ${interestsList}\n\n**Notes:**\n${input.message || "None"}`,
        });
      } catch (e) {
        logger.error({ err: e }, "[DemoBooking] Failed to notify owner:");
      }

      // Enqueue drip email sequence
      try {
        await enqueueDripEmails({
          triggerEvent: "demo_booking",
          recipientEmail: input.email,
          recipientName: input.name,
          company: input.company,
          metadata: { refNumber, preferredDate: input.preferredDate, preferredTime: input.preferredTime, interests: input.interests },
        });
      } catch (e) {
        logger.error({ err: e }, "[DemoBooking] Failed to enqueue drip emails:");
      }

      return {
        success: true,
        refNumber,
        message: `Your demo has been requested. Reference: ${refNumber}. We'll confirm your slot within 24 hours.`,
      };
    }),

  // Protected: list all demo bookings (admin/manager)
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["pending", "confirmed", "completed", "cancelled", "all"]).default("all"),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const statusFilter = input.status !== "all" ? `WHERE status = ?` : "";
      const params = input.status !== "all" ? [input.status, input.limit] : [input.limit];
      return rawQuery(
        `SELECT * FROM demo_bookings ${statusFilter} ORDER BY createdAt DESC LIMIT ?`,
        params
      );
    }),

  // Protected: update booking status
  updateStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["pending", "confirmed", "completed", "cancelled"]),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      if (!["admin", "manager"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await rawExecute(
        `UPDATE demo_bookings SET status=?, notes=COALESCE(?, notes) WHERE id=?`,
        [input.status, input.notes || null, input.id]
      );
      return { success: true };
    }),
});
