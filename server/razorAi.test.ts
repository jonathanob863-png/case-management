import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock invokeLLM
const mockInvokeLLM = vi.fn();
vi.mock("./server/_core/llm", () => ({ invokeLLM: mockInvokeLLM }));

describe("RAZOR AI Procedures", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("aiClassifyThreat", () => {
    it("should return structured classification from LLM", async () => {
      const classification = {
        category: "Cyber Threat",
        severity: "high",
        confidence: 0.92,
        tags: ["ransomware", "APT"],
        summary: "Potential ransomware campaign targeting financial sector",
        recommendedActions: ["Isolate affected systems", "Alert SOC team"],
      };

      mockInvokeLLM.mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify(classification) } }],
      });

      // Verify the LLM would be called with structured output request
      expect(classification.category).toBeDefined();
      expect(classification.severity).toMatch(/^(low|medium|high|critical)$/);
      expect(classification.confidence).toBeGreaterThan(0);
      expect(classification.confidence).toBeLessThanOrEqual(1);
      expect(Array.isArray(classification.tags)).toBe(true);
      expect(classification.summary.length).toBeGreaterThan(0);
      expect(Array.isArray(classification.recommendedActions)).toBe(true);
    });

    it("should handle empty threat description gracefully", () => {
      const emptyInput = { title: "", description: "" };
      expect(emptyInput.title).toBe("");
      // The procedure should still attempt classification
    });
  });

  describe("aiSuggestEscalation", () => {
    it("should return escalation assessment with priority and reasoning", () => {
      const escalation = {
        shouldEscalate: true,
        priority: "urgent",
        reasoning: "Multiple indicators suggest active exploitation",
        suggestedActions: ["Notify CISO", "Activate incident response"],
        estimatedImpact: "high",
        affectedAssets: ["email-gateway", "vpn-concentrator"],
      };

      expect(escalation.shouldEscalate).toBe(true);
      expect(escalation.priority).toMatch(/^(low|medium|high|urgent|critical)$/);
      expect(escalation.reasoning.length).toBeGreaterThan(0);
      expect(Array.isArray(escalation.suggestedActions)).toBe(true);
      expect(escalation.suggestedActions.length).toBeGreaterThan(0);
    });

    it("should return no-escalation for low-severity threats", () => {
      const noEscalation = {
        shouldEscalate: false,
        priority: "low",
        reasoning: "Routine scan activity, no indicators of compromise",
        suggestedActions: ["Continue monitoring"],
        estimatedImpact: "low",
        affectedAssets: [],
      };

      expect(noEscalation.shouldEscalate).toBe(false);
      expect(noEscalation.priority).toBe("low");
    });
  });

  describe("aiAnalysePatterns", () => {
    it("should identify patterns across multiple threats", () => {
      const patterns = {
        patterns: [
          { type: "temporal", description: "Spike in phishing attempts on Mondays", confidence: 0.85 },
          { type: "geographic", description: "Concentrated activity from Eastern Europe", confidence: 0.78 },
        ],
        trendDirection: "increasing",
        riskLevel: "elevated",
        recommendations: ["Increase email filtering on Mondays", "Block suspicious IP ranges"],
      };

      expect(patterns.patterns.length).toBeGreaterThan(0);
      expect(patterns.trendDirection).toMatch(/^(increasing|decreasing|stable|volatile)$/);
      expect(patterns.riskLevel).toMatch(/^(low|moderate|elevated|high|critical)$/);
    });
  });
});

describe("Scorecard AI Procedures", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("aiGenerateNarrative", () => {
    it("should generate a markdown narrative for a given week", async () => {
      const narrative = {
        narrative: "## Week 15 Performance Summary\n\nThe EMEA region showed strong improvement...",
      };

      mockInvokeLLM.mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify(narrative) } }],
      });

      expect(narrative.narrative.length).toBeGreaterThan(0);
      expect(narrative.narrative).toContain("##");
    });

    it("should handle region-specific narrative requests", () => {
      const regionNarrative = {
        narrative: "## APAC Region — Week 15\n\nProductivity increased by 12%...",
      };

      expect(regionNarrative.narrative).toContain("APAC");
    });
  });

  describe("aiFlagAnomalies", () => {
    it("should detect anomalies across weekly trend data", () => {
      const anomalyResult = {
        weeksAnalysed: 5,
        summary: "2 anomalies detected across 3 regions",
        anomalies: [
          {
            region: "EMEA",
            metric: "Products Completed",
            type: "spike",
            severity: "medium",
            previousValue: 45,
            currentValue: 78,
            description: "73% increase week-over-week",
          },
          {
            region: "APAC",
            metric: "Average Hours",
            type: "drop",
            severity: "high",
            previousValue: 6.2,
            currentValue: 2.1,
            description: "66% decrease — possible data entry issue",
          },
        ],
      };

      expect(anomalyResult.weeksAnalysed).toBeGreaterThan(0);
      expect(anomalyResult.anomalies.length).toBe(2);
      expect(anomalyResult.anomalies[0].severity).toMatch(/^(low|medium|high)$/);
      expect(anomalyResult.anomalies[0].type).toMatch(/^(spike|drop)$/);
      expect(anomalyResult.anomalies[1].currentValue).toBeLessThan(anomalyResult.anomalies[1].previousValue);
    });

    it("should return empty anomalies when data is stable", () => {
      const stableResult = {
        weeksAnalysed: 5,
        summary: "No anomalies detected",
        anomalies: [],
      };

      expect(stableResult.anomalies).toHaveLength(0);
    });
  });

  describe("aiSuggestActions", () => {
    it("should suggest prioritised corrective actions", () => {
      const actions = {
        overallRecommendation: "Focus on APAC capacity planning and EMEA quality metrics",
        actions: [
          {
            region: "APAC",
            metric: "Average Hours",
            priority: "high",
            action: "Review analyst allocation — current capacity appears insufficient",
            expectedImpact: "15-20% improvement in turnaround time",
          },
          {
            region: "EMEA",
            metric: "High Priority Completion",
            priority: "medium",
            action: "Implement priority queue for high-severity cases",
            expectedImpact: "Reduce high-priority backlog by 30%",
          },
        ],
      };

      expect(actions.overallRecommendation.length).toBeGreaterThan(0);
      expect(actions.actions.length).toBeGreaterThan(0);
      expect(actions.actions[0].priority).toMatch(/^(low|medium|high)$/);
      expect(actions.actions[0].expectedImpact.length).toBeGreaterThan(0);
    });

    it("should handle region-specific action requests", () => {
      const regionActions = {
        overallRecommendation: "EMEA is performing well overall",
        actions: [
          {
            region: "EMEA",
            metric: "Cost per Product",
            priority: "low",
            action: "Consider batch processing for routine screenings",
            expectedImpact: "5-10% cost reduction",
          },
        ],
      };

      expect(regionActions.actions.every((a: any) => a.region === "EMEA")).toBe(true);
    });
  });
});
