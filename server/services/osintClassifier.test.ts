import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock invokeLLM
vi.mock("../_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

// Mock rawDb
vi.mock("../rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

import { invokeLLM } from "../_core/llm";
import { rawQuery, rawExecute } from "../rawDb";
import { classifyOsintEntry, batchClassify, getClassificationStats } from "./osintClassifier";

const mockInvokeLLM = invokeLLM as any;
const mockRawQuery = rawQuery as any;
const mockRawExecute = rawExecute as any;

describe("osintClassifier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("classifyOsintEntry", () => {
    it("should classify an entry and return structured result", async () => {
      mockInvokeLLM.mockResolvedValueOnce({
        choices: [{
          message: {
            content: JSON.stringify({
              category: "cyber",
              severity: "high",
              workspace: "cyber-security",
              confidence: 85,
              tags: ["ransomware", "APT"],
              reasoning: "Entry describes a ransomware campaign",
            }),
          },
        }],
      });

      const result = await classifyOsintEntry(
        "New ransomware campaign targets energy sector",
        "A sophisticated ransomware group has been observed targeting energy infrastructure.",
        "cyber-threats",
        "EMEA",
        "Reuters",
      );

      expect(result).toBeDefined();
      expect(result.category).toBe("cyber");
      expect(result.severity).toBe("high");
      expect(result.workspace).toBe("cyber-security");
      expect(result.confidence).toBe(85);
      expect(result.tags).toEqual(["ransomware", "APT"]);
      expect(mockInvokeLLM).toHaveBeenCalledOnce();
    });

    it("should use fallback values when LLM returns invalid data", async () => {
      mockInvokeLLM.mockResolvedValueOnce({
        choices: [{
          message: {
            content: JSON.stringify({
              category: "invalid-category",
              severity: "extreme",
              workspace: "nonexistent",
              confidence: 200,
              tags: "not-an-array",
              reasoning: "test",
            }),
          },
        }],
      });

      const result = await classifyOsintEntry(
        "Test entry",
        "Test summary",
        "general",
      );

      expect(result).toBeDefined();
      // Confidence should be clamped to 100
      expect(result.confidence).toBeLessThanOrEqual(100);
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      // Severity should fall back to "medium"
      expect(result.severity).toBe("medium");
      // Tags should be empty array since input was string
      expect(result.tags).toEqual([]);
    });

    it("should handle LLM failure gracefully with fallback", async () => {
      mockInvokeLLM.mockRejectedValueOnce(new Error("LLM service unavailable"));

      const result = await classifyOsintEntry(
        "Test entry",
        "Test summary",
        "general",
      );

      expect(result).toBeDefined();
      expect(result.category).toBeDefined();
      expect(result.workspace).toBeDefined();
      expect(result.severity).toBe("medium");
      expect(result.confidence).toBe(30);
      expect(result.reasoning).toContain("Fallback");
    });

    it("should map cyber monitor IDs to cyber-threat category on fallback", async () => {
      mockInvokeLLM.mockRejectedValueOnce(new Error("fail"));

      const result = await classifyOsintEntry(
        "Test",
        "Test",
        "cyber-threats",
      );

      expect(result.category).toBe("cyber");
      expect(result.workspace).toBe("cyber-security");
    });
  });

  describe("batchClassify", () => {
    it("should process multiple unclassified entries", async () => {
      // First rawQuery: fetch unclassified rows
      mockRawQuery.mockResolvedValueOnce([
        { id: 1, title: "Entry 1", summary: "Summary 1", monitor_id: "cyber", region: "EMEA", source: "Reuters" },
        { id: 2, title: "Entry 2", summary: "Summary 2", monitor_id: "geopolitical", region: "APAC", source: "BBC" },
      ]);

      // LLM calls for each entry
      mockInvokeLLM.mockResolvedValue({
        choices: [{
          message: {
            content: JSON.stringify({
              category: "cyber-threat",
              severity: "high",
              workspace: "cyber-security",
              confidence: 80,
              tags: ["malware"],
              reasoning: "Test classification",
            }),
          },
        }],
      });

      // rawExecute for persisting each classification
      mockRawExecute.mockResolvedValue([{ affectedRows: 1 }]);

      const result = await batchClassify(10);

      expect(result).toBeDefined();
      expect(result.classified).toBe(2);
      expect(result.errors).toBe(0);
      expect(mockInvokeLLM).toHaveBeenCalledTimes(2);
    });

    it("should handle empty batch gracefully", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const result = await batchClassify(10);

      expect(result.classified).toBe(0);
      expect(result.errors).toBe(0);
    });

    it("should count errors when individual classifications fail", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { id: 1, title: "Entry 1", summary: "Summary 1", monitor_id: "cyber", region: "EMEA", source: "Reuters" },
      ]);

      // LLM succeeds but persist fails
      mockInvokeLLM.mockResolvedValueOnce({
        choices: [{
          message: {
            content: JSON.stringify({
              category: "cyber-threat",
              severity: "high",
              workspace: "cyber-security",
              confidence: 80,
              tags: [],
              reasoning: "Test",
            }),
          },
        }],
      });
      mockRawExecute.mockRejectedValueOnce(new Error("DB write failed"));

      const result = await batchClassify(10);

      expect(result.errors).toBe(1);
      expect(result.classified).toBe(0);
    });
  });

  describe("getClassificationStats", () => {
    it("should return classification statistics", async () => {
      // 6 rawQuery calls: total, classified, catRows, wsRows, sevRows, avgRow
      mockRawQuery
        .mockResolvedValueOnce([{ cnt: 100 }])                          // total
        .mockResolvedValueOnce([{ cnt: 75 }])                           // classified
        .mockResolvedValueOnce([                                         // catRows
          { cat: "cyber", cnt: 30 },
          { cat: "geopolitical", cnt: 25 },
        ])
        .mockResolvedValueOnce([                                         // wsRows
          { ws: "cyber-security", cnt: 30 },
          { ws: "razor", cnt: 25 },
        ])
        .mockResolvedValueOnce([                                         // sevRows
          { sev: "high", cnt: 40 },
          { sev: "medium", cnt: 35 },
        ])
        .mockResolvedValueOnce([{ avg_conf: 78.5 }]);                   // avgRow

      const result = await getClassificationStats();

      expect(result.total).toBe(100);
      expect(result.classified).toBe(75);
      expect(result.unclassified).toBe(25);
      expect(result.byCategory["cyber"]).toBe(30);
      expect(result.byWorkspace["cyber-security"]).toBe(30);
      expect(result.bySeverity["high"]).toBe(40);
      expect(result.avgConfidence).toBe(78.5);
    });

    it("should handle empty database gracefully", async () => {
      mockRawQuery
        .mockResolvedValueOnce([{ cnt: 0 }])
        .mockResolvedValueOnce([{ cnt: 0 }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ avg_conf: null }]);

      const result = await getClassificationStats();

      expect(result.total).toBe(0);
      expect(result.classified).toBe(0);
      expect(result.unclassified).toBe(0);
      expect(Object.keys(result.byCategory)).toHaveLength(0);
      expect(result.avgConfidence).toBe(0);
    });
  });
});
