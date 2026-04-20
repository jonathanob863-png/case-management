/**
 * forgotPassword.ts — self-hosted forgot-password flow
 *
 * Registers two Express routes:
 *   POST /api/auth/forgot-password  — generate token, send reset email
 *   POST /api/auth/reset-password   — verify token, update password
 *
 * Only active when LOCAL_AUTH_ENABLED=true.
 * Requires SMTP configuration (SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM)
 * and APP_BASE_URL so the reset link points to the right origin.
 */

import { randomBytes } from "crypto";
import type { Express } from "express";
import { eq, and, isNull, gt } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getDb } from "../db";
import { users, passwordResetTokens } from "../../drizzle/schema";
import { ENV } from "../_core/env";
import { logger } from "../logger";

const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
const BCRYPT_ROUNDS = 12;

// ─── Email helper ─────────────────────────────────────────────────────────────

async function sendResetEmail(toEmail: string, resetUrl: string): Promise<void> {
  if (!ENV.smtpHost || !ENV.smtpUser || !ENV.smtpPass) {
    logger.warn({ err: resetUrl }, "[ForgotPassword] SMTP not configured — reset link:");
    return; // Silently skip in dev if SMTP not set up
  }
  const nodemailer = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host: ENV.smtpHost,
    port: ENV.smtpPort,
    secure: ENV.smtpPort === 465,
    auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
  });
  await transporter.sendMail({
    from: ENV.smtpFrom || ENV.smtpUser,
    to: toEmail,
    subject: "Reset your password — TriveraCore",
    text: `You requested a password reset.\n\nClick the link below to reset your password (expires in 15 minutes):\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#1e293b">Reset your password</h2>
        <p>You requested a password reset for your TriveraCore account.</p>
        <p>Click the button below to reset your password. This link expires in <strong>15 minutes</strong>.</p>
        <a href="${resetUrl}" style="display:inline-block;background:#3b82f6;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;margin:16px 0">Reset Password</a>
        <p style="color:#64748b;font-size:13px">If you did not request this, you can safely ignore this email.</p>
        <p style="color:#64748b;font-size:12px">Or copy this URL: ${resetUrl}</p>
      </div>
    `,
  });
}

// ─── Route registration ───────────────────────────────────────────────────────

export function registerForgotPasswordRoutes(app: Express): void {
  // Only register routes when local auth is enabled.
  // Read process.env directly (not the frozen ENV singleton) so tests can stub this.
  if (process.env.LOCAL_AUTH_ENABLED !== "true") return;

  /**
   * POST /api/auth/forgot-password
   * Body: { email: string }
   *
   * Always returns 200 (to prevent email enumeration).
   * If the email exists, generates a reset token and sends an email.
   */
  app.post("/api/auth/forgot-password", async (req, res) => {
    const { email } = req.body ?? {};
    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email is required." });
    }

    try {
      const db = await getDb();
      if (!db) {
        return res.status(503).json({ error: "Database unavailable." });
      }

      // Look up user by email
      const existing = await db
        .select({ id: users.id, openId: users.openId, email: users.email, passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.email, email.toLowerCase().trim()))
        .limit(1);

      // Always return success to prevent email enumeration
      if (!existing.length || !existing[0].passwordHash) {
        // No local-auth user with this email — return success silently
        return res.json({ ok: true });
      }

      const user = existing[0];
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);

      // Store token
      await db.insert(passwordResetTokens).values({
        openId: user.openId,
        token,
        expiresAt,
      });

      // Build reset URL
      const baseUrl = ENV.appBaseUrl || "http://localhost:3000";
      const resetUrl = `${baseUrl}/reset-password?token=${token}`;

      // Send email (fire-and-forget — don't block the response)
      sendResetEmail(user.email!, resetUrl).catch(err =>
        logger.error({ err: err }, "[ForgotPassword] Email send error:")
      );

      return res.json({ ok: true });
    } catch (error) {
      logger.error({ err: error }, "[ForgotPassword] Error:");
      return res.status(500).json({ error: "An unexpected error occurred." });
    }
  });

  /**
   * POST /api/auth/reset-password
   * Body: { token: string; password: string }
   *
   * Verifies the token, updates the password, and marks the token as used.
   */
  app.post("/api/auth/reset-password", async (req, res) => {
    const { token, password } = req.body ?? {};

    if (!token || typeof token !== "string") {
      return res.status(400).json({ error: "Reset token is required." });
    }
    if (!password || typeof password !== "string") {
      return res.status(400).json({ error: "New password is required." });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters." });
    }

    try {
      const db = await getDb();
      if (!db) {
        return res.status(503).json({ error: "Database unavailable." });
      }

      const now = new Date();

      // Find valid, unused, non-expired token
      const tokenRows = await db
        .select()
        .from(passwordResetTokens)
        .where(
          and(
            eq(passwordResetTokens.token, token),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, now)
          )
        )
        .limit(1);

      if (!tokenRows.length) {
        return res.status(400).json({ error: "Reset link is invalid or has expired. Please request a new one." });
      }

      const resetToken = tokenRows[0];

      // Hash new password
      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

      // Update user password
      await db
        .update(users)
        .set({ passwordHash, updatedAt: now })
        .where(eq(users.openId, resetToken.openId));

      // Mark token as used
      await db
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(eq(passwordResetTokens.id, resetToken.id));

      return res.json({ ok: true });
    } catch (error) {
      logger.error({ err: error }, "[ResetPassword] Error:");
      return res.status(500).json({ error: "An unexpected error occurred." });
    }
  });

  /**
   * GET /api/auth/verify-reset-token
   * Query: ?token=<token>
   *
   * Returns { valid: true } if the token is valid and unused, { valid: false } otherwise.
   * Used by the frontend to validate the token before showing the reset form.
   */
  app.get("/api/auth/verify-reset-token", async (req, res) => {
    const { token } = req.query;
    if (!token || typeof token !== "string") {
      return res.json({ valid: false });
    }

    try {
      const db = await getDb();
      if (!db) return res.json({ valid: false });

      const now = new Date();
      const rows = await db
        .select({ id: passwordResetTokens.id })
        .from(passwordResetTokens)
        .where(
          and(
            eq(passwordResetTokens.token, token),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, now)
          )
        )
        .limit(1);

      return res.json({ valid: rows.length > 0 });
    } catch {
      return res.json({ valid: false });
    }
  });
}
