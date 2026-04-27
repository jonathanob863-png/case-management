/**
 * Tests for InfoTooltip shared component and tooltip descriptor integration.
 *
 * These tests verify:
 * 1. The shared InfoTooltip component exports correctly
 * 2. Tooltip descriptors in each module have the required shape
 * 3. No duplicate or missing tooltip keys relative to their navigation items
 */
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

const CLIENT_SRC = path.resolve(__dirname, "..", "client", "src");

describe("InfoTooltip shared component", () => {
  it("exports InfoTooltip function and TooltipDescriptor type from components/InfoTooltip.tsx", () => {
    const filePath = path.join(CLIENT_SRC, "components", "InfoTooltip.tsx");
    expect(fs.existsSync(filePath)).toBe(true);

    const content = fs.readFileSync(filePath, "utf-8");
    // Exports the component
    expect(content).toContain("export function InfoTooltip");
    // Exports the type
    expect(content).toContain("export interface TooltipDescriptor");
    // Has required fields
    expect(content).toContain("title: string");
    expect(content).toContain("summary: string");
    expect(content).toContain("details: string");
  });
});

describe("Tooltip descriptors have correct shape", () => {
  /**
   * Helper: extract all tooltip descriptor objects from a file's source code.
   * Looks for patterns like `key: { title: "...", summary: "...", details: "..." }`
   */
  function extractTooltipKeys(content: string, varName: string): string[] {
    // Match the variable declaration block
    const regex = new RegExp(`const\\s+${varName}[^=]*=\\s*\\{([\\s\\S]*?)\\};`, "m");
    const match = content.match(regex);
    if (!match) return [];
    const block = match[1];
    // Extract keys (handles both quoted and unquoted keys)
    const keyRegex = /["']?(\w[\w-]*)["']?\s*:\s*\{/g;
    const keys: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = keyRegex.exec(block)) !== null) {
      if (m[1] !== "title" && m[1] !== "summary" && m[1] !== "details") {
        keys.push(m[1]);
      }
    }
    return keys;
  }

  it("IntelHub has tooltips for all 6 layers + main hub tooltip", () => {
    const filePath = path.join(CLIENT_SRC, "pages", "IntelHub.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Main tooltip
    expect(content).toContain("INTEL_HUB_TOOLTIP");
    expect(content).toContain("InfoTooltip");

    // Layer tooltips
    const layerKeys = extractTooltipKeys(content, "LAYER_TOOLTIPS");
    expect(layerKeys).toContain("razor");
    expect(layerKeys).toContain("locations");
    expect(layerKeys).toContain("personnel");
    expect(layerKeys).toContain("alerts");
    expect(layerKeys).toContain("countryRisk");
    expect(layerKeys).toContain("uploaded");
    expect(layerKeys.length).toBe(6);
  });

  it("Razor has tooltips for all 12 nav tabs", () => {
    const filePath = path.join(CLIENT_SRC, "pages", "Razor.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    const keys = extractTooltipKeys(content, "RAZOR_TOOLTIPS");
    const expected = [
      "central", "monitors", "map", "search", "sentinel",
      "escalations", "brief", "watchlist", "feeds",
      "monitoring", "autoescalation", "worldmonitor",
    ];
    for (const k of expected) {
      expect(keys).toContain(k);
    }
    expect(keys.length).toBe(12);
  });

  it("KycAmlHub has tooltips for all 5 tabs", () => {
    const filePath = path.join(CLIENT_SRC, "pages", "KycAmlHub.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    const keys = extractTooltipKeys(content, "KYC_TOOLTIPS");
    const expected = ["profiles", "aml-search", "red-flags", "ai-analysis", "osint-verify"];
    for (const k of expected) {
      expect(keys).toContain(k);
    }
    expect(keys.length).toBe(5);
  });

  it("FinancialIntelligence has tooltips for all 6 tabs", () => {
    const filePath = path.join(CLIENT_SRC, "pages", "FinancialIntelligence.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    const keys = extractTooltipKeys(content, "FI_TOOLTIPS");
    const expected = ["network", "typology", "sar", "sanctions", "ubo", "sow"];
    for (const k of expected) {
      expect(keys).toContain(k);
    }
    expect(keys.length).toBe(6);
  });

  it("FinancialInvestigations has tooltips for all 7 tabs", () => {
    const filePath = path.join(CLIENT_SRC, "pages", "FinancialInvestigations.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    const keys = extractTooltipKeys(content, "FIN_INV_TOOLTIPS");
    const expected = ["dd", "pep", "sanc", "reg", "peplist", "audit", "osint"];
    for (const k of expected) {
      expect(keys).toContain(k);
    }
    expect(keys.length).toBe(7);
  });

  it("FinancialCrimeReport has tooltips for all 10 sections", () => {
    const filePath = path.join(CLIENT_SRC, "pages", "FinancialCrimeReport.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    const keys = extractTooltipKeys(content, "FCR_SECTION_TOOLTIPS");
    const expected = [
      "execSummary", "subjectEntityOverview", "transactionTimeline",
      "sourceOfFundsAnalysis", "beneficialOwnership", "adverseMediaSanctions",
      "regulatoryFilings", "financialIntelligence", "findingsTypologies", "recommendations",
    ];
    for (const k of expected) {
      expect(keys).toContain(k);
    }
    expect(keys.length).toBe(10);
  });

  it("ComplianceHub uses shared InfoTooltip component", () => {
    const filePath = path.join(CLIENT_SRC, "pages", "ComplianceHub.tsx");
    const content = fs.readFileSync(filePath, "utf-8");

    // Uses the shared component import
    expect(content).toContain("InfoTooltip as SharedInfoTooltip");
    expect(content).toContain("@/components/InfoTooltip");

    // Has MODULE_DESCRIPTIONS for all 9 views
    const keys = extractTooltipKeys(content, "MODULE_DESCRIPTIONS");
    const expected = [
      "gdpr-breach", "gdpr-compliance", "iso-audit", "nist-csf",
      "soc2", "sox", "itil", "periodic-reviews", "risk-assessment",
    ];
    for (const k of expected) {
      expect(keys).toContain(k);
    }
    expect(keys.length).toBe(9);
  });

  it("all tooltip descriptors have non-empty title, summary, and details", () => {
    const files = [
      { file: "IntelHub.tsx", vars: ["LAYER_TOOLTIPS"] },
      { file: "Razor.tsx", vars: ["RAZOR_TOOLTIPS"] },
      { file: "KycAmlHub.tsx", vars: ["KYC_TOOLTIPS"] },
      { file: "FinancialIntelligence.tsx", vars: ["FI_TOOLTIPS"] },
      { file: "FinancialInvestigations.tsx", vars: ["FIN_INV_TOOLTIPS"] },
      { file: "FinancialCrimeReport.tsx", vars: ["FCR_SECTION_TOOLTIPS"] },
      { file: "ComplianceHub.tsx", vars: ["MODULE_DESCRIPTIONS"] },
    ];

    for (const { file, vars } of files) {
      const filePath = path.join(CLIENT_SRC, "pages", file);
      const content = fs.readFileSync(filePath, "utf-8");

      for (const varName of vars) {
        // Verify each tooltip block contains title, summary, details strings
        const regex = new RegExp(`const\\s+${varName}[^=]*=\\s*\\{([\\s\\S]*?)\\};`, "m");
        const match = content.match(regex);
        expect(match, `${varName} not found in ${file}`).toBeTruthy();

        if (match) {
          const block = match[1];
          // Every tooltip entry should have non-empty title, summary, details
          const titleMatches = block.match(/title:\s*["'`]([^"'`]+)["'`]/g) ?? [];
          const summaryMatches = block.match(/summary:\s*["'`]([^"'`]+)["'`]/g) ?? [];
          const detailsMatches = block.match(/details:\s*["'`]([^"'`]+)["'`]/g) ?? [];

          expect(titleMatches.length, `${varName} in ${file} missing titles`).toBeGreaterThan(0);
          expect(summaryMatches.length, `${varName} in ${file} missing summaries`).toBeGreaterThan(0);
          expect(detailsMatches.length, `${varName} in ${file} missing details`).toBeGreaterThan(0);
          // Each should have equal counts
          expect(titleMatches.length).toBe(summaryMatches.length);
          expect(titleMatches.length).toBe(detailsMatches.length);
        }
      }
    }
  });
});
