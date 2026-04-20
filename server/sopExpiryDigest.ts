/**
 * sopExpiryDigest.ts
 *
 * Sends a weekly digest of SOPs expiring within the next 30 days.
 * Called every Monday at 08:00 UTC by the scheduler in server/_core/index.ts.
 *
 * Delivery:
 *   1. notifyOwner — always sent to the portal owner (SMTP or console fallback)
 *   2. Per-owner emails — for each unique SOP owner whose name matches a user
 *      in the `users` table, a personalised digest is sent via sendEmailNotification.
 */

import { rawQuery } from './rawDb.js';
import { notifyOwner } from './_core/notification.js';
import { sendEmailNotification } from './emailNotifications.js';
import { logger } from "./logger";

export interface SopExpiryDigestResult {
  sent: boolean;
  count: number;
  ownerEmailsSent: number;
  sops: Array<{ id: number; title: string; owner: string | null; expires_at: number }>;
}

function urgencyEmoji(daysLeft: number): string {
  if (daysLeft <= 7) return '🔴';
  if (daysLeft <= 14) return '🟠';
  return '🟡';
}

export async function sendSopExpiryDigest(): Promise<SopExpiryDigestResult> {
  const now = Date.now();
  const in30Days = now + 30 * 24 * 60 * 60 * 1000;

  // Fetch SOPs expiring within the next 30 days (not already expired, not deleted)
  const expiringSops = await rawQuery<{
    id: number;
    title: string;
    owner: string | null;
    expires_at: number;
  }>(
    `SELECT id, title, owner, expires_at
     FROM sops
     WHERE expires_at IS NOT NULL
       AND expires_at >= ?
       AND expires_at <= ?
       AND deletedAt IS NULL
     ORDER BY expires_at ASC`,
    [now, in30Days]
  );

  if (expiringSops.length === 0) {
    logger.info('[SopExpiryDigest] No SOPs expiring in the next 30 days — skipping digest.');
    return { sent: false, count: 0, ownerEmailsSent: 0, sops: [] };
  }

  // ── 1. Build owner-level portal notification ──────────────────────────────
  const lines = expiringSops.map(s => {
    const daysLeft = Math.ceil((s.expires_at - now) / 86400000);
    const expiryDate = new Date(s.expires_at).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
    const ownerStr = s.owner ? ` (Owner: ${s.owner})` : '';
    return `${urgencyEmoji(daysLeft)} ${s.title}${ownerStr} — expires ${expiryDate} (${daysLeft}d)`;
  });

  const title = `Weekly SOP Expiry Digest — ${expiringSops.length} SOP${expiringSops.length !== 1 ? 's' : ''} expiring within 30 days`;
  const content = [
    `The following SOPs are due for review or renewal within the next 30 days:\n`,
    ...lines,
    `\n🔴 = ≤7 days  🟠 = ≤14 days  🟡 = ≤30 days`,
    `\nPlease review each SOP and update the expiry date once renewed. Log into the portal → SOP Bot → Expiring Soon to manage these.`,
  ].join('\n');

  let sent = false;
  try {
    sent = await notifyOwner({ title, content });
    logger.info(`[SopExpiryDigest] Owner digest sent — ${expiringSops.length} expiring SOPs`);
  } catch (e: any) {
    logger.error({ err: e?.message }, '[SopExpiryDigest] Failed to send owner digest:');
  }

  // ── 2. Per-owner individual emails ───────────────────────────────────────
  // Group SOPs by owner name
  const byOwner = new Map<string, typeof expiringSops>();
  for (const sop of expiringSops) {
    if (!sop.owner) continue;
    const key = sop.owner.trim().toLowerCase();
    if (!byOwner.has(key)) byOwner.set(key, []);
    byOwner.get(key)!.push(sop);
  }

  let ownerEmailsSent = 0;

  if (byOwner.size > 0) {
    // Look up user emails by name (case-insensitive match on the name field)
    const ownerNames = Array.from(byOwner.keys());
    const placeholders = ownerNames.map(() => '?').join(',');
    const matchedUsers = await rawQuery<{ name: string | null; email: string | null }>(
      `SELECT name, email FROM users WHERE LOWER(TRIM(name)) IN (${placeholders}) AND email IS NOT NULL`,
      ownerNames
    );

    for (const user of matchedUsers) {
      if (!user.email || !user.name) continue;
      const key = user.name.trim().toLowerCase();
      const ownerSops = byOwner.get(key);
      if (!ownerSops || ownerSops.length === 0) continue;

      const ownerLines = ownerSops.map(s => {
        const daysLeft = Math.ceil((s.expires_at - now) / 86400000);
        const expiryDate = new Date(s.expires_at).toLocaleDateString('en-GB', {
          day: 'numeric', month: 'short', year: 'numeric',
        });
        return `${urgencyEmoji(daysLeft)} ${s.title} — expires ${expiryDate} (${daysLeft}d)`;
      });

      const bodyText = [
        `Hi ${user.name},`,
        ``,
        `This is your weekly SOP expiry reminder. The following SOPs assigned to you are expiring within the next 30 days:`,
        ``,
        ...ownerLines,
        ``,
        `🔴 = ≤7 days  🟠 = ≤14 days  🟡 = ≤30 days`,
        ``,
        `Please log into the portal → SOP Bot → Expiring Soon to review and renew these documents.`,
        ``,
        `This is an automated message from the Team Operations Portal.`,
      ].join('\n');

      try {
        const emailSent = await sendEmailNotification({
          to: user.email,
          toName: user.name,
          subject: `SOP Expiry Reminder — ${ownerSops.length} SOP${ownerSops.length !== 1 ? 's' : ''} due for renewal`,
          bodyText,
          eventType: 'sop_submitted_for_review', // closest available event type for logging
          referenceRef: `sop-expiry-digest-${new Date().toISOString().slice(0, 10)}`,
        });
        if (emailSent) ownerEmailsSent++;
        logger.info(`[SopExpiryDigest] Owner email ${emailSent ? 'sent' : 'failed'} → ${user.email} (${ownerSops.length} SOPs)`);
      } catch (e: any) {
        logger.error({ err: e?.message }, `[SopExpiryDigest] Error emailing ${user.email}:`);
      }
    }
  }

  logger.info(`[SopExpiryDigest] Complete — ${expiringSops.length} SOPs, ${ownerEmailsSent} owner emails sent`);
  return { sent, count: expiringSops.length, ownerEmailsSent, sops: expiringSops };
}
