import { describe, it, expect, vi } from "vitest";

// Mock DB helpers
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn().mockResolvedValue([]),
  rawExecute: vi.fn().mockResolvedValue({}),
}));

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: '{"result": "test"}' } }],
  }),
}));

// Mock DB
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
}));

describe("Feed Quality Scoring", () => {
  it("should export rssFeedsRouter with qualityScores procedure", async () => {
    const mod = await import("./routers/rssFeeds");
    expect(mod.rssFeedsRouter).toBeDefined();
    const procedures = Object.keys(mod.rssFeedsRouter._def.procedures);
    expect(procedures).toContain("qualityScores");
  });

  it("qualityScores procedure should be a query", async () => {
    const mod = await import("./routers/rssFeeds");
    const proc = (mod.rssFeedsRouter._def.procedures as any).qualityScores;
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });
});

describe("Feed Coverage Heatmap", () => {
  it("should export rssFeedsRouter with coverageHeatmap procedure", async () => {
    const mod = await import("./routers/rssFeeds");
    const procedures = Object.keys(mod.rssFeedsRouter._def.procedures);
    expect(procedures).toContain("coverageHeatmap");
  });

  it("coverageHeatmap procedure should be a query", async () => {
    const mod = await import("./routers/rssFeeds");
    const proc = (mod.rssFeedsRouter._def.procedures as any).coverageHeatmap;
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });
});

describe("OPML Export", () => {
  it("should export rssFeedsRouter with exportOpml procedure", async () => {
    const mod = await import("./routers/rssFeeds");
    const procedures = Object.keys(mod.rssFeedsRouter._def.procedures);
    expect(procedures).toContain("exportOpml");
  });

  it("exportOpml procedure should be a query", async () => {
    const mod = await import("./routers/rssFeeds");
    const proc = (mod.rssFeedsRouter._def.procedures as any).exportOpml;
    expect(proc).toBeDefined();
    expect(proc._def.type).toBe("query");
  });

  it("should also have existing procedures intact", async () => {
    const mod = await import("./routers/rssFeeds");
    const procedures = Object.keys(mod.rssFeedsRouter._def.procedures);
    // Verify existing procedures still exist
    expect(procedures).toContain("list");
    expect(procedures).toContain("create");
    expect(procedures).toContain("detectDuplicates");
    expect(procedures).toContain("removeDuplicate");
  });
});
