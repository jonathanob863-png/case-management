/**
 * Role-Based Guardrail Thresholds — Unit Tests
 * Tests the applyRoleThreshold logic, DEFAULT_ROLE_THRESHOLDS, and evaluateGuardrail integration.
 */
import { describe, it, expect } from "vitest";
import {
  evaluateGuardrail,
  applyRoleThreshold,
  DEFAULT_ROLE_THRESHOLDS,
} from "./services/opsHealth";

describe("Role-Based Guardrail Thresholds", () => {
  describe("DEFAULT_ROLE_THRESHOLDS", () => {
    it("should define thresholds for all 5 roles", () => {
      expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("admin");
      expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("manager");
      expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("analyst");
      expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("user");
      expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("requester");
    });

    it("admin should bypass below high and require typed confirm at critical", () => {
      const admin = DEFAULT_ROLE_THRESHOLDS.admin;
      expect(admin.bypassBelow).toBe("high");
      expect(admin.requireTypedConfirm).toBe("critical");
    });

    it("manager should bypass below medium and require typed confirm at critical", () => {
      const mgr = DEFAULT_ROLE_THRESHOLDS.manager;
      expect(mgr.bypassBelow).toBe("medium");
      expect(mgr.requireTypedConfirm).toBe("critical");
    });

    it("analyst should bypass below low and require typed confirm at critical", () => {
      const analyst = DEFAULT_ROLE_THRESHOLDS.analyst;
      expect(analyst.bypassBelow).toBe("low");
      expect(analyst.requireTypedConfirm).toBe("critical");
    });

    it("user should bypass below low and require typed confirm at high", () => {
      const user = DEFAULT_ROLE_THRESHOLDS.user;
      expect(user.bypassBelow).toBe("low");
      expect(user.requireTypedConfirm).toBe("high");
    });
  });

  describe("applyRoleThreshold", () => {
    it("admin: should bypass medium-risk actions (medium < high bypass)", () => {
      const check = {
        allowed: true,
        requiresConfirmation: true,
        riskLevel: "medium" as const,
        reason: "Archiving records affects data availability",
      };
      const result = applyRoleThreshold(check, { bypassBelow: "high", requireTypedConfirm: "critical" });
      expect(result.bypassed).toBe(true);
      expect(result.requiresConfirmation).toBe(false);
      expect(result.bypassReason).toContain("Auto-approved");
    });

    it("admin: should bypass low-risk actions (low < high bypass)", () => {
      const check = {
        allowed: true,
        requiresConfirmation: false,
        riskLevel: "low" as const,
        reason: "Standard operation",
      };
      const result = applyRoleThreshold(check, { bypassBelow: "high", requireTypedConfirm: "critical" });
      expect(result.bypassed).toBe(true);
      expect(result.requiresConfirmation).toBe(false);
    });

    it("admin: should NOT bypass high-risk actions (high is NOT below high)", () => {
      const check = {
        allowed: true,
        requiresConfirmation: true,
        riskLevel: "high" as const,
        reason: "Deleting monitoring group affects active alerts",
      };
      const result = applyRoleThreshold(check, { bypassBelow: "high", requireTypedConfirm: "critical" });
      expect(result.bypassed).toBeUndefined();
      expect(result.requiresConfirmation).toBe(true);
    });

    it("admin: should NOT bypass critical-risk actions", () => {
      const check = {
        allowed: false,
        requiresConfirmation: true,
        riskLevel: "critical" as const,
        reason: "Deleting cases is irreversible",
      };
      const result = applyRoleThreshold(check, { bypassBelow: "high", requireTypedConfirm: "critical" });
      expect(result.bypassed).toBeUndefined();
      expect(result.requiresConfirmation).toBe(true);
    });

    it("analyst: should NOT bypass medium-risk (medium is NOT below low)", () => {
      const check = {
        allowed: true,
        requiresConfirmation: true,
        riskLevel: "medium" as const,
        reason: "Archiving records",
      };
      const result = applyRoleThreshold(check, { bypassBelow: "low", requireTypedConfirm: "critical" });
      expect(result.bypassed).toBeUndefined();
      expect(result.requiresConfirmation).toBe(true);
    });

    it("manager: should bypass low-risk actions (low < medium bypass)", () => {
      const check = {
        allowed: true,
        requiresConfirmation: false,
        riskLevel: "low" as const,
        reason: "Standard operation",
      };
      const result = applyRoleThreshold(check, { bypassBelow: "medium", requireTypedConfirm: "critical" });
      expect(result.bypassed).toBe(true);
      expect(result.requiresConfirmation).toBe(false);
    });

    it("manager: should NOT bypass medium-risk (medium is NOT below medium)", () => {
      const check = {
        allowed: true,
        requiresConfirmation: true,
        riskLevel: "medium" as const,
        reason: "Archiving records",
      };
      const result = applyRoleThreshold(check, { bypassBelow: "medium", requireTypedConfirm: "critical" });
      expect(result.bypassed).toBeUndefined();
      expect(result.requiresConfirmation).toBe(true);
    });
  });

  describe("evaluateGuardrail + role threshold integration", () => {
    it("critical action (delete case) should never be bypassed regardless of role", () => {
      const base = evaluateGuardrail("delete case permanently");
      expect(base.riskLevel).toBe("critical");
      const adminResult = applyRoleThreshold(base, { bypassBelow: "high", requireTypedConfirm: "critical" });
      expect(adminResult.bypassed).toBeUndefined();
      expect(adminResult.requiresConfirmation).toBe(true);
    });

    it("high-risk action (disable feed) should require confirmation for admin and analyst", () => {
      const base = evaluateGuardrail("disable feed for OSINT source");
      expect(base.riskLevel).toBe("high");
      
      // Admin: high is NOT below high, so admin should still confirm (just click, not type)
      const adminResult = applyRoleThreshold(base, { bypassBelow: "high", requireTypedConfirm: "critical" });
      expect(adminResult.bypassed).toBeUndefined();
      expect(adminResult.requiresConfirmation).toBe(true);

      // Analyst: high is NOT below low, so analyst also confirms
      const analystResult = applyRoleThreshold(base, { bypassBelow: "low", requireTypedConfirm: "critical" });
      expect(analystResult.bypassed).toBeUndefined();
      expect(analystResult.requiresConfirmation).toBe(true);
    });

    it("medium-risk action should be bypassed for admin but not analyst", () => {
      const base = evaluateGuardrail("reset password for user");
      expect(base.riskLevel).toBe("medium");

      // Admin: medium < high → bypassed
      const adminResult = applyRoleThreshold(base, { bypassBelow: "high", requireTypedConfirm: "critical" });
      expect(adminResult.bypassed).toBe(true);
      expect(adminResult.requiresConfirmation).toBe(false);

      // Analyst: medium is NOT < low → not bypassed
      const analystResult = applyRoleThreshold(base, { bypassBelow: "low", requireTypedConfirm: "critical" });
      expect(analystResult.bypassed).toBeUndefined();
      expect(analystResult.requiresConfirmation).toBe(true);
    });

    it("low-risk action should always pass through (no guardrail triggered)", () => {
      const base = evaluateGuardrail("view dashboard");
      expect(base.riskLevel).toBe("low");
      expect(base.requiresConfirmation).toBe(false);
    });
  });
});
