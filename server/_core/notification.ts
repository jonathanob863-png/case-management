/**
 * notification.ts — portable owner notification helper
 *
 * Self-hosted: set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, NOTIFY_EMAIL
 *   Optionally SMTP_FROM (defaults to SMTP_USER)
 *
 * On Manus: falls back to Manus Forge notification service automatically.
 */
import { TRPCError } from "@trpc/server";
import { ENV } from "./env";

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

function useSmtp(): boolean {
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
    console.warn("[Notification] SMTP send failed:", error);
    return false;
  }
}

async function sendForgeNotification(title: string, content: string): Promise<boolean> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
    console.warn("[Notification] No notification service configured. Set SMTP_HOST/SMTP_USER/SMTP_PASS/NOTIFY_EMAIL or BUILT_IN_FORGE_API_URL/BUILT_IN_FORGE_API_KEY.");
    return false;
  }
  const baseUrl = ENV.forgeApiUrl.endsWith("/") ? ENV.forgeApiUrl : `${ENV.forgeApiUrl}/`;
  const endpoint = new URL("webdevtoken.v1.WebDevService/SendNotification", baseUrl).toString();
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${ENV.forgeApiKey}`,
        "content-type": "application/json",
        "connect-protocol-version": "1",
      },
      body: JSON.stringify({ title, content }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(`[Notification] Forge notify failed (${response.status})${detail ? `: ${detail}` : ""}`);
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[Notification] Error calling Forge notification service:", error);
    return false;
  }
}

/**
 * Notify the platform owner.
 * Uses SMTP when SMTP_HOST + SMTP_USER + SMTP_PASS + NOTIFY_EMAIL are configured.
 * Falls back to Manus Forge notification service otherwise.
 * Returns true on success, false on delivery failure (validation errors throw TRPCError).
 */
export async function notifyOwner(payload: NotificationPayload): Promise<boolean> {
  const { title, content } = validatePayload(payload);
  if (useSmtp()) return sendSmtpNotification(title, content);
  return sendForgeNotification(title, content);
}
