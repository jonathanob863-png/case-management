/**
 * Public APIs Router
 *
 * Exposes all 35 public API integrations as tRPC procedures.
 * Grouped by workspace: Sanctions, Corporate, Threat Intel, News, Geo, Validation, Utility.
 */
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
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
    .mutation(async ({ input }) => searchInterpolRedNotices(input.name)),

  searchFbi: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200) }))
    .mutation(async ({ input }) => searchFbiWanted(input.query)),

  getUkCrimes: protectedProcedure
    .input(z.object({ lat: z.number(), lng: z.number(), date: z.string().optional() }))
    .mutation(async ({ input }) => getUkCrimes(input.lat, input.lng, input.date)),

  // ─── Corporate & Financial ──────────────────────────────────────────────
  searchOpenCorporates: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), jurisdictionCode: z.string().optional() }))
    .mutation(async ({ input }) => searchOpenCorporates(input.query, input.jurisdictionCode)),

  getEdgarFilings: protectedProcedure
    .input(z.object({ cik: z.string().min(1).max(20), formType: z.string().optional() }))
    .mutation(async ({ input }) => getEdgarFilings(input.cik, input.formType)),

  getClearbitLogo: protectedProcedure
    .input(z.object({ domain: z.string().min(1).max(200), size: z.number().optional() }))
    .query(({ input }) => ({ url: getClearbitLogoUrl(input.domain, input.size) })),

  getFedTreasuryDebt: protectedProcedure
    .query(async () => getFedTreasuryDebt()),

  // ─── Crypto Investigation ───────────────────────────────────────────────
  lookupBitcoinAddress: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100) }))
    .mutation(async ({ input }) => lookupBitcoinAddress(input.address)),

  getEthBalance: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100) }))
    .mutation(async ({ input }) => getEthBalance(input.address)),

  getEthTransactions: protectedProcedure
    .input(z.object({ address: z.string().min(1).max(100), page: z.number().optional() }))
    .mutation(async ({ input }) => getEthTransactions(input.address, input.page)),

  lookupBin: protectedProcedure
    .input(z.object({ bin: z.string().min(6).max(8) }))
    .mutation(async ({ input }) => lookupBin(input.bin)),

  // ─── Threat Intelligence ────────────────────────────────────────────────
  lookupPhishStats: protectedProcedure
    .input(z.object({ indicator: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => lookupPhishStats(input.indicator)),

  lookupPulsedive: protectedProcedure
    .input(z.object({ indicator: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => lookupPulsedive(input.indicator)),

  getSecurityTrailsDns: protectedProcedure
    .input(z.object({ domain: z.string().min(1).max(200) }))
    .mutation(async ({ input }) => getSecurityTrailsDns(input.domain)),

  searchIntelligenceX: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => searchIntelligenceX(input.query)),

  searchCensys: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(500) }))
    .mutation(async ({ input }) => searchCensys(input.query)),

  lookupIp2Proxy: protectedProcedure
    .input(z.object({ ip: z.string().min(1).max(50) }))
    .mutation(async ({ input }) => lookupIp2Proxy(input.ip)),

  checkHibpBreaches: protectedProcedure
    .input(z.object({ email: z.string().email().max(200) }))
    .mutation(async ({ input }) => checkHibpBreaches(input.email)),

  // ─── News & Media ──────────────────────────────────────────────────────
  searchGNews: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), lang: z.string().optional(), country: z.string().optional() }))
    .mutation(async ({ input }) => searchGNews(input.query, input.lang, input.country)),

  searchNewsData: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), lang: z.string().optional() }))
    .mutation(async ({ input }) => searchNewsData(input.query, input.lang)),

  searchGuardian: protectedProcedure
    .input(z.object({ query: z.string().min(1).max(200), section: z.string().optional() }))
    .mutation(async ({ input }) => searchGuardian(input.query, input.section)),

  // ─── Geolocation & Risk ─────────────────────────────────────────────────
  getCountryByCode: protectedProcedure
    .input(z.object({ code: z.string().min(2).max(3) }))
    .query(async ({ input }) => getCountryByCode(input.code)),

  searchCountries: protectedProcedure
    .input(z.object({ name: z.string().min(1).max(100) }))
    .mutation(async ({ input }) => searchCountries(input.name)),

  lookupIpGeo: protectedProcedure
    .input(z.object({ ip: z.string().min(1).max(50) }))
    .mutation(async ({ input }) => lookupIpGeo(input.ip)),

  getRecentEarthquakes: protectedProcedure
    .input(z.object({
      minMagnitude: z.number().optional(),
      maxResults: z.number().optional(),
      days: z.number().optional(),
    }).optional())
    .query(async ({ input }) => getRecentEarthquakes(input ?? undefined)),

  getWeather: protectedProcedure
    .input(z.object({ lat: z.number(), lon: z.number() }))
    .mutation(async ({ input }) => getWeather(input.lat, input.lon)),

  getAirQuality: protectedProcedure
    .input(z.object({ lat: z.number(), lon: z.number() }))
    .mutation(async ({ input }) => getAirQuality(input.lat, input.lon)),

  // ─── Validation ─────────────────────────────────────────────────────────
  lookupEmailRep: protectedProcedure
    .input(z.object({ email: z.string().email().max(200) }))
    .mutation(async ({ input }) => lookupEmailRep(input.email)),

  checkDisposableEmail: protectedProcedure
    .input(z.object({ email: z.string().max(200) }))
    .mutation(async ({ input }) => checkDisposableEmail(input.email)),

  validatePhone: protectedProcedure
    .input(z.object({ phone: z.string().min(5).max(20) }))
    .mutation(async ({ input }) => validatePhone(input.phone)),

  validatePhoneNumverify: protectedProcedure
    .input(z.object({ phone: z.string().min(5).max(20) }))
    .mutation(async ({ input }) => validatePhoneNumverify(input.phone)),

  // ─── Utility ────────────────────────────────────────────────────────────
  getPublicHolidays: protectedProcedure
    .input(z.object({ country: z.string().min(2).max(3), year: z.number() }))
    .query(async ({ input }) => getPublicHolidays(input.country, input.year)),

  translateText: protectedProcedure
    .input(z.object({ text: z.string().min(1).max(5000), sourceLang: z.string(), targetLang: z.string() }))
    .mutation(async ({ input }) => translateText(input.text, input.sourceLang, input.targetLang)),

  getLinkPreview: protectedProcedure
    .input(z.object({ url: z.string().url().max(2000) }))
    .mutation(async ({ input }) => getLinkPreview(input.url)),

  // ─── Dashboard & Health ─────────────────────────────────────────────────
  getRegistry: protectedProcedure.query(() => {
    return PUBLIC_API_REGISTRY.map(api => ({
      ...api,
      configured: api.envVar ? !!process.env[api.envVar] : true,
    }));
  }),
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
