import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock getDb
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockFrom = vi.fn();
const mockWhere = vi.fn();
const mockLimit = vi.fn();
const mockOrderBy = vi.fn();
const mockValues = vi.fn();
const mockSet = vi.fn();

const mockDb = {
  select: mockSelect,
  insert: mockInsert,
  update: mockUpdate,
};

vi.mock("../db", () => ({
  getDb: vi.fn().mockResolvedValue({
    select: (...args: any[]) => {
      mockSelect(...args);
      return {
        from: (...fArgs: any[]) => {
          mockFrom(...fArgs);
          return {
            where: (...wArgs: any[]) => {
              mockWhere(...wArgs);
              return {
                limit: (...lArgs: any[]) => {
                  mockLimit(...lArgs);
                  return [];
                },
                orderBy: (...oArgs: any[]) => {
                  mockOrderBy(...oArgs);
                  return [];
                },
              };
            },
            orderBy: (...oArgs: any[]) => {
              mockOrderBy(...oArgs);
              return [];
            },
            limit: (...lArgs: any[]) => {
              mockLimit(...lArgs);
              return [];
            },
          };
        },
      };
    },
    insert: (...args: any[]) => {
      mockInsert(...args);
      return {
        values: (...vArgs: any[]) => {
          mockValues(...vArgs);
          return { insertId: 1 };
        },
      };
    },
    update: (...args: any[]) => {
      mockUpdate(...args);
      return {
        set: (...sArgs: any[]) => {
          mockSet(...sArgs);
          return {
            where: (...wArgs: any[]) => {
              mockWhere(...wArgs);
              return {};
            },
          };
        },
      };
    },
  }),
}));

// Mock LLM
vi.mock("../_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "AI guidance content here" } }],
  }),
}));

// Mock public APIs
vi.mock("../services/publicApis", () => ({
  whoisLookup: vi.fn().mockResolvedValue({ domain: "test.com", registrar: "Test Registrar" }),
  shodanSearch: vi.fn().mockResolvedValue({ ip: "1.2.3.4", ports: [80, 443] }),
  abuseIpCheck: vi.fn().mockResolvedValue({ abuseScore: 10 }),
  virusTotalLookup: vi.fn().mockResolvedValue({ positives: 0 }),
  otxPulseLookup: vi.fn().mockResolvedValue({ pulses: [] }),
  greynoiseLookup: vi.fn().mockResolvedValue({ classification: "benign" }),
  urlScanSearch: vi.fn().mockResolvedValue({ results: [] }),
  haveibeenpwnedCheck: vi.fn().mockResolvedValue({ breaches: [] }),
  opencorporatesSearch: vi.fn().mockResolvedValue({ companies: [] }),
  sanctionsSearch: vi.fn().mockResolvedValue({ results: [] }),
}));

// Import the engine to test template definitions
import {
  PLAYBOOK_TEMPLATES,
  getEnrichmentInputForApi,
} from "../services/playbookEngine";

describe("Playbook Engine", () => {
  describe("PLAYBOOK_TEMPLATES", () => {
    it("should have at least 5 methodology templates", () => {
      expect(PLAYBOOK_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    });

    it("each template should have required fields", () => {
      for (const tpl of PLAYBOOK_TEMPLATES) {
        expect(tpl.name).toBeTruthy();
        expect(tpl.category).toBeTruthy();
        expect(tpl.description).toBeTruthy();
        expect(tpl.icon).toBeTruthy();
        expect(tpl.difficulty).toBeTruthy();
        expect(tpl.estimatedMinutes).toBeGreaterThan(0);
        expect(Array.isArray(tpl.steps)).toBe(true);
        expect(tpl.steps.length).toBeGreaterThan(0);
        expect(Array.isArray(tpl.tags)).toBe(true);
      }
    });

    it("each step should have name, description, objectives, and checklistItems", () => {
      for (const tpl of PLAYBOOK_TEMPLATES) {
        for (const step of tpl.steps) {
          expect(step.name).toBeTruthy();
          expect(step.description).toBeTruthy();
          expect(Array.isArray(step.objectives)).toBe(true);
          expect(step.objectives.length).toBeGreaterThan(0);
          expect(Array.isArray(step.checklistItems)).toBe(true);
          expect(step.checklistItems.length).toBeGreaterThan(0);
        }
      }
    });

    it("templates should include STRIDE methodology", () => {
      const stride = PLAYBOOK_TEMPLATES.find((t) =>
        t.name.toLowerCase().includes("stride")
      );
      expect(stride).toBeDefined();
      expect(stride!.category).toBe("threat-intel");
    });

    it("templates should include OSINT methodology", () => {
      const osint = PLAYBOOK_TEMPLATES.find(
        (t) =>
          t.name.toLowerCase().includes("osint") ||
          t.tags.some((tag) => tag.toLowerCase().includes("osint"))
      );
      expect(osint).toBeDefined();
    });
  });

  describe("getEnrichmentInputForApi", () => {
    it("should return params for searchOpenCorporates with subject", () => {
      const result = getEnrichmentInputForApi(
        "searchOpenCorporates",
        "Acme Corp",
        { domain: "acme.com" }
      );
      expect(result).toBeDefined();
      expect(result!.query).toBe("Acme Corp");
    });

    it("should return params for geolocateIp with IP metadata", () => {
      const result = getEnrichmentInputForApi(
        "geolocateIp",
        "test-subject",
        { ip: "192.168.1.1" }
      );
      expect(result).toBeDefined();
      expect(result!.ip).toBe("192.168.1.1");
    });

    it("should return params for lookupEmailRep with email metadata", () => {
      const result = getEnrichmentInputForApi(
        "lookupEmailRep",
        "test-subject",
        { email: "test@example.com" }
      );
      expect(result).toBeDefined();
      expect(result!.email).toBe("test@example.com");
    });

    it("should return null for unknown API", () => {
      const result = getEnrichmentInputForApi(
        "nonexistent_api",
        "test",
        {}
      );
      expect(result).toBeNull();
    });

    it("should return null for lookupEmailRep without email", () => {
      const result = getEnrichmentInputForApi(
        "lookupEmailRep",
        "test-subject",
        {}
      );
      expect(result).toBeNull();
    });

    it("should handle searchOpenCorporates with empty metadata", () => {
      const result = getEnrichmentInputForApi("searchOpenCorporates", "Acme Corp", {});
      // Should still work using the subject as fallback
      expect(result).toBeDefined();
      expect(result!.query).toBe("Acme Corp");
    });
  });
});

describe("Playbook Templates Data Integrity", () => {
  it("template difficulties should be valid values", () => {
    const validDifficulties = ["beginner", "intermediate", "advanced"];
    for (const tpl of PLAYBOOK_TEMPLATES) {
      expect(validDifficulties).toContain(tpl.difficulty);
    }
  });

  it("template names should be unique", () => {
    const names = PLAYBOOK_TEMPLATES.map((t) => t.name);
    const uniqueNames = new Set(names);
    expect(uniqueNames.size).toBe(names.length);
  });

  it("each template should have apiSources array", () => {
    for (const tpl of PLAYBOOK_TEMPLATES) {
      expect(Array.isArray(tpl.apiSources)).toBe(true);
    }
  });

  it("step apiCalls should reference valid enrichment sources", () => {
    // Get all valid API call names from the getEnrichmentInputForApi mapping
    const validApis = [
      "searchInterpol", "searchFbi", "getCountryData", "lookupPhishStats",
      "lookupBin", "getEdgarFilings", "searchEdgarCompanies", "getBtcAddress",
      "getEthBalance", "getEthTransactions", "lookupEmailRep", "checkDisposableEmail",
      "geolocateIp", "searchOpenCorporates", "checkBreaches", "getCompanyLogo",
      "lookupSecurityTrails", "lookupPulsedive", "searchIntelligenceX", "lookupCensys",
      "checkIpProxy", "searchGNews", "searchNewsData", "searchGuardian",
      "getWeather", "getAirQuality", "getRecentEarthquakes", "getFedTreasuryDebt",
      "validatePhone", "validatePhoneNumverify", "getPublicHolidays",
      "translateText", "getUkCrimes", "getLinkPreview",
    ];
    for (const tpl of PLAYBOOK_TEMPLATES) {
      for (const step of tpl.steps) {
        if (step.apiCalls) {
          for (const api of step.apiCalls) {
            expect(validApis).toContain(api);
          }
        }
      }
    }
  });
});
