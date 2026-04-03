import { describe, expect, it, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";

// Mock mysql2/promise to prevent real DB connections
vi.mock("mysql2/promise", () => ({
  default: {
    createPool: vi.fn().mockReturnValue({
      query: vi.fn().mockResolvedValue([[], []]),
      execute: vi.fn().mockResolvedValue([{ affectedRows: 1 }, []]),
      getConnection: vi.fn().mockResolvedValue({
        query: vi.fn().mockResolvedValue([[], []]),
        release: vi.fn(),
      }),
      end: vi.fn().mockResolvedValue(undefined),
    }),
  },
  createPool: vi.fn().mockReturnValue({
    query: vi.fn().mockResolvedValue([[], []]),
    execute: vi.fn().mockResolvedValue([{ affectedRows: 1 }, []]),
    getConnection: vi.fn().mockResolvedValue({
      query: vi.fn().mockResolvedValue([[], []]),
      release: vi.fn(),
    }),
    end: vi.fn().mockResolvedValue(undefined),
  }),
}));

// Mock getDb (used by routers) — must export getDb
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue({
    insert: vi.fn().mockReturnValue({
      values: vi.fn().mockResolvedValue([{ insertId: 1 }]),
    }),
    select: vi.fn().mockReturnValue({
      from: vi.fn().mockReturnValue({
        orderBy: vi.fn().mockResolvedValue([]),
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockResolvedValue([]),
        }),
      }),
    }),
    update: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue([{ affectedRows: 1 }]),
      }),
    }),
  }),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

// Mock notifyOwner to avoid real HTTP calls
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// Mock siemLogger to avoid real DB writes
vi.mock("./siemLogger", () => ({
  logLogout: vi.fn(),
  logSoftDelete: vi.fn(),
  logRestore: vi.fn(),
  logDataExport: vi.fn(),
  logLogin: vi.fn(),
  logFailedLogin: vi.fn(),
  logRegistration: vi.fn(),
  logPasswordChange: vi.fn(),
  logAdminAction: vi.fn(),
}));

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("demo.submitLead", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts a valid lead submission and returns success", async () => {
    const { appRouter } = await import("./routers");
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.demo.submitLead({
      name: "Jane Smith",
      email: "jane@example.com",
      company: "Acme Corp",
      message: "I would like a demo",
    });

    expect(result).toMatchObject({ success: true });
  });

  it("accepts a submission without optional message field", async () => {
    const { appRouter } = await import("./routers");
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.demo.submitLead({
      name: "Bob Jones",
      email: "bob@example.com",
      company: "Beta Ltd",
    });

    expect(result).toMatchObject({ success: true });
  });

  it("rejects a submission with an invalid email", async () => {
    const { appRouter } = await import("./routers");
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.demo.submitLead({
        name: "Bad Email",
        email: "not-an-email",
        company: "Test Co",
      })
    ).rejects.toThrow();
  });

  it("rejects a submission with an empty name", async () => {
    const { appRouter } = await import("./routers");
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.demo.submitLead({
        name: "",
        email: "valid@example.com",
        company: "Test Co",
      })
    ).rejects.toThrow();
  });
});
