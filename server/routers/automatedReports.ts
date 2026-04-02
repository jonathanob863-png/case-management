import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { invokeLLM } from "../_core/llm";

// ─── AUTOMATED REPORT BUILDER ROUTER ─────────────────────────────────────────
// Generates Daily Brief, Weekly Ops Report, Monthly Summary, and QBR Pack
// by aggregating live data from cases, RAZOR, scorecard, and monitoring.

export const automatedReportsRouter = router({
  // List all generated reports
  list: protectedProcedure
    .input(z.object({
      reportType: z.enum(["daily_brief", "weekly_ops", "monthly_summary", "qbr_pack", "all"]).default("all"),
      limit: z.number().default(20),
    }))
    .query(async ({ input }) => {
      const db = getDb();
      const typeFilter = input.reportType !== "all" ? `WHERE reportType = '${input.reportType}'` : "";
      const [rows] = await (db as any).execute(
        `SELECT id, reportType, title, periodStart, periodEnd, status, generatedBy, sentAt, recipientEmails, createdAt 
         FROM automated_reports ${typeFilter} ORDER BY createdAt DESC LIMIT ?`,
        [input.limit]
      ) as [any[], any];
      return rows;
    }),

  // Get a specific report with full content
  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      const [[report]] = await (db as any).execute(
        `SELECT * FROM automated_reports WHERE id = ?`, [input.id]
      ) as [any[], any];
      if (!report) throw new Error("Report not found");
      return report;
    }),

  // Generate a Daily Brief
  generateDailyBrief: protectedProcedure
    .input(z.object({
      date: z.string(), // YYYY-MM-DD
      recipientEmails: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();

      // Gather data for the brief
      const [newCases] = await (db as any).execute(
        `SELECT caseRef, title, priority, region, analyst, template FROM cases 
         WHERE DATE(createdAt) = ? ORDER BY priority DESC`, [input.date]
      ) as [any[], any];

      const [openCases] = await (db as any).execute(
        `SELECT COUNT(*) as cnt, priority FROM cases WHERE status IN ('new','in_progress','in_review') GROUP BY priority`
      ) as [any[], any];

      const [razorAlerts] = await (db as any).execute(
        `SELECT title, severity, region, source FROM osint_entries 
         WHERE DATE(created_at) = ? AND severity IN ('high','critical') ORDER BY severity DESC LIMIT 10`,
        [input.date]
      ) as [any[], any];

      const [breaches] = await (db as any).execute(
        `SELECT COUNT(*) as cnt FROM gdpr_breach_register WHERE status NOT IN ('closed','resolved')`
      ) as [any[], any];

      const [locationAlerts] = await (db as any).execute(
        `SELECT COUNT(*) as cnt FROM location_monitor_alerts WHERE DATE(created_at) = ? AND is_dismissed = 0`,
        [input.date]
      ) as [any[], any];

      // Build context for LLM
      const dataContext = `
Date: ${input.date}
New Cases Today: ${newCases.length} (${newCases.map((c: any) => `${c.caseRef} [${c.priority}]`).join(", ") || "none"})
Open Cases: ${openCases.map((r: any) => `${r.cnt} ${r.priority}`).join(", ")}
High/Critical RAZOR Alerts Today: ${razorAlerts.length} (${razorAlerts.map((r: any) => `${r.title} [${r.severity}]`).slice(0, 3).join("; ") || "none"})
Active GDPR Breaches: ${breaches[0]?.cnt || 0}
Location Alerts Today: ${locationAlerts[0]?.cnt || 0}
      `.trim();

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are an operations intelligence analyst generating a concise daily brief for a security operations team. 
Write in a professional, factual tone. Use markdown formatting with clear sections. 
Keep the brief under 500 words. Include: Executive Summary, Key Cases, Threat Landscape, Compliance Status, Action Items.`
          },
          {
            role: "user",
            content: `Generate a Daily Operations Brief for ${input.date} using this data:\n\n${dataContext}`
          }
        ]
      });

      const content = llmResponse.choices[0]?.message?.content || "Report generation failed";
      const title = `Daily Operations Brief — ${input.date}`;

      const [result] = await (db as any).execute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["daily_brief", title, input.date, input.date, "ready", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      ) as [any, any];

      return { id: result.insertId, title, content };
    }),

  // Generate a Weekly Ops Report
  generateWeeklyOps: protectedProcedure
    .input(z.object({
      weekStart: z.string(), // YYYY-MM-DD (Monday)
      recipientEmails: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const weekEnd = addDays(input.weekStart, 6);

      const [completedCases] = await (db as any).execute(
        `SELECT COUNT(*) as cnt, region, template FROM cases 
         WHERE status='completed' AND DATE(completedDate) BETWEEN ? AND ? GROUP BY region, template`,
        [input.weekStart, weekEnd]
      ) as [any[], any];

      const [openCases] = await (db as any).execute(
        `SELECT COUNT(*) as cnt, status, region FROM cases WHERE status != 'completed' GROUP BY status, region`
      ) as [any[], any];

      const [razorSummary] = await (db as any).execute(
        `SELECT severity, COUNT(*) as cnt FROM osint_entries 
         WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY severity`,
        [input.weekStart, weekEnd]
      ) as [any[], any];

      const [capacitySummary] = await (db as any).execute(
        `SELECT SUM(availableHours) as totalAvail, SUM(loggedHours) as totalLogged, COUNT(*) as analysts 
         FROM analyst_capacity WHERE weekStart = ?`,
        [input.weekStart]
      ) as [any[], any];

      const [scorecardData] = await (db as any).execute(
        `SELECT metricType, AVG(value) as avgValue, AVG(target) as avgTarget 
         FROM scorecard_metrics WHERE weekKey LIKE ? GROUP BY metricType`,
        [`${input.weekStart.slice(0,4)}-W%`]
      ) as [any[], any];

      const dataContext = `
Week: ${input.weekStart} to ${weekEnd}
Completed Cases: ${completedCases.map((r: any) => `${r.cnt} ${r.region} ${r.template}`).join(", ") || "0"}
Open Cases by Status: ${openCases.map((r: any) => `${r.cnt} ${r.status} (${r.region})`).join(", ") || "none"}
RAZOR Intelligence Volume: ${razorSummary.map((r: any) => `${r.cnt} ${r.severity}`).join(", ") || "none"}
Team Capacity: ${capacitySummary[0]?.analysts || 0} analysts, ${capacitySummary[0]?.totalAvail || 0}h available, ${capacitySummary[0]?.totalLogged || 0}h logged
      `.trim();

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are an operations intelligence manager generating a weekly operations report. 
Write in a professional tone with markdown formatting. Include: Week Summary, Case Management Performance, 
Intelligence Highlights, Team Capacity & Utilization, Compliance Status, Risks & Issues, Next Week Priorities.`
          },
          {
            role: "user",
            content: `Generate a Weekly Operations Report for the week of ${input.weekStart}:\n\n${dataContext}`
          }
        ]
      });

      const content = llmResponse.choices[0]?.message?.content || "Report generation failed";
      const title = `Weekly Operations Report — Week of ${input.weekStart}`;

      const [result] = await (db as any).execute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["weekly_ops", title, input.weekStart, weekEnd, "ready", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      ) as [any, any];

      return { id: result.insertId, title, content };
    }),

  // Generate a Monthly Summary
  generateMonthlySummary: protectedProcedure
    .input(z.object({
      year: z.number(),
      month: z.number(), // 1-12
      recipientEmails: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const monthStart = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
      const monthEnd = new Date(input.year, input.month, 0).toISOString().slice(0, 10);
      const monthName = new Date(input.year, input.month - 1).toLocaleString("default", { month: "long" });

      const [caseStats] = await (db as any).execute(
        `SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as highPriority,
          AVG(ahc) as avgHours,
          region
         FROM cases WHERE DATE(createdAt) BETWEEN ? AND ? GROUP BY region`,
        [monthStart, monthEnd]
      ) as [any[], any];

      const [razorStats] = await (db as any).execute(
        `SELECT severity, COUNT(*) as cnt FROM osint_entries 
         WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY severity`,
        [monthStart, monthEnd]
      ) as [any[], any];

      const [gdprStats] = await (db as any).execute(
        `SELECT COUNT(*) as breaches FROM gdpr_breach_register WHERE DATE(detected_at) BETWEEN ? AND ?`,
        [monthStart, monthEnd]
      ) as [any[], any];

      const dataContext = `
Month: ${monthName} ${input.year} (${monthStart} to ${monthEnd})
Case Statistics by Region: ${caseStats.map((r: any) => `${r.region}: ${r.total} total, ${r.completed} completed, ${r.highPriority} high-priority, avg ${(r.avgHours||0).toFixed(1)}h`).join("; ")}
RAZOR Intelligence: ${razorStats.map((r: any) => `${r.cnt} ${r.severity}`).join(", ") || "none"}
GDPR Breaches This Month: ${gdprStats[0]?.breaches || 0}
      `.trim();

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a senior operations manager generating a monthly executive summary report. 
Write in a professional, strategic tone with markdown formatting. Include: Executive Summary, 
Key Performance Indicators, Case Management Trends, Intelligence Summary, Compliance Overview, 
Team Performance, Strategic Observations, Recommendations for Next Month.`
          },
          {
            role: "user",
            content: `Generate a Monthly Summary Report for ${monthName} ${input.year}:\n\n${dataContext}`
          }
        ]
      });

      const content = llmResponse.choices[0]?.message?.content || "Report generation failed";
      const title = `Monthly Summary — ${monthName} ${input.year}`;

      const [result] = await (db as any).execute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["monthly_summary", title, monthStart, monthEnd, "ready", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      ) as [any, any];

      return { id: result.insertId, title, content };
    }),

  // Generate a QBR Pack
  generateQbrPack: protectedProcedure
    .input(z.object({
      year: z.number(),
      quarter: z.number(), // 1-4
      recipientEmails: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const qStart = getQuarterStart(input.year, input.quarter);
      const qEnd = getQuarterEnd(input.year, input.quarter);

      const [caseStats] = await (db as any).execute(
        `SELECT COUNT(*) as total, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as highPriority,
          AVG(ahc) as avgHours, region
         FROM cases WHERE DATE(createdAt) BETWEEN ? AND ? GROUP BY region`,
        [qStart, qEnd]
      ) as [any[], any];

      const [razorStats] = await (db as any).execute(
        `SELECT severity, COUNT(*) as cnt FROM osint_entries 
         WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY severity`,
        [qStart, qEnd]
      ) as [any[], any];

      const [capacityStats] = await (db as any).execute(
        `SELECT SUM(availableHours) as totalAvail, SUM(loggedHours) as totalLogged, COUNT(DISTINCT analystName) as analysts
         FROM analyst_capacity WHERE weekStart >= ? AND weekStart <= ?`,
        [qStart, qEnd]
      ) as [any[], any];

      const dataContext = `
Quarter: Q${input.quarter} ${input.year} (${qStart} to ${qEnd})
Case Statistics: ${caseStats.map((r: any) => `${r.region}: ${r.total} total, ${r.completed} completed, ${r.highPriority} high-priority`).join("; ")}
RAZOR Intelligence Volume: ${razorStats.map((r: any) => `${r.cnt} ${r.severity}`).join(", ") || "none"}
Team Capacity: ${capacityStats[0]?.analysts || 0} analysts, ${capacityStats[0]?.totalAvail || 0}h available, ${capacityStats[0]?.totalLogged || 0}h logged
      `.trim();

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a VP of Operations generating a Quarterly Business Review (QBR) pack for executive leadership. 
Write in a strategic, data-driven tone with markdown formatting. Include: Quarter Highlights, 
KPI Scorecard vs Targets, Case Management Performance, Intelligence & Threat Landscape, 
Compliance & Risk Summary, Team Capacity & Efficiency, Strategic Initiatives Progress, 
Challenges & Mitigations, Q${input.quarter + 1} Roadmap & Priorities.`
          },
          {
            role: "user",
            content: `Generate a QBR Pack for Q${input.quarter} ${input.year}:\n\n${dataContext}`
          }
        ]
      });

      const content = llmResponse.choices[0]?.message?.content || "Report generation failed";
      const title = `QBR Pack — Q${input.quarter} ${input.year}`;

      const [result] = await (db as any).execute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["qbr_pack", title, qStart, qEnd, "ready", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      ) as [any, any];

      return { id: result.insertId, title, content };
    }),

  // Mark report as sent
  markSent: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await (db as any).execute(
        `UPDATE automated_reports SET status='sent', sentAt=NOW() WHERE id=?`, [input.id]
      );
      return { success: true };
    }),

  // Archive a report
  archive: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await (db as any).execute(
        `UPDATE automated_reports SET status='archived' WHERE id=?`, [input.id]
      );
      return { success: true };
    }),

  // Delete a report
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      await (db as any).execute(`DELETE FROM automated_reports WHERE id=?`, [input.id]);
      return { success: true };
    }),
});

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function getQuarterStart(year: number, quarter: number): string {
  const month = (quarter - 1) * 3 + 1;
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

function getQuarterEnd(year: number, quarter: number): string {
  const month = quarter * 3;
  const lastDay = new Date(year, month, 0);
  return lastDay.toISOString().slice(0, 10);
}
