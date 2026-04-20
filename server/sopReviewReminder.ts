/**
 * sopReviewReminder.ts
 *
 * Sends email reminders for SOPs with upcoming review dates.
 * Runs daily at 08:00 UTC — checks for SOPs due within 7 days and overdue.
 *
 * Delivery:
 *   1. notifyOwner — always sent to the portal owner
 *   2. Per-owner emails — for each unique SOP owner whose name matches a user
 *      in the `users` table, a personalised reminder is sent via sendEmailNotification.
 */
import { rawQuery } from './rawDb.js';
import { notifyOwner } from './_core/notification.js';
import { sendEmailNotification } from './emailNotifications.js';
import { logger } from "./logger";

export interface SopReviewReminderResult {
  sent: boolean;
  overdueCount: number;
  upcomingCount: number;
  ownerEmailsSent: number;
}

function urgencyLabel(daysUntil: number): string {
  if (daysUntil < 0) return `⚠️ OVERDUE by ${Math.abs(daysUntil)} day${Math.abs(daysUntil) !== 1 ? 's' : ''}`;
  if (daysUntil === 0) return '🔴 Due TODAY';
  if (daysUntil <= 3) return `🟠 Due in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`;
  return `🟡 Due in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`;
}

export async function sendSopReviewReminders(): Promise<SopReviewReminderResult> {
  const now = new Date();
  const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  // Fetch SOPs with review dates that are overdue or due within 7 days
  const sopsForReview = await rawQuery<{
    id: number;
    title: string;
    category: string | null;
    owner: string | null;
    version: string | null;
    reviewCycle: string | null;
    nextReviewDate: Date;
  }>(
    `SELECT id, title, category, owner, version, reviewCycle, nextReviewDate
     FROM sops
     WHERE nextReviewDate IS NOT NULL
       AND nextReviewDate <= ?
       AND deletedAt IS NULL
     ORDER BY nextReviewDate ASC`,
    [in7Days]
  );

  if (sopsForReview.length === 0) {
    logger.info('[SopReviewReminder] No SOPs due for review in the next 7 days — skipping.');
    return { sent: false, overdueCount: 0, upcomingCount: 0, ownerEmailsSent: 0 };
  }

  const overdue = sopsForReview.filter(s => new Date(s.nextReviewDate) < now);
  const upcoming = sopsForReview.filter(s => new Date(s.nextReviewDate) >= now);

  // ── 1. Build owner-level portal notification ──────────────────────────────
  const overdueLines = overdue.map(s => {
    const daysOverdue = Math.ceil((now.getTime() - new Date(s.nextReviewDate).getTime()) / 86400000);
    return `  ⚠️ [${s.category || 'General'}] "${s.title}" — overdue by ${daysOverdue} day${daysOverdue !== 1 ? 's' : ''} (owner: ${s.owner || 'unassigned'})`;
  });

  const upcomingLines = upcoming.map(s => {
    const daysUntil = Math.ceil((new Date(s.nextReviewDate).getTime() - now.getTime()) / 86400000);
    const dateStr = new Date(s.nextReviewDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return `  📋 [${s.category || 'General'}] "${s.title}" — due ${dateStr} (${daysUntil} day${daysUntil !== 1 ? 's' : ''}, owner: ${s.owner || 'unassigned'})`;
  });

  const sections: string[] = [];
  if (overdueLines.length > 0) {
    sections.push(`OVERDUE (${overdueLines.length}):\n${overdueLines.join('\n')}`);
  }
  if (upcomingLines.length > 0) {
    sections.push(`DUE WITHIN 7 DAYS (${upcomingLines.length}):\n${upcomingLines.join('\n')}`);
  }

  const summary = `${overdue.length} overdue, ${upcoming.length} due within 7 days — ${sopsForReview.length} total SOPs need attention.`;

  await notifyOwner({
    title: `📋 SOP Review Reminder — ${summary}`,
    content: sections.join('\n\n'),
  });

  // ── 2. Per-owner personalised emails ──────────────────────────────────────
  let ownerEmailsSent = 0;

  // Group SOPs by owner
  const byOwner = new Map<string, typeof sopsForReview>();
  for (const sop of sopsForReview) {
    const ownerName = sop.owner?.trim();
    if (!ownerName) continue;
    if (!byOwner.has(ownerName)) byOwner.set(ownerName, []);
    byOwner.get(ownerName)!.push(sop);
  }

  // Resolve owner names to email addresses
  for (const [ownerName, ownerSops] of byOwner) {
    try {
      const users = await rawQuery<{ email: string; name: string }>(
        `SELECT email, name FROM users WHERE name = ? LIMIT 1`,
        [ownerName]
      );
      if (users.length === 0 || !users[0].email) continue;

      const user = users[0];
      const ownerOverdue = ownerSops.filter(s => new Date(s.nextReviewDate) < now);
      const ownerUpcoming = ownerSops.filter(s => new Date(s.nextReviewDate) >= now);

      const rows = ownerSops.map(s => {
        const daysUntil = Math.ceil((new Date(s.nextReviewDate).getTime() - now.getTime()) / 86400000);
        const dateStr = new Date(s.nextReviewDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        return `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${s.title}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${s.category || '—'}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${s.version || '—'}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${dateStr}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;${daysUntil < 0 ? 'color:#ef4444;' : daysUntil <= 3 ? 'color:#f59e0b;' : 'color:#22c55e;'}">${urgencyLabel(daysUntil)}</td>
        </tr>`;
      });

      const html = `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:700px;margin:0 auto;">
          <h2 style="color:#1e293b;margin-bottom:4px;">SOP Review Reminder</h2>
          <p style="color:#64748b;margin-top:0;">Hi ${user.name}, you have <strong>${ownerSops.length} SOP${ownerSops.length !== 1 ? 's' : ''}</strong> due for review${ownerOverdue.length > 0 ? ` (<span style="color:#ef4444;font-weight:600;">${ownerOverdue.length} overdue</span>)` : ''}.</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <thead>
              <tr style="background:#f8fafc;">
                <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #e2e8f0;color:#475569;">SOP Title</th>
                <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #e2e8f0;color:#475569;">Category</th>
                <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #e2e8f0;color:#475569;">Version</th>
                <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #e2e8f0;color:#475569;">Due Date</th>
                <th style="padding:8px 12px;text-align:left;border-bottom:2px solid #e2e8f0;color:#475569;">Status</th>
              </tr>
            </thead>
            <tbody>${rows.join('')}</tbody>
          </table>
          <p style="color:#64748b;font-size:13px;margin-top:16px;">
            Log in to the <strong>Review Schedule</strong> dashboard to complete your reviews and sign off.
          </p>
        </div>
      `;

      await sendEmailNotification({
        to: user.email,
        toName: user.name,
        subject: `📋 SOP Review Reminder — ${ownerOverdue.length > 0 ? `${ownerOverdue.length} overdue` : `${ownerUpcoming.length} due this week`}`,
        bodyText: html.replace(/<[^>]+>/g, ''),
        bodyHtml: html,
      });
      ownerEmailsSent++;
    } catch (err) {
      logger.error({ err: err }, `[SopReviewReminder] Failed to email owner "${ownerName}":`);
    }
  }

  logger.info(`[SopReviewReminder] Sent — ${overdue.length} overdue, ${upcoming.length} upcoming, ${ownerEmailsSent} owner emails.`);

  return {
    sent: true,
    overdueCount: overdue.length,
    upcomingCount: upcoming.length,
    ownerEmailsSent,
  };
}
