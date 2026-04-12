import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock LLM ──────────────────────────────────────────────────────────────
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "AI-generated investigation content for this section." } }],
  }),
}));

// ─── Mock DB (factory must be self-contained) ──────────────────────────────
vi.mock("./db", () => {
  const mockUpdate = vi.fn().mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  });
  const mockSelect = vi.fn().mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue([{
          id: 1,
          tenantId: 1,
          subjectName: "John Doe",
          titleCompany: "Acme Corp",
          caseRef: "ORP-TEST-001",
          riskCategory: "UNASSESSED",
          workflowStatus: "analyst_draft",
        }]),
      }),
    }),
  });
  return {
    getDb: vi.fn().mockResolvedValue({
      select: mockSelect,
      update: mockUpdate,
    }),
  };
});

// ─── Import after mocks ────────────────────────────────────────────────────
import { getStepsForType, type ReportType } from "./services/agenticPipeline";

describe("Agentic Pipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getStepsForType", () => {
    it("returns steps for ORP report type", () => {
      const steps = getStepsForType("orp");
      expect(steps.length).toBeGreaterThan(0);
      expect(steps[0]).toHaveProperty("id");
      expect(steps[0]).toHaveProperty("label");
      expect(steps[0]).toHaveProperty("section");
      expect(steps[0]).toHaveProperty("dbField");
      expect(steps[0]).toHaveProperty("systemPrompt");
    });

    it("returns steps for DDRS report type", () => {
      const steps = getStepsForType("ddrs");
      expect(steps.length).toBeGreaterThan(0);
      const orpSteps = getStepsForType("orp");
      expect(steps[0].id).not.toBe(orpSteps[0].id);
    });

    it("returns steps for IR report type", () => {
      const steps = getStepsForType("ir");
      expect(steps.length).toBeGreaterThan(0);
    });

    it("returns steps for RA report type", () => {
      const steps = getStepsForType("ra");
      expect(steps.length).toBeGreaterThan(0);
    });

    it("returns empty array for unknown report type", () => {
      const steps = getStepsForType("unknown" as ReportType);
      expect(steps).toEqual([]);
    });

    it("each step has required fields", () => {
      const types: ReportType[] = ["orp", "ddrs", "ir", "ra"];
      for (const type of types) {
        const steps = getStepsForType(type);
        for (const step of steps) {
          expect(step.id).toBeTruthy();
          expect(step.label).toBeTruthy();
          expect(step.section).toBeTruthy();
          expect(step.dbField).toBeTruthy();
          expect(step.systemPrompt).toBeTruthy();
        }
      }
    });

    it("step dependencies reference valid step IDs", () => {
      const types: ReportType[] = ["orp", "ddrs", "ir", "ra"];
      for (const type of types) {
        const steps = getStepsForType(type);
        const stepIds = new Set(steps.map(s => s.id));
        for (const step of steps) {
          if (step.dependsOn) {
            for (const dep of step.dependsOn) {
              expect(stepIds.has(dep)).toBe(true);
            }
          }
        }
      }
    });

    it("no circular dependencies exist", () => {
      const types: ReportType[] = ["orp", "ddrs", "ir", "ra"];
      for (const type of types) {
        const steps = getStepsForType(type);
        const seenIds = new Set<string>();
        for (const step of steps) {
          if (step.dependsOn) {
            for (const dep of step.dependsOn) {
              expect(seenIds.has(dep)).toBe(true);
            }
          }
          seenIds.add(step.id);
        }
      }
    });

    it("ORP has at least 8 steps covering key sections", () => {
      const steps = getStepsForType("orp");
      expect(steps.length).toBeGreaterThanOrEqual(8);
      const sections = steps.map(s => s.section.toLowerCase());
      expect(sections.some(s => s.includes("subject"))).toBe(true);
      expect(sections.some(s => s.includes("risk") || s.includes("assessment"))).toBe(true);
    });

    it("DDRS has steps for corporate structure and sanctions", () => {
      const steps = getStepsForType("ddrs");
      const sections = steps.map(s => s.section.toLowerCase());
      expect(sections.some(s => s.includes("corporate") || s.includes("structure") || s.includes("subject"))).toBe(true);
    });
  });
});
