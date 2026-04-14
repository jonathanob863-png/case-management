/**
 * API Cache & Rate Limiter
 * In-memory TTL cache + sliding-window rate limiter for all public API calls.
 * Prevents hitting free-tier rate limits and improves response times.
 */

// ── Types ────────────────────────────────────────────────────────────────────
interface CacheEntry<T = unknown> {
  data: T;
  expiresAt: number;
  createdAt: number;
}

interface RateLimitWindow {
  count: number;
  windowStart: number;
}

interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  rateLimitBlocks: number;
  entries: number;
}

interface RateLimitConfig {
  maxRequests: number;    // max requests per window
  windowMs: number;       // window size in milliseconds
}

// ── Default TTL per API tier (milliseconds) ──────────────────────────────────
const DEFAULT_TTL: Record<string, number> = {
  // Static/slow-changing data — cache 1 hour
  restCountries: 3600_000,
  clearbitLogo: 3600_000,
  holidays: 3600_000,
  fedTreasury: 3600_000,

  // Semi-static — cache 15 minutes
  secEdgar: 900_000,
  openCorporates: 900_000,
  binLookup: 900_000,
  disposableEmail: 900_000,
  ipGeo: 900_000,
  ip2proxy: 900_000,

  // Dynamic but not real-time — cache 5 minutes
  interpol: 300_000,
  fbi: 300_000,
  earthquakes: 300_000,
  weather: 300_000,
  airQuality: 300_000,
  ukPolice: 300_000,
  phoneValidation: 300_000,
  emailRep: 300_000,
  pulsedive: 300_000,
  phishStats: 300_000,
  linkPreview: 300_000,
  blockchain: 300_000,
  etherscan: 300_000,

  // Real-time / news — cache 2 minutes
  gnews: 120_000,
  newsdata: 120_000,
  guardian: 120_000,

  // Sensitive / auth-required — cache 3 minutes
  hibp: 180_000,
  securityTrails: 180_000,
  intelligenceX: 180_000,
  censys: 180_000,
  libreTranslate: 180_000,
};

// ── Default rate limits per API ──────────────────────────────────────────────
const DEFAULT_RATE_LIMITS: Record<string, RateLimitConfig> = {
  // Very restrictive free tiers
  ipGeo: { maxRequests: 45, windowMs: 60_000 },          // ipapi.co: 1000/day ≈ 45/min
  hibp: { maxRequests: 10, windowMs: 60_000 },            // HIBP: 10/min
  gnews: { maxRequests: 10, windowMs: 60_000 },           // GNews: 100/day
  newsdata: { maxRequests: 10, windowMs: 60_000 },        // NewsData: 200/day
  phoneValidation: { maxRequests: 10, windowMs: 60_000 }, // Veriphone: 1000/day
  etherscan: { maxRequests: 5, windowMs: 1_000 },         // Etherscan: 5/sec

  // Moderate free tiers
  restCountries: { maxRequests: 60, windowMs: 60_000 },
  interpol: { maxRequests: 30, windowMs: 60_000 },
  fbi: { maxRequests: 30, windowMs: 60_000 },
  secEdgar: { maxRequests: 10, windowMs: 1_000 },         // SEC: 10/sec
  earthquakes: { maxRequests: 30, windowMs: 60_000 },
  weather: { maxRequests: 60, windowMs: 60_000 },
  ukPolice: { maxRequests: 15, windowMs: 60_000 },
  blockchain: { maxRequests: 30, windowMs: 60_000 },

  // Default for unlisted APIs
  _default: { maxRequests: 30, windowMs: 60_000 },
};

// ── Cache Store ──────────────────────────────────────────────────────────────
const cache = new Map<string, CacheEntry>();
const rateLimitWindows = new Map<string, RateLimitWindow>();
const stats: CacheStats = { hits: 0, misses: 0, evictions: 0, rateLimitBlocks: 0, entries: 0 };

// Max cache entries to prevent memory bloat
const MAX_CACHE_ENTRIES = 2000;

// ── Eviction (LRU-ish: remove expired first, then oldest) ───────────────────
function evictIfNeeded() {
  if (cache.size < MAX_CACHE_ENTRIES) return;

  const now = Date.now();
  // First pass: remove expired
  for (const [key, entry] of cache) {
    if (entry.expiresAt < now) {
      cache.delete(key);
      stats.evictions++;
    }
  }

  // Second pass: if still over limit, remove oldest 20%
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const entries = [...cache.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt);
    const toRemove = Math.ceil(entries.length * 0.2);
    for (let i = 0; i < toRemove; i++) {
      cache.delete(entries[i][0]);
      stats.evictions++;
    }
  }

  stats.entries = cache.size;
}

// ── Rate Limiter ─────────────────────────────────────────────────────────────
function checkRateLimit(apiName: string): boolean {
  const config = DEFAULT_RATE_LIMITS[apiName] ?? DEFAULT_RATE_LIMITS._default;
  const now = Date.now();
  const key = `rl:${apiName}`;

  const window = rateLimitWindows.get(key);
  if (!window || now - window.windowStart > config.windowMs) {
    // New window
    rateLimitWindows.set(key, { count: 1, windowStart: now });
    return true;
  }

  if (window.count >= config.maxRequests) {
    stats.rateLimitBlocks++;
    return false;
  }

  window.count++;
  return true;
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Build a cache key from API name and parameters
 */
function buildKey(apiName: string, params: Record<string, unknown>): string {
  const sortedParams = Object.keys(params)
    .sort()
    .map(k => `${k}=${JSON.stringify(params[k])}`)
    .join("&");
  return `${apiName}:${sortedParams}`;
}

/**
 * Wrap an API call with caching and rate limiting.
 * Returns cached data if available and not expired.
 * Checks rate limit before making a new call.
 */
export async function cachedApiCall<T>(
  apiName: string,
  params: Record<string, unknown>,
  fetcher: () => Promise<T>,
  options?: { ttlMs?: number; skipCache?: boolean; skipRateLimit?: boolean }
): Promise<T> {
  const key = buildKey(apiName, params);
  const now = Date.now();

  // Check cache first (unless skipCache)
  if (!options?.skipCache) {
    const cached = cache.get(key);
    if (cached && cached.expiresAt > now) {
      stats.hits++;
      return cached.data as T;
    }
  }

  stats.misses++;

  // Check rate limit
  if (!options?.skipRateLimit && !checkRateLimit(apiName)) {
    // If we have stale cache, return it rather than failing
    const stale = cache.get(key);
    if (stale) {
      stats.hits++;
      return stale.data as T;
    }
    throw new Error(`Rate limit exceeded for ${apiName}. Please try again shortly.`);
  }

  // Make the actual API call
  const data = await fetcher();

  // Store in cache
  evictIfNeeded();
  const ttl = options?.ttlMs ?? DEFAULT_TTL[apiName] ?? 300_000; // default 5 min
  cache.set(key, {
    data,
    expiresAt: now + ttl,
    createdAt: now,
  });
  stats.entries = cache.size;

  return data;
}

/**
 * Get cache statistics for the API Health Dashboard
 */
export function getCacheStats(): CacheStats & {
  cacheSize: number;
  rateLimitWindows: number;
  ttlConfig: Record<string, number>;
  rateLimitConfig: Record<string, RateLimitConfig>;
} {
  return {
    ...stats,
    cacheSize: cache.size,
    rateLimitWindows: rateLimitWindows.size,
    ttlConfig: DEFAULT_TTL,
    rateLimitConfig: DEFAULT_RATE_LIMITS,
  };
}

/**
 * Invalidate cache entries for a specific API
 */
export function invalidateCache(apiName?: string): number {
  if (!apiName) {
    const count = cache.size;
    cache.clear();
    stats.entries = 0;
    return count;
  }

  let count = 0;
  for (const key of cache.keys()) {
    if (key.startsWith(`${apiName}:`)) {
      cache.delete(key);
      count++;
    }
  }
  stats.entries = cache.size;
  return count;
}

/**
 * Get remaining rate limit for an API
 */
export function getRateLimitRemaining(apiName: string): { remaining: number; resetMs: number } {
  const config = DEFAULT_RATE_LIMITS[apiName] ?? DEFAULT_RATE_LIMITS._default;
  const key = `rl:${apiName}`;
  const window = rateLimitWindows.get(key);
  const now = Date.now();

  if (!window || now - window.windowStart > config.windowMs) {
    return { remaining: config.maxRequests, resetMs: 0 };
  }

  return {
    remaining: Math.max(0, config.maxRequests - window.count),
    resetMs: config.windowMs - (now - window.windowStart),
  };
}
