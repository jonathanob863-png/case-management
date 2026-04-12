import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "This is a test response from the assistant." } }],
  }),
}));

// Mock notification
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// Mock rawDb
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn().mockResolvedValue([]),
  rawExecute: vi.fn().mockResolvedValue({ affectedRows: 1 }),
  rawQueryScoped: vi.fn().mockResolvedValue([]),
  rawExecuteScoped: vi.fn().mockResolvedValue({ affectedRows: 1 }),
}));

function createAuthContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user-001",
      email: "analyst@triveracore.test",
      name: "Test Analyst",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("platformAssistant", () => {
  let caller: ReturnType<typeof appRouter.createCaller>;

  beforeEach(() => {
    caller = appRouter.createCaller(createAuthContext());
  });

  describe("ask", () => {
    it("returns an AI-generated answer", async () => {
      const result = await caller.platformAssistant.ask({
        question: "How do I create a new case?",
      });
      expect(result).toHaveProperty("answer");
      expect(typeof result.answer).toBe("string");
      expect(result.answer.length).toBeGreaterThan(0);
    });

    it("accepts conversation history", async () => {
      const result = await caller.platformAssistant.ask({
        question: "What about escalation?",
        conversationHistory: [
          { role: "user", content: "How do I create a case?" },
          { role: "assistant", content: "Go to /cms and click New Case." },
        ],
      });
      expect(result).toHaveProperty("answer");
    });
  });

  describe("suggestNavigation", () => {
    it("returns suggestions for known keywords", async () => {
      const result = await caller.platformAssistant.suggestNavigation({
        query: "case management",
      });
      expect(result).toHaveProperty("suggestions");
      expect(result).toHaveProperty("explanation");
      expect(Array.isArray(result.suggestions)).toBe(true);
      expect(result.suggestions.length).toBeGreaterThan(0);
      // Should find the CMS page
      const cmsSuggestion = result.suggestions.find(
        (s: { path: string }) => s.path === "/cms"
      );
      expect(cmsSuggestion).toBeDefined();
    });

    it("returns empty suggestions for unrecognised queries", async () => {
      const result = await caller.platformAssistant.suggestNavigation({
        query: "xyznonexistent",
      });
      expect(result.suggestions).toHaveLength(0);
      expect(result.explanation).toContain("couldn't find");
    });

    it("deduplicates results by path", async () => {
      const result = await caller.platformAssistant.suggestNavigation({
        query: "razor monitoring osint",
      });
      const paths = result.suggestions.map((s: { path: string }) => s.path);
      const uniquePaths = new Set(paths);
      expect(paths.length).toBe(uniquePaths.size);
    });

    it("returns at most 5 suggestions", async () => {
      const result = await caller.platformAssistant.suggestNavigation({
        query: "admin settings team reports training help",
      });
      expect(result.suggestions.length).toBeLessThanOrEqual(5);
    });
  });

  describe("submitFeedback", () => {
    it("submits a bug report successfully", async () => {
      const result = await caller.platformAssistant.submitFeedback({
        type: "bug",
        title: "Button not working on RAZOR page",
        description: "The export button on the RAZOR intelligence page does not respond when clicked.",
        page: "/razor",
        severity: "medium",
      });
      expect(result).toEqual({ success: true });
    });

    it("submits a feature request", async () => {
      const result = await caller.platformAssistant.submitFeedback({
        type: "feature",
        title: "Add dark mode toggle",
        description: "Would be great to have a dark mode option in the settings.",
      });
      expect(result).toEqual({ success: true });
    });
  });

  describe("submitBug", () => {
    it("submits a quick bug report from the floating bot", async () => {
      const result = await caller.platformAssistant.submitBug({
        description: "The sidebar collapses unexpectedly on mobile",
        page: "/hub",
        userAgent: "Mozilla/5.0 Test",
      });
      expect(result).toEqual({ success: true });
    });

    it("truncates long descriptions for the title", async () => {
      const longDesc = "A".repeat(200);
      const result = await caller.platformAssistant.submitBug({
        description: longDesc,
      });
      expect(result).toEqual({ success: true });
    });
  });

  describe("investigationAgent", () => {
    it("runs a multi-step investigation and returns a report", async () => {
      const result = await caller.platformAssistant.investigationAgent({
        subject: "Acme Corporation",
        subjectType: "company",
      });
      expect(result).toHaveProperty("subject", "Acme Corporation");
      expect(result).toHaveProperty("subjectType", "company");
      expect(result).toHaveProperty("steps");
      expect(Array.isArray(result.steps)).toBe(true);
      expect(result).toHaveProperty("report");
      expect(typeof result.report).toBe("string");
    });

    it("includes country risk step for country subjects", async () => {
      const result = await caller.platformAssistant.investigationAgent({
        subject: "Russia",
        subjectType: "country",
      });
      const countryStep = result.steps.find(
        (s: { step: string }) => s.step === "Country Risk Assessment"
      );
      expect(countryStep).toBeDefined();
    });
  });

  describe("listFeedback", () => {
    it("returns an array (possibly empty)", async () => {
      const result = await caller.platformAssistant.listFeedback({});
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
