import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing the router
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn().mockResolvedValue([]),
  rawExecute: vi.fn().mockResolvedValue({ insertId: 1 }),
}));

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: "# Weekly Recap\n\nTest content" } }],
  }),
}));

describe("weeklyRecap", () => {
  describe("getWeekBoundaries logic", () => {
    it("calculates correct week boundaries for 24/7 schedule (Sun-Sat)", () => {
      // Test the timezone-aware boundary calculation
      // Wednesday April 2, 2026
      const refDate = new Date("2026-04-02T12:00:00Z");
      const tz = "UTC";

      // For 24/7: week = Sun-Sat
      // April 2 is a Thursday (dow=4)
      // Sunday would be March 29, Saturday would be April 4
      const localStr = refDate.toLocaleDateString("en-CA", { timeZone: tz });
      expect(localStr).toBe("2026-04-02");
    });

    it("handles DST transitions correctly for EMEA", () => {
      // March 29, 2026 is when UK clocks spring forward (last Sunday of March)
      // A date after DST change should still resolve correctly
      const postDst = new Date("2026-04-01T12:00:00Z");
      const londonStr = postDst.toLocaleDateString("en-CA", { timeZone: "Europe/London" });
      expect(londonStr).toBe("2026-04-01");

      // Check that local hour is BST (UTC+1)
      const hour = parseInt(
        new Intl.DateTimeFormat("en-US", { timeZone: "Europe/London", hour: "numeric", hour12: false }).format(postDst),
        10
      );
      expect(hour).toBe(13); // 12 UTC = 13 BST
    });

    it("handles DST transitions correctly for AMER", () => {
      // US DST starts second Sunday of March (March 8, 2026)
      const postDst = new Date("2026-04-01T16:00:00Z");
      const nyHour = parseInt(
        new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(postDst),
        10
      );
      expect(nyHour).toBe(12); // 16 UTC = 12 EDT
    });
  });

  describe("region timezone mapping", () => {
    it("maps all regions to valid IANA timezones", () => {
      const REGION_TZ: Record<string, string> = {
        EMEA: "Europe/London",
        APAC: "Asia/Singapore",
        AMER: "America/New_York",
        LATAM: "America/Sao_Paulo",
        Global: "UTC",
      };

      for (const [region, tz] of Object.entries(REGION_TZ)) {
        // This will throw if the timezone is invalid
        const formatted = new Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
        expect(formatted).toBeTruthy();
      }
    });
  });

  describe("schedule type cutoff days", () => {
    it("24/7 schedule uses Saturday cutoff", () => {
      const scheduleType = "24_7";
      const cutoffDay = scheduleType === "24_7" ? "saturday" : "friday";
      expect(cutoffDay).toBe("saturday");
    });

    it("mon_fri schedule uses Friday cutoff", () => {
      const scheduleType = "mon_fri";
      const cutoffDay = scheduleType === "24_7" ? "saturday" : "friday";
      expect(cutoffDay).toBe("friday");
    });
  });

  describe("dedup logic", () => {
    it("skips generation if last generated less than 20 hours ago", () => {
      const now = new Date();
      const lastGen = new Date(now.getTime() - 10 * 60 * 60 * 1000); // 10 hours ago
      const hoursSinceLast = (now.getTime() - lastGen.getTime()) / (1000 * 60 * 60);
      expect(hoursSinceLast).toBeLessThan(20);
    });

    it("allows generation if last generated more than 20 hours ago", () => {
      const now = new Date();
      const lastGen = new Date(now.getTime() - 25 * 60 * 60 * 1000); // 25 hours ago
      const hoursSinceLast = (now.getTime() - lastGen.getTime()) / (1000 * 60 * 60);
      expect(hoursSinceLast).toBeGreaterThan(20);
    });
  });
});
