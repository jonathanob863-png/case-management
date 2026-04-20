import { logger } from "../logger";
/**
 * Web Search / Data API — Self-hosted
 *
 * Configure one of the following providers:
 *   SERPAPI_KEY   — SerpAPI (https://serpapi.com)
 *   BRAVE_API_KEY — Brave Search API (https://api.search.brave.com)
 *
 * If neither is configured, searches return an empty result set with a warning.
 */

export type WebSearchOptions = {
  query: string;
  num?: number;
  country?: string;
  language?: string;
};

export type WebSearchResult = {
  title: string;
  url: string;
  snippet: string;
  source?: string;
};

export type WebSearchResponse = {
  results: WebSearchResult[];
  provider: "serpapi" | "brave" | "none";
  query: string;
};

async function searchViaSerpApi(options: WebSearchOptions): Promise<WebSearchResult[]> {
  const key = process.env.SERPAPI_KEY;
  if (!key) throw new Error("SERPAPI_KEY not configured");
  const url = new URL("https://serpapi.com/search");
  url.searchParams.set("api_key", key);
  url.searchParams.set("q", options.query);
  url.searchParams.set("num", String(options.num ?? 10));
  if (options.country) url.searchParams.set("gl", options.country);
  if (options.language) url.searchParams.set("hl", options.language);
  const res = await fetch(url.toString());
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`SerpAPI request failed (${res.status}): ${detail}`);
  }
  const data = (await res.json()) as {
    organic_results?: Array<{ title: string; link: string; snippet: string; source?: string }>;
  };
  return (data.organic_results ?? []).map((r) => ({
    title: r.title, url: r.link, snippet: r.snippet, source: r.source,
  }));
}

async function searchViaBrave(options: WebSearchOptions): Promise<WebSearchResult[]> {
  const key = process.env.BRAVE_API_KEY;
  if (!key) throw new Error("BRAVE_API_KEY not configured");
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", options.query);
  url.searchParams.set("count", String(options.num ?? 10));
  if (options.country) url.searchParams.set("country", options.country);
  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json", "Accept-Encoding": "gzip", "X-Subscription-Token": key },
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Brave Search request failed (${res.status}): ${detail}`);
  }
  const data = (await res.json()) as {
    web?: { results?: Array<{ title: string; url: string; description: string; meta_url?: { hostname?: string } }> };
  };
  return (data.web?.results ?? []).map((r) => ({
    title: r.title, url: r.url, snippet: r.description, source: r.meta_url?.hostname,
  }));
}

/**
 * Perform a web search using the first available provider.
 * Priority: SerpAPI → Brave Search → empty result set (with warning).
 */
export async function webSearch(options: WebSearchOptions): Promise<WebSearchResponse> {
  if (process.env.SERPAPI_KEY) {
    const results = await searchViaSerpApi(options);
    return { results, provider: "serpapi", query: options.query };
  }
  if (process.env.BRAVE_API_KEY) {
    const results = await searchViaBrave(options);
    return { results, provider: "brave", query: options.query };
  }
  logger.warn("[webSearch] No search provider configured. Set SERPAPI_KEY or BRAVE_API_KEY.");
  return { results: [], provider: "none", query: options.query };
}

/**
 * @deprecated Use webSearch() instead.
 * Legacy stub — the Manus Forge Data API proxy has been removed.
 */
export async function callDataApi(
  _apiId: string,
  _options: Record<string, unknown> = {}
): Promise<unknown> {
  throw new Error(
    "callDataApi() is no longer available. Use webSearch() for web search, " +
    "or integrate the specific API directly. See server/_core/dataApi.ts."
  );
}
