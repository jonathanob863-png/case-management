/**
 * AI Analyst Router
 * Powers the Virtual AI Analyst suite: AI-L1 (triage), AI-L2 (investigation), AI-L3 (advisory)
 * Each AI analyst is a real user-like account in the system with its own decision log and override tracking.
 */
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import { invokeLLM } from "../_core/llm";

// ── Helpers ──────────────────────────────────────────────────────────────────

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
  const db = getDb();
  const [result] = await (db as any).execute(
    `INSERT INTO ai_decisions (caseId, tier, decisionType, verdict, confidence, reasoning, killChainStage, recommendedAction, mitreTechniques, blastRadius, soarActions, status)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      params.caseId, params.tier, params.decisionType,
      params.verdict || null, params.confidence || null, params.reasoning,
      params.killChainStage || null, params.recommendedAction || null,
      params.mitreTechniques ? JSON.stringify(params.mitreTechniques) : null,
      params.blastRadius || null,
      params.soarActions ? JSON.stringify(params.soarActions) : null,
      params.status || "executed",
    ]
  ) as [any, any];

  // Update analyst decision count
  await (db as any).execute(
    `UPDATE ai_analysts SET totalDecisions = totalDecisions + 1 WHERE tier = ?`,
    [params.tier]
  );

  return result.insertId;
}

// ── Router ────────────────────────────────────────────────────────────────────

export const aiAnalystsRouter = router({

  // ─── Get all AI analyst profiles ─────────────────────────────────────────
  getProfiles: protectedProcedure.query(async () => {
    const db = getDb();
    const [rows] = await (db as any).execute(
      `SELECT a.*,
        (SELECT COUNT(*) FROM ai_decisions d WHERE d.tier = a.tier AND d.status = 'overridden') as overrideCount,
        ROUND(
          (SELECT COUNT(*) FROM ai_decisions d WHERE d.tier = a.tier AND d.status = 'overridden') /
          NULLIF((SELECT COUNT(*) FROM ai_decisions d2 WHERE d2.tier = a.tier), 0) * 100, 1
        ) as overrideRate
       FROM ai_analysts a ORDER BY a.tier`
    ) as [any[], any];
    return rows;
  }),

  // ─── Get recent decisions ─────────────────────────────────────────────────
  getDecisions: protectedProcedure
    .input(z.object({
      caseId: z.number().optional(),
      tier: z.enum(["L1", "L2", "L3"]).optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ input }) => {
      const db = getDb();
      const conditions: string[] = [];
      const vals: any[] = [];
      if (input.caseId) { conditions.push("d.caseId = ?"); vals.push(input.caseId); }
      if (input.tier) { conditions.push("d.tier = ?"); vals.push(input.tier); }
      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const [rows] = await (db as any).execute(
        `SELECT d.*, c.title as caseTitle, c.priority as casePriority
         FROM ai_decisions d
         LEFT JOIN cases c ON c.id = d.caseId
         ${where}
         ORDER BY d.createdAt DESC LIMIT ?`,
        [...vals, input.limit]
      ) as [any[], any];
      return rows;
    }),

  // ─── AI-L1: Triage a case ────────────────────────────────────────────────
  triageCase: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseTitle: z.string(),
      caseDescription: z.string(),
      casePriority: z.string(),
      caseType: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = getDb();

      // Check tenant AI config (default: enabled)
      const prompt = `You are AI-L1, an autonomous L1 Triage Analyst in a Security Operations Centre.

Analyse the following security case and provide a structured triage assessment:

Case Title: ${input.caseTitle}
Priority: ${input.casePriority}
Type: ${input.caseType || "Unknown"}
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
          verdict: "inconclusive",
          confidence: 0,
          killChainStage: "Unknown",
          reasoning: "AI triage engine encountered an error. Handing off to human L1 analyst.",
          recommendedAction: "handoff_to_human",
          priority: input.casePriority,
          iocsSummary: "Unable to assess",
        };
      }

      // Determine action based on confidence thresholds
      const fpThreshold = 85; // default — in production, read from tenant_ai_config
      const tpThreshold = 70;

      let finalAction = aiResponse.recommendedAction;
      let status = "executed";

      if (aiResponse.verdict === "false_positive" && aiResponse.confidence >= fpThreshold) {
        finalAction = "close_fp";
        // Auto-close the case
        await (db as any).execute(
          `UPDATE cases SET status = 'closed', updatedAt = NOW() WHERE id = ?`,
          [input.caseId]
        );
      } else if (aiResponse.verdict === "true_positive" && aiResponse.confidence >= tpThreshold) {
        finalAction = "escalate_to_l2";
        // Update case to escalated status
        await (db as any).execute(
          `UPDATE cases SET priority = ?, updatedAt = NOW() WHERE id = ?`,
          [aiResponse.priority, input.caseId]
        );
      } else {
        finalAction = "handoff_to_human";
        status = "pending";
      }

      // Build the structured comment (visible in case thread)
      const commentText = `**[AI-L1 TRIAGE ANALYSIS]**

**Verdict:** ${aiResponse.verdict.replace(/_/g, " ").toUpperCase()} (${aiResponse.confidence}% confidence)
**Kill Chain Stage:** ${aiResponse.killChainStage}
**Priority Assessment:** ${aiResponse.priority.toUpperCase()}

**Reasoning:** ${aiResponse.reasoning}

**IOCs:** ${aiResponse.iocsSummary}

**Action Taken:** ${finalAction.replace(/_/g, " ").toUpperCase()}

---
*AI-L1 Triage Analyst · Autonomous decision · Override available*`;

      // Post comment to case
      try {
        await (db as any).execute(
          `INSERT INTO case_comments (caseId, authorId, authorName, authorRole, content, isAiGenerated, createdAt)
           VALUES (?, 'ai-l1', 'AI-L1 Triage Analyst', 'L1 Analyst', ?, 1, NOW())`,
          [input.caseId, commentText]
        );
      } catch {
        // case_comments table may have different schema — try alternate
        try {
          await (db as any).execute(
            `INSERT INTO case_comments (caseId, userId, userName, comment, createdAt)
             VALUES (?, 'ai-l1', 'AI-L1 Triage Analyst', ?, NOW())`,
            [input.caseId, commentText]
          );
        } catch {
          // Silently continue if comments table doesn't exist
        }
      }

      // Log the decision
      const decisionId = await logDecision({
        caseId: input.caseId,
        tier: "L1",
        decisionType: finalAction === "close_fp" ? "close_fp" : finalAction === "escalate_to_l2" ? "escalate" : "handoff",
        verdict: aiResponse.verdict,
        confidence: aiResponse.confidence,
        reasoning: aiResponse.reasoning,
        killChainStage: aiResponse.killChainStage,
        recommendedAction: finalAction,
        status,
      });

      return {
        decisionId,
        verdict: aiResponse.verdict,
        confidence: aiResponse.confidence,
        action: finalAction,
        reasoning: aiResponse.reasoning,
        killChainStage: aiResponse.killChainStage,
        priority: aiResponse.priority,
        comment: commentText,
      };
    }),

  // ─── AI-L2: Investigate a case ───────────────────────────────────────────
  investigateCase: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseTitle: z.string(),
      caseDescription: z.string(),
      l1Summary: z.string().optional(),
      l1Confidence: z.number().optional(),
    }))
    .mutation(async ({ input }) => {
      const prompt = `You are AI-L2, a semi-autonomous L2 Investigation Analyst in a Security Operations Centre.

You have received an escalation from AI-L1 with the following context:

Case Title: ${input.caseTitle}
Description: ${input.caseDescription}
${input.l1Summary ? `AI-L1 Triage Summary: ${input.l1Summary}` : ""}
${input.l1Confidence ? `AI-L1 Confidence: ${input.l1Confidence}%` : ""}

Conduct a deep-dive investigation and provide a structured analysis. Respond with JSON:
{
  "rootCauseHypothesis": <primary hypothesis about root cause>,
  "blastRadius": "contained" | "limited" | "significant" | "severe",
  "affectedEntities": [<list of entity types potentially affected>],
  "mitreTechniques": [<list of MITRE ATT&CK technique IDs and names>],
  "killChainCoverage": <percentage of kill chain observed, e.g. "34%">,
  "likelyNextStages": [<predicted next kill chain stages>],
  "investigationReport": <structured 3-4 paragraph investigation report>,
  "soarRecommendations": [<list of recommended SOAR actions, mark each as "auto" or "requires_approval">],
  "containmentActions": [<immediate containment steps recommended>],
  "escalateToL3": <boolean — true only if critical severity>,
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
                required: ["rootCauseHypothesis", "blastRadius", "affectedEntities", "mitreTechniques", "killChainCoverage", "likelyNextStages", "investigationReport", "soarRecommendations", "containmentActions", "escalateToL3", "confidence"],
                additionalProperties: false,
              },
            },
          } as any,
        });
        aiResponse = JSON.parse(response.choices[0].message.content as string);
      } catch {
        aiResponse = {
          rootCauseHypothesis: "Unable to determine — AI investigation engine error.",
          blastRadius: "limited",
          affectedEntities: ["Unknown"],
          mitreTechniques: [],
          killChainCoverage: "Unknown",
          likelyNextStages: [],
          investigationReport: "AI-L2 investigation engine encountered an error. Escalating to human L2 analyst for manual investigation.",
          soarRecommendations: [],
          containmentActions: ["Escalate to human L2 analyst immediately"],
          escalateToL3: false,
          confidence: 0,
        };
      }

      const commentText = `**[AI-L2 INVESTIGATION REPORT]**

**Root Cause Hypothesis:** ${aiResponse.rootCauseHypothesis}
**Blast Radius:** ${aiResponse.blastRadius.toUpperCase()}
**Kill Chain Coverage:** ${aiResponse.killChainCoverage} observed
**Confidence:** ${aiResponse.confidence}%

**MITRE ATT&CK Techniques:**
${aiResponse.mitreTechniques.map((t: string) => `• ${t}`).join("\n")}

**Likely Next Stages:** ${aiResponse.likelyNextStages.join(", ")}

---
**Investigation Report:**
${aiResponse.investigationReport}

---
**SOAR Recommendations:**
${aiResponse.soarRecommendations.map((r: string) => `• ${r}`).join("\n")}

**Immediate Containment:**
${aiResponse.containmentActions.map((a: string) => `• ${a}`).join("\n")}

${aiResponse.escalateToL3 ? "\n⚠️ **Escalating to AI-L3 Threat Hunter for advisory analysis.**" : ""}

---
*AI-L2 Investigation Analyst · Semi-autonomous decision · Override available*`;

      // Post comment to case
      const db = getDb();
      try {
        await (db as any).execute(
          `INSERT INTO case_comments (caseId, authorId, authorName, authorRole, content, isAiGenerated, createdAt)
           VALUES (?, 'ai-l2', 'AI-L2 Investigation Analyst', 'L2 Analyst', ?, 1, NOW())`,
          [input.caseId, commentText]
        );
      } catch {
        try {
          await (db as any).execute(
            `INSERT INTO case_comments (caseId, userId, userName, comment, createdAt)
             VALUES (?, 'ai-l2', 'AI-L2 Investigation Analyst', ?, NOW())`,
            [input.caseId, commentText]
          );
        } catch { /* silently continue */ }
      }

      const decisionId = await logDecision({
        caseId: input.caseId,
        tier: "L2",
        decisionType: "investigate",
        confidence: aiResponse.confidence,
        reasoning: aiResponse.rootCauseHypothesis,
        blastRadius: aiResponse.blastRadius,
        mitreTechniques: aiResponse.mitreTechniques,
        soarActions: aiResponse.soarRecommendations,
        status: "executed",
      });

      return {
        decisionId,
        rootCauseHypothesis: aiResponse.rootCauseHypothesis,
        blastRadius: aiResponse.blastRadius,
        mitreTechniques: aiResponse.mitreTechniques,
        killChainCoverage: aiResponse.killChainCoverage,
        likelyNextStages: aiResponse.likelyNextStages,
        soarRecommendations: aiResponse.soarRecommendations,
        containmentActions: aiResponse.containmentActions,
        escalateToL3: aiResponse.escalateToL3,
        confidence: aiResponse.confidence,
        comment: commentText,
      };
    }),

  // ─── AI-L3: Threat hunting advisory ─────────────────────────────────────
  advisoryAnalysis: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseTitle: z.string(),
      caseDescription: z.string(),
      l2Report: z.string().optional(),
      mitreTechniques: z.array(z.string()).optional(),
    }))
    .mutation(async ({ input }) => {
      const prompt = `You are AI-L3, an advisory-only L3 Threat Hunter in a Security Operations Centre.

You NEVER change case status, execute playbooks, or take direct action. Your role is purely advisory.

Case: ${input.caseTitle}
Description: ${input.caseDescription}
${input.l2Report ? `L2 Investigation Report: ${input.l2Report}` : ""}
${input.mitreTechniques?.length ? `MITRE Techniques Identified: ${input.mitreTechniques.join(", ")}` : ""}

Provide threat hunting advisory. Respond with JSON:
{
  "huntingHypotheses": [<3-5 specific threat hunting hypotheses to investigate>],
  "mitreAnalysis": <analysis of kill chain coverage and gaps>,
  "investigationPivots": [<specific search queries or pivots to run>],
  "attributionIndicators": [<indicators that might help with threat actor attribution>],
  "longTermRisks": <assessment of longer-term risks if threat actor maintains persistence>,
  "huntingQueries": [<specific log search queries or detection rules to create>],
  "advisory": <2-3 paragraph advisory summary for human L3 analyst>
}`;

      let aiResponse: any;
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are AI-L3, an advisory threat hunting analyst. Always respond with valid JSON only. Never suggest taking direct action." },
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
                required: ["huntingHypotheses", "mitreAnalysis", "investigationPivots", "attributionIndicators", "longTermRisks", "huntingQueries", "advisory"],
                additionalProperties: false,
              },
            },
          } as any,
        });
        aiResponse = JSON.parse(response.choices[0].message.content as string);
      } catch {
        aiResponse = {
          huntingHypotheses: ["Unable to generate hypotheses — AI advisory engine error."],
          mitreAnalysis: "Unable to analyse MITRE coverage.",
          investigationPivots: [],
          attributionIndicators: [],
          longTermRisks: "Unable to assess.",
          huntingQueries: [],
          advisory: "AI-L3 advisory engine encountered an error. Human L3 analyst should conduct manual threat hunting.",
        };
      }

      const commentText = `**[AI-L3 THREAT HUNTING ADVISORY]** ⚠️ *ADVISORY ONLY — NO ACTIONS TAKEN*

**MITRE Coverage Analysis:**
${aiResponse.mitreAnalysis}

**Hunting Hypotheses:**
${aiResponse.huntingHypotheses.map((h: string, i: number) => `${i + 1}. ${h}`).join("\n")}

**Investigation Pivots:**
${aiResponse.investigationPivots.map((p: string) => `• ${p}`).join("\n")}

**Attribution Indicators:**
${aiResponse.attributionIndicators.map((a: string) => `• ${a}`).join("\n")}

**Long-Term Risk Assessment:**
${aiResponse.longTermRisks}

**Suggested Detection Queries:**
${aiResponse.huntingQueries.map((q: string) => `\`${q}\``).join("\n")}

---
**Advisory Summary:**
${aiResponse.advisory}

---
*AI-L3 Threat Hunter · ADVISORY ONLY · No actions taken · Override not applicable*`;

      const db = getDb();
      try {
        await (db as any).execute(
          `INSERT INTO case_comments (caseId, authorId, authorName, authorRole, content, isAiGenerated, createdAt)
           VALUES (?, 'ai-l3', 'AI-L3 Threat Hunter', 'L3 Analyst', ?, 1, NOW())`,
          [input.caseId, commentText]
        );
      } catch {
        try {
          await (db as any).execute(
            `INSERT INTO case_comments (caseId, userId, userName, comment, createdAt)
             VALUES (?, 'ai-l3', 'AI-L3 Threat Hunter', ?, NOW())`,
            [input.caseId, commentText]
          );
        } catch { /* silently continue */ }
      }

      const decisionId = await logDecision({
        caseId: input.caseId,
        tier: "L3",
        decisionType: "advisory",
        reasoning: aiResponse.advisory,
        mitreTechniques: aiResponse.huntingHypotheses,
        status: "executed",
      });

      return {
        decisionId,
        huntingHypotheses: aiResponse.huntingHypotheses,
        mitreAnalysis: aiResponse.mitreAnalysis,
        investigationPivots: aiResponse.investigationPivots,
        attributionIndicators: aiResponse.attributionIndicators,
        longTermRisks: aiResponse.longTermRisks,
        huntingQueries: aiResponse.huntingQueries,
        advisory: aiResponse.advisory,
        comment: commentText,
      };
    }),

  // ─── Override a decision ─────────────────────────────────────────────────
  overrideDecision: protectedProcedure
    .input(z.object({
      decisionId: z.number(),
      correctedVerdict: z.string(),
      reason: z.string().min(10),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      // Get original decision
      const [[decision]] = await (db as any).execute(
        `SELECT * FROM ai_decisions WHERE id = ?`, [input.decisionId]
      ) as [any[], any];
      if (!decision) throw new Error("Decision not found");

      // Log override
      await (db as any).execute(
        `INSERT INTO ai_decision_overrides (decisionId, analystId, analystName, originalVerdict, correctedVerdict, reason)
         VALUES (?,?,?,?,?,?)`,
        [input.decisionId, ctx.user.id, ctx.user.name || ctx.user.email, decision.verdict, input.correctedVerdict, input.reason]
      );

      // Update decision status
      await (db as any).execute(
        `UPDATE ai_decisions SET status = 'overridden', overriddenBy = ?, overrideReason = ?, overriddenAt = NOW() WHERE id = ?`,
        [ctx.user.name || ctx.user.email, input.reason, input.decisionId]
      );

      // Update analyst override count
      await (db as any).execute(
        `UPDATE ai_analysts SET totalOverrides = totalOverrides + 1 WHERE tier = ?`,
        [decision.tier]
      );

      return { success: true };
    }),

  // ─── Dashboard stats ──────────────────────────────────────────────────────
  getDashboardStats: protectedProcedure.query(async () => {
    const db = getDb();
    const [[stats]] = await (db as any).execute(
      `SELECT
        COUNT(*) as totalDecisions,
        SUM(status = 'executed') as executedDecisions,
        SUM(status = 'overridden') as overriddenDecisions,
        SUM(decisionType = 'close_fp') as fpClosures,
        SUM(decisionType = 'escalate') as escalations,
        ROUND(SUM(status = 'overridden') / NULLIF(COUNT(*), 0) * 100, 1) as overallOverrideRate
       FROM ai_decisions`
    ) as [any[], any];
    return stats;
  }),
});
