/**
 * AI Analyst Router
 * Powers the Virtual AI Analyst suite: AI-L1 (triage), AI-L2 (investigation), AI-L3 (advisory)
 */
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";
import { logger } from "../logger";

// ── Helper: log a decision ────────────────────────────────────────────────────
async function logDecision(params: {
  caseId: number;
  tier: "L1" | "L2" | "L3";
  decisionType: string;
  verdict?: string;
  confidence?: number;
  reasoning: string;
  killChainStage?: string;
  recommendedAction?: string;
  mitreTechniques?: string[];
  blastRadius?: string;
  soarActions?: string[];
  status?: string;
}) {
  const result = await rawExecute(
    `INSERT INTO ai_decisions (caseId, tier, decisionType, verdict, confidence, reasoning,
      killChainStage, recommendedAction, mitreTechniques, blastRadius, soarActions, status)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      params.caseId, params.tier, params.decisionType,
      params.verdict ?? null, params.confidence ?? null, params.reasoning,
      params.killChainStage ?? null, params.recommendedAction ?? null,
      params.mitreTechniques ? JSON.stringify(params.mitreTechniques) : null,
      params.blastRadius ?? null,
      params.soarActions ? JSON.stringify(params.soarActions) : null,
      params.status ?? "executed",
    ]
  );
  await rawExecute(
    `UPDATE ai_analysts SET totalDecisions = totalDecisions + 1 WHERE tier = ?`,
    [params.tier]
  );
  return result.insertId;
}

// ── Helper: post a comment to a case ─────────────────────────────────────────
async function postCaseComment(caseId: number, authorId: string, authorName: string, content: string) {
  // Try the schema used by the CMS case_comments table
  try {
    await rawExecute(
      `INSERT INTO case_comments (caseId, authorId, authorName, authorRole, content, isAiGenerated, createdAt)
       VALUES (?, ?, ?, 'AI Analyst', ?, 1, NOW())`,
      [caseId, authorId, authorName, content]
    );
  } catch {
    try {
      await rawExecute(
        `INSERT INTO case_comments (caseId, userId, userName, comment, createdAt)
         VALUES (?, ?, ?, ?, NOW())`,
        [caseId, authorId, authorName, content]
      );
    } catch {
      // Silently continue — comment table schema may differ
    }
  }
}

// ── Router ────────────────────────────────────────────────────────────────────
export const aiAnalystsRouter = router({

  // ─── Get AI analyst profiles ──────────────────────────────────────────────
  getProfiles: protectedProcedure.query(async () => {
    try {
      const rows = await rawQuery(
        `SELECT a.*,
          (SELECT COUNT(*) FROM ai_decisions d WHERE d.tier = a.tier AND d.status = 'overridden') as overrideCount,
          ROUND(
            (SELECT COUNT(*) FROM ai_decisions d WHERE d.tier = a.tier AND d.status = 'overridden') /
            NULLIF((SELECT COUNT(*) FROM ai_decisions d2 WHERE d2.tier = a.tier), 0) * 100, 1
          ) as overrideRate
         FROM ai_analysts a ORDER BY a.tier`
      );
      return rows;
    } catch {
      return [];
    }
  }),

  // ─── Get decisions ────────────────────────────────────────────────────────
  getDecisions: protectedProcedure
    .input(z.object({
      caseId: z.number().optional(),
      tier: z.enum(["L1", "L2", "L3"]).optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input, ctx }) => {
      try {
        const conditions: string[] = [];
        const vals: any[] = [];
        if (input.caseId) { conditions.push("d.caseId = ?"); vals.push(input.caseId); }
        if (input.tier) { conditions.push("d.tier = ?"); vals.push(input.tier); }
        const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        const rows = await rawQuery(
          `SELECT d.*, c.title as caseTitle, c.priority as casePriority
           FROM ai_decisions d
           LEFT JOIN cases c ON c.id = d.caseId
           ${where}
           ORDER BY d.createdAt DESC LIMIT ?`,
          [...vals, input.limit]
        );
        return rows;
      } catch {
        return [];
      }
    }),

  // ─── Dashboard stats ──────────────────────────────────────────────────────
  getDashboardStats: protectedProcedure.query(async () => {
    try {
      const rows = await rawQuery(
        `SELECT
          COUNT(*) as totalDecisions,
          SUM(status = 'executed') as executedDecisions,
          SUM(status = 'overridden') as overriddenDecisions,
          SUM(decisionType = 'close_fp') as fpClosures,
          SUM(decisionType = 'escalate') as escalations,
          ROUND(SUM(status = 'overridden') / NULLIF(COUNT(*), 0) * 100, 1) as overallOverrideRate
         FROM ai_decisions`
      );
      return rows[0] ?? {
        totalDecisions: 0, executedDecisions: 0, overriddenDecisions: 0,
        fpClosures: 0, escalations: 0, overallOverrideRate: 0,
      };
    } catch {
      return {
        totalDecisions: 0, executedDecisions: 0, overriddenDecisions: 0,
        fpClosures: 0, escalations: 0, overallOverrideRate: 0,
      };
    }
  }),

  // ─── AI-L1: Triage ────────────────────────────────────────────────────────
  triageCase: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseTitle: z.string().max(512),
      caseDescription: z.string().max(100000),
      casePriority: z.string().max(1024),
      caseType: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const prompt = `You are AI-L1, an autonomous L1 Triage Analyst in a Security Operations Centre.

Analyse the following security case and provide a structured triage assessment:

Case Title: ${input.caseTitle}
Priority: ${input.casePriority}
Type: ${input.caseType ?? "Unknown"}
Description: ${input.caseDescription}

Respond with a JSON object containing:
{
  "verdict": "true_positive" | "false_positive" | "inconclusive",
  "confidence": <integer 0-100>,
  "killChainStage": <MITRE ATT&CK kill chain stage or "N/A">,
  "reasoning": <2-3 sentence explanation of your verdict>,
  "recommendedAction": "escalate_to_l2" | "close_fp" | "handoff_to_human" | "monitor",
  "priority": "critical" | "high" | "medium" | "low" | "info",
  "iocsSummary": <brief summary of indicators of compromise, or "None identified">
}`;

      let aiResponse: any;
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are AI-L1, a precise security triage analyst. Always respond with valid JSON only." },
            { role: "user", content: prompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "triage_result",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  verdict: { type: "string", enum: ["true_positive", "false_positive", "inconclusive"] },
                  confidence: { type: "integer" },
                  killChainStage: { type: "string" },
                  reasoning: { type: "string" },
                  recommendedAction: { type: "string", enum: ["escalate_to_l2", "close_fp", "handoff_to_human", "monitor"] },
                  priority: { type: "string", enum: ["critical", "high", "medium", "low", "info"] },
                  iocsSummary: { type: "string" },
                },
                required: ["verdict", "confidence", "killChainStage", "reasoning", "recommendedAction", "priority", "iocsSummary"],
                additionalProperties: false,
              },
            },
          } as any,
        });
        aiResponse = JSON.parse(response.choices[0].message.content as string);
      } catch {
        aiResponse = {
          verdict: "inconclusive", confidence: 0, killChainStage: "Unknown",
          reasoning: "AI triage engine encountered an error. Handing off to human L1 analyst.",
          recommendedAction: "handoff_to_human", priority: input.casePriority, iocsSummary: "Unable to assess",
        };
      }

      const fpThreshold = 85;
      const tpThreshold = 70;
      let finalAction = aiResponse.recommendedAction;
      let status = "executed";

      if (aiResponse.verdict === "false_positive" && aiResponse.confidence >= fpThreshold) {
        finalAction = "close_fp";
        try { await rawExecute(`UPDATE cases SET status = 'closed', updatedAt = NOW() WHERE id = ?`, [input.caseId]); } catch (e: any) { logger.warn({ err: e?.message ?? e }, "[non-critical]"); }
      } else if (aiResponse.verdict === "true_positive" && aiResponse.confidence >= tpThreshold) {
        finalAction = "escalate_to_l2";
        try { await rawExecute(`UPDATE cases SET priority = ?, updatedAt = NOW() WHERE id = ?`, [aiResponse.priority, input.caseId]); } catch (e: any) { logger.warn({ err: e?.message ?? e }, "[non-critical]"); }
      } else {
        finalAction = "handoff_to_human";
        status = "pending";
      }

      const commentText = `**[AI-L1 TRIAGE ANALYSIS]**\n\n**Verdict:** ${aiResponse.verdict.replace(/_/g, " ").toUpperCase()} (${aiResponse.confidence}% confidence)\n**Kill Chain Stage:** ${aiResponse.killChainStage}\n**Priority Assessment:** ${aiResponse.priority.toUpperCase()}\n\n**Reasoning:** ${aiResponse.reasoning}\n\n**IOCs:** ${aiResponse.iocsSummary}\n\n**Action Taken:** ${finalAction.replace(/_/g, " ").toUpperCase()}\n\n---\n*AI-L1 Triage Analyst · Autonomous decision · Override available*`;

      await postCaseComment(input.caseId, "ai-l1", "AI-L1 Triage Analyst", commentText);

      const decisionId = await logDecision({
        caseId: input.caseId, tier: "L1",
        decisionType: finalAction === "close_fp" ? "close_fp" : finalAction === "escalate_to_l2" ? "escalate" : "handoff",
        verdict: aiResponse.verdict, confidence: aiResponse.confidence,
        reasoning: aiResponse.reasoning, killChainStage: aiResponse.killChainStage,
        recommendedAction: finalAction, status,
      });

      return { decisionId, verdict: aiResponse.verdict, confidence: aiResponse.confidence, action: finalAction, reasoning: aiResponse.reasoning, killChainStage: aiResponse.killChainStage, priority: aiResponse.priority, comment: commentText };
    }),

  // ─── AI-L2: Investigate ───────────────────────────────────────────────────
  investigateCase: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseTitle: z.string().max(512),
      caseDescription: z.string().max(100000),
      l1Summary: z.string().max(100000).optional(),
      l1Confidence: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const prompt = `You are AI-L2, a semi-autonomous L2 Investigation Analyst in a Security Operations Centre.

Case Title: ${input.caseTitle}
Description: ${input.caseDescription}
${input.l1Summary ? `AI-L1 Summary: ${input.l1Summary}` : ""}
${input.l1Confidence ? `AI-L1 Confidence: ${input.l1Confidence}%` : ""}

Respond with JSON:
{
  "rootCauseHypothesis": <primary hypothesis>,
  "blastRadius": "contained" | "limited" | "significant" | "severe",
  "affectedEntities": [<entity types>],
  "mitreTechniques": [<MITRE ATT&CK technique IDs>],
  "killChainCoverage": <e.g. "34%">,
  "likelyNextStages": [<predicted stages>],
  "investigationReport": <3-4 paragraph report>,
  "soarRecommendations": [<SOAR actions>],
  "containmentActions": [<immediate steps>],
  "escalateToL3": <boolean>,
  "confidence": <integer 0-100>
}`;

      let aiResponse: any;
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are AI-L2, a precise security investigation analyst. Always respond with valid JSON only." },
            { role: "user", content: prompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "investigation_result",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  rootCauseHypothesis: { type: "string" },
                  blastRadius: { type: "string", enum: ["contained", "limited", "significant", "severe"] },
                  affectedEntities: { type: "array", items: { type: "string" } },
                  mitreTechniques: { type: "array", items: { type: "string" } },
                  killChainCoverage: { type: "string" },
                  likelyNextStages: { type: "array", items: { type: "string" } },
                  investigationReport: { type: "string" },
                  soarRecommendations: { type: "array", items: { type: "string" } },
                  containmentActions: { type: "array", items: { type: "string" } },
                  escalateToL3: { type: "boolean" },
                  confidence: { type: "integer" },
                },
                required: ["rootCauseHypothesis","blastRadius","affectedEntities","mitreTechniques","killChainCoverage","likelyNextStages","investigationReport","soarRecommendations","containmentActions","escalateToL3","confidence"],
                additionalProperties: false,
              },
            },
          } as any,
        });
        aiResponse = JSON.parse(response.choices[0].message.content as string);
      } catch {
        aiResponse = { rootCauseHypothesis: "AI engine error.", blastRadius: "limited", affectedEntities: [], mitreTechniques: [], killChainCoverage: "Unknown", likelyNextStages: [], investigationReport: "AI-L2 engine error. Escalating to human L2.", soarRecommendations: [], containmentActions: ["Escalate to human L2 analyst"], escalateToL3: false, confidence: 0 };
      }

      const commentText = `**[AI-L2 INVESTIGATION REPORT]**\n\n**Root Cause:** ${aiResponse.rootCauseHypothesis}\n**Blast Radius:** ${aiResponse.blastRadius.toUpperCase()}\n**Kill Chain Coverage:** ${aiResponse.killChainCoverage}\n**Confidence:** ${aiResponse.confidence}%\n\n**MITRE Techniques:**\n${aiResponse.mitreTechniques.map((t: string) => `• ${t}`).join("\n")}\n\n**Investigation Report:**\n${aiResponse.investigationReport}\n\n**SOAR Recommendations:**\n${aiResponse.soarRecommendations.map((r: string) => `• ${r}`).join("\n")}\n\n**Containment:**\n${aiResponse.containmentActions.map((a: string) => `• ${a}`).join("\n")}\n\n---\n*AI-L2 Investigation Analyst · Semi-autonomous · Override available*`;

      await postCaseComment(input.caseId, "ai-l2", "AI-L2 Investigation Analyst", commentText);

      const decisionId = await logDecision({
        caseId: input.caseId, tier: "L2", decisionType: "investigate",
        confidence: aiResponse.confidence, reasoning: aiResponse.rootCauseHypothesis,
        blastRadius: aiResponse.blastRadius, mitreTechniques: aiResponse.mitreTechniques,
        soarActions: aiResponse.soarRecommendations, status: "executed",
      });

      return { decisionId, ...aiResponse, comment: commentText };
    }),

  // ─── AI-L3: Advisory ──────────────────────────────────────────────────────
  advisoryAnalysis: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseTitle: z.string().max(512),
      caseDescription: z.string().max(100000),
      l2Report: z.string().max(100000).optional(),
      mitreTechniques: z.array(z.string().max(512)).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const prompt = `You are AI-L3, an advisory-only L3 Threat Hunter. You NEVER take direct action.

Case: ${input.caseTitle}
Description: ${input.caseDescription}
${input.l2Report ? `L2 Report: ${input.l2Report}` : ""}
${input.mitreTechniques?.length ? `MITRE Techniques: ${input.mitreTechniques.join(", ")}` : ""}

Respond with JSON:
{
  "huntingHypotheses": [<3-5 hypotheses>],
  "mitreAnalysis": <coverage analysis>,
  "investigationPivots": [<search pivots>],
  "attributionIndicators": [<attribution clues>],
  "longTermRisks": <long-term risk assessment>,
  "huntingQueries": [<detection queries>],
  "advisory": <2-3 paragraph advisory>
}`;

      let aiResponse: any;
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are AI-L3, an advisory threat hunting analyst. Always respond with valid JSON only." },
            { role: "user", content: prompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "advisory_result",
              strict: true,
              schema: {
                type: "object",
                properties: {
                  huntingHypotheses: { type: "array", items: { type: "string" } },
                  mitreAnalysis: { type: "string" },
                  investigationPivots: { type: "array", items: { type: "string" } },
                  attributionIndicators: { type: "array", items: { type: "string" } },
                  longTermRisks: { type: "string" },
                  huntingQueries: { type: "array", items: { type: "string" } },
                  advisory: { type: "string" },
                },
                required: ["huntingHypotheses","mitreAnalysis","investigationPivots","attributionIndicators","longTermRisks","huntingQueries","advisory"],
                additionalProperties: false,
              },
            },
          } as any,
        });
        aiResponse = JSON.parse(response.choices[0].message.content as string);
      } catch {
        aiResponse = { huntingHypotheses: ["AI engine error."], mitreAnalysis: "Unable to analyse.", investigationPivots: [], attributionIndicators: [], longTermRisks: "Unable to assess.", huntingQueries: [], advisory: "AI-L3 engine error. Human L3 analyst should conduct manual threat hunting." };
      }

      const commentText = `**[AI-L3 THREAT HUNTING ADVISORY]** ⚠️ *ADVISORY ONLY — NO ACTIONS TAKEN*\n\n**MITRE Analysis:**\n${aiResponse.mitreAnalysis}\n\n**Hunting Hypotheses:**\n${aiResponse.huntingHypotheses.map((h: string, i: number) => `${i + 1}. ${h}`).join("\n")}\n\n**Investigation Pivots:**\n${aiResponse.investigationPivots.map((p: string) => `• ${p}`).join("\n")}\n\n**Advisory:**\n${aiResponse.advisory}\n\n---\n*AI-L3 Threat Hunter · ADVISORY ONLY · No actions taken*`;

      await postCaseComment(input.caseId, "ai-l3", "AI-L3 Threat Hunter", commentText);

      const decisionId = await logDecision({
        caseId: input.caseId, tier: "L3", decisionType: "advisory",
        reasoning: aiResponse.advisory, mitreTechniques: aiResponse.huntingHypotheses, status: "executed",
      });

      return { decisionId, ...aiResponse, comment: commentText };
    }),

  // ─── Override a decision ──────────────────────────────────────────────────
  overrideDecision: protectedProcedure
    .input(z.object({
      decisionId: z.number(),
      correctedVerdict: z.string().max(1024),
      reason: z.string().min(10),
    }))
    .mutation(async ({ ctx, input }) => {
      const rows = await rawQueryScoped(`SELECT * FROM ai_decisions WHERE id = ?`, [input.decisionId], ctx.user!.tenantId ?? 1);
      const decision = rows[0];
      if (!decision) throw new TRPCError({ code: "NOT_FOUND", message: "Decision not found" });

      await rawExecute(
        `INSERT INTO ai_decision_overrides (decisionId, analystId, analystName, originalVerdict, correctedVerdict, reason)
         VALUES (?,?,?,?,?,?)`,
        [input.decisionId, ctx.user.id, ctx.user.name ?? ctx.user.email, decision.verdict, input.correctedVerdict, input.reason]
      );
      await rawExecute(
        `UPDATE ai_decisions SET status = 'overridden', overriddenBy = ?, overrideReason = ?, overriddenAt = NOW() WHERE id = ?`,
        [ctx.user.name ?? ctx.user.email, input.reason, input.decisionId]
      );
      await rawExecute(
        `UPDATE ai_analysts SET totalOverrides = totalOverrides + 1 WHERE tier = ?`,
        [decision.tier]
      );
      return { success: true };
    }),
});
