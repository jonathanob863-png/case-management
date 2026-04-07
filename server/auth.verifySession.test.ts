/**
 * Tests for sdk.verifySession and localAuth Express routes.
 *
 * Covers the critical self-hosted auth paths:
 *   - verifySession with empty appId (self-hosted JWTs)
 *   - verifySession with missing openId (should reject)
 *   - verifySession with expired JWT (should reject)
 *   - verifySession with a JWT signed by the wrong secret (should reject)
 *   - verifySession with null/undefined/malformed input
 *   - localAuth POST /api/auth/register: 404 when disabled, 400 for missing fields
 *   - localAuth POST /api/auth/login: 404 when disabled, 400 for missing fields
 */

import { describe, it, expect, vi, afterEach } from "vitest";
import { SignJWT } from "jose";
import express from "express";
import request from "supertest";
import { sdk } from "./_core/sdk";
import { ENV } from "./_core/env";
import { registerLocalAuthRoutes } from "./routers/localAuth";

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Sign a JWT using the same secret that sdk.verifySession uses at runtime.
 * ENV.cookieSecret is evaluated once at module load, so we read it here.
 */
async function signWithRuntimeSecret(
  payload: Record<string, unknown>,
  expiresInSeconds = 3600
): Promise<string> {
  const secretKey = new TextEncoder().encode(ENV.cookieSecret);
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setExpirationTime(now + expiresInSeconds)
    .sign(secretKey);
}

async function signExpiredWithRuntimeSecret(
  payload: Record<string, unknown>
): Promise<string> {
  const secretKey = new TextEncoder().encode(ENV.cookieSecret);
  const past = Math.floor(Date.now() / 1000) - 3600;
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setExpirationTime(past)
    .sign(secretKey);
}

async function signWithDifferentSecret(
  payload: Record<string, unknown>
): Promise<string> {
  const wrongKey = new TextEncoder().encode("completely-different-secret-32ch!!");
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setExpirationTime(now + 3600)
    .sign(wrongKey);
}

// ─── verifySession ────────────────────────────────────────────────────────────

describe("sdk.verifySession", () => {
  it("accepts a self-hosted JWT with empty appId", async () => {
    const token = await signWithRuntimeSecret({ openId: "user-123", appId: "", name: "Alice" });
    const result = await sdk.verifySession(token);
    expect(result).not.toBeNull();
    expect(result?.openId).toBe("user-123");
    expect(result?.name).toBe("Alice");
    expect(result?.appId).toBe("");
  });

  it("accepts a Manus JWT with non-empty appId", async () => {
    const token = await signWithRuntimeSecret({ openId: "manus-user-456", appId: "app-xyz", name: "Bob" });
    const result = await sdk.verifySession(token);
    expect(result).not.toBeNull();
    expect(result?.openId).toBe("manus-user-456");
    expect(result?.appId).toBe("app-xyz");
  });

  it("rejects a JWT with missing openId", async () => {
    const token = await signWithRuntimeSecret({ appId: "app-xyz", name: "Charlie" });
    const result = await sdk.verifySession(token);
    expect(result).toBeNull();
  });

  it("rejects a JWT with null openId", async () => {
    const token = await signWithRuntimeSecret({ openId: null, appId: "", name: "Dave" });
    const result = await sdk.verifySession(token);
    expect(result).toBeNull();
  });

  it("rejects an expired JWT", async () => {
    const token = await signExpiredWithRuntimeSecret({ openId: "user-789", appId: "", name: "Eve" });
    const result = await sdk.verifySession(token);
    expect(result).toBeNull();
  });

  it("rejects null input", async () => {
    expect(await sdk.verifySession(null)).toBeNull();
  });

  it("rejects undefined input", async () => {
    expect(await sdk.verifySession(undefined)).toBeNull();
  });

  it("rejects a malformed token string", async () => {
    const result = await sdk.verifySession("not.a.valid.jwt");
    expect(result).toBeNull();
  });

  it("rejects a JWT signed with a different secret", async () => {
    const token = await signWithDifferentSecret({ openId: "user-x", appId: "", name: "Frank" });
    const result = await sdk.verifySession(token);
    expect(result).toBeNull();
  });

  it("round-trips a token created by sdk.createSessionToken", async () => {
    const token = await sdk.createSessionToken("round-trip-user", { name: "Gina" });
    const result = await sdk.verifySession(token);
    expect(result).not.toBeNull();
    expect(result?.openId).toBe("round-trip-user");
    expect(result?.name).toBe("Gina");
  });
});

// ─── localAuth Express routes ─────────────────────────────────────────────────

function buildTestApp() {
  const app = express();
  app.use(express.json());
  registerLocalAuthRoutes(app);
  return app;
}

describe("POST /api/auth/register — input validation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 404 when LOCAL_AUTH_ENABLED is not true", async () => {
    vi.stubEnv("LOCAL_AUTH_ENABLED", "false");
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "a@b.com", password: "Password1!" });
    expect(res.status).toBe(404);
  });

  it("returns 400 when email is missing", async () => {
    vi.stubEnv("LOCAL_AUTH_ENABLED", "true");
    vi.stubEnv("ALLOW_REGISTRATION", "true");
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ password: "Password1!" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/email/i);
  });

  it("returns 400 when password is too short", async () => {
    vi.stubEnv("LOCAL_AUTH_ENABLED", "true");
    vi.stubEnv("ALLOW_REGISTRATION", "true");
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "a@b.com", password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/password/i);
  });
});

describe("POST /api/auth/login — input validation", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 404 when LOCAL_AUTH_ENABLED is not true", async () => {
    vi.stubEnv("LOCAL_AUTH_ENABLED", "false");
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "a@b.com", password: "Password1!" });
    expect(res.status).toBe(404);
  });

  it("returns 400 when email is missing", async () => {
    vi.stubEnv("LOCAL_AUTH_ENABLED", "true");
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ password: "Password1!" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/email/i);
  });

  it("returns 400 when password is missing", async () => {
    vi.stubEnv("LOCAL_AUTH_ENABLED", "true");
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "a@b.com" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/password/i);
  });
});
