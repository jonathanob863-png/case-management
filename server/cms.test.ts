import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-cms",
    email: "analyst@triveracore.test",
    name: "Test Analyst",
    loginMethod: "manus",
    role: "admin",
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

// ─── CMS Cases Tests ────────────────────────────────────────────────────────

describe("cms.cases", () => {
  it("list returns paginated cases", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.cases.list({});
    expect(result).toHaveProperty("items");
    expect(result).toHaveProperty("total");
    expect(Array.isArray(result.items)).toBe(true);
    expect(typeof result.total).toBe("number");
  });

  it("list supports status filtering with valid enum", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.cases.list({ status: "new" });
    expect(result).toHaveProperty("items");
    expect(Array.isArray(result.items)).toBe(true);
  });

  it("list supports pagination with limit and offset", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.cases.list({ limit: 5, offset: 0 });
    expect(result.items.length).toBeLessThanOrEqual(5);
  });

  it("stats returns case statistics", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.cases.stats({});
    expect(result).toHaveProperty("total");
    expect(typeof result.total).toBe("number");
  });

  it("listDeleted returns soft-deleted cases", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.cases.listDeleted();
    expect(Array.isArray(result)).toBe(true);
  });

  it("getWorkflowConfig returns workflow config object", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.cases.getWorkflowConfig({});
    expect(result).toBeDefined();
    // Returns array of stage configs or a config object
    expect(typeof result).not.toBe("undefined");
  });

  it("get returns a single case when valid ID provided", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const list = await caller.cms.cases.list({ limit: 1 });
    if (list.items.length > 0) {
      const caseItem = list.items[0];
      const result = await caller.cms.cases.get({ id: caseItem.id });
      expect(result).toHaveProperty("id");
      expect(result.id).toBe(caseItem.id);
    }
  });

  it("get returns null or throws for non-existent case", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    try {
      const result = await caller.cms.cases.get({ id: 999999 });
      // If it doesn't throw, it should return null/undefined
      expect(result == null || (result as any).error).toBeTruthy();
    } catch {
      // Expected — procedure throws NOT_FOUND
      expect(true).toBe(true);
    }
  });
});

// ─── CMS Notes Tests ────────────────────────────────────────────────────────

describe("cms.notes", () => {
  it("list returns notes for a case", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const cases = await caller.cms.cases.list({ limit: 1 });
    if (cases.items.length > 0) {
      const result = await caller.cms.notes.list({ caseId: cases.items[0].id });
      expect(Array.isArray(result)).toBe(true);
    }
  });
});

// ─── CMS Team Tests ─────────────────────────────────────────────────────────

describe("cms.team", () => {
  it("list returns team members", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.team.list({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("workload returns analyst workload data", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.team.workload({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("myPortal returns data or error for current user", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.team.myPortal({});
    // myPortal returns null, an error object, or portal data depending on user state
    expect(result).toBeDefined();
  });
});

// ─── CMS Templates Tests ────────────────────────────────────────────────────

describe("cms.templates", () => {
  it("list returns templates", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.templates.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("listByCategory returns templates grouped by category", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.templates.listByCategory({});
    expect(result).toBeDefined();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── CMS Archive Tests ──────────────────────────────────────────────────────

describe("cms.archive", () => {
  it("list returns archived items", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.archive.list({});
    // archive.list may return array or {items, total}
    expect(result).toBeDefined();
    if (Array.isArray(result)) {
      expect(result.length).toBeGreaterThanOrEqual(0);
    } else {
      expect(result).toHaveProperty("items");
    }
  });

  it("analytics returns archive analytics data", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.archive.analytics({});
    expect(result).toBeDefined();
    expect(typeof result).toBe("object");
  });

  it("filterOptions returns available filter options", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.archive.filterOptions();
    expect(result).toBeDefined();
    expect(typeof result).toBe("object");
  });
});

// ─── CMS PTO Tests ──────────────────────────────────────────────────────────

describe("cms.pto", () => {
  it("list returns PTO entries", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.pto.list({});
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── CMS Schedules Tests ────────────────────────────────────────────────────

describe("cms.schedules", () => {
  it("list returns schedule entries", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.schedules.list();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── CMS Admin Tests ────────────────────────────────────────────────────────

describe("cms.admin", () => {
  it("auditLog returns audit entries", async () => {
    const ctx = createAuthContext({ role: "admin" });
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.admin.auditLog({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("getOnShiftAnalysts returns shift data", async () => {
    const ctx = createAuthContext({ role: "admin" });
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.admin.getOnShiftAnalysts({});
    expect(result).toBeDefined();
  });

  it("getStageTransitions returns transition data for a case", async () => {
    const ctx = createAuthContext({ role: "admin" });
    const caller = appRouter.createCaller(ctx);
    // Need a valid caseId
    const cases = await caller.cms.cases.list({ limit: 1 });
    if (cases.items.length > 0) {
      const result = await caller.cms.admin.getStageTransitions({ caseId: cases.items[0].id });
      expect(Array.isArray(result)).toBe(true);
    }
  });
});

// ─── CMS Bulk Actions Tests ─────────────────────────────────────────────────

describe("cms bulk actions", () => {
  it("bulkUpdateStatus updates case statuses", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    // Get a real case ID to test with
    const list = await caller.cms.cases.list({ limit: 1 });
    if (list.items.length > 0) {
      const result = await caller.cms.bulkUpdateStatus({
        caseIds: [list.items[0].id],
        status: "in_progress",
      });
      expect(result).toHaveProperty("success");
      expect(result.success).toBe(true);
    }
  });

  it("bulkExport returns data in CSV format", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const list = await caller.cms.cases.list({ limit: 2 });
    if (list.items.length > 0) {
      const ids = list.items.map((c: any) => c.id);
      const result = await caller.cms.bulkExport({
        caseIds: ids,
        format: "csv",
      });
      expect(result).toHaveProperty("data");
      expect(result).toHaveProperty("filename");
      expect(result).toHaveProperty("mimeType");
      expect(result.mimeType).toBe("text/csv");
    }
  });

  it("bulkExport returns data in JSON format", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const list = await caller.cms.cases.list({ limit: 2 });
    if (list.items.length > 0) {
      const ids = list.items.map((c: any) => c.id);
      const result = await caller.cms.bulkExport({
        caseIds: ids,
        format: "json",
      });
      expect(result).toHaveProperty("data");
      expect(result.mimeType).toBe("application/json");
    }
  });
});

// ─── CMS SOM Passdowns Tests ────────────────────────────────────────────────

describe("cms.som.passdowns", () => {
  it("list returns passdown entries", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.cms.som.passdowns.list({});
    expect(Array.isArray(result)).toBe(true);
  });
});
