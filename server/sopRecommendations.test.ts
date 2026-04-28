import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing the router
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

import { rawQuery } from "./rawDb";
const mockRawQuery = rawQuery as ReturnType<typeof vi.fn>;

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function makeCaller(user?: Partial<NonNullable<TrpcContext["user"]>>) {
  const defaultUser = {
    id: 1,
    openId: "test-user",
    name: "Test Analyst",
    email: "analyst@example.com",
    loginMethod: "manus" as const,
    role: "admin" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...user,
  };
  return appRouter.createCaller({
    user: defaultUser as TrpcContext["user"],
    setCookie: vi.fn(),
    getCookie: vi.fn(),
    res: {} as any,
  });
}

const MOCK_SOPS = [
  { id: 1, title: "OSINT Social Media Investigation", category: "Investigations", tags: "OSINT,social media,investigation,digital footprint", sopType: "SOP", owner: "Alice", updatedAt: new Date() },
  { id: 2, title: "AML Transaction Monitoring", category: "Financial Crime", tags: "AML,transaction monitoring,suspicious activity,SAR", sopType: "SOP", owner: "Bob", updatedAt: new Date() },
  { id: 3, title: "GDPR Data Subject Access Request", category: "Compliance", tags: "GDPR,data protection,DSAR,privacy", sopType: "WI", owner: "Carol", updatedAt: new Date() },
  { id: 4, title: "Cryptocurrency Wallet Tracing", category: "Crypto", tags: "cryptocurrency,blockchain,wallet,tracing", sopType: "SOP", owner: "Dave", updatedAt: new Date() },
  { id: 5, title: "Due Diligence Corporate Registry Check", category: "Due Diligence", tags: "due diligence,corporate registry,KYC,sanctions", sopType: "SOP", owner: "Eve", updatedAt: new Date() },
  { id: 6, title: "Travel Risk Assessment Procedure", category: "Risk Assessment", tags: "travel,risk assessment,geopolitical,threat", sopType: "SOP", owner: "Frank", updatedAt: new Date() },
  { id: 7, title: "Untagged SOP", category: "General", tags: null, sopType: "SOP", owner: "Grace", updatedAt: new Date() },
  { id: 8, title: "Empty Tags SOP", category: "General", tags: "", sopType: "WI", owner: "Hank", updatedAt: new Date() },
];

describe("sopRecommendations router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── getRecommendations ──────────────────────────────────────────────────

  describe("getRecommendations", () => {
    it("returns matching SOPs ranked by tag overlap", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const results = await caller.sopRecommendations.getRecommendations({
        context: "social media investigation",
        limit: 5,
      });

      expect(results.length).toBeGreaterThan(0);
      // The OSINT SOP should rank highest — it has "social media" and "investigation" tags
      expect(results[0].id).toBe(1);
      expect(results[0].matchedTags.length).toBeGreaterThan(0);
      expect(results[0].score).toBeGreaterThan(0);
    });

    it("boosts results using serviceType keywords", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const results = await caller.sopRecommendations.getRecommendations({
        context: "",
        serviceType: "FinCrime",
        limit: 5,
      });

      expect(results.length).toBeGreaterThan(0);
      // AML SOP should rank high when serviceType is FinCrime
      const amlResult = results.find(r => r.id === 2);
      expect(amlResult).toBeDefined();
      expect(amlResult!.score).toBeGreaterThan(0);
    });

    it("returns empty array when no context provided", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const results = await caller.sopRecommendations.getRecommendations({
        context: "",
        limit: 5,
      });

      expect(results).toEqual([]);
    });

    it("returns empty array when no SOPs exist", async () => {
      mockRawQuery.mockResolvedValueOnce([]);
      const caller = makeCaller();

      const results = await caller.sopRecommendations.getRecommendations({
        context: "investigation",
        limit: 5,
      });

      expect(results).toEqual([]);
    });

    it("respects the limit parameter", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const results = await caller.sopRecommendations.getRecommendations({
        context: "risk assessment investigation due diligence AML GDPR crypto",
        limit: 3,
      });

      expect(results.length).toBeLessThanOrEqual(3);
    });

    it("filters by category when provided", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const results = await caller.sopRecommendations.getRecommendations({
        context: "investigation social media OSINT",
        category: "Compliance",
        limit: 5,
      });

      // Should only return SOPs from the Compliance category
      for (const r of results) {
        expect(r.category).toBe("Compliance");
      }
    });

    it("includes template keywords in matching", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const results = await caller.sopRecommendations.getRecommendations({
        context: "",
        template: "cryptocurrency blockchain wallet",
        limit: 5,
      });

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].id).toBe(4); // Crypto SOP
    });

    it("requires authentication", async () => {
      const caller = appRouter.createCaller({
        user: null,
        setCookie: vi.fn(),
        getCookie: vi.fn(),
        res: {} as any,
      });

      await expect(
        caller.sopRecommendations.getRecommendations({ context: "test" })
      ).rejects.toThrow();
    });
  });

  // ── getTagAnalytics ─────────────────────────────────────────────────────

  describe("getTagAnalytics", () => {
    it("returns correct KPI summary", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      expect(result.kpis.totalSops).toBe(8);
      expect(result.kpis.sopsWithTags).toBe(6); // 6 SOPs have tags
      expect(result.kpis.sopsWithoutTags).toBe(2); // id 7 (null) and id 8 (empty)
      expect(result.kpis.uniqueTagCount).toBeGreaterThan(0);
      expect(result.kpis.avgTagsPerSop).toBeGreaterThan(0);
    });

    it("returns top tags sorted by frequency", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      expect(result.topTags.length).toBeGreaterThan(0);
      // Verify descending order
      for (let i = 1; i < result.topTags.length; i++) {
        expect(result.topTags[i - 1].count).toBeGreaterThanOrEqual(result.topTags[i].count);
      }
    });

    it("identifies SOPs without tags", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      expect(result.sopsNoTags.length).toBe(2);
      const noTagIds = result.sopsNoTags.map(s => s.id);
      expect(noTagIds).toContain(7);
      expect(noTagIds).toContain(8);
    });

    it("returns category breakdown", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      expect(result.categoryBreakdown.length).toBeGreaterThan(0);
      // Each category should have sopCount, uniqueTags, avgTagsPerSop
      for (const cat of result.categoryBreakdown) {
        expect(cat.sopCount).toBeGreaterThan(0);
        expect(typeof cat.uniqueTags).toBe("number");
        expect(typeof cat.avgTagsPerSop).toBe("number");
      }
    });

    it("identifies documentation gaps", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      // All categories in our mock have only 1-2 SOPs, so they should all be flagged
      expect(result.gaps.length).toBeGreaterThan(0);
      for (const gap of result.gaps) {
        expect(["Low SOP count", "Low tag density", "Low tag diversity"]).toContain(gap.reason);
      }
    });

    it("returns tag distribution capped at 100", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      expect(result.tagDistribution.length).toBeLessThanOrEqual(100);
      // Verify descending order
      for (let i = 1; i < result.tagDistribution.length; i++) {
        expect(result.tagDistribution[i - 1].count).toBeGreaterThanOrEqual(result.tagDistribution[i].count);
      }
    });

    it("returns low-frequency tags (used once)", async () => {
      mockRawQuery.mockResolvedValueOnce(MOCK_SOPS);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      // With our mock data, most tags appear only once
      expect(result.lowFreqTags.length).toBeGreaterThan(0);
      for (const lf of result.lowFreqTags) {
        expect(lf.sopIds.length).toBe(1);
      }
    });

    it("handles empty SOP list gracefully", async () => {
      mockRawQuery.mockResolvedValueOnce([]);
      const caller = makeCaller();

      const result = await caller.sopRecommendations.getTagAnalytics();

      expect(result.kpis.totalSops).toBe(0);
      expect(result.kpis.uniqueTagCount).toBe(0);
      expect(result.kpis.avgTagsPerSop).toBe(0);
      expect(result.topTags).toEqual([]);
      expect(result.sopsNoTags).toEqual([]);
    });

    it("requires authentication", async () => {
      const caller = appRouter.createCaller({
        user: null,
        setCookie: vi.fn(),
        getCookie: vi.fn(),
        res: {} as any,
      });

      await expect(
        caller.sopRecommendations.getTagAnalytics()
      ).rejects.toThrow();
    });
  });
});
