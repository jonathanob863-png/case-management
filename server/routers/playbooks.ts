/**
 * Investigation Playbooks Router
 *
 * CRUD for playbook sessions, LLM-guided step execution,
 * and auto-enrichment via publicApis.
 */

import { z } from "zod";
import { eq, desc, and, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  playbookTemplates,
  playbookSessions,
  playbookStepResults,
} from "../../drizzle/schema";
import { PLAYBOOK_TEMPLATES, getEnrichmentInputForApi } from "../services/playbookEngine";
import { invokeLLM } from "../_core/llm";
import * as publicApis from "../services/publicApis";

// ── Helper: seed built-in templates if empty ────────────────────────
async function ensureTemplatesSeeded() {
  const db = await getDb();
  const existing = await db.select({ id: playbookTemplates.id }).from(playbookTemplates).limit(1);
  if (existing.length > 0) return;

  for (const tpl of PLAYBOOK_TEMPLATES) {
    await db.insert(playbookTemplates).values({
      name: tpl.name,
      category: tpl.category,
      description: tpl.description,
      icon: tpl.icon,
      difficulty: tpl.difficulty,
      estimatedMinutes: tpl.estimatedMinutes,
      steps: tpl.steps,
      apiSources: tpl.apiSources,
      tags: tpl.tags,
      isBuiltIn: true,
    });
  }
}

// ── Router ──────────────────────────────────────────────────────────
export const playbooksRouter = router({
  // ── Templates ────────────────────────────────────────────────────
  listTemplates: protectedProcedure.query(async () => {
    await ensureTemplatesSeeded();
    const db = await getDb();
    return db.select().from(playbookTemplates).orderBy(playbookTemplates.name);
  }),

  getTemplate: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      const [tpl] = await db
        .select()
        .from(playbookTemplates)
        .where(eq(playbookTemplates.id, input.id))
        .limit(1);
      if (!tpl) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });
      return tpl;
    }),

  // ── Sessions ─────────────────────────────────────────────────────
  startSession: protectedProcedure
    .input(
      z.object({
        templateId: z.number(),
        title: z.string().min(1).max(300),
        targetSubject: z.string().max(500).optional(),
        metadata: z.record(z.string(), z.unknown()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await ensureTemplatesSeeded();
      const db = await getDb();

      // Fetch template to get steps
      const [tpl] = await db
        .select()
        .from(playbookTemplates)
        .where(eq(playbookTemplates.id, input.templateId))
        .limit(1);
      if (!tpl) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });

      const steps = (tpl.steps as any[]) || [];

      // Create session
      const [result] = await db.insert(playbookSessions).values({
        userId: ctx.user.id,
        templateId: input.templateId,
        title: input.title,
        targetSubject: input.targetSubject || null,
        status: "in_progress",
        currentStepIndex: 0,
        findings: {},
        metadata: input.metadata || {},
      });

      const sessionId = result.insertId;

      // Pre-create step result rows
      for (let i = 0; i < steps.length; i++) {
        await db.insert(playbookStepResults).values({
          sessionId: Number(sessionId),
          stepIndex: i,
          stepName: steps[i].name || `Step ${i + 1}`,
          status: i === 0 ? "active" : "pending",
        });
      }

      return { sessionId: Number(sessionId), totalSteps: steps.length };
    }),

  listSessions: protectedProcedure
    .input(
      z.object({
        status: z.enum(["in_progress", "completed", "abandoned"]).optional(),
        limit: z.number().min(1).max(100).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const conditions = [eq(playbookSessions.userId, ctx.user.id)];
      if (input.status) {
        conditions.push(eq(playbookSessions.status, input.status));
      }
      return db
        .select()
        .from(playbookSessions)
        .where(and(...conditions))
        .orderBy(desc(playbookSessions.startedAt))
        .limit(input.limit);
    }),

  getSession: protectedProcedure
    .input(z.object({ sessionId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const [session] = await db
        .select()
        .from(playbookSessions)
        .where(
          and(
            eq(playbookSessions.id, input.sessionId),
            eq(playbookSessions.userId, ctx.user.id)
          )
        )
        .limit(1);
      if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });

      // Get template for step definitions
      const [tpl] = await db
        .select()
        .from(playbookTemplates)
        .where(eq(playbookTemplates.id, session.templateId))
        .limit(1);

      // Get all step results
      const stepResults = await db
        .select()
        .from(playbookStepResults)
        .where(eq(playbookStepResults.sessionId, input.sessionId))
        .orderBy(playbookStepResults.stepIndex);

      return { session, template: tpl, stepResults };
    }),

  // ── Step Execution ───────────────────────────────────────────────
  getStepGuidance: protectedProcedure
    .input(
      z.object({
        sessionId: z.number(),
        stepIndex: z.number(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();

      // Get session + template
      const [session] = await db
        .select()
        .from(playbookSessions)
        .where(
          and(
            eq(playbookSessions.id, input.sessionId),
            eq(playbookSessions.userId, ctx.user.id)
          )
        )
        .limit(1);
      if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });

      const [tpl] = await db
        .select()
        .from(playbookTemplates)
        .where(eq(playbookTemplates.id, session.templateId))
        .limit(1);
      if (!tpl) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });

      const steps = (tpl.steps as any[]) || [];
      const step = steps[input.stepIndex];
      if (!step) throw new TRPCError({ code: "NOT_FOUND", message: "Step not found" });

      // Get previous step results for context
      const previousResults = await db
        .select()
        .from(playbookStepResults)
        .where(
          and(
            eq(playbookStepResults.sessionId, input.sessionId),
            sql`${playbookStepResults.stepIndex} < ${input.stepIndex}`
          )
        )
        .orderBy(playbookStepResults.stepIndex);

      const previousContext = previousResults
        .filter((r) => r.status === "completed")
        .map((r) => `Step ${r.stepIndex + 1} (${r.stepName}): ${r.userNotes || "Completed"}`)
        .join("\n");

      // Generate AI guidance with chain-of-thought narration
      const prompt = `You are an expert investigation analyst guiding a user through a structured investigation playbook.
Use visible chain-of-thought reasoning — show your analytical thinking process so the analyst can learn from your approach.

PLAYBOOK: ${tpl.name}
INVESTIGATION TARGET: ${session.targetSubject || "Not specified"}

CURRENT STEP: ${step.name} (Step ${input.stepIndex + 1} of ${steps.length})
STEP DESCRIPTION: ${step.description}

OBJECTIVES:
${step.objectives.map((o: string, i: number) => `${i + 1}. ${o}`).join("\n")}

CHECKLIST:
${step.checklistItems.map((c: string) => `- [ ] ${c}`).join("\n")}

EXPECTED OUTPUT FORMAT: ${step.outputFormat}

${previousContext ? `PREVIOUS FINDINGS:\n${previousContext}` : "This is the first step."}

AVAILABLE TOOLS: ${step.tools.join(", ")}
AVAILABLE API ENRICHMENT: ${step.apiCalls.join(", ") || "None for this step"}

Structure your response using this chain-of-thought format:

## Thinking
Explain your analytical reasoning — what you know, what you need to find out, and why this step matters in the broader investigation.

## Hypothesis
State 2-3 working hypotheses about what you expect to find based on the target and previous findings.

## Evidence Needed
List the specific data points, documents, or API results needed to confirm or refute each hypothesis.

## Action Plan
Provide a numbered step-by-step walkthrough of what the analyst should do, in priority order.

## Red Flags
Identify specific warning signs, anomalies, or patterns that should trigger escalation.

## Documentation Guide
Explain exactly how to record findings for this step in the expected output format.

Be specific to the target "${session.targetSubject || "the subject"}" and reference the available API enrichment sources where applicable.`;

      let guidance = "";
      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior investigation analyst providing step-by-step guidance for structured investigation playbooks. Be thorough, specific, and actionable." },
            { role: "user", content: prompt },
          ],
        });
        const rawContent = response.choices?.[0]?.message?.content;
        guidance = (typeof rawContent === "string" ? rawContent : "") || "Unable to generate guidance. Please proceed manually using the checklist.";
      } catch {
        guidance = `## ${step.name}\n\n${step.description}\n\n### Objectives\n${step.objectives.map((o: string) => `- ${o}`).join("\n")}\n\n### Checklist\n${step.checklistItems.map((c: string) => `- [ ] ${c}`).join("\n")}\n\n*AI guidance unavailable — proceed manually using the checklist above.*`;
      }

      // Update step result with guidance
      await db
        .update(playbookStepResults)
        .set({ aiGuidance: guidance, status: "active" })
        .where(
          and(
            eq(playbookStepResults.sessionId, input.sessionId),
            eq(playbookStepResults.stepIndex, input.stepIndex)
          )
        );

      return { guidance, step, apiCalls: step.apiCalls || [] };
    }),

  // ── Batch Enrich Step (Parallel OSINT) ───────────────────────────
  batchEnrichStep: protectedProcedure
    .input(
      z.object({
        sessionId: z.number(),
        stepIndex: z.number(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();

      const [session] = await db
        .select()
        .from(playbookSessions)
        .where(
          and(
            eq(playbookSessions.id, input.sessionId),
            eq(playbookSessions.userId, ctx.user.id)
          )
        )
        .limit(1);
      if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });

      const [tpl] = await db
        .select()
        .from(playbookTemplates)
        .where(eq(playbookTemplates.id, session.templateId))
        .limit(1);
      if (!tpl) throw new TRPCError({ code: "NOT_FOUND", message: "Template not found" });

      const steps = (tpl.steps as any[]) || [];
      const step = steps[input.stepIndex];
      if (!step) throw new TRPCError({ code: "NOT_FOUND", message: "Step not found" });

      const apiCalls: string[] = step.apiCalls || [];
      if (apiCalls.length === 0) return { results: {}, errors: {} };

      const subject = session.targetSubject || "";
      const metadata = (session.metadata as Record<string, unknown>) || {};

      // Run all API calls in parallel using Promise.allSettled
      const enrichmentPromises = apiCalls.map(async (apiCall) => {
        const params = getEnrichmentInputForApi(apiCall, subject, metadata);
        if (!params) return { apiCall, error: "Missing parameters", data: null };

        const apiFn = (publicApis as any)[apiCall];
        if (!apiFn) return { apiCall, error: `Unknown API: ${apiCall}`, data: null };

        try {
          const data = await apiFn(params);
          return { apiCall, error: null, data };
        } catch (e: any) {
          return { apiCall, error: e.message || "API call failed", data: null };
        }
      });

      const settled = await Promise.allSettled(enrichmentPromises);

      const results: Record<string, unknown> = {};
      const errors: Record<string, string> = {};

      settled.forEach((result) => {
        if (result.status === "fulfilled" && result.value) {
          const { apiCall, error, data } = result.value;
          if (data) results[apiCall] = data;
          if (error) errors[apiCall] = error;
        } else if (result.status === "rejected") {
          errors["unknown"] = result.reason?.message || "Unknown error";
        }
      });

      // Store all results in step
      const [stepResult] = await db
        .select()
        .from(playbookStepResults)
        .where(
          and(
            eq(playbookStepResults.sessionId, input.sessionId),
            eq(playbookStepResults.stepIndex, input.stepIndex)
          )
        )
        .limit(1);

      const existingResults = (stepResult?.apiResults as Record<string, unknown>) || {};
      Object.assign(existingResults, results);

      await db
        .update(playbookStepResults)
        .set({ apiResults: existingResults })
        .where(
          and(
            eq(playbookStepResults.sessionId, input.sessionId),
            eq(playbookStepResults.stepIndex, input.stepIndex)
          )
        );

      return {
        results,
        errors,
        totalCalls: apiCalls.length,
        successful: Object.keys(results).length,
        failed: Object.keys(errors).length,
      };
    }),

  // ── Auto-Enrich Step ─────────────────────────────────────────────
  enrichStep: protectedProcedure
    .input(
      z.object({
        sessionId: z.number(),
        stepIndex: z.number(),
        apiCall: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();

      const [session] = await db
        .select()
        .from(playbookSessions)
        .where(
          and(
            eq(playbookSessions.id, input.sessionId),
            eq(playbookSessions.userId, ctx.user.id)
          )
        )
        .limit(1);
      if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });

      const subject = session.targetSubject || "";
      const metadata = (session.metadata as Record<string, unknown>) || {};

      // Build params from the playbook engine
      const params = getEnrichmentInputForApi(input.apiCall, subject, metadata);
      if (!params) {
        return { error: `Cannot auto-enrich: missing required parameters for ${input.apiCall}. Add more metadata to the session.`, data: null };
      }

      // Call the API
      const apiFn = (publicApis as any)[input.apiCall];
      if (!apiFn) {
        return { error: `Unknown API call: ${input.apiCall}`, data: null };
      }

      try {
        const data = await apiFn(params);

        // Store result in step
        const [stepResult] = await db
          .select()
          .from(playbookStepResults)
          .where(
            and(
              eq(playbookStepResults.sessionId, input.sessionId),
              eq(playbookStepResults.stepIndex, input.stepIndex)
            )
          )
          .limit(1);

        const existingResults = (stepResult?.apiResults as Record<string, unknown>) || {};
        existingResults[input.apiCall] = data;

        await db
          .update(playbookStepResults)
          .set({ apiResults: existingResults })
          .where(
            and(
              eq(playbookStepResults.sessionId, input.sessionId),
              eq(playbookStepResults.stepIndex, input.stepIndex)
            )
          );

        return { error: null, data };
      } catch (e: any) {
        return { error: e.message || "API call failed", data: null };
      }
    }),

  // ── Complete Step ────────────────────────────────────────────────
  completeStep: protectedProcedure
    .input(
      z.object({
        sessionId: z.number(),
        stepIndex: z.number(),
        userNotes: z.string().max(10000).optional(),
        checklistCompleted: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();

      // Verify ownership
      const [session] = await db
        .select()
        .from(playbookSessions)
        .where(
          and(
            eq(playbookSessions.id, input.sessionId),
            eq(playbookSessions.userId, ctx.user.id)
          )
        )
        .limit(1);
      if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });

      // Mark step as completed
      await db
        .update(playbookStepResults)
        .set({
          status: "completed",
          userNotes: input.userNotes || null,
          completedAt: new Date(),
        })
        .where(
          and(
            eq(playbookStepResults.sessionId, input.sessionId),
            eq(playbookStepResults.stepIndex, input.stepIndex)
          )
        );

      // Get template to check total steps
      const [tpl] = await db
        .select()
        .from(playbookTemplates)
        .where(eq(playbookTemplates.id, session.templateId))
        .limit(1);

      const totalSteps = ((tpl?.steps as any[]) || []).length;
      const nextIndex = input.stepIndex + 1;

      if (nextIndex >= totalSteps) {
        // All steps complete — mark session as completed
        await db
          .update(playbookSessions)
          .set({
            status: "completed",
            currentStepIndex: input.stepIndex,
            completedAt: new Date(),
          })
          .where(eq(playbookSessions.id, input.sessionId));

        return { completed: true, nextStepIndex: null };
      }

      // Advance to next step
      await db
        .update(playbookSessions)
        .set({ currentStepIndex: nextIndex })
        .where(eq(playbookSessions.id, input.sessionId));

      // Activate next step
      await db
        .update(playbookStepResults)
        .set({ status: "active" })
        .where(
          and(
            eq(playbookStepResults.sessionId, input.sessionId),
            eq(playbookStepResults.stepIndex, nextIndex)
          )
        );

      return { completed: false, nextStepIndex: nextIndex };
    }),

  // ── Abandon Session ──────────────────────────────────────────────
  abandonSession: protectedProcedure
    .input(z.object({ sessionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      await db
        .update(playbookSessions)
        .set({ status: "abandoned" })
        .where(
          and(
            eq(playbookSessions.id, input.sessionId),
            eq(playbookSessions.userId, ctx.user.id)
          )
        );
      return { success: true };
    }),

  // ── Generate Final Report ────────────────────────────────────────
  generateReport: protectedProcedure
    .input(z.object({ sessionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();

      const [session] = await db
        .select()
        .from(playbookSessions)
        .where(
          and(
            eq(playbookSessions.id, input.sessionId),
            eq(playbookSessions.userId, ctx.user.id)
          )
        )
        .limit(1);
      if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Session not found" });

      const [tpl] = await db
        .select()
        .from(playbookTemplates)
        .where(eq(playbookTemplates.id, session.templateId))
        .limit(1);

      const stepResults = await db
        .select()
        .from(playbookStepResults)
        .where(eq(playbookStepResults.sessionId, input.sessionId))
        .orderBy(playbookStepResults.stepIndex);

      const steps = (tpl?.steps as any[]) || [];

      const stepsReport = stepResults
        .map((sr, i) => {
          const stepDef = steps[i];
          const apiData = sr.apiResults ? JSON.stringify(sr.apiResults, null, 2) : "None";
          return `## Step ${i + 1}: ${sr.stepName}
Status: ${sr.status}
${sr.userNotes ? `\nAnalyst Notes:\n${sr.userNotes}` : ""}
${stepDef?.outputFormat ? `\nExpected Output: ${stepDef.outputFormat}` : ""}
${apiData !== "None" ? `\nAPI Enrichment Data:\n\`\`\`json\n${apiData.substring(0, 2000)}\n\`\`\`` : ""}
`;
        })
        .join("\n---\n\n");

      const prompt = `Generate a comprehensive investigation report based on the following playbook execution.

PLAYBOOK: ${tpl?.name || "Unknown"}
INVESTIGATION TARGET: ${session.targetSubject || "Not specified"}
STATUS: ${session.status}
STARTED: ${session.startedAt}
${session.completedAt ? `COMPLETED: ${session.completedAt}` : ""}

STEP-BY-STEP FINDINGS:

${stepsReport}

Generate a professional investigation report with:
1. Executive Summary
2. Methodology Used
3. Key Findings (organised by step)
4. Risk Assessment (if applicable)
5. Recommendations
6. Appendix (data sources used)

Use clear, professional language suitable for senior management review.`;

      try {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior investigation report writer. Generate comprehensive, professional investigation reports based on structured playbook findings." },
            { role: "user", content: prompt },
          ],
        });

        const rawReport = response.choices?.[0]?.message?.content;
        const report = (typeof rawReport === "string" ? rawReport : "") || "Report generation failed.";

        // Store report in session findings
        const findings = (session.findings as Record<string, unknown>) || {};
        findings.finalReport = report;
        findings.reportGeneratedAt = new Date().toISOString();

        await db
          .update(playbookSessions)
          .set({ findings })
          .where(eq(playbookSessions.id, input.sessionId));

        return { report };
      } catch {
        return { report: "Report generation failed. Please try again or compile the report manually from the step findings." };
      }
    }),

  // ── Dashboard Stats ──────────────────────────────────────────────
  getStats: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();

    const sessions = await db
      .select()
      .from(playbookSessions)
      .where(eq(playbookSessions.userId, ctx.user.id));

    const total = sessions.length;
    const inProgress = sessions.filter((s) => s.status === "in_progress").length;
    const completed = sessions.filter((s) => s.status === "completed").length;
    const abandoned = sessions.filter((s) => s.status === "abandoned").length;

    // Most used templates
    const templateCounts: Record<number, number> = {};
    sessions.forEach((s) => {
      templateCounts[s.templateId] = (templateCounts[s.templateId] || 0) + 1;
    });

    return { total, inProgress, completed, abandoned, templateCounts };
  }),
});
