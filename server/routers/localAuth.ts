/**
 * localAuth.ts — email + password authentication
 *
 * Used for self-hosted deployments with email+password authentication.
 * Registers POST /api/auth/register and POST /api/auth/login Express routes.
 * Session cookies are identical to the OAuth/SSO flow so all downstream
 * middleware (protectedProcedure, SIEM logging, etc.) works unchanged.
 */
import bcrypt from "bcryptjs";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "../_core/cookies";
import { sdk } from "../_core/sdk";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { logLogin, logAuthFailure } from "../siemLogger";
import { getDb } from "../db";
import { users } from "../../drizzle/schema";
import { eq } from "drizzle-orm";

const BCRYPT_ROUNDS = 12;

function json400(res: Response, message: string) {
  res.status(400).json({ error: message });
}
function json409(res: Response, message: string) {
  res.status(409).json({ error: message });
}

export function registerLocalAuthRoutes(app: Express) {
  /**
   * POST /api/auth/register
   * Body: { email, password, name? }
   * Creates a new user with email+password credentials.
   * Only available when LOCAL_AUTH_ENABLED=true.
   */
  app.post("/api/auth/register", async (req: Request, res: Response) => {
    if (process.env.LOCAL_AUTH_ENABLED !== "true") {
      res.status(404).json({ error: "Local auth is not enabled" });
      return;
    }
    // Block registration when ALLOW_REGISTRATION=false (set after first admin is created)
    if (process.env.ALLOW_REGISTRATION === "false") {
      res.status(403).json({ error: "Registration is currently closed. Contact your administrator." });
      return;
    }
    const { email, password, name } = req.body ?? {};
    if (!email || typeof email !== "string" || email.length > 320) return json400(res, "email is required and must be under 320 characters");
    if (!password || typeof password !== "string" || password.length < 8)
      return json400(res, "password must be at least 8 characters");

    const normalizedEmail = email.toLowerCase().trim();
    const drizzleDb = await getDb();
    if (!drizzleDb) {
      res.status(503).json({ error: "Database unavailable" });
      return;
    }

    // Check if email already registered
    const existing = await drizzleDb
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return json409(res, "An account with this email already exists");
    }

    // First registered user becomes admin automatically
    const totalUsers = await drizzleDb.select({ id: users.id }).from(users).limit(1);
    const isFirstUser = totalUsers.length === 0;

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    // Use email as the openId for local users (prefixed to avoid collision with OAuth openIds)
    const openId = `local:${normalizedEmail}`;

    await db.upsertUser({
      openId,
      email: normalizedEmail,
      name: name ?? normalizedEmail.split("@")[0],
      loginMethod: "email",
      passwordHash,
      role: isFirstUser ? "admin" : "user",
      lastSignedIn: new Date(),
    });

    const sessionToken = await sdk.createSessionToken(openId, {
      name: name ?? normalizedEmail.split("@")[0],
      expiresInMs: ONE_YEAR_MS,
    });

    const cookieOptions = getSessionCookieOptions(req);
    res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
    res.json({ ok: true });
  });

  /**
   * POST /api/auth/login
   * Body: { email, password }
   * Authenticates with email+password and sets a session cookie.
   */
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    if (process.env.LOCAL_AUTH_ENABLED !== "true") {
      res.status(404).json({ error: "Local auth is not enabled" });
      return;
    }
    const { email, password } = req.body ?? {};
    if (!email || typeof email !== "string" || email.length > 320) return json400(res, "email is required and must be under 320 characters");
    if (!password || typeof password !== "string") return json400(res, "password is required");

    const normalizedEmail = email.toLowerCase().trim();
    const openId = `local:${normalizedEmail}`;

    const drizzleDb = await getDb();
    if (!drizzleDb) {
      res.status(503).json({ error: "Database unavailable" });
      return;
    }

    const rows = await drizzleDb
      .select()
      .from(users)
      .where(eq(users.openId, openId))
      .limit(1);

    const user = rows[0] ?? null;

    if (!user || !user.passwordHash) {
      logAuthFailure({
        reason: "user_not_found",
        ip_address: req.ip ?? req.socket?.remoteAddress ?? undefined,
        user_agent: req.headers["user-agent"] ?? undefined,
        resource: normalizedEmail,
      }).catch(() => {});
      return json400(res, "Invalid email or password");
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      logAuthFailure({
        reason: "invalid_password",
        ip_address: req.ip ?? req.socket?.remoteAddress ?? undefined,
        user_agent: req.headers["user-agent"] ?? undefined,
        resource: normalizedEmail,
      }).catch(() => {});
      return json400(res, "Invalid email or password");
    }

    // Update lastSignedIn
    await db.upsertUser({ openId, lastSignedIn: new Date() });

    const sessionToken = await sdk.createSessionToken(openId, {
      name: user.name ?? normalizedEmail.split("@")[0],
      expiresInMs: ONE_YEAR_MS,
    });

    logLogin({
      actor_id: openId,
      actor_name: user.name ?? normalizedEmail,
      actor_role: user.role,
      ip_address: req.ip ?? req.socket?.remoteAddress ?? undefined,
      user_agent: req.headers["user-agent"] ?? undefined,
      session_id: sessionToken.slice(-16),
      login_method: "email",
    }).catch(() => {});

    const cookieOptions = getSessionCookieOptions(req);
    res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
    res.json({ ok: true, name: user.name, role: user.role });
  });
}
