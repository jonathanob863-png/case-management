import { logger } from "../logger";
/**
 * AI Discipline Router
 *
 * Exposes the Karpathy-inspired AI discipline framework analytics
 * and configuration to the frontend.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import {
  ensureAiDisciplineTables,
  getDisciplineStats,
  disciplinedLLM,
  parseReasoningTrace,
  DISCIPLINE_SYSTEM_PROMPT,
} from "../services/aiDiscipline";

// Ensure tables on import
ensureAiDisciplineTables().catch((e: any) => logger.error(e));

export const aiDisciplineRouter = router({
  // Get discipline analytics dashboard
  getStats: protectedProcedure.query(async () => {
    return getDisciplineStats();
  }),

  // Get recent discipline logs
  getRecentLogs: protectedProcedure
    .input(z.object({
      limit: z.number().default(50),
      feature: z.string().optional(),
      confidence: z.enum(["HIGH", "MEDIUM", "LOW", "UNKNOWN", "all"]).default("all"),
    }))
    .query(async ({ input }) => {
      let sql = "SELECT * FROM ai_discipline_logs WHERE 1=1";
      const params: any[] = [];
      if (input.feature) {
        sql += " AND feature = ?";
        params.push(input.feature);
      }
      if (input.confidence !== "all") {
        sql += " AND confidence = ?";
        params.push(input.confidence);
      }
      sql += " ORDER BY createdAt DESC LIMIT ?";
      params.push(input.limit);
      return rawQuery(sql, params);
    }),

  // Get the discipline system prompt (for display/reference)
  getSystemPrompt: protectedProcedure.query(async () => {
    return { prompt: DISCIPLINE_SYSTEM_PROMPT };
  }),

  // Test the discipline framework with a sample prompt
  testDiscipline: protectedProcedure
    .input(z.object({
      prompt: z.string().min(5),
      context: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const result = await disciplinedLLM({
        feature: "discipline_test",
        userPrompt: input.prompt,
        systemContext: input.context,
        userId: ctx.user.openId,
        userName: ctx.user.name || "Unknown",
      });
      return {
        content: result.content,
        trace: result.trace,
      };
    }),

  // Get confidence distribution over time
  getConfidenceTrend: protectedProcedure
    .input(z.object({ days: z.number().default(30) }))
    .query(async ({ input }) => {
      const since = Date.now() - input.days * 86400000;
      return rawQuery(
        `SELECT DATE(FROM_UNIXTIME(createdAt / 1000)) as day,
                COUNT(*) as total,
                SUM(confidence = 'HIGH') as high,
                SUM(confidence = 'MEDIUM') as medium,
                SUM(confidence = 'LOW') as low
         FROM ai_discipline_logs WHERE createdAt > ?
         GROUP BY day ORDER BY day`,
        [since]
      );
    }),

  // Get feature-level discipline scores
  getFeatureScores: protectedProcedure.query(async () => {
    return rawQuery(
      `SELECT feature,
              COUNT(*) as totalCalls,
              ROUND(AVG(assumptionCount), 1) as avgAssumptions,
              ROUND(SUM(confidence = 'HIGH') / COUNT(*) * 100, 1) as highConfPct,
              ROUND(SUM(hasVerification = 1) / COUNT(*) * 100, 1) as verificationPct,
              ROUND(AVG(durationMs)) as avgDurationMs
       FROM ai_discipline_logs
       GROUP BY feature
       ORDER BY totalCalls DESC`
    );
  }),
});
