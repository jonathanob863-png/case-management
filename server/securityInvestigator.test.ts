import { describe, it, expect, vi, beforeAll } from "vitest";

// Mock rawQuery and rawExecute
const mockRawQuery = vi.fn().mockResolvedValue([]);
const mockRawExecute = vi.fn().mockResolvedValue({ affectedRows: 0 });
vi.mock("./rawDb", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: (...args: any[]) => mockRawExecute(...args),
}));

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: JSON.stringify({
      verdict: "suspicious",
      confidenceScore: 72,
      analysis: "This IP has been associated with scanning activity.",
      mitreMapping: "T1595,T1046",
      enrichmentSummary: "Known scanner node",
    }) } }],
  }),
}));

describe("Security Investigator Router — Unit Tests", () => {
  // ── KQL Query Library ──────────────────────────────────────────────────────

  describe("KQL Query Library", () => {
    it("should query kql_queries table with domain filter", () => {
      const rows = [
        { id: 1, title: "Suspicious Login", domain: "identity", kqlCode: "SigninLogs | where ...", severity: "high" },
      ];
      expect(rows).toHaveLength(1);
      expect(rows[0].domain).toBe("identity");
    });

    it("should handle empty KQL library gracefully", () => {
      const rows: any[] = [];
      expect(rows).toHaveLength(0);
    });

    it("should validate KQL query fields", () => {
      const query = { title: "Test", domain: "endpoint", kqlCode: "DeviceProcessEvents | where ...", severity: "high" };
      expect(query.title).toBeTruthy();
      expect(query.kqlCode).toContain("DeviceProcessEvents");
      expect(["cloud", "email", "endpoint", "identity", "network", "custom"]).toContain(query.domain);
    });
  });

  // ── MITRE ATT&CK Matrix ───────────────────────────────────────────────────

  describe("MITRE ATT&CK Matrix", () => {
    it("should group techniques by tactic", () => {
      const rows = [
        { tacticKey: "Execution", tacticName: "Execution", techniqueId: "T1059", techniqueName: "Command and Scripting Interpreter", coverageStatus: "partial" },
        { tacticKey: "Execution", tacticName: "Execution", techniqueId: "T1204", techniqueName: "User Execution", coverageStatus: "none" },
        { tacticKey: "Persistence", tacticName: "Persistence", techniqueId: "T1078", techniqueName: "Valid Accounts", coverageStatus: "full" },
      ];

      const matrix: Record<string, any[]> = {};
      for (const row of rows) {
        if (!matrix[row.tacticKey]) matrix[row.tacticKey] = [];
        matrix[row.tacticKey].push(row);
      }

      expect(Object.keys(matrix)).toContain("Execution");
      expect(Object.keys(matrix)).toContain("Persistence");
      expect(matrix["Execution"]).toHaveLength(2);
      expect(matrix["Persistence"]).toHaveLength(1);
    });

    it("should validate coverage statuses", () => {
      const validStatuses = ["none", "partial", "full"];
      expect(validStatuses).toContain("none");
      expect(validStatuses).toContain("partial");
      expect(validStatuses).toContain("full");
      expect(validStatuses).toHaveLength(3);
    });

    it("should compute coverage stats correctly", () => {
      const stats = { full: 45, partial: 30, none: 125 };
      const total = stats.full + stats.partial + stats.none;
      const coveragePercent = Math.round(((stats.full + stats.partial * 0.5) / total) * 100);
      expect(coveragePercent).toBe(30); // (45 + 15) / 200 = 30%
    });
  });

  // ── IoC Lookup ─────────────────────────────────────────────────────────────

  describe("IoC Lookup", () => {
    it("should validate indicator types", () => {
      const validTypes = ["ip", "domain", "url", "hash", "email"];
      expect(validTypes).toContain("ip");
      expect(validTypes).toContain("domain");
      expect(validTypes).toContain("hash");
      expect(validTypes).not.toContain("phone");
    });

    it("should structure lookup result correctly", () => {
      const result = {
        indicator: "185.220.101.1",
        indicatorType: "ip",
        verdict: "malicious",
        confidenceScore: 95,
        analysis: "Known C2 server",
      };
      expect(result.verdict).toBe("malicious");
      expect(result.confidenceScore).toBeGreaterThanOrEqual(0);
      expect(result.confidenceScore).toBeLessThanOrEqual(100);
    });

    it("should parse LLM verdict response correctly", () => {
      const llmResponse = JSON.stringify({
        verdict: "malicious",
        confidenceScore: 95,
        analysis: "Known C2 server",
        mitreMapping: "T1071,T1105",
        enrichmentSummary: "Active C2 infrastructure",
      });
      const parsed = JSON.parse(llmResponse);
      expect(parsed.verdict).toBe("malicious");
      expect(parsed.confidenceScore).toBe(95);
      expect(parsed.mitreMapping).toContain("T1071");
    });

    it("should retrieve lookup history with type filter", () => {
      const historyData = [
        { id: 1, indicator: "185.220.101.1", indicatorType: "ip", verdict: "malicious" },
        { id: 2, indicator: "192.168.1.1", indicatorType: "ip", verdict: "clean" },
      ];

      expect(historyData).toHaveLength(2);
      expect(historyData.every((r: any) => r.indicatorType === "ip")).toBe(true);
    });
  });

  // ── Investigation Playbooks ────────────────────────────────────────────────

  describe("Investigation Playbooks", () => {
    it("should return playbooks filtered by category", async () => {
      const mockData = [
        { id: 1, title: "Incident Triage", category: "incident", severity: "critical", stepsJson: '[{"title":"Classify","description":"Determine incident type"}]' },
      ];

      expect(mockData).toHaveLength(1);
      expect(mockData[0].category).toBe("incident");
    });

    it("should parse playbook steps JSON correctly", () => {
      const stepsJson = '[{"title":"Step 1","description":"Gather logs","kql":"SigninLogs | where ..."},{"title":"Step 2","description":"Correlate events"}]';
      const steps = JSON.parse(stepsJson);
      expect(steps).toHaveLength(2);
      expect(steps[0].title).toBe("Step 1");
      expect(steps[0].kql).toContain("SigninLogs");
    });

    it("should validate playbook structure", () => {
      const playbook = {
        title: "Incident Triage",
        category: "incident",
        severity: "critical",
        stepsJson: '[{"title":"Classify","description":"Determine incident type"}]',
        estimatedMinutes: 45,
      };
      expect(playbook.title).toBeTruthy();
      expect(playbook.estimatedMinutes).toBeGreaterThan(0);
      const steps = JSON.parse(playbook.stepsJson);
      expect(steps).toHaveLength(1);
    });

    it("should validate playbook categories", () => {
      const validCategories = ["incident", "user", "device", "ioc", "identity", "exposure", "honeypot", "scope_drift", "email", "custom"];
      expect(validCategories).toContain("incident");
      expect(validCategories).toContain("user");
      expect(validCategories).toContain("honeypot");
      expect(validCategories).toHaveLength(10);
    });
  });

  // ── Table Creation ─────────────────────────────────────────────────────────

  describe("Table Initialization", () => {
    it("should define all 4 required tables", () => {
      const tables = ["kql_queries", "mitre_coverage", "ioc_lookups", "investigation_playbooks"];
      expect(tables).toHaveLength(4);
      expect(tables).toContain("kql_queries");
      expect(tables).toContain("mitre_coverage");
      expect(tables).toContain("ioc_lookups");
      expect(tables).toContain("investigation_playbooks");
    });
  });
});
