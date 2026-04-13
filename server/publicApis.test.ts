/**
 * Public APIs Service Layer — Vitest Tests
 *
 * Tests the unified service layer that wraps all 35 public API integrations.
 * Uses mocked fetch to avoid hitting real APIs during CI.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock global fetch before importing the module
const mockFetch = vi.fn();
global.fetch = mockFetch as any;

// We import the functions after mocking fetch
import {
  searchInterpolRedNotices,
  searchFbiWanted,
  getCountryByCode,
  searchCountries,
  lookupPhishStats,
  lookupBin,
  getEdgarFilings,
  lookupBitcoinAddress,
  getRecentEarthquakes,
  lookupEmailRep,
  checkDisposableEmail,
  lookupIpGeo,
  searchOpenCorporates,
  getEthBalance,
  getEthTransactions,
  checkHibpBreaches,
  getClearbitLogoUrl,
  getSecurityTrailsDns,
  lookupPulsedive,
  searchIntelligenceX,
  searchCensys,
  lookupIp2Proxy,
  searchGNews,
  searchNewsData,
  searchGuardian,
  getWeather,
  getAirQuality,
  getFedTreasuryDebt,
  validatePhone,
  validatePhoneNumverify,
  getPublicHolidays,
  translateText,
  getUkCrimes,
  getLinkPreview,
  PUBLIC_API_REGISTRY,
} from "./services/publicApis";

beforeEach(() => {
  mockFetch.mockReset();
});

// ─── Helper ──────────────────────────────────────────────────────────────────
function jsonResponse(data: any, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(JSON.stringify(data)),
  });
}

// ─── Registry ────────────────────────────────────────────────────────────────
describe("PUBLIC_API_REGISTRY", () => {
  it("should contain 35 API entries", () => {
    expect(PUBLIC_API_REGISTRY.length).toBeGreaterThanOrEqual(35);
  });

  it("should have unique ids", () => {
    const ids = PUBLIC_API_REGISTRY.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("each entry should have required fields", () => {
    for (const api of PUBLIC_API_REGISTRY) {
      expect(api).toHaveProperty("id");
      expect(api).toHaveProperty("name");
      expect(api).toHaveProperty("category");
      expect(api).toHaveProperty("baseUrl");
      expect(api).toHaveProperty("authType");
      expect(api).toHaveProperty("tier");
    }
  });
});

// ─── Sanctions & Law Enforcement ─────────────────────────────────────────────
describe("searchInterpolRedNotices", () => {
  it("should return notices array on success", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({
        _embedded: {
          notices: [
            { name: "John Doe", forename: "John", entity_id: "2023/1234", nationalities: ["US"], charge: "Fraud" },
          ],
        },
        total: 1,
      })
    );
    const result = await searchInterpolRedNotices("John Doe");
    expect(result).toHaveProperty("results");
    expect(result).toHaveProperty("total");
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toContain("interpol.int");
  });

  it("should handle API errors gracefully", async () => {
    mockFetch.mockReturnValueOnce(jsonResponse({ error: "Not found" }, 404));
    const result = await searchInterpolRedNotices("Nobody");
    expect(result).toHaveProperty("results");
    expect(result).toHaveProperty("error");
  });
});

describe("searchFbiWanted", () => {
  it("should return items array on success", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({
        items: [{ title: "Test Subject", subjects: ["Fraud"], url: "https://fbi.gov/..." }],
        total: 1,
      })
    );
    const result = await searchFbiWanted("Test Subject");
    expect(result).toHaveProperty("results");
    expect(result).toHaveProperty("total");
    expect(mockFetch.mock.calls[0][0]).toContain("api.fbi.gov");
  });
});

// ─── REST Countries ──────────────────────────────────────────────────────────
describe("getCountryByCode", () => {
  it("should return country data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse([{
        name: { common: "United Kingdom", official: "United Kingdom of Great Britain and Northern Ireland" },
        cca2: "GB",
        capital: ["London"],
        population: 67886011,
        region: "Europe",
      }])
    );
    const result = await getCountryByCode("GB");
    expect(result).toBeDefined();
    expect(mockFetch.mock.calls[0][0]).toContain("restcountries.com");
  });
});

describe("searchCountries", () => {
  it("should return matching countries", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse([{ name: { common: "France" }, cca2: "FR" }])
    );
    const result = await searchCountries("France");
    expect(result).toHaveProperty("results");
    expect(Array.isArray(result.results)).toBe(true);
  });
});

// ─── PhishStats ──────────────────────────────────────────────────────────────
describe("lookupPhishStats", () => {
  it("should return phishing data", async () => {
    mockFetch.mockReturnValueOnce(jsonResponse([{ url: "http://evil.com", ip: "1.2.3.4" }]));
    const result = await lookupPhishStats("evil.com");
    expect(result).toBeDefined();
    expect(result).toHaveProperty("results");
  });
});

// ─── Binlist ─────────────────────────────────────────────────────────────────
describe("lookupBin", () => {
  it("should return card info", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ scheme: "visa", type: "debit", brand: "Visa", bank: { name: "Test Bank" }, country: { name: "United Kingdom" } })
    );
    const result = await lookupBin("457173");
    expect(result).toHaveProperty("data");
    expect(mockFetch.mock.calls[0][0]).toContain("binlist.net");
  });
});

// ─── SEC EDGAR ───────────────────────────────────────────────────────────────
describe("getEdgarFilings", () => {
  it("should return filings data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({
        filings: { recent: { accessionNumber: ["001"], filingDate: ["2024-01-01"], primaryDocument: ["doc.htm"], form: ["10-K"] } },
      })
    );
    const result = await getEdgarFilings("0000320193");
    expect(result).toHaveProperty("results");
    expect(mockFetch.mock.calls[0][0]).toContain("sec.gov");
  });
});

// ─── Blockchain.com ──────────────────────────────────────────────────────────
describe("lookupBitcoinAddress", () => {
  it("should return address data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ address: "1A1zP1...", final_balance: 6800000000, n_tx: 3000, total_received: 6900000000 })
    );
    const result = await lookupBitcoinAddress("1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa");
    expect(result).toHaveProperty("data");
    expect(result.data).toHaveProperty("address");
    expect(mockFetch.mock.calls[0][0]).toContain("blockchain.info");
  });
});

// ─── USGS Earthquake ─────────────────────────────────────────────────────────
describe("getRecentEarthquakes", () => {
  it("should return earthquake features", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({
        features: [{ properties: { mag: 5.2, place: "California" }, geometry: { coordinates: [-118, 34, 10] } }],
        metadata: { count: 1 },
      })
    );
    const result = await getRecentEarthquakes();
    expect(result).toHaveProperty("results");
    expect(mockFetch.mock.calls[0][0]).toContain("earthquake.usgs.gov");
  });
});

// ─── EmailRep ────────────────────────────────────────────────────────────────
describe("lookupEmailRep", () => {
  it("should return email reputation", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ email: "test@example.com", reputation: "high", suspicious: false, details: { deliverable: true } })
    );
    const result = await lookupEmailRep("test@example.com");
    expect(result).toHaveProperty("data");
    expect(result.data).toHaveProperty("reputation");
  });
});

// ─── Disify ──────────────────────────────────────────────────────────────────
describe("checkDisposableEmail", () => {
  it("should return disposable status", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ format: true, disposable: false, dns: true })
    );
    const result = await checkDisposableEmail("test@gmail.com");
    expect(result).toHaveProperty("data");
    expect(result.data).toHaveProperty("disposable");
  });
});

// ─── ipapi.co ────────────────────────────────────────────────────────────────
describe("lookupIpGeo", () => {
  it("should return IP geolocation", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ ip: "8.8.8.8", country_name: "United States", city: "Mountain View", org: "Google" })
    );
    const result = await lookupIpGeo("8.8.8.8");
    expect(result).toHaveProperty("data");
    expect(result.data).toHaveProperty("countryName");
    expect(mockFetch.mock.calls[0][0]).toContain("ipapi.co");
  });
});

// ─── OpenCorporates ──────────────────────────────────────────────────────────
describe("searchOpenCorporates", () => {
  it("should return company results", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({
        results: { companies: [{ company: { name: "Test Corp", company_number: "12345", jurisdiction_code: "gb" } }] },
      })
    );
    const result = await searchOpenCorporates("Test Corp");
    expect(result).toBeDefined();
    expect(mockFetch.mock.calls[0][0]).toContain("opencorporates.com");
  });
});

// ─── Etherscan ───────────────────────────────────────────────────────────────
describe("getEthBalance", () => {
  it("should return balance", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ status: "1", result: "1000000000000000000" })
    );
    const result = await getEthBalance("0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18");
    expect(result).toBeDefined();
  });
});

describe("getEthTransactions", () => {
  it("should return transactions", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ status: "1", result: [{ hash: "0xabc", from: "0x123", to: "0x456", value: "1000" }] })
    );
    const result = await getEthTransactions("0x742d35Cc6634C0532925a3b844Bc9e7595f2bD18");
    expect(result).toBeDefined();
  });
});

// ─── HaveIBeenPwned ──────────────────────────────────────────────────────────
describe("checkHibpBreaches", () => {
  it("should return breaches array", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse([{ Name: "TestBreach", BreachDate: "2023-01-01", PwnCount: 1000 }])
    );
    const result = await checkHibpBreaches("test@example.com");
    expect(result).toBeDefined();
  });
});

// ─── Clearbit Logo ───────────────────────────────────────────────────────────
describe("getClearbitLogoUrl", () => {
  it("should return a URL string", () => {
    const url = getClearbitLogoUrl("google.com");
    expect(url).toContain("clearbit.com");
    expect(url).toContain("google.com");
  });

  it("should support custom size", () => {
    const url = getClearbitLogoUrl("apple.com", 256);
    expect(url).toContain("size=256");
  });
});

// ─── SecurityTrails ──────────────────────────────────────────────────────────
describe("getSecurityTrailsDns", () => {
  it("should return DNS data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ current_dns: { a: { values: [{ ip: "1.2.3.4" }] } } })
    );
    const result = await getSecurityTrailsDns("example.com");
    expect(result).toHaveProperty("records");
  });
});

// ─── Pulsedive ───────────────────────────────────────────────────────────────
describe("lookupPulsedive", () => {
  it("should return indicator data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ indicator: "evil.com", risk: "high", threats: ["malware"] })
    );
    const result = await lookupPulsedive("evil.com");
    expect(result).toBeDefined();
    expect(mockFetch.mock.calls[0][0]).toContain("pulsedive.com");
  });
});

// ─── Intelligence X ──────────────────────────────────────────────────────────
describe("searchIntelligenceX", () => {
  it("should return search results", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ id: "search-123", status: 0 })
    );
    const result = await searchIntelligenceX("test@example.com");
    expect(result).toHaveProperty("results");
  });
});

// ─── Censys ──────────────────────────────────────────────────────────────────
describe("searchCensys", () => {
  it("should return search results", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ result: { hits: [{ ip: "1.2.3.4", services: [] }] } })
    );
    const result = await searchCensys("1.2.3.4");
    expect(result).toHaveProperty("results");
  });
});

// ─── IP2Proxy ────────────────────────────────────────────────────────────────
describe("lookupIp2Proxy", () => {
  it("should return proxy data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ isProxy: "YES", proxyType: "VPN", countryCode: "US" })
    );
    const result = await lookupIp2Proxy("8.8.8.8");
    expect(result).toHaveProperty("data");
  });
});

// ─── GNews ───────────────────────────────────────────────────────────────────
describe("searchGNews", () => {
  it("should return articles", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ totalArticles: 1, articles: [{ title: "Test", url: "https://example.com" }] })
    );
    const result = await searchGNews("test query");
    expect(result).toHaveProperty("results");
    expect(result).toHaveProperty("totalArticles");
  });
});

// ─── NewsData ────────────────────────────────────────────────────────────────
describe("searchNewsData", () => {
  it("should return results", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ status: "success", results: [{ title: "Test", link: "https://example.com" }] })
    );
    const result = await searchNewsData("test query");
    expect(result).toBeDefined();
  });
});

// ─── Guardian ────────────────────────────────────────────────────────────────
describe("searchGuardian", () => {
  it("should return response", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ response: { results: [{ webTitle: "Test", webUrl: "https://guardian.com" }] } })
    );
    const result = await searchGuardian("test");
    expect(result).toBeDefined();
    expect(result).toHaveProperty("results");
  });
});

// ─── OpenWeatherMap ──────────────────────────────────────────────────────────
describe("getWeather", () => {
  it("should return weather data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ main: { temp: 20 }, weather: [{ description: "clear sky" }], name: "London" })
    );
    const result = await getWeather(51.5, -0.12);
    expect(result).toHaveProperty("data");
  });
});

// ─── IQAir ───────────────────────────────────────────────────────────────────
describe("getAirQuality", () => {
  it("should return air quality data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ status: "success", data: { current: { pollution: { aqius: 50 } } } })
    );
    const result = await getAirQuality(51.5, -0.12);
    expect(result).toHaveProperty("data");
  });
});

// ─── Fed Treasury ────────────────────────────────────────────────────────────
describe("getFedTreasuryDebt", () => {
  it("should return debt data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ data: [{ record_date: "2024-01-01", tot_pub_debt_out_amt: "34000000000000" }] })
    );
    const result = await getFedTreasuryDebt();
    expect(result).toHaveProperty("results");
    expect(mockFetch.mock.calls[0][0]).toContain("fiscaldata.treasury.gov");
  });
});

// ─── Veriphone ───────────────────────────────────────────────────────────────
describe("validatePhone", () => {
  it("should return validation result", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ status: "success", phone_valid: true, phone_type: "mobile", country: "GB" })
    );
    const result = await validatePhone("+447911123456");
    expect(result).toHaveProperty("data");
  });
});

// ─── Numverify ───────────────────────────────────────────────────────────────
describe("validatePhoneNumverify", () => {
  it("should return validation result", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ valid: true, number: "447911123456", local_format: "07911123456", country_name: "United Kingdom" })
    );
    const result = await validatePhoneNumverify("+447911123456");
    expect(result).toHaveProperty("data");
  });
});

// ─── Calendarific ────────────────────────────────────────────────────────────
describe("getPublicHolidays", () => {
  it("should return holidays", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ response: { holidays: [{ name: "New Year's Day", date: { iso: "2024-01-01" } }] } })
    );
    const result = await getPublicHolidays("GB", 2024);
    expect(result).toBeDefined();
    expect(result).toHaveProperty("results");
  });
});

// ─── LibreTranslate ──────────────────────────────────────────────────────────
describe("translateText", () => {
  it("should return translated text", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ translatedText: "Hola mundo" })
    );
    const result = await translateText("Hello world", "en", "es");
    expect(result).toHaveProperty("translatedText");
  });
});

// ─── UK Police ───────────────────────────────────────────────────────────────
describe("getUkCrimes", () => {
  it("should return crime data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse([{ category: "burglary", location: { latitude: "51.5", longitude: "-0.12" }, month: "2024-01" }])
    );
    const result = await getUkCrimes(51.5, -0.12);
    expect(result).toBeDefined();
    expect(mockFetch.mock.calls[0][0]).toContain("data.police.uk");
  });
});

// ─── LinkPreview ─────────────────────────────────────────────────────────────
describe("getLinkPreview", () => {
  it("should return preview data", async () => {
    mockFetch.mockReturnValueOnce(
      jsonResponse({ title: "Example", description: "An example page", image: "https://example.com/img.png" })
    );
    const result = await getLinkPreview("https://example.com");
    expect(result).toHaveProperty("data");
  });
});

// ─── Error Handling ──────────────────────────────────────────────────────────
describe("Error handling across all APIs", () => {
  it("searchInterpolRedNotices handles network errors", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network error"));
    const result = await searchInterpolRedNotices("test");
    expect(result).toHaveProperty("results");
    expect(result.results).toEqual([]);
  });

  it("searchFbiWanted handles network errors", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network error"));
    const result = await searchFbiWanted("test");
    expect(result).toHaveProperty("results");
    expect(result.results).toEqual([]);
  });

  it("lookupBin handles network errors", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network error"));
    const result = await lookupBin("457173");
    expect(result).toBeDefined();
  });

  it("getCountryByCode handles network errors", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network error"));
    const result = await getCountryByCode("GB");
    expect(result).toBeDefined();
  });
});
