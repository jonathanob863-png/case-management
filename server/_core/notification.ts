/**
 * notification.ts — portable owner notification helper
 *
 * Self-hosted: set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, NOTIFY_EMAIL
 *   Optionally SMTP_FROM (defaults to SMTP_USER)
 *
 * If SMTP is not configured, notifications are logged to the console only.
 * No Manus Forge dependency.
 */
import { TRPCError } from "@trpc/server";
import { ENV } from "./env";
import { logger } from "../logger";

export type NotificationPayload = { title: string; content: string };

const TITLE_MAX_LENGTH = 1200;
const CONTENT_MAX_LENGTH = 20000;

function validatePayload(input: NotificationPayload): NotificationPayload {
  const title = (input.title ?? "").trim();
  const content = (input.content ?? "").trim();
  if (!title) throw new TRPCError({ code: "BAD_REQUEST", message: "Notification title is required." });
  if (!content) throw new TRPCError({ code: "BAD_REQUEST", message: "Notification content is required." });
  if (title.length > TITLE_MAX_LENGTH) throw new TRPCError({ code: "BAD_REQUEST", message: `Title must be at most ${TITLE_MAX_LENGTH} characters.` });
  if (content.length > CONTENT_MAX_LENGTH) throw new TRPCError({ code: "BAD_REQUEST", message: `Content must be at most ${CONTENT_MAX_LENGTH} characters.` });
  return { title, content };
}

function smtpConfigured(): boolean {
  return !!(ENV.smtpHost && ENV.smtpUser && ENV.smtpPass && ENV.notifyEmail);
}

async function sendSmtpNotification(title: string, content: string): Promise<boolean> {
  try {
    const nodemailer = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      host: ENV.smtpHost,
      port: ENV.smtpPort,
      secure: ENV.smtpPort === 465,
      auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
    });
    await transporter.sendMail({
      from: ENV.smtpFrom || ENV.smtpUser,
      to: ENV.notifyEmail,
      subject: `[TriveraCore] ${title}`,
      text: content,
      html: `<h2>${title}</h2><pre style="font-family:sans-serif;white-space:pre-wrap">${content}</pre>`,
    });
    return true;
  } catch (error) {
    logger.warn({ err: error }, "[Notification] SMTP send failed:");
    return false;
  }
}

/**
 * Notify the platform owner.
 *
 * Delivery: SMTP (nodemailer) when SMTP_HOST + SMTP_USER + SMTP_PASS + NOTIFY_EMAIL are set.
 * Fallback: console warning only (no external service dependency).
 *
 * Returns true on successful delivery, false on failure.
 * Throws TRPCError for invalid input.
 */
export async function notifyOwner(payload: NotificationPayload): Promise<boolean> {
  const { title, content } = validatePayload(payload);

  if (smtpConfigured()) {
    return sendSmtpNotification(title, content);
  }

  // No delivery channel configured — log locally so nothing is silently lost.
  logger.warn(
    "[Notification] No SMTP configured. Notification not delivered.\n" +
    `  Title: ${title}\n` +
    `  To configure SMTP: set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, NOTIFY_EMAIL`
  );
  return false;
}
