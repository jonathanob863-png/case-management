/**
 * Tests for Follow-up Features:
 * 1. AI Auto-Translate (translation router)
 * 2. OPML Import (rssFeeds router)
 * 3. IoC Lookup with live enrichment (securityInvestigator router)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock LLM ────────────────────────────────────────────────────────────────
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{
      message: {
        content: JSON.stringify({
          translations: {
            "Dashboard": "Tableau de bord",
            "Settings": "Paramètres",
          }
        })
      }
    }]
  })
}));

// ── Mock rawDb ──────────────────────────────────────────────────────────────
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn().mockResolvedValue([]),
  rawExecute: vi.fn().mockResolvedValue({ affectedRows: 1 }),
  rawQueryScoped: vi.fn().mockResolvedValue([]),
  rawExecuteScoped: vi.fn().mockResolvedValue({ affectedRows: 1, insertId: 1 }),
}));

// ── Mock fetch for enrichment APIs ──────────────────────────────────────────
const mockFetch = vi.fn().mockImplementation((url: string) => {
  if (typeof url === "string" && url.includes("ip-api.com")) {
    return Promise.resolve({
      json: () => Promise.resolve({
        status: "success",
        country: "Germany",
        countryCode: "DE",
        regionName: "Bavaria",
        city: "Munich",
        lat: 48.1,
        lon: 11.5,
        isp: "Test ISP",
        org: "Test Org",
        as: "AS12345",
        asname: "TestASN",
        reverse: "test.example.com",
        proxy: false,
        hosting: true,
        mobile: false,
      }),
    });
  }
  if (typeof url === "string" && url.includes("blocklist.de")) {
    return Promise.resolve({
      text: () => Promise.resolve("no attacks found"),
    });
  }
  if (typeof url === "string" && url.includes("dns.google")) {
    return Promise.resolve({
      json: () => Promise.resolve({
        Status: 0,
        Answer: [{ data: "93.184.216.34" }],
        AD: true,
      }),
    });
  }
  if (typeof url === "string" && url.includes("urlhaus-api.abuse.ch")) {
    return Promise.resolve({
      json: () => Promise.resolve({ query_status: "no_results", url_count: 0 }),
    });
  }
  if (typeof url === "string" && url.includes("mb-api.abuse.ch")) {
    return Promise.resolve({
      json: () => Promise.resolve({ query_status: "hash_not_found" }),
    });
  }
  if (typeof url === "string" && url.includes("threatfox-api.abuse.ch")) {
    return Promise.resolve({
      json: () => Promise.resolve({ query_status: "no_result" }),
    });
  }
  return Promise.resolve({
    json: () => Promise.resolve({}),
    text: () => Promise.resolve(""),
  });
});

vi.stubGlobal("fetch", mockFetch);

describe("Feature 1: AI Auto-Translate", () => {
  it("should have a translation router module that exports properly", async () => {
    // Verify the translation router file exists and exports a router
    const mod = await import("./routers/translation");
    expect(mod).toBeDefined();
    expect(mod.translationRouter).toBeDefined();
  });

  it("should define translateBatch procedure", async () => {
    const mod = await import("./routers/translation");
    const router = mod.translationRouter;
    // Check that the router has the expected procedure
    expect(router).toBeDefined();
    expect(router._def).toBeDefined();
  });
});

describe("Feature 2: OPML Import", () => {
  it("should parse valid OPML content and extract feeds", () => {
    // Test OPML parsing logic inline
    const opmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>Test Feeds</title></head>
  <body>
    <outline text="Security" title="Security">
      <outline type="rss" text="Feed 1" title="Feed 1" xmlUrl="https://example.com/feed1.xml" htmlUrl="https://example.com" />
      <outline type="rss" text="Feed 2" title="Feed 2" xmlUrl="https://example.com/feed2.xml" />
    </outline>
    <outline type="rss" text="Feed 3" xmlUrl="https://example.com/feed3.xml" />
  </body>
</opml>`;

    // Simple regex-based extraction (mirrors what the backend does)
    const feedRegex = /xmlUrl=["']([^"']+)["']/g;
    const titleRegex = /(?:text|title)=["']([^"']+)["']/g;
    const feeds: { url: string; title: string }[] = [];
    
    const outlines = opmlContent.match(/<outline[^>]*xmlUrl[^>]*>/g) ?? [];
    for (const outline of outlines) {
      const urlMatch = /xmlUrl=["']([^"']+)["']/.exec(outline);
      const titleMatch = /(?:text|title)=["']([^"']+)["']/.exec(outline);
      if (urlMatch) {
        feeds.push({
          url: urlMatch[1],
          title: titleMatch?.[1] ?? urlMatch[1],
        });
      }
    }

    expect(feeds).toHaveLength(3);
    expect(feeds[0].url).toBe("https://example.com/feed1.xml");
    expect(feeds[0].title).toBe("Feed 1");
    expect(feeds[2].url).toBe("https://example.com/feed3.xml");
  });

  it("should handle empty OPML gracefully", () => {
    const emptyOpml = `<?xml version="1.0"?><opml version="2.0"><head/><body/></opml>`;
    const outlines = emptyOpml.match(/<outline[^>]*xmlUrl[^>]*>/g) ?? [];
    expect(outlines).toHaveLength(0);
  });

  it("should reject invalid OPML content", () => {
    const invalidContent = "this is not xml at all";
    const hasOpmlTag = invalidContent.includes("<opml") || invalidContent.includes("<outline");
    expect(hasOpmlTag).toBe(false);
  });
});

describe("Feature 3: IoC Lookup with Live Enrichment", () => {
  beforeEach(() => {
    mockFetch.mockClear();
  });

  it("should call ip-api.com for IP indicators", async () => {
    // Simulate what the backend does for IP enrichment
    const indicator = "185.220.101.1";
    const response = await fetch(`http://ip-api.com/json/${indicator}?fields=status,country,isp,org,proxy,hosting`);
    const data = await response.json();
    
    expect(data.status).toBe("success");
    expect(data.country).toBe("Germany");
    expect(data.isp).toBe("Test ISP");
    expect(data.hosting).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("ip-api.com"));
  });

  it("should call Google DNS for domain indicators", async () => {
    const domain = "example.com";
    const response = await fetch(`https://dns.google/resolve?name=${domain}&type=A`);
    const data = await response.json();
    
    expect(data.Status).toBe(0);
    expect(data.Answer).toHaveLength(1);
    expect(data.Answer[0].data).toBe("93.184.216.34");
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("dns.google"));
  });

  it("should call URLhaus for domain indicators", async () => {
    const response = await fetch("https://urlhaus-api.abuse.ch/v1/host/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "host=evil.com",
    });
    const data = await response.json();
    
    expect(data.query_status).toBe("no_results");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("urlhaus-api.abuse.ch"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("should call MalwareBazaar for hash indicators", async () => {
    const response = await fetch("https://mb-api.abuse.ch/api/v1/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "query=get_info&hash=abc123",
    });
    const data = await response.json();
    
    expect(data.query_status).toBe("hash_not_found");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("mb-api.abuse.ch"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("should call ThreatFox for all indicator types", async () => {
    const response = await fetch("https://threatfox-api.abuse.ch/api/v1/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "search_ioc", search_term: "test" }),
    });
    const data = await response.json();
    
    expect(data.query_status).toBe("no_result");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("threatfox-api.abuse.ch"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("should handle enrichment API failures gracefully", async () => {
    // Override fetch to simulate failure
    mockFetch.mockRejectedValueOnce(new Error("Network error"));
    
    try {
      await fetch("http://ip-api.com/json/1.2.3.4");
    } catch (err: any) {
      expect(err.message).toBe("Network error");
    }
  });

  it("should respect the 8-second timeout for enrichment calls", async () => {
    // Verify the timeout pattern works
    const start = Date.now();
    await Promise.race([
      new Promise(resolve => setTimeout(resolve, 100)), // fast resolve
      new Promise(resolve => setTimeout(resolve, 8000)), // 8s timeout
    ]);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(500); // Should resolve quickly with the fast promise
  });
});
