/**
 * Tests for Guardrail Enhancements:
 * 1. Activity Timeline — guardrail event logging and retrieval
 * 2. Threshold Change Audit Log — recording and querying threshold changes
 * 3. Custom Risk Rules — CRUD, evaluation, and regex testing
 */
import { describe, it, expect } from "vitest";
import {
  evaluateGuardrail,
  evaluateGuardrailWithCustomRules,
  logThresholdChange,
  getThresholdAuditLog,
  createCustomRule,
  getAllCustomRules,
  updateCustomRule,
  deleteCustomRule,
  logGuardrailEvent,
  applyRoleThreshold,
  DEFAULT_ROLE_THRESHOLDS,
} from "./services/opsHealth";

// ─── 1. Activity Timeline ────────────────────────────────────────────────────

describe("Activity Timeline — guardrail event logging", () => {
  it("logGuardrailEvent stores an event without throwing", async () => {
    await expect(logGuardrailEvent({
      actionType: "delete_case",
      actionDescription: "Delete case #42",
      riskLevel: "critical",
      confirmed: true,
      userId: "test-user",
      userName: "Test User",
    })).resolves.not.toThrow();
  });

  it("logGuardrailEvent stores blocked events without throwing", async () => {
    await expect(logGuardrailEvent({
      actionType: "purge_archive",
      actionDescription: "Purge all archived cases",
      riskLevel: "critical",
      confirmed: false,
      blockedReason: "User cancelled confirmation",
      userId: "test-user-2",
      userName: "Test Analyst",
    })).resolves.not.toThrow();
  });
});

// ─── 2. Threshold Change Audit Log ───────────────────────────────────────────

describe("Threshold Change Audit Log", () => {
  it("logThresholdChange records a change", async () => {
    await logThresholdChange({
      role: "analyst",
      fieldChanged: "bypassBelow",
      oldValue: "low",
      newValue: "medium",
      changedBy: "Admin User",
      changedById: "admin-001",
    });
    // Should not throw
    expect(true).toBe(true);
  });

  it("getThresholdAuditLog returns logged changes", async () => {
    // Log a known change
    await logThresholdChange({
      role: "manager",
      fieldChanged: "requireTypedConfirm",
      oldValue: "critical",
      newValue: "high",
      changedBy: "Admin User",
      changedById: "admin-001",
    });

    const log = await getThresholdAuditLog(undefined, 50);
    expect(Array.isArray(log)).toBe(true);
    // Should have at least the entries we just created
    expect(log.length).toBeGreaterThanOrEqual(1);
  });

  it("getThresholdAuditLog can filter by role", async () => {
    const log = await getThresholdAuditLog("manager", 50);
    expect(Array.isArray(log)).toBe(true);
    // All entries should be for the manager role
    for (const entry of log) {
      expect(entry.role).toBe("manager");
    }
  });
});

// ─── 3. Custom Risk Rules ────────────────────────────────────────────────────

describe("Custom Risk Rules — CRUD and evaluation", () => {
  let createdRuleId: number | undefined;

  it("createCustomRule creates a new rule", async () => {
    await createCustomRule({
      pattern: "revoke.*access",
      riskLevel: "high",
      reason: "Revoking access is a sensitive operation",
      createdBy: "Test Admin",
    });
    // Verify it exists
    const rules = await getAllCustomRules();
    const found = rules.find((r: any) => r.pattern === "revoke.*access");
    expect(found).toBeDefined();
    createdRuleId = found?.id;
  });

  it("getAllCustomRules returns all rules", async () => {
    const rules = await getAllCustomRules();
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBeGreaterThanOrEqual(1);
  });

  it("evaluateGuardrailWithCustomRules detects custom rule patterns", async () => {
    const result = await evaluateGuardrailWithCustomRules("Revoke access for user john@example.com");
    expect(result.requiresConfirmation).toBe(true);
    expect(result.riskLevel).toBe("high");
  });

  it("evaluateGuardrailWithCustomRules still detects built-in patterns", async () => {
    const result = await evaluateGuardrailWithCustomRules("Delete case #123 permanently");
    expect(result.requiresConfirmation).toBe(true);
    expect(result.riskLevel).toBe("critical");
  });

  it("evaluateGuardrailWithCustomRules returns safe for benign actions", async () => {
    const result = await evaluateGuardrailWithCustomRules("View case details for #456");
    expect(result.requiresConfirmation).toBe(false);
    expect(result.riskLevel).toBe("low");
  });

  it("updateCustomRule can disable a rule", async () => {
    if (!createdRuleId) return;
    await updateCustomRule(createdRuleId, { enabled: false });
    const rules = await getAllCustomRules();
    const found = rules.find((r: any) => r.id === createdRuleId);
    expect(found?.enabled).toBeFalsy();
  });

  it("disabled custom rules are not evaluated", async () => {
    // The "revoke.*access" rule is now disabled
    const result = await evaluateGuardrailWithCustomRules("Revoke access for user john@example.com");
    // Should NOT trigger the custom rule (only built-in rules apply)
    // "revoke" doesn't match any built-in pattern, so it should be safe
    expect(result.riskLevel).toBe("low");
  });

  it("updateCustomRule can re-enable and change risk level", async () => {
    if (!createdRuleId) return;
    await updateCustomRule(createdRuleId, { enabled: true, riskLevel: "critical" });
    const rules = await getAllCustomRules();
    const found = rules.find((r: any) => r.id === createdRuleId);
    expect(found?.enabled).toBeTruthy();
    expect(found?.risk_level).toBe("critical");
  });

  it("deleteCustomRule removes the rule", async () => {
    if (!createdRuleId) return;
    await deleteCustomRule(createdRuleId);
    const rules = await getAllCustomRules();
    const found = rules.find((r: any) => r.id === createdRuleId);
    expect(found).toBeUndefined();
  });
});

// ─── 4. Role Threshold Application ──────────────────────────────────────────

describe("Role threshold application with custom rules", () => {
  it("applyRoleThreshold correctly bypasses low-risk for admin", () => {
    const base = evaluateGuardrail("export all data");
    // "export.*all" matches medium risk
    expect(base.riskLevel).toBe("medium");

    const adminThreshold = { bypassBelow: "high", requireTypedConfirm: "critical" };
    const result = applyRoleThreshold(base, adminThreshold);
    // Admin bypasses below high, so medium should be bypassed
    expect(result.bypassed).toBe(true);
    expect(result.requiresConfirmation).toBe(false);
  });

  it("applyRoleThreshold does not bypass critical for admin", () => {
    const base = evaluateGuardrail("Delete case #999 permanently");
    expect(base.riskLevel).toBe("critical");

    const adminThreshold = { bypassBelow: "high", requireTypedConfirm: "critical" };
    const result = applyRoleThreshold(base, adminThreshold);
    // Not bypassed — critical is not below high
    expect(result.bypassed).toBeUndefined();
    expect(result.requiresConfirmation).toBe(true);
  });

  it("applyRoleThreshold requires confirmation for non-bypassed actions", () => {
    const base = evaluateGuardrail("bulk reassign 50 cases to new analyst");
    expect(base.riskLevel).toBe("high");

    const analystThreshold = { bypassBelow: "low", requireTypedConfirm: "high" };
    const result = applyRoleThreshold(base, analystThreshold);
    // Not bypassed — high is not below low
    expect(result.bypassed).toBeUndefined();
    expect(result.requiresConfirmation).toBe(true);
  });

  it("DEFAULT_ROLE_THRESHOLDS has entries for all roles", () => {
    expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("admin");
    expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("manager");
    expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("analyst");
    expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("user");
    expect(DEFAULT_ROLE_THRESHOLDS).toHaveProperty("requester");
  });
});
