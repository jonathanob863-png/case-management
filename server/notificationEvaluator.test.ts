/**
 * Tests for the notification rules evaluator
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Use vi.hoisted so the variables are available when vi.mock is hoisted
const { mockExecute, mockEnd } = vi.hoisted(() => {
  const mockExecute = vi.fn();
  const mockEnd = vi.fn().mockResolvedValue(undefined);
  return { mockExecute, mockEnd };
});

vi.mock("mysql2/promise", () => ({
  default: {
    createConnection: vi.fn().mockResolvedValue({
      execute: mockExecute,
      end: mockEnd,
    }),
  },
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

import { evaluateNotificationRules } from "./notificationEvaluator";

describe("evaluateNotificationRules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExecute.mockResolvedValue([[], null]);
    mockEnd.mockResolvedValue(undefined);
  });

  it("should complete without error when no rules are active", async () => {
    mockExecute.mockResolvedValue([[], null]);
    await expect(
      evaluateNotificationRules("case_created", { title: "Test Case", priority: "high" })
    ).resolves.toBeUndefined();
  });

  it("should fire new_case_high_priority rule for high priority cases", async () => {
    const rule = {
      id: 1,
      name: "High Priority Alert",
      trigger_type: "new_case_high_priority",
      trigger_value: null,
      notify_via_in_app: 1,
      notify_via_owner: 0,
      created_by: 42,
    };
    mockExecute
      .mockResolvedValueOnce([[rule], null])  // SELECT active rules
      .mockResolvedValue([[], null]);          // INSERT calls

    await evaluateNotificationRules("case_created", { title: "Urgent Case", priority: "high" });

    const calls = mockExecute.mock.calls.map((c: any[]) => c[0] as string);
    expect(calls.some((sql: string) => sql.includes("notification_rule_logs"))).toBe(true);
    expect(calls.some((sql: string) => sql.includes("notifications"))).toBe(true);
  });

  it("should NOT fire new_case_high_priority for regular priority cases", async () => {
    const rule = {
      id: 2,
      name: "High Priority Alert",
      trigger_type: "new_case_high_priority",
      trigger_value: null,
      notify_via_in_app: 1,
      notify_via_owner: 0,
      created_by: 42,
    };
    mockExecute
      .mockResolvedValueOnce([[rule], null])
      .mockResolvedValue([[], null]);

    await evaluateNotificationRules("case_created", { title: "Normal Case", priority: "regular" });

    const calls = mockExecute.mock.calls.map((c: any[]) => c[0] as string);
    expect(calls.some((sql: string) => sql.includes("notification_rule_logs"))).toBe(false);
  });

  it("should fire country_risk_change rule when country matches", async () => {
    const rule = {
      id: 3,
      name: "Russia Risk Alert",
      trigger_type: "country_risk_change",
      trigger_value: "Russia",
      notify_via_in_app: 1,
      notify_via_owner: 0,
      created_by: 42,
    };
    mockExecute
      .mockResolvedValueOnce([[rule], null])
      .mockResolvedValue([[], null]);

    await evaluateNotificationRules("country_risk_changed", {
      countryName: "Russia",
      oldRating: "High",
      newRating: "Critical",
      title: "Russia: risk changed High → Critical",
    });

    const calls = mockExecute.mock.calls.map((c: any[]) => c[0] as string);
    expect(calls.some((sql: string) => sql.includes("notification_rule_logs"))).toBe(true);
  });

  it("should fire iso_overdue_action rule", async () => {
    const rule = {
      id: 4,
      name: "ISO Overdue Alert",
      trigger_type: "iso_overdue_action",
      trigger_value: null,
      notify_via_in_app: 1,
      notify_via_owner: 0,
      created_by: 42,
    };
    mockExecute
      .mockResolvedValueOnce([[rule], null])
      .mockResolvedValue([[], null]);

    await evaluateNotificationRules("iso_action_overdue", {
      id: 5,
      title: "ISO Corrective Action Overdue: Implement MFA",
    });

    const calls = mockExecute.mock.calls.map((c: any[]) => c[0] as string);
    expect(calls.some((sql: string) => sql.includes("notification_rule_logs"))).toBe(true);
  });

  it("should swallow errors and not propagate them", async () => {
    mockExecute.mockRejectedValue(new Error("DB connection failed"));
    await expect(
      evaluateNotificationRules("case_created", { title: "Test", priority: "high" })
    ).resolves.toBeUndefined();
  });
});
