/**
 * Notification Center Router
 * In-app notification system with unread badges, mark-as-read, and auto-generation from compliance events.
 */
import { z } from "zod";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

// ── Ensure table exists ─────────────────────────────────────────────────────
async function ensureNotificationsTable() {
  await rawExecute(`CREATE TABLE IF NOT EXISTS app_notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    userId INT NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'info',
    title VARCHAR(500) NOT NULL,
    message TEXT DEFAULT NULL,
    link VARCHAR(1000) DEFAULT NULL,
    icon VARCHAR(50) DEFAULT NULL,
    isRead BOOLEAN DEFAULT FALSE,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_read (userId, isRead),
    INDEX idx_user_created (userId, createdAt)
  )`).catch(() => {});
}

let tableReady = false;
async function init() {
  if (!tableReady) { await ensureNotificationsTable(); tableReady = true; }
}

// ── Helper: create notification (used by other modules) ─────────────────────
export async function createNotification(opts: {
  userId: number;
  type: string;
  title: string;
  message?: string;
  link?: string;
  icon?: string;
}) {
  await init();
  await rawExecute(
    "INSERT INTO app_notifications (userId, type, title, message, link, icon) VALUES (?, ?, ?, ?, ?, ?)",
    [opts.userId, opts.type, opts.title, opts.message || null, opts.link || null, opts.icon || null]
  );
  // Broadcast SSE event so the Notification Centre updates in real-time
  try {
    const { sseBroadcast } = await import("../sseEventBus.js");
    sseBroadcast("notification:created", { userId: opts.userId, type: opts.type, title: opts.title }, opts.userId);
  } catch { /* SSE not available */ }
}

// ── Helper: create notification for all admins ──────────────────────────────
export async function notifyAllAdmins(opts: {
  type: string;
  title: string;
  message?: string;
  link?: string;
  icon?: string;
}) {
  await init();
  const admins = await rawQuery("SELECT id FROM user WHERE role = 'admin'", []);
  for (const admin of admins as any[]) {
    await createNotification({ ...opts, userId: admin.id });
  }
}

export const notificationCenterRouter = router({
  // ── Get notifications (paginated) ─────────────────────────────────────────
  getNotifications: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(30),
      offset: z.number().min(0).default(0),
      unreadOnly: z.boolean().default(false),
    }))
    .query(async ({ ctx, input }) => {
      await init();
      const userId = ctx.user.id;
      const whereClause = input.unreadOnly
        ? "WHERE userId = ? AND isRead = FALSE"
        : "WHERE userId = ?";
      
      const rows = await rawQuery(
        `SELECT * FROM app_notifications ${whereClause} ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
        input.unreadOnly
          ? [userId, input.limit, input.offset]
          : [userId, input.limit, input.offset]
      );
      
      const countRows = await rawQuery(
        `SELECT COUNT(*) as total FROM app_notifications ${whereClause}`,
        [userId]
      );
      
      return {
        notifications: rows as any[],
        total: (countRows as any[])[0]?.total || 0,
      };
    }),

  // ── Get unread count ──────────────────────────────────────────────────────
  getUnreadCount: protectedProcedure
    .query(async ({ ctx }) => {
      await init();
      const rows = await rawQuery(
        "SELECT COUNT(*) as cnt FROM app_notifications WHERE userId = ? AND isRead = FALSE",
        [ctx.user.id]
      );
      return { count: (rows as any[])[0]?.cnt || 0 };
    }),

  // ── Mark single notification as read ──────────────────────────────────────
  markAsRead: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await init();
      await rawExecute(
        "UPDATE app_notifications SET isRead = TRUE WHERE id = ? AND userId = ?",
        [input.id, ctx.user.id]
      );
      return { success: true };
    }),

  // ── Mark all as read ──────────────────────────────────────────────────────
  markAllAsRead: protectedProcedure
    .mutation(async ({ ctx }) => {
      await init();
      await rawExecute(
        "UPDATE app_notifications SET isRead = TRUE WHERE userId = ? AND isRead = FALSE",
        [ctx.user.id]
      );
      return { success: true };
    }),

  // ── Delete a notification ─────────────────────────────────────────────────
  deleteNotification: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await init();
      await rawExecute(
        "DELETE FROM app_notifications WHERE id = ? AND userId = ?",
        [input.id, ctx.user.id]
      );
      return { success: true };
    }),

  // ── Clear all notifications ───────────────────────────────────────────────
  clearAll: protectedProcedure
    .mutation(async ({ ctx }) => {
      await init();
      await rawExecute(
        "DELETE FROM app_notifications WHERE userId = ?",
        [ctx.user.id]
      );
      return { success: true };
    }),
});
