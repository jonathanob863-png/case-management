/**
 * tagTrendSnapshot.ts
 *
 * Scheduled endpoint for capturing weekly tag usage snapshots.
 * POST /api/scheduled/tag-trend-snapshot
 *
 * Called by the Manus scheduled task agent to record current tag usage
 * counts for trend analysis over time.
 */
import { Router } from "express";
import { rawQuery, rawExecute } from "./rawDb";

export const tagTrendSnapshotRouter = Router();

tagTrendSnapshotRouter.post("/", async (req, res) => {
  try {
    const snapshotDate = req.body?.date || new Date().toISOString().slice(0, 10);

    // Check if snapshot already exists for this date
    const existing = (await rawQuery(
      `SELECT COUNT(*) as cnt FROM tag_usage_snapshots WHERE snapshot_date = ?`,
      [snapshotDate]
    )) as Array<{ cnt: number }>;

    if (existing[0]?.cnt > 0) {
      res.json({
        success: true,
        message: `Snapshot already exists for ${snapshotDate}`,
        snapshotDate,
        tagsRecorded: 0,
        skipped: true,
      });
      return;
    }

    // Get all active SOPs and their tags
    const sops = (await rawQuery(
      `SELECT tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`
    )) as Array<{ tags: string }>;

    // Count tag occurrences
    const tagCounts: Record<string, number> = {};
    for (const sop of sops) {
      const tags = sop.tags.split(",").map(t => t.trim().toLowerCase()).filter(Boolean);
      for (const tag of tags) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    const now = Date.now();
    const entries = Object.entries(tagCounts);

    // Batch insert in chunks of 50
    const chunkSize = 50;
    for (let i = 0; i < entries.length; i += chunkSize) {
      const chunk = entries.slice(i, i + chunkSize);
      const placeholders = chunk.map(() => "(?, ?, ?, ?)").join(", ");
      const values = chunk.flatMap(([tag, count]) => [snapshotDate, tag, count, now]);
      await rawExecute(
        `INSERT INTO tag_usage_snapshots (snapshot_date, tag, sop_count, created_at) VALUES ${placeholders}`,
        values
      );
    }

    res.json({
      success: true,
      snapshotDate,
      tagsRecorded: entries.length,
      totalSopsScanned: sops.length,
    });
  } catch (err: any) {
    console.error("[TagTrendSnapshot] Error:", err);
    res.status(500).json({ error: err.message || "Failed to capture tag snapshot" });
  }
});
