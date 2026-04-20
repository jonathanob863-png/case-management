import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import type { Express, Request, Response } from "express";
import * as db from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import { logLogin, logAuthFailure } from "../siemLogger";
import { logger } from "../logger";

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

export function registerOAuthRoutes(app: Express) {
  app.get("/api/oauth/callback", async (req: Request, res: Response) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);

      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }

      const upserted = await db.upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: new Date(),
      });

      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      // SIEM: log successful login
      logLogin({
        actor_id: userInfo.openId,
        actor_name: userInfo.name ?? userInfo.email ?? userInfo.openId,
        actor_role: (upserted as any)?.role ?? "user",
        ip_address: req.ip ?? req.socket?.remoteAddress ?? undefined,
        user_agent: req.headers["user-agent"] ?? undefined,
        session_id: sessionToken.slice(-16),
        login_method: userInfo.loginMethod ?? userInfo.platform ?? "oauth",
      }).catch(() => {});

      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.redirect(302, "/");
    } catch (error) {
      logger.error({ err: error }, "[OAuth] Callback failed");
      // SIEM: log auth failure
      logAuthFailure({
        ip_address: req.ip ?? req.socket?.remoteAddress ?? undefined,
        user_agent: req.headers["user-agent"] ?? undefined,
        reason: error instanceof Error ? error.message : String(error),
        resource: "/api/oauth/callback",
      }).catch(() => {});
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}
