import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn().mockResolvedValue([]),
  rawExecute: vi.fn().mockResolvedValue(undefined),
  getSlowQueryAlertStatus: vi.fn().mockReturnValue({
    alertFiring: false,
    inCooldown: false,
    lastAlertAt: null,
    totalAlerts: 0,
  }),
  getSlowQueryRing: vi.fn().mockReturnValue([]),
  analyzeSlowQueriesForIndexes: vi.fn().mockReturnValue([]),
}));

// Mock notification
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
  notifyTeamEmails: vi.fn().mockResolvedValue({ sent: 2, failed: 0 }),
}));

// Mock responseTimeTracker
vi.mock("./responseTimeTracker", () => ({
  getGlobalLatencyStats: vi.fn().mockReturnValue({
    totalRequests: 1000,
    totalErrors: 5,
    errorRate: 0.5,
    p50: 50,
    p95: 200,
    p99: 350,
    avg: 80,
    min: 5,
    max: 2000,
    sampleCount: 500,
    trackedEndpoints: 20,
  }),
  getEndpointPercentiles: vi.fn().mockReturnValue([
    {
      endpoint: "/api/trpc/cases.list",
      method: "GET",
      p50: 100,
      p95: 300,
      p99: 500,
      avg: 150,
      min: 10,
      max: 800,
      totalRequests: 200,
      totalErrors: 1,
      errorRate: 0.5,
      sampleCount: 100,
      lastRequestAt: new Date().toISOString(),
    },
  ]),
  getRtAlertConfig: vi.fn().mockReturnValue({
    alertActive: false,
    consecutiveBreaches: 0,
    sustainChecks: 3,
  }),
}));

describe("opsHealthDigest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("ensureOpsHealthDigestTables", () => {
    it("creates the config table and inserts default row if empty", async () => {
      const { rawExecute, rawQuery } = await import("./rawDb");
      (rawQuery as any).mockResolvedValueOnce([]); // no existing config row

      const { ensureOpsHealthDigestTables } = await import("./opsHealthDigest");
      await ensureOpsHealthDigestTables();

      expect(rawExecute).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS ops_health_digest_config"),
      );
      // Should insert default row since query returned empty
      expect(rawExecute).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO ops_health_digest_config"),
        expect.any(Array),
      );
    });
  });

  describe("getDigestConfig", () => {
    it("returns default config when no rows exist", async () => {
      const { rawQuery, rawExecute } = await import("./rawDb");
      (rawQuery as any)
        .mockResolvedValueOnce([]) // ensureOpsHealthDigestTables check
        .mockResolvedValueOnce([]); // getDigestConfig query

      const { getDigestConfig } = await import("./opsHealthDigest");
      const config = await getDigestConfig();

      expect(config).toEqual({
        enabled: false,
        frequency: "daily",
        lastSentAt: null,
      });
    });

    it("returns stored config when row exists", async () => {
      const { rawQuery } = await import("./rawDb");
      (rawQuery as any)
        .mockResolvedValueOnce([{ id: 1 }]) // ensureOpsHealthDigestTables check
        .mockResolvedValueOnce([
          { enabled: 1, frequency: "weekly", last_sent_at: 1700000000000 },
        ]);

      const { getDigestConfig } = await import("./opsHealthDigest");
      const config = await getDigestConfig();

      expect(config.enabled).toBe(true);
      expect(config.frequency).toBe("weekly");
      expect(config.lastSentAt).toBe(1700000000000);
    });
  });

  describe("setDigestConfig", () => {
    it("updates enabled flag", async () => {
      const { rawQuery, rawExecute } = await import("./rawDb");
      (rawQuery as any).mockResolvedValueOnce([{ id: 1 }]); // ensureOpsHealthDigestTables

      const { setDigestConfig } = await import("./opsHealthDigest");
      await setDigestConfig({ enabled: true });

      expect(rawExecute).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE ops_health_digest_config SET enabled"),
        expect.arrayContaining([1]),
      );
    });

    it("updates frequency", async () => {
      const { rawQuery, rawExecute } = await import("./rawDb");
      (rawQuery as any).mockResolvedValueOnce([{ id: 1 }]);

      const { setDigestConfig } = await import("./opsHealthDigest");
      await setDigestConfig({ frequency: "weekly" });

      expect(rawExecute).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE ops_health_digest_config SET frequency"),
        expect.arrayContaining(["weekly"]),
      );
    });
  });

  describe("generateOpsHealthDigest", () => {
    it("generates HTML email with health score data", async () => {
      const { generateOpsHealthDigest } = await import("./opsHealthDigest");
      const result = await generateOpsHealthDigest();

      expect(result.html).toContain("Operations Health Digest");
      expect(result.html).toContain("<!DOCTYPE html>");
      expect(result.subject).toContain("Ops Health Digest");
      expect(result.healthScore).toBeGreaterThanOrEqual(0);
      expect(result.healthScore).toBeLessThanOrEqual(100);
      expect(["A", "B", "C", "D", "F"]).toContain(result.grade);
    });

    it("includes correct score breakdown", async () => {
      const { generateOpsHealthDigest } = await import("./opsHealthDigest");
      const result = await generateOpsHealthDigest();

      // With p99=350ms (< 500), errorRate=0.5 (< 1), no slow queries, no alerts
      // rtScore=25, sqScore=25, errScore=22, alertScore=25 => total=97 => Grade A
      expect(result.healthScore).toBe(97);
      expect(result.grade).toBe("A");
    });
  });

  describe("sendOpsHealthDigest", () => {
    it("sends digest to owner and team emails", async () => {
      const { rawQuery } = await import("./rawDb");
      const { notifyOwner, notifyTeamEmails } = await import(
        "./_core/notification"
      );

      // sendOpsHealthDigest calls rawQuery once: for shift handover config
      (rawQuery as any)
        .mockResolvedValueOnce([
          { notify_emails: "alice@test.com,bob@test.com" },
        ]);

      const { sendOpsHealthDigest } = await import("./opsHealthDigest");
      const result = await sendOpsHealthDigest("manual");

      expect(notifyOwner).toHaveBeenCalled();
      expect(notifyTeamEmails).toHaveBeenCalledWith(
        ["alice@test.com", "bob@test.com"],
        expect.objectContaining({
          title: expect.stringContaining("Ops Health Digest"),
        }),
      );
      expect(result.sent).toBeGreaterThan(0);
      expect(result.healthScore).toBeDefined();
      expect(result.grade).toBeDefined();
    });
  });

  describe("checkAndSendDigest", () => {
    it("does nothing when digest is disabled", async () => {
      const { rawQuery } = await import("./rawDb");
      const { notifyOwner } = await import("./_core/notification");

      (rawQuery as any)
        .mockResolvedValueOnce([{ id: 1 }]) // ensureOpsHealthDigestTables
        .mockResolvedValueOnce([
          { enabled: 0, frequency: "daily", last_sent_at: null },
        ]);

      const { checkAndSendDigest } = await import("./opsHealthDigest");
      await checkAndSendDigest();

      expect(notifyOwner).not.toHaveBeenCalled();
    });
  });
});
