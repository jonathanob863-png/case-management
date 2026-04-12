import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks ────────────────────────────────────────────────────────────────────
const mockRows: any[] = [];
const fromResult = {
  orderBy: vi.fn().mockReturnValue(mockRows),
};
const mockDb = {
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnValue(fromResult),
  insert: vi.fn().mockReturnThis(),
  values: vi.fn().mockResolvedValue(undefined),
  update: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  where: vi.fn().mockResolvedValue(undefined),
};
vi.mock("./db", () => ({ getDb: vi.fn(async () => mockDb) }));
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(async () => ({ choices: [{ message: { content: "AI assessment result" } }] })),
}));

import { auditFrameworksRouter } from "./routers/auditFrameworks";
import { getDb } from "./db";

// Minimal tRPC caller
function createCaller() {
  const ctx = { user: { id: 1, name: "Test", email: "t@t.com", role: "admin", openId: "x" } } as any;
  return (auditFrameworksRouter as any).createCaller(ctx);
}

describe("auditFrameworks SOC 2 procedures", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRows.length = 0;
  });

  it("soc2List returns ordered controls", async () => {
    const caller = createCaller();
    const result = await caller.soc2List();
    expect(mockDb.select).toHaveBeenCalled();
    expect(fromResult.orderBy).toHaveBeenCalled();
    expect(Array.isArray(result)).toBe(true);
  });

  it("soc2Seed skips when controls already exist", async () => {
    // Override from() to return array with existing row (seed checks select().from())
    mockDb.from.mockReturnValueOnce([{ id: 1 }]);
    const caller = createCaller();
    const result = await caller.soc2Seed();
    expect(result.message).toBe("Already seeded");
    expect(mockDb.insert).not.toHaveBeenCalled();
  });

  it("soc2Seed inserts when empty", async () => {
    mockDb.from.mockReturnValueOnce([]);
    const caller = createCaller();
    const result = await caller.soc2Seed();
    expect(result.seeded).toBeGreaterThan(0);
    expect(mockDb.insert).toHaveBeenCalled();
  });

  it("soc2Update calls update with correct id", async () => {
    const caller = createCaller();
    const result = await caller.soc2Update({ id: 5, status: "Effective" });
    expect(result.ok).toBe(true);
    expect(mockDb.update).toHaveBeenCalled();
  });

  it("soc2Stats computes score correctly", async () => {
    // Populate mockRows for stats
    const rows = [
      { id: 1, status: "Effective", trustServiceCategory: "Security" },
      { id: 2, status: "Effective", trustServiceCategory: "Security" },
      { id: 3, status: "Needs Improvement", trustServiceCategory: "Availability" },
      { id: 4, status: "Deficient", trustServiceCategory: "Availability" },
    ];
    // stats calls select().from() which returns the rows directly (no orderBy)
    mockDb.from.mockReturnValueOnce(rows);
    const caller = createCaller();
    const result = await caller.soc2Stats();
    expect(result.total).toBe(4);
    expect(result.effective).toBe(2);
    expect(result.deficient).toBe(1);
    expect(result.needsImprovement).toBe(1);
    // Score: (2 effective + 1 * 0.5 needsImprovement) / 4 = 2.5/4 = 62.5 → 63
    expect(result.score).toBe(63);
    expect(result.byCategory).toHaveProperty("Security");
    expect(result.byCategory).toHaveProperty("Availability");
  });

  it("soc2AiGapAssessment returns AI assessment", async () => {
    const rows = [
      { id: 1, status: "Deficient", trustServiceCategory: "Security", controlRef: "CC1.1", controlTitle: "Test", criteria: "Criteria", notes: null, maturityLevel: null },
    ];
    mockDb.from.mockReturnValueOnce(rows);
    const caller = createCaller();
    const result = await caller.soc2AiGapAssessment({});
    expect(result.assessment).toBe("AI assessment result");
  });
});
