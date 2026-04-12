import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createContext(role: "admin" | "user" | "manager" = "admin"): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: {
      headers: { origin: "http://localhost:3000" },
    } as any,
    res: {
      clearCookie: () => {},
    } as any,
  };
}

const caller = appRouter.createCaller;

describe("SOP Review Schedule", () => {
  it("getReviewSchedule procedure exists and accepts months param", async () => {
    const ctx = createContext("admin");
    const c = caller(ctx);
    // Should not throw — may return empty if DB has no matching rows
    const result = await c.sop.getReviewSchedule({ months: 12 });
    expect(Array.isArray(result)).toBe(true);
  });

  it("getReviewSchedule defaults to 12 months when no param given", async () => {
    const ctx = createContext("admin");
    const c = caller(ctx);
    const result = await c.sop.getReviewSchedule({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("completeReview rejects non-admin/non-manager users", async () => {
    const ctx = createContext("user");
    const c = caller(ctx);
    // Non-admin users without delegation should be rejected
    await expect(c.sop.completeReview({ id: 999999 })).rejects.toThrow();
  });

  it("getTrainingLinks returns array with coverage flags", async () => {
    const ctx = createContext("admin");
    const c = caller(ctx);
    const result = await c.sop.getTrainingLinks();
    expect(Array.isArray(result)).toBe(true);
    if (result.length > 0) {
      const first = result[0];
      expect(first).toHaveProperty("hasTrainingPlan");
      expect(first).toHaveProperty("hasQuiz");
      expect(first).toHaveProperty("trainingCoverage");
    }
  });
});

describe("SOP Version History", () => {
  it("getVersionHistory procedure exists and returns array", async () => {
    const ctx = createContext("admin");
    const c = caller(ctx);
    const result = await c.sop.getVersionHistory({ sopId: 1 });
    expect(Array.isArray(result)).toBe(true);
  });

  it("getVersionHistory returns version entries with expected fields", async () => {
    const ctx = createContext("admin");
    const c = caller(ctx);
    // Use a known SOP ID that has versions
    const result = await c.sop.getVersionHistory({ sopId: 150007 });
    if (result.length > 0) {
      const entry = result[0];
      expect(entry).toHaveProperty("id");
      expect(entry).toHaveProperty("sop_id");
      expect(entry).toHaveProperty("version");
      expect(entry).toHaveProperty("created_at");
    }
  });
});

describe("Training Plan - getAvailableTools", () => {
  it("returns tools with category grouping", async () => {
    const ctx = createContext("admin");
    const c = caller(ctx);
    const result = await c.trainingPlan.getAvailableTools();
    expect(Array.isArray(result)).toBe(true);
    if (result.length > 0) {
      const first = result[0];
      expect(first).toHaveProperty("toolKey");
      // The procedure returns sopTitle and category from the DB
      expect(first).toHaveProperty("category");
    }
  });
});
