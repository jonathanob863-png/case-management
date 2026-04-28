/**
 * sopRecommendations.ts
 *
 * Two features:
 * 1. getRecommendations — given context keywords (from a case/report), return
 *    the top matching SOPs ranked by tag overlap score.
 * 2. getTagAnalytics — aggregate tag usage statistics for the analytics dashboard.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery } from "../rawDb";

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Normalise a string into a set of lowercase trimmed tokens */
function tokenise(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[\s,;|/\-_]+/)
      .map(t => t.replace(/[^a-z0-9]/g, ""))
      .filter(t => t.length > 1)
  );
}

/** Parse the comma-separated tags column into a lowercase trimmed array */
function parseTags(tags: string | null | undefined): string[] {
  if (!tags) return [];
  return tags
    .split(",")
    .map(t => t.trim())
    .filter(Boolean);
}

// ─── SERVICE TYPE → KEYWORD MAPPING ─────────────────────────────────────────
// Boosts relevance when we know the case/report type
const SERVICE_TYPE_KEYWORDS: Record<string, string[]> = {
  ORP: ["online risk profile", "social media", "open source", "OSINT", "digital footprint", "reputation"],
  IR: ["investigation", "incident", "evidence", "forensics", "report writing", "interview"],
  DDRS: ["due diligence", "corporate registry", "sanctions", "PEP", "adverse media", "KYC"],
  FinCrime: ["financial crime", "AML", "sanctions", "transaction", "suspicious activity", "SAR"],
  Crypto: ["cryptocurrency", "blockchain", "wallet", "exchange", "tracing", "DeFi"],
  RA: ["risk assessment", "travel", "geopolitical", "threat", "event security", "executive protection"],
  Monitoring: ["monitoring", "alerts", "keywords", "social media", "OSINT", "search"],
  LocationMonitor: ["location", "geofence", "travel", "monitoring", "proximity", "alert"],
  GDPR: ["GDPR", "data protection", "privacy", "DSAR", "breach", "DPO", "retention"],
  AdHoc: ["ad hoc", "request", "general"],
};

export const sopRecommendationsRouter = router({
  /**
   * getRecommendations
   *
   * Accepts context from a case or report (title, notes, serviceType, template)
   * and returns the top N SOPs ranked by keyword/tag overlap.
   */
  getRecommendations: protectedProcedure
    .input(
      z.object({
        /** Free-text context — typically case title + notes */
        context: z.string().max(4000).optional().default(""),
        /** Service type (ORP, IR, DDRS, etc.) for keyword boosting */
        serviceType: z.string().max(64).optional(),
        /** Template name for additional keyword matching */
        template: z.string().max(256).optional(),
        /** Category filter — only return SOPs from this category */
        category: z.string().max(128).optional(),
        /** Max results to return */
        limit: z.number().min(1).max(20).optional().default(5),
      })
    )
    .query(async ({ input }) => {
      // 1. Fetch all active SOPs with their tags
      const allSops = (await rawQuery(
        `SELECT id, title, category, tags, sopType, owner, updatedAt
         FROM sops WHERE deletedAt IS NULL`
      )) as Array<{
        id: number;
        title: string;
        category: string | null;
        tags: string | null;
        sopType: string | null;
        owner: string | null;
        updatedAt: Date | string | null;
      }>;

      if (allSops.length === 0) return [];

      // 2. Build the query token set from all context sources
      const contextTokens = tokenise(input.context);
      if (input.template) {
        for (const t of tokenise(input.template)) contextTokens.add(t);
      }
      // Add service-type boost keywords
      if (input.serviceType && SERVICE_TYPE_KEYWORDS[input.serviceType]) {
        for (const kw of SERVICE_TYPE_KEYWORDS[input.serviceType]) {
          for (const t of tokenise(kw)) contextTokens.add(t);
        }
      }

      if (contextTokens.size === 0) return [];

      // 3. Score each SOP
      const scored = allSops
        .filter(s => !input.category || s.category === input.category)
        .map(sop => {
          const tags = parseTags(sop.tags);
          const tagTokens = new Set(tags.map(t => t.toLowerCase()));
          const titleTokens = tokenise(sop.title);

          let score = 0;
          const matchedTags: string[] = [];

          // Tag-level matching (each full tag match = 3 points)
          for (const tag of tags) {
            const tagLower = tag.toLowerCase();
            // Check if any context token appears in the tag or vice versa
            for (const ct of contextTokens) {
              if (tagLower.includes(ct) || ct.includes(tagLower)) {
                score += 3;
                if (!matchedTags.includes(tag)) matchedTags.push(tag);
                break;
              }
            }
          }

          // Token-level matching on tag words (each word overlap = 1 point)
          for (const tt of tagTokens) {
            if (contextTokens.has(tt)) score += 1;
          }

          // Title token matching (each overlap = 2 points)
          for (const tt of titleTokens) {
            if (contextTokens.has(tt)) score += 2;
          }

          return { ...sop, score, matchedTags };
        })
        .filter(s => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, input.limit);

      return scored.map(s => ({
        id: s.id,
        title: s.title,
        category: s.category,
        sopType: s.sopType,
        matchedTags: s.matchedTags,
        score: s.score,
        owner: s.owner,
        updatedAt: s.updatedAt,
      }));
    }),

  /**
   * getTagAnalytics
   *
   * Returns comprehensive tag usage statistics for the analytics dashboard.
   */
  getTagAnalytics: protectedProcedure.query(async () => {
    // Fetch all active SOPs
    const allSops = (await rawQuery(
      `SELECT id, title, category, tags, sopType, updatedAt
       FROM sops WHERE deletedAt IS NULL`
    )) as Array<{
      id: number;
      title: string;
      category: string | null;
      tags: string | null;
      sopType: string | null;
      updatedAt: Date | string | null;
    }>;

    // ── Tag frequency map ────────────────────────────────────────────────
    const tagFreq = new Map<string, number>();
    const tagToSops = new Map<string, number[]>();
    let totalTagAssignments = 0;
    let sopsWithTags = 0;
    let sopsWithoutTags = 0;

    for (const sop of allSops) {
      const tags = parseTags(sop.tags);
      if (tags.length > 0) {
        sopsWithTags++;
        totalTagAssignments += tags.length;
        for (const tag of tags) {
          const key = tag.toLowerCase();
          tagFreq.set(key, (tagFreq.get(key) ?? 0) + 1);
          if (!tagToSops.has(key)) tagToSops.set(key, []);
          tagToSops.get(key)!.push(sop.id);
        }
      } else {
        sopsWithoutTags++;
      }
    }

    // ── Tag frequency distribution (sorted desc) ─────────────────────────
    const tagDistribution = [...tagFreq.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);

    // ── Top 30 tags ──────────────────────────────────────────────────────
    const topTags = tagDistribution.slice(0, 30);

    // ── Low-frequency tags (used only once) ──────────────────────────────
    const lowFreqTags = tagDistribution
      .filter(t => t.count === 1)
      .map(t => ({
        tag: t.tag,
        sopIds: tagToSops.get(t.tag) ?? [],
      }));

    // ── Category breakdown ───────────────────────────────────────────────
    const categoryMap = new Map<string, { sopCount: number; tagCount: number; uniqueTags: Set<string> }>();
    for (const sop of allSops) {
      const cat = sop.category || "Uncategorised";
      if (!categoryMap.has(cat)) categoryMap.set(cat, { sopCount: 0, tagCount: 0, uniqueTags: new Set() });
      const entry = categoryMap.get(cat)!;
      entry.sopCount++;
      const tags = parseTags(sop.tags);
      entry.tagCount += tags.length;
      for (const tag of tags) entry.uniqueTags.add(tag.toLowerCase());
    }

    const categoryBreakdown = [...categoryMap.entries()]
      .map(([category, data]) => ({
        category,
        sopCount: data.sopCount,
        totalTags: data.tagCount,
        uniqueTags: data.uniqueTags.size,
        avgTagsPerSop: data.sopCount > 0 ? Math.round((data.tagCount / data.sopCount) * 10) / 10 : 0,
      }))
      .sort((a, b) => b.sopCount - a.sopCount);

    // ── Documentation gaps — categories with fewest SOPs or lowest diversity
    const gaps = categoryBreakdown
      .filter(c => c.sopCount < 5 || c.avgTagsPerSop < 2 || c.uniqueTags < 3)
      .map(c => ({
        category: c.category,
        sopCount: c.sopCount,
        avgTagsPerSop: c.avgTagsPerSop,
        uniqueTags: c.uniqueTags,
        reason: c.sopCount < 5
          ? "Low SOP count"
          : c.avgTagsPerSop < 2
            ? "Low tag density"
            : "Low tag diversity",
      }));

    // ── SOPs missing tags ────────────────────────────────────────────────
    const sopsNoTags = allSops
      .filter(s => !s.tags || parseTags(s.tags).length === 0)
      .map(s => ({ id: s.id, title: s.title, category: s.category }));

    // ── KPI summary ──────────────────────────────────────────────────────
    const uniqueTagCount = tagFreq.size;
    const avgTagsPerSop = allSops.length > 0
      ? Math.round((totalTagAssignments / allSops.length) * 10) / 10
      : 0;
    const mostCommonTag = topTags.length > 0 ? topTags[0] : null;

    return {
      kpis: {
        totalSops: allSops.length,
        sopsWithTags,
        sopsWithoutTags,
        uniqueTagCount,
        totalTagAssignments,
        avgTagsPerSop,
        mostCommonTag: mostCommonTag ? mostCommonTag.tag : null,
        mostCommonTagCount: mostCommonTag ? mostCommonTag.count : 0,
      },
      topTags,
      lowFreqTags,
      categoryBreakdown,
      gaps,
      sopsNoTags,
      tagDistribution: tagDistribution.slice(0, 100), // cap at 100 for payload size
    };
  }),
});
