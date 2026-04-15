import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock notifyOwner before importing the module
const mockNotifyOwner = vi.fn().mockResolvedValue(true);
vi.mock("./_core/notification", () => ({
  notifyOwner: (...args: any[]) => mockNotifyOwner(...args),
}));

// Mock runHealthChecks
const mockRunHealthChecks = vi.fn();
vi.mock("./health", () => ({
  runHealthChecks: (...args: any[]) => mockRunHealthChecks(...args),
}));

import {
  resetAlertingState,
  triggerAlertingCycle,
  getAlertingState,
} from "./healthAlerting";

function makeCheck(
  name: string,
  status: "ok" | "warn" | "error",
  message?: string
) {
  return { name, status, message, duration_ms: 5, detail: {} };
}

describe("Health Alerting", () => {
  beforeEach(() => {
    resetAlertingState();
    mockNotifyOwner.mockClear();
    mockRunHealthChecks.mockReset();
  });

  describe("Baseline establishment", () => {
    it("should establish baseline on first run without sending alerts", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
        makeCheck("table_count", "ok"),
        makeCheck("migration_status", "warn"),
      ]);

      await triggerAlertingCycle();

      // Should NOT notify on first run (baseline)
      expect(mockNotifyOwner).not.toHaveBeenCalled();

      // State should be populated
      const state = getAlertingState();
      expect(state.size).toBe(3);
      expect(state.get("db_connectivity")?.status).toBe("ok");
      expect(state.get("migration_status")?.status).toBe("warn");
    });

    it("should not alert even if checks are in error state on first run", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Connection refused"),
      ]);

      await triggerAlertingCycle();

      expect(mockNotifyOwner).not.toHaveBeenCalled();
      expect(getAlertingState().get("db_connectivity")?.status).toBe("error");
    });
  });

  describe("Degradation alerts", () => {
    it("should send alert when check transitions from ok to error", async () => {
      // First run: baseline
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
        makeCheck("table_count", "ok"),
      ]);
      await triggerAlertingCycle();

      // Second run: db goes down
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Connection refused"),
        makeCheck("table_count", "ok"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
      const call = mockNotifyOwner.mock.calls[0][0];
      expect(call.title).toContain("db_connectivity");
      expect(call.title).toContain("error");
      expect(call.content).toContain("degraded");
    });

    it("should send alert when check transitions from ok to warn", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("cases_sla_breach", "ok"),
      ]);
      await triggerAlertingCycle();

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("cases_sla_breach", "warn"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
      const call = mockNotifyOwner.mock.calls[0][0];
      expect(call.title).toContain("cases_sla_breach");
      expect(call.title).toContain("warn");
    });

    it("should send alert when check escalates from warn to error", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("table_count", "warn"),
      ]);
      await triggerAlertingCycle();

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("table_count", "error", "15 tables missing"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
      const call = mockNotifyOwner.mock.calls[0][0];
      expect(call.content).toContain("degraded");
    });

    it("should consolidate multiple degradations into one alert", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
        makeCheck("table_count", "ok"),
        makeCheck("migration_status", "ok"),
      ]);
      await triggerAlertingCycle();

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Connection refused"),
        makeCheck("table_count", "error", "Tables missing"),
        makeCheck("migration_status", "ok"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
      const call = mockNotifyOwner.mock.calls[0][0];
      expect(call.title).toContain("2 checks degraded");
      expect(call.content).toContain("db_connectivity");
      expect(call.content).toContain("table_count");
    });
  });

  describe("Recovery alerts", () => {
    it("should send recovery alert when check transitions from error to ok", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Connection refused"),
      ]);
      await triggerAlertingCycle();

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
      const call = mockNotifyOwner.mock.calls[0][0];
      expect(call.title).toContain("Recovered");
      expect(call.title).toContain("OK");
    });

    it("should send recovery alert when check transitions from warn to ok", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("cases_sla_breach", "warn"),
      ]);
      await triggerAlertingCycle();

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("cases_sla_breach", "ok"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).toHaveBeenCalledTimes(1);
      const call = mockNotifyOwner.mock.calls[0][0];
      expect(call.title).toContain("Recovered");
    });
  });

  describe("No-op scenarios", () => {
    it("should not alert when status remains the same", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
      ]);
      await triggerAlertingCycle();

      // Same status
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).not.toHaveBeenCalled();
    });

    it("should not alert when error persists without transition", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Connection refused"),
      ]);
      await triggerAlertingCycle();

      // Still error
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Connection refused"),
      ]);
      await triggerAlertingCycle();

      expect(mockNotifyOwner).not.toHaveBeenCalled();
    });
  });

  describe("State management", () => {
    it("should track state for all checks", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
        makeCheck("table_count", "warn"),
        makeCheck("migration_status", "error", "Missing migrations"),
      ]);
      await triggerAlertingCycle();

      const state = getAlertingState();
      expect(state.size).toBe(3);
      expect(state.get("db_connectivity")?.status).toBe("ok");
      expect(state.get("table_count")?.status).toBe("warn");
      expect(state.get("migration_status")?.status).toBe("error");
    });

    it("should reset state correctly", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
      ]);
      await triggerAlertingCycle();

      expect(getAlertingState().size).toBe(1);

      resetAlertingState();

      expect(getAlertingState().size).toBe(0);
    });

    it("should update lastAlertedAt when alert is fired", async () => {
      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
      ]);
      await triggerAlertingCycle();

      // No alert yet
      expect(getAlertingState().get("db_connectivity")?.lastAlertedAt).toBeNull();

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Down"),
      ]);
      await triggerAlertingCycle();

      // Alert fired — lastAlertedAt should be set
      const state = getAlertingState().get("db_connectivity");
      expect(state?.lastAlertedAt).toBeGreaterThan(0);
    });
  });

  describe("Error handling", () => {
    it("should not crash when health checks throw", async () => {
      mockRunHealthChecks.mockRejectedValue(new Error("DB unreachable"));

      // Should not throw
      await expect(triggerAlertingCycle()).resolves.toBeUndefined();
    });

    it("should not crash when notifyOwner fails", async () => {
      mockNotifyOwner.mockRejectedValue(new Error("SMTP down"));

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "ok"),
      ]);
      await triggerAlertingCycle();

      mockRunHealthChecks.mockResolvedValue([
        makeCheck("db_connectivity", "error", "Down"),
      ]);

      // Should not throw even if notification fails
      await expect(triggerAlertingCycle()).resolves.toBeUndefined();
    });
  });
});
