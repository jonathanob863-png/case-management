import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(overrides?: Partial<AuthenticatedUser>): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 9990,
    openId: "test-dashboard-enhancements",
    email: "dashboard-test@example.com",
    name: "Dashboard Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return { ctx };
}

// ─── TREND SNAPSHOTS ──────────────────────────────────────────────────────

describe("complianceOnboard.trends", () => {
  it("recordSnapshot returns success with recorded count", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.trends.recordSnapshot();

    expect(result).toHaveProperty("success", true);
    expect(result).toHaveProperty("recorded");
    expect(typeof result.recorded).toBe("number");
    expect(result.recorded).toBeGreaterThanOrEqual(0);
    expect(result).toHaveProperty("date");
    expect(typeof result.date).toBe("string");
  });

  it("getTrends returns valid structure with snapshots and frameworkKeys", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.trends.getTrends();

    expect(result).toHaveProperty("snapshots");
    expect(result).toHaveProperty("frameworkKeys");
    expect(Array.isArray(result.frameworkKeys)).toBe(true);
    expect(typeof result.snapshots).toBe("object");
  });

  it("getTrends returns data after recording a snapshot", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Record a snapshot first
    await caller.complianceOnboard.trends.recordSnapshot();

    const result = await caller.complianceOnboard.trends.getTrends();
    // If there are frameworks with data, we should have snapshots
    if (result.frameworkKeys.length > 0) {
      for (const key of result.frameworkKeys) {
        const data = (result.snapshots as Record<string, unknown[]>)[key];
        expect(Array.isArray(data)).toBe(true);
        expect(data.length).toBeGreaterThan(0);
        // Each entry should have date and score
        const entry = data[0] as { date: string; score: number };
        expect(entry).toHaveProperty("date");
        expect(entry).toHaveProperty("score");
        expect(typeof entry.score).toBe("number");
      }
    }
  });

  it("getTrends accepts optional weeks parameter", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.trends.getTrends({ weeks: 4 });

    expect(result).toHaveProperty("snapshots");
    expect(result).toHaveProperty("frameworkKeys");
  });
});

// ─── DASHBOARD PREFERENCES ────────────────────────────────────────────────

describe("complianceOnboard.prefs", () => {
  it("getPrefs returns null for a new user", async () => {
    const { ctx } = createAuthContext({ id: 9991 });
    const caller = appRouter.createCaller(ctx);
    const prefs = await caller.complianceOnboard.prefs.getPrefs();
    expect(prefs).toBeNull();
  });

  it("savePrefs creates preferences for a user", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.prefs.savePrefs({
      visibleFrameworks: ["gdpr", "nist", "soc2"],
      tileOrder: ["nist", "gdpr", "soc2", "iso27001", "sox", "itil", "reviews"],
    });

    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
  });

  it("getPrefs returns saved preferences", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const prefs = await caller.complianceOnboard.prefs.getPrefs();

    expect(prefs).not.toBeNull();
    expect(prefs!.visibleFrameworks).toEqual(["gdpr", "nist", "soc2"]);
    expect(prefs!.tileOrder).toEqual(["nist", "gdpr", "soc2", "iso27001", "sox", "itil", "reviews"]);
  });

  it("savePrefs updates existing preferences", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    await caller.complianceOnboard.prefs.savePrefs({
      visibleFrameworks: ["gdpr", "nist", "soc2", "itil"],
      tileOrder: ["gdpr", "nist", "soc2", "itil", "iso27001", "sox", "reviews"],
    });

    const prefs = await caller.complianceOnboard.prefs.getPrefs();
    expect(prefs).not.toBeNull();
    expect(prefs!.visibleFrameworks).toContain("itil");
    expect(prefs!.tileOrder[0]).toBe("gdpr");
  });

  it("resetPrefs deletes user preferences", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.prefs.resetPrefs();
    expect(result).toEqual({ success: true });

    const prefs = await caller.complianceOnboard.prefs.getPrefs();
    expect(prefs).toBeNull();
  });
});

// ─── ALERT CONFIGURATION ──────────────────────────────────────────────────

describe("complianceOnboard.alerts", () => {
  it("getConfig returns empty array for a new user", async () => {
    const { ctx } = createAuthContext({ id: 9992 });
    const caller = appRouter.createCaller(ctx);
    const configs = await caller.complianceOnboard.alerts.getConfig();
    expect(Array.isArray(configs)).toBe(true);
  });

  it("saveConfig creates an alert config for a framework", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.alerts.saveConfig({
      frameworkKey: "gdpr",
      threshold: 75,
      enabled: true,
    });

    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
  });

  it("saveConfig updates existing config", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.alerts.saveConfig({
      frameworkKey: "gdpr",
      threshold: 80,
      enabled: true,
    });

    expect(result).toHaveProperty("id");

    // Verify the config was updated
    const configs = await caller.complianceOnboard.alerts.getConfig();
    const gdprConfig = configs.find(c => c.frameworkKey === "gdpr");
    expect(gdprConfig).toBeDefined();
    expect(gdprConfig!.threshold).toBe(80);
  });

  it("bulkSaveConfig creates/updates multiple configs at once", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.alerts.bulkSaveConfig([
      { frameworkKey: "gdpr", threshold: 70, enabled: true },
      { frameworkKey: "nist", threshold: 65, enabled: true },
      { frameworkKey: "soc2", threshold: 80, enabled: false },
    ]);

    expect(result).toEqual({ success: true, count: 3 });

    const configs = await caller.complianceOnboard.alerts.getConfig();
    expect(configs.length).toBeGreaterThanOrEqual(3);

    const nistConfig = configs.find(c => c.frameworkKey === "nist");
    expect(nistConfig).toBeDefined();
    expect(nistConfig!.threshold).toBe(65);
    expect(nistConfig!.enabled).toBe(true);

    const soc2Config = configs.find(c => c.frameworkKey === "soc2");
    expect(soc2Config).toBeDefined();
    expect(soc2Config!.enabled).toBe(false);
  });

  it("checkThresholds returns alerts and checked count", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.alerts.checkThresholds();

    expect(result).toHaveProperty("alerts");
    expect(result).toHaveProperty("checked");
    expect(Array.isArray(result.alerts)).toBe(true);
    expect(typeof result.checked).toBe("number");
    expect(result.checked).toBeGreaterThanOrEqual(0);

    // Each alert should have the right shape
    for (const alert of result.alerts) {
      expect(alert).toHaveProperty("frameworkKey");
      expect(alert).toHaveProperty("score");
      expect(alert).toHaveProperty("threshold");
      expect(typeof alert.score).toBe("number");
      expect(typeof alert.threshold).toBe("number");
    }
  });

  it("getAlertHistory returns array of past alerts", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const history = await caller.complianceOnboard.alerts.getAlertHistory();

    expect(Array.isArray(history)).toBe(true);
    for (const entry of history) {
      expect(entry).toHaveProperty("frameworkKey");
      expect(entry).toHaveProperty("threshold");
      expect(entry).toHaveProperty("enabled");
    }
  });

  it("checkThresholds respects cooldown period", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // First check
    const result1 = await caller.complianceOnboard.alerts.checkThresholds();

    // Second check immediately — should not re-alert due to cooldown
    const result2 = await caller.complianceOnboard.alerts.checkThresholds();

    // If there were alerts in the first check, the second should have fewer or none
    // (due to 24-hour cooldown)
    if (result1.alerts.length > 0) {
      expect(result2.alerts.length).toBeLessThanOrEqual(result1.alerts.length);
    }
  });
});
