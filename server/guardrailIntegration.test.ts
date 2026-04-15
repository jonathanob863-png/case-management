import { describe, it, expect } from "vitest";
import { evaluateGuardrail, logGuardrailEvent } from "./services/opsHealth";

describe("Guardrail Integration", () => {
  describe("evaluateGuardrail — action risk classification", () => {
    it("classifies bulk delete as critical risk", () => {
      const result = evaluateGuardrail("bulk delete cases");
      expect(result.riskLevel).toBe("critical");
      expect(result.requiresConfirmation).toBe(true);
      expect(result.reason).toBeTruthy();
    });

    it("classifies purge actions as critical risk", () => {
      const result = evaluateGuardrail("purge audit and all findings");
      expect(result.riskLevel).toBe("critical");
      expect(result.requiresConfirmation).toBe(true);
    });

    it("classifies single delete case as critical risk", () => {
      const result = evaluateGuardrail("delete case file");
      expect(result.riskLevel).toBe("critical");
      expect(result.requiresConfirmation).toBe(true);
    });

    it("classifies disable feed as high risk", () => {
      const result = evaluateGuardrail("disable feed Reuters");
      expect(result.riskLevel).toBe("high");
      expect(result.requiresConfirmation).toBe(true);
    });

    it("classifies delete case investigation as critical risk", () => {
      const result = evaluateGuardrail("delete case investigation");
      expect(result.riskLevel).toBe("critical");
      expect(result.requiresConfirmation).toBe(true);
    });

    it("classifies delete case template as critical risk", () => {
      const result = evaluateGuardrail("delete case template");
      expect(result.riskLevel).toBe("critical");
      expect(result.requiresConfirmation).toBe(true);
    });

    it("classifies delete case schedule as critical risk", () => {
      const result = evaluateGuardrail("delete case schedule");
      expect(result.riskLevel).toBe("critical");
      expect(result.requiresConfirmation).toBe(true);
    });

    it("classifies purge monitoring group as critical risk", () => {
      const result = evaluateGuardrail("purge monitoring group and all entries");
      expect(result.riskLevel).toBe("critical");
      expect(result.requiresConfirmation).toBe(true);
    });

    it("classifies low-risk actions as allowed without confirmation", () => {
      const result = evaluateGuardrail("view dashboard");
      expect(result.riskLevel).toBe("low");
      expect(result.requiresConfirmation).toBe(false);
      expect(result.allowed).toBe(true);
    });
  });

  describe("evaluateGuardrail — result structure", () => {
    it("always returns allowed, requiresConfirmation, riskLevel, and reason", () => {
      const result = evaluateGuardrail("delete something");
      expect(result).toHaveProperty("allowed");
      expect(result).toHaveProperty("requiresConfirmation");
      expect(result).toHaveProperty("riskLevel");
      expect(result).toHaveProperty("reason");
      expect(typeof result.allowed).toBe("boolean");
      expect(typeof result.requiresConfirmation).toBe("boolean");
      expect(["low", "medium", "high", "critical"]).toContain(result.riskLevel);
      expect(typeof result.reason).toBe("string");
    });
  });

  describe("logGuardrailEvent — logging", () => {
    it("logs a guardrail event without throwing", async () => {
      // logGuardrailEvent writes to the DB — should not throw even if DB is unavailable
      await expect(
        logGuardrailEvent({
          actionType: "test",
          actionDescription: "test action",
          riskLevel: "low",
          userId: "test-user",
          userName: "Test User",
          confirmed: true,
        })
      ).resolves.not.toThrow();
    });
  });
});
