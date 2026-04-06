import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getDb } from "../db";
import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute } from "../rawDb";

// ─── AGENTIC AI INVESTIGATION ──────────────────────────────────────────────
// Multi-step LLM chain that autonomously researches and populates report
// sections for a given case. Runs sequentially through investigation phases,
// building context as it goes. Results are saved to the case and linked report.

interface InvestigationStep {
  id: string;
  label: string;
  section: string;
  systemPrompt: string;
  dependsOn?: string[];  // IDs of steps whose output feeds into this step's context
}

const INVESTIGATION_STEPS: InvestigationStep[] = [
  {
    id: "subject_profile",
    label: "Building Subject Profile",
    section: "Subject Profile & Background",
    systemPrompt: `You are a corporate security intelligence analyst. Based on the case data provided, construct a detailed subject profile covering: full name/entity name, known aliases, date of birth/incorporation, nationality/jurisdiction, known addresses, and any identifying information. Flag any gaps that require further investigation. Write in formal third-person past tense.`,
  },
  {
    id: "open_source_review",
    label: "Conducting Open Source Review",
    section: "Open Source Intelligence Review",
    systemPrompt: `You are an OSINT analyst. Based on the case data and subject profile, outline what open source research would be conducted: media screening, corporate registry checks, sanctions/watchlist screening, adverse media, social media footprint, litigation/court records, and regulatory filings. For each source category, describe what was found or what should be checked. Be specific about the types of databases and registries relevant to the subject's jurisdiction.`,
    dependsOn: ["subject_profile"],
  },
  {
    id: "risk_assessment",
    label: "Assessing Risk Indicators",
    section: "Risk Assessment & Indicators",
    systemPrompt: `You are a risk assessment specialist. Based on the case data, subject profile, and open source review, identify and categorise risk indicators: (1) Sanctions & PEP exposure, (2) Adverse media, (3) Litigation & regulatory actions, (4) Corporate structure complexity, (5) Jurisdictional risk, (6) Reputational concerns. Assign a preliminary risk rating (Low/Medium/High/Critical) with justification for each category. Conclude with an overall risk rating.`,
    dependsOn: ["subject_profile", "open_source_review"],
  },
  {
    id: "findings_analysis",
    label: "Analysing Findings",
    section: "Findings & Analysis",
    systemPrompt: `You are a senior intelligence analyst writing the findings section. Synthesise all previous research into a coherent narrative: what was discovered, what patterns emerged, what connections were identified, and what remains unresolved. Structure findings by theme (financial, reputational, legal, operational). Each finding should reference its source category. Be factual — do not speculate beyond what the evidence supports.`,
    dependsOn: ["subject_profile", "open_source_review", "risk_assessment"],
  },
  {
    id: "recommendations",
    label: "Generating Recommendations",
    section: "Recommendations & Next Steps",
    systemPrompt: `You are a senior intelligence manager writing actionable recommendations. Based on all findings and risk assessment, provide: (1) Immediate actions required, (2) Enhanced due diligence steps if warranted, (3) Monitoring recommendations, (4) Escalation triggers, (5) Suggested follow-up timeline. Each recommendation should be specific, actionable, and tied to a finding. Include a recommended case disposition (proceed/proceed with caution/decline/escalate).`,
    dependsOn: ["findings_analysis", "risk_assessment"],
  },
  {
    id: "executive_summary",
    label: "Drafting Executive Summary",
    section: "Executive Summary",
    systemPrompt: `You are a senior intelligence director writing a concise executive summary for leadership. In 3-4 paragraphs, summarise: the purpose of the investigation, key findings, overall risk rating, and recommended course of action. This should be readable by a non-specialist executive in under 2 minutes. Lead with the conclusion, then support with key evidence.`,
    dependsOn: ["subject_profile", "risk_assessment", "findings_analysis", "recommendations"],
  },
];

async function getCaseData(caseId: number, tenantId: number) {
  const rows = await rawQuery(
    "SELECT * FROM cases WHERE id = ? AND tenantId = ? AND deletedAt IS NULL LIMIT 1",
    [caseId, tenantId]
  );
  if (!rows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });
  return rows[0] as any;
}

async function getCaseNotes(caseId: number, tenantId: number): Promise<string> {
  const rows = await rawQuery(
    "SELECT content, type, authorName, createdAt FROM case_notes WHERE caseId = ? AND tenantId = ? AND deletedAt IS NULL ORDER BY createdAt DESC LIMIT 30",
    [caseId, tenantId]
  );
  return (rows as any[]).map((n: any) => `[${n.type}] ${n.authorName}: ${n.content}`).join("\n");
}

async function getCaseEvidence(caseId: number, tenantId: number): Promise<string> {
  const rows = await rawQuery(
    "SELECT fileName, category, classification, description, uploadedBy, createdAt FROM case_evidence_files WHERE caseId = ? AND tenantId = ? AND deletedAt IS NULL ORDER BY createdAt DESC LIMIT 20",
    [caseId, tenantId]
  );
  if (!rows.length) return "No evidence files uploaded.";
  return (rows as any[]).map((e: any) => `[${e.category}/${e.classification}] ${e.fileName}: ${e.description || "No description"} (uploaded by ${e.uploadedBy})`).join("\n");
}

async function runStep(
  step: InvestigationStep,
  caseData: any,
  caseNotes: string,
  caseEvidence: string,
  previousResults: Record<string, string>
): Promise<string> {
  // Build context from dependent steps
  let dependencyContext = "";
  if (step.dependsOn?.length) {
    dependencyContext = step.dependsOn
      .filter(id => previousResults[id])
      .map(id => {
        const depStep = INVESTIGATION_STEPS.find(s => s.id === id);
        return `\n--- ${depStep?.section ?? id} ---\n${previousResults[id]}`;
      })
      .join("\n");
  }

  const resp = await invokeLLM({
    messages: [
      { role: "system", content: step.systemPrompt },
      {
        role: "user",
        content: `Case Reference: ${caseData.caseRef}
Title: ${caseData.title}
Service Type: ${caseData.serviceType ?? "General"}
Region: ${caseData.region ?? "Not specified"}
Priority: ${caseData.priority ?? "regular"}
Analyst: ${caseData.analyst ?? "Unassigned"}
Template: ${caseData.template ?? "None"}
Subject Notes: ${caseData.notes ?? "None"}
Due Date: ${caseData.dueDate ?? "Not set"}

Case Activity Notes:
${caseNotes || "No case notes available."}

Evidence Files:
${caseEvidence}
${dependencyContext ? `\nPrevious Research:\n${dependencyContext}` : ""}

Write 2-4 detailed paragraphs for the "${step.section}" section. Be specific where data allows, and clearly flag gaps where more investigation is needed.`
      }
    ]
  });

  return String(resp?.choices?.[0]?.message?.content ?? "Unable to generate content for this section.");
}

export const agenticInvestigationRouter = router({
  // Run the full agentic investigation — returns all sections at once
  runFull: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      reportType: z.enum(["ir", "ddrs", "orp", "ra", "fincrime", "crypto"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user.tenantId ?? 1;
      const caseData = await getCaseData(input.caseId, tid);
      const caseNotes = await getCaseNotes(input.caseId, tid);
      const caseEvidence = await getCaseEvidence(input.caseId, tid);

      const results: Record<string, { section: string; content: string; status: "complete" | "error" }> = {};
      const stepOrder: string[] = [];

      // Run steps sequentially, building context as we go
      for (const step of INVESTIGATION_STEPS) {
        try {
          const content = await runStep(step, caseData, caseNotes, caseEvidence, 
            Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.content]))
          );
          results[step.id] = { section: step.section, content, status: "complete" };
          stepOrder.push(step.id);
        } catch (err) {
          results[step.id] = { 
            section: step.section, 
            content: `Error generating this section: ${err instanceof Error ? err.message : "Unknown error"}`, 
            status: "error" 
          };
          stepOrder.push(step.id);
        }
      }

      // Save investigation results as a case note
      const summaryContent = stepOrder
        .map(id => `## ${results[id].section}\n\n${results[id].content}`)
        .join("\n\n---\n\n");

      try {
        await rawExecute(
          `INSERT INTO case_notes (caseId, tenantId, content, type, authorName, createdAt, updatedAt)
           VALUES (?, ?, ?, 'ai_investigation', 'AI Investigator', NOW(), NOW())`,
          [input.caseId, tid, summaryContent]
        );

        // Update case status to reflect investigation is in progress
        await rawExecute(
          `UPDATE cases SET status = 'in_progress', updatedAt = NOW() WHERE id = ? AND tenantId = ? AND status = 'new'`,
          [input.caseId, tid]
        );
      } catch {
        // Non-critical — investigation results are still returned even if save fails
      }

      return {
        caseId: input.caseId,
        caseRef: caseData.caseRef,
        steps: stepOrder.map(id => ({
          id,
          section: results[id].section,
          content: results[id].content,
          status: results[id].status,
        })),
        totalSteps: INVESTIGATION_STEPS.length,
        completedSteps: stepOrder.filter(id => results[id].status === "complete").length,
        errorSteps: stepOrder.filter(id => results[id].status === "error").length,
      };
    }),

  // Get investigation steps metadata (for progress UI)
  getSteps: protectedProcedure
    .query(() => {
      return INVESTIGATION_STEPS.map(s => ({
        id: s.id,
        label: s.label,
        section: s.section,
        dependsOn: s.dependsOn ?? [],
      }));
    }),

  // Run a single investigation step (for retry or individual drafting)
  runStep: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      stepId: z.string(),
      previousResults: z.record(z.string(), z.string()).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user.tenantId ?? 1;
      const step = INVESTIGATION_STEPS.find(s => s.id === input.stepId);
      if (!step) throw new TRPCError({ code: "NOT_FOUND", message: "Investigation step not found" });

      const caseData = await getCaseData(input.caseId, tid);
      const caseNotes = await getCaseNotes(input.caseId, tid);
      const caseEvidence = await getCaseEvidence(input.caseId, tid);

      const content = await runStep(step, caseData, caseNotes, caseEvidence, (input.previousResults ?? {}) as Record<string, string>);

      return {
        id: step.id,
        section: step.section,
        content,
        status: "complete" as const,
      };
    }),
});
