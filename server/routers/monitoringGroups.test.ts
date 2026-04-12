import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawQuery and rawExecute
const mockRawQuery = vi.fn();
const mockRawExecute = vi.fn();
vi.mock("../rawDb", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: (...args: any[]) => mockRawExecute(...args),
}));

// Mock notification
vi.mock("../_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

// Mock cache
vi.mock("../cache", () => ({
  cacheDel: vi.fn(),
}));

// Import the router after mocks
import { monitoringGroupsRouter } from "./monitoringGroups";

describe("monitoringGroups router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("list", () => {
    it("returns all groups when no filters", async () => {
      const mockGroups = [
        { id: 1, name: "Test Group", mg_status: "active", entryCount: 5, escalatedCount: 1 },
        { id: 2, name: "Another Group", mg_status: "paused", entryCount: 0, escalatedCount: 0 },
      ];
      mockRawQuery.mockResolvedValueOnce(mockGroups);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.list({});
      expect(result).toHaveLength(2);
      expect(result[0].name).toBe("Test Group");
      expect(mockRawQuery).toHaveBeenCalledTimes(1);
    });

    it("filters by status", async () => {
      mockRawQuery.mockResolvedValueOnce([{ id: 1, name: "Active Group", mg_status: "active" }]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.list({ status: "active" });
      expect(result).toHaveLength(1);
      const queryCall = mockRawQuery.mock.calls[0];
      expect(queryCall[1]).toContain("active");
    });
  });

  describe("get", () => {
    it("returns group with entries", async () => {
      mockRawQuery
        .mockResolvedValueOnce([{ id: 1, name: "Test Group", mg_status: "active" }])
        .mockResolvedValueOnce([
          { id: 10, groupId: 1, mge_title: "Entry 1", mge_severity: "high" },
          { id: 11, groupId: 1, mge_title: "Entry 2", mge_severity: "low" },
        ]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.get({ id: 1 });
      expect(result.name).toBe("Test Group");
      expect(result.entries).toHaveLength(2);
    });

    it("throws NOT_FOUND for missing group", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      await expect(caller.get({ id: 999 })).rejects.toThrow("Monitoring group not found");
    });
  });

  describe("create", () => {
    it("creates a group and returns id", async () => {
      mockRawExecute.mockResolvedValueOnce([{ insertId: 42 }]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.create({
        name: "New Group",
        description: "Test description",
        priority: "high",
        cadence: "daily",
        status: "active",
      });
      expect(result.success).toBe(true);
      expect(result.id).toBe(42);
    });
  });

  describe("addEntry", () => {
    it("adds an entry to a group", async () => {
      mockRawExecute.mockResolvedValueOnce([{ insertId: 100 }]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.addEntry({
        groupId: 1,
        title: "New finding",
        content: "Details about the finding",
        severity: "high",
        sentiment: "negative",
      });
      expect(result.success).toBe(true);
      expect(result.id).toBe(100);
    });
  });

  describe("escalateEntry", () => {
    it("escalates an entry and sends notifications", async () => {
      // Mock entry lookup
      mockRawQuery.mockResolvedValueOnce([{ id: 10, groupId: 1, mge_title: "Suspicious Activity", mge_severity: "high" }]);
      // Mock group lookup
      mockRawQuery.mockResolvedValueOnce([{ id: 1, name: "Test Group", requesterName: "John Doe", linkedCaseId: 5, linkedCaseRef: "CASE-001" }]);
      // Mock update entry
      mockRawExecute.mockResolvedValueOnce([{}]);
      // Mock notification insert
      mockRawExecute.mockResolvedValueOnce([{}]);
      // Mock case note insert
      mockRawExecute.mockResolvedValueOnce([{}]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test Analyst", email: "analyst@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.escalateEntry({
        entryId: 10,
        escalationNotes: "This needs immediate attention",
      });
      expect(result.success).toBe(true);
      expect(result.escalatedTo).toBe("John Doe");
    });
  });

  describe("dismissEntry", () => {
    it("dismisses an entry with reason", async () => {
      mockRawExecute.mockResolvedValueOnce([{}]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.dismissEntry({
        entryId: 10,
        reason: "False positive",
      });
      expect(result.success).toBe(true);
    });
  });

  describe("stats", () => {
    it("returns aggregate stats", async () => {
      mockRawQuery.mockResolvedValueOnce([{
        totalGroups: 5, activeGroups: 3, pausedGroups: 1,
        criticalGroups: 1, totalEntries: 50, totalEscalated: 8, entries24h: 12,
      }]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.stats();
      expect(result.totalGroups).toBe(5);
      expect(result.activeGroups).toBe(3);
      expect(result.totalEscalated).toBe(8);
    });
  });

  describe("bulkImport", () => {
    it("imports OSINT entries into a monitoring group", async () => {
      // Mock group lookup
      mockRawQuery.mockResolvedValueOnce([{ id: 1, name: "Test Group" }]);
      // Mock OSINT entries fetch
      mockRawQuery.mockResolvedValueOnce([
        { id: 100, title: "Threat 1", summary: "Details", source: "RSS", source_url: "https://example.com", severity: "high", monitor_id: "cyber", region: "EMEA", category: "cyber" },
        { id: 101, title: "Threat 2", summary: "More details", source: "Manual", source_url: null, severity: "low", monitor_id: "physical", region: "APAC", category: "physical" },
      ]);
      // Mock duplicate check
      mockRawQuery.mockResolvedValueOnce([{ razorEntryId: 100 }]); // entry 100 already imported
      // Mock insert for entry 101
      mockRawExecute.mockResolvedValueOnce([{}]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.bulkImport({ groupId: 1, entryIds: [100, 101] });
      expect(result.success).toBe(true);
      expect(result.imported).toBe(1);
      expect(result.skipped).toBe(1);
      expect(result.total).toBe(2);
    });

    it("throws NOT_FOUND for missing group", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      await expect(caller.bulkImport({ groupId: 999, entryIds: [1] })).rejects.toThrow("Monitoring group not found");
    });

    it("throws NOT_FOUND when no OSINT entries match", async () => {
      mockRawQuery.mockResolvedValueOnce([{ id: 1, name: "Test Group" }]);
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      await expect(caller.bulkImport({ groupId: 1, entryIds: [999] })).rejects.toThrow("No OSINT entries found");
    });
  });

  describe("delete", () => {
    it("deletes group and its entries", async () => {
      mockRawExecute.mockResolvedValueOnce([{}]); // delete entries
      mockRawExecute.mockResolvedValueOnce([{}]); // delete group

      const caller = monitoringGroupsRouter.createCaller({
        user: { id: 1, tenantId: 1, role: "admin", name: "Test", email: "test@test.com" },
        req: {} as any,
        res: {} as any,
      } as any);

      const result = await caller.delete({ id: 1 });
      expect(result.success).toBe(true);
      expect(mockRawExecute).toHaveBeenCalledTimes(2);
    });
  });
});
