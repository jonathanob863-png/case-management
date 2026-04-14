/**
 * Public APIs Router
 *
 * Exposes all 35 public API integrations as tRPC procedures.
 * Grouped by workspace: Sanctions, Corporate, Threat Intel, News, Geo, Validation, Utility.
 *
 * NOTE: All read-only lookups use `.query()` so the frontend can call them with `useQuery`.
 * Only state-changing operations (invalidateCache, healthCheck) use `.mutation()`.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { cachedApiCall, getCacheStats, invalidateCache, getRateLimitRemaining, getUsageAnalytics, getL2CacheSize } from "../services/apiCache";
import {
  searchInterpolRedNotices,
  searchFbiWanted,
  getCountryByCode,
  searchCountries,
  lookupPhishStats,
  lookupBin,
  getEdgarFilings,
  searchEdgarCompanies,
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
} from "../services/publicApis";

export const publicApisRouter = router({
  // ─── Registry / Status ──────────────────────────────────────────────────
  getApiRegistry: protectedProcedure.query(() => {
    return PUBLIC_API_REGISTRY.map(api => ({
      ...api,
      configured: api.envVar ? !!process.env[api.envVar] : true,
    }));
  }),

  // ─── Sanctions & Law Enforcement ────────────────────────────────────────
  searchInterpol: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(200) }))
    .query(async ({ input }) => cachedApiCall("interpol", { name: input.name }, () => searchInterpolRedNotices(input.name))),

  searchFbi: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200) }))
    .query(async ({ input }) => cachedApiCall("fbi", { q: input.query }, () => searchFbiWanted(input.query))),

  getUkCrimes: protectedProcedure
    .input(z.object({ lat: z.number(), lng: z.number(), date: z.string().optional() }))
    .query(async ({ input }) => cachedApiCall("ukPolice", { lat: input.lat, lng: input.lng, date: input.date }, () => getUkCrimes(input.lat, input.lng, input.date))),

  // ─── Corporate & Financial ──────────────────────────────────────────────
  searchOpenCorporates: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), jurisdictionCode: z.string().optional() }))
    .query(async ({ input }) => cachedApiCall("openCorporates", { q: input.query, j: input.jurisdictionCode }, () => searchOpenCorporates(input.query, input.jurisdictionCode))),

  searchEdgarCompanies: protectedProcedure
    .input(z.object({ query: z.string().min(1) }))
    .query(async ({ input }) => cachedApiCall("edgar_search", { query: input.query }, () => searchEdgarCompanies(input.query))),

  getEdgarFilings: protectedProcedure
    .input(z.object({ cik: z.string().min(1).max(20), formType: z.string().optional() }))
    .query(async ({ input }) => cachedApiCall("secEdgar", { cik: input.cik, ft: input.formType }, () => getEdgarFilings(input.cik, input.formType))),

  getClearbitLogo: protectedProcedure
    .input(z.object({ domain: z.string().min(1).max(200), size: z.number().optional() }))
    .query(({ input }) => ({ url: getClearbitLogoUrl(input.domain, input.size) })),

  getFedTreasuryDebt: protectedProcedure
    .query(async () => cachedApiCall("fedTreasury", {}, () => getFedTreasuryDebt())),

  // ─── Crypto Investigation ───────────────────────────────────────────────
  lookupBitcoinAddress: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100) }))
    .query(async ({ input }) => cachedApiCall("blockchain", { addr: input.address }, () => lookupBitcoinAddress(input.address))),

  getEthBalance: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100) }))
    .query(async ({ input }) => cachedApiCall("etherscan", { addr: input.address, t: "bal" }, () => getEthBalance(input.address))),

  getEthTransactions: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100), page: z.number().optional() }))
    .query(async ({ input }) => cachedApiCall("etherscan", { addr: input.address, p: input.page, t: "tx" }, () => getEthTransactions(input.address, input.page))),

  lookupBin: protectedProcedure
    .input(z.object({ bin: z.string().min(6).max(8) }))
    .query(async ({ input }) => cachedApiCall("binLookup", { bin: input.bin }, () => lookupBin(input.bin))),

  // ─── Threat Intelligence ────────────────────────────────────────────────
  lookupPhishStats: protectedProcedure
    .input(z.object({ indicator: z.string().min(1).max(500) }))
    .query(async ({ input }) => cachedApiCall("phishStats", { i: input.indicator }, () => lookupPhishStats(input.indicator))),

  lookupPulsedive: protectedProcedure
    .input(z.object({ indicator: z.string().min(1).max(500) }))
    .query(async ({ input }) => cachedApiCall("pulsedive", { i: input.indicator }, () => lookupPulsedive(input.indicator))),

  getSecurityTrailsDns: protectedProcedure
    .input(z.object({ domain: z.string().min(1).max(200) }))
    .query(async ({ input }) => cachedApiCall("securityTrails", { d: input.domain }, () => getSecurityTrailsDns(input.domain))),

  searchIntelligenceX: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(500) }))
    .query(async ({ input }) => cachedApiCall("intelligenceX", { q: input.query }, () => searchIntelligenceX(input.query))),

  searchCensys: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(500) }))
    .query(async ({ input }) => cachedApiCall("censys", { q: input.query }, () => searchCensys(input.query))),

  lookupIp2Proxy: protectedProcedure
    .input(z.object({ ip: z.string().min(1).max(50) }))
    .query(async ({ input }) => cachedApiCall("ip2proxy", { ip: input.ip }, () => lookupIp2Proxy(input.ip))),

  checkHibpBreaches: protectedProcedure
    .input(z.object({ email: z.string().email().max(200) }))
    .query(async ({ input }) => cachedApiCall("hibp", { e: input.email }, () => checkHibpBreaches(input.email))),

  // ─── News & Media ──────────────────────────────────────────────────────
  searchGNews: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), lang: z.string().optional(), country: z.string().optional() }))
    .query(async ({ input }) => cachedApiCall("gnews", { q: input.query, l: input.lang, c: input.country }, () => searchGNews(input.query, input.lang, input.country))),

  searchNewsData: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), lang: z.string().optional() }))
    .query(async ({ input }) => cachedApiCall("newsdata", { q: input.query, l: input.lang }, () => searchNewsData(input.query, input.lang))),

  searchGuardian: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), section: z.string().optional() }))
    .query(async ({ input }) => cachedApiCall("guardian", { q: input.query, s: input.section }, () => searchGuardian(input.query, input.section))),

  // ─── Geolocation & Risk ─────────────────────────────────────────────────
  getCountryByCode: protectedProcedure
    .input(z.object({ code: z.string().min(2).max(3) }))
    .query(async ({ input }) => cachedApiCall("restCountries", { c: input.code }, () => getCountryByCode(input.code))),

  searchCountries: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(100) }))
    .query(async ({ input }) => cachedApiCall("restCountries", { n: input.name }, () => searchCountries(input.name))),

  lookupIpGeo: protectedProcedure
    .input(z.object({ ip: z.string().min(1).max(50) }))
    .query(async ({ input }) => cachedApiCall("ipGeo", { ip: input.ip }, () => lookupIpGeo(input.ip))),

  getRecentEarthquakes: protectedProcedure
    .input(z.object({
      minMagnitude: z.number().optional(),
      maxResults: z.number().optional(),
      days: z.number().optional(),
    }).optional())
    .query(async ({ input }) => cachedApiCall("earthquakes", { m: input?.minMagnitude, r: input?.maxResults, d: input?.days }, () => getRecentEarthquakes(input ?? undefined))),

  getWeather: protectedProcedure
    .input(z.object({ lat: z.number(), lon: z.number() }))
    .query(async ({ input }) => cachedApiCall("weather", { lat: input.lat, lon: input.lon }, () => getWeather(input.lat, input.lon))),

  getAirQuality: protectedProcedure
    .input(z.object({ lat: z.number(), lon: z.number() }))
    .query(async ({ input }) => cachedApiCall("airQuality", { lat: input.lat, lon: input.lon }, () => getAirQuality(input.lat, input.lon))),

  // ─── Validation ─────────────────────────────────────────────────────────
  lookupEmailRep: protectedProcedure
    .input(z.object({ email: z.string().email().max(200) }))
    .query(async ({ input }) => cachedApiCall("emailRep", { e: input.email }, () => lookupEmailRep(input.email))),

  checkDisposableEmail: protectedProcedure
    .input(z.object({ email: z.string().max(200) }))
    .query(async ({ input }) => cachedApiCall("disposableEmail", { e: input.email }, () => checkDisposableEmail(input.email))),

  validatePhone: protectedProcedure
    .input(z.object({ phone: z.string().min(5).max(20) }))
    .query(async ({ input }) => cachedApiCall("phoneValidation", { p: input.phone }, () => validatePhone(input.phone))),

  validatePhoneNumverify: protectedProcedure
    .input(z.object({ phone: z.string().min(5).max(20) }))
    .query(async ({ input }) => cachedApiCall("phoneValidation", { p: input.phone, s: "numverify" }, () => validatePhoneNumverify(input.phone))),

  // ─── Utility ────────────────────────────────────────────────────────────
  getPublicHolidays: protectedProcedure
    .input(z.object({ country: z.string().min(2).max(3), year: z.number() }))
    .query(async ({ input }) => cachedApiCall("holidays", { c: input.country, y: input.year }, () => getPublicHolidays(input.country, input.year))),

  translateText: protectedProcedure
    .input(z.object({ text: z.string().min(1).max(5000), sourceLang: z.string(), targetLang: z.string() }))
    .query(async ({ input }) => cachedApiCall("libreTranslate", { t: input.text, s: input.sourceLang, tl: input.targetLang }, () => translateText(input.text, input.sourceLang, input.targetLang))),

  getLinkPreview: protectedProcedure
    .input(z.object({ url: z.string().url().max(2000) }))
    .query(async ({ input }) => cachedApiCall("linkPreview", { u: input.url }, () => getLinkPreview(input.url))),

  // ─── Dashboard & Health ─────────────────────────────────────────────────
  getRegistry: protectedProcedure.query(() => {
    return PUBLIC_API_REGISTRY.map(api => ({
      ...api,
      configured: api.envVar ? !!process.env[api.envVar] : true,
    }));
  }),

  getCacheStats: protectedProcedure.query(() => getCacheStats()),

  invalidateCache: protectedProcedure
    .input(z.object({ apiName: z.string().optional() }))
    .mutation(({ input }) => {
      const count = invalidateCache(input.apiName);
      return { cleared: count };
    }),

  getRateLimitStatus: protectedProcedure
    .input(z.object({ apiName: z.string() }))
    .query(({ input }) => getRateLimitRemaining(input.apiName)),

  getUsageAnalytics: protectedProcedure
    .input(z.object({ hours: z.number().min(1).max(720).optional(), apiName: z.string().optional() }))
    .query(async ({ input }) => getUsageAnalytics({ hours: input.hours, apiName: input.apiName })),

  getL2CacheSize: protectedProcedure.query(async () => ({ count: await getL2CacheSize() })),

  healthCheck: protectedProcedure
    .input(z.object({ apiId: z.string() }))
    .mutation(async ({ input }) => {
      const api = PUBLIC_API_REGISTRY.find(a => a.id === input.apiId);
      if (!api) return { ok: false, error: "API not found in registry", unconfigured: false };
      if (api.envVar && !process.env[api.envVar]) {
        return { ok: false, error: `Missing env var: ${api.envVar}`, unconfigured: true };
      }
      try {
        const resp = await fetch(api.baseUrl, { method: "HEAD", signal: AbortSignal.timeout(5000) }).catch(() =>
          fetch(api.baseUrl, { method: "GET", signal: AbortSignal.timeout(5000) })
        );
        return { ok: resp.status < 500, error: resp.status >= 500 ? `HTTP ${resp.status}` : undefined, unconfigured: false };
      } catch (err: any) {
        return { ok: false, error: err.message || "Connection failed", unconfigured: false };
      }
    }),
});
