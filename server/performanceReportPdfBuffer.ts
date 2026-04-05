/**
 * performanceReportPdfBuffer.ts
 *
 * Buffer-based PDF generators for scheduled email delivery.
 * Mirrors the logic in performanceReportPdf.ts but returns Buffer instead of
 * streaming to an Express response.
 */
import PDFDocument from "pdfkit";
import { rawQuery } from "./rawDb";

// ─── helpers (duplicated from performanceReportPdf.ts to avoid circular deps) ─
function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function fmtDate(d: string | Date): string {
  return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
// Regions are derived dynamically from query results — no hardcoded list
const C = {
  bg:     [10, 12, 20]   as [number,number,number],
  panel:  [18, 22, 36]   as [number,number,number],
  accent: [30, 144, 255] as [number,number,number],
  red:    [239, 68, 68]  as [number,number,number],
  orange: [249, 115, 22] as [number,number,number],
  yellow: [234, 179, 8]  as [number,number,number],
  green:  [34, 197, 94]  as [number,number,number],
  white:  [255, 255, 255] as [number,number,number],
  muted:  [140, 150, 170] as [number,number,number],
  border: [40, 50, 70]   as [number,number,number],
};
function drawHeader(doc: PDFKit.PDFDocument, title: string, subtitle: string, classification = "Confidential — DSS-3") {
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg);
  doc.roundedRect(doc.page.width / 2 - 100, 20, 200, 24, 4).fill(C.orange);
  doc.font("Helvetica-Bold").fontSize(9).fillColor(C.white)
    .text(classification, doc.page.width / 2 - 100, 27, { width: 200, align: "center" });
  doc.rect(40, 55, doc.page.width - 80, 36).fill(C.accent);
  doc.font("Helvetica-Bold").fontSize(14).fillColor(C.white)
    .text(`📋 ${title}`, 50, 64, { width: doc.page.width - 100 });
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
  doc.font("Helvetica").fontSize(7).fillColor(C.muted).text(label, x + 6, y + 8, { width: w - 12 });
  doc.font("Helvetica-Bold").fontSize(16).fillColor(color).text(value, x + 6, y + 20, { width: w - 12 });
}
function tableRow(doc: PDFKit.PDFDocument, cols: string[], widths: number[], x: number, y: number, isHeader = false, rowColor?: [number,number,number]) {
  const h = 16;
  if (rowColor) doc.rect(x, y, widths.reduce((a, b) => a + b, 0), h).fill(rowColor);
  let cx = x;
  cols.forEach((col, i) => {
    doc.font(isHeader ? "Helvetica-Bold" : "Helvetica")
      .fontSize(isHeader ? 7.5 : 7).fillColor(C.white)
      .text(String(col ?? "—"), cx + 4, y + 4, { width: widths[i] - 8, lineBreak: false });
    cx += widths[i];
  });
  return y + h;
}

/** Collect PDF chunks into a Buffer */
function pdfToBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}

// ─── WEEKLY PDF BUFFER ────────────────────────────────────────────────────────
export async function generateWeeklyPdfBuffer(weekStart: string): Promise<Buffer> {
  const weekEnd = addDays(weekStart, 6);
  const prevWeekStart = addDays(weekStart, -7);
  const prevWeekEnd = addDays(weekStart, -1);

  const [coreThis, corePrev] = await Promise.all([
    rawQuery<any>(`SELECT COUNT(*) as total,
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

  const regionRows = await rawQuery<any>(`SELECT COALESCE(region,'Global') as region,
    COUNT(*) as total,
    SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
    SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
    SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
   FROM cases WHERE deletedAt IS NULL AND DATE(updatedAt) BETWEEN ? AND ?
   GROUP BY region`, [weekStart, weekEnd]);

  const hoursRows = await rawQuery<any>(`SELECT COALESCE(region,'Global') as region,
    SUM(loggedHours) as hours
   FROM analyst_capacity WHERE weekStart = ? GROUP BY region`, [weekStart]);

  const schedRows = await rawQuery<any>(`SELECT COALESCE(region,'Global') as region,
    SUM(scheduledHours) as scheduled, SUM(loggedHours) as actual
   FROM analyst_capacity WHERE weekStart = ? GROUP BY region`, [weekStart]);

  const highlights = await rawQuery<any>(`SELECT title, priority, status, region
   FROM cases WHERE deletedAt IS NULL AND priority='high' AND DATE(updatedAt) BETWEEN ? AND ?
   ORDER BY updatedAt DESC LIMIT 8`, [weekStart, weekEnd]);

  const ct = coreThis[0] || {};
  const cp = corePrev[0] || {};
  const wow = (a: number, b: number) => b > 0 ? `${a >= b ? "+" : ""}${a - b} (${Math.round(((a-b)/b)*100)}%)` : "—";

  const doc = new PDFDocument({ size: "A4", margin: 0, compress: true });
  const bufferPromise = pdfToBuffer(doc);

  doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg);
  drawHeader(doc,
    `Weekly Performance Report — Week of ${fmtDate(weekStart)}`,
    `Period: ${fmtDate(weekStart)} – ${fmtDate(weekEnd)} | Generated: ${new Date().toLocaleString("en-GB")}`,
  );

  let y = 110;
  y = sectionHeader(doc, "🔑", "KEY METRICS", y);
  const kpiW = (doc.page.width - 80 - 15) / 4;
  kpiBox(doc, 40, y, kpiW, 52, "PRODUCTS COMPLETED", String(ct.completed ?? 0), C.accent);
  kpiBox(doc, 40 + kpiW + 5, y, kpiW, 52, "HI-PRIS", String(ct.hiPris ?? 0), C.red);
  kpiBox(doc, 40 + (kpiW + 5) * 2, y, kpiW, 52, "LIS", String(ct.lis ?? 0), C.yellow);
  kpiBox(doc, 40 + (kpiW + 5) * 3, y, kpiW, 52, "MONITORINGS", String(ct.monitorings ?? 0), C.green);
  y += 62;

  y = sectionHeader(doc, "📊", "CORE METRICS", y);
  const mW = [160, 80, 80, 80, 80, 80];
  y = tableRow(doc, ["Metric", "This Week", "Prev Week", "WoW Change", "Planned", "Variance"], mW, 40, y, true, C.accent);
  [
    ["Products Completed", ct.completed ?? 0, cp.completed ?? 0, wow(ct.completed ?? 0, cp.completed ?? 0), "—", "—"],
    ["Hi-Pris", ct.hiPris ?? 0, "—", "—", "—", "—"],
    ["LIS", ct.lis ?? 0, "—", "—", "—", "—"],
    ["Monitorings", ct.monitorings ?? 0, "—", "—", "—", "—"],
    ["Total Cases", ct.total ?? 0, cp.total ?? 0, wow(ct.total ?? 0, cp.total ?? 0), "—", "—"],
  ].forEach((row, i) => {
    y = tableRow(doc, row.map(String), mW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
  });
  y += 8;

  y = sectionHeader(doc, "🌍", "REGIONAL DISTRIBUTION", y);
  const rW = [100, 70, 70, 70, 70, 80];
  y = tableRow(doc, ["Region", "Products", "Hi-Pris", "LIS", "Monitorings", "Hours"], rW, 40, y, true, C.accent);
  const regionMap: Record<string, any> = {};
  regionRows.forEach((r: any) => { regionMap[r.region] = r; });
  const hoursMap: Record<string, number> = {};
  hoursRows.forEach((r: any) => { hoursMap[r.region] = parseFloat(r.hours) || 0; });
  const allRegions = Array.from(new Set([...Object.keys(regionMap), ...Object.keys(hoursMap)])).sort();
  const sortedRegions = allRegions.filter(r => r !== 'Global');
  if (allRegions.includes('Global')) sortedRegions.push('Global');
  sortedRegions.forEach((reg, i) => {
    const r = regionMap[reg] || {};
    y = tableRow(doc, [reg, r.total ?? 0, r.hiPris ?? 0, r.lis ?? 0, r.monitorings ?? 0, (hoursMap[reg] || 0).toFixed(1)],
      rW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
  });
  y += 8;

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
    y = tableRow(doc, [r.region, sched.toFixed(1), actual.toFixed(1), `${variance >= 0 ? "+" : ""}${variance.toFixed(1)}`, `${util}%`],
      sW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
  });
  const totalVar = totalActual - totalSched;
  y = tableRow(doc, ["TOTAL", totalSched.toFixed(1), totalActual.toFixed(1), `${totalVar >= 0 ? "+" : ""}${totalVar.toFixed(1)}`, totalSched > 0 ? `${Math.round((totalActual/totalSched)*100)}%` : "—"],
    sW, 40, y, true, C.accent);
  y += 8;

  if (y > doc.page.height - 120) { doc.addPage(); doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg); y = 40; }
  y = sectionHeader(doc, "🔥", "HIGHLIGHTS (HIGH PRIORITY CASES)", y);
  highlights.forEach((h: any, i: number) => {
    y = tableRow(doc, [h.title?.slice(0, 60) || "—", h.priority?.toUpperCase() || "—", h.status?.toUpperCase() || "—", h.region || "—"],
      [240, 70, 100, 70], 40, y, false, i % 2 === 0 ? C.panel : undefined);
  });

  doc.font("Helvetica").fontSize(7).fillColor(C.muted)
    .text(`Generated by TriveraCore Performance Reports | Weekly | ${new Date().toLocaleString("en-GB")}`,
      40, doc.page.height - 30, { width: doc.page.width - 80, align: "center" });
  doc.end();
  return bufferPromise;
}

// ─── MONTHLY PDF BUFFER ───────────────────────────────────────────────────────
export async function generateMonthlyPdfBuffer(year: number, month: number): Promise<Buffer> {
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const monthName = new Date(monthStart).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const [kpis, regionRows, timeAlloc, highlights] = await Promise.all([
    rawQuery<any>(`SELECT COUNT(*) as total,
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
    rawQuery<any>(`SELECT SUM(productionHours) as production, SUM(reviewHours) as review,
      SUM(trainingHours) as training, SUM(loggedHours) as total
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
  const bufferPromise = pdfToBuffer(doc);

  doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg);
  drawHeader(doc,
    `PERFORMANCE REPORT — MONTHLY`,
    `Period: ${monthName} | Generated: ${new Date().toLocaleString("en-GB")}`,
  );

  let y = 110;
  y = sectionHeader(doc, "🎯", "KEY HIGHLIGHTS", y);
  const kW = (doc.page.width - 80 - 15) / 4;
  kpiBox(doc, 40, y, kW, 52, "PRODUCTS", String(k.total ?? 0), C.accent);
  kpiBox(doc, 40 + kW + 5, y, kW, 52, "HI-PRIS", String(k.hiPris ?? 0), C.red);
  kpiBox(doc, 40 + (kW + 5) * 2, y, kW, 52, "MONITORINGS", String(k.monitorings ?? 0), C.green);
  kpiBox(doc, 40 + (kW + 5) * 3, y, kW, 52, "TOTAL HOURS", totalHrs.toFixed(1), C.yellow);
  y += 62;

  y = sectionHeader(doc, "🌍", "REGIONAL DISTRIBUTION", y);
  const regionMap: Record<string, any> = {};
  regionRows.forEach((r: any) => { regionMap[r.region] = r; });
  const dynRegions = Object.keys(regionMap).filter(r => r !== 'Global').sort();
  const mColCount = dynRegions.length + 3;
  const mBaseW = Math.max(60, Math.floor(420 / mColCount));
  const rW = [100, ...dynRegions.map(() => mBaseW), mBaseW, 80];
  y = tableRow(doc, ["Metric", ...dynRegions, "Global", "Top Region"], rW, 40, y, true, C.accent);
  const totalCases = regionRows.reduce((s: number, r: any) => s + (parseInt(r.total) || 0), 0);
  const totalHiPris = regionRows.reduce((s: number, r: any) => s + (parseInt(r.hiPris) || 0), 0);
  const totalMonitorings = regionRows.reduce((s: number, r: any) => s + (parseInt(r.monitorings) || 0), 0);
  const topRegion = regionRows.length ? regionRows.reduce((a: any, b: any) => (parseInt(a.total) || 0) > (parseInt(b.total) || 0) ? a : b).region : "—";
  [
    { label: "Products", key: "total", global: totalCases },
    { label: "Hi-Pris", key: "hiPris", global: totalHiPris },
    { label: "Monitorings", key: "monitorings", global: totalMonitorings },
  ].forEach((row, i) => {
    y = tableRow(doc,
      [row.label, ...dynRegions.map(r => String(regionMap[r]?.[row.key] ?? 0)), String(row.global), topRegion],
      rW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
  });
  y += 8;

  y = sectionHeader(doc, "⏱", "TIME ALLOCATION", y);
  const tW = [160, 80, 80, 80, 80];
  y = tableRow(doc, ["Category", "Hours", "% Share", "vs Target", "Status"], tW, 40, y, true, C.accent);
  const prodH = parseFloat(ta.production) || 0;
  const revH = parseFloat(ta.review) || 0;
  const trainH = parseFloat(ta.training) || 0;
  const nonCoreH = Math.max(0, totalHrs - prodH - revH - trainH);
  [
    { label: "Production", hours: prodH, target: 60 },
    { label: "Review", hours: revH, target: 20 },
    { label: "Training", hours: trainH, target: 10 },
    { label: "Non-Core", hours: nonCoreH, target: 10 },
  ].forEach((row, i) => {
    const pct = totalHrs > 0 ? Math.round((row.hours / totalHrs) * 100) : 0;
    const status = Math.abs(pct - row.target) <= 5 ? "✓ On Target" : pct > row.target ? "▲ Over" : "▼ Under";
    y = tableRow(doc, [row.label, row.hours.toFixed(1), `${pct}%`, `${row.target}%`, status],
      tW, 40, y, false, i % 2 === 0 ? C.panel : undefined);
  });
  y += 8;

  if (y > doc.page.height - 120) { doc.addPage(); doc.rect(0, 0, doc.page.width, doc.page.height).fill(C.bg); y = 40; }
  y = sectionHeader(doc, "🔥", "HIGH PRIORITY CASES", y);
  highlights.forEach((h: any, i: number) => {
    y = tableRow(doc, [h.title?.slice(0, 60) || "—", h.priority?.toUpperCase() || "—", h.status?.toUpperCase() || "—", h.region || "—"],
      [240, 70, 100, 70], 40, y, false, i % 2 === 0 ? C.panel : undefined);
  });

  doc.font("Helvetica").fontSize(7).fillColor(C.muted)
    .text(`Generated by TriveraCore Performance Reports | Monthly | ${new Date().toLocaleString("en-GB")}`,
      40, doc.page.height - 30, { width: doc.page.width - 80, align: "center" });
  doc.end();
  return bufferPromise;
}
