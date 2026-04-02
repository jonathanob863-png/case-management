/**
 * Email Notification Helper for Service Requests
 *
 * Since there is no native SMTP service, this module:
 * 1. Logs all email notifications to `email_notification_log` for audit trail
 * 2. Sends owner notifications via the Manus notification API
 * 3. Sends webhook notifications to any configured "email" workspace integrations
 *    (which can be pointed at an email-to-webhook service like Zapier, Make, etc.)
 */

import { getDb } from "./db";
import { notifyOwner } from "./_core/notification";

export interface EmailNotificationPayload {
  to: string;
  toName?: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  eventType: "sr_approved" | "sr_rejected" | "sr_comment" | "sr_status_change";
  referenceId?: number;
  referenceRef?: string;
}

/**
 * Log an email notification and attempt delivery via configured channels.
 * Returns true if at least one delivery channel succeeded.
 */
export async function sendEmailNotification(payload: EmailNotificationPayload): Promise<boolean> {
  const db = getDb();

  // 1. Log the notification attempt
  try {
    await (db as any).execute(
      `INSERT INTO email_notification_log
        (toEmail, toName, subject, bodyText, eventType, referenceId, referenceRef, status)
       VALUES (?,?,?,?,?,?,?,'pending')`,
      [
        payload.to,
        payload.toName || null,
        payload.subject,
        payload.bodyText,
        payload.eventType,
        payload.referenceId || null,
        payload.referenceRef || null,
      ]
    );
  } catch {
    // Table may not exist yet — create it silently
    try {
      await (db as any).execute(`
        CREATE TABLE IF NOT EXISTS email_notification_log (
          id INT AUTO_INCREMENT PRIMARY KEY,
          toEmail VARCHAR(320) NOT NULL,
          toName VARCHAR(256),
          subject VARCHAR(512) NOT NULL,
          bodyText TEXT NOT NULL,
          eventType VARCHAR(64),
          referenceId INT,
          referenceRef VARCHAR(64),
          status ENUM('pending','sent','failed') DEFAULT 'pending',
          sentAt TIMESTAMP NULL,
          errorMessage TEXT,
          createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await (db as any).execute(
        `INSERT INTO email_notification_log
          (toEmail, toName, subject, bodyText, eventType, referenceId, referenceRef, status)
         VALUES (?,?,?,?,?,?,?,'pending')`,
        [payload.to, payload.toName || null, payload.subject, payload.bodyText, payload.eventType, payload.referenceId || null, payload.referenceRef || null]
      );
    } catch { /* ignore */ }
  }

  let delivered = false;

  // 2. Try webhook-based email integrations (e.g. Zapier/Make pointed at email service)
  try {
    const [integrations] = await (db as any).execute(
      `SELECT * FROM workspace_integrations WHERE isActive=1 AND platform='email' AND webhookUrl IS NOT NULL`
    ) as [any[], any];

    for (const integration of integrations) {
      try {
        const response = await fetch(integration.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: payload.to,
            toName: payload.toName,
            subject: payload.subject,
            body: payload.bodyText,
            html: payload.bodyHtml,
            eventType: payload.eventType,
            referenceRef: payload.referenceRef,
          }),
        });
        if (response.ok) delivered = true;
      } catch { /* non-blocking */ }
    }
  } catch { /* non-blocking */ }

  // 3. Always notify the platform owner so they're aware
  try {
    await notifyOwner({
      title: payload.subject,
      content: `To: ${payload.toName ? `${payload.toName} <${payload.to}>` : payload.to}\n\n${payload.bodyText}`,
    });
    delivered = true;
  } catch { /* non-blocking */ }

  // 4. Update log status
  try {
    await (db as any).execute(
      `UPDATE email_notification_log SET status=?, sentAt=NOW() WHERE toEmail=? AND referenceRef=? ORDER BY id DESC LIMIT 1`,
      [delivered ? "sent" : "failed", payload.to, payload.referenceRef || ""]
    );
  } catch { /* ignore */ }

  return delivered;
}

// ─── Pre-built email templates ─────────────────────────────────────────────────

export function buildApprovalEmail(params: {
  requesterName: string;
  requesterEmail: string;
  requestRef: string;
  requestTypeLabel: string;
  managerName: string;
  managerNotes?: string;
  caseId?: number | null;
  portalUrl: string;
}): EmailNotificationPayload {
  const subject = `[CLARIX] Your request ${params.requestRef} has been approved`;
  const bodyText = [
    `Dear ${params.requesterName},`,
    ``,
    `Your service request (${params.requestRef}) for ${params.requestTypeLabel} has been approved by ${params.managerName}.`,
    ``,
    params.managerNotes ? `Manager notes: ${params.managerNotes}` : null,
    params.caseId ? `A case has been created and the work is now in progress.` : null,
    ``,
    `You can track the status of your request at: ${params.portalUrl}`,
    ``,
    `If you have any questions, please contact your intelligence team directly.`,
    ``,
    `CLARIX — Intelligence Operations Platform`,
  ].filter(l => l !== null).join("\n");

  return {
    to: params.requesterEmail,
    toName: params.requesterName,
    subject,
    bodyText,
    eventType: "sr_approved",
    referenceRef: params.requestRef,
  };
}

export function buildRejectionEmail(params: {
  requesterName: string;
  requesterEmail: string;
  requestRef: string;
  requestTypeLabel: string;
  managerName: string;
  managerNotes: string;
  portalUrl: string;
}): EmailNotificationPayload {
  const subject = `[CLARIX] Your request ${params.requestRef} has not been approved`;
  const bodyText = [
    `Dear ${params.requesterName},`,
    ``,
    `Your service request (${params.requestRef}) for ${params.requestTypeLabel} has been reviewed by ${params.managerName} and was not approved at this time.`,
    ``,
    `Reason: ${params.managerNotes}`,
    ``,
    `If you believe this decision is incorrect or would like to discuss further, please contact your intelligence team directly.`,
    ``,
    `You can view the full details at: ${params.portalUrl}`,
    ``,
    `CLARIX — Intelligence Operations Platform`,
  ].join("\n");

  return {
    to: params.requesterEmail,
    toName: params.requesterName,
    subject,
    bodyText,
    eventType: "sr_rejected",
    referenceRef: params.requestRef,
  };
}
