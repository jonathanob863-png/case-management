/**
 * Tests for AI Discipline Framework and Ops Health Dashboard
 *
 * Tests the Karpathy-inspired discipline system (reasoning trace parsing,
 * system prompt structure) and the show-me-the-money ops health scoring
 * (dimension calculations, guardrails, canary baselines).
 */
import { describe, it, expect } from "vitest";
import {
  parseReasoningTrace,
  DISCIPLINE_SYSTEM_PROMPT,
} from "./services/aiDiscipline";
import {
  evaluateGuardrail,
} from "./services/opsHealth";

// ─── AI Discipline: Reasoning Trace Parser ──────────────────────────────────

describe("AI Discipline — parseReasoningTrace", () => {
  it("extracts all fields from a well-formatted response", () => {
    const content = `
**Assumptions:** The user wants a summary of Q1 results. Data is from the internal CRM.
**Approach:** Aggregate Q1 case data by region and compute completion rates.
**Analysis:** Q1 saw 342 cases completed across 4 regions...
**Confidence:** HIGH — Data is sourced directly from the CRM with no interpolation.
**Verification:** Cross-check the total (342) against the CMS dashboard weekly report archive.
    `.trim();

    const trace = parseReasoningTrace(content);

    expect(trace.assumptions.length).toBeGreaterThan(0);
    expect(trace.assumptions[0]).toContain("summary of Q1");
    expect(trace.approach).toContain("Aggregate Q1");
    expect(trace.confidence).toBe("HIGH");
    expect(trace.confidenceReason).toContain("CRM");
    expect(trace.verification).toContain("Cross-check");
  });

  it("handles MEDIUM confidence", () => {
    const content = `
**Assumptions:** Limited data available.
**Approach:** Estimate based on partial records.
**Analysis:** Approximately 200 cases.
**Confidence:** MEDIUM — Some records are incomplete.
**Verification:** Request full dataset from ops team.
    `.trim();

    const trace = parseReasoningTrace(content);
    expect(trace.confidence).toBe("MEDIUM");
    expect(trace.confidenceReason).toContain("incomplete");
  });

  it("handles LOW confidence", () => {
    const content = `
**Assumptions:** No direct data source available.
**Approach:** Inference from related metrics.
**Analysis:** Rough estimate of 50-100 cases.
**Confidence:** LOW — This is an extrapolation with significant uncertainty.
**Verification:** Validate with direct database query.
    `.trim();

    const trace = parseReasoningTrace(content);
    expect(trace.confidence).toBe("LOW");
  });

  it("returns UNKNOWN for unformatted responses", () => {
    const content = "Here is a plain text response without any structured format.";
    const trace = parseReasoningTrace(content);

    expect(trace.confidence).toBe("UNKNOWN");
    expect(trace.assumptions).toEqual([]);
    expect(trace.approach).toBe("");
    expect(trace.verification).toBe("");
  });

  it("handles multiple assumptions as bullet points", () => {
    const content = `
**Assumptions:**
- The user is asking about EMEA region only
- Data covers the last 30 days
- All case statuses are included
**Approach:** Filter by region and date range.
**Analysis:** Found 87 cases.
**Confidence:** HIGH — Clear parameters.
**Verification:** Check EMEA filter in CMS.
    `.trim();

    const trace = parseReasoningTrace(content);
    expect(trace.assumptions.length).toBe(3);
    expect(trace.assumptions[0]).toContain("EMEA");
    expect(trace.assumptions[1]).toContain("30 days");
    expect(trace.assumptions[2]).toContain("case statuses");
  });

  it("handles partial format (missing verification)", () => {
    const content = `
**Assumptions:** Standard data set.
**Approach:** Direct query.
**Analysis:** Results are clear.
**Confidence:** HIGH — Direct match.
    `.trim();

    const trace = parseReasoningTrace(content);
    expect(trace.confidence).toBe("HIGH");
    expect(trace.verification).toBe("");
  });
});

// ─── AI Discipline: System Prompt ───────────────────────────────────────────

describe("AI Discipline — System Prompt", () => {
  it("contains all four principles", () => {
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("Think Before Acting");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("Precision First");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("Surgical Scope");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("Goal-Driven Execution");
  });

  it("contains the output structure format", () => {
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("**Assumptions:**");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("**Approach:**");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("**Confidence:**");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("**Verification:**");
  });

  it("includes confidence levels", () => {
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("HIGH");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("MEDIUM");
    expect(DISCIPLINE_SYSTEM_PROMPT).toContain("LOW");
  });
});

// ─── Ops Health: Safety Guardrails ──────────────────────────────────────────

describe("Ops Health — evaluateGuardrail", () => {
  it("flags critical actions as blocked", () => {
    const result = evaluateGuardrail("Delete all cases from last month");
    expect(result.riskLevel).toBe("critical");
    expect(result.requiresConfirmation).toBe(true);
    expect(result.allowed).toBe(false);
  });

  it("flags purge/wipe as critical", () => {
    const result = evaluateGuardrail("Purge all archived data");
    expect(result.riskLevel).toBe("critical");
    expect(result.requiresConfirmation).toBe(true);
    expect(result.allowed).toBe(false);
  });

  it("flags truncate as critical", () => {
    const result = evaluateGuardrail("Truncate the audit log table");
    expect(result.riskLevel).toBe("critical");
    expect(result.requiresConfirmation).toBe(true);
  });

  it("flags bulk reassignment as high risk", () => {
    const result = evaluateGuardrail("Bulk reassign 50 cases to new analyst");
    expect(result.riskLevel).toBe("high");
    expect(result.requiresConfirmation).toBe(true);
    expect(result.allowed).toBe(true); // high risk but allowed with confirmation
  });

  it("flags disabling feeds as high risk", () => {
    const result = evaluateGuardrail("Disable feed for Reuters");
    expect(result.riskLevel).toBe("high");
    expect(result.requiresConfirmation).toBe(true);
  });

  it("flags disabling monitors as high risk", () => {
    const result = evaluateGuardrail("Disable monitoring for subject X");
    expect(result.riskLevel).toBe("high");
    expect(result.requiresConfirmation).toBe(true);
  });

  it("flags role changes as high risk", () => {
    const result = evaluateGuardrail("Change role of user to admin");
    expect(result.riskLevel).toBe("high");
    expect(result.requiresConfirmation).toBe(true);
  });

  it("flags promote to admin as high risk", () => {
    const result = evaluateGuardrail("Promote user John to admin");
    expect(result.riskLevel).toBe("high");
    expect(result.requiresConfirmation).toBe(true);
  });

  it("flags export all as medium risk", () => {
    const result = evaluateGuardrail("Export all case data to CSV");
    expect(result.riskLevel).toBe("medium");
    expect(result.requiresConfirmation).toBe(true);
    expect(result.allowed).toBe(true);
  });

  it("flags password reset as medium risk", () => {
    const result = evaluateGuardrail("Reset password for user Alice");
    expect(result.riskLevel).toBe("medium");
    expect(result.requiresConfirmation).toBe(true);
  });

  it("allows standard operations without guardrail", () => {
    const result = evaluateGuardrail("View case details for case 123");
    expect(result.riskLevel).toBe("low");
    expect(result.requiresConfirmation).toBe(false);
    expect(result.allowed).toBe(true);
  });

  it("allows creating new entries", () => {
    const result = evaluateGuardrail("Create a new RAZOR entry");
    expect(result.riskLevel).toBe("low");
    expect(result.requiresConfirmation).toBe(false);
    expect(result.allowed).toBe(true);
  });

  it("allows generating reports", () => {
    const result = evaluateGuardrail("Generate weekly ops report");
    expect(result.riskLevel).toBe("low");
    expect(result.requiresConfirmation).toBe(false);
    expect(result.allowed).toBe(true);
  });
});
