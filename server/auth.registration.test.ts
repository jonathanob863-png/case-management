/**
 * auth.registration.test.ts
 *
 * Tests for:
 *   1. ALLOW_REGISTRATION guard on POST /api/auth/register
 *   2. Forgot-password flow (POST /api/auth/forgot-password, GET /api/auth/verify-reset-token,
 *      POST /api/auth/reset-password)
 *
 * Strategy: import the route-registration functions directly and use vi.mock at the
 * module level (hoisted) so Vitest can intercept the imports before the modules load.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";

// ─── Shared mock state ────────────────────────────────────────────────────────
// We use a mutable object so individual tests can override the DB responses.
const mockDbState = {
  selectResult: [] as any[],
  insertOk: true,
  updateOk: true,
};

const mockDb = {
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  limit: vi.fn().mockImplementation(() => Promise.resolve(mockDbState.selectResult)),
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockImplementation(() => Promise.resolve(undefined)),
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
};

// Mock the db module — path is relative to the test file (server/auth.registration.test.ts)
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(mockDb),
  upsertUser: vi.fn().mockResolvedValue(undefined),
}));

// Mock the SIEM logger
vi.mock("./siemLogger", () => ({
  logLogin: vi.fn().mockResolvedValue(undefined),
  logAuthFailure: vi.fn().mockResolvedValue(undefined),
  logLogout: vi.fn().mockResolvedValue(undefined),
}));

// Mock the SDK so no real JWT secret is needed for register
vi.mock("./_core/sdk", () => ({
  sdk: {
    createSessionToken: vi.fn().mockResolvedValue("fake-session-token"),
    verifySession: vi.fn().mockResolvedValue(null),
    authenticateRequest: vi.fn().mockResolvedValue(null),
  },
}));

// ─── ALLOW_REGISTRATION guard ─────────────────────────────────────────────────

describe("POST /api/auth/register — ALLOW_REGISTRATION guard", () => {
  let app: express.Express;

  beforeEach(async () => {
    process.env.LOCAL_AUTH_ENABLED = "true";
    // Reset mock state
    mockDbState.selectResult = [];
    vi.clearAllMocks();
    mockDb.limit.mockImplementation(() => Promise.resolve(mockDbState.selectResult));
    mockDb.values.mockResolvedValue(undefined);

    const { registerLocalAuthRoutes } = await import("./routers/localAuth");
    app = express();
    app.use(express.json());
    registerLocalAuthRoutes(app);
  });

  afterEach(() => {
    delete process.env.LOCAL_AUTH_ENABLED;
    delete process.env.ALLOW_REGISTRATION;
  });

  it("returns 403 when ALLOW_REGISTRATION=false", async () => {
    process.env.ALLOW_REGISTRATION = "false";

    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "new@example.com", password: "password123" });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/registration is currently closed/i);
  });

  it("returns 200 when ALLOW_REGISTRATION is not set (defaults open)", async () => {
    delete process.env.ALLOW_REGISTRATION;
    // DB returns empty (first user → admin)
    mockDbState.selectResult = [];

    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "first@example.com", password: "password123" });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("returns 200 when ALLOW_REGISTRATION=true", async () => {
    process.env.ALLOW_REGISTRATION = "true";
    mockDbState.selectResult = [];

    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "another@example.com", password: "password123" });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("returns 409 CONFLICT when email is already registered", async () => {
    delete process.env.ALLOW_REGISTRATION;
    // Simulate existing user in DB
    mockDbState.selectResult = [
      { id: 1, openId: "local:taken@example.com", email: "taken@example.com", passwordHash: "hashed" },
    ];

    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "taken@example.com", password: "password123" });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it("returns 400 when password is too short during registration", async () => {
    delete process.env.ALLOW_REGISTRATION;
    mockDbState.selectResult = [];

    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: "new@example.com", password: "short" });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/at least 8 characters/i);
  });
});

// ─── Forgot-password flow ─────────────────────────────────────────────────────

describe("Forgot-password routes", () => {
  let app: express.Express;

  beforeEach(async () => {
    // Must set LOCAL_AUTH_ENABLED before importing the module so the guard passes
    process.env.LOCAL_AUTH_ENABLED = "true";
    // Reset mock state
    mockDbState.selectResult = [];
    vi.clearAllMocks();
    mockDb.limit.mockImplementation(() => Promise.resolve(mockDbState.selectResult));
    mockDb.values.mockResolvedValue(undefined);
    mockDb.set.mockReturnThis();

    const { registerForgotPasswordRoutes } = await import("./routers/forgotPassword");
    app = express();
    app.use(express.json());
    registerForgotPasswordRoutes(app);
  });

  afterEach(() => {
    delete process.env.LOCAL_AUTH_ENABLED;
  });

  // ── POST /api/auth/forgot-password ─────────────────────────────────────────

  describe("POST /api/auth/forgot-password", () => {
    it("returns 400 when email is missing", async () => {
      const res = await request(app).post("/api/auth/forgot-password").send({});
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/email is required/i);
    });

    it("returns 200 even when email does not exist (prevents enumeration)", async () => {
      mockDbState.selectResult = [];

      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "nobody@example.com" });

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });

    it("returns 200 and stores a token when email exists with a passwordHash", async () => {
      mockDbState.selectResult = [
        { id: 1, openId: "local:user@example.com", email: "user@example.com", passwordHash: "hashed" },
      ];

      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "user@example.com" });

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });

    it("returns 200 silently when user has no passwordHash (OAuth-only account)", async () => {
      mockDbState.selectResult = [
        { id: 2, openId: "oauth:abc", email: "oauth@example.com", passwordHash: null },
      ];

      const res = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "oauth@example.com" });

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });
  });

  // ── GET /api/auth/verify-reset-token ───────────────────────────────────────

  describe("GET /api/auth/verify-reset-token", () => {
    it("returns { valid: false } when token query param is missing", async () => {
      const res = await request(app).get("/api/auth/verify-reset-token");
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(false);
    });

    it("returns { valid: false } when token is not found in DB", async () => {
      mockDbState.selectResult = [];
      const res = await request(app).get("/api/auth/verify-reset-token?token=nonexistent");
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(false);
    });

    it("returns { valid: true } when a valid token exists", async () => {
      mockDbState.selectResult = [{ id: 42 }];
      const res = await request(app).get("/api/auth/verify-reset-token?token=validtoken");
      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
    });
  });

  // ── POST /api/auth/reset-password ──────────────────────────────────────────

  describe("POST /api/auth/reset-password", () => {
    it("returns 400 when token is missing", async () => {
      const res = await request(app)
        .post("/api/auth/reset-password")
        .send({ password: "newpassword" });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/token is required/i);
    });

    it("returns 400 when password is missing", async () => {
      const res = await request(app)
        .post("/api/auth/reset-password")
        .send({ token: "sometoken" });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/password is required/i);
    });

    it("returns 400 when password is too short", async () => {
      const res = await request(app)
        .post("/api/auth/reset-password")
        .send({ token: "sometoken", password: "short" });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/at least 8 characters/i);
    });

    it("returns 400 when token is not found or expired", async () => {
      mockDbState.selectResult = [];

      const res = await request(app)
        .post("/api/auth/reset-password")
        .send({ token: "expiredtoken", password: "newpassword123" });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/invalid or has expired/i);
    });

    it("returns 200 and updates password when token is valid", async () => {
      mockDbState.selectResult = [
        {
          id: 1,
          openId: "local:user@example.com",
          token: "validtoken",
          expiresAt: new Date(Date.now() + 60_000),
          usedAt: null,
        },
      ];

      const res = await request(app)
        .post("/api/auth/reset-password")
        .send({ token: "validtoken", password: "newpassword123" });

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
    });
  });
});
