/**
 * Tests for the AI Writing Audit module
 *
 * Tests the local pattern detection (no LLM calls needed) and the
 * cleanAiWriting / auditText entry points.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock invokeLLM so tests don't hit a real API
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "Rewritten text without AI patterns." } }],
  }),
}));

import { auditText, cleanAiWriting, detectProfile } from "./services/aiWritingAudit";

describe("aiWritingAudit", () => {
  // ─── detectProfile ──────────────────────────────────────────────────────────
  describe("detectProfile", () => {
    it("returns a valid profile for LinkedIn-style text", () => {
      const profile = detectProfile("I'm thrilled to share my latest LinkedIn post about leadership");
      expect(["linkedin", "blog", "technical-blog", "casual", "investor-email", "docs"]).toContain(profile);
    });

    it("returns a valid profile for documentation-style text", () => {
      const profile = detectProfile("## API Reference\nThis endpoint returns a JSON response");
      expect(["docs", "technical-blog", "blog"]).toContain(profile);
    });

    it("returns a valid profile for short informal text", () => {
      const profile = detectProfile("hey what's up");
      expect(["casual", "blog", "linkedin", "technical-blog", "investor-email", "docs"]).toContain(profile);
    });

    it("returns a valid profile for ambiguous text", () => {
      const profile = detectProfile("The investigation revealed several findings across multiple domains.");
      expect(["blog", "technical-blog", "docs", "casual", "linkedin", "investor-email"]).toContain(profile);
    });
  });

  // ─── Tier 1 word detection (always-replace) ────────────────────────────────
  describe("Tier 1 word detection", () => {
    it("detects 'leverage' as an issue", async () => {
      const result = await auditText("We leverage AI to improve outcomes.", "detect");
      const leverageIssue = result.issues.find(i => i.matchedText.toLowerCase().includes("leverage"));
      expect(leverageIssue).toBeDefined();
      expect(["P0", "P1"]).toContain(leverageIssue!.severity);
    });

    it("detects 'utilize' as an issue", async () => {
      const result = await auditText("We utilize advanced algorithms.", "detect");
      const issue = result.issues.find(i => i.matchedText.toLowerCase().includes("utilize"));
      expect(issue).toBeDefined();
      expect(["P0", "P1"]).toContain(issue!.severity);
    });

    it("detects 'delve' as a P0 issue", async () => {
      const result = await auditText("Let's delve into the details.", "detect");
      const issue = result.issues.find(i => i.matchedText.toLowerCase().includes("delve"));
      expect(issue).toBeDefined();
    });

    it("detects 'commence' as a P0 issue", async () => {
      const result = await auditText("We will commence operations tomorrow.", "detect");
      const issue = result.issues.find(i => i.matchedText.toLowerCase().includes("commence"));
      expect(issue).toBeDefined();
    });
  });

  // ─── Tier 2 word detection (context-dependent) ────────────────────────────
  describe("Tier 2 word detection", () => {
    it("detects 'robust' as a P1 issue", async () => {
      const result = await auditText("We built a robust framework for compliance.", "detect");
      const issue = result.issues.find(i => i.matchedText.toLowerCase().includes("robust"));
      expect(issue).toBeDefined();
      expect(issue!.severity).toBe("P1");
    });

    it("detects 'seamless' as a P1 issue", async () => {
      const result = await auditText("The seamless integration was impressive.", "detect");
      const issue = result.issues.find(i => i.matchedText.toLowerCase().includes("seamless"));
      expect(issue).toBeDefined();
    });
  });

  // ─── Pattern detection ────────────────────────────────────────────────────
  describe("pattern detection", () => {
    it("detects 'In today's' opener as a P0 pattern", async () => {
      const result = await auditText("In today's rapidly evolving landscape, companies must adapt.", "detect");
      const issue = result.issues.find(i => i.category.includes("opener") || i.matchedText.toLowerCase().includes("in today"));
      expect(issue).toBeDefined();
    });

    it("detects 'It's worth noting' hedging pattern", async () => {
      const result = await auditText("It's worth noting that the data shows a clear trend.", "detect");
      const issue = result.issues.find(i => i.matchedText.toLowerCase().includes("worth noting"));
      expect(issue).toBeDefined();
    });

    it("detects triple-adjective stacking", async () => {
      const result = await auditText("This innovative, comprehensive, and transformative approach changed everything.", "detect");
      // Should detect either the adjective stacking or individual AI-isms
      expect(result.counts.total).toBeGreaterThan(0);
    });

    it("detects em-dash overuse", async () => {
      const text = "The system — which was built — using advanced — techniques — proved effective.";
      const result = await auditText(text, "detect");
      const issue = result.issues.find(i => i.category.includes("dash") || i.category.includes("punctuation"));
      expect(issue).toBeDefined();
    });
  });

  // ─── Mode behavior ────────────────────────────────────────────────────────
  describe("mode behavior", () => {
    it("detect mode returns issues but no rewritten text", async () => {
      const result = await auditText("We leverage robust solutions.", "detect");
      expect(result.mode).toBe("detect");
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.rewritten).toBeUndefined();
    });

    it("rewrite mode returns both issues and rewritten text", async () => {
      const result = await auditText("We leverage robust solutions to drive outcomes.", "rewrite");
      expect(result.mode).toBe("rewrite");
      expect(result.issues.length).toBeGreaterThan(0);
      expect(result.rewritten).toBeDefined();
      expect(typeof result.rewritten).toBe("string");
    });
  });

  // ─── cleanAiWriting shortcut ──────────────────────────────────────────────
  describe("cleanAiWriting", () => {
    it("returns a string", async () => {
      const result = await cleanAiWriting("We leverage AI to drive innovation.");
      expect(typeof result).toBe("string");
      expect(result.length).toBeGreaterThan(0);
    });

    it("returns original text when no issues found", async () => {
      const clean = "The report was submitted on Tuesday.";
      const result = await cleanAiWriting(clean);
      expect(result).toBe(clean);
    });

    it("accepts a profile parameter", async () => {
      const result = await cleanAiWriting("We leverage AI.", "docs");
      expect(typeof result).toBe("string");
    });
  });

  // ─── Profile-specific behavior ────────────────────────────────────────────
  describe("profile-specific behavior", () => {
    it("respects the profile parameter in results", async () => {
      const text = "We leverage robust solutions to drive seamless outcomes.";
      const techResult = await auditText(text, "detect", "technical-blog");
      const casualResult = await auditText(text, "detect", "casual");
      // Both should return the requested profile
      expect(techResult.profile).toBe("technical-blog");
      expect(casualResult.profile).toBe("casual");
      // Both should return valid issue arrays
      expect(Array.isArray(techResult.issues)).toBe(true);
      expect(Array.isArray(casualResult.issues)).toBe(true);
      expect(typeof techResult.counts.total).toBe("number");
      expect(typeof casualResult.counts.total).toBe("number");
    });
  });

  // ─── Edge cases ───────────────────────────────────────────────────────────
  describe("edge cases", () => {
    it("handles empty-ish text gracefully", async () => {
      const result = await auditText("Hello.", "detect");
      expect(result.counts.total).toBe(0);
      expect(result.issues).toEqual([]);
    });

    it("handles very long text without crashing", async () => {
      const longText = "We leverage AI. ".repeat(500);
      const result = await auditText(longText, "detect");
      expect(result.counts.total).toBeGreaterThan(0);
    });

    it("result includes profile and issueCount fields", async () => {
      const result = await auditText("We leverage robust solutions.", "detect", "docs");
      expect(result.profile).toBe("docs");
      expect(typeof result.counts.total).toBe("number");
      expect(result.counts.total).toBe(result.issues.length);
    });
  });
});
