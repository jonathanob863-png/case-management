/**
 * performanceReportPdf.ts
 *
 * Express router that generates PDFs for Weekly and Monthly performance reports.
 * GET /api/reports/weekly-pdf?weekStart=YYYY-MM-DD
 * GET /api/reports/monthly-pdf?year=YYYY&month=MM
 *
 * Uses PDFKit to produce a formatted document matching the DSS-3 reference layout.
 */
import { Router } from "express";
import PDFDocument from "pdfkit";
import { rawQuery } from "./rawDb";
import { logger } from "./logger";

export const performanceReportPdfRouter = Router();

// ─── helpers ──────────────────────────────────────────────────────────────────
function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function fmtDate(d: string | Date): string {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// Regions are derived dynamically from query results — no hardcoded list

// ─── colour palette ───────────────────────────────────────────────────────────
const C = {
  bg:      [10, 12, 20] as [number,number,number],
  panel:   [18, 22, 36] as [number,number,number],
  accent:  [30, 144, 255] as [number,number,number],
  red:     [239, 68, 68] as [number,number,number],
  orange:  [249, 115, 22] as [number,number,number],
  yellow:  [234, 179, 8] as [number,number,number],
  green:   [34, 197, 94] as [number,number,number],
  white:   [255, 255, 255] as [number,number,number],
  muted:   [140, 150, 170] as [number,number,number],
  border:  [40, 50, 70] as [number,number,number],
};

function rgb(doc: PDFKit.PDFDocument, color: [number,number,number]) {
  return doc.fillColor(color);
}

function drawHeader(doc: PDFKit.PDFDocument, title: string, subtitle: string, classification = "Confidential — DSS-3") {
  // Background
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg);

  // Classification banner
  doc.roundedRect(doc.page.width / 2 - 100, 20, 200, 24, 4)
    .fill(C.orange);
  doc.font("Helvetica-Bold").fontSize(9).fillColor(C.white)
    .text(classification, doc.page.width / 2 - 100, 27, { width: 200, align: "center" });

  // Title bar
  doc.rect(40, 55, doc.page.width - 80, 36).fill(C.accent);
  doc.font("Helvetica-Bold").fontSize(14).fillColor(C.white)
    .text(`📋 ${title}`, 50, 64, { width: doc.page.width - 100 });

  // Subtitle
  doc.font("Helvetica").fontSize(9).fillColor(C.muted)
    .text(subtitle, 40, 97, { width: doc.page.width - 80 });

  doc.moveDown(0.5);
}

function sectionHeader(doc: PDFKit.PDFDocument, emoji: string, title: string, y: number) {
  doc.font("Helvetica-Bold").fontSize(11).fillColor(C.green)
    .text(`${emoji} ${title}`, 40, y);
  doc.moveTo(40, y + 16).lineTo(doc.page.width - 40, y + 16)
    .strokeColor(C.border).lineWidth(0.5).stroke();
  return y + 22;
}

function kpiBox(doc: PDFKit.PDFDocument, x: number, y: number, w: number, h: number, label: string, value: string, color: [number,number,number]) {
  doc.rect(x, y, w, h).fill(C.panel);
  doc.rect(x, y, w, 2).fill(color);
  doc.font("Helvetica").fontSize(7).fillColor(C.muted)
    .text(label, x + 6, y + 8, { width: w - 12 });
  doc.font("Helvetica-Bold").fontSize(16).fillColor(color)
    .text(value, x + 6, y + 20, { width: w - 12 });
}

function tableRow(doc: PDFKit.PDFDocument, cols: string[], widths: number[], x: number, y: number, isHeader = false, rowColor?: [number,number,number]) {
  const h = 16;
  if (rowColor) doc.rect(x, y, widths.reduce((a, b) => a + b, 0), h).fill(rowColor);
  let cx = x;
  cols.forEach((col, i) => {
    doc.font(isHeader ? "Helvetica-Bold" : "Helvetica")
      .fontSize(isHeader ? 7.5 : 7)
      .fillColor(isHeader ? C.white : C.white)
      .text(String(col ?? "—"), cx + 4, y + 4, { width: widths[i] - 8, lineBreak: false });
    cx += widths[i];
  });
  return y + h;
}

// ─── WEEKLY PDF ───────────────────────────────────────────────────────────────
performanceReportPdfRouter.get("/weekly-pdf", async (req, res) => {
  const weekStart = String(req.query.weekStart || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
    return res.status(400).json({ error: "weekStart must be YYYY-MM-DD" });
  }
  const weekEnd = addDays(weekStart, 6);
  const prevWeekStart = addDays(weekStart, -7);
  const prevWeekEnd = addDays(weekStart, -1);

  try {
    // ── Fetch data ──────────────────────────────────────────────────────────
    const [coreThis, corePrev] = await Promise.all([
      rawQuery<any>(`SELECT
        COUNT(*) as total,
        SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
        SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
        SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings,
        SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed
       FROM cases WHERE deletedAt IS NULL AND DATE(updatedAt) BETWEEN ? AND ?`,
        [weekStart, weekEnd]),
      rawQuery<any>(`SELECT COUNT(*) as total, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed
       FROM cases WHERE deletedAt IS NULL AND DATE(updatedAt) BETWEEN ? AND ?`,
        [prevWeekStart, prevWeekEnd]),
    ]);

    const regionRows = await rawQuery<any>(`SELECT
      COALESCE(region,'Global') as region,
      COUNT(*) as total,
      SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
      SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
      SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
     FROM cases WHERE deletedAt IS NULL AND DATE(updatedAt) BETWEEN ? AND ?
     GROUP BY region`, [weekStart, weekEnd]);

    const hoursRows = await rawQuery<any>(`SELECT
      COALESCE(region,'Global') as region,
      SUM(loggedHours) as hours
     FROM analyst_capacity WHERE weekStart = ? GROUP BY region`, [weekStart]);

    const schedRows = await rawQuery<any>(`SELECT
      COALESCE(region,'Global') as region,
      SUM(allocatedHours) as scheduled,
      SUM(loggedHours) as actual
     FROM analyst_capacity WHERE weekStart = ? GROUP BY region`, [weekStart]);

    const highlights = await rawQuery<any>(`SELECT title, priority, status, region
     FROM cases WHERE deletedAt IS NULL AND priority='high' AND DATE(updatedAt) BETWEEN ? AND ?
     ORDER BY updatedAt DESC LIMIT 8`, [weekStart, weekEnd]);

    const ct = coreThis[0] || {};
    const cp = corePrev[0] || {};
    const wow = (a: number, b: number) => b > 0 ? `${a >= b ? "+" : ""}${a - b} (${Math.round(((a-b)/b)*100)}%)` : "—";

    // ── Build PDF ────────────────────────────────────────────────────────────
    const doc = new PDFDocument({ size: "A4", margin: 0, compress: true });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="weekly-report-${weekStart}.pdf"`);
    doc.pipe(res);

    // Page background
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg);

    drawHeader(doc,
      `Weekly Performance Report — Week of ${fmtDate(weekStart)}`,
      `Period: ${fmtDate(weekStart)} – ${fmtDate(weekEnd)} | Generated: ${new Date().toLocaleString("en-GB")}`,
    );

    let y = 110;

    // ── KPI strip ──────────────────────────────────────────────────────────
    y = sectionHeader(doc, "🔑", "KEY METRICS", y);
    const kpiW = (doc.page.width - 80 - 15) / 4;
    kpiBox(doc, 40, y, kpiW, 52, "PRODUCTS COMPLETED", String(ct.completed ?? 0), C.accent);
    kpiBox(doc, 40 + kpiW + 5, y, kpiW, 52, "HI-PRIS", String(ct.hiPris ?? 0), C.red);
    kpiBox(doc, 40 + (kpiW + 5) * 2, y, kpiW, 52, "LIS", String(ct.lis ?? 0), C.yellow);
    kpiBox(doc, 40 + (kpiW + 5) * 3, y, kpiW, 52, "MONITORINGS", String(ct.monitorings ?? 0), C.green);
    y += 62;

    // ── Core Metrics table ─────────────────────────────────────────────────
    y = sectionHeader(doc, "📊", "CORE METRICS", y);
    const mW = [160, 80, 80, 80, 80, 80];
    y = tableRow(doc, ["Metric", "This Week", "Prev Week", "WoW Change", "Planned", "Variance"], mW, 40, y, true, C.accent);
    const mRows = [
      ["Products Completed", ct.completed ?? 0, cp.completed ?? 0, wow(ct.completed ?? 0, cp.completed ?? 0), "—", "—"],
      ["Hi-Pris", ct.hiPris ?? 0, "—", "—", "—", "—"],
      ["LIS", ct.lis ?? 0, "—", "—", "—", "—"],
      ["Monitorings", ct.monitorings ?? 0, "—", "—", "—", "—"],
      ["Total Cases", ct.total ?? 0, cp.total ?? 0, wow(ct.total ?? 0, cp.total ?? 0), "—", "—"],
    ];
    mRows.forEach((row, i) => {
      y = tableRow(doc, row.map(String), mW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
    });
    y += 8;

    // ── Regional Distribution ──────────────────────────────────────────────
    y = sectionHeader(doc, "🌍", "REGIONAL DISTRIBUTION", y);
    const rW = [100, 70, 70, 70, 70, 80];
    y = tableRow(doc, ["Region", "Products", "Hi-Pris", "LIS", "Monitorings", "Hours"], rW, 40, y, true, C.accent);
    const regionMap: Record<string, any> = {};
    regionRows.forEach((r: any) => { regionMap[r.region] = r; });
    const hoursMap: Record<string, number> = {};
    hoursRows.forEach((r: any) => { hoursMap[r.region] = parseFloat(r.hours) || 0; });
    const allRegions = Array.from(new Set([...Object.keys(regionMap), ...Object.keys(hoursMap)])).sort();
    // Ensure Global is last
    const sortedRegions = allRegions.filter(r => r !== 'Global');
    if (allRegions.includes('Global')) sortedRegions.push('Global');
    sortedRegions.forEach((reg, i) => {
      const r = regionMap[reg] || {};
      y = tableRow(doc,
        [reg, r.total ?? 0, r.hiPris ?? 0, r.lis ?? 0, r.monitorings ?? 0, (hoursMap[reg] || 0).toFixed(1)],
        rW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
    });
    y += 8;

    // ── Staffing vs Actual ─────────────────────────────────────────────────
    y = sectionHeader(doc, "⚡", "STAFFING COMPARISON (SCHEDULED vs ACTUAL)", y);
    const sW = [100, 100, 100, 100, 80];
    y = tableRow(doc, ["Region", "Scheduled Hrs", "Actual Hrs", "Variance", "% Util"], sW, 40, y, true, C.accent);
    let totalSched = 0, totalActual = 0;
    schedRows.forEach((r: any, i: number) => {
      const sched = parseFloat(r.scheduled) || 0;
      const actual = parseFloat(r.actual) || 0;
      const variance = actual - sched;
      const util = sched > 0 ? Math.round((actual / sched) * 100) : 0;
      totalSched += sched; totalActual += actual;
      y = tableRow(doc,
        [r.region, sched.toFixed(1), actual.toFixed(1), `${variance >= 0 ? "+" : ""}${variance.toFixed(1)}`, `${util}%`],
        sW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
    });
    const totalVar = totalActual - totalSched;
    y = tableRow(doc,
      ["TOTAL", totalSched.toFixed(1), totalActual.toFixed(1), `${totalVar >= 0 ? "+" : ""}${totalVar.toFixed(1)}`, totalSched > 0 ? `${Math.round((totalActual/totalSched)*100)}%` : "—"],
      sW, 40, y, true, C.accent);
    y += 8;

    // ── Highlights ─────────────────────────────────────────────────────────
    if (y > doc.page.height - 120) { doc.addPage(); doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg); y = 40; }
    y = sectionHeader(doc, "🔥", "HIGHLIGHTS (HIGH PRIORITY CASES)", y);
    highlights.forEach((h: any, i: number) => {
      y = tableRow(doc,
        [h.title?.slice(0, 60) || "—", h.priority?.toUpperCase() || "—", h.status?.toUpperCase() || "—", h.region || "—"],
        [240, 70, 100, 70], 40, y, false, i % 2 === 0 ? C.panel : undefined);
    });

    // Footer
    doc.font("Helvetica").fontSize(7).fillColor(C.muted)
      .text(`Generated by TriveraCore Performance Reports | Weekly | ${new Date().toLocaleString("en-GB")}`,
        40, doc.page.height - 30, { width: doc.page.width - 80, align: "center" });

    doc.end();
  } catch (err: any) {
    logger.error({ err: err?.message }, "[WeeklyPDF] Error:");
    if (!res.headersSent) res.status(500).json({ error: "PDF generation failed" });
  }
});

// ─── MONTHLY PDF ──────────────────────────────────────────────────────────────
performanceReportPdfRouter.get("/monthly-pdf", async (req, res) => {
  const year = parseInt(String(req.query.year || new Date().getUTCFullYear()));
  const month = parseInt(String(req.query.month || new Date().getUTCMonth() + 1));
  if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
    return res.status(400).json({ error: "year and month required" });
  }

  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const monthName = new Date(monthStart).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  try {
    const [kpis, regionRows, timeAlloc, highlights] = await Promise.all([
      rawQuery<any>(`SELECT
        COUNT(*) as total,
        SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
        SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
        SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings,
        SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed
       FROM cases WHERE deletedAt IS NULL AND DATE(updatedAt) >= ? AND DATE(updatedAt) < ?`,
        [monthStart, nextMonth]),
      rawQuery<any>(`SELECT COALESCE(region,'Global') as region,
        COUNT(*) as total,
        SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
        SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
        SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
       FROM cases WHERE deletedAt IS NULL AND DATE(updatedAt) >= ? AND DATE(updatedAt) < ?
       GROUP BY region`, [monthStart, nextMonth]),
      rawQuery<any>(`SELECT
        SUM(allocatedHours) as production,
        SUM(meetingHours) as review,
        SUM(trainingHours) as training,
        SUM(loggedHours) as total
       FROM analyst_capacity WHERE weekStart >= ? AND weekStart < ?`,
        [monthStart, nextMonth]),
      rawQuery<any>(`SELECT title, priority, region, status FROM cases
       WHERE deletedAt IS NULL AND priority='high' AND DATE(updatedAt) >= ? AND DATE(updatedAt) < ?
       ORDER BY updatedAt DESC LIMIT 10`, [monthStart, nextMonth]),
    ]);

    const k = kpis[0] || {};
    const ta = timeAlloc[0] || {};
    const totalHrs = parseFloat(ta.total) || 0;

    const doc = new PDFDocument({ size: "A4", margin: 0, compress: true });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="monthly-report-${year}-${String(month).padStart(2,"0")}.pdf"`);
    doc.pipe(res);

    doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg);

    drawHeader(doc,
      `PERFORMANCE REPORT — MONTHLY`,
      `Period: ${monthName} | Generated: ${new Date().toLocaleString("en-GB")}`,
    );

    let y = 110;

    // ── Key Highlights KPIs ────────────────────────────────────────────────
    y = sectionHeader(doc, "🎯", "KEY HIGHLIGHTS", y);
    const kW = (doc.page.width - 80 - 15) / 4;
    kpiBox(doc, 40, y, kW, 52, "PRODUCTS", String(k.total ?? 0), C.accent);
    kpiBox(doc, 40 + kW + 5, y, kW, 52, "HI-PRIS", String(k.hiPris ?? 0), C.red);
    kpiBox(doc, 40 + (kW + 5) * 2, y, kW, 52, "MONITORINGS", String(k.monitorings ?? 0), C.green);
    kpiBox(doc, 40 + (kW + 5) * 3, y, kW, 52, "TOTAL HOURS", totalHrs.toFixed(1), C.yellow);
    y += 62;

    // ── Regional Distribution ──────────────────────────────────────────────
    y = sectionHeader(doc, "🌍", "REGIONAL DISTRIBUTION", y);
    const regionMap: Record<string, any> = {};
    regionRows.forEach((r: any) => { regionMap[r.region] = r; });
    const dynRegions = Object.keys(regionMap).filter(r => r !== 'Global').sort();
    const colCount = dynRegions.length + 3; // Metric + regions + Global + Top Region
    const baseW = Math.max(60, Math.floor(420 / colCount));
    const rW = [100, ...dynRegions.map(() => baseW), baseW, 80];
    y = tableRow(doc, ["Metric", ...dynRegions, "Global", "Top Region"], rW, 40, y, true, C.accent);
    const metrics = [
      { label: "Products", key: "total" },
      { label: "Hi-Pris", key: "hiPris" },
      { label: "LIS", key: "lis" },
      { label: "Monitorings", key: "monitorings" },
    ];
    metrics.forEach((m, i) => {
      const vals = dynRegions.map(r => parseInt(regionMap[r]?.[m.key]) || 0);
      const globalVal = vals.reduce((a, b) => a + b, 0);
      const topRegion = dynRegions[vals.indexOf(Math.max(...vals))] || "—";
      y = tableRow(doc,
        [m.label, ...vals.map(String), String(globalVal), topRegion],
        rW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
    });
    y += 8;

    // ── Time Allocation ────────────────────────────────────────────────────
    y = sectionHeader(doc, "⚡", "TIME ALLOCATION", y);
    const tW = [140, 80, 80, 80, 80];
    y = tableRow(doc, ["Category", "Total Hrs", "Avg/Wk", "% Share", "Status"], tW, 40, y, true, C.accent);
    const taRows = [
      ["Production", parseFloat(ta.production) || 0, "Core"],
      ["Review", parseFloat(ta.review) || 0, "Low"],
      ["Training", parseFloat(ta.training) || 0, "Growth"],
      ["Non-Core", Math.max(0, totalHrs - (parseFloat(ta.production)||0) - (parseFloat(ta.review)||0) - (parseFloat(ta.training)||0)), "Low"],
    ];
    taRows.forEach(([cat, hrs, status], i) => {
      const h = hrs as number;
      const pct = totalHrs > 0 ? `${Math.round((h / totalHrs) * 100)}%` : "0%";
      y = tableRow(doc,
        [cat as string, h.toFixed(1), (h / 4).toFixed(1), pct, status as string],
        tW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
    });
    y = tableRow(doc, ["TOTAL", totalHrs.toFixed(1), (totalHrs / 4).toFixed(1), "100%", "—"], tW, 40, y, true, C.accent);
    y += 8;

    // ── Highlights ─────────────────────────────────────────────────────────
    if (y > doc.page.height - 140) { doc.addPage(); doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg); y = 40; }
    y = sectionHeader(doc, "🔥", "HIGH PRIORITY CASES", y);
    const hW = [240, 70, 80, 80];
    y = tableRow(doc, ["Case Title", "Priority", "Status", "Region"], hW, 40, y, true, C.accent);
    highlights.forEach((h: any, i: number) => {
      y = tableRow(doc,
        [h.title?.slice(0, 55) || "—", h.priority?.toUpperCase() || "—", h.status?.toUpperCase() || "—", h.region || "—"],
        hW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
    });

    // Footer
    doc.font("Helvetica").fontSize(7).fillColor(C.muted)
      .text(`Generated by TriveraCore Performance Reports | Monthly | ${new Date().toLocaleString("en-GB")}`,
        40, doc.page.height - 30, { width: doc.page.width - 80, align: "center" });

    doc.end();
  } catch (err: any) {
    logger.error({ err: err?.message }, "[MonthlyPDF] Error:");
    if (!res.headersSent) res.status(500).json({ error: "PDF generation failed" });
  }
});
