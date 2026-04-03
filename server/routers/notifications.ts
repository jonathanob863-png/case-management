import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { inAppNotifications } from "../../drizzle/schema";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";

export const notificationsRouter = router({
  // List recent notifications (last 50)
  list: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];
    return db
      .select()
      .from(inAppNotifications)
      .orderBy(desc(inAppNotifications.createdAt))
      .limit(50);
  }),

  // Count unread notifications
  unreadCount: protectedProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { count: 0 };
    const rows = await db
      .select()
      .from(inAppNotifications)
      .where(eq(inAppNotifications.read, false))
      .limit(100);
    return { count: rows.length };
  }),

  // Mark a single notification as read
  markRead: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return { ok: false };
      await db
        .update(inAppNotifications)
        .set({ read: true })
        .where(eq(inAppNotifications.id, input.id));
      return { ok: true };
    }),

  // Mark all notifications as read
  markAllRead: protectedProcedure.mutation(async () => {
    const db = await getDb();
    if (!db) return { ok: false };
    await db
      .update(inAppNotifications)
      .set({ read: true })
      .where(eq(inAppNotifications.read, false));
    return { ok: true };
  }),

  // Delete a notification
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return { ok: false };
      await db
        .delete(inAppNotifications)
        .where(eq(inAppNotifications.id, input.id));
      return { ok: true };
    }),
});
