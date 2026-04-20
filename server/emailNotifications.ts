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
import { logger } from "./logger";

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
  eventType?: "sr_approved" | "sr_rejected" | "sr_comment" | "sr_status_change" | "sop_submitted_for_review" | "sop_approved" | "sop_rejected" | "sop_delegated" | "sop_bulk_delegated" | "quiz_passed" | "quiz_failed";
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
      logger.error({ err: err }, "[EmailNotifications] SMTP delivery failed:");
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
    `If you have any questions, please contact your operations team directly.`,
    ``,
    `TriveraCore — Operations Platform`,
  ].filter(l => l !== null).join("\n");

  const notesRow = params.managerNotes
    ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">Notes</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.managerNotes}</td></tr>`
    : '';
  const caseRow = params.caseId
    ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Case</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">A case has been created and work is in progress.</td></tr>`
    : '';

  const bodyHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#059669;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h2 style="color:#ffffff;margin:0;font-size:18px;">Request Approved</h2>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
        <p style="color:#334155;margin-top:0;">Dear ${params.requesterName},</p>
        <p style="color:#334155;">Your service request has been <strong style="color:#059669;">approved</strong> by ${params.managerName}.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">Reference</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;">${params.requestRef}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Type</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.requestTypeLabel}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Approved By</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.managerName}</td></tr>
          ${notesRow}${caseRow}
        </table>
        <p><a href="${params.portalUrl}" style="display:inline-block;background:#059669;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">Track Your Request</a></p>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
      </div>
    </div>`;

  return {
    to: params.requesterEmail,
    toName: params.requesterName,
    subject,
    bodyText,
    bodyHtml,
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
    `TriveraCore — Operations Platform`,
  ].join("\n");

  const bodyHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#2563eb;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h2 style="color:#ffffff;margin:0;font-size:18px;">SOP Review Required</h2>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
        <p style="color:#334155;margin-top:0;">Dear ${params.adminName},</p>
        <p style="color:#334155;">A Standard Operating Procedure has been submitted for your review.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">SOP Title</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;">${params.sopTitle}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Submitted By</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.submittedBy}</td></tr>
        </table>
        <p><a href="${params.portalUrl}/sop-bot" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">Review SOP</a></p>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
      </div>
    </div>`;

  return {
    to: params.adminEmail,
    toName: params.adminName,
    subject,
    bodyText,
    bodyHtml,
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
    `TriveraCore — Operations Platform`,
  ].filter(l => l !== null).join("\n");

  const notesRow = params.notes
    ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Notes</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.notes}</td></tr>`
    : '';

  const bodyHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#059669;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h2 style="color:#ffffff;margin:0;font-size:18px;">SOP Approved</h2>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
        <p style="color:#334155;margin-top:0;">Dear ${params.authorName},</p>
        <p style="color:#334155;">Your SOP has been <strong style="color:#059669;">approved</strong> by ${params.approvedBy}.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">SOP Title</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;">${params.sopTitle}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Approved By</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.approvedBy}</td></tr>
          ${notesRow}
        </table>
        <p><a href="${params.portalUrl}/sop-bot" style="display:inline-block;background:#059669;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">View SOP</a></p>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
      </div>
    </div>`;

  return {
    to: params.authorEmail,
    toName: params.authorName,
    subject,
    bodyText,
    bodyHtml,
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
    `TriveraCore — Operations Platform`,
  ].join("\n");

  const bodyHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#dc2626;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h2 style="color:#ffffff;margin:0;font-size:18px;">SOP Requires Revision</h2>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
        <p style="color:#334155;margin-top:0;">Dear ${params.authorName},</p>
        <p style="color:#334155;">Your SOP has been reviewed by ${params.rejectedBy} and <strong style="color:#dc2626;">requires revision</strong>.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">SOP Title</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;">${params.sopTitle}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Reviewed By</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.rejectedBy}</td></tr>
          <tr><td style="padding:8px 12px;color:#475569;font-weight:600;">Feedback</td><td style="padding:8px 12px;color:#dc2626;">${params.notes}</td></tr>
        </table>
        <p><a href="${params.portalUrl}/sop-bot" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">Edit & Resubmit SOP</a></p>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
      </div>
    </div>`;

  return {
    to: params.authorEmail,
    toName: params.authorName,
    subject,
    bodyText,
    bodyHtml,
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
  const subject = `[TriveraCore] Request ${params.requestRef} Not Approved`;
  const bodyText = [
    `Dear ${params.requesterName},`,
    ``,
    `Your service request (${params.requestRef}) for ${params.requestTypeLabel} has been reviewed by ${params.managerName} and was not approved at this time.`,
    ``,
    `Reason: ${params.managerNotes}`,
    ``,
    `If you believe this decision is incorrect or would like to discuss further, please contact your operations team directly.`,
    ``,
    `You can view the full details at: ${params.portalUrl}`,
    ``,
    `TriveraCore — Operations Platform`,
  ].join("\n");

  const bodyHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#dc2626;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h2 style="color:#ffffff;margin:0;font-size:18px;">Request Not Approved</h2>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
        <p style="color:#334155;margin-top:0;">Dear ${params.requesterName},</p>
        <p style="color:#334155;">Your service request has <strong style="color:#dc2626;">not been approved</strong> at this time.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">Reference</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;">${params.requestRef}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Type</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.requestTypeLabel}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Reviewed By</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.managerName}</td></tr>
          <tr><td style="padding:8px 12px;color:#475569;font-weight:600;">Reason</td><td style="padding:8px 12px;color:#dc2626;">${params.managerNotes}</td></tr>
        </table>
        <p><a href="${params.portalUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">View Details</a></p>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
      </div>
    </div>`;

  return {
    to: params.requesterEmail,
    toName: params.requesterName,
    subject,
    bodyText,
    bodyHtml,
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
    `If you have any questions, please contact your operations team directly.`,
    ``,
    `TriveraCore — Operations Platform`,
  ].filter(l => l !== null).join("\n");

  const bodyHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;">
      <div style="background:#2563eb;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h2 style="color:#ffffff;margin:0;font-size:18px;">Request Received</h2>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:24px;">
        <p style="color:#334155;margin-top:0;">Dear ${params.requesterName},</p>
        <p style="color:#334155;">Thank you for submitting your service request. Here are the details:</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px;margin:16px 0;">
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:140px;">Reference</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;">${params.requestRef}</td></tr>
          <tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Type</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.requestTypeLabel}</td></tr>
          ${params.subjectName ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Subject</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;">${params.subjectName}</td></tr>` : ''}
          <tr><td style="padding:8px 12px;color:#475569;font-weight:600;">Status</td><td style="padding:8px 12px;"><span style="padding:3px 10px;border-radius:12px;font-size:13px;font-weight:600;background:#fef3c7;color:#d97706;">Pending Approval</span></td></tr>
        </table>
        <p><a href="${trackingUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;padding:10px 20px;border-radius:6px;text-decoration:none;font-weight:600;">Track Your Request</a></p>
        <p style="color:#94a3b8;font-size:12px;margin-top:24px;">TriveraCore — Operations Platform</p>
      </div>
    </div>`;

  return {
    to: params.requesterEmail,
    toName: params.requesterName,
    subject,
    bodyText,
    bodyHtml,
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


// ─── Quiz Completion Email Templates ─────────────────────────────────────────

interface QuizCompletionEmailData {
  traineeName: string;
  quizTitle: string;
  score: number;
  passingScore: number;
  passed: boolean;
  attemptNumber: number;
  certificateUrl?: string | null;
  reviewScheduleUrl?: string;
}

/**
 * Build an email notification for quiz completion (sent to trainee).
 */
export function buildQuizCompletionEmail(data: QuizCompletionEmailData): EmailNotificationPayload & { to: string } {
  const statusText = data.passed ? "Passed" : "Not Passed";
  const statusColor = data.passed ? "#2ed573" : "#ff4757";
  const subject = data.passed
    ? `Congratulations! You passed "${data.quizTitle}"`
    : `Quiz Result: "${data.quizTitle}" — ${data.score}%`;

  const certSection = data.passed && data.certificateUrl
    ? `<tr><td style="padding:16px 0;text-align:center"><a href="${data.certificateUrl}" style="display:inline-block;padding:10px 24px;background:#1a7a5c;color:#fff;text-decoration:none;border-radius:6px;font-weight:600">Download Certificate</a></td></tr>`
    : "";

  const bodyHtml = `
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;font-family:system-ui,-apple-system,sans-serif">
  <tr><td style="padding:24px 0;text-align:center">
    <h2 style="margin:0;color:#1a1a2e">Quiz ${statusText}</h2>
  </td></tr>
  <tr><td style="padding:0 0 16px">
    <table width="100%" cellpadding="12" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:8px">
      <tr><td style="border-bottom:1px solid #e2e8f0"><strong>Quiz:</strong></td><td style="border-bottom:1px solid #e2e8f0">${data.quizTitle}</td></tr>
      <tr><td style="border-bottom:1px solid #e2e8f0"><strong>Score:</strong></td><td style="border-bottom:1px solid #e2e8f0"><span style="font-size:20px;font-weight:700;color:${statusColor}">${data.score}%</span> (${data.passingScore}% required)</td></tr>
      <tr><td style="border-bottom:1px solid #e2e8f0"><strong>Status:</strong></td><td style="border-bottom:1px solid #e2e8f0"><span style="padding:3px 10px;border-radius:12px;font-size:13px;font-weight:600;background:${data.passed ? '#d4edda' : '#f8d7da'};color:${statusColor}">${statusText}</span></td></tr>
      <tr><td><strong>Attempt:</strong></td><td>#${data.attemptNumber}</td></tr>
    </table>
  </td></tr>
  ${certSection}
  <tr><td style="padding:16px 0;text-align:center;color:#888;font-size:12px">
    This is an automated notification from TriveraCore Training Platform.
  </td></tr>
</table>`;

  return {
    to: "", // Caller must set this
    subject,
    bodyText: `Quiz ${statusText}: "${data.quizTitle}" — Score: ${data.score}% (${data.passingScore}% required). Attempt #${data.attemptNumber}.`,
    bodyHtml,
    eventType: data.passed ? "quiz_passed" : "quiz_failed",
  };
}

/**
 * Build a manager notification email for quiz completion.
 */
export function buildQuizManagerNotificationEmail(data: QuizCompletionEmailData & { managerName?: string }): EmailNotificationPayload & { to: string } {
  const statusText = data.passed ? "passed" : "did not pass";
  const subject = `${data.traineeName} ${statusText} "${data.quizTitle}" (${data.score}%)`;

  const bodyHtml = `
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;font-family:system-ui,-apple-system,sans-serif">
  <tr><td style="padding:24px 0">
    <h3 style="margin:0;color:#1a1a2e">Quiz Completion Notification</h3>
    <p style="color:#555;margin:8px 0 0">${data.managerName ? `Hi ${data.managerName},` : "Hi,"}</p>
  </td></tr>
  <tr><td style="padding:0 0 16px">
    <p style="color:#333"><strong>${data.traineeName}</strong> has ${statusText} the quiz <strong>"${data.quizTitle}"</strong> with a score of <strong>${data.score}%</strong> (passing: ${data.passingScore}%). This was attempt #${data.attemptNumber}.</p>
  </td></tr>
  <tr><td style="padding:16px 0;text-align:center;color:#888;font-size:12px">
    This is an automated notification from TriveraCore Training Platform.
  </td></tr>
</table>`;

  return {
    to: "", // Caller must set this
    subject,
    bodyText: `${data.traineeName} ${statusText} "${data.quizTitle}" with a score of ${data.score}% (passing: ${data.passingScore}%). Attempt #${data.attemptNumber}.`,
    bodyHtml,
    eventType: data.passed ? "quiz_passed" : "quiz_failed",
  };
}
