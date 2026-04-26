/**
 * corridorPdfExport.ts — Generate a formatted PDF for a Threat Corridor Report
 * Uses jsPDF + jspdf-autotable for professional table rendering.
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export interface CorridorReportData {
  countryA: string;
  countryB: string;
  countryCodeA: string;
  countryCodeB: string;
  corridorRiskRating: string;
  corridorRiskScore: number;
  executiveSummary: string;
  comparisonTable: { dimension: string; countryA: string; countryB: string; delta: string }[];
  sharedThreats: string[];
  uniqueThreatsA: string[];
  uniqueThreatsB: string[];
  travelRecommendations: string[];
  mitigations: string[];
  analystNotes: string;
  osintCountA: number;
  osintCountB: number;
  generatedAt: string;
  generatedBy: string;
}

const BRAND_DARK = [15, 23, 42] as const;     // slate-900
const BRAND_ACCENT = [16, 185, 129] as const;  // emerald-500
const BRAND_LIGHT = [241, 245, 249] as const;  // slate-100
const TEXT_DARK = [30, 41, 59] as const;        // slate-800
const TEXT_MED = [100, 116, 139] as const;      // slate-500

function ratingColor(rating: string): [number, number, number] {
  const r = rating?.toLowerCase() ?? "";
  if (r.includes("critical")) return [220, 38, 38];
  if (r.includes("high")) return [234, 88, 12];
  if (r.includes("medium") || r.includes("moderate")) return [202, 138, 4];
  if (r.includes("low")) return [22, 163, 74];
  return [100, 116, 139];
}

function wrapText(doc: jsPDF, text: string, maxWidth: number): string[] {
  return doc.splitTextToSize(text, maxWidth) as string[];
}

export function generateCorridorPdf(data: CorridorReportData): void {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  // ─── Header Banner ─────────────────────────────────────────────────
  doc.setFillColor(...BRAND_DARK);
  doc.rect(0, 0, pageWidth, 42, "F");

  doc.setFillColor(...BRAND_ACCENT);
  doc.rect(0, 42, pageWidth, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(16, 185, 129);
  doc.text("TRIVERACORE  |  THREAT CORRIDOR REPORT", margin, 14);

  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text(`${data.countryA}  ↔  ${data.countryB}`, margin, 28);

  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated ${new Date(data.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}  |  Analyst: ${data.generatedBy}`, margin, 37);

  y = 52;

  // ─── Risk Score Badge ──────────────────────────────────────────────
  const badgeColor = ratingColor(data.corridorRiskRating);
  doc.setFillColor(...badgeColor);
  doc.roundedRect(margin, y, 50, 14, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(`${data.corridorRiskRating?.toUpperCase() ?? "UNKNOWN"}`, margin + 5, y + 6);
  doc.setFontSize(8);
  doc.text(`Score: ${data.corridorRiskScore}/100`, margin + 5, y + 11);

  // OSINT counts
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...TEXT_MED);
  doc.text(`OSINT sources: ${data.countryA} (${data.osintCountA}) | ${data.countryB} (${data.osintCountB})`, margin + 55, y + 8);

  y += 22;

  // ─── Executive Summary ─────────────────────────────────────────────
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...BRAND_DARK);
  doc.text("EXECUTIVE SUMMARY", margin, y);
  y += 2;
  doc.setFillColor(...BRAND_ACCENT);
  doc.rect(margin, y, 30, 0.6, "F");
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT_DARK);
  const summaryLines = wrapText(doc, data.executiveSummary || "No summary available.", contentWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.2 + 6;

  // ─── Comparison Table ──────────────────────────────────────────────
  if (data.comparisonTable?.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...BRAND_DARK);
    doc.text("RISK DIMENSION COMPARISON", margin, y);
    y += 2;
    doc.setFillColor(...BRAND_ACCENT);
    doc.rect(margin, y, 30, 0.6, "F");
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [["Dimension", data.countryA, data.countryB, "Delta"]],
      body: data.comparisonTable.map(r => [r.dimension, r.countryA, r.countryB, r.delta]),
      margin: { left: margin, right: margin },
      styles: { fontSize: 8, cellPadding: 2.5, textColor: TEXT_DARK as unknown as number[] },
      headStyles: { fillColor: BRAND_DARK as unknown as number[], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: BRAND_LIGHT as unknown as number[] },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 40 },
        3: { halign: "center", cellWidth: 22 },
      },
    });

    y = (doc as any).lastAutoTable?.finalY + 8 || y + 40;
  }

  // ─── Shared Threats ────────────────────────────────────────────────
  const addBulletSection = (title: string, items: string[], checkPage = true) => {
    if (!items?.length) return;
    if (checkPage && y > 260) { doc.addPage(); y = 20; }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...BRAND_DARK);
    doc.text(title, margin, y);
    y += 2;
    doc.setFillColor(...BRAND_ACCENT);
    doc.rect(margin, y, 30, 0.6, "F");
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_DARK);
    for (const item of items) {
      if (y > 275) { doc.addPage(); y = 20; }
      const lines = wrapText(doc, `•  ${item}`, contentWidth - 4);
      doc.text(lines, margin + 2, y);
      y += lines.length * 4.2 + 1.5;
    }
    y += 4;
  };

  addBulletSection("SHARED THREATS", data.sharedThreats);
  addBulletSection(`UNIQUE THREATS — ${data.countryA?.toUpperCase()}`, data.uniqueThreatsA);
  addBulletSection(`UNIQUE THREATS — ${data.countryB?.toUpperCase()}`, data.uniqueThreatsB);
  addBulletSection("TRAVEL RECOMMENDATIONS", data.travelRecommendations);
  addBulletSection("MITIGATIONS", data.mitigations);

  // ─── Analyst Notes ─────────────────────────────────────────────────
  if (data.analystNotes) {
    if (y > 250) { doc.addPage(); y = 20; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...BRAND_DARK);
    doc.text("ANALYST NOTES", margin, y);
    y += 2;
    doc.setFillColor(...BRAND_ACCENT);
    doc.rect(margin, y, 30, 0.6, "F");
    y += 5;

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, y - 1, contentWidth, 20, 1.5, 1.5, "F");
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...TEXT_MED);
    const noteLines = wrapText(doc, data.analystNotes, contentWidth - 8);
    doc.text(noteLines, margin + 4, y + 3);
    y += Math.max(20, noteLines.length * 4.2 + 6);
  }

  // ─── Footer on every page ──────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageH = doc.internal.pageSize.getHeight();
    doc.setFillColor(...BRAND_DARK);
    doc.rect(0, pageH - 10, pageWidth, 10, "F");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("TRIVERACORE — CONFIDENTIAL", margin, pageH - 4);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin - 20, pageH - 4);
  }

  // ─── Save ──────────────────────────────────────────────────────────
  const filename = `Corridor_Report_${data.countryA?.replace(/\s+/g, "_")}_${data.countryB?.replace(/\s+/g, "_")}_${new Date(data.generatedAt).toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
}
