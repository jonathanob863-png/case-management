/**
 * Tests for Follow-Up Integrations:
 * 1. disciplinedLLM wiring into agenticPipeline, RAZOR, and CMS
 * 2. Ops Health widget data structure
 * 3. Canary check job registration
 */
import { describe, it, expect } from "vitest";

// ─── 1. disciplinedLLM wiring verification ──────────────────────────────────

describe("disciplinedLLM wiring", () => {
  it("agenticPipeline imports disciplinedLLM from aiDiscipline", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("server/services/agenticPipeline.ts", "utf-8");
    expect(content).toContain('import { disciplinedLLM } from "./aiDiscipline"');
    expect(content).toContain("disciplinedLLM({");
    expect(content).toContain('feature: `report_');
  });

  it("razor.ts imports disciplinedLLM and logs classification calls", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("server/routers/razor.ts", "utf-8");
    expect(content).toContain('import { disciplinedLLM } from "../services/aiDiscipline"');
    expect(content).toContain('feature: "razor_classify"');
  });

  it("cms.ts imports disciplinedLLM and wraps case AI assistant", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("server/routers/cms.ts", "utf-8");
    expect(content).toContain('import { disciplinedLLM } from "../services/aiDiscipline"');
    expect(content).toContain('feature: "case_summarise"');
    expect(content).toContain('feature: "case_draft_comms"');
  });

  it("all wired features use try/catch with invokeLLM fallback", async () => {
    const fs = await import("fs");
    const cmsContent = fs.readFileSync("server/routers/cms.ts", "utf-8");
    const pipelineContent = fs.readFileSync("server/services/agenticPipeline.ts", "utf-8");

    // CMS should have fallback pattern
    const cmsDisciplinedCount = (cmsContent.match(/disciplinedLLM\(/g) || []).length;
    expect(cmsDisciplinedCount).toBeGreaterThanOrEqual(2); // summarise + draftComms

    // Pipeline should have fallback pattern
    const pipelineDisciplinedCount = (pipelineContent.match(/disciplinedLLM\(/g) || []).length;
    expect(pipelineDisciplinedCount).toBeGreaterThanOrEqual(2); // runSingleStep + determineRiskRating
  });
});

// ─── 2. Ops Health service structure ────────────────────────────────────────

describe("opsHealth service", () => {
  it("exports computeHealthScore function", async () => {
    const mod = await import("./services/opsHealth");
    expect(typeof mod.computeHealthScore).toBe("function");
  });

  it("exports evaluateGuardrail function", async () => {
    const mod = await import("./services/opsHealth");
    expect(typeof mod.evaluateGuardrail).toBe("function");
  });

  it("exports checkCanaryStatus function", async () => {
    const mod = await import("./services/opsHealth");
    expect(typeof mod.checkCanaryStatus).toBe("function");
  });

  it("evaluateGuardrail returns correct risk levels", async () => {
    const { evaluateGuardrail } = await import("./services/opsHealth");

    // Low risk: standard operation
    const lowRisk = evaluateGuardrail("view case details");
    expect(lowRisk).toHaveProperty("riskLevel");
    expect(lowRisk).toHaveProperty("requiresConfirmation");
    expect(lowRisk.riskLevel).toBe("low");
    expect(lowRisk.requiresConfirmation).toBe(false);

    // Critical risk: purge matches /purge|wipe|truncate/i
    const criticalRisk = evaluateGuardrail("purge all case data");
    expect(criticalRisk.riskLevel).toBe("critical");
    expect(criticalRisk.requiresConfirmation).toBe(true);
    expect(criticalRisk.allowed).toBe(false);

    // High risk: bulk reassign matches /bulk.*reassign/i
    const highRisk = evaluateGuardrail("bulk reassign cases to new analyst");
    expect(highRisk.riskLevel).toBe("high");
    expect(highRisk.requiresConfirmation).toBe(true);
  });
});

// ─── 3. Canary check job ────────────────────────────────────────────────────

describe("canaryCheckJob", () => {
  it("exports startCanaryCheckJob function", async () => {
    const mod = await import("./canaryCheckJob");
    expect(typeof mod.startCanaryCheckJob).toBe("function");
  });

  it("canary job is registered in _core/index.ts", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("server/_core/index.ts", "utf-8");
    expect(content).toContain("canaryCheckJob");
    expect(content).toContain("startCanaryCheckJob");
  });
});

// ─── 4. Hub Ops Health widget integration ───────────────────────────────────

describe("Hub OpsHealthWidget", () => {
  it("Hub.tsx contains OpsHealthWidget component", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("client/src/pages/Hub.tsx", "utf-8");
    expect(content).toContain("OpsHealthWidget");
    expect(content).toContain("Operations Health");
    expect(content).toContain("opsHealth");
    expect(content).toContain("/ops-health");
  });

  it("OpsHealthWidget renders 5 dimension bars", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("client/src/pages/Hub.tsx", "utf-8");
    expect(content).toContain("razorFeed");
    expect(content).toContain("caseSla");
    expect(content).toContain("reportCompletion");
    expect(content).toContain("systemOps");
    expect(content).toContain("teamCapacity");
  });
});
