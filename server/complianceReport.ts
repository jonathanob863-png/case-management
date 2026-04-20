/**
 * Monthly Compliance Report Generator
 *
 * Queries ISO/DORA/GDPR compliance stats, builds a rich HTML report,
 * and emails it to all admin users. Runs automatically on the 1st of
 * each month and can be triggered manually from the Admin Console.
 */
import { rawQuery, rawExecute } from "./rawDb";
import { sendEmailNotification } from "./emailNotifications";
import { notifyOwner } from "./_core/notification";
import { logger } from "./logger";

interface ComplianceStats {
  totalAudits: number;
  activeAudits: number;
  completedAudits: number;
  totalFindings: number;
  compliantFindings: number;
  nonCompliantFindings: number;
  partialFindings: number;
  complianceRate: number;
  openCAs: number;
  overdueCAs: number;
  criticalOpenCAs: number;
  doraControls: number;
  doraCompliant: number;
  doraRate: number;
  gdprControls: number;
  gdprCompliant: number;
  gdprRate: number;
}

async function gatherStats(): Promise<ComplianceStats> {
  const [audits, findings, cas, dora, gdpr] = await Promise.all([
    rawQuery("SELECT status FROM iso_audits"),
    rawQuery("SELECT status FROM iso_findings"),
    rawQuery("SELECT status, priority, target_date FROM iso_corrective_actions"),
    rawQuery("SELECT status FROM dora_controls"),
    rawQuery("SELECT status FROM gdpr_controls"),
  ]);

  const totalFindings = findings.length;
  const compliantFindings = findings.filter((f: any) => f.status === "Compliant").length;
  const nonCompliantFindings = findings.filter((f: any) => f.status === "Non-Compliant").length;
  const partialFindings = findings.filter((f: any) => f.status === "Partial").length;
  const complianceRate = totalFindings > 0 ? Math.round((compliantFindings / totalFindings) * 100) : 0;

  const openCAs = cas.filter((c: any) => c.status === "Open" || c.status === "In Progress").length;
  const overdueCAs = cas.filter((c: any) => {
    if (!c.target_date) return false;
    return new Date(c.target_date) < new Date() && c.status !== "Closed";
  }).length;
  const criticalOpenCAs = cas.filter((c: any) => c.priority === "Critical" && c.status !== "Closed").length;

  const doraCompliant = dora.filter((d: any) => d.status === "Compliant").length;
  const doraRate = dora.length > 0 ? Math.round((doraCompliant / dora.length) * 100) : 0;

  const gdprCompliant = gdpr.filter((g: any) => g.status === "Compliant").length;
  const gdprRate = gdpr.length > 0 ? Math.round((gdprCompliant / gdpr.length) * 100) : 0;

  return {
    totalAudits: audits.length,
    activeAudits: audits.filter((a: any) => a.status === "In Progress").length,
    completedAudits: audits.filter((a: any) => a.status === "Complete").length,
    totalFindings,
    compliantFindings,
    nonCompliantFindings,
    partialFindings,
    complianceRate,
    openCAs,
    overdueCAs,
    criticalOpenCAs,
    doraControls: dora.length,
    doraCompliant,
    doraRate,
    gdprControls: gdpr.length,
    gdprCompliant,
    gdprRate,
  };
}

function ratingColor(rate: number): string {
  if (rate >= 80) return "#2ed573";
  if (rate >= 60) return "#ffa502";
  return "#ff4757";
}

function ratingLabel(rate: number): string {
  if (rate >= 80) return "Good";
  if (rate >= 60) return "Needs Attention";
  return "Critical";
}

function buildReportHtml(stats: ComplianceStats, month: string): string {
  const isoColor = ratingColor(stats.complianceRate);
  const doraColor = ratingColor(stats.doraRate);
  const gdprColor = ratingColor(stats.gdprRate);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Monthly Compliance Report — ${month}</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f4f6f9; margin: 0; padding: 20px; color: #1a1a2e; }
    .container { max-width: 700px; margin: 0 auto; background: #fff; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #1e3a5f 0%, #2c5282 100%); padding: 32px 36px; color: #fff; }
    .header h1 { margin: 0 0 6px; font-size: 22px; font-weight: 700; }
    .header p { margin: 0; font-size: 13px; opacity: 0.8; }
    .body { padding: 28px 36px; }
    .section-title { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; margin: 24px 0 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 8px; }
    .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; text-align: center; }
    .kpi-value { font-size: 26px; font-weight: 800; line-height: 1; }
    .kpi-label { font-size: 11px; color: #64748b; margin-top: 4px; }
    .rate-bar-wrap { background: #e2e8f0; border-radius: 4px; height: 8px; margin: 6px 0 2px; }
    .rate-bar { height: 8px; border-radius: 4px; }
    .framework-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 8px; }
    .fw-name { font-size: 13px; font-weight: 600; }
    .fw-badge { font-size: 11px; font-weight: 700; padding: 3px 10px; border-radius: 20px; color: #fff; }
    .alert-box { background: #fff5f5; border: 1px solid #fed7d7; border-radius: 8px; padding: 14px 16px; margin-top: 16px; }
    .alert-box h4 { margin: 0 0 8px; font-size: 13px; color: #c53030; }
    .alert-box ul { margin: 0; padding-left: 18px; font-size: 12px; color: #742a2a; line-height: 1.8; }
    .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 36px; font-size: 11px; color: #94a3b8; text-align: center; }
  </style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>Monthly Compliance Report</h1>
    <p>${month} &nbsp;·&nbsp; Generated ${new Date().toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" })}</p>
  </div>
  <div class="body">

    <div class="section-title">ISO 27001 Overview</div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-value" style="color:${isoColor}">${stats.complianceRate}%</div>
        <div class="kpi-label">Compliance Rate</div>
        <div class="rate-bar-wrap"><div class="rate-bar" style="width:${stats.complianceRate}%;background:${isoColor}"></div></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" style="color:#3b82f6">${stats.totalAudits}</div>
        <div class="kpi-label">Total Audits</div>
        <div style="font-size:11px;color:#64748b;margin-top:4px">${stats.activeAudits} active · ${stats.completedAudits} complete</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" style="color:${stats.nonCompliantFindings > 0 ? '#ff4757' : '#2ed573'}">${stats.nonCompliantFindings}</div>
        <div class="kpi-label">Non-Compliant Findings</div>
        <div style="font-size:11px;color:#64748b;margin-top:4px">${stats.totalFindings} total · ${stats.partialFindings} partial</div>
      </div>
    </div>

    <div class="section-title">Corrective Actions</div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-value" style="color:${stats.openCAs > 5 ? '#ffa502' : '#2ed573'}">${stats.openCAs}</div>
        <div class="kpi-label">Open / In Progress</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" style="color:${stats.overdueCAs > 0 ? '#ff4757' : '#2ed573'}">${stats.overdueCAs}</div>
        <div class="kpi-label">Overdue</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-value" style="color:${stats.criticalOpenCAs > 0 ? '#ff4757' : '#2ed573'}">${stats.criticalOpenCAs}</div>
        <div class="kpi-label">Critical Open</div>
      </div>
    </div>

    <div class="section-title">Framework Compliance Rates</div>
    <div class="framework-row">
      <span class="fw-name">DORA (Digital Operational Resilience)</span>
      <div style="display:flex;align-items:center;gap:10px">
        <span style="font-size:12px;color:#64748b">${stats.doraCompliant}/${stats.doraControls} controls</span>
        <span class="fw-badge" style="background:${doraColor}">${stats.doraRate}% · ${ratingLabel(stats.doraRate)}</span>
      </div>
    </div>
    <div class="framework-row">
      <span class="fw-name">GDPR (Data Protection)</span>
      <div style="display:flex;align-items:center;gap:10px">
        <span style="font-size:12px;color:#64748b">${stats.gdprCompliant}/${stats.gdprControls} controls</span>
        <span class="fw-badge" style="background:${gdprColor}">${stats.gdprRate}% · ${ratingLabel(stats.gdprRate)}</span>
      </div>
    </div>

    ${(stats.overdueCAs > 0 || stats.criticalOpenCAs > 0 || stats.nonCompliantFindings > 3) ? `
    <div class="alert-box">
      <h4>⚠ Items Requiring Immediate Attention</h4>
      <ul>
        ${stats.overdueCAs > 0 ? `<li>${stats.overdueCAs} corrective action${stats.overdueCAs > 1 ? "s are" : " is"} past their target date</li>` : ""}
        ${stats.criticalOpenCAs > 0 ? `<li>${stats.criticalOpenCAs} critical corrective action${stats.criticalOpenCAs > 1 ? "s remain" : " remains"} open</li>` : ""}
        ${stats.nonCompliantFindings > 3 ? `<li>${stats.nonCompliantFindings} non-compliant findings require remediation</li>` : ""}
      </ul>
    </div>` : ""}

  </div>
  <div class="footer">
    This report was automatically generated by the Team Operations Portal compliance engine.<br>
    Log in to the portal to view full audit details, findings, and corrective action plans.
  </div>
</div>
</body>
</html>`;
}

/**
 * Generate and send the monthly compliance report to all admin users.
 * Returns the number of admins emailed.
 */
export async function sendMonthlyComplianceReport(triggeredBy?: string): Promise<{ sent: number; month: string; stats: ComplianceStats }> {
  const month = new Date().toLocaleString("en-GB", { month: "long", year: "numeric" });

  // Gather stats
  const stats = await gatherStats();

  // Get all admin emails
  const admins = await rawQuery(
    "SELECT email, name FROM users WHERE role = 'admin' AND email IS NOT NULL AND email != ''"
  ) as { email: string; name: string }[];

  const html = buildReportHtml(stats, month);
  const subject = `Monthly Compliance Report — ${month}`;
  const bodyText = `ISO 27001 Compliance: ${stats.complianceRate}% | DORA: ${stats.doraRate}% | GDPR: ${stats.gdprRate}% | Open CAs: ${stats.openCAs} | Overdue: ${stats.overdueCAs}`;

  let sent = 0;
  for (const admin of admins) {
    try {
      const ok = await sendEmailNotification({
        to: admin.email,
        toName: admin.name,
        subject,
        bodyText,
        bodyHtml: html,
        eventType: "sr_status_change", // reuse existing event type for logging
        referenceRef: `compliance-report-${month.replace(" ", "-")}`,
      });
      if (ok) sent++;
    } catch (err) {
      logger.error({ err: err }, `[ComplianceReport] Failed to email ${admin.email}:`);
    }
  }

  // Always notify the owner as a fallback
  await notifyOwner({
    title: `Monthly Compliance Report — ${month}`,
    content: `ISO 27001: ${stats.complianceRate}% | DORA: ${stats.doraRate}% | GDPR: ${stats.gdprRate}% | Open CAs: ${stats.openCAs} | Overdue: ${stats.overdueCAs}${triggeredBy ? ` | Triggered by: ${triggeredBy}` : ""}`,
  });

  // Log the report generation
  await rawExecute(
    `INSERT INTO email_notification_log (toEmail, toName, subject, bodyText, eventType, referenceRef, status)
     VALUES ('all-admins', 'All Admins', ?, ?, 'sr_status_change', ?, ?)`,
    [subject, bodyText, `compliance-report-${month.replace(" ", "-")}`, sent > 0 ? "sent" : "fallback"]
  ).catch(() => {});

  return { sent, month, stats };
}
