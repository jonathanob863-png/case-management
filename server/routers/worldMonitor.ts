/**
 * WorldMonitor Integration Router
 *
 * Exposes the feed normaliser, Country Intelligence Index, and
 * cross-stream correlation engine as tRPC procedures for RAZOR.
 */

import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import {
  FEED_CATEGORIES,
  getNormalisedFeed,
  getCategoryDistribution,
  detectDuplicates,
  classifyCategoryAI,
  type FeedCategory,
} from "../services/feedNormaliser";
import {
  SIGNAL_CATEGORIES,
  calculateCountryIndex,
  getGlobalRiskOverview,
  generateCountryBrief,
} from "../services/countryIntelIndex";
import {
  detectCorrelations,
  generateCorrelationNarrative,
  getCorrelationSummary,
} from "../services/crossStreamCorrelation";
import {
  FINANCE_SIGNAL_TYPES,
  calculateMarketComposite,
  getGlobalFinanceOverview,
} from "../services/financeSignals";

export const worldMonitorRouter = router({
  // ── Feed Normaliser ────────────────────────────────────────────────

  /** Get normalised feed with 15-category filtering */
  getNormalisedFeed: protectedProcedure
    .input(z.object({
      categories: z.array(z.string()).optional(),
      regions: z.array(z.string()).optional(),
      severities: z.array(z.string()).optional(),
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().min(0).default(0),
      sinceHours: z.number().min(1).max(720).optional(),
    }))
    .query(async ({ input }) => {
      const since = input.sinceHours ? Date.now() - input.sinceHours * 60 * 60 * 1000 : undefined;
      return getNormalisedFeed({
        categories: input.categories as FeedCategory[],
        regions: input.regions,
        severities: input.severities,
        limit: input.limit,
        offset: input.offset,
        since,
      });
    }),

  /** Get the 15 feed categories */
  getFeedCategories: protectedProcedure.query(() => FEED_CATEGORIES),

  /** Get category distribution stats */
  getCategoryDistribution: protectedProcedure
    .input(z.object({ sinceHours: z.number().min(1).max(720).optional() }).optional())
    .query(async ({ input }) => {
      const since = input?.sinceHours ? Date.now() - input.sinceHours * 60 * 60 * 1000 : undefined;
      return getCategoryDistribution(since);
    }),

  /** Detect duplicate entries in the feed */
  detectDuplicates: protectedProcedure
    .input(z.object({ hours: z.number().min(1).max(168).default(24) }).optional())
    .query(async ({ input }) => detectDuplicates(input?.hours ?? 24)),

  /** AI-classify a text into feed categories */
  classifyText: protectedProcedure
    .input(z.object({ title: z.string(), summary: z.string().default("") }))
    .mutation(async ({ input }) => classifyCategoryAI(input.title, input.summary)),

  // ── Country Intelligence Index ─────────────────────────────────────

  /** Get the 12 signal categories */
  getSignalCategories: protectedProcedure.query(() => SIGNAL_CATEGORIES),

  /** Calculate full intelligence profile for a country */
  getCountryIndex: protectedProcedure
    .input(z.object({ countryCode: z.string().min(2).max(3) }))
    .query(async ({ input }) => calculateCountryIndex(input.countryCode)),

  /** Get global risk overview for choropleth map */
  getGlobalRiskOverview: protectedProcedure.query(async () => getGlobalRiskOverview()),

  /** Generate AI country risk brief */
  generateCountryBrief: protectedProcedure
    .input(z.object({ countryCode: z.string().min(2).max(3) }))
    .mutation(async ({ input }) => generateCountryBrief(input.countryCode)),

  // ── Cross-Stream Correlation ───────────────────────────────────────

  /** Detect active correlation clusters */
  getCorrelations: protectedProcedure
    .input(z.object({ hours: z.number().min(1).max(168).default(48) }).optional())
    .query(async ({ input }) => detectCorrelations(input?.hours ?? 48)),

  /** Get correlation summary for dashboard widget */
  getCorrelationSummary: protectedProcedure.query(async () => getCorrelationSummary()),

  /** Generate AI narrative for a specific cluster */
  generateClusterNarrative: protectedProcedure
    .input(z.object({
      region: z.string(),
      streams: z.array(z.string()),
      eventCount: z.number(),
      riskScore: z.number(),
      criticalCount: z.number(),
      highCount: z.number(),
      topEvents: z.array(z.object({
        id: z.number(),
        title: z.string(),
        severity: z.string(),
        stream: z.string(),
        createdAt: z.number(),
      })),
    }))
    .mutation(async ({ input }) => {
      const cluster = {
        id: `corr-${input.region}-${Date.now()}`,
        region: input.region,
        location: null,
        streams: input.streams as any,
        eventCount: input.eventCount,
        avgSeverity: 0,
        criticalCount: input.criticalCount,
        highCount: input.highCount,
        timeRange: { start: Date.now() - 48 * 3600000, end: Date.now() },
        topEvents: input.topEvents as any,
        riskScore: input.riskScore,
        narrative: null,
      };
      return generateCorrelationNarrative(cluster);
    }),

  // ── Finance Signal Integration ──────────────────────────────────────

  /** Get the 8 finance signal types */
  getFinanceSignalTypes: protectedProcedure.query(() => FINANCE_SIGNAL_TYPES),

  /** Calculate market composite for a country */
  getMarketComposite: protectedProcedure
    .input(z.object({ countryCode: z.string().min(2).max(3) }))
    .query(async ({ input }) => calculateMarketComposite(input.countryCode)),

  /** Get global finance stress overview for map/dashboard */
  getGlobalFinanceOverview: protectedProcedure.query(async () => getGlobalFinanceOverview()),
});
