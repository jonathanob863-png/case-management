/**
 * User Preferences Router
 * Stores per-user settings: dashboard layout, notification prefs, timezone, command palette favorites.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

// ── Ensure table exists ─────────────────────────────────────────────────────
async function ensurePreferencesTable() {
  await rawExecute(`CREATE TABLE IF NOT EXISTS user_preferences (
    id INT AUTO_INCREMENT PRIMARY KEY,
    userId INT NOT NULL,
    prefKey VARCHAR(100) NOT NULL,
    prefValue JSON DEFAULT NULL,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_key (userId, prefKey),
    INDEX idx_user (userId)
  )`).catch(() => {});
}

let tableReady = false;
async function init() {
  if (!tableReady) { await ensurePreferencesTable(); tableReady = true; }
}

// Default preferences
const DEFAULTS: Record<string, any> = {
  "dashboard.layout": null, // null = use role preset or default
  "notifications.email": true,
  "notifications.inApp": true,
  "notifications.quietHoursStart": null,
  "notifications.quietHoursEnd": null,
  "notifications.types": ["sla_breach", "webhook_failure", "dpia_deadline", "case_assignment", "system"],
  "timezone": "auto",
  "commandPalette.favorites": [],
  "commandPalette.recentLimit": 5,
  "theme": "dark",
};

export const userPreferencesRouter = router({
  // ── Get all preferences ───────────────────────────────────────────────────
  getAll: protectedProcedure
    .query(async ({ ctx }) => {
      await init();
      const rows = await rawQuery(
        "SELECT prefKey, prefValue FROM user_preferences WHERE userId = ?",
        [ctx.user.id]
      ) as any[];

      const prefs: Record<string, any> = { ...DEFAULTS };
      for (const row of rows) {
        try {
          prefs[row.prefKey] = typeof row.prefValue === "string"
            ? JSON.parse(row.prefValue)
            : row.prefValue;
        } catch { prefs[row.prefKey] = row.prefValue; }
      }
      return prefs;
    }),

  // ── Get single preference ─────────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ key: z.string() }))
    .query(async ({ ctx, input }) => {
      await init();
      const rows = await rawQuery(
        "SELECT prefValue FROM user_preferences WHERE userId = ? AND prefKey = ?",
        [ctx.user.id, input.key]
      ) as any[];

      if (rows.length === 0) {
        return { key: input.key, value: DEFAULTS[input.key] ?? null };
      }
      try {
        const val = typeof rows[0].prefValue === "string"
          ? JSON.parse(rows[0].prefValue)
          : rows[0].prefValue;
        return { key: input.key, value: val };
      } catch {
        return { key: input.key, value: rows[0].prefValue };
      }
    }),

  // ── Update a preference ───────────────────────────────────────────────────
  update: protectedProcedure
    .input(z.object({
      key: z.string().max(100),
      value: z.any(),
    }))
    .mutation(async ({ ctx, input }) => {
      await init();
      const jsonVal = JSON.stringify(input.value);
      await rawExecute(
        `INSERT INTO user_preferences (userId, prefKey, prefValue) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE prefValue = VALUES(prefValue), updatedAt = NOW()`,
        [ctx.user.id, input.key, jsonVal]
      );
      return { success: true };
    }),

  // ── Update multiple preferences at once ───────────────────────────────────
  updateBatch: protectedProcedure
    .input(z.object({
      preferences: z.record(z.string(), z.any()),
    }))
    .mutation(async ({ ctx, input }) => {
      await init();
      for (const [key, value] of Object.entries(input.preferences)) {
        const jsonVal = JSON.stringify(value);
        await rawExecute(
          `INSERT INTO user_preferences (userId, prefKey, prefValue) VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE prefValue = VALUES(prefValue), updatedAt = NOW()`,
          [ctx.user.id, key, jsonVal]
        );
      }
      return { success: true };
    }),

  // ── Reset all preferences to defaults ─────────────────────────────────────
  resetAll: protectedProcedure
    .mutation(async ({ ctx }) => {
      await init();
      await rawExecute(
        "DELETE FROM user_preferences WHERE userId = ?",
        [ctx.user.id]
      );
      return { success: true, defaults: DEFAULTS };
    }),

  // ── Get available timezones ───────────────────────────────────────────────
  getTimezones: protectedProcedure
    .query(async () => {
      return {
        timezones: [
          { value: "auto", label: "Auto-detect (Browser)" },
          { value: "UTC", label: "UTC" },
          { value: "America/New_York", label: "Eastern Time (ET)" },
          { value: "America/Chicago", label: "Central Time (CT)" },
          { value: "America/Denver", label: "Mountain Time (MT)" },
          { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
          { value: "America/Anchorage", label: "Alaska Time (AKT)" },
          { value: "Pacific/Honolulu", label: "Hawaii Time (HT)" },
          { value: "Europe/London", label: "London (GMT/BST)" },
          { value: "Europe/Paris", label: "Central European (CET)" },
          { value: "Europe/Helsinki", label: "Eastern European (EET)" },
          { value: "Asia/Dubai", label: "Gulf Standard (GST)" },
          { value: "Asia/Kolkata", label: "India Standard (IST)" },
          { value: "Asia/Singapore", label: "Singapore (SGT)" },
          { value: "Asia/Tokyo", label: "Japan Standard (JST)" },
          { value: "Australia/Sydney", label: "Australian Eastern (AEST)" },
          { value: "Pacific/Auckland", label: "New Zealand (NZST)" },
        ],
      };
    }),
});
