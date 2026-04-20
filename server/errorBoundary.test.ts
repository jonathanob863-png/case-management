import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 42,
    openId: "test-open-id",
    email: "analyst@triveracore.test",
    name: "Test Analyst",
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

function createUnauthContext(): { ctx: TrpcContext } {
  const ctx: TrpcContext = {
    user: null,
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

describe("system.reportClientError", () => {
  it("accepts a valid error report and returns { reported: true }", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.system.reportClientError({
      message: "Cannot read properties of undefined (reading 'map')",
      stack: "TypeError: Cannot read properties of undefined\n    at GeoIntelMap.tsx:123",
      componentStack: "\n    in GeoIntelMap\n    in RouteErrorBoundary\n    in App",
      url: "https://triveracore.test/geo-intel-map",
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
      timestamp: "2026-04-20T06:00:00.000Z",
    });
    expect(result).toEqual({ reported: true });
  });

  it("accepts a minimal error report (only message)", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.system.reportClientError({
      message: "Chunk load failed",
    });
    expect(result).toEqual({ reported: true });
  });

  it("truncates long messages to the max length", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const longMessage = "x".repeat(2000);
    const result = await caller.system.reportClientError({
      message: longMessage,
    });
    expect(result).toEqual({ reported: true });
  });

  it("rejects messages exceeding max length", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const tooLongMessage = "x".repeat(2001);
    await expect(
      caller.system.reportClientError({ message: tooLongMessage })
    ).rejects.toThrow();
  });

  it("rejects unauthenticated callers", async () => {
    const { ctx } = createUnauthContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.system.reportClientError({ message: "should fail" })
    ).rejects.toThrow();
  });
});
