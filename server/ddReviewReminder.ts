/**
 * Due Diligence Review Reminder Scheduler
 *
 * Runs every 24 hours. Checks for DD reports where:
 *   - review_date is today or in the past (overdue)
 *   - review_date is within the next 7 days (upcoming)
 *   - review_notified = 0 (not yet notified)
 *
 * Sends a consolidated owner notification and marks reports as notified.
 */
import mysql from "mysql2/promise";
import { notifyOwner } from "./_core/notification.js";
import { logger } from "./logger";

async function getConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

export async function runDDReviewReminder(): Promise<{ checked: number; notified: number }> {
  const conn = await getConn();
  try {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];
    const in7Days = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    // Find reports due for review that haven't been notified yet
    const [reports] = await conn.execute<mysql.RowDataPacket[]>(
      `SELECT id, report_ref, subject_name, risk_rating, review_date, assigned_to
       FROM due_diligence_reports
       WHERE review_date IS NOT NULL
         AND review_date <= ?
         AND review_notified = 0
         AND status = 'completed'
       ORDER BY review_date ASC
       LIMIT 50`,
      [in7Days]
    );

    if (reports.length === 0) {
      return { checked: 0, notified: 0 };
    }

    // Split into overdue and upcoming
    const overdue = reports.filter(r => r.review_date <= todayStr);
    const upcoming = reports.filter(r => r.review_date > todayStr);

    // Build notification content
    let content = `**Due Diligence Review Reminder — ${today.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}**\n\n`;

    if (overdue.length > 0) {
      content += `### ⚠️ Overdue Reviews (${overdue.length})\n`;
      content += overdue.map(r =>
        `- **${r.report_ref}** — ${r.subject_name} | Risk: ${(r.risk_rating as string).toUpperCase()} | Due: ${r.review_date}${r.assigned_to ? ` | Analyst: ${r.assigned_to}` : ""}`
      ).join("\n");
      content += "\n\n";
    }

    if (upcoming.length > 0) {
      content += `### 📅 Due Within 7 Days (${upcoming.length})\n`;
      content += upcoming.map(r =>
        `- **${r.report_ref}** — ${r.subject_name} | Risk: ${(r.risk_rating as string).toUpperCase()} | Due: ${r.review_date}${r.assigned_to ? ` | Analyst: ${r.assigned_to}` : ""}`
      ).join("\n");
      content += "\n\n";
    }

    const criticalCount = reports.filter(r => r.risk_rating === "critical").length;
    const highCount = reports.filter(r => r.risk_rating === "high").length;

    if (criticalCount > 0 || highCount > 0) {
      content += `> **Priority:** ${criticalCount} critical-risk and ${highCount} high-risk reports require immediate re-screening.\n`;
    }

    content += `\nPlease log into TriveraCore → Financial Investigations → Due Diligence to action these reviews.`;

    const title = overdue.length > 0
      ? `⚠️ ${overdue.length} Overdue DD Review${overdue.length !== 1 ? "s" : ""} — Action Required`
      : `📅 ${upcoming.length} DD Review${upcoming.length !== 1 ? "s" : ""} Due This Week`;

    // Send notification
    const sent = await notifyOwner({ title, content });

    if (sent) {
      // Mark all as notified
      const ids = reports.map(r => r.id);
      await conn.execute(
        `UPDATE due_diligence_reports SET review_notified = 1 WHERE id IN (${ids.map(() => "?").join(",")})`,
        ids
      );
    }

    logger.info(`[DD Review Reminder] Checked: ${reports.length}, Notified: ${sent ? reports.length : 0}`);
    return { checked: reports.length, notified: sent ? reports.length : 0 };
  } catch (err) {
    logger.error({ err: err }, "[DD Review Reminder] Error:");
    return { checked: 0, notified: 0 };
  } finally {
    await conn.end().catch(() => {});
  }
}

export function startDDReviewReminderScheduler() {
  // Run once on startup (catches any missed notifications)
  setTimeout(() => runDDReviewReminder(), 5000);

  // Then run every 24 hours
  const INTERVAL_MS = 24 * 60 * 60 * 1000;
  setInterval(() => runDDReviewReminder(), INTERVAL_MS);

  logger.info("[DD Review Reminder] Scheduler started — runs every 24h");
}
