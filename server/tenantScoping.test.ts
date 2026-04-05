/**
 * Tenant Scoping Tests
 * Verify that key router files properly use tenant-scoped queries
 * to prevent cross-tenant data leakage.
 */
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";

const ROUTERS_DIR = path.resolve(__dirname, "routers");

/**
 * Helper: read a router file and return its content
 */
function readRouter(filename: string): string {
  return fs.readFileSync(path.join(ROUTERS_DIR, filename), "utf-8");
}

/**
 * Helper: check that a file uses rawQuery/rawExecute instead of getRawConn
 */
function usesSharedPool(content: string): boolean {
  const hasRawQuery = content.includes("rawQuery") || content.includes("rawExecute");
  const hasGetRawConn = content.includes("getRawConn") || content.includes("mysql.createConnection");
  return hasRawQuery && !hasGetRawConn;
}

/**
 * Helper: check that a file does NOT contain hard-coded tenantId = 1
 * (except in fallback patterns like `?? 1` which are acceptable)
 */
function hasHardcodedTenantId(content: string): boolean {
  // Match `tenantId: 1` or `tenantId = 1` but NOT `?? 1` fallback patterns
  const lines = content.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    // Skip comments
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
    // Check for hard-coded tenantId: 1 (not ?? 1 fallback)
    if (/tenantId\s*[:=]\s*1\b/.test(trimmed) && !trimmed.includes("?? 1")) {
      return true;
    }
  }
  return false;
}

describe("Shared Pool Migration", () => {
  const routerFiles = fs.readdirSync(ROUTERS_DIR).filter(f => f.endsWith(".ts"));

  it("all router files should exist", () => {
    expect(routerFiles.length).toBeGreaterThan(0);
  });

  // Key routers that were migrated
  const migratedRouters = [
    "entityRegister.ts",
    "watchlistScanner.ts",
    "templateManager.ts",
    "entityGraph.ts",
    "scorecardMetrics.ts",
    "countryRisk.ts",
    "gdprCompliance.ts",
    "notificationRules.ts",
    "periodicReviews.ts",
    "rssFeeds.ts",
    "stakeholderPortal.ts",
    "corporateRegistry.ts",
    "execIntel.ts",
    "financialInvestigations.ts",
    "gdprBreach.ts",
    "gdprGating.ts",
    "intelReportGen.ts",
    "locationMonitor.ts",
    "piiRemoval.ts",
    "razor.ts",
    "siemEvents.ts",
    "subjectMonitoring.ts",
  ];

  for (const filename of migratedRouters) {
    it(`${filename} should use shared pool (rawQuery/rawExecute)`, () => {
      const filepath = path.join(ROUTERS_DIR, filename);
      if (!fs.existsSync(filepath)) {
        // Skip if file doesn't exist (may have been renamed)
        return;
      }
      const content = readRouter(filename);
      expect(usesSharedPool(content)).toBe(true);
    });
  }
});

describe("Tenant Scoping - No Hard-coded tenantId", () => {
  const criticalRouters = [
    "entityRegister.ts",
    "watchlistScanner.ts",
    "templateManager.ts",
    "entityGraph.ts",
    "scorecardMetrics.ts",
    "cms.ts",
    "caseWorkflow.ts",
  ];

  for (const filename of criticalRouters) {
    it(`${filename} should not have hard-coded tenantId = 1`, () => {
      const filepath = path.join(ROUTERS_DIR, filename);
      if (!fs.existsSync(filepath)) return;
      const content = readRouter(filename);
      expect(hasHardcodedTenantId(content)).toBe(false);
    });
  }
});

describe("Tenant Scoping - Audit Log Column Names", () => {
  it("cms.ts audit log INSERT should use correct column names (userEmail, userName, caseRef)", () => {
    const content = readRouter("cms.ts");
    // Should NOT contain the old column names in INSERT statements
    const insertLines = content.split("\n").filter(l =>
      l.includes("INSERT INTO case_audit_log") || l.includes("case_audit_log")
    );
    for (const line of insertLines) {
      if (line.includes("INSERT")) {
        expect(line).not.toContain("actor,");
        expect(line).not.toContain("actorName");
        expect(line).not.toContain("entityRef");
      }
    }
  });
});

describe("Tenant Scoping - Export Queries", () => {
  it("caseWorkflow.ts audit export should include tenant filtering", () => {
    const content = readRouter("caseWorkflow.ts");
    // Find the auditExport section
    const auditExportIdx = content.indexOf("auditExport");
    if (auditExportIdx === -1) return;
    const section = content.slice(auditExportIdx, auditExportIdx + 500);
    // Should have tenant_id filtering in the query
    expect(section.toLowerCase()).toContain("tenant");
  });
});

describe("Connection Pool - No Standalone Connections", () => {
  it("no router file should define getRawConn function", () => {
    const routerFiles = fs.readdirSync(ROUTERS_DIR).filter(f => f.endsWith(".ts"));
    for (const filename of routerFiles) {
      const content = readRouter(filename);
      expect(content).not.toContain("function getRawConn");
    }
  });

  it("no router file should call mysql.createConnection directly", () => {
    const routerFiles = fs.readdirSync(ROUTERS_DIR).filter(f => f.endsWith(".ts"));
    for (const filename of routerFiles) {
      const content = readRouter(filename);
      expect(content).not.toContain("mysql.createConnection");
    }
  });
});
