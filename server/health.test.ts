import { describe, expect, it, vi, beforeEach } from "vitest";
import type { HealthCheck } from "./health";

// Mock mysql2/promise
const mockExecute = vi.fn();
const mockEnd = vi.fn();
const mockCreateConnection = vi.fn().mockResolvedValue({
  execute: mockExecute,
  end: mockEnd,
});

vi.mock("mysql2/promise", () => ({
  default: { createConnection: (...args: any[]) => mockCreateConnection(...args) },
  createConnection: (...args: any[]) => mockCreateConnection(...args),
}));

// Mock fs for schema/journal reads
vi.mock("fs", () => ({
  default: {
    readFileSync: vi.fn((filePath: string) => {
      if (filePath.includes("schema.ts")) {
        // Simulate 5 tables in schema
        return `
          export const users = mysqlTable("users", {});
          export const cases = mysqlTable("cases", {});
          export const audits = mysqlTable("audits", {});
          export const reports = mysqlTable("reports", {});
          export const settings = mysqlTable("settings", {});
        `;
      }
      if (filePath.includes("_journal.json")) {
        return JSON.stringify({
          entries: [
            { idx: 0, tag: "0000_initial" },
            { idx: 1, tag: "0001_second" },
            { idx: 2, tag: "0002_third" },
          ],
        });
      }
      throw new Error("File not found");
    }),
  },
  readFileSync: vi.fn((filePath: string) => {
    if (filePath.includes("schema.ts")) {
      return `
        export const users = mysqlTable("users", {});
        export const cases = mysqlTable("cases", {});
        export const audits = mysqlTable("audits", {});
        export const reports = mysqlTable("reports", {});
        export const settings = mysqlTable("settings", {});
      `;
    }
    if (filePath.includes("_journal.json")) {
      return JSON.stringify({
        entries: [
          { idx: 0, tag: "0000_initial" },
          { idx: 1, tag: "0001_second" },
          { idx: 2, tag: "0002_third" },
        ],
      });
    }
    throw new Error("File not found");
  }),
}));

describe("health checks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = "mysql://test:test@localhost/test";

    // Default mock: all queries succeed with reasonable data
    mockExecute.mockImplementation((sql: string) => {
      if (sql === "SELECT 1") return [[{ 1: 1 }]];
      if (sql.includes("information_schema.TABLES")) return [[{ cnt: 5 }]];
      if (sql.includes("__drizzle_migrations")) return [[{ cnt: 3 }]];
      if (sql.includes("cases") && sql.includes("NOT IN")) return [[{ cnt: 12 }]];
      if (sql.includes("cases") && sql.includes("DATE_SUB")) return [[{ cnt: 2 }]];
      if (sql.includes("razor_osint_entries") && sql.includes("severity")) return [[{ cnt: 3 }]];
      if (sql.includes("iso_audits") && sql.includes("completed")) return [[{ cnt: 8 }]];
      if (sql.includes("iso_audits")) return [[{ cnt: 10 }]];
      if (sql.includes("iso_corrective_actions")) return [[{ cnt: 1 }]];
      if (sql.includes("escalations")) return [[{ cnt: 2 }]];
      if (sql.includes("country_risk_register")) return [[{ cnt: 4 }]];
      if (sql.includes("razor_osint_entries") && sql.includes("total_entries")) return [[{ total_entries: 50, entries_24h: 5 }]];
      if (sql.includes("razor_watchlist")) return [[{ active_watchlist: 3 }]];
      return [[{}]];
    });
  });

  it("returns all 11 checks when database is healthy", async () => {
    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();

    expect(checks).toHaveLength(11);
    expect(checks.every((c: HealthCheck) => c.status !== "error")).toBe(true);

    // Verify check names
    const names = checks.map((c: HealthCheck) => c.name);
    expect(names).toContain("db_connectivity");
    expect(names).toContain("table_count");
    expect(names).toContain("migration_status");
    expect(names).toContain("cases_open_count");
    expect(names).toContain("cases_sla_breach");
    expect(names).toContain("razor_critical_24h");
    expect(names).toContain("iso_compliance");
    expect(names).toContain("iso_overdue_actions");
    expect(names).toContain("escalations_open");
    expect(names).toContain("country_risk_high");
    expect(names).toContain("razor_dashboard_stats");
  });

  it("reports table_count as ok when actual matches expected", async () => {
    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();
    const tableCheck = checks.find((c: HealthCheck) => c.name === "table_count");

    expect(tableCheck).toBeDefined();
    expect(tableCheck!.status).toBe("ok");
    expect(tableCheck!.detail?.actual_tables).toBe(5);
    expect(tableCheck!.detail?.expected_tables).toBe(5);
    expect(tableCheck!.detail?.missing_tables).toBe(0);
  });

  it("reports migration_status as ok when all migrations applied", async () => {
    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();
    const migrationCheck = checks.find((c: HealthCheck) => c.name === "migration_status");

    expect(migrationCheck).toBeDefined();
    expect(migrationCheck!.status).toBe("ok");
    expect(migrationCheck!.detail?.applied_migrations).toBe(3);
    expect(migrationCheck!.detail?.expected_migrations).toBe(3);
    expect(migrationCheck!.detail?.pending_migrations).toBe(0);
    expect(migrationCheck!.detail?.latest_migration_tag).toBe("0002_third");
  });

  it("reports migration_status as warn when migrations are pending", async () => {
    // Override: only 1 migration applied but 3 expected
    mockExecute.mockImplementation((sql: string) => {
      if (sql === "SELECT 1") return [[{ 1: 1 }]];
      if (sql.includes("information_schema.TABLES")) return [[{ cnt: 5 }]];
      if (sql.includes("__drizzle_migrations")) return [[{ cnt: 1 }]];
      return [[{ cnt: 0 }]];
    });

    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();
    const migrationCheck = checks.find((c: HealthCheck) => c.name === "migration_status");

    expect(migrationCheck).toBeDefined();
    expect(migrationCheck!.status).toBe("warn");
    expect(migrationCheck!.detail?.pending_migrations).toBe(2);
  });

  it("reports cases_sla_breach as warn when many breaches exist", async () => {
    mockExecute.mockImplementation((sql: string) => {
      if (sql === "SELECT 1") return [[{ 1: 1 }]];
      if (sql.includes("information_schema.TABLES")) return [[{ cnt: 5 }]];
      if (sql.includes("__drizzle_migrations")) return [[{ cnt: 3 }]];
      if (sql.includes("cases") && sql.includes("DATE_SUB")) return [[{ cnt: 15 }]];
      if (sql.includes("cases")) return [[{ cnt: 20 }]];
      return [[{ cnt: 0 }]];
    });

    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();
    const slaCheck = checks.find((c: HealthCheck) => c.name === "cases_sla_breach");

    expect(slaCheck).toBeDefined();
    expect(slaCheck!.status).toBe("warn");
    expect(slaCheck!.detail?.breached_cases).toBe(15);
  });

  it("includes detail objects with operational metrics", async () => {
    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();

    // Verify detail objects exist on operational checks
    const casesCheck = checks.find((c: HealthCheck) => c.name === "cases_open_count");
    expect(casesCheck!.detail).toHaveProperty("open_cases");

    const razorCheck = checks.find((c: HealthCheck) => c.name === "razor_dashboard_stats");
    expect(razorCheck!.detail).toHaveProperty("total_entries");
    expect(razorCheck!.detail).toHaveProperty("entries_24h");
    expect(razorCheck!.detail).toHaveProperty("active_watchlist");

    const isoCheck = checks.find((c: HealthCheck) => c.name === "iso_compliance");
    expect(isoCheck!.detail).toHaveProperty("compliance_rate_pct");
  });

  it("handles database connection failure gracefully", async () => {
    mockExecute.mockRejectedValue(new Error("Connection refused"));

    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();

    // First check (db_connectivity) should be error
    const dbCheck = checks.find((c: HealthCheck) => c.name === "db_connectivity");
    expect(dbCheck).toBeDefined();
    expect(dbCheck!.status).toBe("error");
    expect(dbCheck!.message).toContain("Connection refused");
  });

  it("always calls conn.end() even on failure", async () => {
    mockExecute.mockRejectedValue(new Error("Query failed"));

    const { runHealthChecks } = await import("./health");
    await runHealthChecks();

    expect(mockEnd).toHaveBeenCalled();
  });

  it("each check includes duration_ms", async () => {
    const { runHealthChecks } = await import("./health");
    const checks = await runHealthChecks();

    for (const check of checks) {
      expect(check.duration_ms).toBeDefined();
      expect(typeof check.duration_ms).toBe("number");
      expect(check.duration_ms).toBeGreaterThanOrEqual(0);
    }
  });
});
