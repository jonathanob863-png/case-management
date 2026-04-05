/**
 * weeklyRecap.ts — DST-aware weekly recap automation
 *
 * Generates comprehensive weekly recap reports per region, pulling data from:
 * - Cases (completed, in-progress, high-priority)
 * - Analyst hours (PHC vs AHC, capacity utilisation)
 * - Quality metrics (scorecard)
 * - Monitoring activity
 * - Cross-regional support
 *
 * Schedule types:
 *   24/7/365 teams → Saturday 23:59 cutoff (week = Sun–Sat)
 *   Mon–Fri teams  → Friday 23:59 cutoff (ready for Monday review)
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";
import { invokeLLM } from "../_core/llm";
import { sendEmailNotification } from "../emailNotifications";
import { ENV } from "../_core/env";

// ─── Timezone helpers ─────────────────────────────────────────────────────────

// Default timezone fallbacks for well-known regions; any region not listed falls back to UTC
const REGION_TIMEZONES: Record<string, string> = {
  EMEA: "Europe/London",
  APAC: "Asia/Singapore",
  AMER: "America/New_York",
  LATAM: "America/Sao_Paulo",
  Global: "UTC",
};

/** Convert a Date to a region's local date string (YYYY-MM-DD) */
function toLocalDateStr(date: Date, tz: string): string {
  return date.toLocaleDateString("en-CA", { timeZone: tz }); // en-CA gives YYYY-MM-DD
}

/** Get the local day-of-week (0=Sun, 6=Sat) in a timezone */
function getLocalDow(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).formatToParts(date);
  const wd = parts.find(p => p.type === "weekday")?.value ?? "";
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
}

/** Get the local hour in a timezone */
function getLocalHour(date: Date, tz: string): number {
  return parseInt(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hour12: false }).format(date), 10);
}

/**
 * Calculate week boundaries for a given region.
 * 24/7 teams: Sun 00:00 → Sat 23:59 (local)
 * Mon–Fri teams: Mon 00:00 → Fri 23:59 (local)
 */
function getWeekBoundaries(
  refDate: Date,
  tz: string,
  scheduleType: "24_7" | "mon_fri"
): { weekStart: string; weekEnd: string; weekLabel: string } {
  const localStr = toLocalDateStr(refDate, tz);
  const localDate = new Date(localStr + "T00:00:00Z");
  const dow = localDate.getUTCDay(); // 0=Sun

  let startOffset: number;
  let endOffset: number;

  if (scheduleType === "24_7") {
    // Week = Sun–Sat
    startOffset = -dow; // go back to Sunday
    endOffset = 6 - dow; // go forward to Saturday
  } else {
    // Week = Mon–Fri
    const adjustedDow = dow === 0 ? 7 : dow; // treat Sun as 7
    startOffset = 1 - adjustedDow; // go back to Monday
    endOffset = 5 - adjustedDow; // go forward to Friday
  }

  const start = new Date(localDate);
  start.setUTCDate(start.getUTCDate() + startOffset);
  const end = new Date(localDate);
  end.setUTCDate(end.getUTCDate() + endOffset);

  const weekStart = start.toISOString().slice(0, 10);
  const weekEnd = end.toISOString().slice(0, 10);

  // ISO week number
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekLabel = `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;

  return { weekStart, weekEnd, weekLabel };
}

// ─── Data aggregation helpers ─────────────────────────────────────────────────

async function gatherRegionData(region: string, weekStart: string, weekEnd: string) {
  // Cases completed this week
  const completedCases = await rawQuery(
    `SELECT c.caseRef, c.title, c.template, c.priority, c.analyst, c.ahc, c.phc,
            c.completedDate, c.serviceType
     FROM cases c
     WHERE c.region = ? AND c.status = 'completed'
       AND DATE(c.completedDate) BETWEEN ? AND ?
     ORDER BY c.completedDate DESC`,
    [region, weekStart, weekEnd]
  );

  // Cases still open
  const openCases = await rawQuery(
    `SELECT c.caseRef, c.title, c.template, c.priority, c.analyst, c.status, c.ahc, c.phc
     FROM cases c
     WHERE c.region = ? AND c.status IN ('new','in_progress','in_review','on_hold')
     ORDER BY c.priority DESC, c.createdAt ASC`,
    [region]
  );

  // High-priority cases
  const highPriCases = await rawQuery(
    `SELECT c.caseRef, c.title, c.template, c.analyst, c.status, c.ahc
     FROM cases c
     WHERE c.region = ? AND c.priority = 'high'
       AND c.status IN ('new','in_progress','in_review')
     ORDER BY c.createdAt ASC`,
    [region]
  );

  // Analyst hours breakdown
  const analystHours = await rawQuery(
    `SELECT ac.analystName, ac.availableHours, ac.loggedHours, ac.ptoHours, ac.trainingHours
     FROM analyst_capacity ac
     WHERE ac.region = ? AND ac.weekStart = ?`,
    [region, weekStart]
  );

  // Total hours
  const hoursSummary = await rawQuery(
    `SELECT SUM(availableHours) as totalAvail, SUM(loggedHours) as totalLogged,
            SUM(ptoHours) as totalPto, SUM(trainingHours) as totalTraining,
            COUNT(DISTINCT analystName) as analystCount
     FROM analyst_capacity WHERE region = ? AND weekStart = ?`,
    [region, weekStart]
  );

  // PHC vs AHC audit (completed cases)
  const phcAhcAudit = await rawQuery(
    `SELECT c.analyst, SUM(c.phc) as totalPhc, SUM(c.ahc) as totalAhc,
            COUNT(*) as caseCount
     FROM cases c
     WHERE c.region = ? AND c.status = 'completed'
       AND DATE(c.completedDate) BETWEEN ? AND ?
     GROUP BY c.analyst`,
    [region, weekStart, weekEnd]
  );

  // Product breakdown (completed)
  const productBreakdown = await rawQuery(
    `SELECT c.template, COUNT(*) as cnt, SUM(c.ahc) as totalAhc, SUM(c.phc) as totalPhc
     FROM cases c
     WHERE c.region = ? AND c.status = 'completed'
       AND DATE(c.completedDate) BETWEEN ? AND ?
     GROUP BY c.template ORDER BY cnt DESC`,
    [region, weekStart, weekEnd]
  );

  // Monitoring cases
  const monitoringCount = await rawQuery(
    `SELECT COUNT(*) as cnt FROM cases
     WHERE region = ? AND isMonitoring = 1 AND status IN ('new','in_progress','in_review')`,
    [region]
  );

  // Scorecard metrics for the week
  const scorecardData = await rawQuery(
    `SELECT metricType, AVG(value) as avgValue, AVG(target) as avgTarget
     FROM scorecard_metrics WHERE region = ? AND weekKey LIKE ?
     GROUP BY metricType`,
    [region, `%-W%`]
  );

  return {
    completedCases,
    openCases,
    highPriCases,
    analystHours,
    hoursSummary: hoursSummary[0] || {},
    phcAhcAudit,
    productBreakdown,
    monitoringCount: (monitoringCount[0] as any)?.cnt || 0,
    scorecardData,
  };
}

async function gatherGlobalData(weekStart: string, weekEnd: string) {
  // Cross-regional support
  const crossRegional = await rawQuery(
    `SELECT c.region, c.supporting, c.ahc
     FROM cases c
     WHERE c.status = 'completed' AND DATE(c.completedDate) BETWEEN ? AND ?
       AND c.supporting IS NOT NULL AND c.supporting != ''`,
    [weekStart, weekEnd]
  );

  // Global totals
  const globalTotals = await rawQuery(
    `SELECT
       COUNT(*) as totalCases,
       SUM(CASE WHEN status='completed' AND DATE(completedDate) BETWEEN ? AND ? THEN 1 ELSE 0 END) as completedThisWeek,
       SUM(CASE WHEN priority='high' AND status IN ('new','in_progress','in_review') THEN 1 ELSE 0 END) as openHighPri,
       SUM(CASE WHEN status IN ('new','in_progress','in_review','on_hold') THEN 1 ELSE 0 END) as totalOpen
     FROM cases`,
    [weekStart, weekEnd]
  );

  // Global hours
  const globalHours = await rawQuery(
    `SELECT SUM(availableHours) as totalAvail, SUM(loggedHours) as totalLogged,
            COUNT(DISTINCT analystName) as analystCount
     FROM analyst_capacity WHERE weekStart = ?`,
    [weekStart]
  );

  return {
    crossRegional,
    globalTotals: globalTotals[0] || {},
    globalHours: globalHours[0] || {},
  };
}

// ─── Router ───────────────────────────────────────────────────────────────────

export const weeklyRecapRouter = router({
  // List all recap schedules
  listSchedules: protectedProcedure.query(async () => {
    return rawQuery(
      `SELECT rs.*, 
              (SELECT ar.createdAt FROM automated_reports ar WHERE ar.id = rs.lastReportId LIMIT 1) as lastReportDate
       FROM recap_schedules rs ORDER BY rs.region`
    );
  }),

  // Create or update a recap schedule
  upsertSchedule: protectedProcedure
    .input(z.object({
      id: z.number().optional(),
      region: z.string().min(1).max(64),
      timezone: z.string().optional(),
      scheduleType: z.enum(["24_7", "mon_fri"]),
      recipientEmails: z.string().max(2048).optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ input, ctx }) => {
      const tz = input.timezone || REGION_TIMEZONES[input.region] || "UTC";
      const cutoffDay = input.scheduleType === "24_7" ? "saturday" : "friday";

      if (input.id) {
        await rawExecute(
          `UPDATE recap_schedules SET region=?, timezone=?, scheduleType=?, cutoffDay=?, recipientEmails=?, isActive=? WHERE id=?`,
          [input.region, tz, input.scheduleType, cutoffDay, input.recipientEmails || null, input.isActive, input.id]
        );
        return { id: input.id };
      }

      const result = await rawExecute(
        `INSERT INTO recap_schedules (region, timezone, scheduleType, cutoffDay, recipientEmails, isActive, createdBy) VALUES (?,?,?,?,?,?,?)`,
        [input.region, tz, input.scheduleType, cutoffDay, input.recipientEmails || null, input.isActive, ctx.user.id]
      );
      return { id: result.insertId };
    }),

  // Delete a schedule
  deleteSchedule: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute(`DELETE FROM recap_schedules WHERE id=?`, [input.id]);
      return { success: true };
    }),

  // Toggle schedule active state
  toggleSchedule: protectedProcedure
    .input(z.object({ id: z.number(), isActive: z.boolean() }))
    .mutation(async ({ input }) => {
      await rawExecute(`UPDATE recap_schedules SET isActive=? WHERE id=?`, [input.isActive, input.id]);
      return { success: true };
    }),

  // Generate a weekly recap NOW (manual trigger)
  generateRecap: protectedProcedure
    .input(z.object({
      region: z.string().min(1).max(64),
      scheduleType: z.enum(["24_7", "mon_fri"]).default("24_7"),
      weekOffset: z.number().default(0), // 0 = current week, -1 = last week
    }))
    .mutation(async ({ input, ctx }) => {
      const tz = REGION_TIMEZONES[input.region] || "UTC";
      const refDate = new Date();
      if (input.weekOffset !== 0) {
        refDate.setDate(refDate.getDate() + input.weekOffset * 7);
      }

      const { weekStart, weekEnd, weekLabel } = getWeekBoundaries(refDate, tz, input.scheduleType);

      // Gather data
      const regionData = await gatherRegionData(input.region, weekStart, weekEnd);
      const globalData = await gatherGlobalData(weekStart, weekEnd);

      // Build context for LLM
      const dataContext = buildRecapContext(input.region, weekLabel, weekStart, weekEnd, regionData, globalData, input.scheduleType);

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior operations manager generating a comprehensive weekly recap report for an operations team.
Write in a professional, factual tone using markdown formatting. The report should follow this structure:

1. **Weekly Summary — Operations & Response**
   - Global Workflow Hours Overview (staffing vs assignment hours)
   - Hours by region comparison

2. **Key Metrics**
   - Active Monitorings count
   - High Priority Services completed
   - Cases completed vs opened

3. **${input.region} Quality Summary**
   - Recognition (highlight top performers)
   - Regional High Priority cases
   - Product Highlights (notable cases with AHC vs PHC delta and explanation)
   - Open Products from previous week

4. **Completed Products Dashboard**
   - Product breakdown with AHC vs PHC totals and delta
   - Recommendations where applicable

5. **Total Hours Breakdown**
   - Regional total hours

6. **Analyst Hours Breakdown**
   - Per-analyst hours with over/under capacity

7. **Regional SDM PHC vs AHC Audit Summary**
   - Table: Analyst | Working Days | PHC | AHC | TIS | Comments

Keep the report data-driven and actionable. Use actual numbers from the data provided.
If data is sparse, note it professionally and focus on what is available.
Do NOT include any client-specific branding — this is a white-label report.`
          },
          {
            role: "user",
            content: `Generate a Weekly Recap for ${input.region} — ${weekLabel} (${weekStart} to ${weekEnd}):\n\n${dataContext}`
          }
        ]
      });

      const content = llmResponse.choices[0]?.message?.content || "Report generation failed — no data available.";
      const title = `Weekly Recap — ${input.region} — ${weekLabel}`;

      const result = await rawExecute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?)`,
        ["weekly_recap", title, weekStart, weekEnd, "draft", content, ctx.user.name || "System", ctx.user.id]
      );

      // Update schedule if one exists for this region
      await rawExecute(
        `UPDATE recap_schedules SET lastGeneratedAt=NOW(), lastReportId=? WHERE region=? AND isActive=1`,
        [result.insertId, input.region]
      );

      return { id: result.insertId, title, content, weekLabel, weekStart, weekEnd };
    }),

  // Get recap history
  listRecaps: protectedProcedure
    .input(z.object({
      region: z.string().max(64).default("all"),
      limit: z.number().default(20),
    }))
    .query(async ({ input }) => {
      const regionFilter = input.region !== "all" ? `AND title LIKE '%${input.region}%'` : "";
      return rawQuery(
        `SELECT id, reportType, title, periodStart, periodEnd, status, generatedBy, approvedBy, approvedAt, rejectionReason, sentAt, createdAt
         FROM automated_reports WHERE reportType = 'weekly_recap' ${regionFilter}
         ORDER BY createdAt DESC LIMIT ?`,
        [input.limit]
      );
    }),

  // Get a specific recap with full content
  getRecap: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(`SELECT * FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Recap not found" });
      return rows[0];
    }),

  // ─── Approval Workflow ─────────────────────────────────────────────────────

  // Approve a draft report (manager/supervisor action)
  approveRecap: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(`SELECT id, status FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (report.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot approve a report in '${report.status}' status. Only 'draft' reports can be approved.` });
      }
      await rawExecute(
        `UPDATE automated_reports SET status='approved', approvedBy=?, approvedByEmail=?, approvedAt=NOW() WHERE id=?`,
        [ctx.user.name || "Unknown", ctx.user.email || "", input.id]
      );
      return { success: true, message: "Report approved — ready to send." };
    }),

  // Reject a draft report with a reason
  rejectRecap: protectedProcedure
    .input(z.object({ id: z.number(), reason: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(`SELECT id, status FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (report.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot reject a report in '${report.status}' status.` });
      }
      await rawExecute(
        `UPDATE automated_reports SET status='rejected', rejectionReason=?, approvedBy=?, approvedByEmail=? WHERE id=?`,
        [input.reason, ctx.user.name || "Unknown", ctx.user.email || "", input.id]
      );
      return { success: true, message: "Report rejected." };
    }),

  // Send an approved report — delivers via email, then marks as sent
  sendRecap: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT id, status, title, content, recipientEmails, approvedBy FROM automated_reports WHERE id = ?`,
        [input.id]
      );
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (report.status !== "approved") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Only approved reports can be sent. Current status: '${report.status}'.` });
      }

      // Parse recipient list (comma-separated emails)
      const recipientList = (report.recipientEmails || "")
        .split(",")
        .map((e: string) => e.trim())
        .filter((e: string) => e.length > 0 && e.includes("@"));

      // Build HTML from markdown content
      const contentHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #10b981, #14b8a6); padding: 24px 32px; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 22px;">${report.title}</h1>
            <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px;">Approved by ${report.approvedBy || "Manager"}</p>
          </div>
          <div style="background: #f8fafc; padding: 24px 32px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
            <pre style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; white-space: pre-wrap; word-wrap: break-word; font-size: 14px; line-height: 1.6; color: #1e293b;">${(report.content || "").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin-top: 16px; text-align: center;">Sent via TriveraCore — Intelligence Operations Platform</p>
        </div>
      `;

      const deliveryResults: { email: string; success: boolean }[] = [];

      // Send to each recipient
      for (const email of recipientList) {
        try {
          const success = await sendEmailNotification({
            to: email,
            subject: `[TriveraCore] ${report.title}`,
            bodyText: `${report.title}\n\nApproved by: ${report.approvedBy || "Manager"}\n\n${report.content || "(No content)"}`,
            bodyHtml: contentHtml,
            referenceId: input.id,
            referenceRef: `RECAP-${input.id}`,
          });
          deliveryResults.push({ email, success });
        } catch (err) {
          console.error(`[WeeklyRecap] Failed to send to ${email}:`, err);
          deliveryResults.push({ email, success: false });
        }
      }

      // If no recipients configured, fall back to owner notification
      if (recipientList.length === 0) {
        try {
          const { notifyOwner } = await import("../_core/notification");
          await notifyOwner({
            title: report.title,
            content: report.content || "(No content)",
          });
          deliveryResults.push({ email: "owner", success: true });
        } catch {
          deliveryResults.push({ email: "owner", success: false });
        }
      }

      // Mark as sent
      await rawExecute(
        `UPDATE automated_reports SET status='sent', sentAt=NOW() WHERE id=?`,
        [input.id]
      );

      const successCount = deliveryResults.filter(r => r.success).length;
      const failCount = deliveryResults.filter(r => !r.success).length;
      console.log(`[WeeklyRecap] Report ${input.id} (${report.title}) sent by ${ctx.user.name}: ${successCount} delivered, ${failCount} failed`);

      return {
        success: true,
        message: failCount === 0
          ? `Report sent to ${successCount} recipient${successCount !== 1 ? "s" : ""}.`
          : `Report sent: ${successCount} delivered, ${failCount} failed.`,
        deliveryResults,
      };
    }),

  // Revert a rejected report back to draft for re-editing
  revertToDraft: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const rows = await rawQuery(`SELECT id, status FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (!['rejected', 'approved'].includes(report.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot revert a report in '${report.status}' status.` });
      }
      await rawExecute(
        `UPDATE automated_reports SET status='draft', approvedBy=NULL, approvedByEmail=NULL, approvedAt=NULL, rejectionReason=NULL WHERE id=?`,
        [input.id]
      );
      return { success: true };
    }),

  // Update report content (only drafts can be edited)
  updateRecapContent: protectedProcedure
    .input(z.object({ id: z.number(), content: z.string() }))
    .mutation(async ({ input }) => {
      const rows = await rawQuery(`SELECT id, status FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (report.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Only draft reports can be edited.` });
      }
      await rawExecute(`UPDATE automated_reports SET content=? WHERE id=?`, [input.content, input.id]);
      return { success: true };
    }),
});

// ─── Build recap data context ─────────────────────────────────────────────────

function buildRecapContext(
  region: string,
  weekLabel: string,
  weekStart: string,
  weekEnd: string,
  rd: Awaited<ReturnType<typeof gatherRegionData>>,
  gd: Awaited<ReturnType<typeof gatherGlobalData>>,
  scheduleType: string
): string {
  const hs = rd.hoursSummary as any;
  const gt = gd.globalTotals as any;
  const gh = gd.globalHours as any;

  const completedList = rd.completedCases.map((c: any) =>
    `  - ${c.caseRef}: ${c.title} (${c.template || "N/A"}) — Analyst: ${c.analyst || "Unassigned"}, AHC: ${c.ahc ?? 0}h, PHC: ${c.phc ?? 0}h, Priority: ${c.priority}`
  ).join("\n") || "  (none)";

  const openList = rd.openCases.slice(0, 15).map((c: any) =>
    `  - ${c.caseRef}: ${c.title} — Status: ${c.status}, Analyst: ${c.analyst || "Unassigned"}, AHC: ${c.ahc ?? 0}h`
  ).join("\n") || "  (none)";

  const highPriList = rd.highPriCases.map((c: any) =>
    `  - ${c.caseRef}: ${c.title} — Analyst: ${c.analyst || "Unassigned"}, Status: ${c.status}`
  ).join("\n") || "  (none)";

  const analystList = rd.analystHours.map((a: any) =>
    `  - ${a.analystName}: Available ${a.availableHours ?? 0}h, Logged ${a.loggedHours ?? 0}h, PTO ${a.ptoHours ?? 0}h, Training ${a.trainingHours ?? 0}h`
  ).join("\n") || "  (no capacity data)";

  const phcAhcList = rd.phcAhcAudit.map((a: any) => {
    const delta = ((a.totalAhc ?? 0) - (a.totalPhc ?? 0)).toFixed(1);
    const sign = parseFloat(delta) > 0 ? "+" : "";
    return `  - ${a.analyst}: ${a.caseCount} cases, PHC: ${(a.totalPhc ?? 0).toFixed(1)}h, AHC: ${(a.totalAhc ?? 0).toFixed(1)}h, Delta: ${sign}${delta}h`;
  }).join("\n") || "  (no audit data)";

  const productList = rd.productBreakdown.map((p: any) => {
    const delta = ((p.totalAhc ?? 0) - (p.totalPhc ?? 0)).toFixed(1);
    return `  - ${p.template || "Unknown"}: ${p.cnt} cases, T-AHC: ${(p.totalAhc ?? 0).toFixed(1)}h, T-PHC: ${(p.totalPhc ?? 0).toFixed(1)}h, Delta: ${delta}h`;
  }).join("\n") || "  (none)";

  return `
Region: ${region}
Week: ${weekLabel} (${weekStart} to ${weekEnd})
Schedule Type: ${scheduleType === "24_7" ? "24/7/365 (Sun–Sat)" : "Mon–Fri"}

=== GLOBAL OVERVIEW ===
Total Cases in System: ${gt.totalCases ?? 0}
Completed This Week (all regions): ${gt.completedThisWeek ?? 0}
Open High Priority (all regions): ${gt.openHighPri ?? 0}
Total Open Cases: ${gt.totalOpen ?? 0}
Global Analysts: ${gh.analystCount ?? 0}
Global Available Hours: ${gh.totalAvail ?? 0}h
Global Logged Hours: ${gh.totalLogged ?? 0}h

=== ${region} SUMMARY ===
Analysts: ${hs.analystCount ?? 0}
Available Hours: ${(hs.totalAvail ?? 0).toFixed(1)}h
Logged Hours: ${(hs.totalLogged ?? 0).toFixed(1)}h
PTO Hours: ${(hs.totalPto ?? 0).toFixed(1)}h
Training Hours: ${(hs.totalTraining ?? 0).toFixed(1)}h
Active Monitorings: ${rd.monitoringCount}

=== COMPLETED CASES (${rd.completedCases.length}) ===
${completedList}

=== OPEN CASES (${rd.openCases.length}) ===
${openList}

=== HIGH PRIORITY CASES (${rd.highPriCases.length}) ===
${highPriList}

=== PRODUCT BREAKDOWN ===
${productList}

=== ANALYST HOURS ===
${analystList}

=== PHC vs AHC AUDIT ===
${phcAhcList}
  `.trim();
}

// ─── Automated scheduler (called from server/_core/index.ts) ──────────────────

/**
 * Check all active recap schedules and generate if it's time.
 * Called every 15 minutes from the main server interval.
 */
export async function checkRecapSchedules(): Promise<void> {
  try {
    const schedules = await rawQuery(
      `SELECT * FROM recap_schedules WHERE isActive = 1`
    );

    if (!schedules || schedules.length === 0) return;

    const now = new Date();

    for (const sched of schedules as any[]) {
      const tz = sched.timezone || "UTC";
      const localDow = getLocalDow(now, tz);
      const localHour = getLocalHour(now, tz);

      // Check if it's the right day
      const targetDow = sched.cutoffDay === "saturday" ? 6 : 5;
      if (localDow !== targetDow) continue;

      // Check if it's the right hour (within 15-min window of cutoff)
      if (localHour !== sched.cutoffHour) continue;

      // Check dedup — don't generate if already generated in the last 20 hours
      if (sched.lastGeneratedAt) {
        const lastGen = new Date(sched.lastGeneratedAt);
        const hoursSinceLast = (now.getTime() - lastGen.getTime()) / (1000 * 60 * 60);
        if (hoursSinceLast < 20) continue;
      }

      // Time to generate!
      console.log(`[WeeklyRecap] Generating recap for ${sched.region} (${sched.scheduleType}, tz=${tz})`);

      const { weekStart, weekEnd, weekLabel } = getWeekBoundaries(now, tz, sched.scheduleType);
      const regionData = await gatherRegionData(sched.region, weekStart, weekEnd);
      const globalData = await gatherGlobalData(weekStart, weekEnd);
      const dataContext = buildRecapContext(sched.region, weekLabel, weekStart, weekEnd, regionData, globalData, sched.scheduleType);

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior operations manager generating a comprehensive weekly recap report.
Write in a professional, factual tone using markdown. Include: Weekly Summary, Key Metrics, Quality Summary, 
Completed Products Dashboard, Hours Breakdown, Analyst Hours, PHC vs AHC Audit.
Keep it data-driven and actionable. Do NOT include any client-specific branding.`
          },
          {
            role: "user",
            content: `Generate a Weekly Recap for ${sched.region} — ${weekLabel} (${weekStart} to ${weekEnd}):\n\n${dataContext}`
          }
        ]
      });

      const content = llmResponse.choices[0]?.message?.content || "Report generation failed.";
      const title = `Weekly Recap — ${sched.region} — ${weekLabel}`;

      const result = await rawExecute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?)`,
        ["weekly_recap", title, weekStart, weekEnd, "draft", content, "Automated Scheduler", sched.createdBy || 1]
      );

      await rawExecute(
        `UPDATE recap_schedules SET lastGeneratedAt=NOW(), lastReportId=? WHERE id=?`,
        [result.insertId, sched.id]
      );

      console.log(`[WeeklyRecap] Recap generated for ${sched.region}: ${title} (id=${result.insertId})`);
    }
  } catch (err) {
    console.error("[WeeklyRecap] Schedule check failed:", err);
  }
}
