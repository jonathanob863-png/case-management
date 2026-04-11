import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-001",
    email: "analyst@triveracore.test",
    name: "Test Analyst",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

// ─── Notification Center Router Tests ───────────────────────────────────────
describe("notificationCenter", () => {
  it("getNotifications returns paginated notifications object", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.notificationCenter.getNotifications({ limit: 5 });
    expect(result).toHaveProperty("notifications");
    expect(result).toHaveProperty("total");
    expect(Array.isArray(result.notifications)).toBe(true);
  });

  it("getUnreadCount returns an object with count", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.notificationCenter.getUnreadCount();
    expect(result).toHaveProperty("count");
    expect(typeof result.count).toBe("number");
    expect(result.count).toBeGreaterThanOrEqual(0);
  });

  it("markAllAsRead succeeds", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.notificationCenter.markAllAsRead();
    expect(result).toHaveProperty("success");
    expect(result.success).toBe(true);
  });
});

// ─── User Preferences Router Tests ──────────────────────────────────────────
describe("userPreferences", () => {
  it("getAll returns default preferences for new user", async () => {
    const ctx = createAuthContext({ id: 99999 }); // Use a high ID unlikely to have prefs
    const caller = appRouter.createCaller(ctx);
    const result = await caller.userPreferences.getAll();
    expect(result).toHaveProperty("notifications.email");
    expect(result).toHaveProperty("notifications.inApp");
    expect(result).toHaveProperty("timezone");
    expect(result).toHaveProperty("theme");
    expect(result).toHaveProperty("commandPalette.favorites");
  });

  it("update and get single preference round-trips correctly", async () => {
    const ctx = createAuthContext({ id: 99998 });
    const caller = appRouter.createCaller(ctx);

    // Update a preference
    const updateResult = await caller.userPreferences.update({
      key: "theme",
      value: "light",
    });
    expect(updateResult.success).toBe(true);

    // Read it back
    const getResult = await caller.userPreferences.get({ key: "theme" });
    expect(getResult.key).toBe("theme");
    expect(getResult.value).toBe("light");

    // Clean up
    await caller.userPreferences.update({ key: "theme", value: "dark" });
  });

  it("updateBatch updates multiple preferences at once", async () => {
    const ctx = createAuthContext({ id: 99997 });
    const caller = appRouter.createCaller(ctx);

    const result = await caller.userPreferences.updateBatch({
      preferences: {
        "notifications.email": false,
        "timezone": "America/New_York",
      },
    });
    expect(result.success).toBe(true);

    // Verify
    const prefs = await caller.userPreferences.getAll();
    expect(prefs["notifications.email"]).toBe(false);
    expect(prefs["timezone"]).toBe("America/New_York");

    // Clean up
    await caller.userPreferences.resetAll();
  });

  it("resetAll restores defaults", async () => {
    const ctx = createAuthContext({ id: 99996 });
    const caller = appRouter.createCaller(ctx);

    // Set something
    await caller.userPreferences.update({ key: "theme", value: "light" });

    // Reset
    const result = await caller.userPreferences.resetAll();
    expect(result.success).toBe(true);
    expect(result.defaults).toHaveProperty("theme");

    // Verify it's back to default
    const pref = await caller.userPreferences.get({ key: "theme" });
    expect(pref.value).toBe("dark"); // default
  });

  it("getTimezones returns a list of timezone options", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.userPreferences.getTimezones();
    expect(result.timezones).toBeDefined();
    expect(result.timezones.length).toBeGreaterThan(0);
    expect(result.timezones[0]).toHaveProperty("value");
    expect(result.timezones[0]).toHaveProperty("label");
  });
});

// ─── CMS Bulk Actions Router Tests ──────────────────────────────────────────
describe("cms.bulkActions", () => {
  it("bulkExport returns CSV data for valid case IDs", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    // Use IDs that may not exist — the export should still return a valid structure
    const result = await caller.cms.bulkExport({
      caseIds: [999999],
      format: "csv",
    });
    expect(result).toHaveProperty("data");
    expect(result).toHaveProperty("filename");
    expect(result).toHaveProperty("mimeType");
    expect(result.mimeType).toBe("text/csv");
  });

  it("bulkExport returns JSON data when format is json", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.bulkExport({
      caseIds: [999999],
      format: "json",
    });
    expect(result).toHaveProperty("data");
    expect(result).toHaveProperty("filename");
    expect(result).toHaveProperty("mimeType");
    expect(result.mimeType).toBe("application/json");
  });
});
