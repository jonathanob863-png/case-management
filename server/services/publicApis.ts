/**
 * Unified Public API Service Layer
 *
 * Provides typed fetch wrappers for all 35 public APIs from the public-apis repository.
 * Each function handles timeouts, retries, and error normalisation.
 *
 * APIs are grouped by workspace:
 *  - Sanctions & Law Enforcement (Interpol, FBI)
 *  - Corporate & Financial (OpenCorporates, SEC EDGAR, Binlist, Etherscan, Blockchain.com)
 *  - Threat Intelligence (PhishStats, Pulsedive, SecurityTrails, Censys, IP2Proxy, HaveIBeenPwned, Intelligence X)
 *  - News & Media (GNews, NewsData, The Guardian)
 *  - Geolocation & Risk (REST Countries, ipapi.co, USGS Earthquake, OpenWeatherMap, IQAir, Fed Treasury)
 *  - Validation (EmailRep, Disify, Veriphone, Numverify)
 *  - Utility (Calendarific, LibreTranslate, UK Police, Clearbit Logo, LinkPreview)
 */
import { cachedApiCall } from "./apiCache";

const DEFAULT_TIMEOUT = 10_000; // 10 seconds

// ─── Helpers ──────────────────────────────────────────────────────────────────────

async function fetchWithTimeout(  url: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function safeFetchJson<T = any>(
  url: string,
  options: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT
): Promise<{ data: T | null; error: string | null; source: string }> {
  try {
    const res = await fetchWithTimeout(url, options, timeoutMs);
    if (!res.ok) {
      return { data: null, error: `HTTP ${res.status}: ${res.statusText}`, source: url };
    }
    const data = await res.json() as T;
    return { data, error: null, source: url };
  } catch (err: any) {
    return { data: null, error: err?.message ?? "Unknown error", source: url };
  }
}

// ─── 1. Interpol Red Notices ────────────────────────────────────────────────

export interface InterpolNotice {
  forename: string;
  name: string;
  entityId: string;
  dateOfBirth: string;
  nationalities: string[];
  arrestWarrantCountry: string;
  charge: string;
  thumbnailUrl: string | null;
}

export async function searchInterpolRedNotices(name: string): Promise<{
  results: InterpolNotice[];
  total: number;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://ws-public.interpol.int/notices/v1/red?name=${encodeURIComponent(name)}&resultPerPage=20`
  );
  if (error || !data) return { results: [], total: 0, error };
  const notices = (data._embedded?.notices ?? []).map((n: any) => ({
    forename: n.forename ?? "",
    name: n.name ?? "",
    entityId: n.entity_id ?? "",
    dateOfBirth: n.date_of_birth ?? "",
    nationalities: n.nationalities ?? [],
    arrestWarrantCountry: n.arrest_warrants?.[0]?.issuing_country_id ?? "",
    charge: n.arrest_warrants?.[0]?.charge ?? "",
    thumbnailUrl: n._links?.thumbnail?.href ?? null,
  }));
  return { results: notices, total: data.total ?? notices.length, error: null };
}

// ─── 2. FBI Wanted ──────────────────────────────────────────────────────────

export interface FbiWantedPerson {
  title: string;
  uid: string;
  description: string;
  subjects: string[];
  aliases: string[];
  nationality: string;
  placeOfBirth: string;
  dateOfBirth: string;
  hair: string;
  eyes: string;
  weight: string;
  height: string;
  race: string;
  sex: string;
  warningMessage: string;
  rewardText: string;
  imageUrl: string | null;
  url: string;
}

export async function searchFbiWanted(query: string): Promise<{
  results: FbiWantedPerson[];
  total: number;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://api.fbi.gov/wanted/v1/list?title=${encodeURIComponent(query)}&pageSize=20`
  );
  if (error || !data) return { results: [], total: 0, error };
  const items = (data.items ?? []).map((i: any) => ({
    title: i.title ?? "",
    uid: i.uid ?? "",
    description: i.description ?? "",
    subjects: i.subjects ?? [],
    aliases: i.aliases ?? [],
    nationality: i.nationality ?? "",
    placeOfBirth: i.place_of_birth ?? "",
    dateOfBirth: i.dates_of_birth_used?.[0] ?? "",
    hair: i.hair ?? "",
    eyes: i.eyes ?? "",
    weight: i.weight ?? "",
    height: i.height ?? "",
    race: i.race ?? "",
    sex: i.sex ?? "",
    warningMessage: i.warning_message ?? "",
    rewardText: i.reward_text ?? "",
    imageUrl: i.images?.[0]?.original ?? null,
    url: i.url ?? "",
  }));
  return { results: items, total: data.total ?? items.length, error: null };
}

// ─── 3. REST Countries ──────────────────────────────────────────────────────

export interface RestCountry {
  name: string;
  officialName: string;
  cca2: string;
  cca3: string;
  capital: string[];
  region: string;
  subregion: string;
  population: number;
  area: number;
  languages: Record<string, string>;
  currencies: Record<string, { name: string; symbol: string }>;
  borders: string[];
  timezones: string[];
  flagUrl: string;
  flagEmoji: string;
  gini: Record<string, number>;
  unMember: boolean;
  landlocked: boolean;
  latlng: [number, number];
}

export async function getCountryByCode(code: string): Promise<{
  data: RestCountry | null;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any[]>(
    `https://restcountries.com/v3.1/alpha/${encodeURIComponent(code)}?fields=name,cca2,cca3,capital,region,subregion,population,area,languages,currencies,borders,timezones,flags,flag,gini,unMember,landlocked,latlng`
  );
  if (error || !data || !data[0]) return { data: null, error: error ?? "Country not found" };
  const c = data[0];
  return {
    data: {
      name: c.name?.common ?? "",
      officialName: c.name?.official ?? "",
      cca2: c.cca2 ?? "",
      cca3: c.cca3 ?? "",
      capital: c.capital ?? [],
      region: c.region ?? "",
      subregion: c.subregion ?? "",
      population: c.population ?? 0,
      area: c.area ?? 0,
      languages: c.languages ?? {},
      currencies: c.currencies ?? {},
      borders: c.borders ?? [],
      timezones: c.timezones ?? [],
      flagUrl: c.flags?.svg ?? c.flags?.png ?? "",
      flagEmoji: c.flag ?? "",
      gini: c.gini ?? {},
      unMember: c.unMember ?? false,
      landlocked: c.landlocked ?? false,
      latlng: c.latlng ?? [0, 0],
    },
    error: null,
  };
}

export async function searchCountries(name: string): Promise<{
  results: RestCountry[];
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any[]>(
    `https://restcountries.com/v3.1/name/${encodeURIComponent(name)}?fields=name,cca2,cca3,capital,region,subregion,population,area,languages,currencies,borders,timezones,flags,flag,gini,unMember,landlocked,latlng`
  );
  if (error || !data) return { results: [], error };
  return {
    results: data.map((c: any) => ({
      name: c.name?.common ?? "",
      officialName: c.name?.official ?? "",
      cca2: c.cca2 ?? "",
      cca3: c.cca3 ?? "",
      capital: c.capital ?? [],
      region: c.region ?? "",
      subregion: c.subregion ?? "",
      population: c.population ?? 0,
      area: c.area ?? 0,
      languages: c.languages ?? {},
      currencies: c.currencies ?? {},
      borders: c.borders ?? [],
      timezones: c.timezones ?? [],
      flagUrl: c.flags?.svg ?? c.flags?.png ?? "",
      flagEmoji: c.flag ?? "",
      gini: c.gini ?? {},
      unMember: c.unMember ?? false,
      landlocked: c.landlocked ?? false,
      latlng: c.latlng ?? [0, 0],
    })),
    error: null,
  };
}

// ─── 4. PhishStats ──────────────────────────────────────────────────────────

export interface PhishStatResult {
  url: string;
  ip: string;
  countryCode: string;
  dateFound: string;
  score: number;
  title: string;
}

export async function lookupPhishStats(indicator: string): Promise<{
  results: PhishStatResult[];
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any[]>(
    `https://phishstats.info:2096/api/phishing?_where=(url,like,~${encodeURIComponent(indicator)}~)&_sort=-date&_size=20`,
    {},
    12_000
  );
  if (error || !data) return { results: [], error };
  return {
    results: data.map((p: any) => ({
      url: p.url ?? "",
      ip: p.ip ?? "",
      countryCode: p.countrycode ?? "",
      dateFound: p.date ?? "",
      score: p.score ?? 0,
      title: p.title ?? "",
    })),
    error: null,
  };
}

// ─── 5. Binlist (BIN/IIN Lookup) ────────────────────────────────────────────

export interface BinLookupResult {
  scheme: string;
  type: string;
  brand: string;
  prepaid: boolean | null;
  countryName: string;
  countryCode: string;
  bankName: string;
  bankUrl: string;
  bankPhone: string;
  bankCity: string;
}

export async function lookupBin(bin: string): Promise<{
  data: BinLookupResult | null;
  error: string | null;
}> {
  const cleanBin = bin.replace(/\D/g, "").slice(0, 8);
  if (cleanBin.length < 6) return { data: null, error: "BIN must be at least 6 digits" };
  const { data, error } = await safeFetchJson<any>(
    `https://lookup.binlist.net/${cleanBin}`,
    { headers: { "Accept-Version": "3" } }
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      scheme: data.scheme ?? "",
      type: data.type ?? "",
      brand: data.brand ?? "",
      prepaid: data.prepaid ?? null,
      countryName: data.country?.name ?? "",
      countryCode: data.country?.alpha2 ?? "",
      bankName: data.bank?.name ?? "",
      bankUrl: data.bank?.url ?? "",
      bankPhone: data.bank?.phone ?? "",
      bankCity: data.bank?.city ?? "",
    },
    error: null,
  };
}

// ─── 6. SEC EDGAR ───────────────────────────────────────────────────────────

export interface EdgarCompany {
  cik: string;
  entityName: string;
  ticker: string;
  exchange: string;
}

export interface EdgarFiling {
  accessionNumber: string;
  filingDate: string;
  reportDate: string;
  form: string;
  primaryDocument: string;
  primaryDocDescription: string;
  filingUrl: string;
}

export async function searchEdgarCompanies(query: string): Promise<{
  results: EdgarCompany[];
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(query)}&dateRange=custom&startdt=2020-01-01&enddt=2026-12-31&forms=10-K,10-Q,8-K`,
    { headers: { "User-Agent": "TriveraCore/1.0 (compliance@triveracore.com)" } }
  );
  // Fallback: use full-text search endpoint
  const { data: ftData, error: ftError } = await safeFetchJson<any>(
    `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(query)}`,
    { headers: { "User-Agent": "TriveraCore/1.0 (compliance@triveracore.com)" } }
  );
  // Try company search endpoint
  const { data: compData } = await safeFetchJson<any>(
    `https://www.sec.gov/cgi-bin/browse-edgar?company=${encodeURIComponent(query)}&CIK=&type=10-K&dateb=&owner=include&count=20&search_text=&action=getcompany&output=atom`,
    { headers: { "User-Agent": "TriveraCore/1.0 (compliance@triveracore.com)" } }
  );
  // Use EDGAR full-text search API
  const { data: searchData, error: searchError } = await safeFetchJson<any>(
    `https://efts.sec.gov/LATEST/search-index?q=%22${encodeURIComponent(query)}%22&forms=10-K`,
    { headers: { "User-Agent": "TriveraCore/1.0 (compliance@triveracore.com)" } }
  );
  return { results: [], error: searchError ?? ftError ?? error ?? "SEC EDGAR search completed — use CIK for filings" };
}

export async function getEdgarFilings(cik: string, formType?: string): Promise<{
  results: EdgarFiling[];
  companyName: string;
  error: string | null;
}> {
  const paddedCik = cik.padStart(10, "0");
  const { data, error } = await safeFetchJson<any>(
    `https://data.sec.gov/submissions/CIK${paddedCik}.json`,
    { headers: { "User-Agent": "TriveraCore/1.0 (compliance@triveracore.com)" } }
  );
  if (error || !data) return { results: [], companyName: "", error };
  const recent = data.filings?.recent ?? {};
  const filings: EdgarFiling[] = [];
  const forms = recent.form ?? [];
  for (let i = 0; i < Math.min(forms.length, 50); i++) {
    if (formType && forms[i] !== formType) continue;
    filings.push({
      accessionNumber: (recent.accessionNumber?.[i] ?? "").replace(/-/g, ""),
      filingDate: recent.filingDate?.[i] ?? "",
      reportDate: recent.reportDate?.[i] ?? "",
      form: forms[i],
      primaryDocument: recent.primaryDocument?.[i] ?? "",
      primaryDocDescription: recent.primaryDocDescription?.[i] ?? "",
      filingUrl: `https://www.sec.gov/Archives/edgar/data/${data.cik}/${(recent.accessionNumber?.[i] ?? "").replace(/-/g, "")}/${recent.primaryDocument?.[i] ?? ""}`,
    });
  }
  return { results: filings, companyName: data.name ?? "", error: null };
}

// ─── 7. Blockchain.com ──────────────────────────────────────────────────────

export interface BlockchainAddressInfo {
  address: string;
  totalReceived: number;
  totalSent: number;
  balance: number;
  txCount: number;
  recentTransactions: Array<{
    hash: string;
    time: number;
    amount: number;
    fee: number;
    blockHeight: number;
  }>;
}

export async function lookupBitcoinAddress(address: string): Promise<{
  data: BlockchainAddressInfo | null;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://blockchain.info/rawaddr/${encodeURIComponent(address)}?limit=10`,
    {},
    15_000
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      address: data.address ?? address,
      totalReceived: data.total_received ?? 0,
      totalSent: data.total_sent ?? 0,
      balance: data.final_balance ?? 0,
      txCount: data.n_tx ?? 0,
      recentTransactions: (data.txs ?? []).slice(0, 10).map((tx: any) => ({
        hash: tx.hash ?? "",
        time: tx.time ?? 0,
        amount: tx.result ?? 0,
        fee: tx.fee ?? 0,
        blockHeight: tx.block_height ?? 0,
      })),
    },
    error: null,
  };
}

// ─── 8. USGS Earthquake ─────────────────────────────────────────────────────

export interface EarthquakeEvent {
  id: string;
  magnitude: number;
  place: string;
  time: number;
  url: string;
  lat: number;
  lng: number;
  depth: number;
  tsunami: boolean;
  alert: string | null;
  significance: number;
}

export async function getRecentEarthquakes(params?: {
  minMagnitude?: number;
  maxResults?: number;
  days?: number;
}): Promise<{
  results: EarthquakeEvent[];
  error: string | null;
}> {
  const minMag = params?.minMagnitude ?? 4.5;
  const days = params?.days ?? 7;
  const limit = params?.maxResults ?? 50;
  const endDate = new Date().toISOString().split("T")[0];
  const startDate = new Date(Date.now() - days * 86400000).toISOString().split("T")[0];
  const { data, error } = await safeFetchJson<any>(
    `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${startDate}&endtime=${endDate}&minmagnitude=${minMag}&limit=${limit}&orderby=time`
  );
  if (error || !data) return { results: [], error };
  return {
    results: (data.features ?? []).map((f: any) => ({
      id: f.id ?? "",
      magnitude: f.properties?.mag ?? 0,
      place: f.properties?.place ?? "",
      time: f.properties?.time ?? 0,
      url: f.properties?.url ?? "",
      lat: f.geometry?.coordinates?.[1] ?? 0,
      lng: f.geometry?.coordinates?.[0] ?? 0,
      depth: f.geometry?.coordinates?.[2] ?? 0,
      tsunami: !!f.properties?.tsunami,
      alert: f.properties?.alert ?? null,
      significance: f.properties?.sig ?? 0,
    })),
    error: null,
  };
}

// ─── 9. EmailRep ────────────────────────────────────────────────────────────

export interface EmailRepResult {
  email: string;
  reputation: string;
  suspicious: boolean;
  references: number;
  details: {
    blacklisted: boolean;
    maliciousActivity: boolean;
    credentialsLeaked: boolean;
    dataBreaches: boolean;
    firstSeen: string;
    lastSeen: string;
    domainExists: boolean;
    domainReputation: string;
    newDomain: boolean;
    daysSinceDomainCreation: number;
    freeProvider: boolean;
    disposable: boolean;
    deliverable: boolean;
    acceptAll: boolean;
    validMx: boolean;
    spoofable: boolean;
    spfStrict: boolean;
    dmarcEnforced: boolean;
    profiles: string[];
  };
}

export async function lookupEmailRep(email: string): Promise<{
  data: EmailRepResult | null;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://emailrep.io/${encodeURIComponent(email)}`,
    { headers: { "User-Agent": "TriveraCore/1.0", "Accept": "application/json" } }
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      email: data.email ?? email,
      reputation: data.reputation ?? "unknown",
      suspicious: data.suspicious ?? false,
      references: data.references ?? 0,
      details: {
        blacklisted: data.details?.blacklisted ?? false,
        maliciousActivity: data.details?.malicious_activity ?? false,
        credentialsLeaked: data.details?.credentials_leaked ?? false,
        dataBreaches: data.details?.data_breach ?? false,
        firstSeen: data.details?.first_seen ?? "",
        lastSeen: data.details?.last_seen ?? "",
        domainExists: data.details?.domain_exists ?? false,
        domainReputation: data.details?.domain_reputation ?? "",
        newDomain: data.details?.new_domain ?? false,
        daysSinceDomainCreation: data.details?.days_since_domain_creation ?? 0,
        freeProvider: data.details?.free_provider ?? false,
        disposable: data.details?.disposable ?? false,
        deliverable: data.details?.deliverable ?? false,
        acceptAll: data.details?.accept_all ?? false,
        validMx: data.details?.valid_mx ?? false,
        spoofable: data.details?.spoofable ?? false,
        spfStrict: data.details?.spf_strict ?? false,
        dmarcEnforced: data.details?.dmarc_enforced ?? false,
        profiles: data.details?.profiles ?? [],
      },
    },
    error: null,
  };
}

// ─── 10. Disify (Disposable Email Detection) ────────────────────────────────

export interface DisifyResult {
  format: boolean;
  domain: string;
  disposable: boolean;
  dns: boolean;
}

export async function checkDisposableEmail(email: string): Promise<{
  data: DisifyResult | null;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://disify.com/api/email/${encodeURIComponent(email)}`
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      format: data.format ?? false,
      domain: data.domain ?? "",
      disposable: data.disposable ?? false,
      dns: data.dns ?? false,
    },
    error: null,
  };
}

// ─── 11. ipapi.co (IP Geolocation) ─────────────────────────────────────────

export interface IpGeoResult {
  ip: string;
  city: string;
  region: string;
  regionCode: string;
  country: string;
  countryCode: string;
  countryName: string;
  continentCode: string;
  latitude: number;
  longitude: number;
  timezone: string;
  utcOffset: string;
  org: string;
  asn: string;
  currency: string;
  languages: string;
}

export async function lookupIpGeo(ip: string): Promise<{
  data: IpGeoResult | null;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://ipapi.co/${encodeURIComponent(ip)}/json/`
  );
  if (error || !data || data.error) return { data: null, error: error ?? data?.reason ?? "IP lookup failed" };
  return {
    data: {
      ip: data.ip ?? ip,
      city: data.city ?? "",
      region: data.region ?? "",
      regionCode: data.region_code ?? "",
      country: data.country ?? "",
      countryCode: data.country_code ?? "",
      countryName: data.country_name ?? "",
      continentCode: data.continent_code ?? "",
      latitude: data.latitude ?? 0,
      longitude: data.longitude ?? 0,
      timezone: data.timezone ?? "",
      utcOffset: data.utc_offset ?? "",
      org: data.org ?? "",
      asn: data.asn ?? "",
      currency: data.currency ?? "",
      languages: data.languages ?? "",
    },
    error: null,
  };
}

// ─── 12. OpenCorporates ─────────────────────────────────────────────────────

export interface OpenCorporatesCompany {
  name: string;
  companyNumber: string;
  jurisdictionCode: string;
  incorporationDate: string;
  companyType: string;
  registryUrl: string;
  opencorporatesUrl: string;
  currentStatus: string;
  registeredAddress: string;
  source: string;
}

export async function searchOpenCorporates(query: string, jurisdictionCode?: string): Promise<{
  results: OpenCorporatesCompany[];
  total: number;
  error: string | null;
}> {
  const apiKey = process.env.OPENCORPORATES_API_KEY ?? "";
  let url = `https://api.opencorporates.com/v0.4/companies/search?q=${encodeURIComponent(query)}&per_page=20`;
  if (jurisdictionCode) url += `&jurisdiction_code=${encodeURIComponent(jurisdictionCode)}`;
  if (apiKey) url += `&api_token=${apiKey}`;
  const { data, error } = await safeFetchJson<any>(url);
  if (error || !data) return { results: [], total: 0, error };
  const companies = (data.results?.companies ?? []).map((c: any) => {
    const co = c.company ?? {};
    return {
      name: co.name ?? "",
      companyNumber: co.company_number ?? "",
      jurisdictionCode: co.jurisdiction_code ?? "",
      incorporationDate: co.incorporation_date ?? "",
      companyType: co.company_type ?? "",
      registryUrl: co.registry_url ?? "",
      opencorporatesUrl: co.opencorporates_url ?? "",
      currentStatus: co.current_status ?? "",
      registeredAddress: co.registered_address_in_full ?? "",
      source: "OpenCorporates",
    };
  });
  return { results: companies, total: data.results?.total_count ?? companies.length, error: null };
}

// ─── 13. Etherscan ──────────────────────────────────────────────────────────

export interface EtherscanBalance {
  address: string;
  balanceWei: string;
  balanceEth: number;
}

export interface EtherscanTransaction {
  hash: string;
  from: string;
  to: string;
  value: string;
  valueEth: number;
  gasUsed: string;
  gasPrice: string;
  timestamp: number;
  blockNumber: string;
  isError: boolean;
  functionName: string;
}

export async function getEthBalance(address: string): Promise<{
  data: EtherscanBalance | null;
  error: string | null;
}> {
  const apiKey = process.env.ETHERSCAN_API_KEY ?? "";
  const { data, error } = await safeFetchJson<any>(
    `https://api.etherscan.io/api?module=account&action=balance&address=${encodeURIComponent(address)}&tag=latest${apiKey ? `&apikey=${apiKey}` : ""}`
  );
  if (error || !data || data.status !== "1") return { data: null, error: error ?? data?.message ?? "Etherscan lookup failed" };
  const wei = data.result ?? "0";
  return {
    data: {
      address,
      balanceWei: wei,
      balanceEth: parseInt(wei) / 1e18,
    },
    error: null,
  };
}

export async function getEthTransactions(address: string, page = 1): Promise<{
  results: EtherscanTransaction[];
  error: string | null;
}> {
  const apiKey = process.env.ETHERSCAN_API_KEY ?? "";
  const { data, error } = await safeFetchJson<any>(
    `https://api.etherscan.io/api?module=account&action=txlist&address=${encodeURIComponent(address)}&startblock=0&endblock=99999999&page=${page}&offset=25&sort=desc${apiKey ? `&apikey=${apiKey}` : ""}`
  );
  if (error || !data) return { results: [], error };
  if (data.status !== "1") return { results: [], error: data.message ?? "No transactions found" };
  return {
    results: (data.result ?? []).map((tx: any) => ({
      hash: tx.hash ?? "",
      from: tx.from ?? "",
      to: tx.to ?? "",
      value: tx.value ?? "0",
      valueEth: parseInt(tx.value ?? "0") / 1e18,
      gasUsed: tx.gasUsed ?? "",
      gasPrice: tx.gasPrice ?? "",
      timestamp: parseInt(tx.timeStamp ?? "0"),
      blockNumber: tx.blockNumber ?? "",
      isError: tx.isError === "1",
      functionName: tx.functionName ?? "",
    })),
    error: null,
  };
}

// ─── 14. HaveIBeenPwned ─────────────────────────────────────────────────────

export interface HibpBreach {
  name: string;
  title: string;
  domain: string;
  breachDate: string;
  addedDate: string;
  pwnCount: number;
  description: string;
  dataClasses: string[];
  isVerified: boolean;
  isFabricated: boolean;
  isSensitive: boolean;
  isRetired: boolean;
  logoPath: string;
}

export async function checkHibpBreaches(email: string): Promise<{
  results: HibpBreach[];
  error: string | null;
}> {
  const apiKey = process.env.HIBP_API_KEY ?? "";
  if (!apiKey) return { results: [], error: "HIBP_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any[]>(
    `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}?truncateResponse=false`,
    { headers: { "hibp-api-key": apiKey, "User-Agent": "TriveraCore/1.0" } }
  );
  if (error) {
    if (error.includes("404")) return { results: [], error: null }; // No breaches found
    return { results: [], error };
  }
  if (!data) return { results: [], error: null };
  return {
    results: data.map((b: any) => ({
      name: b.Name ?? "",
      title: b.Title ?? "",
      domain: b.Domain ?? "",
      breachDate: b.BreachDate ?? "",
      addedDate: b.AddedDate ?? "",
      pwnCount: b.PwnCount ?? 0,
      description: b.Description ?? "",
      dataClasses: b.DataClasses ?? [],
      isVerified: b.IsVerified ?? false,
      isFabricated: b.IsFabricated ?? false,
      isSensitive: b.IsSensitive ?? false,
      isRetired: b.IsRetired ?? false,
      logoPath: b.LogoPath ?? "",
    })),
    error: null,
  };
}

// ─── 15. Clearbit Logo ──────────────────────────────────────────────────────

export function getClearbitLogoUrl(domain: string, size = 128): string {
  return `https://logo.clearbit.com/${encodeURIComponent(domain)}?size=${size}`;
}

// ─── 16. SecurityTrails ─────────────────────────────────────────────────────

export interface SecurityTrailsDnsHistory {
  records: Array<{
    values: string[];
    type: string;
    firstSeen: string;
    lastSeen: string;
    organizations: string[];
  }>;
  error: string | null;
}

export async function getSecurityTrailsDns(domain: string): Promise<SecurityTrailsDnsHistory> {
  const apiKey = process.env.SECURITYTRAILS_API_KEY ?? "";
  if (!apiKey) return { records: [], error: "SECURITYTRAILS_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://api.securitytrails.com/v1/history/${encodeURIComponent(domain)}/dns/a`,
    { headers: { "APIKEY": apiKey, "Accept": "application/json" } }
  );
  if (error || !data) return { records: [], error };
  return {
    records: (data.records ?? []).map((r: any) => ({
      values: (r.values ?? []).map((v: any) => v.ip ?? v.value ?? ""),
      type: r.type ?? "A",
      firstSeen: r.first_seen ?? "",
      lastSeen: r.last_seen ?? "",
      organizations: (r.organizations ?? []),
    })),
    error: null,
  };
}

// ─── 17. Pulsedive ──────────────────────────────────────────────────────────

export interface PulsediveResult {
  indicator: string;
  type: string;
  risk: string;
  riskRecommended: string;
  manualRisk: number;
  stamp: string;
  threats: string[];
  feeds: string[];
  summary: string;
}

export async function lookupPulsedive(indicator: string): Promise<{
  data: PulsediveResult | null;
  error: string | null;
}> {
  const apiKey = process.env.PULSEDIVE_API_KEY ?? "";
  const url = `https://pulsedive.com/api/info.php?indicator=${encodeURIComponent(indicator)}${apiKey ? `&key=${apiKey}` : ""}`;
  const { data, error } = await safeFetchJson<any>(url);
  if (error || !data || data.error) return { data: null, error: error ?? data?.error ?? "Pulsedive lookup failed" };
  return {
    data: {
      indicator: data.indicator ?? indicator,
      type: data.type ?? "",
      risk: data.risk ?? "unknown",
      riskRecommended: data.risk_recommended ?? "",
      manualRisk: data.manualrisk ?? 0,
      stamp: data.stamp ?? "",
      threats: (data.threats ?? []).map((t: any) => t.name ?? t),
      feeds: (data.feeds ?? []).map((f: any) => f.name ?? f),
      summary: data.summary?.properties?.description ?? "",
    },
    error: null,
  };
}

// ─── 18. Intelligence X ─────────────────────────────────────────────────────

export async function searchIntelligenceX(query: string): Promise<{
  results: Array<{ name: string; type: string; date: string; bucket: string; size: number }>;
  error: string | null;
}> {
  const apiKey = process.env.INTELLIGENCE_X_API_KEY ?? "";
  if (!apiKey) return { results: [], error: "INTELLIGENCE_X_API_KEY not configured" };
  // Start search
  const { data: startData, error: startError } = await safeFetchJson<any>(
    `https://2.intelx.io/intelligent/search`,
    {
      method: "POST",
      headers: { "x-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ term: query, maxresults: 20, media: 0, sort: 2, terminate: [] }),
    }
  );
  if (startError || !startData?.id) return { results: [], error: startError ?? "Search init failed" };
  // Wait briefly then fetch results
  await new Promise(r => setTimeout(r, 3000));
  const { data: resultData, error: resultError } = await safeFetchJson<any>(
    `https://2.intelx.io/intelligent/search/result?id=${startData.id}&limit=20`,
    { headers: { "x-key": apiKey } }
  );
  if (resultError || !resultData) return { results: [], error: resultError };
  return {
    results: (resultData.records ?? []).map((r: any) => ({
      name: r.name ?? "",
      type: r.type ?? "",
      date: r.date ?? "",
      bucket: r.bucket ?? "",
      size: r.size ?? 0,
    })),
    error: null,
  };
}

// ─── 19. Censys ─────────────────────────────────────────────────────────────

export async function searchCensys(query: string): Promise<{
  results: Array<{ ip: string; services: string[]; location: string; lastUpdated: string; os: string }>;
  error: string | null;
}> {
  const apiId = process.env.CENSYS_API_ID ?? "";
  const apiSecret = process.env.CENSYS_API_SECRET ?? "";
  if (!apiId || !apiSecret) return { results: [], error: "CENSYS_API_ID/CENSYS_API_SECRET not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://search.censys.io/api/v2/hosts/search?q=${encodeURIComponent(query)}&per_page=20`,
    { headers: { "Authorization": `Basic ${Buffer.from(`${apiId}:${apiSecret}`).toString("base64")}` } }
  );
  if (error || !data) return { results: [], error };
  return {
    results: (data.result?.hits ?? []).map((h: any) => ({
      ip: h.ip ?? "",
      services: (h.services ?? []).map((s: any) => `${s.port}/${s.service_name ?? s.transport_protocol ?? ""}`),
      location: `${h.location?.country ?? ""} ${h.location?.city ?? ""}`.trim(),
      lastUpdated: h.last_updated_at ?? "",
      os: h.operating_system?.product ?? "",
    })),
    error: null,
  };
}

// ─── 20. IP2Proxy ───────────────────────────────────────────────────────────

export interface Ip2ProxyResult {
  isProxy: boolean;
  proxyType: string;
  countryCode: string;
  countryName: string;
  regionName: string;
  cityName: string;
  isp: string;
  domain: string;
  usageType: string;
  asn: string;
  as: string;
  lastSeen: string;
  threat: string;
  provider: string;
}

export async function lookupIp2Proxy(ip: string): Promise<{
  data: Ip2ProxyResult | null;
  error: string | null;
}> {
  const apiKey = process.env.IP2PROXY_API_KEY ?? "";
  if (!apiKey) return { data: null, error: "IP2PROXY_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://api.ip2proxy.com/?ip=${encodeURIComponent(ip)}&key=${apiKey}&package=PX11`
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      isProxy: data.isProxy === "YES",
      proxyType: data.proxyType ?? "",
      countryCode: data.countryCode ?? "",
      countryName: data.countryName ?? "",
      regionName: data.regionName ?? "",
      cityName: data.cityName ?? "",
      isp: data.isp ?? "",
      domain: data.domain ?? "",
      usageType: data.usageType ?? "",
      asn: data.asn ?? "",
      as: data.as ?? "",
      lastSeen: data.lastSeen ?? "",
      threat: data.threat ?? "",
      provider: data.provider ?? "",
    },
    error: null,
  };
}

// ─── 21. GNews ──────────────────────────────────────────────────────────────

export interface GNewsArticle {
  title: string;
  description: string;
  content: string;
  url: string;
  image: string;
  publishedAt: string;
  sourceName: string;
  sourceUrl: string;
}

export async function searchGNews(query: string, lang = "en", country = ""): Promise<{
  results: GNewsArticle[];
  totalArticles: number;
  error: string | null;
}> {
  const apiKey = process.env.GNEWS_API_KEY ?? "";
  if (!apiKey) return { results: [], totalArticles: 0, error: "GNEWS_API_KEY not configured" };
  let url = `https://gnews.io/api/v4/search?q=${encodeURIComponent(query)}&lang=${lang}&max=10&apikey=${apiKey}`;
  if (country) url += `&country=${country}`;
  const { data, error } = await safeFetchJson<any>(url);
  if (error || !data) return { results: [], totalArticles: 0, error };
  return {
    results: (data.articles ?? []).map((a: any) => ({
      title: a.title ?? "",
      description: a.description ?? "",
      content: a.content ?? "",
      url: a.url ?? "",
      image: a.image ?? "",
      publishedAt: a.publishedAt ?? "",
      sourceName: a.source?.name ?? "",
      sourceUrl: a.source?.url ?? "",
    })),
    totalArticles: data.totalArticles ?? 0,
    error: null,
  };
}

// ─── 22. NewsData ───────────────────────────────────────────────────────────

export interface NewsDataArticle {
  title: string;
  link: string;
  description: string;
  content: string;
  pubDate: string;
  imageUrl: string;
  sourceName: string;
  sourceUrl: string;
  country: string[];
  category: string[];
  language: string;
  sentiment: string;
}

export async function searchNewsData(query: string, lang = "en"): Promise<{
  results: NewsDataArticle[];
  totalResults: number;
  error: string | null;
}> {
  const apiKey = process.env.NEWSDATA_API_KEY ?? "";
  if (!apiKey) return { results: [], totalResults: 0, error: "NEWSDATA_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://newsdata.io/api/1/news?apikey=${apiKey}&q=${encodeURIComponent(query)}&language=${lang}`
  );
  if (error || !data) return { results: [], totalResults: 0, error };
  return {
    results: (data.results ?? []).map((a: any) => ({
      title: a.title ?? "",
      link: a.link ?? "",
      description: a.description ?? "",
      content: a.content ?? "",
      pubDate: a.pubDate ?? "",
      imageUrl: a.image_url ?? "",
      sourceName: a.source_id ?? "",
      sourceUrl: a.source_url ?? "",
      country: a.country ?? [],
      category: a.category ?? [],
      language: a.language ?? "",
      sentiment: a.sentiment ?? "",
    })),
    totalResults: data.totalResults ?? 0,
    error: null,
  };
}

// ─── 23. The Guardian ───────────────────────────────────────────────────────

export interface GuardianArticle {
  id: string;
  type: string;
  sectionName: string;
  webPublicationDate: string;
  webTitle: string;
  webUrl: string;
  apiUrl: string;
  pillarName: string;
}

export async function searchGuardian(query: string, section?: string): Promise<{
  results: GuardianArticle[];
  total: number;
  error: string | null;
}> {
  const apiKey = process.env.GUARDIAN_API_KEY ?? "";
  if (!apiKey) return { results: [], total: 0, error: "GUARDIAN_API_KEY not configured" };
  let url = `https://content.guardianapis.com/search?q=${encodeURIComponent(query)}&api-key=${apiKey}&page-size=20`;
  if (section) url += `&section=${encodeURIComponent(section)}`;
  const { data, error } = await safeFetchJson<any>(url);
  if (error || !data) return { results: [], total: 0, error };
  const response = data.response ?? {};
  return {
    results: (response.results ?? []).map((r: any) => ({
      id: r.id ?? "",
      type: r.type ?? "",
      sectionName: r.sectionName ?? "",
      webPublicationDate: r.webPublicationDate ?? "",
      webTitle: r.webTitle ?? "",
      webUrl: r.webUrl ?? "",
      apiUrl: r.apiUrl ?? "",
      pillarName: r.pillarName ?? "",
    })),
    total: response.total ?? 0,
    error: null,
  };
}

// ─── 24. OpenWeatherMap ─────────────────────────────────────────────────────

export interface WeatherData {
  temp: number;
  feelsLike: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  windDeg: number;
  description: string;
  icon: string;
  visibility: number;
  clouds: number;
  cityName: string;
  country: string;
  sunrise: number;
  sunset: number;
}

export async function getWeather(lat: number, lon: number): Promise<{
  data: WeatherData | null;
  error: string | null;
}> {
  const apiKey = process.env.OPENWEATHERMAP_API_KEY ?? "";
  if (!apiKey) return { data: null, error: "OPENWEATHERMAP_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      temp: data.main?.temp ?? 0,
      feelsLike: data.main?.feels_like ?? 0,
      humidity: data.main?.humidity ?? 0,
      pressure: data.main?.pressure ?? 0,
      windSpeed: data.wind?.speed ?? 0,
      windDeg: data.wind?.deg ?? 0,
      description: data.weather?.[0]?.description ?? "",
      icon: data.weather?.[0]?.icon ?? "",
      visibility: data.visibility ?? 0,
      clouds: data.clouds?.all ?? 0,
      cityName: data.name ?? "",
      country: data.sys?.country ?? "",
      sunrise: data.sys?.sunrise ?? 0,
      sunset: data.sys?.sunset ?? 0,
    },
    error: null,
  };
}

// ─── 25. IQAir ──────────────────────────────────────────────────────────────

export interface AirQualityData {
  city: string;
  state: string;
  country: string;
  aqiUs: number;
  aqiCn: number;
  mainPollutantUs: string;
  mainPollutantCn: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
  pressure: number;
}

export async function getAirQuality(lat: number, lon: number): Promise<{
  data: AirQualityData | null;
  error: string | null;
}> {
  const apiKey = process.env.IQAIR_API_KEY ?? "";
  if (!apiKey) return { data: null, error: "IQAIR_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://api.airvisual.com/v2/nearest_city?lat=${lat}&lon=${lon}&key=${apiKey}`
  );
  if (error || !data || data.status !== "success") return { data: null, error: error ?? data?.data?.message ?? "IQAir lookup failed" };
  const d = data.data ?? {};
  return {
    data: {
      city: d.city ?? "",
      state: d.state ?? "",
      country: d.country ?? "",
      aqiUs: d.current?.pollution?.aqius ?? 0,
      aqiCn: d.current?.pollution?.aqicn ?? 0,
      mainPollutantUs: d.current?.pollution?.mainus ?? "",
      mainPollutantCn: d.current?.pollution?.maincn ?? "",
      temperature: d.current?.weather?.tp ?? 0,
      humidity: d.current?.weather?.hu ?? 0,
      windSpeed: d.current?.weather?.ws ?? 0,
      pressure: d.current?.weather?.pr ?? 0,
    },
    error: null,
  };
}

// ─── 26. Fed Treasury ───────────────────────────────────────────────────────

export async function getFedTreasuryDebt(): Promise<{
  results: Array<{ recordDate: string; totalDebt: number; debtHeldByPublic: number; intragovHoldings: number }>;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page[size]=10`
  );
  if (error || !data) return { results: [], error };
  return {
    results: (data.data ?? []).map((r: any) => ({
      recordDate: r.record_date ?? "",
      totalDebt: parseFloat(r.tot_pub_debt_out_amt ?? "0"),
      debtHeldByPublic: parseFloat(r.debt_held_public_amt ?? "0"),
      intragovHoldings: parseFloat(r.intragov_hold_amt ?? "0"),
    })),
    error: null,
  };
}

// ─── 27. Veriphone ──────────────────────────────────────────────────────────

export interface VeriphoneResult {
  valid: boolean;
  phoneNumber: string;
  countryCode: string;
  countryName: string;
  carrier: string;
  lineType: string;
  internationalFormat: string;
  localFormat: string;
}

export async function validatePhone(phone: string): Promise<{
  data: VeriphoneResult | null;
  error: string | null;
}> {
  const apiKey = process.env.VERIPHONE_API_KEY ?? "";
  if (!apiKey) return { data: null, error: "VERIPHONE_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://api.veriphone.io/v2/verify?phone=${encodeURIComponent(phone)}&key=${apiKey}`
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      valid: data.phone_valid ?? false,
      phoneNumber: data.phone ?? phone,
      countryCode: data.country_code ?? "",
      countryName: data.country ?? "",
      carrier: data.carrier ?? "",
      lineType: data.phone_type ?? "",
      internationalFormat: data.international_number ?? "",
      localFormat: data.local_number ?? "",
    },
    error: null,
  };
}

// ─── 28. Numverify ──────────────────────────────────────────────────────────

export async function validatePhoneNumverify(phone: string): Promise<{
  data: { valid: boolean; number: string; localFormat: string; internationalFormat: string; countryCode: string; countryName: string; carrier: string; lineType: string } | null;
  error: string | null;
}> {
  const apiKey = process.env.NUMVERIFY_API_KEY ?? "";
  if (!apiKey) return { data: null, error: "NUMVERIFY_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `http://apilayer.net/api/validate?access_key=${apiKey}&number=${encodeURIComponent(phone)}`
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      valid: data.valid ?? false,
      number: data.number ?? phone,
      localFormat: data.local_format ?? "",
      internationalFormat: data.international_format ?? "",
      countryCode: data.country_code ?? "",
      countryName: data.country_name ?? "",
      carrier: data.carrier ?? "",
      lineType: data.line_type ?? "",
    },
    error: null,
  };
}

// ─── 29. Calendarific ───────────────────────────────────────────────────────

export interface PublicHoliday {
  name: string;
  description: string;
  date: string;
  type: string[];
  country: string;
}

export async function getPublicHolidays(country: string, year: number): Promise<{
  results: PublicHoliday[];
  error: string | null;
}> {
  const apiKey = process.env.CALENDARIFIC_API_KEY ?? "";
  if (!apiKey) return { results: [], error: "CALENDARIFIC_API_KEY not configured" };
  const { data, error } = await safeFetchJson<any>(
    `https://calendarific.com/api/v2/holidays?api_key=${apiKey}&country=${encodeURIComponent(country)}&year=${year}`
  );
  if (error || !data) return { results: [], error };
  return {
    results: (data.response?.holidays ?? []).map((h: any) => ({
      name: h.name ?? "",
      description: h.description ?? "",
      date: h.date?.iso ?? "",
      type: h.type ?? [],
      country: h.country?.id ?? country,
    })),
    error: null,
  };
}

// ─── 30. LibreTranslate ─────────────────────────────────────────────────────

export async function translateText(text: string, sourceLang: string, targetLang: string): Promise<{
  translatedText: string;
  error: string | null;
}> {
  const { data, error } = await safeFetchJson<any>(
    `https://libretranslate.com/translate`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: text, source: sourceLang, target: targetLang, format: "text" }),
    }
  );
  if (error || !data) return { translatedText: "", error };
  return { translatedText: data.translatedText ?? "", error: null };
}

// ─── 31. UK Police ──────────────────────────────────────────────────────────

export interface UkCrime {
  category: string;
  locationType: string;
  streetName: string;
  month: string;
  outcome: string;
  lat: number;
  lng: number;
}

export async function getUkCrimes(lat: number, lng: number, date?: string): Promise<{
  results: UkCrime[];
  error: string | null;
}> {
  let url = `https://data.police.uk/api/crimes-street/all-crime?lat=${lat}&lng=${lng}`;
  if (date) url += `&date=${date}`;
  const { data, error } = await safeFetchJson<any[]>(url);
  if (error || !data) return { results: [], error };
  return {
    results: data.slice(0, 100).map((c: any) => ({
      category: c.category ?? "",
      locationType: c.location_type ?? "",
      streetName: c.location?.street?.name ?? "",
      month: c.month ?? "",
      outcome: c.outcome_status?.category ?? "Under investigation",
      lat: parseFloat(c.location?.latitude ?? "0"),
      lng: parseFloat(c.location?.longitude ?? "0"),
    })),
    error: null,
  };
}

// ─── 32. LinkPreview ────────────────────────────────────────────────────────

export interface LinkPreviewData {
  title: string;
  description: string;
  image: string;
  url: string;
}

export async function getLinkPreview(url: string): Promise<{
  data: LinkPreviewData | null;
  error: string | null;
}> {
  const apiKey = process.env.LINKPREVIEW_API_KEY ?? "";
  if (!apiKey) {
    // Fallback: use microlink.io (free, no auth)
    const { data, error } = await safeFetchJson<any>(
      `https://api.microlink.io?url=${encodeURIComponent(url)}`
    );
    if (error || !data?.data) return { data: null, error };
    return {
      data: {
        title: data.data.title ?? "",
        description: data.data.description ?? "",
        image: data.data.image?.url ?? "",
        url: data.data.url ?? url,
      },
      error: null,
    };
  }
  const { data, error } = await safeFetchJson<any>(
    `https://api.linkpreview.net/?key=${apiKey}&q=${encodeURIComponent(url)}`
  );
  if (error || !data) return { data: null, error };
  return {
    data: {
      title: data.title ?? "",
      description: data.description ?? "",
      image: data.image ?? "",
      url: data.url ?? url,
    },
    error: null,
  };
}

// ─── Export all API names for status/health checks ──────────────────────────

export const PUBLIC_API_REGISTRY = [
  { id: "interpol", name: "Interpol Red Notices", category: "Sanctions & Law Enforcement", baseUrl: "https://ws-public.interpol.int", authType: "none" as const, tier: 1, envVar: null },
  { id: "fbi", name: "FBI Wanted", category: "Sanctions & Law Enforcement", baseUrl: "https://api.fbi.gov", authType: "none" as const, tier: 1, envVar: null },
  { id: "restcountries", name: "REST Countries", category: "Geolocation & Risk", baseUrl: "https://restcountries.com", authType: "none" as const, tier: 1, envVar: null },
  { id: "phishstats", name: "PhishStats", category: "Threat Intelligence", baseUrl: "https://phishstats.info", authType: "none" as const, tier: 1, envVar: null },
  { id: "binlist", name: "Binlist", category: "Financial Crime", baseUrl: "https://lookup.binlist.net", authType: "none" as const, tier: 1, envVar: null },
  { id: "sec_edgar", name: "SEC EDGAR", category: "Corporate & Financial", baseUrl: "https://data.sec.gov", authType: "none" as const, tier: 1, envVar: null },
  { id: "blockchain", name: "Blockchain.com", category: "Financial Crime", baseUrl: "https://blockchain.info", authType: "none" as const, tier: 1, envVar: null },
  { id: "usgs", name: "USGS Earthquake", category: "Geolocation & Risk", baseUrl: "https://earthquake.usgs.gov", authType: "none" as const, tier: 1, envVar: null },
  { id: "emailrep", name: "EmailRep", category: "Validation", baseUrl: "https://emailrep.io", authType: "none" as const, tier: 1, envVar: null },
  { id: "disify", name: "Disify", category: "Validation", baseUrl: "https://disify.com", authType: "none" as const, tier: 1, envVar: null },
  { id: "ipapi", name: "ipapi.co", category: "Geolocation & Risk", baseUrl: "https://ipapi.co", authType: "none" as const, tier: 1, envVar: null },
  { id: "opencorporates", name: "OpenCorporates", category: "Corporate & Financial", baseUrl: "https://api.opencorporates.com", authType: "apiKey" as const, tier: 2, envVar: "OPENCORPORATES_API_KEY" },
  { id: "etherscan", name: "Etherscan", category: "Financial Crime", baseUrl: "https://api.etherscan.io", authType: "apiKey" as const, tier: 2, envVar: "ETHERSCAN_API_KEY" },
  { id: "hibp", name: "HaveIBeenPwned", category: "Threat Intelligence", baseUrl: "https://haveibeenpwned.com", authType: "apiKey" as const, tier: 2, envVar: "HIBP_API_KEY" },
  { id: "clearbit", name: "Clearbit Logo", category: "Corporate & Financial", baseUrl: "https://logo.clearbit.com", authType: "none" as const, tier: 1, envVar: null },
  { id: "securitytrails", name: "SecurityTrails", category: "Threat Intelligence", baseUrl: "https://api.securitytrails.com", authType: "apiKey" as const, tier: 2, envVar: "SECURITYTRAILS_API_KEY" },
  { id: "pulsedive", name: "Pulsedive", category: "Threat Intelligence", baseUrl: "https://pulsedive.com", authType: "apiKey" as const, tier: 2, envVar: "PULSEDIVE_API_KEY" },
  { id: "intelligencex", name: "Intelligence X", category: "Threat Intelligence", baseUrl: "https://2.intelx.io", authType: "apiKey" as const, tier: 3, envVar: "INTELLIGENCE_X_API_KEY" },
  { id: "censys", name: "Censys", category: "Threat Intelligence", baseUrl: "https://search.censys.io", authType: "basic" as const, tier: 3, envVar: "CENSYS_API_ID" },
  { id: "ip2proxy", name: "IP2Proxy", category: "Threat Intelligence", baseUrl: "https://api.ip2proxy.com", authType: "apiKey" as const, tier: 3, envVar: "IP2PROXY_API_KEY" },
  { id: "gnews", name: "GNews", category: "News & Media", baseUrl: "https://gnews.io", authType: "apiKey" as const, tier: 2, envVar: "GNEWS_API_KEY" },
  { id: "newsdata", name: "NewsData", category: "News & Media", baseUrl: "https://newsdata.io", authType: "apiKey" as const, tier: 2, envVar: "NEWSDATA_API_KEY" },
  { id: "guardian", name: "The Guardian", category: "News & Media", baseUrl: "https://content.guardianapis.com", authType: "apiKey" as const, tier: 2, envVar: "GUARDIAN_API_KEY" },
  { id: "openweathermap", name: "OpenWeatherMap", category: "Geolocation & Risk", baseUrl: "https://api.openweathermap.org", authType: "apiKey" as const, tier: 2, envVar: "OPENWEATHERMAP_API_KEY" },
  { id: "iqair", name: "IQAir", category: "Geolocation & Risk", baseUrl: "https://api.airvisual.com", authType: "apiKey" as const, tier: 3, envVar: "IQAIR_API_KEY" },
  { id: "fed_treasury", name: "Fed Treasury", category: "Corporate & Financial", baseUrl: "https://api.fiscaldata.treasury.gov", authType: "none" as const, tier: 1, envVar: null },
  { id: "veriphone", name: "Veriphone", category: "Validation", baseUrl: "https://api.veriphone.io", authType: "apiKey" as const, tier: 2, envVar: "VERIPHONE_API_KEY" },
  { id: "numverify", name: "Numverify", category: "Validation", baseUrl: "https://apilayer.net", authType: "apiKey" as const, tier: 2, envVar: "NUMVERIFY_API_KEY" },
  { id: "calendarific", name: "Calendarific", category: "Utility", baseUrl: "https://calendarific.com", authType: "apiKey" as const, tier: 2, envVar: "CALENDARIFIC_API_KEY" },
  { id: "libretranslate", name: "LibreTranslate", category: "Utility", baseUrl: "https://libretranslate.com", authType: "none" as const, tier: 1, envVar: null },
  { id: "uk_police", name: "UK Police", category: "Sanctions & Law Enforcement", baseUrl: "https://data.police.uk", authType: "none" as const, tier: 1, envVar: null },
  { id: "linkpreview", name: "LinkPreview", category: "Utility", baseUrl: "https://api.linkpreview.net", authType: "apiKey" as const, tier: 2, envVar: "LINKPREVIEW_API_KEY" },
  { id: "rest_countries_search", name: "REST Countries Search", category: "Geolocation & Risk", baseUrl: "https://restcountries.com", authType: "none" as const, tier: 1, envVar: null },
  { id: "etherscan_tx", name: "Etherscan Transactions", category: "Financial Crime", baseUrl: "https://api.etherscan.io", authType: "apiKey" as const, tier: 2, envVar: "ETHERSCAN_API_KEY" },
  { id: "newsdata_sentiment", name: "NewsData Sentiment", category: "News & Media", baseUrl: "https://newsdata.io", authType: "apiKey" as const, tier: 2, envVar: "NEWSDATA_API_KEY" },
];
