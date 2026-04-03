/**
 * RSS Feed Sources Router — manage feed sources and trigger manual polls
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

export const rssFeedsRouter = router({
  // List all feed sources
  list: protectedProcedure.query(async () => {
    const conn = await getRawConn();
    try {
      const [rows] = await conn.execute(
        "SELECT * FROM rss_feed_sources ORDER BY monitor_id, name"
      ) as [any[], any];
      return rows;
    } finally {
      await conn.end();
    }
  }),

  // Add a new feed source
  create: protectedProcedure
    .input(z.object({
      monitorId: z.string().max(1024),
      name: z.string().min(1),
      feedUrl: z.string().url(),
      region: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute(
          "INSERT INTO rss_feed_sources (monitor_id, name, feed_url, region, is_active, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, NOW(), NOW())",
          [input.monitorId, input.name, input.feedUrl, input.region ?? "GLOBAL", ctx.user.id]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // Toggle active status
  toggle: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute(
          "UPDATE rss_feed_sources SET is_active = ?, updated_at = NOW() WHERE id = ?",
          [input.isActive ? 1 : 0, input.id]
        );
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // Delete a feed source
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        await conn.execute("DELETE FROM rss_feed_sources WHERE id = ?", [input.id]);
        return { success: true };
      } finally {
        await conn.end();
      }
    }),

  // Manually trigger a poll
  pollNow: protectedProcedure.mutation(async () => {
    const { pollRssFeeds } = await import("../rssIngestion.js");
    const result = await pollRssFeeds();
    return result;
  }),
});
