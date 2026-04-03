/**
 * sopExpiryDigest.ts
 *
 * Sends a weekly digest of SOPs expiring within the next 30 days.
 * Called every Monday at 08:00 UTC by the scheduler in server/_core/index.ts.
 *
 * Delivery: notifyOwner (SMTP if configured, otherwise console log).
 */

import { rawQuery } from './rawDb.js';
import { notifyOwner } from './_core/notification.js';

export interface SopExpiryDigestResult {
  sent: boolean;
  count: number;
  sops: Array<{ id: number; title: string; owner: string | null; expires_at: number }>;
}

export async function sendSopExpiryDigest(): Promise<SopExpiryDigestResult> {
  const now = Date.now();
  const in30Days = now + 30 * 24 * 60 * 60 * 1000;

  // Fetch SOPs expiring within the next 30 days (not already expired)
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
       AND deleted_at IS NULL
     ORDER BY expires_at ASC`,
    [now, in30Days]
  );

  if (expiringSops.length === 0) {
    console.log('[SopExpiryDigest] No SOPs expiring in the next 30 days — skipping digest.');
    return { sent: false, count: 0, sops: [] };
  }

  // Build the notification content
  const lines = expiringSops.map(s => {
    const daysLeft = Math.ceil((s.expires_at - now) / 86400000);
    const expiryDate = new Date(s.expires_at).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
    const ownerStr = s.owner ? ` (Owner: ${s.owner})` : '';
    const urgency = daysLeft <= 7 ? '🔴' : daysLeft <= 14 ? '🟠' : '🟡';
    return `${urgency} ${s.title}${ownerStr} — expires ${expiryDate} (${daysLeft}d)`;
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
    console.log(`[SopExpiryDigest] Digest sent — ${expiringSops.length} expiring SOPs`);
  } catch (e: any) {
    console.error('[SopExpiryDigest] Failed to send digest:', e?.message);
  }

  return { sent, count: expiringSops.length, sops: expiringSops };
}
