/**
 * Shared Regions Router
 * 
 * Provides a single source of truth for available regions by querying
 * distinct region values from team_members and cases tables.
 * This replaces all hardcoded region arrays throughout the codebase.
 */
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { z } from "zod";
import { rawQuery } from "../rawDb";
import { getUkCrimes, getPublicHolidays } from "../services/publicApis";

// Dynamic color palette — assigns consistent colors to any region
const REGION_COLOR_PALETTE = [
  "#3b82f6", // blue
  "#10b981", // emerald
  "#f59e0b", // amber
  "#8b5cf6", // violet
  "#ef4444", // red
  "#06b6d4", // cyan
  "#ec4899", // pink
  "#84cc16", // lime
  "#f97316", // orange
  "#6366f1", // indigo
  "#14b8a6", // teal
  "#a855f7", // purple
];

export const regionsRouter = router({
  /**
   * Get all distinct regions from the database.
   * Merges regions from team_members and cases for a complete list.
   * Returns sorted array of region strings + a color map.
   */
  getAll: publicProcedure.query(async () => {
    const rows = await rawQuery<{ region: string }>(
      `SELECT DISTINCT region FROM (
        SELECT region FROM team_members WHERE region IS NOT NULL AND region != ''
        UNION
        SELECT region FROM cases WHERE region IS NOT NULL AND region != ''
        UNION
        SELECT region FROM case_archive WHERE region IS NOT NULL AND region != ''
      ) AS all_regions
      ORDER BY region`
    );

    const regions = rows.map(r => r.region).filter(Boolean);

    // Build a stable color map
    const colorMap: Record<string, string> = {};
    regions.forEach((region, idx) => {
      colorMap[region] = REGION_COLOR_PALETTE[idx % REGION_COLOR_PALETTE.length];
    });

    return { regions, colorMap };
  }),

  /** UK Police — street-level crime data for UK investigations */
  getUkCrimes: protectedProcedure
    .input(z.object({ lat: z.number(), lng: z.number(), date: z.string().optional() }))
    .mutation(async ({ input }) => getUkCrimes(input.lat, input.lng, input.date)),

  /** Calendarific — public holidays by country and year */
  getPublicHolidays: protectedProcedure
    .input(z.object({ country: z.string().min(2).max(3), year: z.number() }))
    .query(async ({ input }) => getPublicHolidays(input.country, input.year)),
});
