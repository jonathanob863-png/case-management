/**
 * Report Export Router — generates downloadable PDF reports
 *
 * Supports: IR, DDRS, ORP, RA, FinCrime, Crypto reports
 * Also supports RAZOR Shift Brief export
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery } from "../rawDb";
import PDFDocument from "pdfkit";
import { storagePut } from "../storage";
import { nanoid } from "nanoid";
import { TRPCError } from "@trpc/server";

// ─── PDF generation helpers ─────────────────────────────────────────────────

function createStyledPdf(): PDFKit.PDFDocument {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 60, bottom: 60, left: 50, right: 50 },
    bufferPages: true,
  });
  return doc;
}

function addHeader(doc: PDFKit.PDFDocument, title: string, subtitle?: string) {
  doc.fontSize(8).fillColor("#64748b").text("TRIVERACORE — CONFIDENTIAL", { align: "right" });
  doc.moveDown(0.5);
  doc.fontSize(22).fillColor("#0f172a").text(title, { align: "left" });
  if (subtitle) {
    doc.fontSize(11).fillColor("#475569").text(subtitle);
  }
  doc.moveDown(0.3);
  doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor("#cbd5e1").lineWidth(1).stroke();
  doc.moveDown(0.8);
}

function addSection(doc: PDFKit.PDFDocument, heading: string, content: string | null | undefined) {
  if (!content) return;
  doc.fontSize(13).fillColor("#1e40af").text(heading, { underline: false });
  doc.moveDown(0.3);
  doc.fontSize(10).fillColor("#334155").text(content, { lineGap: 3, width: 495 });
  doc.moveDown(0.8);
}

function addMetaRow(doc: PDFKit.PDFDocument, label: string, value: string | null | undefined) {
  if (!value) return;
  doc.fontSize(9).fillColor("#64748b").text(`${label}: `, { continued: true });
  doc.fillColor("#0f172a").text(value);
}

function addFooter(doc: PDFKit.PDFDocument) {
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(i);
    doc.fontSize(8).fillColor("#94a3b8")
      .text(`Page ${i + 1} of ${pages.count}`, 50, doc.page.height - 40, { align: "center" });
    doc.text(`Generated ${new Date().toISOString().split("T")[0]}`, 50, doc.page.height - 40, { align: "right" });
  }
}

async function pdfToBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    doc.end();
  });
}

// ─── Report fetchers ────────────────────────────────────────────────────────

async function fetchIrReport(id: number, tenantId?: number) {
  const rows = tenantId
    ? await rawQuery(`SELECT * FROM ir_reports WHERE id = ? AND tenantId = ?`, [id, tenantId]) as any[]
    : await rawQuery(`SELECT * FROM ir_reports WHERE id = ?`, [id]) as any[];
  return rows[0] ?? null;
}

async function fetchDdrsReport(id: number, tenantId?: number) {
  const rows = tenantId
    ? await rawQuery(`SELECT * FROM ddrs_reports WHERE id = ? AND tenantId = ?`, [id, tenantId]) as any[]
    : await rawQuery(`SELECT * FROM ddrs_reports WHERE id = ?`, [id]) as any[];
  return rows[0] ?? null;
}

async function fetchOrpProfile(id: number, tenantId?: number) {
  const rows = tenantId
    ? await rawQuery(`SELECT * FROM orp_profiles WHERE id = ? AND tenantId = ?`, [id, tenantId]) as any[]
    : await rawQuery(`SELECT * FROM orp_profiles WHERE id = ?`, [id]) as any[];
  return rows[0] ?? null;
}

async function fetchRaReport(id: number, tenantId?: number) {
  const rows = tenantId
    ? await rawQuery(`SELECT * FROM ra_reports WHERE id = ? AND tenantId = ?`, [id, tenantId]) as any[]
    : await rawQuery(`SELECT * FROM ra_reports WHERE id = ?`, [id]) as any[];
  return rows[0] ?? null;
}

async function fetchShiftBrief(id: number) {
  const rows = await rawQuery(`SELECT * FROM razor_shift_briefs WHERE id = ?`, [id]) as any[];
  return rows[0] ?? null;
}

// ─── Router ─────────────────────────────────────────────────────────────────

export const reportExportRouter = router({
  /**
   * Export an Investigation Report as PDF
   */
  exportIr: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const report = await fetchIrReport(input.id);
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });

      const doc = createStyledPdf();
      addHeader(doc, report.title || "Investigation Report", `IR Report #${report.id}`);
      addMetaRow(doc, "Status", report.status);
      addMetaRow(doc, "Analyst", report.analyst);
      addMetaRow(doc, "Classification", report.classification);
      addMetaRow(doc, "Business Unit", report.businessUnit);
      addMetaRow(doc, "Created", report.createdAt ? new Date(report.createdAt).toLocaleDateString() : null);
      doc.moveDown(0.8);
      addSection(doc, "Executive Summary", report.executiveSummary);
      addSection(doc, "Background", report.background);
      addSection(doc, "Methodology", report.methodology);
      addSection(doc, "Findings", report.findings);
      addSection(doc, "Analysis", report.analysis);
      addSection(doc, "Conclusions", report.conclusions);
      addSection(doc, "Recommendations", report.recommendations);
      addFooter(doc);

      const buffer = await pdfToBuffer(doc);
      const key = `exports/ir-${report.id}-${nanoid(6)}.pdf`;
      const { url } = await storagePut(key, buffer, "application/pdf");
      return { url, filename: `IR-Report-${report.id}.pdf` };
    }),

  /**
   * Export a Due Diligence Report as PDF — supports all 4 DDRS types
   */
  exportDdrs: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const report = await fetchDdrsReport(input.id);
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });

      const ddrsType = report.ddrsType || "entity";
      const typeLabels: Record<string, string> = {
        entity: "Entity Due Diligence",
        individual: "Individual Due Diligence",
        affiliations: "Affiliations Due Diligence",
        human_rights: "Human Rights Due Diligence",
      };

      const doc = createStyledPdf();
      addHeader(doc, `${typeLabels[ddrsType] || "Due Diligence"}: ${report.subjectName || "Unknown"}`, `${report.reportRef || `DDRS #${report.id}`}`);
      addMetaRow(doc, "Report Type", typeLabels[ddrsType] || ddrsType);
      addMetaRow(doc, "Status", report.workflowStatus || report.status);
      addMetaRow(doc, "Analyst", report.analyst);
      addMetaRow(doc, "Region", report.region);
      addMetaRow(doc, "Risk Rating", report.riskRating);
      addMetaRow(doc, "Created", report.createdAt ? new Date(report.createdAt).toLocaleDateString() : null);
      doc.moveDown(0.8);

      // Legacy fields (for older reports)
      addSection(doc, "Executive Summary", report.execSummary);
      addSection(doc, "Corporate Notes", report.corporateNotes);
      addSection(doc, "Reputational Notes", report.reputationalNotes);
      addSection(doc, "Financial Notes", report.financialNotes);
      addSection(doc, "Regulatory Notes", report.regulatoryNotes);
      addSection(doc, "Recommendations", report.recommendations);

      // New JSON-based section responses (for reports created with the 4-type builder)
      let sectionData: Record<string, string> = {};
      try {
        if (report.sectionResponses) {
          sectionData = typeof report.sectionResponses === "string" ? JSON.parse(report.sectionResponses) : report.sectionResponses;
        }
      } catch { /* ignore parse errors */ }

      // Section labels per type
      const sectionLabels: Record<string, Record<string, string>> = {
        entity: {
          exec_summary: "Executive Summary", company_profile: "Company Profile",
          risk_profile: "Risk Profile", appendix: "Appendix",
        },
        individual: {
          exec_summary: "Executive Summary", individual_profile: "Individual Profile",
          risk_profile: "Risk Profile", appendix: "Appendix",
        },
        affiliations: {
          current_affiliations: "Current Affiliations", past_affiliations: "Past Affiliations",
          past_notorious: "Past Notorious Affiliations", linkedin_appendix: "LinkedIn Appendix",
        },
        human_rights: {
          exec_summary: "Executive Summary", company_profile: "Company Profile",
          hr_specialized: "Human Rights Specialized Analysis", hr_issues: "Human Rights Related Issues",
          risk_profile: "Risk Profile", appendix: "Appendix",
        },
      };

      const labels = sectionLabels[ddrsType] || sectionLabels.entity;
      for (const [key, label] of Object.entries(labels)) {
        addSection(doc, label, sectionData[key] || null);
      }

      addFooter(doc);

      const buffer = await pdfToBuffer(doc);
      const typePrefix = { entity: "ENT", individual: "IND", affiliations: "AFF", human_rights: "HRA" }[ddrsType] || "DDRS";
      const key = `exports/ddrs-${typePrefix}-${report.id}-${nanoid(6)}.pdf`;
      const { url } = await storagePut(key, buffer, "application/pdf");
      return { url, filename: `DDRS-${typePrefix}-${report.subjectName || report.id}.pdf` };
    }),

  /**
   * Export an Online Risk Profile as PDF
   */
  exportOrp: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const profile = await fetchOrpProfile(input.id);
      if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found" });

      const doc = createStyledPdf();
      addHeader(doc, `Online Risk Profile: ${profile.subjectName || "Unknown"}`, `ORP #${profile.id}`);
      addMetaRow(doc, "Status", profile.status);
      addMetaRow(doc, "Analyst", profile.analyst);
      addMetaRow(doc, "Risk Level", profile.riskLevel);
      addMetaRow(doc, "Created", profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : null);
      doc.moveDown(0.8);
      addSection(doc, "Executive Summary", profile.executiveSummary);
      addSection(doc, "Social Media Presence", profile.socialMediaPresence);
      addSection(doc, "Digital Footprint", profile.digitalFootprint);
      addSection(doc, "Threat Assessment", profile.threatAssessment);
      addSection(doc, "Sentiment Analysis", profile.sentimentAnalysis);
      addSection(doc, "Recommendations", profile.recommendations);
      addFooter(doc);

      const buffer = await pdfToBuffer(doc);
      const key = `exports/orp-${profile.id}-${nanoid(6)}.pdf`;
      const { url } = await storagePut(key, buffer, "application/pdf");
      return { url, filename: `ORP-${profile.subjectName || profile.id}.pdf` };
    }),

  /**
   * Export a Risk Assessment as PDF
   */
  exportRa: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const report = await fetchRaReport(input.id);
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });

      const doc = createStyledPdf();
      addHeader(doc, report.title || "Risk Assessment", `RA Report #${report.id}`);
      addMetaRow(doc, "Status", report.status);
      addMetaRow(doc, "Analyst", report.analyst);
      addMetaRow(doc, "Risk Level", report.riskLevel);
      addMetaRow(doc, "Created", report.createdAt ? new Date(report.createdAt).toLocaleDateString() : null);
      doc.moveDown(0.8);
      addSection(doc, "Executive Summary", report.executiveSummary);
      addSection(doc, "Threat Landscape", report.threatLandscape);
      addSection(doc, "Vulnerability Assessment", report.vulnerabilityAssessment);
      addSection(doc, "Impact Analysis", report.impactAnalysis);
      addSection(doc, "Mitigation Strategies", report.mitigationStrategies);
      addSection(doc, "Recommendations", report.recommendations);
      addFooter(doc);

      const buffer = await pdfToBuffer(doc);
      const key = `exports/ra-${report.id}-${nanoid(6)}.pdf`;
      const { url } = await storagePut(key, buffer, "application/pdf");
      return { url, filename: `RA-Report-${report.id}.pdf` };
    }),

  /**
   * Export a RAZOR Shift Brief as PDF report
   */
  exportShiftBrief: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const brief = await fetchShiftBrief(input.id);
      if (!brief) throw new TRPCError({ code: "NOT_FOUND", message: "Shift brief not found" });

      const doc = createStyledPdf();
      addHeader(doc, `RAZOR Shift Brief — ${brief.shift_type || "Standard"}`,
        `Generated ${brief.created_at ? new Date(brief.created_at).toLocaleDateString() : "N/A"}`);
      addMetaRow(doc, "Shift Type", brief.shift_type);
      addMetaRow(doc, "Generated By", brief.generated_by);
      addMetaRow(doc, "Date", brief.created_at ? new Date(brief.created_at).toLocaleString() : null);
      doc.moveDown(0.8);

      // The brief content is typically markdown-formatted AI output
      const content = brief.content || "No content available.";
      // Split by markdown headers and render sections
      const sections = content.split(/^##\s+/m).filter(Boolean);
      for (const section of sections) {
        const lines = section.split("\n");
        const heading = lines[0]?.trim();
        const body = lines.slice(1).join("\n").trim();
        if (heading) {
          addSection(doc, heading, body || null);
        }
      }

      addFooter(doc);

      const buffer = await pdfToBuffer(doc);
      const key = `exports/shift-brief-${brief.id}-${nanoid(6)}.pdf`;
      const { url } = await storagePut(key, buffer, "application/pdf");
      return { url, filename: `Shift-Brief-${brief.shift_type || "Standard"}-${brief.id}.pdf` };
    }),
});
