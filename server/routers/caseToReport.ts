import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { eq, desc } from "drizzle-orm";
import {
  irReports, ddrsReports, orpProfiles, raReports, fincrimeReports, cryptoReports,
} from "../../drizzle/schema";
import { invokeLLM } from "../_core/llm";
import { nanoid } from "nanoid";

// ─── CASE → REPORT BRIDGE ──────────────────────────────────────────────────
// Maps CMS case data to the correct standalone report type and auto-populates fields.
// Also provides AI pre-drafting for all report sections.

async function getCaseData(caseId: number, tenantId?: number) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
  const tid = tenantId ?? 1;
  const rows = await db.execute(`SELECT * FROM cases WHERE id = ? AND tenantId = ? AND deletedAt IS NULL LIMIT 1`, [caseId, tid] as any) as any;
  // db.execute returns [rows, fields] — extract the actual row array first
  const rowArray = Array.isArray(rows?.[0]) ? rows[0] : Array.isArray(rows) ? rows : [];
  const caseData = rowArray[0];
  if (!caseData) throw new TRPCError({ code: "NOT_FOUND", message: "Case not found" });
  return caseData;
}

async function getCaseNotes(caseId: number, tenantId?: number) {
  const db = await getDb();
  if (!db) return "";
  const tid = tenantId ?? 1;
  const rows = await db.execute(`SELECT content, type, authorName, createdAt FROM case_notes WHERE caseId = ? AND tenantId = ? AND deletedAt IS NULL ORDER BY createdAt DESC LIMIT 20`, [caseId, tid] as any) as any;
  // db.execute returns [rows, fields] — extract the actual row array
  const notes = Array.isArray(rows?.[0]) ? rows[0] : Array.isArray(rows) ? rows : [];
  return (notes as any[]).map((n: any) => `[${n.type}] ${n.authorName}: ${n.content}`).join("\n");
}

async function aiPreDraft(section: string, caseData: any, caseNotes: string): Promise<string> {
  try {
    const resp = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `You are a corporate security intelligence analyst writing a formal report section. Write in third person, past tense, professional tone. Be factual and precise. Do not fabricate information — only use what is provided. If insufficient data exists for a section, write a brief placeholder noting what information is needed.`
        },
        {
          role: "user",
          content: `Write the "${section}" section for a report based on this case data:

Case Reference: ${caseData.caseRef}
Title: ${caseData.title}
Service Type: ${caseData.serviceType ?? "General"}
Region: ${caseData.region ?? "Not specified"}
Priority: ${caseData.priority ?? "regular"}
Analyst: ${caseData.analyst ?? "Unassigned"}
Template: ${caseData.template ?? "None"}
Notes: ${caseData.notes ?? "None"}
Due Date: ${caseData.dueDate ?? "Not set"}

Case Activity Notes:
${caseNotes || "No case notes available."}

Write 2-4 paragraphs for this section. Be specific where data allows, and flag gaps where more investigation is needed.`
        }
      ]
    });
    return String(resp?.choices?.[0]?.message?.content ?? "");
  } catch {
    return "";
  }
}

export const caseToReportRouter = router({
  // Get available report types for a case based on its serviceType
  getAvailableTypes: protectedProcedure
    .input(z.object({ caseId: z.number() }))
    .query(async ({ input, ctx }) => {
      const caseData = await getCaseData(input.caseId, ctx.user.tenantId ?? 1);
      const serviceType = (caseData.serviceType ?? "").toUpperCase();

      // Map serviceType to recommended report type(s)
      const typeMap: Record<string, { primary: string; secondary: string[] }> = {
        "IR": { primary: "ir", secondary: ["ddrs", "orp"] },
        "DDRS": { primary: "ddrs", secondary: ["orp", "fincrime"] },
        "ORP": { primary: "orp", secondary: ["ir", "ddrs"] },
        "FINCRIME": { primary: "fincrime", secondary: ["ddrs", "crypto"] },
        "CRYPTO": { primary: "crypto", secondary: ["fincrime"] },
        "RA": { primary: "ra", secondary: [] },
        "TRA": { primary: "ra", secondary: [] },
        "ERA": { primary: "ra", secondary: [] },
        "MONITORING": { primary: "orp", secondary: ["ir", "ddrs"] },
        "GDPR": { primary: "ir", secondary: ["ddrs"] },
      };

      const match = typeMap[serviceType] ?? { primary: "ir", secondary: ["ddrs", "orp", "ra", "fincrime", "crypto"] };

      return {
        caseRef: caseData.caseRef,
        title: caseData.title,
        serviceType: caseData.serviceType,
        recommended: match.primary,
        available: [match.primary, ...match.secondary],
        allTypes: ["ir", "ddrs", "orp", "ra", "fincrime", "crypto"],
      };
    }),

  // Create a report from a case — auto-populate fields and optionally AI pre-draft
  create: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      reportType: z.enum(["ir", "ddrs", "orp", "ra", "fincrime", "crypto"]),
      aiPreDraft: z.boolean().default(false),
      raSubType: z.enum(["TRA", "ERA"]).optional(),
      ddrsSubType: z.enum(["individual", "entity", "affiliations", "human_rights"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });

      const tid = ctx.user.tenantId ?? 1;
      const caseData = await getCaseData(input.caseId, tid);
      const caseNotes = input.aiPreDraft ? await getCaseNotes(input.caseId, tid) : "";
      const analyst = ctx.user?.email ?? ctx.user?.name ?? "unknown";
      const userId = ctx.user?.id;

      let reportId: number;
      let reportRef: string;
      let reportUrl: string;

      switch (input.reportType) {
        case "ir": {
          reportRef = "IR_" + nanoid(8).toUpperCase();
          const fields: any = {
            caseName: caseData.title,
            caseId: input.caseId,
            caseRef: caseData.caseRef,
            ccnGsoc: caseData.caseRef, // Legacy DB column — maps to "Case Reference" in UI
            investigator: caseData.analyst ?? analyst,
            department: caseData.region ?? "",
            category: caseData.template ?? "",
            isHighPriority: caseData.priority === "high",
            analyst,
            createdBy: userId,
          };
          if (input.aiPreDraft) {
            fields.basisOfInvestigation = await aiPreDraft("Basis of Investigation", caseData, caseNotes);
            fields.summaryOfInvestigation = await aiPreDraft("Summary of Investigation", caseData, caseNotes);
            fields.findings = await aiPreDraft("Findings and Analysis", caseData, caseNotes);
          }
          await db.insert(irReports).values(fields);
          const rows = await db.select().from(irReports).orderBy(desc(irReports.createdAt)).limit(1);
          reportId = rows[0].id;
          reportUrl = `/investigation-report?id=${reportId}`;
          break;
        }

        case "ddrs": {
          const ddrsType = input.ddrsSubType ?? "entity";
          const typePrefix: Record<string, string> = { individual: 'IND', entity: 'ENT', affiliations: 'AFF', human_rights: 'HRA' };
          reportRef = `DDRS_${typePrefix[ddrsType] ?? 'ENT'}_${nanoid(6).toUpperCase()}`;
          const fields: any = {
            reportRef,
            subjectName: caseData.title,
            ddrsType,
            caseId: input.caseId,
            caseRef: caseData.caseRef,
            region: caseData.region ?? "",
            analyst,
            createdBy: userId,
          };
          if (input.aiPreDraft) {
            fields.execSummary = await aiPreDraft("Executive Summary", caseData, caseNotes);
            fields.corporateNotes = await aiPreDraft("Corporate Profile & Structure", caseData, caseNotes);
            fields.reputationalNotes = await aiPreDraft("Reputational Risk Assessment", caseData, caseNotes);
          }
          await db.insert(ddrsReports).values(fields);
          const rows = await db.select().from(ddrsReports).where(eq(ddrsReports.reportRef, reportRef)).limit(1);
          reportId = rows[0].id;
          reportUrl = `/ddrs-report?id=${reportId}&type=${ddrsType}`;
          break;
        }

        case "orp": {
          reportRef = "ORP_" + nanoid(8).toUpperCase();
          const fields: any = {
            profileRef: reportRef,
            subjectName: caseData.title,
            caseId: input.caseId,
            caseRef: caseData.caseRef,
            analyst,
            createdBy: userId,
          };
          if (input.aiPreDraft) {
            fields.execSummary = await aiPreDraft("Executive Summary — Online Risk Profile", caseData, caseNotes);
          }
          await db.insert(orpProfiles).values(fields);
          const rows = await db.select().from(orpProfiles).where(eq(orpProfiles.profileRef, reportRef)).limit(1);
          reportId = rows[0].id;
          reportUrl = `/online-risk-profile?id=${reportId}`;
          break;
        }

        case "ra": {
          const raType = input.raSubType ?? "TRA";
          reportRef = (raType === "ERA" ? "ERA_" : "TRA_") + nanoid(8).toUpperCase();
          const fields: any = {
            reportRef,
            reportType: raType,
            caseId: input.caseId,
            caseRef: caseData.caseRef,
            location: caseData.title,
            country: caseData.region ?? "",
            analyst,
            createdBy: userId,
          };
          if (input.aiPreDraft) {
            fields.execSummary = await aiPreDraft("Executive Summary — Risk Assessment", caseData, caseNotes);
          }
          await db.insert(raReports).values(fields);
          const rows = await db.select().from(raReports).where(eq(raReports.reportRef, reportRef)).limit(1);
          reportId = rows[0].id;
          reportUrl = `/risk-assessment?id=${reportId}`;
          break;
        }

        case "fincrime": {
          reportRef = "FC_" + nanoid(8).toUpperCase();
          const fields: any = {
            reportRef,
            caseName: caseData.title,
            subjectName: caseData.title,
            caseId: input.caseId,
            caseRef: caseData.caseRef,
            investigator: caseData.analyst ?? analyst,
            region: caseData.region ?? "",
            analyst,
            createdBy: userId,
          };
          if (input.aiPreDraft) {
            fields.execSummary = await aiPreDraft("Executive Summary — Financial Crime Investigation", caseData, caseNotes);
            fields.subjectEntityOverview = await aiPreDraft("Subject / Entity Overview", caseData, caseNotes);
            fields.findingsTypologies = await aiPreDraft("Findings & Typologies", caseData, caseNotes);
          }
          await db.insert(fincrimeReports).values(fields);
          const rows = await db.select().from(fincrimeReports).orderBy(desc(fincrimeReports.createdAt)).limit(1);
          reportId = rows[0].id;
          reportUrl = `/fincrime?id=${reportId}`;
          break;
        }

        case "crypto": {
          reportRef = "CR_" + nanoid(8).toUpperCase();
          const fields: any = {
            reportRef,
            caseName: caseData.title,
            walletAddress: "pending",
            caseId: input.caseId,
            caseRef: caseData.caseRef,
            investigator: caseData.analyst ?? analyst,
            analyst,
            createdBy: userId,
          };
          if (input.aiPreDraft) {
            fields.execSummary = await aiPreDraft("Executive Summary — Crypto Investigation", caseData, caseNotes);
          }
          await db.insert(cryptoReports).values(fields);
          const rows = await db.select().from(cryptoReports).orderBy(desc(cryptoReports.createdAt)).limit(1);
          reportId = rows[0].id;
          reportUrl = `/crypto-tracing?id=${reportId}`;
          break;
        }
      }

      // Update the case to link back to the report
      await db.execute(
        `UPDATE cases SET status = 'in_progress', workflowStage = 'drafting', updatedAt = NOW() WHERE id = ? AND tenantId = ? AND status = 'new'`,
        [input.caseId, tid] as any
      );

      return {
        reportId: reportId!,
        reportRef: reportRef!,
        reportType: input.reportType,
        reportUrl: reportUrl!,
        caseRef: caseData.caseRef,
        aiPreDrafted: input.aiPreDraft,
      };
    }),

  // AI pre-draft a specific section for an existing report
  aiDraftSection: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      section: z.string(),
    }))
    .mutation(async ({ input, ctx }) => {
      const caseData = await getCaseData(input.caseId, ctx.user.tenantId ?? 1);
      const caseNotes = await getCaseNotes(input.caseId, ctx.user.tenantId ?? 1);
      const content = await aiPreDraft(input.section, caseData, caseNotes);
      return { content, section: input.section };
    }),

  // Get all reports linked to a case
  getLinkedReports: protectedProcedure
    .input(z.object({ caseId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) return [];

      const results: Array<{ type: string; id: number; ref: string; status: string; title: string; url: string; createdAt: Date | null }> = [];

      // Check each report table for linked reports
      const irRows = await db.select().from(irReports).where(eq(irReports.caseId, input.caseId));
      for (const r of irRows) {
        results.push({ type: "IR", id: r.id, ref: r.ccnGsoc ?? `IR-${r.id}`, status: r.workflowStatus ?? "analyst_draft", title: r.caseName, url: `/investigation-report?id=${r.id}`, createdAt: r.createdAt }); // ccnGsoc = legacy "Case Reference" column
      }

      const ddrsRows = await db.select().from(ddrsReports).where(eq(ddrsReports.caseId, input.caseId));
      for (const r of ddrsRows) {
        results.push({ type: "DDRS", id: r.id, ref: r.reportRef, status: r.workflowStatus ?? "analyst_draft", title: r.subjectName, url: `/ddrs-report?id=${r.id}`, createdAt: r.createdAt });
      }

      const orpRows = await db.select().from(orpProfiles).where(eq(orpProfiles.caseId, input.caseId));
      for (const r of orpRows) {
        results.push({ type: "ORP", id: r.id, ref: r.profileRef, status: r.workflowStatus ?? "analyst_draft", title: r.subjectName, url: `/online-risk-profile?id=${r.id}`, createdAt: r.createdAt });
      }

      const raRows = await db.select().from(raReports).where(eq(raReports.caseId, input.caseId));
      for (const r of raRows) {
        results.push({ type: r.reportType ?? "RA", id: r.id, ref: r.reportRef, status: r.workflowStatus ?? "analyst_draft", title: r.location ?? r.eventName ?? `RA-${r.id}`, url: `/risk-assessment?id=${r.id}`, createdAt: r.createdAt });
      }

      const fcRows = await db.select().from(fincrimeReports).where(eq(fincrimeReports.caseId, input.caseId));
      for (const r of fcRows) {
        results.push({ type: "FinCrime", id: r.id, ref: r.reportRef, status: r.workflowStatus ?? "analyst_draft", title: r.caseName, url: `/fincrime?id=${r.id}`, createdAt: r.createdAt });
      }

      const crRows = await db.select().from(cryptoReports).where(eq(cryptoReports.caseId, input.caseId));
      for (const r of crRows) {
        results.push({ type: "Crypto", id: r.id, ref: r.reportRef, status: r.workflowStatus ?? "analyst_draft", title: r.caseName, url: `/crypto-tracing?id=${r.id}`, createdAt: r.createdAt });
      }

      return results.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
    }),
});
