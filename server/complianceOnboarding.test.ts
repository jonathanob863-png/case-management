import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-compliance-user",
    email: "compliance@example.com",
    name: "Compliance Officer",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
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

describe("complianceOnboard.onboarding", () => {
  it("getState returns null or an object for a user", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const state = await caller.complianceOnboard.onboarding.getState();
    // Should return null (no record) or an object with expected shape
    if (state !== null) {
      expect(state).toHaveProperty("userId");
      expect(state).toHaveProperty("completed");
      expect(state).toHaveProperty("currentStep");
    } else {
      expect(state).toBeNull();
    }
  });

  it("saveStep creates or updates onboarding progress", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.onboarding.saveStep({
      currentStep: 1,
      selectedFrameworks: ["gdpr-compliance", "nist-csf"],
    });
    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
  });

  it("saveStep updates existing record on subsequent calls", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.onboarding.saveStep({
      currentStep: 2,
      seededFrameworks: ["nist"],
    });
    expect(result).toHaveProperty("id");

    // Verify state was updated
    const state = await caller.complianceOnboard.onboarding.getState();
    expect(state).not.toBeNull();
    expect(state!.currentStep).toBe(2);
  });

  it("complete marks onboarding as finished", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.onboarding.complete();
    expect(result).toEqual({ success: true });

    const state = await caller.complianceOnboard.onboarding.getState();
    expect(state).not.toBeNull();
    expect(state!.completed).toBe(true);
    expect(state!.completedAt).not.toBeNull();
  });

  it("reset clears onboarding state", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.complianceOnboard.onboarding.reset();
    expect(result).toEqual({ success: true });

    const state = await caller.complianceOnboard.onboarding.getState();
    expect(state).not.toBeNull();
    expect(state!.completed).toBe(false);
    expect(state!.currentStep).toBe(0);
    expect(state!.gapAssessmentRun).toBe(false);
  });
});

describe("complianceOnboard.dashboard", () => {
  it("getAggregateScores returns valid structure", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const scores = await caller.complianceOnboard.dashboard.getAggregateScores();

    expect(scores).toHaveProperty("frameworks");
    expect(scores).toHaveProperty("overallScore");
    expect(scores).toHaveProperty("totalControls");
    expect(scores).toHaveProperty("totalCompliant");
    expect(scores).toHaveProperty("totalGaps");
    expect(Array.isArray(scores.frameworks)).toBe(true);
    expect(typeof scores.overallScore).toBe("number");
    expect(scores.overallScore).toBeGreaterThanOrEqual(0);
    expect(scores.overallScore).toBeLessThanOrEqual(100);
  });

  it("getAggregateScores framework entries have correct shape", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const scores = await caller.complianceOnboard.dashboard.getAggregateScores();

    for (const fw of scores.frameworks) {
      expect(fw).toHaveProperty("key");
      expect(fw).toHaveProperty("label");
      expect(fw).toHaveProperty("total");
      expect(fw).toHaveProperty("compliant");
      expect(fw).toHaveProperty("partial");
      expect(fw).toHaveProperty("nonCompliant");
      expect(fw).toHaveProperty("score");
      expect(typeof fw.score).toBe("number");
      expect(fw.score).toBeGreaterThanOrEqual(0);
      expect(fw.score).toBeLessThanOrEqual(100);
    }
  });

  it("getRecentActivity returns an array", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const activity = await caller.complianceOnboard.dashboard.getRecentActivity();

    expect(Array.isArray(activity)).toBe(true);
    // Each activity item should have the right shape
    for (const item of activity) {
      expect(item).toHaveProperty("type");
      expect(item).toHaveProperty("title");
      expect(item).toHaveProperty("detail");
      expect(item).toHaveProperty("color");
    }
  });
});
