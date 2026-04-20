/**
 * Due Diligence PDF Export
 * GET /api/dd-report/:reportId/pdf
 * Generates a formatted PDF for a due diligence report and streams it to the client.
 */
import { Router } from "express";
import PDFDocument from "pdfkit";
import mysql from "mysql2/promise";
import { logger } from "./logger";

export const ddPdfRouter = Router();

const RISK_LABELS: Record<string, string> = {
  low: "LOW RISK",
  medium: "MEDIUM RISK",
  high: "HIGH RISK",
  critical: "CRITICAL RISK",
};

const RISK_RGB: Record<string, [number, number, number]> = {
  low:      [34, 197, 94],
  medium:   [234, 179, 8],
  high:     [249, 115, 22],
  critical: [239, 68, 68],
};

function formatDate(d: string | Date | null | undefined): string {
  if (!d) return "N/A";
  try { return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" }); }
  catch { return String(d); }
}

ddPdfRouter.get("/:reportId/pdf", async (req, res) => {
  const reportId = parseInt(req.params.reportId);
  if (isNaN(reportId)) return res.status(400).json({ error: "Invalid report ID" });

  let conn: mysql.Connection | null = null;
  try {
    conn = await mysql.createConnection(process.env.DATABASE_URL!);

    // Fetch report
    const [rows] = await conn.execute<mysql.RowDataPacket[]>(
      `SELECT r.*, u.name as assigned_name
       FROM due_diligence_reports r
       LEFT JOIN users u ON u.open_id = r.assigned_to
       WHERE r.id = ?`,
      [reportId]
    );
    if (!rows.length) return res.status(404).json({ error: "Report not found" });
    const report = rows[0];

    // Fetch screening results
    const [screenRows] = await conn.execute<mysql.RowDataPacket[]>(
      `SELECT * FROM screening_results WHERE report_id = ? ORDER BY created_at DESC`,
      [reportId]
    );

    await conn.end();
    conn = null;

    // Build PDF
    const doc = new PDFDocument({ margin: 50, size: "A4", info: {
      Title: `Due Diligence Report — ${report.subject_name}`,
      Author: "TriveraCore",
      Subject: "Due Diligence Report",
    }});

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="DDR-${report.report_ref || reportId}.pdf"`);
    doc.pipe(res);

    const W = 595 - 100; // usable width
    const riskRgb = RISK_RGB[report.risk_rating] ?? [100, 100, 100];

    // ─── Header band ────────────────────────────────────────────────────────
    doc.rect(0, 0, 595, 80).fill("#0d1321");
    doc.fillColor("#3b82f6").fontSize(22).font("Helvetica-Bold")
       .text("TriveraCore", 50, 22);
    doc.fillColor("#94a3b8").fontSize(10).font("Helvetica")
       .text("Financial Investigations — Due Diligence Report", 50, 50);

    // Risk badge (top right)
    const riskLabel = RISK_LABELS[report.risk_rating] ?? "UNRATED";
    doc.rect(430, 18, 115, 44).fill(`rgb(${riskRgb.join(",")})`).opacity(0.15).fill();
    doc.rect(430, 18, 115, 44).stroke(`rgb(${riskRgb.join(",")})`);
    doc.fillColor(`rgb(${riskRgb.join(",")})`).opacity(1).fontSize(9).font("Helvetica-Bold")
       .text(riskLabel, 432, 34, { width: 111, align: "center" });

    doc.moveDown(4);

    // ─── Report reference & metadata ────────────────────────────────────────
    doc.fillColor("#1e293b").rect(50, 95, W, 1).fill();
    doc.fillColor("#1e40af").fontSize(14).font("Helvetica-Bold")
       .text(`${report.report_type?.replace(/_/g, " ").toUpperCase() ?? "DUE DILIGENCE"} REPORT`, 50, 105);
    doc.fillColor("#475569").fontSize(10).font("Helvetica")
       .text(`Ref: ${report.report_ref || "N/A"}  ·  Generated: ${formatDate(new Date())}`, 50, 125);

    doc.moveDown(2);

    // ─── Subject details ────────────────────────────────────────────────────
    sectionHeader(doc, "SUBJECT INFORMATION", 145);
    const subjectFields: [string, string][] = [
      ["Full Name",       String(report.subject_name ?? "N/A")],
      ["Subject Type",    String(report.subject_type ?? "").replace(/_/g, " ")],
      ["Nationality",     report.subject_nationality || "N/A"],
      ["Date of Birth",   report.subject_dob || "N/A"],
      ["ID Number",       report.subject_id_number || "N/A"],
      ["GDPR Consent",    report.gdpr_consent ? "Yes" : "No"],
      ["Data Region",     report.data_retention_region || "N/A"],
      ["Assigned To",     report.assigned_name || report.assigned_to || "Unassigned"],
    ];
    twoColTable(doc, subjectFields, 165);

    const afterTable = doc.y + 10;

    // ─── Risk summary ────────────────────────────────────────────────────────
    sectionHeader(doc, "RISK ASSESSMENT SUMMARY", afterTable + 5);
    const riskFields: [string, string][] = [
      ["Overall Risk Rating", RISK_LABELS[report.risk_rating] ?? "Unrated"],
      ["Risk Score",          report.risk_score != null ? `${report.risk_score}/100` : "N/A"],
      ["PEP Match",           report.pep_match ? "YES — PEP entity identified" : "No match"],
      ["Sanctions Match",     report.sanctions_match ? "YES — Sanctions hit identified" : "No match"],
      ["Adverse Media",       report.adverse_media_flag ? "YES — Adverse media detected" : "None detected"],
      ["Report Status",       String(report.status ?? "").replace(/_/g, " ").toUpperCase() || "N/A"],
      ["Created",             formatDate(report.created_at)],
      ["Last Updated",        formatDate(report.updated_at)],
    ];
    twoColTable(doc, riskFields, doc.y + 10);

    // ─── AI Narrative ────────────────────────────────────────────────────────
    if (report.ai_narrative) {
      sectionHeader(doc, "AI-GENERATED NARRATIVE", doc.y + 15);
      doc.fillColor("#334155").fontSize(9).font("Helvetica")
         .text(report.ai_narrative, 50, doc.y + 8, { width: W, align: "justify", lineGap: 3 });
    }

    // ─── Summary / Notes ─────────────────────────────────────────────────────
    if (report.summary) {
      sectionHeader(doc, "ANALYST NOTES", doc.y + 15);
      doc.fillColor("#334155").fontSize(9).font("Helvetica")
         .text(report.summary, 50, doc.y + 8, { width: W, align: "justify", lineGap: 3 });
    }

    // ─── Screening results ───────────────────────────────────────────────────
    if (screenRows.length > 0) {
      sectionHeader(doc, `SCREENING RESULTS (${screenRows.length})`, doc.y + 15);
      for (const sr of screenRows) {
        const statusColor = sr.status === "confirmed_match" ? "#ef4444" : sr.status === "false_positive" ? "#22c55e" : "#f59e0b";
        doc.fillColor(statusColor).fontSize(8).font("Helvetica-Bold")
           .text(`[${(sr.status ?? "pending").replace(/_/g, " ").toUpperCase()}]  ${sr.match_type?.toUpperCase() ?? "MATCH"} — ${sr.matched_name ?? "Unknown"}`, 50, doc.y + 6);
        if (sr.match_details) {
          doc.fillColor("#64748b").fontSize(8).font("Helvetica")
             .text(sr.match_details, 60, doc.y + 3, { width: W - 10 });
        }
        doc.moveDown(0.5);
      }
    }

    // ─── Footer ──────────────────────────────────────────────────────────────
    const pageHeight = doc.page.height;
    doc.fillColor("#94a3b8").rect(50, pageHeight - 50, W, 1).fill();
    doc.fillColor("#94a3b8").fontSize(8).font("Helvetica")
       .text(
         `TriveraCore — Confidential  ·  Report Ref: ${report.report_ref || reportId}  ·  ${formatDate(new Date())}`,
         50, pageHeight - 40, { width: W, align: "center" }
       );

    doc.end();
  } catch (err: any) {
    if (conn) { try { await conn.end(); } catch {} }
    logger.error({ err: err }, "[DD PDF Export]");
    if (!res.headersSent) res.status(500).json({ error: err.message });
  }
});

// ─── Helpers ────────────────────────────────────────────────────────────────

function sectionHeader(doc: PDFKit.PDFDocument, title: string, y: number) {
  doc.fillColor("#1e40af").rect(50, y, 595 - 100, 18).fill();
  doc.fillColor("#ffffff").fontSize(9).font("Helvetica-Bold")
     .text(title, 55, y + 4);
}

function twoColTable(doc: PDFKit.PDFDocument, rows: [string, string][], startY: number) {
  let y = startY;
  const colW = (595 - 100) / 2;
  for (let i = 0; i < rows.length; i += 2) {
    const bg = Math.floor(i / 2) % 2 === 0 ? "#f8fafc" : "#ffffff";
    doc.fillColor(bg).rect(50, y, 595 - 100, 16).fill();
    // Left cell
    doc.fillColor("#64748b").fontSize(8).font("Helvetica-Bold").text(rows[i][0] + ":", 55, y + 4, { width: colW * 0.4 });
    doc.fillColor("#1e293b").fontSize(8).font("Helvetica").text(rows[i][1] ?? "N/A", 55 + colW * 0.4, y + 4, { width: colW * 0.55 });
    // Right cell
    if (rows[i + 1]) {
      doc.fillColor("#64748b").fontSize(8).font("Helvetica-Bold").text(rows[i + 1][0] + ":", 50 + colW + 5, y + 4, { width: colW * 0.4 });
      doc.fillColor("#1e293b").fontSize(8).font("Helvetica").text(rows[i + 1][1] ?? "N/A", 50 + colW + 5 + colW * 0.4, y + 4, { width: colW * 0.55 });
    }
    y += 16;
  }
  doc.y = y;
}
