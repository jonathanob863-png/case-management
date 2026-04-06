import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { fincrimeReports } from "../../drizzle/schema";
import { eq, desc, like, or, and } from "drizzle-orm";
import { invokeLLM } from "../_core/llm";

// ─── Financial Crime Investigation Router ────────────────────────────────────
export const fincrimeRouter = router({
  list: protectedProcedure
    .input(z.object({ search: z.string().optional() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return [];
      const tid = ctx.user?.tenantId ?? 1;
      const tenantFilter = eq(fincrimeReports.tenantId, tid);
      if (input.search) {
        return db.select().from(fincrimeReports)
          .where(and(
            tenantFilter,
            or(
              like(fincrimeReports.caseName, `%${input.search}%`),
              like(fincrimeReports.subjectName, `%${input.search}%`),
              like(fincrimeReports.reportRef, `%${input.search}%`)
            )
          ))
          .orderBy(desc(fincrimeReports.updatedAt));
      }
      return db.select().from(fincrimeReports).where(tenantFilter).orderBy(desc(fincrimeReports.updatedAt));
    }),

  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) return null;
      const tid = ctx.user?.tenantId ?? 1;
      const rows = await db.select().from(fincrimeReports).where(and(eq(fincrimeReports.id, input.id), eq(fincrimeReports.tenantId, tid))).limit(1);
      return rows[0] ?? null;
    }),

  save: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      reportRef: z.string().max(1024).optional(),
      caseName: z.string().min(1),
      subjectName: z.string().min(1),
      subjectType: z.enum(["Individual", "Entity", "Both"]).optional(),
      investigator: z.string().max(1024).optional(),
      region: z.string().max(1024).optional(),
      category: z.enum(["Money Laundering", "Fraud", "Bribery & Corruption", "Sanctions Evasion", "Tax Evasion", "Insider Trading", "Embezzlement", "Other"]).optional(),
      riskRating: z.enum(["Low", "Medium", "High", "Critical"]).optional(),
      workflowStatus: z.enum(["analyst_draft", "sme_review", "analyst_accept", "finalized"]).optional(),
      isHighPriority: z.boolean().optional(),
      execSummary: z.string().max(1024).optional(),
      subjectEntityOverview: z.string().max(1024).optional(),
      transactionTimeline: z.string().max(1024).optional(),
      sourceOfFundsAnalysis: z.string().max(1024).optional(),
      beneficialOwnership: z.string().max(1024).optional(),
      adverseMediaSanctions: z.string().max(1024).optional(),
      regulatoryFilings: z.string().max(1024).optional(),
      financialIntelligence: z.string().max(1024).optional(),
      findingsTypologies: z.string().max(1024).optional(),
      recommendations: z.string().max(1024).optional(),
      doneExecSummary: z.boolean().optional(),
      doneSubjectOverview: z.boolean().optional(),
      doneTransactionTimeline: z.boolean().optional(),
      doneSourceOfFunds: z.boolean().optional(),
      doneBeneficialOwnership: z.boolean().optional(),
      doneAdverseMedia: z.boolean().optional(),
      doneRegulatoryFilings: z.boolean().optional(),
      doneFinancialIntelligence: z.boolean().optional(),
      doneFindingsTypologies: z.boolean().optional(),
      doneRecommendations: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const { id, ...data } = input;
      const saveData: any = { ...data, analyst: ctx.user?.name ?? ctx.user?.email ?? "unknown" };
      if (!saveData.reportRef) {
        const ts = Date.now().toString(36).toUpperCase();
        saveData.reportRef = `FC-${ts}`;
      }
      const tid = ctx.user?.tenantId ?? 1;
      if (id) {
        await db.update(fincrimeReports).set(saveData).where(and(eq(fincrimeReports.id, id), eq(fincrimeReports.tenantId, tid)));
        const rows = await db.select().from(fincrimeReports).where(and(eq(fincrimeReports.id, id), eq(fincrimeReports.tenantId, tid))).limit(1);
        return rows[0];
      } else {
        await db.insert(fincrimeReports).values({ ...saveData, tenantId: tid, createdBy: ctx.user?.id });
        const rows = await db.select().from(fincrimeReports).where(eq(fincrimeReports.reportRef, saveData.reportRef)).limit(1);
        return rows[0];
      }
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
      const tid = ctx.user?.tenantId ?? 1;
      await db.delete(fincrimeReports).where(and(eq(fincrimeReports.id, input.id), eq(fincrimeReports.tenantId, tid)));
      return { success: true };
    }),

  // AI: write a single section
  aiWriteSection: protectedProcedure
    .input(z.object({
      sectionId: z.string().max(1024),
      subjectName: z.string().max(1024),
      category: z.string().max(1024),
      notes: z.string().max(100000).optional(),
      context: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const sectionPrompts: Record<string, string> = {
        execSummary: `You are a senior financial crime investigator. Write a concise executive summary for a ${input.category} investigation into ${input.subjectName}. Include: subject overview, key findings, risk rating rationale, and recommended action. Use formal investigative language.`,
        subjectEntityOverview: `You are a financial crime analyst. Write a Subject & Entity Overview section for a ${input.category} investigation into ${input.subjectName}. Cover: personal/corporate details, known associates, corporate structure, registered addresses, and beneficial ownership indicators.`,
        transactionTimeline: `You are a financial crime analyst. Write a Transaction Timeline section for a ${input.category} investigation into ${input.subjectName}. Present a chronological narrative of suspicious financial flows, key dates, amounts, and counterparties.`,
        sourceOfFundsAnalysis: `You are a financial crime analyst. Write a Source of Funds Analysis for a ${input.category} investigation into ${input.subjectName}. Analyse declared vs. actual sources of wealth, inconsistencies, and red flags.`,
        beneficialOwnership: `You are a financial crime analyst. Write a Beneficial Ownership / UBO Mapping section for a ${input.category} investigation into ${input.subjectName}. Map corporate layers, nominee arrangements, and ultimate beneficial owners.`,
        adverseMediaSanctions: `You are a financial crime analyst. Write an Adverse Media & Sanctions Screening section for ${input.subjectName}. Cover: sanctions list hits (OFAC, UN, EU, UKFSA), PEP status, adverse media findings, and regulatory actions.`,
        regulatoryFilings: `You are a financial crime analyst. Write a Regulatory Filings & Disclosures section for ${input.subjectName}. Cover: Companies House / OpenCorporates filings, annual accounts, director history, and any regulatory disclosures or enforcement actions.`,
        financialIntelligence: `You are a financial crime analyst. Write a Financial Intelligence section for a ${input.category} investigation into ${input.subjectName}. Cover: SARs/CTRs if applicable, banking relationships, asset declarations, and financial profile inconsistencies.`,
        findingsTypologies: `You are a financial crime analyst. Write a Findings & Typologies section for a ${input.category} investigation into ${input.subjectName}. Identify the specific money laundering / fraud typologies observed, red flags, and FATF indicators present.`,
        recommendations: `You are a senior financial crime investigator. Write a Recommendations section for a ${input.category} investigation into ${input.subjectName}. Provide clear, actionable recommendations: escalate to compliance, file SAR, refer to law enforcement, close, or continue monitoring.`,
      };
      const systemPrompt = sectionPrompts[input.sectionId] ?? `You are a financial crime analyst. Write a professional ${input.sectionId} section for an investigation into ${input.subjectName}.`;
      const userContent = input.notes ? `Additional notes from analyst: ${input.notes}\n\n${input.context ?? ""}` : (input.context ?? "Write a comprehensive section based on the subject details.");
      const resp = await invokeLLM({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      });
      return { text: resp.choices?.[0]?.message?.content ?? "" };
    }),

  // Agentic: run full autonomous investigation
  agentRunInvestigation: protectedProcedure
    .input(z.object({
      id: z.number(),
      subjectName: z.string().max(1024),
      category: z.string().max(1024),
      region: z.string().max(1024).optional(),
      additionalContext: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const sections = [
        "subjectEntityOverview",
        "transactionTimeline",
        "sourceOfFundsAnalysis",
        "beneficialOwnership",
        "adverseMediaSanctions",
        "regulatoryFilings",
        "financialIntelligence",
        "findingsTypologies",
        "recommendations",
        "execSummary",
      ];

      const sectionPrompts: Record<string, string> = {
        subjectEntityOverview: `Write a Subject & Entity Overview for a ${input.category} investigation into ${input.subjectName}${input.region ? ` (region: ${input.region})` : ""}. Cover: personal/corporate details, known associates, corporate structure, registered addresses, and beneficial ownership indicators.`,
        transactionTimeline: `Write a Transaction Timeline for a ${input.category} investigation into ${input.subjectName}. Present a chronological narrative of suspicious financial flows, key dates, amounts, and counterparties.`,
        sourceOfFundsAnalysis: `Write a Source of Funds Analysis for a ${input.category} investigation into ${input.subjectName}. Analyse declared vs. actual sources of wealth, inconsistencies, and red flags.`,
        beneficialOwnership: `Write a Beneficial Ownership / UBO Mapping section for a ${input.category} investigation into ${input.subjectName}. Map corporate layers, nominee arrangements, and ultimate beneficial owners.`,
        adverseMediaSanctions: `Write an Adverse Media & Sanctions Screening section for ${input.subjectName}. Cover: OFAC, UN, EU, UKFSA sanctions list hits, PEP status, adverse media, and regulatory actions.`,
        regulatoryFilings: `Write a Regulatory Filings & Disclosures section for ${input.subjectName}. Cover: Companies House / OpenCorporates filings, annual accounts, director history, and regulatory disclosures.`,
        financialIntelligence: `Write a Financial Intelligence section for a ${input.category} investigation into ${input.subjectName}. Cover: banking relationships, asset declarations, and financial profile inconsistencies.`,
        findingsTypologies: `Write a Findings & Typologies section for a ${input.category} investigation into ${input.subjectName}. Identify specific typologies, red flags, and FATF indicators.`,
        recommendations: `Write a Recommendations section for a ${input.category} investigation into ${input.subjectName}. Provide clear actionable recommendations: escalate, file SAR, refer to law enforcement, close, or monitor.`,
        execSummary: `Write a concise Executive Summary for a ${input.category} investigation into ${input.subjectName}. Include: subject overview, key findings, risk rating rationale, and recommended action.`,
      };

      const doneFlags: Record<string, string> = {
        subjectEntityOverview: "doneSubjectOverview",
        transactionTimeline: "doneTransactionTimeline",
        sourceOfFundsAnalysis: "doneSourceOfFunds",
        beneficialOwnership: "doneBeneficialOwnership",
        adverseMediaSanctions: "doneAdverseMedia",
        regulatoryFilings: "doneRegulatoryFilings",
        financialIntelligence: "doneFinancialIntelligence",
        findingsTypologies: "doneFindingsTypologies",
        recommendations: "doneRecommendations",
        execSummary: "doneExecSummary",
      };

      const systemPrompt = `You are a senior financial crime investigator with expertise in ${input.category}. Write professional, formal investigative prose. Be specific and analytical. Do not use placeholder text.${input.additionalContext ? `\n\nAdditional context: ${input.additionalContext}` : ""}`;

      const updates: Record<string, any> = {};

      for (const sectionId of sections) {
        try {
          const resp = await invokeLLM({
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: sectionPrompts[sectionId] },
            ],
          });
          const text = resp.choices?.[0]?.message?.content ?? "";
          updates[sectionId] = text;
          if (doneFlags[sectionId]) updates[doneFlags[sectionId]] = true;
        } catch (e) {
          // Continue with remaining sections
        }
      }

      // Determine risk rating from findings
      const ratingResp = await invokeLLM({
        messages: [
          { role: "system", content: "You are a financial crime risk assessor. Based on the investigation findings, respond with ONLY one word: Low, Medium, High, or Critical." },
          { role: "user", content: `Category: ${input.category}\nSubject: ${input.subjectName}\nFindings: ${updates.findingsTypologies ?? ""}` },
        ],
      });
      const ratingText = (String(ratingResp.choices?.[0]?.message?.content ?? "Medium")).trim();
      const validRatings = ["Low", "Medium", "High", "Critical"];
      updates.riskRating = validRatings.includes(ratingText) ? ratingText : "Medium";
      updates.workflowStatus = "sme_review";

      const tid = ctx.user?.tenantId ?? 1;
      await db.update(fincrimeReports).set(updates).where(and(eq(fincrimeReports.id, input.id), eq(fincrimeReports.tenantId, tid)));
      const rows = await db.select().from(fincrimeReports).where(and(eq(fincrimeReports.id, input.id), eq(fincrimeReports.tenantId, tid))).limit(1);
      return rows[0];
    }),

  // Automated searches (OSINT simulation)
  runAutomatedSearches: protectedProcedure
    .input(z.object({
      subjectName: z.string().max(1024),
      category: z.string().max(1024),
      region: z.string().max(1024).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const resp = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a financial crime OSINT analyst. Generate realistic automated search results for a ${input.category} investigation. Return JSON with this exact structure:
{
  "sanctionsHits": [{"list": string, "matchType": string, "confidence": number, "details": string}],
  "adverseMedia": [{"source": string, "headline": string, "date": string, "relevance": string}],
  "corporateFilings": [{"registry": string, "entityName": string, "role": string, "status": string, "incorporated": string}],
  "pepStatus": {"isPep": boolean, "pepType": string, "details": string},
  "searchSummary": string
}`,
          },
          {
            role: "user",
            content: `Subject: ${input.subjectName}\nCategory: ${input.category}\nRegion: ${input.region ?? "Global"}`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "search_results",
            strict: true,
            schema: {
              type: "object",
              properties: {
                sanctionsHits: { type: "array", items: { type: "object", properties: { list: { type: "string" }, matchType: { type: "string" }, confidence: { type: "number" }, details: { type: "string" } }, required: ["list", "matchType", "confidence", "details"], additionalProperties: false } },
                adverseMedia: { type: "array", items: { type: "object", properties: { source: { type: "string" }, headline: { type: "string" }, date: { type: "string" }, relevance: { type: "string" } }, required: ["source", "headline", "date", "relevance"], additionalProperties: false } },
                corporateFilings: { type: "array", items: { type: "object", properties: { registry: { type: "string" }, entityName: { type: "string" }, role: { type: "string" }, status: { type: "string" }, incorporated: { type: "string" } }, required: ["registry", "entityName", "role", "status", "incorporated"], additionalProperties: false } },
                pepStatus: { type: "object", properties: { isPep: { type: "boolean" }, pepType: { type: "string" }, details: { type: "string" } }, required: ["isPep", "pepType", "details"], additionalProperties: false },
                searchSummary: { type: "string" },
              },
              required: ["sanctionsHits", "adverseMedia", "corporateFilings", "pepStatus", "searchSummary"],
              additionalProperties: false,
            },
          },
        },
      } as any);
      const content = String(resp.choices?.[0]?.message?.content ?? "{}");
      try {
        return JSON.parse(content);
      } catch {
        return { sanctionsHits: [], adverseMedia: [], corporateFilings: [], pepStatus: { isPep: false, pepType: "", details: "" }, searchSummary: "Search results unavailable." };
      }
    }),
});
