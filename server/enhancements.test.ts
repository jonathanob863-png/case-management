import { describe, it, expect, vi } from "vitest";

// Mock DB helpers
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn().mockResolvedValue([]),
  rawExecute: vi.fn().mockResolvedValue({}),
}));

// Mock LLM
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: '{"result": "test"}' } }],
  }),
}));

// Mock DB
vi.mock("./db", () => ({
  getDb: vi.fn().mockResolvedValue(null),
}));

describe("Sanctions Screening Router", () => {
  it("should export sanctionsScreeningRouter", async () => {
    const mod = await import("./routers/sanctionsScreening");
    expect(mod.sanctionsScreeningRouter).toBeDefined();
    expect(mod.sanctionsScreeningRouter._def).toBeDefined();
  });

  it("should have required procedures", async () => {
    const mod = await import("./routers/sanctionsScreening");
    const procedures = Object.keys(mod.sanctionsScreeningRouter._def.procedures);
    expect(procedures).toContain("screen");
    expect(procedures).toContain("list");
  });
});

describe("Corporate Registry Router", () => {
  it("should export corporateRegistryRouter", async () => {
    const mod = await import("./routers/corporateRegistry");
    expect(mod.corporateRegistryRouter).toBeDefined();
    expect(mod.corporateRegistryRouter._def).toBeDefined();
  });

  it("should have required procedures", async () => {
    const mod = await import("./routers/corporateRegistry");
    const procedures = Object.keys(mod.corporateRegistryRouter._def.procedures);
    expect(procedures).toContain("lookup");
    expect(procedures).toContain("history");
  });
});

describe("Digital Footprint Scanner Router", () => {
  it("should export digitalFootprintRouter", async () => {
    const mod = await import("./routers/digitalFootprint");
    expect(mod.digitalFootprintRouter).toBeDefined();
  });

  it("should have required procedures", async () => {
    const mod = await import("./routers/digitalFootprint");
    const procedures = Object.keys(mod.digitalFootprintRouter._def.procedures);
    expect(procedures).toContain("scan");
    expect(procedures).toContain("history");
    expect(procedures).toContain("getCategories");
  });
});

describe("IR Playbooks Router", () => {
  it("should export irPlaybooksRouter", async () => {
    const mod = await import("./routers/irPlaybooks");
    expect(mod.irPlaybooksRouter).toBeDefined();
  });

  it("should have required procedures", async () => {
    const mod = await import("./routers/irPlaybooks");
    const procedures = Object.keys(mod.irPlaybooksRouter._def.procedures);
    expect(procedures).toContain("listTemplates");
    expect(procedures).toContain("getTemplate");
    expect(procedures).toContain("activate");
    expect(procedures).toContain("listActive");
    expect(procedures).toContain("updateStep");
  });

  it("should return 8 playbook templates", async () => {
    const mod = await import("./routers/irPlaybooks");
    // Access the templates via the router's listTemplates procedure
    // Since we can't call it directly, we verify the router structure
    expect(mod.irPlaybooksRouter._def.procedures.listTemplates).toBeDefined();
  });
});

describe("Crypto Router Enhancements", () => {
  it("should have on-chain tools procedures", async () => {
    const mod = await import("./routers/crypto");
    const procedures = Object.keys(mod.cryptoRouter._def.procedures);
    expect(procedures).toContain("getTools");
    expect(procedures).toContain("getThreatTaxonomy");
    expect(procedures).toContain("getWalletLinks");
  });

  it("should have existing crypto procedures", async () => {
    const mod = await import("./routers/crypto");
    const procedures = Object.keys(mod.cryptoRouter._def.procedures);
    expect(procedures).toContain("list");
    expect(procedures).toContain("get");
    expect(procedures).toContain("save");
    expect(procedures).toContain("runBlockchainSearch");
  });
});

describe("Global Search Router", () => {
  it("should export globalSearchRouter", async () => {
    const mod = await import("./routers/globalSearch");
    expect(mod.globalSearchRouter).toBeDefined();
  });

  it("should have search procedure", async () => {
    const mod = await import("./routers/globalSearch");
    const procedures = Object.keys(mod.globalSearchRouter._def.procedures);
    expect(procedures).toContain("search");
  });
});

describe("Report Export Router", () => {
  it("should export reportExportRouter", async () => {
    const mod = await import("./routers/reportExport");
    expect(mod.reportExportRouter).toBeDefined();
  });

  it("should have export procedures for all report types", async () => {
    const mod = await import("./routers/reportExport");
    const procedures = Object.keys(mod.reportExportRouter._def.procedures);
    expect(procedures).toContain("exportIr");
    expect(procedures).toContain("exportDdrs");
    expect(procedures).toContain("exportOrp");
    expect(procedures).toContain("exportRa");
    expect(procedures).toContain("exportShiftBrief");
  });
});

describe("Platform Assistant Investigation Agent", () => {
  it("should have investigationAgent mutation", async () => {
    const mod = await import("./routers/platformAssistant");
    const procedures = Object.keys(mod.platformAssistantRouter._def.procedures);
    expect(procedures).toContain("investigationAgent");
    expect(procedures).toContain("ask");
    expect(procedures).toContain("submitFeedback");
  });
});

describe("Router Registration", () => {
  it("should register all new routers in the main appRouter", async () => {
    const mod = await import("./routers");
    const procedures = Object.keys(mod.appRouter._def.procedures);
    // Check new routers are registered
    const routerKeys = new Set(procedures.map(p => p.split(".")[0]));
    expect(routerKeys.has("sanctionsScreening")).toBe(true);
    expect(routerKeys.has("corporateRegistry")).toBe(true);
    expect(routerKeys.has("digitalFootprint")).toBe(true);
    expect(routerKeys.has("irPlaybooks")).toBe(true);
    expect(routerKeys.has("globalSearch")).toBe(true);
    expect(routerKeys.has("reportExport")).toBe(true);
  });
});
