import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";
import { logger } from "../logger";

// ─── Types ─────────────────────────────────────────────────────────────────
interface CaseEmbeddingRow {
  id: number;
  case_id: number;
  case_type: string;
  embedding_text: string;
  embedding_vector: string;
  was_escalated: number;
  escalation_level: string | null;
  outcome: string | null;
  severity: string | null;
  category: string | null;
  resolution_summary: string | null;
}

interface RagRecommendationRow {
  id: number;
  escalation_probability: number;
  recommended_action: string;
  confidence_score: number;
  similar_case_ids: string;
  reasoning: string;
  generated_at: number;
  analyst_override: number;
  override_reason: string | null;
}

interface StatsRow {
  total: number;
  escalated: number;
  overrides: number;
}

// ─── Cosine similarity ─────────────────────────────────────────────────────
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ─── Generate embedding via LLM ────────────────────────────────────────────
async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const response = await invokeLLM({
      messages: [
        {
          role: "system" as const,
          content:
            "You are an embedding generator. Given a case description, produce a JSON array of exactly 64 float values between -1 and 1 that semantically encode the text. Return ONLY the JSON array, no explanation.",
        },
        { role: "user" as const, content: `Encode this case: ${text.slice(0, 800)}` },
      ],
    });
    const raw = response.choices?.[0]?.message?.content;
    const content = typeof raw === "string" ? raw : "";
    const arr = JSON.parse(content.trim());
    if (Array.isArray(arr) && arr.length === 64) return arr as number[];
  } catch (e: any) { logger.warn({ err: e?.message ?? e }, "[non-critical]"); }
  // Fallback: deterministic pseudo-embedding
  return Array.from({ length: 64 }, (_, i) =>
    Math.sin(text.charCodeAt(i % text.length) * (i + 1)) * 0.5
  );
}

// ─── Build embedding text from case fields ─────────────────────────────────
function buildEmbeddingText(c: {
  title?: string;
  description?: string;
  severity?: string;
  category?: string;
  status?: string;
  resolutionSummary?: string;
}): string {
  return [
    c.title ?? "",
    c.description ?? "",
    `Severity: ${c.severity ?? "unknown"}`,
    `Category: ${c.category ?? "unknown"}`,
    `Status: ${c.status ?? "unknown"}`,
    c.resolutionSummary ? `Resolution: ${c.resolutionSummary}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

export const ragRecommenderRouter = router({
  // ── Index a case ──────────────────────────────────────────────────────
  indexCase: protectedProcedure
    .input(
      z.object({
        caseId: z.number(),
        caseType: z.string().default("case"),
        title: z.string().max(512),
        description: z.string().max(100000).optional(),
        severity: z.string().max(1024).optional(),
        category: z.string().max(1024).optional(),
        status: z.string().max(1024).optional(),
        outcome: z.string().max(1024).optional(),
        wasEscalated: z.boolean().default(false),
        escalationLevel: z.string().max(1024).optional(),
        resolutionSummary: z.string().max(1024).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const embeddingText = buildEmbeddingText(input);
      const vector = await generateEmbedding(embeddingText);
      const now = Date.now();

      const existing = await rawQuery<{ id: number }>(
        "SELECT id FROM case_embeddings WHERE case_id = ? AND case_type = ? LIMIT 1",
        [input.caseId, input.caseType]
      );

      if (existing.length > 0) {
        await rawExecute(
          `UPDATE case_embeddings SET
            embedding_text = ?, embedding_vector = ?, outcome = ?,
            was_escalated = ?, escalation_level = ?, resolution_summary = ?,
            severity = ?, category = ?, updated_at = ?
          WHERE case_id = ? AND case_type = ?`,
          [
            embeddingText, JSON.stringify(vector), input.outcome ?? null,
            input.wasEscalated ? 1 : 0, input.escalationLevel ?? null,
            input.resolutionSummary ?? null, input.severity ?? null,
            input.category ?? null, now, input.caseId, input.caseType,
          ]
        );
      } else {
        await rawExecute(
          `INSERT INTO case_embeddings
            (case_id, case_type, embedding_text, embedding_vector, outcome,
             was_escalated, escalation_level, resolution_summary, severity, category,
             created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            input.caseId, input.caseType, embeddingText, JSON.stringify(vector),
            input.outcome ?? null, input.wasEscalated ? 1 : 0,
            input.escalationLevel ?? null, input.resolutionSummary ?? null,
            input.severity ?? null, input.category ?? null, now, now,
          ]
        );
      }
      return { success: true };
    }),

  // ── Get recommendation ────────────────────────────────────────────────
  getRecommendation: protectedProcedure
    .input(
      z.object({
        caseId: z.number(),
        caseType: z.string().default("case"),
        title: z.string().max(512),
        description: z.string().max(100000).optional(),
        severity: z.string().max(1024).optional(),
        category: z.string().max(1024).optional(),
        forceRefresh: z.boolean().default(false),
      })
    )
    .query(async ({ input, ctx }) => {
      // Return cached if fresh (< 1 hour)
      if (!input.forceRefresh) {
        const cached = await rawQuery<RagRecommendationRow>(
          "SELECT * FROM rag_recommendations WHERE target_case_id = ? AND target_type = ? ORDER BY generated_at DESC LIMIT 1",
          [input.caseId, input.caseType]
        );
        if (cached.length > 0 && Date.now() - Number(cached[0].generated_at) < 3600000) {
          return {
            escalation_probability: Number(cached[0].escalation_probability),
            recommended_action: cached[0].recommended_action,
            confidence_score: Number(cached[0].confidence_score),
            similarCaseIds: JSON.parse(cached[0].similar_case_ids ?? "[]") as number[],
            reasoning: cached[0].reasoning,
            fromCache: true,
            noData: false,
          };
        }
      }

      // Generate embedding for target case
      const embeddingText = buildEmbeddingText({
        title: input.title,
        description: input.description,
        severity: input.severity,
        category: input.category,
      });
      const targetVector = await generateEmbedding(embeddingText);

      // Fetch historical embeddings
      const allEmbeddings = await rawQuery<CaseEmbeddingRow>(
        "SELECT * FROM case_embeddings WHERE NOT (case_id = ? AND case_type = ?) LIMIT 500",
        [input.caseId, input.caseType]
      );

      if (allEmbeddings.length === 0) {
        return {
          escalation_probability: 0,
          recommended_action: "Insufficient historical data. Index more resolved cases to improve accuracy.",
          confidence_score: 0,
          similarCaseIds: [] as number[],
          reasoning: "No historical cases in the embedding store.",
          fromCache: false,
          noData: true,
        };
      }

      // Score and rank
      const scored = allEmbeddings
        .map(e => {
          let vec: number[] = [];
          try { vec = JSON.parse(e.embedding_vector) as number[]; } catch (e: any) { logger.warn({ err: e?.message ?? e }, "[non-critical]"); }
          return { row: e, similarity: cosineSimilarity(targetVector, vec) };
        })
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 5);

      const escalatedCount = scored.filter(s => s.row.was_escalated).length;
      const escalationProbability = Math.round((escalatedCount / scored.length) * 100);
      const avgSimilarity = scored.reduce((sum, s) => sum + s.similarity, 0) / scored.length;
      const confidenceScore = Math.round(Math.min(avgSimilarity * 100, 95));

      const contextBlock = scored
        .map(
          (s, i) =>
            `Case ${i + 1} (similarity: ${(s.similarity * 100).toFixed(0)}%):
  - Description: ${s.row.embedding_text.slice(0, 200)}
  - Severity: ${s.row.severity ?? "unknown"} | Category: ${s.row.category ?? "unknown"}
  - Escalated: ${s.row.was_escalated ? `Yes (${s.row.escalation_level ?? "unknown level"})` : "No"}
  - Outcome: ${s.row.outcome ?? "unknown"}
  - Resolution: ${s.row.resolution_summary ?? "not recorded"}`
        )
        .join("\n\n");

      let recommendedAction = "Review case against standard escalation criteria.";
      let reasoning = "Based on pattern matching with historical cases.";

      try {
        const llmResponse = await invokeLLM({
          messages: [
            {
              role: "system" as const,
              content: `You are an expert intelligence analyst. Based on similar historical cases, provide a concise escalation recommendation. Be specific and actionable. Return JSON with keys: recommended_action (string, 2-3 sentences), reasoning (string, 1-2 sentences).`,
            },
            {
              role: "user" as const,
              content: `Current case: ${embeddingText}\n\nSimilar historical cases:\n${contextBlock}\n\nEscalation rate: ${escalationProbability}%\n\nProvide recommendation as JSON.`,
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "rag_recommendation",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  recommended_action: { type: "string" },
                  reasoning: { type: "string" },
                },
                required: ["recommended_action", "reasoning"],
                additionalProperties: false,
              },
            },
          },
        });
        const raw = llmResponse.choices?.[0]?.message?.content;
        const content = typeof raw === "string" ? raw : "{}";
        const parsed = JSON.parse(content) as { recommended_action: string; reasoning: string };
        recommendedAction = parsed.recommended_action ?? recommendedAction;
        reasoning = parsed.reasoning ?? reasoning;
      } catch (e: any) { logger.warn({ err: e?.message ?? e }, "[non-critical]"); }

      const similarCaseIds = scored.map(s => s.row.case_id);
      const now = Date.now();

      await rawExecute(
        `INSERT INTO rag_recommendations
          (target_case_id, target_type, escalation_probability, recommended_action,
           confidence_score, similar_case_ids, reasoning, generated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.caseId, input.caseType, escalationProbability, recommendedAction,
          confidenceScore, JSON.stringify(similarCaseIds), reasoning, now,
        ]
      );

      return {
        escalation_probability: escalationProbability,
        recommended_action: recommendedAction,
        confidence_score: confidenceScore,
        similarCaseIds,
        reasoning,
        fromCache: false,
        noData: false,
      };
    }),

  // ── Override a recommendation ──────────────────────────────────────────
  overrideRecommendation: protectedProcedure
    .input(
      z.object({
        caseId: z.number(),
        caseType: z.string().default("case"),
        overrideReason: z.string().max(1024),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE rag_recommendations SET analyst_override = 1, override_reason = ?
         WHERE target_case_id = ? AND target_type = ?
         ORDER BY generated_at DESC LIMIT 1`,
        [input.overrideReason, input.caseId, input.caseType]
      );
      return { success: true };
    }),

  // ── Stats ──────────────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async () => {
    const stats = await rawQuery<StatsRow>(
      `SELECT
        (SELECT COUNT(*) FROM case_embeddings) AS total,
        (SELECT COUNT(*) FROM case_embeddings WHERE was_escalated = 1) AS escalated,
        (SELECT COUNT(*) FROM rag_recommendations WHERE analyst_override = 1) AS overrides`
    );
    const row = stats[0];
    return {
      total: Number(row?.total ?? 0),
      escalated: Number(row?.escalated ?? 0),
      overrides: Number(row?.overrides ?? 0),
    };
  }),
});
