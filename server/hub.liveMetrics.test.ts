/**
 * Tests for hub.getLiveMetrics procedure.
 *
 * Verifies:
 * - Response shape contains all expected numeric fields
 * - All numeric fields are non-negative integers
 * - isoCompliancePercent is null when no audits exist, or 0-100 when audits exist
 * - DB errors surface correctly (not unhandled rejections)
 *
 * Now uses rawQuery from the shared pool (rawDb.ts) instead of per-request createConnection.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock rawDb (shared pool) ─────────────────────────────────────────────────
const { mockRawQuery, mockRawExecute } = vi.hoisted(() => {
  const mockRawQuery = vi.fn();
  const mockRawExecute = vi.fn();
  return { mockRawQuery, mockRawExecute };
});

vi.mock("./rawDb", () => ({
  rawQuery: mockRawQuery,
  rawExecute: mockRawExecute,
  rawQueryScoped: vi.fn(),
  rawExecuteScoped: vi.fn(),
  getRawDb: vi.fn(),
  closeDb: vi.fn(),
  validateEnvironment: vi.fn(),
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

describe("hub.getLiveMetrics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns all expected fields with correct types", async () => {
    // rawQuery now returns T[] directly (not [rows, fields])
    // getLiveMetrics makes 7 rawQuery calls: openCases, slaCases, razorAlerts, isoScore, overdueCA, escalations, highRisk
    // Each uses `const [x] = await rawQuery(...)` which gets first element of the array
    const counts = [20, 3, 5, null, 7, 2, 4];
    let callIdx = 0;
    mockRawQuery.mockImplementation(() => {
      const val = counts[callIdx++];
      // 4th call is ISO AVG query — returns avgScore
      if (callIdx === 4) return Promise.resolve([{ avgScore: val }]);
      return Promise.resolve([{ cnt: val ?? 0 }]);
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
    let callIdx = 0;
    mockRawQuery.mockImplementation(() => {
      callIdx++;
      // 4th query is the ISO AVG query — return null avgScore to simulate no audits
      if (callIdx === 4) return Promise.resolve([{ avgScore: null }]);
      return Promise.resolve([{ cnt: 0 }]);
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
    let callIdx = 0;
    mockRawQuery.mockImplementation(() => {
      callIdx++;
      // 4th query is the ISO AVG query — return avgScore: 70
      if (callIdx === 4) return Promise.resolve([{ avgScore: 70 }]);
      return Promise.resolve([{ cnt: 5 }]);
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
    mockRawQuery.mockResolvedValue([{ cnt: undefined }]);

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

  it("propagates DB errors correctly", async () => {
    // With shared pool, errors propagate directly (no conn.end needed)
    mockRawQuery.mockRejectedValueOnce(new Error("DB connection lost"));

    const { appRouter } = await import("./routers");
    const caller = appRouter.createCaller({
      user: { id: 1, name: "Test", email: "t@t.com", role: "admin", openId: "oid" },
      req: {} as any,
      res: {} as any,
    });

    await expect(caller.hub.getLiveMetrics()).rejects.toThrow();
  });
});
