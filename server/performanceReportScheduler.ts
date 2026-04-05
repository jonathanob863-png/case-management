/**
 * performanceReportScheduler.ts
 *
 * Automated PDF report delivery:
 *   - Weekly Performance Report PDF  → every Monday 08:00 UTC
 *   - Monthly Performance Report PDF → 1st of each month 08:00 UTC
 *
 * Recipients are pulled from the report_schedule_recipients table (admin-configurable).
 * Falls back to notifyOwner if no SMTP is configured.
 */
import { rawQuery, rawExecute } from "./rawDb";
import { sendEmailNotification } from "./emailNotifications";
import { notifyOwner } from "./_core/notification";

// ─── table init ───────────────────────────────────────────────────────────────
export async function initReportSchedulerTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS report_schedule_config (
      id            VARCHAR(36) PRIMARY KEY,
      reportType    ENUM('weekly','monthly') NOT NULL,
      enabled       TINYINT(1) NOT NULL DEFAULT 1,
      recipients    TEXT NOT NULL,
      sendTime      VARCHAR(10) NOT NULL DEFAULT '08:00',
      createdAt     BIGINT NOT NULL,
      updatedAt     BIGINT NOT NULL,
      UNIQUE KEY uq_report_type (reportType)
    )
  `);
  // Seed defaults if empty
  const now = Date.now();
  await rawExecute(
    `INSERT IGNORE INTO report_schedule_config (id, reportType, enabled, recipients, sendTime, createdAt, updatedAt)
     VALUES (UUID(), 'weekly', 1, '', '08:00', ?, ?)`,
    [now, now]
  );
  await rawExecute(
    `INSERT IGNORE INTO report_schedule_config (id, reportType, enabled, recipients, sendTime, createdAt, updatedAt)
     VALUES (UUID(), 'monthly', 1, '', '08:00', ?, ?)`,
    [now, now]
  );
}

// ─── helpers ──────────────────────────────────────────────────────────────────
function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function getRecipients(reportType: 'weekly' | 'monthly'): Promise<string[]> {
  try {
    const rows = await rawQuery<any>(
      `SELECT recipients FROM report_schedule_config WHERE reportType = ? AND enabled = 1`,
      [reportType]
    );
    if (!rows.length) return [];
    const raw = rows[0].recipients ?? '';
    return raw.split(',').map((e: string) => e.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

async function fetchWeeklyPdfBuffer(weekStart: string): Promise<Buffer | null> {
  try {
    // Dynamically import to avoid circular deps at module load time
    const { generateWeeklyPdfBuffer } = await import('./performanceReportPdfBuffer.js');
    return await generateWeeklyPdfBuffer(weekStart);
  } catch (e: any) {
    console.error('[ReportScheduler] Weekly PDF generation error:', e?.message);
    return null;
  }
}

async function fetchMonthlyPdfBuffer(year: number, month: number): Promise<Buffer | null> {
  try {
    const { generateMonthlyPdfBuffer } = await import('./performanceReportPdfBuffer.js');
    return await generateMonthlyPdfBuffer(year, month);
  } catch (e: any) {
    console.error('[ReportScheduler] Monthly PDF generation error:', e?.message);
    return null;
  }
}

// ─── weekly sender ────────────────────────────────────────────────────────────
export async function sendScheduledWeeklyReport(): Promise<{ sent: number; skipped: boolean }> {
  const recipients = await getRecipients('weekly');

  // Compute last Monday as week start
  const now = new Date();
  const dayOfWeek = now.getUTCDay(); // 0=Sun, 1=Mon...
  const daysBack = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = new Date(now);
  weekStart.setUTCDate(now.getUTCDate() - daysBack);
  const weekStartStr = weekStart.toISOString().slice(0, 10);
  const weekEndStr = addDays(weekStartStr, 6);

  const pdfBuffer = await fetchWeeklyPdfBuffer(weekStartStr);
  if (!pdfBuffer) {
    await notifyOwner({
      title: '⚠️ Weekly Report Scheduler — PDF Generation Failed',
      content: `The scheduled weekly report PDF for ${weekStartStr} could not be generated. Please check server logs.`,
    });
    return { sent: 0, skipped: false };
  }

  const subject = `Team Operations Portal Weekly Performance Report — ${weekStartStr} to ${weekEndStr}`;
  const bodyText = `Please find attached the Team Operations Portal Weekly Performance Report for the period ${weekStartStr} to ${weekEndStr}.\n\nThis report was automatically generated and distributed by Team Operations Portal.\n\nTo manage report recipients, visit Admin → Report Scheduling in the portal.`;

  let sent = 0;

  if (recipients.length > 0) {
    for (const email of recipients) {
      const ok = await sendEmailNotification({
        to: email,
        subject,
        bodyText,
        attachments: [{
          filename: `weekly-report-${weekStartStr}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        }],
      });
      if (ok) sent++;
    }
  } else {
    // Fallback: notify owner via platform notification
    await notifyOwner({
      title: `📊 Weekly Performance Report Ready — ${weekStartStr}`,
      content: `The weekly performance report for ${weekStartStr} to ${weekEndStr} has been generated. No email recipients are configured — visit Admin → Report Scheduling to add recipients.\n\nTo download: navigate to Reports → Weekly Performance Report in the portal.`,
    });
    sent = 1;
  }

  console.log(`[ReportScheduler] Weekly report sent — week: ${weekStartStr}, recipients: ${sent}`);
  return { sent, skipped: false };
}

// ─── monthly sender ───────────────────────────────────────────────────────────
export async function sendScheduledMonthlyReport(): Promise<{ sent: number; month: string; skipped: boolean }> {
  const recipients = await getRecipients('monthly');

  const now = new Date();
  // Report for previous month
  const reportDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const year = reportDate.getUTCFullYear();
  const month = reportDate.getUTCMonth() + 1;
  const monthName = reportDate.toLocaleString('en-GB', { month: 'long', year: 'numeric' });

  const pdfBuffer = await fetchMonthlyPdfBuffer(year, month);
  if (!pdfBuffer) {
    await notifyOwner({
      title: '⚠️ Monthly Report Scheduler — PDF Generation Failed',
      content: `The scheduled monthly report PDF for ${monthName} could not be generated. Please check server logs.`,
    });
    return { sent: 0, month: monthName, skipped: false };
  }

  const subject = `Team Operations Portal Monthly Performance Report — ${monthName}`;
  const bodyText = `Please find attached the Team Operations Portal Monthly Performance Report for ${monthName}.\n\nThis report was automatically generated and distributed by Team Operations Portal.\n\nTo manage report recipients, visit Admin → Report Scheduling in the portal.`;

  let sent = 0;

  if (recipients.length > 0) {
    for (const email of recipients) {
      const ok = await sendEmailNotification({
        to: email,
        subject,
        bodyText,
        attachments: [{
          filename: `monthly-report-${year}-${String(month).padStart(2, '0')}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        }],
      });
      if (ok) sent++;
    }
  } else {
    await notifyOwner({
      title: `📊 Monthly Performance Report Ready — ${monthName}`,
      content: `The monthly performance report for ${monthName} has been generated. No email recipients are configured — visit Admin → Report Scheduling to add recipients.\n\nTo download: navigate to Reports → Monthly Performance Report in the portal.`,
    });
    sent = 1;
  }

  console.log(`[ReportScheduler] Monthly report sent — month: ${monthName}, recipients: ${sent}`);
  return { sent, month: monthName, skipped: false };
}
