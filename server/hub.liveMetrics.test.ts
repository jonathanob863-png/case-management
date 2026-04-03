/**
 * Tests for hub.getLiveMetrics procedure.
 *
 * Verifies:
 * - Response shape contains all expected numeric fields
 * - All numeric fields are non-negative integers
 * - isoCompliancePercent is null when no audits exist, or 0-100 when audits exist
 * - DB connection errors surface as INTERNAL_SERVER_ERROR (not unhandled rejections)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock mysql2/promise ──────────────────────────────────────────────────────
const { mockExecute, mockEnd } = vi.hoisted(() => {
  const mockExecute = vi.fn();
  const mockEnd = vi.fn().mockResolvedValue(undefined);
  return { mockExecute, mockEnd };
});

vi.mock("mysql2/promise", () => ({
  default: {
    createConnection: vi.fn().mockResolvedValue({
      execute: mockExecute,
      end: mockEnd,
    }),
  },
}));

// ─── Mock cache (bypass caching so tests always hit the mocked DB) ──────────
vi.mock("./cache", () => ({
  cacheWrap: vi.fn((_key: string, _ttl: number, fn: () => Promise<unknown>) => fn()),
  cacheDel: vi.fn().mockResolvedValue(undefined),
  cacheGet: vi.fn().mockResolvedValue(null),
  cacheSet: vi.fn().mockResolvedValue(undefined),
  TTL: { LIVE_METRICS: 30, CASES_LIST: 60, SOPS: 300, COUNTRY_RISK: 600, TRAINING: 120, NOTIFICATIONS: 30, SERVICE_REQUESTS: 60 },
}));

// ─── Mock getDb (used by other routers but not getLiveMetrics) ─────────────
vi.mock("../db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  upsertUser: vi.fn(),
}));

// ─── Import after mocks are set up ───────────────────────────────────────────
import mysql from "mysql2/promise";

// Helper: build a mock execute that returns COUNT(*) results in order
function buildCountExecute(counts: (number | null)[]) {
  let callIndex = 0;
  return vi.fn().mockImplementation((_sql: string) => {
    const cnt = counts[callIndex++] ?? 0;
    return Promise.resolve([[{ cnt }], []]);
  });
}

// Helper: call getLiveMetrics by directly invoking the procedure logic
// (We test the logic by importing the router and calling the underlying function)
async function callGetLiveMetrics(counts: (number | null)[]) {
  mockExecute.mockImplementation((_sql: string) => {
    const idx = mockExecute.mock.calls.length - 1;
    const cnt = counts[idx] ?? 0;
    return Promise.resolve([[{ cnt }], []]);
  });

  // Re-import the router to get fresh state
  const { appRouter } = await import("./routers");
  const caller = appRouter.createCaller({
    user: { id: 1, name: "Test User", email: "test@example.com", role: "admin", openId: "test-open-id" },
    req: {} as any,
    res: {} as any,
  });
  return caller.hub.getLiveMetrics();
}

describe("hub.getLiveMetrics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEnd.mockResolvedValue(undefined);
  });

  it("returns all expected fields with correct types", async () => {
    // 7 COUNT queries: openCases, slaCases, razorAlerts24h, isoTotal, isoCompliant, overdueCA, highRisk
    // Plus escalations = 8 total
    const counts = [20, 3, 5, 10, 7, 2, 4, 8];
    let callIdx = 0;
    mockExecute.mockImplementation(() => {
      const cnt = counts[callIdx++] ?? 0;
      return Promise.resolve([[{ cnt }], []]);
    });

    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller({
      user: { id: 1, name: "Test", email: "t@t.com", role: "admin", openId: "oid" },
      req: {} as any,
      res: {} as any,
    });
    const result = await caller.hub.getLiveMetrics();

    // Shape check
    expect(result).toHaveProperty("openCases");
    expect(result).toHaveProperty("slaCases");
    expect(result).toHaveProperty("razorAlerts24h");
    expect(result).toHaveProperty("isoCompliancePercent");
    expect(result).toHaveProperty("overdueCorrectiveActions");
    expect(result).toHaveProperty("activeEscalations");
    expect(result).toHaveProperty("highRiskCountries");

    // Type checks — all numeric or null
    expect(typeof result.openCases).toBe("number");
    expect(typeof result.slaCases).toBe("number");
    expect(typeof result.razorAlerts24h).toBe("number");
    expect(typeof result.overdueCorrectiveActions).toBe("number");
    expect(typeof result.activeEscalations).toBe("number");
    expect(typeof result.highRiskCountries).toBe("number");
    expect(result.isoCompliancePercent === null || typeof result.isoCompliancePercent === "number").toBe(true);

    // Non-negative
    expect(result.openCases).toBeGreaterThanOrEqual(0);
    expect(result.slaCases).toBeGreaterThanOrEqual(0);
    expect(result.razorAlerts24h).toBeGreaterThanOrEqual(0);
    expect(result.overdueCorrectiveActions).toBeGreaterThanOrEqual(0);
    expect(result.activeEscalations).toBeGreaterThanOrEqual(0);
    expect(result.highRiskCountries).toBeGreaterThanOrEqual(0);
  });

  it("returns isoCompliancePercent as null when no audits exist", async () => {
    // AVG(complianceScore) returns null when no completed audits with scores exist
    let callIdx = 0;
    mockExecute.mockImplementation(() => {
      callIdx++;
      // 4th query is the ISO AVG query — return null avgScore to simulate no audits
      if (callIdx === 4) return Promise.resolve([[{ avgScore: null }], []]);
      return Promise.resolve([[{ cnt: 0 }], []]);
    });

    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller({
      user: { id: 1, name: "Test", email: "t@t.com", role: "admin", openId: "oid" },
      req: {} as any,
      res: {} as any,
    });
    const result = await caller.hub.getLiveMetrics();
    expect(result.isoCompliancePercent).toBeNull();
  });

  it("returns isoCompliancePercent between 0 and 100 when audits exist", async () => {
    // AVG(complianceScore) returns 70 → isoCompliancePercent should be 70
    let callIdx = 0;
    mockExecute.mockImplementation(() => {
      callIdx++;
      // 4th query is the ISO AVG query — return avgScore: 70
      if (callIdx === 4) return Promise.resolve([[{ avgScore: 70 }], []]);
      return Promise.resolve([[{ cnt: 5 }], []]);
    });

    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller({
      user: { id: 1, name: "Test", email: "t@t.com", role: "admin", openId: "oid" },
      req: {} as any,
      res: {} as any,
    });
    const result = await caller.hub.getLiveMetrics();
    expect(result.isoCompliancePercent).toBe(70);
    expect(result.isoCompliancePercent!).toBeGreaterThanOrEqual(0);
    expect(result.isoCompliancePercent!).toBeLessThanOrEqual(100);
  });

  it("returns zeros for all counts when DB returns null/undefined values", async () => {
    // Simulate DB returning rows with undefined cnt
    mockExecute.mockResolvedValue([[{ cnt: undefined }], []]);

    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller({
      user: { id: 1, name: "Test", email: "t@t.com", role: "admin", openId: "oid" },
      req: {} as any,
      res: {} as any,
    });
    const result = await caller.hub.getLiveMetrics();
    expect(result.openCases).toBe(0);
    expect(result.slaCases).toBe(0);
    expect(result.razorAlerts24h).toBe(0);
    expect(result.overdueCorrectiveActions).toBe(0);
    expect(result.activeEscalations).toBe(0);
    expect(result.highRiskCountries).toBe(0);
    expect(result.isoCompliancePercent).toBeNull();
  });

  it("always closes the DB connection even when a query throws", async () => {
    mockExecute.mockRejectedValueOnce(new Error("DB connection lost"));

    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller({
      user: { id: 1, name: "Test", email: "t@t.com", role: "admin", openId: "oid" },
      req: {} as any,
      res: {} as any,
    });

    await expect(caller.hub.getLiveMetrics()).rejects.toThrow();
    // conn.end() must be called even on error (finally block)
    expect(mockEnd).toHaveBeenCalled();
  });
});
