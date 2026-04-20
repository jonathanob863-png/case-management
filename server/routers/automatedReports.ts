import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, tenantProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { invokeLLM } from "../_core/llm";
import { sendEmailNotification } from "../emailNotifications";
import { logger } from "../logger";

// ─── AUTOMATED REPORT BUILDER ROUTER ─────────────────────────────────────────
// Generates Daily Brief, Weekly Ops Report, Monthly Summary, and QBR Pack
// by aggregating live data from cases, RAZOR, scorecard, and monitoring.

export const automatedReportsRouter = router({
  // List all generated reports
  list: tenantProcedure
    .input(z.object({
      reportType: z.enum(["daily_brief", "weekly_ops", "monthly_summary", "qbr_pack", "all"]).default("all"),
      limit: z.number().default(20),
    }))
    .query(async ({ input, ctx }) => {
      const tid = (ctx as any).tenantId ?? 1;
      const params: any[] = [tid];
      let typeFilter = "WHERE tenantId = ?";
      if (input.reportType !== "all") {
        typeFilter += " AND reportType = ?";
        params.push(input.reportType);
      }
      params.push(input.limit);
      const rows = await rawQuery(
        `SELECT id, reportType, title, periodStart, periodEnd, status, generatedBy, approvedBy, approvedAt, rejectionReason, sentAt, recipientEmails, createdAt 
         FROM automated_reports ${typeFilter} ORDER BY createdAt DESC LIMIT ?`,
        params
      );
      return rows;
    }),

  // Get a specific report with full content
  getById: tenantProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input, ctx }) => {
      const tid = (ctx as any).tenantId ?? 1;
      const reportRows = await rawQuery(
        `SELECT * FROM automated_reports WHERE id = ? AND tenantId = ?`, [input.id, tid]
      );
      const report = reportRows[0];
      if (!report) throw new TRPCError({ code: "NOT_FOUND", message: "Report not found" });
      return report;
    }),

  // Generate a Daily Brief
  generateDailyBrief: protectedProcedure
    .input(z.object({
      date: z.string().max(1024), // YYYY-MM-DD
      recipientEmails: z.string().max(320).optional(),
    }))
    .mutation(async ({ input, ctx }) => {

      // Gather data for the brief
      const newCases = await rawQuery(
        `SELECT caseRef, title, priority, region, analyst, template FROM cases 
         WHERE DATE(createdAt) = ? ORDER BY priority DESC`, [input.date]
      );

      const openCases = await rawQuery(
        `SELECT COUNT(*) as cnt, priority FROM cases WHERE status IN ('new','in_progress','in_review') GROUP BY priority`
      );

      const razorAlerts = await rawQuery(
        `SELECT title, severity, region, source FROM osint_entries 
         WHERE DATE(created_at) = ? AND severity IN ('high','critical') ORDER BY severity DESC LIMIT 10`,
        [input.date]
      );

      const breaches = await rawQuery(
        `SELECT COUNT(*) as cnt FROM gdpr_breach_register WHERE status NOT IN ('closed','resolved')`
      );

      const locationAlerts = await rawQuery(
        `SELECT COUNT(*) as cnt FROM location_monitor_alerts WHERE DATE(created_at) = ? AND is_dismissed = 0`,
        [input.date]
      );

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

      const content = String(llmResponse.choices[0]?.message?.content || "Report generation failed");
      const title = `Daily Operations Brief — ${input.date}`;

      const result = await rawExecute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["daily_brief", title, input.date, input.date, "draft", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      );

      return { id: result.insertId, title, content };
    }),

  // Generate a Weekly Ops Report
  generateWeeklyOps: protectedProcedure
    .input(z.object({
      weekStart: z.string().max(1024), // YYYY-MM-DD (Monday)
      recipientEmails: z.string().max(320).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const weekEnd = addDays(input.weekStart, 6);

      const completedCases = await rawQuery(
        `SELECT COUNT(*) as cnt, region, template FROM cases 
         WHERE status='completed' AND DATE(completedDate) BETWEEN ? AND ? GROUP BY region, template`,
        [input.weekStart, weekEnd]
      );

      const openCases = await rawQuery(
        `SELECT COUNT(*) as cnt, status, region FROM cases WHERE status != 'completed' GROUP BY status, region`
      );

      const razorSummary = await rawQuery(
        `SELECT severity, COUNT(*) as cnt FROM osint_entries 
         WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY severity`,
        [input.weekStart, weekEnd]
      );

      const capacitySummary = await rawQuery(
        `SELECT SUM(availableHours) as totalAvail, SUM(loggedHours) as totalLogged, COUNT(*) as analysts 
         FROM analyst_capacity WHERE weekStart = ?`,
        [input.weekStart]
      );

      const scorecardData = await rawQuery(
        `SELECT metricType, AVG(value) as avgValue, AVG(target) as avgTarget 
         FROM scorecard_metrics WHERE weekKey LIKE ? GROUP BY metricType`,
        [`${input.weekStart.slice(0,4)}-W%`]
      );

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

      const content = String(llmResponse.choices[0]?.message?.content || "Report generation failed");
      const title = `Weekly Operations Report — Week of ${input.weekStart}`;

      const result = await rawExecute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["weekly_ops", title, input.weekStart, weekEnd, "draft", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      );

      return { id: result.insertId, title, content };
    }),

  // Generate a Monthly Summary
  generateMonthlySummary: protectedProcedure
    .input(z.object({
      year: z.number(),
      month: z.number(), // 1-12
      recipientEmails: z.string().max(320).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const monthStart = `${input.year}-${String(input.month).padStart(2, "0")}-01`;
      const monthEnd = new Date(input.year, input.month, 0).toISOString().slice(0, 10);
      const monthName = new Date(input.year, input.month - 1).toLocaleString("default", { month: "long" });

      const caseStats = await rawQuery(
        `SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as highPriority,
          AVG(ahc) as avgHours,
          region
         FROM cases WHERE DATE(createdAt) BETWEEN ? AND ? GROUP BY region`,
        [monthStart, monthEnd]
      );

      const razorStats = await rawQuery(
        `SELECT severity, COUNT(*) as cnt FROM osint_entries 
         WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY severity`,
        [monthStart, monthEnd]
      );

      const gdprStats = await rawQuery(
        `SELECT COUNT(*) as breaches FROM gdpr_breach_register WHERE DATE(detected_at) BETWEEN ? AND ?`,
        [monthStart, monthEnd]
      );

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

      const content = String(llmResponse.choices[0]?.message?.content || "Report generation failed");
      const title = `Monthly Summary — ${monthName} ${input.year}`;

      const result = await rawExecute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["monthly_summary", title, monthStart, monthEnd, "draft", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      );

      return { id: result.insertId, title, content };
    }),

  // Generate a QBR Pack
  generateQbrPack: protectedProcedure
    .input(z.object({
      year: z.number(),
      quarter: z.number(), // 1-4
      recipientEmails: z.string().max(320).optional(),
      exportToSlides: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const qStart = getQuarterStart(input.year, input.quarter);
      const qEnd = getQuarterEnd(input.year, input.quarter);

      // --- Case Management Data ---
      const caseStats = await rawQuery(
        `SELECT COUNT(*) as total, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as highPriority,
          AVG(ahc) as avgHours, region
         FROM cases WHERE DATE(createdAt) BETWEEN ? AND ? GROUP BY region`,
        [qStart, qEnd]
      );

      // --- RAZOR Intelligence Data ---
      const razorStats = await rawQuery(
        `SELECT severity, COUNT(*) as cnt FROM osint_entries 
         WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY severity`,
        [qStart, qEnd]
      );

      // --- Team Capacity Data ---
      const capacityStats = await rawQuery(
        `SELECT SUM(availableHours) as totalAvail, SUM(loggedHours) as totalLogged, COUNT(DISTINCT analystName) as analysts
         FROM analyst_capacity WHERE weekStart >= ? AND weekStart <= ?`,
        [qStart, qEnd]
      );

      // --- SOP Review Data ---
      const sopReviewStats = await rawQuery(
        `SELECT COUNT(*) as totalSops,
          SUM(CASE WHEN nextReviewDate IS NOT NULL AND nextReviewDate < NOW() AND reviewedBy IS NULL THEN 1 ELSE 0 END) as overdue,
          SUM(CASE WHEN reviewedBy IS NOT NULL THEN 1 ELSE 0 END) as reviewed
         FROM sops WHERE deletedAt IS NULL`,
        []
      ) as any[];
      const reviewVersions = await rawQuery(
        `SELECT COUNT(*) as cnt FROM sop_versions
         WHERE change_note LIKE '%Review completed%' AND created_at >= ? AND created_at <= ?`,
        [new Date(qStart).getTime(), new Date(qEnd).getTime()]
      ) as any[];
      const sopCategoryBreakdown = await rawQuery(
        `SELECT category, COUNT(*) as total,
          SUM(CASE WHEN reviewedBy IS NOT NULL THEN 1 ELSE 0 END) as reviewed
         FROM sops WHERE deletedAt IS NULL GROUP BY category ORDER BY total DESC`,
        []
      ) as any[];

      // --- Scorecard Data ---
      const scorecardData = await rawQuery(
        `SELECT region, metricType, AVG(value) as avgValue, COUNT(*) as entries
         FROM scorecard_metrics WHERE weekStart >= ? AND weekStart <= ?
         GROUP BY region, metricType`,
        [qStart, qEnd]
      ) as any[];

      // --- Training Coverage ---
      const trainingPlans = await rawQuery(
        `SELECT COUNT(*) as total, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completed
         FROM training_plans WHERE createdAt >= ? AND createdAt <= ?`,
        [qStart, qEnd]
      ) as any[];

      const dataContext = `
Quarter: Q${input.quarter} ${input.year} (${qStart} to ${qEnd})

CASE MANAGEMENT:
${caseStats.map((r: any) => `${r.region || 'ALL'}: ${r.total} total, ${r.completed} completed, ${r.highPriority} high-priority, avg ${(r.avgHours || 0).toFixed(1)}h per case`).join("\n")}

RAZOR INTELLIGENCE:
${razorStats.map((r: any) => `${r.severity}: ${r.cnt} entries`).join(", ") || "No intelligence entries this quarter"}

TEAM CAPACITY:
${capacityStats[0]?.analysts || 0} analysts, ${capacityStats[0]?.totalAvail || 0}h available, ${capacityStats[0]?.totalLogged || 0}h logged, utilisation: ${capacityStats[0]?.totalAvail ? Math.round(((capacityStats[0]?.totalLogged || 0) / capacityStats[0]?.totalAvail) * 100) : 0}%

SOP REVIEW STATUS:
Total SOPs: ${sopReviewStats[0]?.totalSops || 0}, Reviews completed this quarter: ${reviewVersions[0]?.cnt || 0}, Overdue: ${sopReviewStats[0]?.overdue || 0}
Category breakdown: ${sopCategoryBreakdown.map((c: any) => `${c.category}: ${c.reviewed}/${c.total} reviewed`).join(", ")}

SCORECARD METRICS:
${scorecardData.length > 0 ? scorecardData.map((s: any) => `${s.region} - ${s.metricType}: avg ${(s.avgValue || 0).toFixed(1)} (${s.entries} entries)`).join("\n") : "No scorecard data this quarter"}

TRAINING:
${trainingPlans[0]?.total || 0} training plans created, ${trainingPlans[0]?.completed || 0} completed
      `.trim();

      const llmResponse = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are a VP of Operations generating a Quarterly Business Review (QBR) pack for executive leadership.
Write in a strategic, data-driven tone with markdown formatting. Structure the report with these sections:
1. Executive Summary & Quarter Highlights
2. KPI Scorecard vs Targets (use actual scorecard data provided)
3. Case Management Performance (by region, completion rates, avg hours)
4. Intelligence & Threat Landscape (RAZOR data)
5. SOP Governance & Review Compliance (review completion rate, overdue items, category breakdown)
6. Training & Development Progress
7. Team Capacity & Efficiency (utilisation rates)
8. Compliance & Risk Summary
9. Challenges & Mitigations
10. Q${input.quarter < 4 ? input.quarter + 1 : 1} ${input.quarter < 4 ? input.year : input.year + 1} Roadmap & Priorities

Use tables where appropriate. Be specific with numbers — do not round or generalise when exact figures are available.`
          },
          {
            role: "user",
            content: `Generate a comprehensive QBR Pack for Q${input.quarter} ${input.year}:\n\n${dataContext}`
          }
        ]
      });

      const content = String(llmResponse.choices[0]?.message?.content || "Report generation failed");
      const title = `QBR Pack — Q${input.quarter} ${input.year}`;

      const result = await rawExecute(
        `INSERT INTO automated_reports (reportType, title, periodStart, periodEnd, status, content, recipientEmails, generatedBy, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        ["qbr_pack", title, qStart, qEnd, "draft", content, input.recipientEmails || null, ctx.user.name || "System", ctx.user.id]
      );

      // --- Google Slides Export ---
      let slidesUrl: string | null = null;
      if (input.exportToSlides) {
        try {
          const { execSync } = await import("child_process");
          const escapedContent = content.replace(/'/g, "'\''");
          const escapedTitle = title.replace(/'/g, "'\''");
          const cmd = `python3 ${process.cwd()}/scripts/export_qbr_to_slides.py '${escapedTitle}' '${escapedContent}'`;
          const output = execSync(cmd, { timeout: 60000, encoding: "utf-8" });
          const urlMatch = output.match(/https:\/\/docs\.google\.com\/presentation\/d\/[^\s]+/);
          if (urlMatch) slidesUrl = urlMatch[0];
        } catch (e: any) {
          logger.error({ err: e.message }, "[QBR] Slides export failed:");
        }
      }

      return { id: result.insertId, title, content, slidesUrl };
    }),

  // Approve a draft report (manager/supervisor review)
  approve: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(`SELECT id, status FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (report.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Only draft reports can be approved. Current status: '${report.status}'.` });
      }
      await rawExecute(
        `UPDATE automated_reports SET status='approved', approvedBy=?, approvedAt=NOW() WHERE id=?`,
        [ctx.user.name || "Unknown", input.id]
      );
      return { success: true, message: "Report approved." };
    }),

  // Reject a draft report back to draft with notes
  reject: protectedProcedure
    .input(z.object({ id: z.number(), reason: z.string().max(1000).optional() }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(`SELECT id, status FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (report.status !== "draft" && report.status !== "approved") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Cannot reject a report with status '${report.status}'.` });
      }
      await rawExecute(
        `UPDATE automated_reports SET status='draft', rejectionReason=?, approvedBy=NULL, approvedAt=NULL WHERE id=?`,
        [input.reason || null, input.id]
      );

      // Notify the original author via email
      try {
        const fullReport = (await rawQuery(`SELECT title, generatedBy, recipientEmails, reportType FROM automated_reports WHERE id=?`, [input.id]))[0] as any;
        if (fullReport) {
          const authorEmail = fullReport.generatedBy; // generatedBy stores the user name; try recipientEmails as fallback
          const recipientList = (fullReport.recipientEmails || "").split(",").map((e: string) => e.trim()).filter((e: string) => e.includes("@"));
          const notifyEmail = recipientList[0]; // first recipient as proxy for author
          if (notifyEmail) {
            await sendEmailNotification({
              to: notifyEmail,
              subject: `[TriveraCore] Report Rejected — ${fullReport.title}`,
              bodyText: `Your report "${fullReport.title}" has been rejected.\n\nReason: ${input.reason || "No reason provided."}\n\nPlease review and regenerate the report.`,
              bodyHtml: `
                <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                  <div style="background: linear-gradient(135deg, #ef4444, #dc2626); padding: 20px 28px; border-radius: 8px 8px 0 0;">
                    <h2 style="color: white; margin: 0; font-size: 18px;">Report Rejected</h2>
                    <p style="color: rgba(255,255,255,0.85); margin: 6px 0 0; font-size: 13px;">${fullReport.title}</p>
                  </div>
                  <div style="background: #fef2f2; padding: 20px 28px; border: 1px solid #fecaca; border-top: none; border-radius: 0 0 8px 8px;">
                    <p style="color: #991b1b; font-size: 14px; font-weight: 600; margin: 0 0 8px;">Rejection Reason:</p>
                    <p style="color: #1e293b; font-size: 14px; line-height: 1.5; margin: 0;">${(input.reason || "No reason provided.").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
                    <p style="color: #64748b; font-size: 13px; margin: 16px 0 0;">Please review the feedback and regenerate the report from the Automated Reports page.</p>
                  </div>
                </div>`,
              referenceId: input.id,
              referenceRef: `REPORT-REJECT-${input.id}`,
            });
          }
        }
      } catch (err) {
        logger.error({ err: err }, "[AutomatedReports] Failed to send rejection notification:");
      }

      return { success: true, message: "Report rejected and returned to draft." };
    }),

  // Regenerate a rejected/draft report — re-runs the AI generation while keeping the same record
  regenerate: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const rows = await rawQuery(`SELECT * FROM automated_reports WHERE id = ?`, [input.id]);
      if (!rows[0]) throw new TRPCError({ code: "NOT_FOUND" });
      const report = rows[0] as any;
      if (report.status !== "draft") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Only draft reports can be regenerated. Current status: '${report.status}'.` });
      }

      // Re-gather data based on report type and period
      const periodStart = report.periodStart;
      const periodEnd = report.periodEnd;
      const reportType = report.reportType;

      let dataContext = "";
      try {
        const cases = await rawQuery(
          `SELECT COUNT(*) as cnt FROM cases WHERE createdAt >= ? AND createdAt <= ?`,
          [periodStart, periodEnd]
        );
        const caseCount = (cases[0] as any)?.cnt || 0;
        dataContext += `Cases in period: ${caseCount}. `;
      } catch { /* ignore */ }

      const typeLabels: Record<string, string> = {
        daily_brief: "Daily Intelligence Brief",
        weekly_ops: "Weekly Operations Report",
        monthly_summary: "Monthly Summary",
        qbr_pack: "Quarterly Business Review Pack",
      };

      const prompt = `Regenerate a ${typeLabels[reportType] || reportType} for the period ${periodStart} to ${periodEnd}.

Context data: ${dataContext || "Limited data available."}

${report.rejectionReason ? `Previous version was rejected with feedback: "${report.rejectionReason}". Please address this feedback in the regenerated version.` : ""}

Provide a professional, structured report with sections, bullet points, and data-backed insights. Use markdown formatting.`;

      const llmResponse = await invokeLLM({
        messages: [
          { role: "system", content: "You are an intelligence operations report writer for TriveraCore. Generate professional, data-driven reports." },
          { role: "user", content: prompt },
        ],
      });

      const newContent = llmResponse.choices?.[0]?.message?.content || "(Failed to regenerate content)";

      await rawExecute(
        `UPDATE automated_reports SET content=?, status='draft', rejectionReason=NULL, generatedBy=?, approvedBy=NULL, approvedAt=NULL WHERE id=?`,
        [newContent, ctx.user.name || ctx.user.openId, input.id]
      );

      return { success: true, message: "Report regenerated successfully." };
    }),

  // Send an approved report via email
  send: protectedProcedure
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

      const recipientList = (report.recipientEmails || "")
        .split(",")
        .map((e: string) => e.trim())
        .filter((e: string) => e.length > 0 && e.includes("@"));

      const contentHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #10b981, #14b8a6); padding: 24px 32px; border-radius: 8px 8px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 22px;">${report.title}</h1>
            <p style="color: rgba(255,255,255,0.85); margin: 8px 0 0; font-size: 14px;">Approved by ${report.approvedBy || "Manager"}</p>
          </div>
          <div style="background: #f8fafc; padding: 24px 32px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px;">
            <pre style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; white-space: pre-wrap; word-wrap: break-word; font-size: 14px; line-height: 1.6; color: #1e293b;">${(report.content || "").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin-top: 16px; text-align: center;">Sent via TriveraCore \u2014 Intelligence Operations Platform</p>
        </div>
      `;

      const deliveryResults: { email: string; success: boolean }[] = [];

      for (const email of recipientList) {
        try {
          const success = await sendEmailNotification({
            to: email,
            subject: `[TriveraCore] ${report.title}`,
            bodyText: `${report.title}\n\nApproved by: ${report.approvedBy || "Manager"}\n\n${report.content || "(No content)"}`,
            bodyHtml: contentHtml,
            referenceId: input.id,
            referenceRef: `REPORT-${input.id}`,
          });
          deliveryResults.push({ email, success });
        } catch (err) {
          logger.error({ err: err }, `[AutomatedReports] Failed to send to ${email}:`);
          deliveryResults.push({ email, success: false });
        }
      }

      if (recipientList.length === 0) {
        try {
          const { notifyOwner } = await import("../_core/notification");
          await notifyOwner({ title: report.title, content: report.content || "(No content)" });
          deliveryResults.push({ email: "owner", success: true });
        } catch {
          deliveryResults.push({ email: "owner", success: false });
        }
      }

      await rawExecute(`UPDATE automated_reports SET status='sent', sentAt=NOW() WHERE id=?`, [input.id]);

      const successCount = deliveryResults.filter(r => r.success).length;
      const failCount = deliveryResults.filter(r => !r.success).length;

      return {
        success: true,
        message: failCount === 0
          ? `Report sent to ${successCount} recipient${successCount !== 1 ? "s" : ""}.`
          : `Report sent: ${successCount} delivered, ${failCount} failed.`,
        deliveryResults,
      };
    }),

  // Mark report as sent (legacy — kept for backward compat)
  markSent: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE automated_reports SET status='sent', sentAt=NOW() WHERE id=?`, [input.id]
      );
      return { success: true };
    }),

  // Archive a report
  archive: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(
        `UPDATE automated_reports SET status='archived' WHERE id=?`, [input.id]
      );
      return { success: true };
    }),

  // Delete a report
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecute(`DELETE FROM automated_reports WHERE id=?`, [input.id]);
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
