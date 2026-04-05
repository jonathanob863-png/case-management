/**
 * performanceReports.ts
 *
 * Structured data aggregation for Weekly and Monthly Performance Reports.
 * Pulls from: cases, case_time_logs, analyst_capacity, schedule_entries,
 *             td_tasks, td_qc_status, osint_entries
 *
 * Designed to match the reference report formats exactly:
 *   Weekly:  Core Metrics, Regional Distribution, Hours Summary, Staffing vs Actual,
 *            Non-Core Hours by Area, Coming Week plan, Highlights
 *   Monthly: Key Highlights KPIs, Regional Distribution, Time Allocation,
 *            Quality Indicators, Cross-Regional Collaboration, 6-week Trend,
 *            Next Month Forecast, Live Incident Support
 */
import { router, protectedProcedure } from "../_core/trpc";
import { z } from "zod";
import { rawQuery, rawQueryScoped } from "../rawDb";

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Return Monday of the ISO week that contains dateStr (YYYY-MM-DD) */
function weekMonday(dateStr: string): string {
  const d = new Date(dateStr);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

/** ISO week key  e.g. "2026-W13" */
function isoWeekKey(dateStr: string): string {
  const d = new Date(dateStr);
  const jan4 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const startOfWeek1 = new Date(jan4);
  startOfWeek1.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7));
  const monday = new Date(weekMonday(dateStr));
  const weekNum = Math.round((monday.getTime() - startOfWeek1.getTime()) / 604800000) + 1;
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

/** Add N days to a YYYY-MM-DD string */
function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Regions are dynamically derived from DB queries (GROUP BY region) — no hardcoded list

// ─── router ───────────────────────────────────────────────────────────────────

export const performanceReportsRouter = router({

  // ══════════════════════════════════════════════════════════════════════════
  // WEEKLY REPORT DATA
  // ══════════════════════════════════════════════════════════════════════════
  getWeeklyReportData: protectedProcedure
    .input(z.object({
      weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // Monday YYYY-MM-DD
    }))
    .query(async ({ input }) => {
      const { weekStart } = input;
      const weekEnd = addDays(weekStart, 6);
      const prevWeekStart = addDays(weekStart, -7);
      const prevWeekEnd = addDays(weekStart, -1);
      const weekKey = isoWeekKey(weekStart);
      const prevWeekKey = isoWeekKey(prevWeekStart);

        // ── 1. Core Metrics: Products, Hi-Pris, LIS, Monitorings ─────────────
        const coreThis = await rawQuery<any>(`SELECT
            COUNT(*) as totalCases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings,
            SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed,
            SUM(CASE WHEN status IN ('in_progress','in_review') THEN 1 ELSE 0 END) as inProgress
           FROM cases
           WHERE deletedAt IS NULL
             AND DATE(updatedAt) BETWEEN ? AND ?`, [weekStart, weekEnd]);
        const coreThisRow = coreThis[0] || {};

        const corePrev = await rawQuery<any>(`SELECT
            COUNT(*) as totalCases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
           FROM cases
           WHERE deletedAt IS NULL
             AND DATE(updatedAt) BETWEEN ? AND ?`, [prevWeekStart, prevWeekEnd]);
        const corePrevRow = corePrev[0] || {};

        // ── 2. Regional Distribution ──────────────────────────────────────────
        const byRegion = await rawQuery<any>(`SELECT region,
            COUNT(*) as cases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
           FROM cases
           WHERE deletedAt IS NULL
             AND DATE(updatedAt) BETWEEN ? AND ?
           GROUP BY region`, [weekStart, weekEnd]);

        // ── 3. Hours Summary (from case_time_logs) ────────────────────────────
        const hoursByRegion = await rawQuery<any>(`SELECT
            tm.region,
            SUM(ctl.hoursLogged) as totalHours
           FROM case_time_logs ctl
           JOIN team_members tm ON tm.email = ctl.analystEmail
           WHERE ctl.logDate BETWEEN ? AND ?
           GROUP BY tm.region`, [weekStart, weekEnd]);

        const hoursByType = await rawQuery<any>(`SELECT activityType,
            SUM(hoursLogged) as hours
           FROM case_time_logs
           WHERE logDate BETWEEN ? AND ?
           GROUP BY activityType`, [weekStart, weekEnd]);

        const totalHoursRow = await rawQuery<any>(`SELECT SUM(hoursLogged) as total FROM case_time_logs WHERE logDate BETWEEN ? AND ?`, [weekStart, weekEnd]);

        // ── 4. Staffing: Scheduled vs Actual ─────────────────────────────────
        const scheduled = await rawQuery<any>(`SELECT region,
            COUNT(DISTINCT analyst_name) as analysts,
            COUNT(*) as scheduledDays
           FROM schedule_entries
           WHERE entry_date BETWEEN ? AND ?
           GROUP BY region`, [weekStart, weekEnd]);

        const actual = await rawQuery<any>(`SELECT tm.region,
            COUNT(DISTINCT ctl.analystName) as analysts,
            SUM(ctl.hoursLogged) as loggedHours
           FROM case_time_logs ctl
           JOIN team_members tm ON tm.email = ctl.analystEmail
           WHERE ctl.logDate BETWEEN ? AND ?
           GROUP BY tm.region`, [weekStart, weekEnd]);

        // capacity table (scheduled hours)
        const capacityRows = await rawQuery<any>(`SELECT region,
            SUM(availableHours) as scheduledHours,
            SUM(loggedHours) as loggedHours,
            COUNT(*) as analysts
           FROM analyst_capacity
           WHERE weekStart = ?
           GROUP BY region`, [weekKey]);

        // ── 5. Non-Core Hours by Area (td_tasks) ──────────────────────────────
        const nonCore = await rawQuery<any>(`SELECT areaOfFocus,
            SUM(hoursSpent) as hours,
            COUNT(*) as tasks
           FROM td_tasks
           WHERE deletedAt IS NULL
             AND weekKey = ?
           GROUP BY areaOfFocus
           ORDER BY hours DESC`, [weekKey]);

        // ── 6. Coming Week: Cases in queue ────────────────────────────────────
        const nextWeekStart = addDays(weekStart, 7);
        const nextWeekEnd = addDays(weekStart, 13);
        const comingWeek = await rawQuery<any>(`SELECT region,
            COUNT(*) as cases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
           FROM cases
           WHERE deletedAt IS NULL
             AND status IN ('new','in_progress')
             AND (dueDate BETWEEN ? AND ? OR dueDate IS NULL)
           GROUP BY region`, [nextWeekStart, nextWeekEnd]);

        // Coming week capacity
        const nextWeekKey = isoWeekKey(nextWeekStart);
        const nextCapacity = await rawQuery<any>(`SELECT region,
            SUM(availableHours) as scheduledHours,
            SUM(loggedHours) as loggedHours
           FROM analyst_capacity
           WHERE weekStart = ?
           GROUP BY region`, [nextWeekKey]);

        // ── 7. Highlights: High-pri and variance cases ────────────────────────
        const highlights = await rawQuery<any>(`SELECT caseRef, title, region, analyst, ahc, phc,
            ROUND(ahc - phc, 1) as variance,
            status, priority, isMonitoring, isLis
           FROM cases
           WHERE deletedAt IS NULL
             AND DATE(updatedAt) BETWEEN ? AND ?
             AND (priority='high' OR ABS(ahc - phc) > 2)
           ORDER BY priority DESC, ABS(ahc - phc) DESC
           LIMIT 20`, [weekStart, weekEnd]);

        // ── 8. Products Reviewed (completed non-monitoring cases) ─────────────
        const reviewed = await rawQuery<any>(`SELECT region, COUNT(*) as cnt
           FROM cases
           WHERE deletedAt IS NULL
             AND status='completed'
             AND isMonitoring=0
             AND DATE(completedDate) BETWEEN ? AND ?
           GROUP BY region`, [weekStart, weekEnd]);

        // ── 9. Cross-regional support ─────────────────────────────────────────
        const xrCases = await rawQuery<any>(`SELECT c.region as caseRegion,
            tm.region as analystRegion,
            COUNT(DISTINCT c.id) as cases,
            SUM(ctl.hoursLogged) as hours
           FROM case_time_logs ctl
           JOIN cases c ON c.id = ctl.caseId
           JOIN team_members tm ON tm.email = ctl.analystEmail
           WHERE ctl.logDate BETWEEN ? AND ?
             AND c.region != tm.region
           GROUP BY c.region, tm.region
           ORDER BY hours DESC`, [weekStart, weekEnd]);

        return {
          weekStart,
          weekEnd,
          weekKey,
          coreMetrics: {
            this: coreThisRow,
            prev: corePrevRow,
          },
          regionalDistribution: byRegion.map(r => ({
            region: r.region,
            cases: Number(r.cases),
            hiPris: Number(r.hiPris),
            lis: Number(r.lis),
            monitorings: Number(r.monitorings),
          })),
          hoursByRegion: hoursByRegion.map(r => ({
            region: r.region,
            hours: Number(r.totalHours || 0),
          })),
          hoursByType: hoursByType.map(r => ({
            type: r.activityType,
            hours: Number(r.hours || 0),
          })),
          totalHours: Number(totalHoursRow[0]?.total || 0),
          staffing: {
            scheduled: scheduled as any[],
            actual: actual as any[],
            capacity: capacityRows as any[],
          },
          nonCoreHours: nonCore as any[],
          comingWeek: {
            cases: comingWeek as any[],
            capacity: nextCapacity as any[],
            weekStart: nextWeekStart,
          },
          highlights: highlights as any[],
          reviewed: reviewed as any[],
          crossRegional: xrCases as any[],
        };
    }),

  // ══════════════════════════════════════════════════════════════════════════
  // WEEKLY TREND (6 weeks of historical data for Chart.js)
  // ══════════════════════════════════════════════════════════════════════════
  getWeeklyTrend: protectedProcedure
    .input(z.object({
      weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }))
    .query(async ({ input }) => {
      const { weekStart } = input;
      const trend: Array<{
        weekStart: string;
        weekKey: string;
        products: number;
        hiPris: number;
        lis: number;
        monitorings: number;
        totalHours: number;
        scheduledHours: number;
        actualHours: number;
      }> = [];

      for (let i = 5; i >= 0; i--) {
        const wStart = addDays(weekStart, -7 * i);
        const wEnd = addDays(wStart, 6);
        const wKey = isoWeekKey(wStart);

        const tw = await rawQuery<any>(`SELECT
            COUNT(*) as products,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
           FROM cases
           WHERE deletedAt IS NULL AND DATE(updatedAt) BETWEEN ? AND ?`, [wStart, wEnd]);

        const twHrs = await rawQuery<any>(`SELECT SUM(hoursLogged) as total FROM case_time_logs WHERE logDate BETWEEN ? AND ?`, [wStart, wEnd]);

        const capRow = await rawQuery<any>(`SELECT
            SUM(availableHours) as scheduledHours,
            SUM(loggedHours) as loggedHours
           FROM analyst_capacity WHERE weekStart = ?`, [wKey]);

        const r = tw[0] || {};
        const cap = capRow[0] || {};
        trend.push({
          weekStart: wStart,
          weekKey: wKey,
          products: Number(r.products || 0),
          hiPris: Number(r.hiPris || 0),
          lis: Number(r.lis || 0),
          monitorings: Number(r.monitorings || 0),
          totalHours: Number(twHrs[0]?.total || 0),
          scheduledHours: Number(cap.scheduledHours || 0),
          actualHours: Number(cap.loggedHours || 0),
        });
      }

      return { trend };
    }),

  // ══════════════════════════════════════════════════════════════════════════
  // MONTHLY REPORT DATA
  // ══════════════════════════════════════════════════════════════════════════
  getMonthlyReportData: protectedProcedure
    .input(z.object({
      year: z.number().int().min(2020).max(2030),
      month: z.number().int().min(1).max(12),
    }))
    .query(async ({ input }) => {
      const { year, month } = input;
      const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
      const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
      const monthEnd = addDays(nextMonth, -1);

      // Previous month
      const prevMonthNum = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;
      const prevMonthStart = `${prevYear}-${String(prevMonthNum).padStart(2, "0")}-01`;
      const prevNextMonth = prevMonthNum === 12 ? `${prevYear + 1}-01-01` : `${prevYear}-${String(prevMonthNum + 1).padStart(2, "0")}-01`;
      const prevMonthEnd = addDays(prevNextMonth, -1);

        // ── 1. Key Highlights KPIs ────────────────────────────────────────────
        const kpiThis = await rawQuery<any>(`SELECT
            COUNT(*) as totalCases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
           FROM cases
           WHERE deletedAt IS NULL
             AND DATE(updatedAt) BETWEEN ? AND ?`, [monthStart, monthEnd]);

        const kpiPrev = await rawQuery<any>(`SELECT
            COUNT(*) as totalCases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
           FROM cases
           WHERE deletedAt IS NULL
             AND DATE(updatedAt) BETWEEN ? AND ?`, [prevMonthStart, prevMonthEnd]);

        const totalHoursRow = await rawQuery<any>(`SELECT SUM(hoursLogged) as total FROM case_time_logs WHERE logDate BETWEEN ? AND ?`, [monthStart, monthEnd]);

        const prevHoursRow = await rawQuery<any>(`SELECT SUM(hoursLogged) as total FROM case_time_logs WHERE logDate BETWEEN ? AND ?`, [prevMonthStart, prevMonthEnd]);

        // ── 2. Regional Distribution ──────────────────────────────────────────
        const byRegion = await rawQuery<any>(`SELECT region,
            COUNT(*) as cases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
            SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
            SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
           FROM cases
           WHERE deletedAt IS NULL
             AND DATE(updatedAt) BETWEEN ? AND ?
           GROUP BY region`, [monthStart, monthEnd]);

        // ── 3. Time Allocation (hours by activity type) ───────────────────────
        const timeAlloc = await rawQuery<any>(`SELECT activityType,
            SUM(hoursLogged) as hours,
            COUNT(DISTINCT analystEmail) as analysts
           FROM case_time_logs
           WHERE logDate BETWEEN ? AND ?
           GROUP BY activityType
           ORDER BY hours DESC`, [monthStart, monthEnd]);

        // ── 4. Quality Indicators ─────────────────────────────────────────────
        // Products reviewed vs total, external review edits (TIS discrepancies from td_tasks)
        const reviewed = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM cases
           WHERE deletedAt IS NULL AND status='completed' AND isMonitoring=0
             AND DATE(completedDate) BETWEEN ? AND ?`, [monthStart, monthEnd]);

        const totalProducts = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM cases
           WHERE deletedAt IS NULL AND isMonitoring=0
             AND DATE(updatedAt) BETWEEN ? AND ?`, [monthStart, monthEnd]);

        const qcStatus = await rawQuery<any>(`SELECT status, COUNT(*) as cnt FROM td_qc_status
           WHERE weekKey >= ? AND weekKey <= ?
           GROUP BY status`, [`${year}-W01`, `${year}-W53`]);

        // ── 5. Cross-Regional Collaboration ──────────────────────────────────
        const xrCases = await rawQuery<any>(`SELECT c.region as caseRegion,
            tm.region as analystRegion,
            COUNT(DISTINCT c.id) as cases,
            SUM(ctl.hoursLogged) as hours,
            ROUND(SUM(ctl.hoursLogged) / NULLIF((SELECT SUM(hoursLogged) FROM case_time_logs WHERE logDate BETWEEN ? AND ?), 0) * 100, 1) as pctOfTotal
           FROM case_time_logs ctl
           JOIN cases c ON c.id = ctl.caseId
           JOIN team_members tm ON tm.email = ctl.analystEmail
           WHERE ctl.logDate BETWEEN ? AND ?
             AND c.region != tm.region
           GROUP BY c.region, tm.region
           ORDER BY hours DESC`, [monthStart, monthEnd, monthStart, monthEnd]);

        // ── 6. 6-Week Trend ───────────────────────────────────────────────────
        // Build 6 weekly data points ending at the last complete week of the month
        const trend: Array<{
          weekStart: string;
          weekKey: string;
          products: number;
          hiPris: number;
          lis: number;
          monitorings: number;
          totalHours: number;
        }> = [];

        // Find last Monday on or before monthEnd
        let trendWeek = weekMonday(monthEnd);
        for (let i = 0; i < 6; i++) {
          const wStart = addDays(trendWeek, -7 * i);
          const wEnd = addDays(wStart, 6);
          const wKey = isoWeekKey(wStart);
          const tw = await rawQuery<any>(`SELECT
              COUNT(*) as products,
              SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as hiPris,
              SUM(CASE WHEN isLis=1 THEN 1 ELSE 0 END) as lis,
              SUM(CASE WHEN isMonitoring=1 THEN 1 ELSE 0 END) as monitorings
             FROM cases
             WHERE deletedAt IS NULL AND DATE(updatedAt) BETWEEN ? AND ?`, [wStart, wEnd]);
          const twHrs = await rawQuery<any>(`SELECT SUM(hoursLogged) as total FROM case_time_logs WHERE logDate BETWEEN ? AND ?`, [wStart, wEnd]);
          const r = tw[0] || {};
          trend.unshift({
            weekStart: wStart,
            weekKey: wKey,
            products: Number(r.products || 0),
            hiPris: Number(r.hiPris || 0),
            lis: Number(r.lis || 0),
            monitorings: Number(r.monitorings || 0),
            totalHours: Number(twHrs[0]?.total || 0),
          });
        }

        // ── 7. Next Month Forecast ────────────────────────────────────────────
        // Simple trend-based: avg of last 3 weeks × weeks in next month
        const last3 = trend.slice(-3);
        const avgProducts = last3.reduce((s, w) => s + w.products, 0) / 3;
        const avgHiPris = last3.reduce((s, w) => s + w.hiPris, 0) / 3;
        const avgMonitorings = last3.reduce((s, w) => s + w.monitorings, 0) / 3;
        const weeksInNextMonth = 4.33;
        const forecast = {
          products: Math.round(avgProducts * weeksInNextMonth),
          hiPris: Math.round(avgHiPris * weeksInNextMonth),
          monitorings: Math.round(avgMonitorings * weeksInNextMonth),
          confidence: last3.length >= 3 ? "Medium" : "Low",
          method: "Weeks 1-2 vs 3-4 trend applied to current total",
        };

        // ── 8. Live Incident Support (LIS) ────────────────────────────────────
        const lisData = await rawQuery<any>(`SELECT region, COUNT(*) as cnt, AVG(ahc) as avgHrs
           FROM cases
           WHERE deletedAt IS NULL AND isLis=1
             AND DATE(updatedAt) BETWEEN ? AND ?
           GROUP BY region`, [monthStart, monthEnd]);

        const lisTotal = await rawQuery<any>(`SELECT COUNT(*) as cnt FROM cases
           WHERE deletedAt IS NULL AND isLis=1
             AND DATE(updatedAt) BETWEEN ? AND ?`, [monthStart, monthEnd]);

        return {
          year,
          month,
          monthStart,
          monthEnd,
          kpi: {
            this: kpiThis[0] || {},
            prev: kpiPrev[0] || {},
            totalHours: Number(totalHoursRow[0]?.total || 0),
            prevTotalHours: Number(prevHoursRow[0]?.total || 0),
          },
          regionalDistribution: byRegion.map(r => ({
            region: r.region,
            cases: Number(r.cases),
            hiPris: Number(r.hiPris),
            lis: Number(r.lis),
            monitorings: Number(r.monitorings),
          })),
          timeAllocation: timeAlloc.map(r => ({
            category: r.activityType,
            hours: Number(r.hours || 0),
            analysts: Number(r.analysts || 0),
          })),
          quality: {
            reviewed: Number(reviewed[0]?.cnt || 0),
            totalProducts: Number(totalProducts[0]?.cnt || 0),
            qcStatus: qcStatus as any[],
          },
          crossRegional: xrCases.map(r => ({
            route: `${r.analystRegion} → ${r.caseRegion}`,
            cases: Number(r.cases),
            hours: Number(r.hours || 0),
            pctOfTotal: Number(r.pctOfTotal || 0),
          })),
          trend,
          forecast,
          lis: {
            total: Number(lisTotal[0]?.cnt || 0),
            byRegion: lisData as any[],
          },
        };
    }),
});
