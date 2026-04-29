/**
 * sopRecommendations.ts
 *
 * Features:
 * 1. getRecommendations — given context keywords (from a case/report), return
 *    the top matching SOPs ranked by tag overlap score + feedback boost.
 * 2. getTagAnalytics — aggregate tag usage statistics for the analytics dashboard.
 * 3. Tag management — rename, merge, delete tags across SOPs (admin only).
 * 4. Recommendation feedback — thumbs up/down on recommendations.
 */
import { z } from "zod";
import { protectedProcedure, adminProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { rawQuery, rawExecute } from "../rawDb";
import { safeLLM } from "../llmCircuitBreaker";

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
  // ═══════════════════════════════════════════════════════════════════════════
  // 1. RECOMMENDATIONS
  // ═══════════════════════════════════════════════════════════════════════════
  getRecommendations: protectedProcedure
    .input(
      z.object({
        context: z.string().max(4000).optional().default(""),
        serviceType: z.string().max(64).optional(),
        template: z.string().max(256).optional(),
        category: z.string().max(128).optional(),
        limit: z.number().min(1).max(20).optional().default(5),
      })
    )
    .query(async ({ input }) => {
      // Fetch all active SOPs
      const allSops = (await rawQuery(
        `SELECT id, title, category, tags, sopType, owner, updatedAt
         FROM sops WHERE deletedAt IS NULL`
      )) as Array<{
        id: number; title: string; category: string | null;
        tags: string | null; sopType: string | null;
        owner: string | null; updatedAt: Date | string | null;
      }>;

      if (allSops.length === 0) return [];

      // Build query token set
      const contextTokens = tokenise(input.context);
      if (input.template) {
        for (const t of tokenise(input.template)) contextTokens.add(t);
      }
      if (input.serviceType && SERVICE_TYPE_KEYWORDS[input.serviceType]) {
        for (const kw of SERVICE_TYPE_KEYWORDS[input.serviceType]) {
          for (const t of tokenise(kw)) contextTokens.add(t);
        }
      }
      if (contextTokens.size === 0) return [];

      // Fetch feedback scores (net votes per SOP)
      const feedbackRows = (await rawQuery(
        `SELECT sopId, SUM(vote) as netVotes FROM sop_recommendation_feedback GROUP BY sopId`
      )) as Array<{ sopId: number; netVotes: number }>;
      const feedbackMap = new Map<number, number>();
      for (const row of feedbackRows) {
        feedbackMap.set(row.sopId, Number(row.netVotes) || 0);
      }

      // Score each SOP
      const scored = allSops
        .filter(s => !input.category || s.category === input.category)
        .map(sop => {
          const tags = parseTags(sop.tags);
          const tagTokens = new Set(tags.map(t => t.toLowerCase()));
          const titleTokens = tokenise(sop.title);

          let score = 0;
          const matchedTags: string[] = [];

          // Tag-level matching (3 points per match)
          for (const tag of tags) {
            const tagLower = tag.toLowerCase();
            for (const ct of contextTokens) {
              if (tagLower.includes(ct) || ct.includes(tagLower)) {
                score += 3;
                if (!matchedTags.includes(tag)) matchedTags.push(tag);
                break;
              }
            }
          }

          // Token-level matching (1 point per overlap)
          for (const tt of tagTokens) {
            if (contextTokens.has(tt)) score += 1;
          }

          // Title token matching (2 points per overlap)
          for (const tt of titleTokens) {
            if (contextTokens.has(tt)) score += 2;
          }

          // Feedback boost/penalty (capped at ±10)
          const netVotes = feedbackMap.get(sop.id) ?? 0;
          const feedbackBoost = Math.max(-10, Math.min(10, netVotes));
          score += feedbackBoost;

          return { ...sop, score, matchedTags, feedbackScore: netVotes };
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
        feedbackScore: s.feedbackScore,
      }));
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. TAG ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════
  getTagAnalytics: protectedProcedure.query(async () => {
    const allSops = (await rawQuery(
      `SELECT id, title, category, tags, sopType, updatedAt
       FROM sops WHERE deletedAt IS NULL`
    )) as Array<{
      id: number; title: string; category: string | null;
      tags: string | null; sopType: string | null;
      updatedAt: Date | string | null;
    }>;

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

    const tagDistribution = [...tagFreq.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);

    const topTags = tagDistribution.slice(0, 30);

    const lowFreqTags = tagDistribution
      .filter(t => t.count === 1)
      .map(t => ({ tag: t.tag, sopIds: tagToSops.get(t.tag) ?? [] }));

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

    const gaps = categoryBreakdown
      .filter(c => c.sopCount < 5 || c.avgTagsPerSop < 2 || c.uniqueTags < 3)
      .map(c => ({
        category: c.category,
        sopCount: c.sopCount,
        avgTagsPerSop: c.avgTagsPerSop,
        uniqueTags: c.uniqueTags,
        reason: c.sopCount < 5 ? "Low SOP count" : c.avgTagsPerSop < 2 ? "Low tag density" : "Low tag diversity",
      }));

    const sopsNoTags = allSops
      .filter(s => !s.tags || parseTags(s.tags).length === 0)
      .map(s => ({ id: s.id, title: s.title, category: s.category }));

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
      tagDistribution: tagDistribution.slice(0, 100),
    };
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 2b. ALL TAGS (for auto-complete)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Return all unique tags with their usage counts, sorted by frequency */
  getAllTags: protectedProcedure.query(async () => {
    const allSops = (await rawQuery(
      `SELECT tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`
    )) as Array<{ tags: string }>;

    const tagFreq = new Map<string, number>();
    for (const sop of allSops) {
      for (const tag of parseTags(sop.tags)) {
        const key = tag.toLowerCase();
        tagFreq.set(key, (tagFreq.get(key) ?? 0) + 1);
      }
    }

    return [...tagFreq.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. TAG MANAGEMENT (admin only)
  // ═══════════════════════════════════════════════════════════════════════════

  /** List all SOPs that use a specific tag */
  getSopsByTag: protectedProcedure
    .input(z.object({ tag: z.string().min(1).max(256) }))
    .query(async ({ input }) => {
      const tagLower = input.tag.toLowerCase().trim();
      const allSops = (await rawQuery(
        `SELECT id, title, category, tags, sopType, owner FROM sops WHERE deletedAt IS NULL`
      )) as Array<{
        id: number; title: string; category: string | null;
        tags: string | null; sopType: string | null; owner: string | null;
      }>;

      return allSops.filter(sop => {
        const tags = parseTags(sop.tags).map(t => t.toLowerCase());
        return tags.includes(tagLower);
      }).map(sop => ({
        id: sop.id,
        title: sop.title,
        category: sop.category,
        sopType: sop.sopType,
        owner: sop.owner,
        tags: parseTags(sop.tags),
      }));
    }),

  /** Rename a tag across all SOPs that use it */
  renameTag: adminProcedure
    .input(z.object({
      oldTag: z.string().min(1).max(256),
      newTag: z.string().min(1).max(256),
    }))
    .mutation(async ({ input }) => {
      const oldLower = input.oldTag.toLowerCase().trim();
      const newTag = input.newTag.trim();

      const allSops = (await rawQuery(
        `SELECT id, tags FROM sops WHERE deletedAt IS NULL`
      )) as Array<{ id: number; tags: string | null }>;

      let updated = 0;
      for (const sop of allSops) {
        const tags = parseTags(sop.tags);
        const idx = tags.findIndex(t => t.toLowerCase() === oldLower);
        if (idx === -1) continue;

        tags[idx] = newTag;
        // Deduplicate (case-insensitive)
        const seen = new Set<string>();
        const deduped = tags.filter(t => {
          const key = t.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        await rawExecute(
          "UPDATE sops SET tags = ?, updatedAt = NOW() WHERE id = ?",
          [deduped.join(","), sop.id]
        );
        updated++;
      }

      return { updated, oldTag: input.oldTag, newTag };
    }),

  /** Merge one tag into another (all SOPs with tagA get tagB instead) */
  mergeTags: adminProcedure
    .input(z.object({
      sourceTag: z.string().min(1).max(256),
      targetTag: z.string().min(1).max(256),
    }))
    .mutation(async ({ input }) => {
      const sourceLower = input.sourceTag.toLowerCase().trim();
      const targetTag = input.targetTag.trim();

      const allSops = (await rawQuery(
        `SELECT id, tags FROM sops WHERE deletedAt IS NULL`
      )) as Array<{ id: number; tags: string | null }>;

      let updated = 0;
      for (const sop of allSops) {
        const tags = parseTags(sop.tags);
        const idx = tags.findIndex(t => t.toLowerCase() === sourceLower);
        if (idx === -1) continue;

        // Replace source with target
        tags[idx] = targetTag;
        // Deduplicate
        const seen = new Set<string>();
        const deduped = tags.filter(t => {
          const key = t.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        await rawExecute(
          "UPDATE sops SET tags = ?, updatedAt = NOW() WHERE id = ?",
          [deduped.join(","), sop.id]
        );
        updated++;
      }

      return { updated, sourceTag: input.sourceTag, targetTag: input.targetTag };
    }),

  /** Delete a tag from all SOPs */
  deleteTag: adminProcedure
    .input(z.object({ tag: z.string().min(1).max(256) }))
    .mutation(async ({ input }) => {
      const tagLower = input.tag.toLowerCase().trim();

      const allSops = (await rawQuery(
        `SELECT id, tags FROM sops WHERE deletedAt IS NULL`
      )) as Array<{ id: number; tags: string | null }>;

      let updated = 0;
      for (const sop of allSops) {
        const tags = parseTags(sop.tags);
        const filtered = tags.filter(t => t.toLowerCase() !== tagLower);
        if (filtered.length === tags.length) continue; // tag not present

        await rawExecute(
          "UPDATE sops SET tags = ?, updatedAt = NOW() WHERE id = ?",
          [filtered.join(","), sop.id]
        );
        updated++;
      }

      return { updated, tag: input.tag };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 3b. BULK TAG OPERATIONS (admin only)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Delete multiple tags from all SOPs in one operation */
  bulkDeleteTags: adminProcedure
    .input(z.object({ tags: z.array(z.string().min(1).max(256)).min(1).max(100) }))
    .mutation(async ({ input }) => {
      const tagsToDelete = new Set(input.tags.map(t => t.toLowerCase().trim()));

      const allSops = (await rawQuery(
        `SELECT id, tags FROM sops WHERE deletedAt IS NULL`
      )) as Array<{ id: number; tags: string | null }>;

      let totalUpdated = 0;
      let totalRemoved = 0;
      for (const sop of allSops) {
        const tags = parseTags(sop.tags);
        const filtered = tags.filter(t => !tagsToDelete.has(t.toLowerCase()));
        const removedCount = tags.length - filtered.length;
        if (removedCount === 0) continue;

        await rawExecute(
          "UPDATE sops SET tags = ?, updatedAt = NOW() WHERE id = ?",
          [filtered.join(","), sop.id]
        );
        totalUpdated++;
        totalRemoved += removedCount;
      }

      return { sopsUpdated: totalUpdated, tagsRemoved: totalRemoved, deletedTags: input.tags };
    }),

  /** Merge multiple tags into a single target tag */
  bulkMergeTags: adminProcedure
    .input(z.object({
      sourceTags: z.array(z.string().min(1).max(256)).min(1).max(100),
      targetTag: z.string().min(1).max(256),
    }))
    .mutation(async ({ input }) => {
      const sourceLowers = new Set(input.sourceTags.map(t => t.toLowerCase().trim()));
      const targetTag = input.targetTag.trim();

      const allSops = (await rawQuery(
        `SELECT id, tags FROM sops WHERE deletedAt IS NULL`
      )) as Array<{ id: number; tags: string | null }>;

      let totalUpdated = 0;
      let totalMerged = 0;
      for (const sop of allSops) {
        const tags = parseTags(sop.tags);
        let changed = false;
        const newTags: string[] = [];
        let addedTarget = false;
        for (const tag of tags) {
          if (sourceLowers.has(tag.toLowerCase())) {
            changed = true;
            totalMerged++;
            if (!addedTarget) {
              newTags.push(targetTag);
              addedTarget = true;
            }
          } else {
            newTags.push(tag);
          }
        }
        if (!changed) continue;

        // Deduplicate
        const seen = new Set<string>();
        const deduped = newTags.filter(t => {
          const key = t.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        await rawExecute(
          "UPDATE sops SET tags = ?, updatedAt = NOW() WHERE id = ?",
          [deduped.join(","), sop.id]
        );
        totalUpdated++;
      }

      return { sopsUpdated: totalUpdated, tagsMerged: totalMerged, sourceTags: input.sourceTags, targetTag };
    }),

  /** Rename multiple tags at once (each old→new pair) */
  bulkRenameTags: adminProcedure
    .input(z.object({
      renames: z.array(z.object({
        oldTag: z.string().min(1).max(256),
        newTag: z.string().min(1).max(256),
      })).min(1).max(100),
    }))
    .mutation(async ({ input }) => {
      const renameMap = new Map<string, string>();
      for (const r of input.renames) {
        renameMap.set(r.oldTag.toLowerCase().trim(), r.newTag.trim());
      }

      const allSops = (await rawQuery(
        `SELECT id, tags FROM sops WHERE deletedAt IS NULL`
      )) as Array<{ id: number; tags: string | null }>;

      let totalUpdated = 0;
      let totalRenamed = 0;
      for (const sop of allSops) {
        const tags = parseTags(sop.tags);
        let changed = false;
        const newTags = tags.map(tag => {
          const replacement = renameMap.get(tag.toLowerCase());
          if (replacement) {
            changed = true;
            totalRenamed++;
            return replacement;
          }
          return tag;
        });
        if (!changed) continue;

        // Deduplicate
        const seen = new Set<string>();
        const deduped = newTags.filter(t => {
          const key = t.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        await rawExecute(
          "UPDATE sops SET tags = ?, updatedAt = NOW() WHERE id = ?",
          [deduped.join(","), sop.id]
        );
        totalUpdated++;
      }

      return { sopsUpdated: totalUpdated, tagsRenamed: totalRenamed, renames: input.renames };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. RECOMMENDATION FEEDBACK
  // ═══════════════════════════════════════════════════════════════════════════

  /** Submit a vote on a recommendation */
  submitFeedback: protectedProcedure
    .input(z.object({
      sopId: z.number(),
      contextType: z.enum(["case", "report"]),
      contextId: z.string().max(128).optional(),
      vote: z.enum(["up", "down"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const voteVal = input.vote === "up" ? 1 : -1;
      const userId = ctx.user.id;

      // Upsert: if user already voted on this SOP in this context, update
      const existing = (await rawQuery(
        `SELECT id FROM sop_recommendation_feedback
         WHERE sopId = ? AND userId = ? AND contextType = ? AND (contextId = ? OR (contextId IS NULL AND ? IS NULL))
         LIMIT 1`,
        [input.sopId, userId, input.contextType, input.contextId ?? null, input.contextId ?? null]
      )) as Array<{ id: number }>;

      if (existing.length > 0) {
        await rawExecute(
          "UPDATE sop_recommendation_feedback SET vote = ?, createdAt = NOW() WHERE id = ?",
          [voteVal, existing[0].id]
        );
      } else {
        await rawExecute(
          `INSERT INTO sop_recommendation_feedback (sopId, contextType, contextId, userId, vote)
           VALUES (?, ?, ?, ?, ?)`,
          [input.sopId, input.contextType, input.contextId ?? null, userId, voteVal]
        );
      }

      // Return updated net score for this SOP
      const [row] = (await rawQuery(
        "SELECT SUM(vote) as netVotes FROM sop_recommendation_feedback WHERE sopId = ?",
        [input.sopId]
      )) as Array<{ netVotes: number | null }>;

      return { sopId: input.sopId, netVotes: Number(row?.netVotes) || 0 };
    }),

  /** Get feedback stats for a set of SOPs */
  getFeedbackStats: protectedProcedure
    .input(z.object({
      sopIds: z.array(z.number()).max(50),
    }))
    .query(async ({ input, ctx }) => {
      if (input.sopIds.length === 0) return [];

      const placeholders = input.sopIds.map(() => "?").join(",");
      const rows = (await rawQuery(
        `SELECT sopId, SUM(vote) as netVotes, COUNT(*) as totalVotes
         FROM sop_recommendation_feedback
         WHERE sopId IN (${placeholders})
         GROUP BY sopId`,
        input.sopIds
      )) as Array<{ sopId: number; netVotes: number; totalVotes: number }>;

      // Also get current user's votes
      const userVotes = (await rawQuery(
        `SELECT sopId, vote FROM sop_recommendation_feedback
         WHERE sopId IN (${placeholders}) AND userId = ?`,
        [...input.sopIds, ctx.user.id]
      )) as Array<{ sopId: number; vote: number }>;

      const userVoteMap = new Map<number, number>();
      for (const v of userVotes) userVoteMap.set(v.sopId, v.vote);

      return input.sopIds.map(id => {
        const row = rows.find(r => r.sopId === id);
        return {
          sopId: id,
          netVotes: Number(row?.netVotes) || 0,
          totalVotes: Number(row?.totalVotes) || 0,
          userVote: userVoteMap.get(id) ?? null,
        };
      });
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. AUTO-TAG SUGGESTION (LLM-powered)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Suggest keyword tags for an SOP based on its title, category, and content */
  suggestTags: protectedProcedure
    .input(z.object({
      title: z.string().min(1).max(512),
      category: z.string().max(256).optional(),
      content: z.string().max(10000).optional(),
    }))
    .mutation(async ({ input }) => {
      // Fetch existing tags for context (so LLM can reuse the vocabulary)
      const allSops = (await rawQuery(
        `SELECT tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`
      )) as Array<{ tags: string }>;

      const existingTags = new Set<string>();
      for (const sop of allSops) {
        for (const tag of parseTags(sop.tags)) {
          existingTags.add(tag.toLowerCase());
        }
      }
      const tagVocab = [...existingTags].sort().slice(0, 200).join(", ");

      const contentSnippet = input.content
        ? input.content.substring(0, 3000)
        : "(no content provided)";

      const response = await safeLLM({
        messages: [
          {
            role: "system",
            content: `You are a tag suggestion engine for Standard Operating Procedures (SOPs) in an intelligence, investigations, and compliance platform. Given an SOP's title, category, and content, suggest 5-10 keyword tags that accurately describe the SOP's subject matter.

Rules:
- Tags should be lowercase, 1-3 words each
- Prefer reusing existing tags from the vocabulary when they fit
- Include a mix of broad domain tags (e.g. "compliance", "OSINT") and specific topic tags (e.g. "sanctions screening", "GDPR breach")
- Do NOT use section headings, numbers, or generic UI terms as tags
- Return ONLY the JSON object, no explanation

Existing tag vocabulary (reuse when appropriate):
${tagVocab}`,
          },
          {
            role: "user",
            content: `Title: ${input.title}\nCategory: ${input.category || "General"}\nContent: ${contentSnippet}`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "sop_tags",
            strict: true,
            schema: {
              type: "object",
              properties: {
                tags: {
                  type: "array",
                  items: { type: "string" },
                  description: "Array of 5-10 keyword tags",
                },
              },
              required: ["tags"],
              additionalProperties: false,
            },
          },
        },
      });

      try {
        const content = response.choices?.[0]?.message?.content;
        if (!content) return { tags: [] };
        const parsed = JSON.parse(content);
        const tags: string[] = (parsed.tags || []).map((t: string) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10);
        return { tags };
      } catch {
        return { tags: [] };
      }
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. TAG SYNONYM DETECTION (LLM-powered)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Detect potential synonym/duplicate tag pairs using LLM analysis */
  detectSynonyms: adminProcedure.mutation(async () => {
    // Fetch all unique tags
    const allSops = (await rawQuery(
      `SELECT tags FROM sops WHERE deletedAt IS NULL AND tags IS NOT NULL AND tags != ''`
    )) as Array<{ tags: string }>;

    const tagFreq = new Map<string, number>();
    for (const sop of allSops) {
      for (const tag of parseTags(sop.tags)) {
        const key = tag.toLowerCase();
        tagFreq.set(key, (tagFreq.get(key) ?? 0) + 1);
      }
    }

    const tagList = [...tagFreq.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => `${tag} (${count})`)
      .slice(0, 300);

    if (tagList.length < 2) return { synonyms: [] };

    const response = await safeLLM({
      messages: [
        {
          role: "system",
          content: `You are a tag deduplication expert for an intelligence and compliance SOP system. Given a list of tags with their usage counts, identify pairs or groups that are synonyms, abbreviations, or near-duplicates that should be merged.

Examples of synonym pairs:
- "KYC" and "know your customer"
- "AML" and "anti-money laundering"
- "OSINT" and "open source intelligence"
- "due diligence" and "DD"
- "social media" and "social media monitoring"

Rules:
- Only flag pairs where the tags genuinely mean the same thing
- For each pair, recommend which tag to keep (prefer the more commonly used one)
- Return at most 20 synonym pairs
- Return ONLY the JSON object`,
        },
        {
          role: "user",
          content: `Tags:\n${tagList.join("\n")}`,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "tag_synonyms",
          strict: true,
          schema: {
            type: "object",
            properties: {
              synonyms: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    tagA: { type: "string", description: "First tag in the synonym pair" },
                    tagB: { type: "string", description: "Second tag in the synonym pair" },
                    recommended: { type: "string", description: "Which tag to keep (the preferred one)" },
                    reason: { type: "string", description: "Brief explanation of why these are synonyms" },
                  },
                  required: ["tagA", "tagB", "recommended", "reason"],
                  additionalProperties: false,
                },
              },
            },
            required: ["synonyms"],
            additionalProperties: false,
          },
        },
      },
    });

    try {
      const content = response.choices?.[0]?.message?.content;
      if (!content) return { synonyms: [] };
      const parsed = JSON.parse(content);
      // Enrich with usage counts
      const synonyms = (parsed.synonyms || []).map((s: { tagA: string; tagB: string; recommended: string; reason: string }) => ({
        ...s,
        tagACount: tagFreq.get(s.tagA.toLowerCase()) ?? 0,
        tagBCount: tagFreq.get(s.tagB.toLowerCase()) ?? 0,
      }));
      return { synonyms };
    } catch {
      return { synonyms: [] };
    }
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. RECOMMENDATION ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════

  /** Get aggregated recommendation feedback analytics */
  getRecommendationAnalytics: protectedProcedure.query(async () => {
    // Total feedback stats
    const [totals] = (await rawQuery(
      `SELECT
         COUNT(*) as totalVotes,
         SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END) as upvotes,
         SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END) as downvotes,
         COUNT(DISTINCT userId) as uniqueVoters,
         COUNT(DISTINCT sopId) as sopsWithFeedback
       FROM sop_recommendation_feedback`
    )) as Array<{
      totalVotes: number; upvotes: number; downvotes: number;
      uniqueVoters: number; sopsWithFeedback: number;
    }>;

    // Per-SOP breakdown (top helpful and least helpful)
    const perSop = (await rawQuery(
      `SELECT
         f.sopId,
         s.title as sopTitle,
         s.category as sopCategory,
         SUM(f.vote) as netVotes,
         SUM(CASE WHEN f.vote = 1 THEN 1 ELSE 0 END) as upvotes,
         SUM(CASE WHEN f.vote = -1 THEN 1 ELSE 0 END) as downvotes,
         COUNT(*) as totalVotes
       FROM sop_recommendation_feedback f
       LEFT JOIN sops s ON s.id = f.sopId
       GROUP BY f.sopId, s.title, s.category
       ORDER BY netVotes DESC`
    )) as Array<{
      sopId: number; sopTitle: string | null; sopCategory: string | null;
      netVotes: number; upvotes: number; downvotes: number; totalVotes: number;
    }>;

    // Recent feedback activity (last 20)
    const recentFeedback = (await rawQuery(
      `SELECT
         f.sopId,
         s.title as sopTitle,
         f.contextType,
         f.vote,
         f.createdAt
       FROM sop_recommendation_feedback f
       LEFT JOIN sops s ON s.id = f.sopId
       ORDER BY f.createdAt DESC
       LIMIT 20`
    )) as Array<{
      sopId: number; sopTitle: string | null;
      contextType: string; vote: number; createdAt: Date | string;
    }>;

    // Context type breakdown
    const contextBreakdown = (await rawQuery(
      `SELECT
         contextType,
         COUNT(*) as totalVotes,
         SUM(CASE WHEN vote = 1 THEN 1 ELSE 0 END) as upvotes,
         SUM(CASE WHEN vote = -1 THEN 1 ELSE 0 END) as downvotes
       FROM sop_recommendation_feedback
       GROUP BY contextType`
    )) as Array<{
      contextType: string; totalVotes: number; upvotes: number; downvotes: number;
    }>;

    const mostHelpful = perSop.filter(s => Number(s.netVotes) > 0).slice(0, 10);
    const leastHelpful = [...perSop].reverse().filter(s => Number(s.netVotes) < 0).slice(0, 10);

    return {
      totals: totals ?? { totalVotes: 0, upvotes: 0, downvotes: 0, uniqueVoters: 0, sopsWithFeedback: 0 },
      mostHelpful,
      leastHelpful,
      allSopFeedback: perSop,
      recentFeedback,
      contextBreakdown,
    };
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // SOP Usage Tracking
  // ═══════════════════════════════════════════════════════════════════════════

  /** Track an SOP view — called when user clicks "Open SOP" from recommendations, search, or browse */
  trackView: protectedProcedure
    .input(z.object({
      sopId: z.number(),
      source: z.enum(["recommendation", "search", "browse", "direct"]).default("direct"),
      contextType: z.string().optional(),
      contextId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await rawExecute(
        `INSERT INTO sop_views (sopId, userId, source, contextType, contextId) VALUES (?, ?, ?, ?, ?)`,
        [input.sopId, ctx.user!.id, input.source, input.contextType ?? null, input.contextId ?? null]
      );
      return { success: true };
    }),

  /** Get SOP usage statistics — most/least viewed, view sources, trending */
  getUsageStats: protectedProcedure.query(async () => {
    // Overall totals
    const [totals] = (await rawQuery(
      `SELECT
         COUNT(*) as totalViews,
         COUNT(DISTINCT sopId) as uniqueSopsViewed,
         COUNT(DISTINCT userId) as uniqueViewers
       FROM sop_views`
    )) as Array<{ totalViews: number; uniqueSopsViewed: number; uniqueViewers: number }>;

    // Most viewed SOPs (all time)
    const mostViewed = (await rawQuery(
      `SELECT sv.sopId, s.title as sopTitle, s.category, s.tags,
              COUNT(*) as viewCount,
              COUNT(DISTINCT sv.userId) as uniqueViewers
       FROM sop_views sv
       LEFT JOIN sops s ON sv.sopId = s.id
       GROUP BY sv.sopId, s.title, s.category, s.tags
       ORDER BY viewCount DESC
       LIMIT 15`
    )) as Array<{
      sopId: number; sopTitle: string | null; category: string | null;
      tags: string | null; viewCount: number; uniqueViewers: number;
    }>;

    // Views by source
    const bySource = (await rawQuery(
      `SELECT source, COUNT(*) as viewCount
       FROM sop_views
       GROUP BY source
       ORDER BY viewCount DESC`
    )) as Array<{ source: string; viewCount: number }>;

    // Trending SOPs (last 7 days)
    const trending = (await rawQuery(
      `SELECT sv.sopId, s.title as sopTitle, s.category,
              COUNT(*) as viewCount
       FROM sop_views sv
       LEFT JOIN sops s ON sv.sopId = s.id
       WHERE sv.createdAt >= DATE_SUB(NOW(), INTERVAL 7 DAY)
       GROUP BY sv.sopId, s.title, s.category
       ORDER BY viewCount DESC
       LIMIT 10`
    )) as Array<{
      sopId: number; sopTitle: string | null; category: string | null; viewCount: number;
    }>;

    // Never-viewed SOPs
    const neverViewed = (await rawQuery(
      `SELECT s.id as sopId, s.title as sopTitle, s.category, s.tags
       FROM sops s
       LEFT JOIN sop_views sv ON s.id = sv.sopId
       WHERE sv.id IS NULL
       ORDER BY s.title`
    )) as Array<{
      sopId: number; sopTitle: string | null; category: string | null; tags: string | null;
    }>;

    // Daily view counts (last 30 days)
    const dailyViews = (await rawQuery(
      `SELECT DATE(createdAt) as viewDate, COUNT(*) as viewCount
       FROM sop_views
       WHERE createdAt >= DATE_SUB(NOW(), INTERVAL 30 DAY)
       GROUP BY DATE(createdAt)
       ORDER BY viewDate`
    )) as Array<{ viewDate: string; viewCount: number }>;

    return {
      totals: totals ?? { totalViews: 0, uniqueSopsViewed: 0, uniqueViewers: 0 },
      mostViewed,
      bySource,
      trending,
      neverViewed,
      dailyViews,
    };
  }),

  // ═══════════════════════════════════════════════════════════════════════════
  // TAG GOVERNANCE
  // ═══════════════════════════════════════════════════════════════════════════

  getGovernanceReport: protectedProcedure
    .input(z.object({ minTags: z.number().min(1).max(20).default(3) }).optional())
    .query(async ({ input }) => {
      const minTags = input?.minTags ?? 3;
      const allSops = (await rawQuery(
        `SELECT id, title, category, tags, sopType FROM sops WHERE deletedAt IS NULL ORDER BY title`
      )) as Array<{ id: number; title: string; category: string | null; tags: string | null; sopType: string | null }>;

      const nonCompliant: Array<{
        id: number; title: string; category: string | null;
        sopType: string | null; tagCount: number; tags: string[];
      }> = [];
      const compliant: Array<{ id: number; tagCount: number }> = [];
      let totalTags = 0;
      let sopWithZeroTags = 0;

      for (const sop of allSops) {
        const tags = parseTags(sop.tags);
        totalTags += tags.length;
        if (tags.length === 0) sopWithZeroTags++;
        if (tags.length < minTags) {
          nonCompliant.push({
            id: sop.id, title: sop.title, category: sop.category,
            sopType: sop.sopType, tagCount: tags.length, tags,
          });
        } else {
          compliant.push({ id: sop.id, tagCount: tags.length });
        }
      }

      // Category breakdown
      const categoryMap = new Map<string, { total: number; nonCompliant: number }>();
      for (const sop of allSops) {
        const cat = sop.category || "Uncategorised";
        const entry = categoryMap.get(cat) || { total: 0, nonCompliant: 0 };
        entry.total++;
        const tags = parseTags(sop.tags);
        if (tags.length < minTags) entry.nonCompliant++;
        categoryMap.set(cat, entry);
      }

      const categoryBreakdown = Array.from(categoryMap.entries())
        .map(([category, stats]) => ({
          category,
          total: stats.total,
          nonCompliant: stats.nonCompliant,
          complianceRate: stats.total > 0 ? Math.round(((stats.total - stats.nonCompliant) / stats.total) * 100) : 100,
        }))
        .sort((a, b) => a.complianceRate - b.complianceRate);

      return {
        minTags,
        totalSops: allSops.length,
        compliantCount: compliant.length,
        nonCompliantCount: nonCompliant.length,
        complianceRate: allSops.length > 0 ? Math.round((compliant.length / allSops.length) * 100) : 100,
        avgTagsPerSop: allSops.length > 0 ? Math.round((totalTags / allSops.length) * 10) / 10 : 0,
        sopWithZeroTags,
        nonCompliant,
        categoryBreakdown,
      };
    }),

  // ── SOP Version History (enhanced) ──────────────────────────────────────────────
  // Uses existing sop_versions table (columns: sop_id, version, title, content, tags,
  // drive_url, owner, edited_by_id, edited_by_name, change_note, created_at,
  // + added: category, sopType, changeType)

  /** Get version history for a specific SOP */
  getSopHistory: protectedProcedure
    .input(z.object({ sopId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT id, sop_id, version, title, category, tags, sopType, changeType,
                change_note, edited_by_id, edited_by_name, created_at
         FROM sop_versions WHERE sop_id = ? ORDER BY created_at DESC`,
        [input.sopId]
      ) as any[];
      return rows.map((r: any) => ({
        id: r.id,
        sopId: r.sop_id,
        version: r.version,
        title: r.title,
        category: r.category,
        tags: r.tags,
        sopType: r.sopType,
        changeType: r.changeType || "updated",
        changeSummary: r.change_note,
        changedBy: r.edited_by_id,
        changedByName: r.edited_by_name,
        createdAt: typeof r.created_at === "number" ? new Date(r.created_at) : r.created_at,
      }));
    }),

  /** Get a specific version's full content for diff comparison */
  getSopVersion: protectedProcedure
    .input(z.object({ versionId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT id, sop_id, version, title, category, content, tags, sopType, changeType,
                change_note, edited_by_id, edited_by_name, created_at
         FROM sop_versions WHERE id = ?`,
        [input.versionId]
      ) as any[];
      if (rows.length === 0) throw new TRPCError({ code: "NOT_FOUND", message: "Version not found" });
      const r = rows[0];
      return {
        id: r.id,
        sopId: r.sop_id,
        version: r.version,
        title: r.title,
        category: r.category,
        content: r.content,
        tags: r.tags,
        sopType: r.sopType,
        changeType: r.changeType || "updated",
        changeSummary: r.change_note,
        changedBy: r.edited_by_id,
        changedByName: r.edited_by_name,
        createdAt: typeof r.created_at === "number" ? new Date(r.created_at) : r.created_at,
      };
    }),

  /** Compare two versions of an SOP */
  compareSopVersions: protectedProcedure
    .input(z.object({ versionIdA: z.number(), versionIdB: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        `SELECT id, sop_id, version, title, category, content, tags, sopType, changeType,
                change_note, edited_by_id, edited_by_name, created_at
         FROM sop_versions WHERE id IN (?, ?) ORDER BY created_at ASC`,
        [input.versionIdA, input.versionIdB]
      ) as any[];
      if (rows.length < 2) throw new TRPCError({ code: "NOT_FOUND", message: "One or both versions not found" });
      const [a, b] = rows;

      const diffs: { field: string; before: string; after: string }[] = [];
      for (const field of ["title", "category", "tags", "sopType"] as const) {
        const valA = (a[field] || "").toString();
        const valB = (b[field] || "").toString();
        if (valA !== valB) diffs.push({ field, before: valA, after: valB });
      }
      const contentChanged = (a.content || "") !== (b.content || "");

      return {
        versionA: { id: a.id, version: a.version, changeType: a.changeType || "updated", changedByName: a.edited_by_name, createdAt: typeof a.created_at === "number" ? new Date(a.created_at) : a.created_at },
        versionB: { id: b.id, version: b.version, changeType: b.changeType || "updated", changedByName: b.edited_by_name, createdAt: typeof b.created_at === "number" ? new Date(b.created_at) : b.created_at },
        diffs,
        contentChanged,
      };
    }),

  /** Get recent activity across all SOPs */
  getRecentSopChanges: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(100).default(50) }).optional())
    .query(async ({ input }) => {
      const limit = input?.limit ?? 50;
      const rows = await rawQuery(
        `SELECT v.id, v.sop_id, v.version, v.title, v.changeType, v.change_note, v.edited_by_name, v.created_at
         FROM sop_versions v ORDER BY v.created_at DESC LIMIT ?`,
        [limit]
      ) as any[];
      return rows.map((r: any) => ({
        id: r.id,
        sopId: r.sop_id,
        version: r.version,
        title: r.title,
        changeType: r.changeType || "updated",
        changeSummary: r.change_note,
        changedByName: r.edited_by_name,
        createdAt: typeof r.created_at === "number" ? new Date(r.created_at) : r.created_at,
      }));
    }),

  // ─── Tag Trend Analytics ─────────────────────────────────────────────────

  /**
   * getTagTrends — returns tag usage trend data from weekly snapshots.
   * Shows how tag usage has changed over time with growth/decline indicators.
   */
  getTagTrends: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(30),
      weeks: z.number().min(2).max(52).default(12),
    }))
    .query(async ({ input }) => {
      // Get all snapshots within the requested timeframe
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - input.weeks * 7);
      const cutoffStr = cutoffDate.toISOString().slice(0, 10);

      const snapshots = (await rawQuery(
        `SELECT snapshot_date, tag, sop_count 
         FROM tag_usage_snapshots 
         WHERE snapshot_date >= ? 
         ORDER BY snapshot_date ASC`,
        [cutoffStr]
      )) as Array<{ snapshot_date: string; tag: string; sop_count: number }>;

      if (snapshots.length === 0) {
        return { trends: [], dates: [], hasData: false };
      }

      // Collect unique dates and build per-tag time series
      const dates = [...new Set(snapshots.map(s => s.snapshot_date))].sort();
      const tagData: Record<string, Record<string, number>> = {};

      for (const s of snapshots) {
        if (!tagData[s.tag]) tagData[s.tag] = {};
        tagData[s.tag][s.snapshot_date] = s.sop_count;
      }

      // Calculate trends for each tag
      const trends = Object.entries(tagData).map(([tag, dateMap]) => {
        const values = dates.map(d => dateMap[d] || 0);
        const firstNonZero = values.find(v => v > 0) || 0;
        const latest = values[values.length - 1] || 0;
        const previous = values.length >= 2 ? values[values.length - 2] || 0 : 0;

        // Determine trend direction
        let direction: "growing" | "declining" | "stable" | "new" | "removed" = "stable";
        if (firstNonZero === 0 && latest > 0) {
          direction = "new";
        } else if (latest === 0 && previous > 0) {
          direction = "removed";
        } else if (latest > previous) {
          direction = "growing";
        } else if (latest < previous) {
          direction = "declining";
        }

        const changePercent = previous > 0
          ? Math.round(((latest - previous) / previous) * 100)
          : latest > 0 ? 100 : 0;

        return {
          tag,
          latest,
          previous,
          direction,
          changePercent,
          sparkline: values,
        };
      });

      // Sort by absolute change magnitude, take top N
      trends.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));

      return {
        trends: trends.slice(0, input.limit),
        dates,
        hasData: true,
      };
    }),
});
