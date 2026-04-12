/**
 * Email Notification Helper
 *
 * Delivery priority:
 *   1. Direct SMTP via nodemailer (SMTP_HOST + SMTP_USER + SMTP_PASS)
 *   2. Webhook integrations (workspace_integrations where platform='email')
 *   3. Admin notification fallback via notifyOwner (SMTP to NOTIFY_EMAIL when no transporter)
 *
 * All attempts are logged to `email_notification_log` for audit trail.
 */

import nodemailer from "nodemailer";
import { rawQuery, rawExecute } from "./rawDb";
import { notifyOwner } from "./_core/notification";
import { ENV } from "./_core/env";

/** Returns a nodemailer transporter if SMTP is configured, or null otherwise. */
function getSmtpTransporter(): nodemailer.Transporter | null {
  if (!ENV.smtpHost || !ENV.smtpUser) return null;
  return nodemailer.createTransport({
    host: ENV.smtpHost,
    port: ENV.smtpPort,
    secure: ENV.smtpPort === 465,
    auth: {
      user: ENV.smtpUser,
      pass: ENV.smtpPass,
    },
  });
}

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface EmailNotificationPayload {
  to: string;
  toName?: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  eventType?: "sr_approved" | "sr_rejected" | "sr_comment" | "sr_status_change" | "sop_submitted_for_review" | "sop_approved" | "sop_rejected" | "sop_delegated" | "sop_bulk_delegated";
  referenceId?: number;
  referenceRef?: string;
  attachments?: EmailAttachment[];
}

/**
 * Log an email notification and attempt delivery via configured channels.
 * Returns true if at least one delivery channel succeeded.
 */
export async function sendEmailNotification(payload: EmailNotificationPayload): Promise<boolean> {
  // 1. Log the notification attempt
  try {
    await rawExecute(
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
      await rawExecute(`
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
      await rawExecute(
        `INSERT INTO email_notification_log
          (toEmail, toName, subject, bodyText, eventType, referenceId, referenceRef, status)
         VALUES (?,?,?,?,?,?,?,'pending')`,
        [payload.to, payload.toName || null, payload.subject, payload.bodyText, payload.eventType, payload.referenceId || null, payload.referenceRef || null]
      );
    } catch { /* ignore */ }
  }

  let delivered = false;
  const transporter = getSmtpTransporter();

  // 2. Try direct SMTP first (self-hosted primary channel)
  if (transporter) {
    try {
      await transporter.sendMail({
        from: ENV.smtpFrom
          ? `"TriveraCore" <${ENV.smtpFrom}>`
          : ENV.smtpUser,
        to: payload.toName ? `"${payload.toName}" <${payload.to}>` : payload.to,
        subject: payload.subject,
        text: payload.bodyText,
        html: payload.bodyHtml ?? payload.bodyText.replace(/\n/g, "<br>"),
        attachments: payload.attachments?.map(a => ({
          filename: a.filename,
          content: a.content,
          contentType: a.contentType,
        })),
      });
      delivered = true;
    } catch (err) {
      console.error("[EmailNotifications] SMTP delivery failed:", err);
    }
  }

  // 3. Try webhook-based email integrations (e.g. Zapier/Make pointed at email service)
  try {
    const integrations = await rawQuery(
      `SELECT * FROM workspace_integrations WHERE isActive=1 AND platform='email' AND webhookUrl IS NOT NULL`
    );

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

  // 4. Admin notification fallback via notifyOwner (only when SMTP is not configured)
  if (!transporter) {
    try {
      await notifyOwner({
        title: payload.subject,
        content: `To: ${payload.toName ? `${payload.toName} <${payload.to}>` : payload.to}\n\n${payload.bodyText}`,
      });
      delivered = true;
    } catch { /* non-blocking */ }
  }

  // 5. Update log status
  try {
    await rawExecute(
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
  const subject = `[TriveraCore] Your request ${params.requestRef} has been approved`;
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
    `TriveraCore — Intelligence Operations Platform`,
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

// ─── SOP workflow email templates ─────────────────────────────────────────────

export function buildSopReviewEmail(params: {
  sopTitle: string;
  sopId: number;
  submittedBy: string;
  adminName: string;
  adminEmail: string;
  portalUrl: string;
}): EmailNotificationPayload {
  const subject = `[TriveraCore] SOP Submitted for Review: ${params.sopTitle}`;
  const bodyText = [
    `Dear ${params.adminName},`,
    ``,
    `A Standard Operating Procedure has been submitted for your review.`,
    ``,
    `SOP Title: ${params.sopTitle}`,
    `Submitted By: ${params.submittedBy}`,
    ``,
    `Please review and approve or reject this SOP in the TriveraCore portal:`,
    `${params.portalUrl}/sop-bot`,
    ``,
    `TriveraCore — Intelligence Operations Platform`,
  ].join("\n");
  return {
    to: params.adminEmail,
    toName: params.adminName,
    subject,
    bodyText,
    eventType: "sop_submitted_for_review",
    referenceId: params.sopId,
    referenceRef: `SOP-${params.sopId}`,
  };
}

export function buildSopApprovedEmail(params: {
  sopTitle: string;
  sopId: number;
  approvedBy: string;
  authorEmail: string;
  authorName: string;
  notes?: string;
  portalUrl: string;
}): EmailNotificationPayload {
  const subject = `[TriveraCore] SOP Approved: ${params.sopTitle}`;
  const bodyText = [
    `Dear ${params.authorName},`,
    ``,
    `Your SOP "${params.sopTitle}" has been approved by ${params.approvedBy}.`,
    ``,
    params.notes ? `Reviewer notes: ${params.notes}` : null,
    ``,
    `You can view the approved SOP at: ${params.portalUrl}/sop-bot`,
    ``,
    `TriveraCore — Intelligence Operations Platform`,
  ].filter(l => l !== null).join("\n");
  return {
    to: params.authorEmail,
    toName: params.authorName,
    subject,
    bodyText,
    eventType: "sop_approved",
    referenceId: params.sopId,
    referenceRef: `SOP-${params.sopId}`,
  };
}

export function buildSopRejectedEmail(params: {
  sopTitle: string;
  sopId: number;
  rejectedBy: string;
  authorEmail: string;
  authorName: string;
  notes: string;
  portalUrl: string;
}): EmailNotificationPayload {
  const subject = `[TriveraCore] SOP Requires Revision: ${params.sopTitle}`;
  const bodyText = [
    `Dear ${params.authorName},`,
    ``,
    `Your SOP "${params.sopTitle}" has been reviewed by ${params.rejectedBy} and requires revision.`,
    ``,
    `Reviewer feedback: ${params.notes}`,
    ``,
    `Please update the SOP and resubmit for review: ${params.portalUrl}/sop-bot`,
    ``,
    `TriveraCore — Intelligence Operations Platform`,
  ].join("\n");
  return {
    to: params.authorEmail,
    toName: params.authorName,
    subject,
    bodyText,
    eventType: "sop_rejected",
    referenceId: params.sopId,
    referenceRef: `SOP-${params.sopId}`,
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
  const subject = `[TriveraCore] Your request ${params.requestRef} has not been approved`;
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
    `TriveraCore — Intelligence Operations Platform`,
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

export function buildSubmissionConfirmationEmail(params: {
  requesterName: string;
  requesterEmail: string;
  requestRef: string;
  requestTypeLabel: string;
  subjectName?: string;
  portalUrl: string;
  statusToken?: string;
}): EmailNotificationPayload {
  const trackingUrl = params.statusToken
    ? `${params.portalUrl}/service-requests/track?ref=${params.requestRef}&token=${params.statusToken}`
    : `${params.portalUrl}/service-requests`;
  const subject = `[TriveraCore] Request Received — ${params.requestRef}`;
  const bodyText = [
    `Dear ${params.requesterName},`,
    ``,
    `Thank you for submitting your service request. Here are the details:`,
    ``,
    `Reference: ${params.requestRef}`,
    `Request Type: ${params.requestTypeLabel}`,
    params.subjectName ? `Subject: ${params.subjectName}` : null,
    `Status: Pending Approval`,
    ``,
    `Your request has been received and is awaiting review by the operations team. You will be notified once it has been approved or if further information is required.`,
    ``,
    `You can track the status of your request at:`,
    trackingUrl,
    ``,
    `If you have any questions, please contact your intelligence team directly.`,
    ``,
    `TriveraCore — Intelligence Operations Platform`,
  ].filter(l => l !== null).join("\n");

  return {
    to: params.requesterEmail,
    toName: params.requesterName,
    subject,
    bodyText,
    eventType: "sr_status_change",
    referenceRef: params.requestRef,
  };
}

// ─── SOP delegation email templates ─────────────────────────────────────────

export function buildSopDelegationEmail(params: {
  sopTitle: string;
  sopId: number;
  sopCategory: string;
  nextReviewDate: string | null;
  delegatedBy: string;
  assigneeName: string;
  assigneeEmail: string;
  portalUrl: string;
}): EmailNotificationPayload {
  const dueLine = params.nextReviewDate
    ? `Review Due Date: ${new Date(params.nextReviewDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
    : 'Review Due Date: Not set';

  const subject = `[TriveraCore] SOP Review Assigned to You: ${params.sopTitle}`;

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <h2 style="color:#1e293b;margin-bottom:4px;">SOP Review Delegated to You</h2>
      <p style="color:#64748b;margin-top:0;">Hi ${params.assigneeName},</p>
      <p style="color:#334155;">${params.delegatedBy} has assigned you to review the following SOP:</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
        <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">SOP Title</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.sopTitle}</td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Category</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.sopCategory || '—'}</td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Due Date</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.nextReviewDate ? new Date(params.nextReviewDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'}</td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Assigned By</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.delegatedBy}</td></tr>
      </table>
      <p style="color:#334155;">Please log in to the <strong>Review Schedule</strong> page to complete your review:</p>
      <p><a href="${params.portalUrl}/review-schedule" style="display:inline-block;background:#1e40af;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">Open Review Schedule</a></p>
      <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
    </div>
  `;

  const bodyText = [
    `Hi ${params.assigneeName},`,
    ``,
    `${params.delegatedBy} has assigned you to review the following SOP:`,
    ``,
    `SOP Title: ${params.sopTitle}`,
    `Category: ${params.sopCategory || '—'}`,
    dueLine,
    `Assigned By: ${params.delegatedBy}`,
    ``,
    `Please log in to the Review Schedule page to complete your review:`,
    `${params.portalUrl}/review-schedule`,
    ``,
    `TriveraCore — Operations Platform`,
  ].join('\n');

  return {
    to: params.assigneeEmail,
    toName: params.assigneeName,
    subject,
    bodyText,
    bodyHtml: html,
    eventType: 'sop_delegated',
    referenceId: params.sopId,
    referenceRef: `SOP-${params.sopId}`,
  };
}

export function buildBulkDelegationEmail(params: {
  category: string;
  sopCount: number;
  delegatedBy: string;
  assigneeName: string;
  assigneeEmail: string;
  portalUrl: string;
  sopTitles: string[];
}): EmailNotificationPayload {
  const subject = `[TriveraCore] ${params.sopCount} SOP Reviews Assigned to You (${params.category})`;

  const sopListHtml = params.sopTitles.slice(0, 20).map(t =>
    `<li style="padding:4px 0;color:#334155;">${t}</li>`
  ).join('');
  const moreNote = params.sopTitles.length > 20
    ? `<li style="padding:4px 0;color:#94a3b8;font-style:italic;">...and ${params.sopTitles.length - 20} more</li>`
    : '';

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <h2 style="color:#1e293b;margin-bottom:4px;">SOP Reviews Assigned to You</h2>
      <p style="color:#64748b;margin-top:0;">Hi ${params.assigneeName},</p>
      <p style="color:#334155;">${params.delegatedBy} has assigned <strong>${params.sopCount} SOPs</strong> in the <strong>${params.category}</strong> category to you for review:</p>
      <ul style="font-size:14px;padding-left:20px;">${sopListHtml}${moreNote}</ul>
      <p style="color:#334155;">Please log in to the <strong>Review Schedule</strong> page and use the <strong>"My Delegated Reviews"</strong> filter to see all your assigned SOPs:</p>
      <p><a href="${params.portalUrl}/review-schedule" style="display:inline-block;background:#1e40af;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">Open Review Schedule</a></p>
      <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
    </div>
  `;

  const bodyText = [
    `Hi ${params.assigneeName},`,
    ``,
    `${params.delegatedBy} has assigned ${params.sopCount} SOPs in the "${params.category}" category to you for review:`,
    ``,
    ...params.sopTitles.slice(0, 20).map(t => `  - ${t}`),
    params.sopTitles.length > 20 ? `  ...and ${params.sopTitles.length - 20} more` : '',
    ``,
    `Please log in to the Review Schedule page to complete your reviews:`,
    `${params.portalUrl}/review-schedule`,
    ``,
    `TriveraCore — Operations Platform`,
  ].filter(l => l !== '').join('\n');

  return {
    to: params.assigneeEmail,
    toName: params.assigneeName,
    subject,
    bodyText,
    bodyHtml: html,
    eventType: 'sop_bulk_delegated',
    referenceRef: `BULK-${params.category}`,
  };
}
