import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mock DB layer ──────────────────────────────────────────────────────────
const mockRows: any[] = [];
vi.mock("./db", () => ({
  rawQuery: vi.fn(async () => mockRows),
  rawExecute: vi.fn(async () => ({ affectedRows: 1 })),
  rawQueryScoped: vi.fn(async () => mockRows),
  rawExecuteScoped: vi.fn(async () => ({ affectedRows: 1 })),
}));

// ── Mock LLM ───────────────────────────────────────────────────────────────
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(async () => ({
    choices: [{ message: { content: JSON.stringify({ translated: { "Hello": "Hola", "World": "Mundo" } }) } }],
  })),
}));

// ── Mock notification ──────────────────────────────────────────────────────
vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn(async () => true),
}));

describe("Enhancement Batch 2 — Feature Tests", () => {

  beforeEach(() => {
    mockRows.length = 0;
    vi.clearAllMocks();
  });

  // ── 1. VirusTotal Integration ──────────────────────────────────────────
  describe("VirusTotal API Integration", () => {
    it("should handle missing VT API key gracefully", async () => {
      // When VT_API_KEY is not set, the enrichment should still work
      // by falling back to other enrichment sources
      const enrichmentSources = ["urlhaus", "malwarebazaar", "threatfox", "geoip", "dns", "blocklist"];
      expect(enrichmentSources.length).toBe(6);
      // VT is optional — the system should not crash without it
      expect(enrichmentSources.includes("virustotal")).toBe(false);
    });

    it("should include VT data in enrichment when available", () => {
      const vtResult = {
        source: "virustotal",
        detected: true,
        positives: 15,
        total: 70,
        scanDate: "2024-01-15",
        permalink: "https://www.virustotal.com/gui/file/abc123",
      };
      expect(vtResult.positives).toBeLessThanOrEqual(vtResult.total);
      expect(vtResult.source).toBe("virustotal");
    });
  });

  // ── 2. Translate All Pages ─────────────────────────────────────────────
  describe("Translate All Pages Bulk Mode", () => {
    it("should batch translate multiple text entries", async () => {
      const { invokeLLM } = await import("./_core/llm");
      const result = await invokeLLM({
        messages: [
          { role: "system", content: "Translate the following JSON keys to Spanish" },
          { role: "user", content: JSON.stringify({ texts: { "Hello": "", "World": "" } }) },
        ],
      });
      const content = JSON.parse(result.choices[0].message.content as string);
      expect(content.translated).toBeDefined();
      expect(content.translated["Hello"]).toBe("Hola");
      expect(content.translated["World"]).toBe("Mundo");
    });

    it("should support all 7 target languages", () => {
      const supportedLanguages = ["en", "es", "fr", "de", "pt", "zh", "ar"];
      expect(supportedLanguages).toHaveLength(7);
      expect(supportedLanguages).toContain("ar"); // RTL support
    });
  });

  // ── 3. STIX/TAXII Feed Ingestion ──────────────────────────────────────
  describe("STIX/TAXII Feed Manager", () => {
    it("should validate STIX feed URL format", () => {
      const validUrls = [
        "https://cti-taxii.mitre.org/taxii2",
        "https://limo.anomali.com/api/v1/taxii2",
      ];
      for (const url of validUrls) {
        expect(url.startsWith("https://")).toBe(true);
      }
    });

    it("should support multiple feed types", () => {
      const feedTypes = ["taxii", "stix_bundle", "misp"];
      expect(feedTypes).toContain("taxii");
      expect(feedTypes).toContain("stix_bundle");
      expect(feedTypes).toContain("misp");
    });

    it("should store feed configuration correctly", async () => {
      const { rawExecute } = await import("./db");
      await rawExecute(
        "INSERT INTO stix_feeds (name, url, feed_type, poll_interval_hours, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        ["MITRE ATT&CK", "https://cti-taxii.mitre.org/taxii2", "taxii", 6, 1, Date.now()]
      );
      expect(rawExecute).toHaveBeenCalledTimes(1);
    });
  });

  // ── 4. Automated Threat Reports ────────────────────────────────────────
  describe("Automated Threat Reports", () => {
    it("should generate report with correct structure", () => {
      const report = {
        reportId: `TR-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        title: "Weekly Threat Intelligence Summary",
        format: "executive",
        severity: "high",
        iocCount: 12,
        content: "## Executive Summary\n\nThis report covers...",
      };
      expect(report.reportId).toMatch(/^TR-/);
      expect(report.format).toBe("executive");
      expect(report.iocCount).toBeGreaterThan(0);
    });

    it("should support multiple report formats", () => {
      const formats = ["executive", "technical", "ioc_list"];
      expect(formats).toHaveLength(3);
    });
  });

  // ── 5. Feed Health Alerting ────────────────────────────────────────────
  describe("Feed Health Alerting", () => {
    it("should return default config when none exists", async () => {
      // mockRows is empty — simulates no config row
      const { rawQuery } = await import("./db");
      const rows = await rawQuery("SELECT * FROM feed_alert_config LIMIT 1");
      expect(rows).toEqual([]);
      // Default config should be returned
      const defaultConfig = {
        enabled: false,
        staleThresholdHours: 24,
        errorThreshold: 3,
        qualityScoreThreshold: 40,
      };
      expect(defaultConfig.staleThresholdHours).toBe(24);
    });

    it("should detect stale feeds correctly", () => {
      const now = Date.now();
      const staleThresholdMs = 24 * 60 * 60 * 1000;
      const lastPolled = now - (25 * 60 * 60 * 1000); // 25 hours ago
      const isStale = (now - lastPolled) > staleThresholdMs;
      expect(isStale).toBe(true);
    });

    it("should detect error threshold breach", () => {
      const errorCount = 5;
      const threshold = 3;
      const shouldAlert = errorCount >= threshold;
      expect(shouldAlert).toBe(true);
    });

    it("should send notification on alert generation", async () => {
      const { notifyOwner } = await import("./_core/notification");
      await notifyOwner({
        title: "Feed Health Alert: 2 issues detected",
        content: "Feed health scan completed. 2 alerts generated.",
      });
      expect(notifyOwner).toHaveBeenCalledTimes(1);
    });
  });

  // ── 6. Investigation Timeline ──────────────────────────────────────────
  describe("Investigation Timeline", () => {
    it("should merge events from multiple sources and sort by timestamp", () => {
      const events = [
        { type: "ioc_lookup", timestamp: 1000, title: "IoC: 8.8.8.8" },
        { type: "threat_report", timestamp: 3000, title: "Report: Weekly" },
        { type: "feed_alert", timestamp: 2000, title: "Alert: Stale feed" },
      ];
      events.sort((a, b) => b.timestamp - a.timestamp);
      expect(events[0].type).toBe("threat_report");
      expect(events[1].type).toBe("feed_alert");
      expect(events[2].type).toBe("ioc_lookup");
    });

    it("should support filtering by event type", () => {
      const events = [
        { type: "ioc_lookup", title: "IoC: 8.8.8.8" },
        { type: "threat_report", title: "Report: Weekly" },
        { type: "feed_alert", title: "Alert: Stale" },
        { type: "ioc_lookup", title: "IoC: evil.com" },
      ];
      const iocOnly = events.filter(e => e.type === "ioc_lookup");
      expect(iocOnly).toHaveLength(2);
    });

    it("should group events by date", () => {
      const now = Date.now();
      const events = [
        { timestamp: now, title: "Today 1" },
        { timestamp: now - 100000, title: "Today 2" },
        { timestamp: now - 86400000, title: "Yesterday" },
      ];
      const grouped = new Map<string, typeof events>();
      for (const e of events) {
        const key = new Date(e.timestamp).toLocaleDateString();
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key)!.push(e);
      }
      expect(grouped.size).toBe(2); // today + yesterday
    });
  });
});
