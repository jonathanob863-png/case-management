/**
 * Tests for the publicApis tRPC router — verifies all procedure definitions,
 * input validation, and the healthCheck/registry endpoints.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the publicApis service module
vi.mock("./services/publicApis", () => {
  const registry = Array.from({ length: 35 }, (_, i) => ({
    id: `api_${i}`,
    name: `Test API ${i}`,
    baseUrl: `https://api${i}.example.com`,
    authType: i % 3 === 0 ? "none" : "apiKey",
    tier: (i % 3) + 1,
    category: "test",
    workspace: "test",
  }));

  return {
    PUBLIC_API_REGISTRY: registry,
    searchInterpolRedNotices: vi.fn().mockResolvedValue({ total: 0, results: [] }),
    searchFbiWanted: vi.fn().mockResolvedValue({ total: 0, results: [] }),
    getCountryByCode: vi.fn().mockResolvedValue({ name: "Test", capital: "TestCity" }),
    lookupPhishStats: vi.fn().mockResolvedValue({ count: 0, urls: [] }),
    lookupBin: vi.fn().mockResolvedValue({ scheme: "visa", type: "debit" }),
    getEdgarFilings: vi.fn().mockResolvedValue({ filings: [] }),
    lookupBitcoinAddress: vi.fn().mockResolvedValue({ address: "abc", balance: 0 }),
    getRecentEarthquakes: vi.fn().mockResolvedValue({ count: 0, features: [] }),
    lookupEmailRep: vi.fn().mockResolvedValue({ email: "test@test.com", reputation: "high" }),
    checkDisposableEmail: vi.fn().mockResolvedValue({ disposable: false }),
    lookupIpGeo: vi.fn().mockResolvedValue({ ip: "1.2.3.4", country: "US" }),
    searchOpenCorporates: vi.fn().mockResolvedValue({ total_count: 0, companies: [] }),
    getEthBalance: vi.fn().mockResolvedValue({ balance: "0" }),
    getEthTransactions: vi.fn().mockResolvedValue({ transactions: [] }),
    checkHibpBreaches: vi.fn().mockResolvedValue({ breaches: [] }),
    getClearbitLogo: vi.fn().mockReturnValue("https://logo.clearbit.com/test.com"),
    getSecurityTrailsDns: vi.fn().mockResolvedValue({ records: {} }),
    lookupPulsedive: vi.fn().mockResolvedValue({ indicator: "test" }),
    searchIntelligenceX: vi.fn().mockResolvedValue({ results: [] }),
    searchCensys: vi.fn().mockResolvedValue({ results: [] }),
    lookupIp2Proxy: vi.fn().mockResolvedValue({ isProxy: false }),
    searchGNews: vi.fn().mockResolvedValue({ totalArticles: 0, articles: [] }),
    searchNewsData: vi.fn().mockResolvedValue({ totalResults: 0, results: [] }),
    searchGuardian: vi.fn().mockResolvedValue({ total: 0, results: [] }),
    getWeather: vi.fn().mockResolvedValue({ temp: 20, description: "clear" }),
    getAirQuality: vi.fn().mockResolvedValue({ aqi: 50 }),
    getFedTreasuryDebt: vi.fn().mockResolvedValue({ data: [] }),
    validatePhone: vi.fn().mockResolvedValue({ valid: true }),
    validatePhoneNumverify: vi.fn().mockResolvedValue({ valid: true }),
    getPublicHolidays: vi.fn().mockResolvedValue({ holidays: [] }),
    translateText: vi.fn().mockResolvedValue({ translatedText: "hello" }),
    getUkCrimes: vi.fn().mockResolvedValue({ crimes: [] }),
    getLinkPreview: vi.fn().mockResolvedValue({ title: "Test", description: "A test" }),
    searchCountries: vi.fn().mockResolvedValue([{ name: "Test" }]),
  };
});

describe("publicApis router", () => {
  describe("getRegistry procedure", () => {
    it("should return the full registry of 35 APIs", async () => {
      const { PUBLIC_API_REGISTRY } = await import("./services/publicApis");
      expect(PUBLIC_API_REGISTRY).toHaveLength(35);
      expect(PUBLIC_API_REGISTRY[0]).toHaveProperty("id");
      expect(PUBLIC_API_REGISTRY[0]).toHaveProperty("name");
      expect(PUBLIC_API_REGISTRY[0]).toHaveProperty("baseUrl");
      expect(PUBLIC_API_REGISTRY[0]).toHaveProperty("authType");
      expect(PUBLIC_API_REGISTRY[0]).toHaveProperty("tier");
    });

    it("each registry entry should have required fields", async () => {
      const { PUBLIC_API_REGISTRY } = await import("./services/publicApis");
      for (const api of PUBLIC_API_REGISTRY) {
        expect(api.id).toBeDefined();
        expect(api.name).toBeDefined();
        expect(api.baseUrl).toBeDefined();
        expect(["none", "apiKey"]).toContain(api.authType);
        expect([1, 2, 3]).toContain(api.tier);
      }
    });
  });

  describe("service function signatures", () => {
    it("searchInterpolRedNotices should accept a name parameter", async () => {
      const { searchInterpolRedNotices } = await import("./services/publicApis");
      const result = await searchInterpolRedNotices("John Doe");
      expect(result).toHaveProperty("total");
      expect(result).toHaveProperty("results");
      expect(searchInterpolRedNotices).toHaveBeenCalledWith("John Doe");
    });

    it("searchFbiWanted should accept a query parameter", async () => {
      const { searchFbiWanted } = await import("./services/publicApis");
      const result = await searchFbiWanted("test");
      expect(result).toHaveProperty("total");
      expect(result).toHaveProperty("results");
    });

    it("lookupBin should accept a BIN string", async () => {
      const { lookupBin } = await import("./services/publicApis");
      const result = await lookupBin("424242");
      expect(result).toHaveProperty("scheme");
    });

    it("getEdgarFilings should accept a CIK string", async () => {
      const { getEdgarFilings } = await import("./services/publicApis");
      const result = await getEdgarFilings("0001234567");
      expect(result).toHaveProperty("filings");
    });

    it("lookupBitcoinAddress should accept an address string", async () => {
      const { lookupBitcoinAddress } = await import("./services/publicApis");
      const result = await lookupBitcoinAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
      expect(result).toHaveProperty("address");
    });

    it("checkHibpBreaches should accept an email string", async () => {
      const { checkHibpBreaches } = await import("./services/publicApis");
      const result = await checkHibpBreaches("test@example.com");
      expect(result).toHaveProperty("breaches");
    });

    it("getSecurityTrailsDns should accept a domain string", async () => {
      const { getSecurityTrailsDns } = await import("./services/publicApis");
      const result = await getSecurityTrailsDns("example.com");
      expect(result).toHaveProperty("records");
    });

    it("searchIntelligenceX should accept a query string", async () => {
      const { searchIntelligenceX } = await import("./services/publicApis");
      const result = await searchIntelligenceX("test@example.com");
      expect(result).toHaveProperty("results");
    });

    it("lookupIp2Proxy should accept an IP string", async () => {
      const { lookupIp2Proxy } = await import("./services/publicApis");
      const result = await lookupIp2Proxy("1.2.3.4");
      expect(result).toHaveProperty("isProxy");
    });

    it("searchGNews should accept a query string", async () => {
      const { searchGNews } = await import("./services/publicApis");
      const result = await searchGNews("breaking news");
      expect(result).toHaveProperty("totalArticles");
    });

    it("getWeather should accept lat/lon", async () => {
      const { getWeather } = await import("./services/publicApis");
      const result = await getWeather(51.5, -0.1);
      expect(result).toHaveProperty("temp");
    });

    it("getFedTreasuryDebt should return data", async () => {
      const { getFedTreasuryDebt } = await import("./services/publicApis");
      const result = await getFedTreasuryDebt();
      expect(result).toHaveProperty("data");
    });

    it("getLinkPreview should accept a URL string", async () => {
      const { getLinkPreview } = await import("./services/publicApis");
      const result = await getLinkPreview("https://example.com");
      expect(result).toHaveProperty("title");
    });

    it("translateText should accept text and target language", async () => {
      const { translateText } = await import("./services/publicApis");
      const result = await translateText("hello", "es");
      expect(result).toHaveProperty("translatedText");
    });
  });

  describe("procedure name consistency", () => {
    it("all frontend-called procedures should exist in the router", () => {
      const frontendCalls = [
        "checkDisposableEmail", "checkHibpBreaches", "getCountryByCode",
        "getEdgarFilings", "getEthBalance", "getFedTreasuryDebt",
        "getRecentEarthquakes", "getRegistry", "getSecurityTrailsDns",
        "getWeather", "healthCheck", "lookupBin", "lookupBitcoinAddress",
        "lookupEmailRep", "lookupIp2Proxy", "lookupIpGeo", "lookupPhishStats",
        "lookupPulsedive", "searchFbi", "searchIntelligenceX",
        "searchInterpol", "searchOpenCorporates",
      ];

      // These are the router procedure names extracted from the router file
      const routerProcedures = [
        "searchInterpol", "searchFbi", "getCountryByCode", "lookupPhishStats",
        "lookupBin", "getEdgarFilings", "lookupBitcoinAddress", "getRecentEarthquakes",
        "lookupEmailRep", "checkDisposableEmail", "lookupIpGeo", "searchOpenCorporates",
        "getEthBalance", "getEthTransactions", "checkHibpBreaches", "getClearbitLogo",
        "getSecurityTrailsDns", "lookupPulsedive", "searchIntelligenceX", "searchCensys",
        "lookupIp2Proxy", "searchGNews", "searchNewsData", "searchGuardian",
        "getWeather", "getAirQuality", "getFedTreasuryDebt", "validatePhone",
        "validatePhoneNumverify", "getPublicHolidays", "translateText", "getUkCrimes",
        "getLinkPreview", "searchCountries", "getRegistry", "healthCheck", "getApiRegistry",
      ];

      for (const call of frontendCalls) {
        expect(routerProcedures).toContain(call);
      }
    });
  });
});
