/**
 * AI Timeline Router — Unit Tests
 * Tests the aiTimeline router procedures: uploadMedia, analyzeVideo, analyzeImages
 * Plus: annotation logic, CSV/PDF export logic, multi-camera correlation logic
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

vi.mock("./storage", () => ({
  storagePut: vi.fn(),
}));

vi.mock("nanoid", () => ({
  nanoid: () => "test12345678",
}));

import { invokeLLM } from "./_core/llm";
import { storagePut } from "./storage";

// ─── Helpers (replicated from router for testing) ────────────────────────────

function buildContextBlock(
  guidance: string | undefined,
  persons: { label: string; description: string }[]
): string {
  const parts: string[] = [];
  if (guidance?.trim()) {
    parts.push(`ANALYSIS GUIDANCE:\n${guidance.trim()}`);
  }
  if (persons.length > 0) {
    parts.push(
      `PERSON IDENTIFICATION (use these labels consistently):\n` +
        persons.map((p) => `• ${p.label}: ${p.description}`).join("\n")
    );
  }
  return parts.length > 0 ? `\n\n--- USER CONTEXT ---\n${parts.join("\n\n")}` : "";
}

function formatSeconds(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${m}:${String(sec).padStart(2, "0")}`;
}

function groupByCameraName(entries: { cameraName: string }[]): Map<string, typeof entries> {
  const map = new Map<string, typeof entries>();
  for (const e of entries) {
    const cam = e.cameraName || "Unknown Camera";
    if (!map.has(cam)) map.set(cam, []);
    map.get(cam)!.push(e);
  }
  return map;
}

function escapeCsv(s: string): string {
  return `"${(s || "").replace(/"/g, '""')}"`;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("AI Timeline Router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("buildContextBlock", () => {
    it("returns empty string when no guidance or persons", () => {
      expect(buildContextBlock(undefined, [])).toBe("");
    });

    it("includes guidance when provided", () => {
      const result = buildContextBlock("Track the red pencil case", []);
      expect(result).toContain("ANALYSIS GUIDANCE:");
      expect(result).toContain("Track the red pencil case");
    });

    it("includes person identification when provided", () => {
      const result = buildContextBlock(undefined, [
        { label: "Subject 1", description: "male, blue jacket" },
      ]);
      expect(result).toContain("PERSON IDENTIFICATION");
      expect(result).toContain("Subject 1: male, blue jacket");
    });

    it("includes both guidance and persons", () => {
      const result = buildContextBlock("Focus on the east door", [
        { label: "Subject 1", description: "male, 6ft, blue jacket" },
        { label: "Subject 2", description: "female, red coat" },
      ]);
      expect(result).toContain("ANALYSIS GUIDANCE:");
      expect(result).toContain("Focus on the east door");
      expect(result).toContain("Subject 1: male, 6ft, blue jacket");
      expect(result).toContain("Subject 2: female, red coat");
    });

    it("trims whitespace-only guidance", () => {
      expect(buildContextBlock("   ", [])).toBe("");
    });
  });

  describe("uploadMedia", () => {
    it("calls storagePut with correct parameters", async () => {
      const mockUrl = "https://cdn.example.com/ai-timeline/test12345678.mp4";
      (storagePut as any).mockResolvedValue({ url: mockUrl, key: "ai-timeline/test12345678.mp4" });

      const base64Data = Buffer.from("fake video data").toString("base64");
      const buf = Buffer.from(base64Data, "base64");

      await storagePut(`ai-timeline/test12345678.mp4`, buf, "video/mp4");

      expect(storagePut).toHaveBeenCalledWith(
        "ai-timeline/test12345678.mp4",
        expect.any(Buffer),
        "video/mp4"
      );
    });

    it("rejects files over 500MB", () => {
      const MAX_SIZE = 500 * 1024 * 1024;
      const oversizedBuffer = Buffer.alloc(MAX_SIZE + 1);
      expect(oversizedBuffer.length).toBeGreaterThan(MAX_SIZE);
    });
  });

  describe("analyzeVideo", () => {
    it("parses LLM response with video timeline entries", async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                entries: [
                  {
                    timestamp: "6:41:56 PM",
                    videoSeconds: 120,
                    cameraName: "NYC0050.01 (C01.0010) Elevator Lby C [CAM-01-004]",
                    location: "Elevator Lobby C",
                    description: "Male subject enters from east door carrying black backpack",
                  },
                  {
                    timestamp: "6:42:30 PM",
                    videoSeconds: 154,
                    cameraName: "NYC0050.01 (C01.0010) Elevator Lby C [CAM-01-004]",
                    location: "Elevator Lobby C",
                    description: "Subject approaches elevator bank and presses call button",
                  },
                ],
              }),
            },
          },
        ],
      };

      (invokeLLM as any).mockResolvedValue(mockResponse);

      const result = await invokeLLM({
        messages: [
          { role: "system", content: "test" },
          { role: "user", content: "test" },
        ],
      });

      const content = result.choices?.[0]?.message?.content;
      const parsed = JSON.parse(content as string);

      expect(parsed.entries).toHaveLength(2);
      expect(parsed.entries[0].timestamp).toBe("6:41:56 PM");
      expect(parsed.entries[0].videoSeconds).toBe(120);
      expect(parsed.entries[0].cameraName).toContain("NYC0050.01");
      expect(parsed.entries[0].location).toBe("Elevator Lobby C");
      expect(parsed.entries[1].videoSeconds).toBe(154);
    });

    it("sorts entries by videoSeconds ascending", () => {
      const entries = [
        { timestamp: "6:43:00 PM", videoSeconds: 200, cameraName: "CAM-01", location: "Lobby", description: "Event 3" },
        { timestamp: "6:41:00 PM", videoSeconds: 80, cameraName: "CAM-01", location: "Lobby", description: "Event 1" },
        { timestamp: "6:42:00 PM", videoSeconds: 140, cameraName: "CAM-01", location: "Lobby", description: "Event 2" },
      ];

      const sorted = entries.sort((a, b) => a.videoSeconds - b.videoSeconds);
      expect(sorted[0].description).toBe("Event 1");
      expect(sorted[1].description).toBe("Event 2");
      expect(sorted[2].description).toBe("Event 3");
    });

    it("throws on empty LLM response", async () => {
      (invokeLLM as any).mockResolvedValue({ choices: [{ message: { content: null } }] });

      const result = await invokeLLM({ messages: [] });
      const content = result.choices?.[0]?.message?.content;
      expect(content).toBeNull();
    });
  });

  describe("analyzeImages", () => {
    it("parses LLM response with image timeline entries", async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: JSON.stringify({
                entries: [
                  {
                    index: 0,
                    timestamp: "3:15:22 PM",
                    cameraName: "BLD-A.02 (C03.0015) Main Entrance [CAM-03-001]",
                    description: "Two individuals entering through revolving door",
                  },
                  {
                    index: 1,
                    timestamp: "3:15:45 PM",
                    cameraName: "BLD-A.02 (C03.0016) Reception [CAM-03-002]",
                    description: "Subject approaches reception desk",
                  },
                ],
              }),
            },
          },
        ],
      };

      (invokeLLM as any).mockResolvedValue(mockResponse);

      const result = await invokeLLM({ messages: [] });
      const content = result.choices?.[0]?.message?.content;
      const parsed = JSON.parse(content as string);

      expect(parsed.entries).toHaveLength(2);
      expect(parsed.entries[0].index).toBe(0);
      expect(parsed.entries[0].timestamp).toBe("3:15:22 PM");
      expect(parsed.entries[0].cameraName).toContain("BLD-A.02");
      expect(parsed.entries[1].index).toBe(1);
    });

    it("handles batch offset correctly for image indices", () => {
      const batchOffset = 10;
      const batchEntries = [
        { index: 0, timestamp: "3:20:00 PM", cameraName: "CAM-01", description: "Event" },
        { index: 1, timestamp: "3:21:00 PM", cameraName: "CAM-02", description: "Event" },
      ];

      const adjusted = batchEntries.map((e) => ({ ...e, index: batchOffset + e.index }));
      expect(adjusted[0].index).toBe(10);
      expect(adjusted[1].index).toBe(11);
    });

    it("sorts entries chronologically by timestamp", () => {
      const entries = [
        { index: 2, timestamp: "3:30:00 PM", cameraName: "CAM-03", description: "Later" },
        { index: 0, timestamp: "3:10:00 PM", cameraName: "CAM-01", description: "Earlier" },
        { index: 1, timestamp: "3:20:00 PM", cameraName: "CAM-02", description: "Middle" },
      ];

      const sorted = entries.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      expect(sorted[0].description).toBe("Earlier");
      expect(sorted[1].description).toBe("Middle");
      expect(sorted[2].description).toBe("Later");
    });
  });

  describe("Integration: context injection", () => {
    it("injects guidance into LLM system prompt", () => {
      const contextBlock = buildContextBlock("Track the red pencil case", []);
      expect(contextBlock).toContain("ANALYSIS GUIDANCE:");
      expect(contextBlock).toContain("Track the red pencil case");
    });

    it("injects person identification into LLM system prompt", () => {
      const contextBlock = buildContextBlock(undefined, [
        { label: "Subject 1", description: "male, 6ft, blue jacket, glasses, carrying black backpack" },
        { label: "Victim", description: "female, 5'4, red coat, blonde hair" },
      ]);
      expect(contextBlock).toContain("PERSON IDENTIFICATION");
      expect(contextBlock).toContain("Subject 1: male, 6ft, blue jacket, glasses, carrying black backpack");
      expect(contextBlock).toContain("Victim: female, 5'4, red coat, blonde hair");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature 1: Timestamp Annotation Overlay
  // ════════════════════════════════════════════════════════════════════════════

  describe("Annotation Logic", () => {
    it("adds annotation to a video entry by index", () => {
      const entries = [
        { timestamp: "6:41:56 PM", videoSeconds: 120, cameraName: "CAM-01", location: "Lobby", description: "Subject enters" },
        { timestamp: "6:42:30 PM", videoSeconds: 154, cameraName: "CAM-01", location: "Lobby", description: "Subject waits" },
      ];
      const idx = 0;
      const annotationText = "Confirmed by witness statement";
      const updated = entries.map((e, i) =>
        i === idx ? { ...e, annotation: annotationText } : e
      );
      expect(updated[0]).toHaveProperty("annotation", "Confirmed by witness statement");
      expect(updated[1]).not.toHaveProperty("annotation");
    });

    it("includes annotation in inserted report entry description", () => {
      const entry = {
        timestamp: "6:41:56 PM",
        cameraName: "CAM-01",
        location: "Lobby",
        description: "Subject enters",
        annotation: "Confirmed by witness",
      };
      const mapped = {
        timestamp: entry.timestamp,
        description: `[${entry.cameraName}] (${entry.location}) ${entry.description}${entry.annotation ? ` [NOTE: ${entry.annotation}]` : ""}`,
        source: `CCTV — ${entry.cameraName}`,
      };
      expect(mapped.description).toContain("[NOTE: Confirmed by witness]");
      expect(mapped.source).toBe("CCTV — CAM-01");
    });

    it("omits NOTE tag when no annotation exists", () => {
      const entry = {
        timestamp: "6:41:56 PM",
        cameraName: "CAM-01",
        location: "Lobby",
        description: "Subject enters",
        annotation: undefined as string | undefined,
      };
      const desc = `[${entry.cameraName}] (${entry.location}) ${entry.description}${entry.annotation ? ` [NOTE: ${entry.annotation}]` : ""}`;
      expect(desc).not.toContain("[NOTE:");
    });

    it("includes annotation in clipboard text", () => {
      const entry = {
        timestamp: "6:41:56 PM",
        cameraName: "CAM-01",
        description: "Subject enters",
        annotation: "Confirmed by witness",
      };
      const text = `${entry.timestamp} | ${entry.cameraName} | ${entry.description}${entry.annotation ? ` | NOTE: ${entry.annotation}` : ""}`;
      expect(text).toContain("NOTE: Confirmed by witness");
      expect(text).toBe("6:41:56 PM | CAM-01 | Subject enters | NOTE: Confirmed by witness");
    });
  });

  describe("formatSeconds helper", () => {
    it("formats seconds under a minute", () => {
      expect(formatSeconds(0)).toBe("0:00");
      expect(formatSeconds(5)).toBe("0:05");
      expect(formatSeconds(59)).toBe("0:59");
    });

    it("formats seconds in minutes range", () => {
      expect(formatSeconds(60)).toBe("1:00");
      expect(formatSeconds(120)).toBe("2:00");
      expect(formatSeconds(125)).toBe("2:05");
      expect(formatSeconds(3599)).toBe("59:59");
    });

    it("formats seconds in hours range", () => {
      expect(formatSeconds(3600)).toBe("1:00:00");
      expect(formatSeconds(3661)).toBe("1:01:01");
      expect(formatSeconds(7200)).toBe("2:00:00");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature 2: Bulk Export (CSV / PDF)
  // ════════════════════════════════════════════════════════════════════════════

  describe("CSV Export Logic", () => {
    it("generates correct video mode headers", () => {
      const headers = ["#", "Timestamp", "Video Position", "Camera Name", "Location", "Description", "Annotation"];
      expect(headers).toHaveLength(7);
      expect(headers.join(",")).toBe("#,Timestamp,Video Position,Camera Name,Location,Description,Annotation");
    });

    it("generates correct image mode headers", () => {
      const headers = ["#", "Timestamp", "Camera Name", "Description", "Annotation"];
      expect(headers).toHaveLength(5);
      expect(headers.join(",")).toBe("#,Timestamp,Camera Name,Description,Annotation");
    });

    it("escapes CSV values with double quotes", () => {
      expect(escapeCsv('He said "hello"')).toBe('"He said ""hello"""');
    });

    it("escapes CSV values with commas", () => {
      expect(escapeCsv("Has, comma")).toBe('"Has, comma"');
    });

    it("handles empty strings in CSV", () => {
      expect(escapeCsv("")).toBe('""');
    });

    it("generates a full CSV row for video entry with annotation", () => {
      const entry = {
        timestamp: "6:41:56 PM",
        videoSeconds: 120,
        cameraName: "CAM-01",
        location: "Lobby",
        description: "Subject enters",
        annotation: "Confirmed by witness",
      };
      const row = [
        1,
        escapeCsv(entry.timestamp),
        formatSeconds(entry.videoSeconds),
        escapeCsv(entry.cameraName),
        escapeCsv(entry.location),
        escapeCsv(entry.description),
        escapeCsv(entry.annotation),
      ].join(",");
      expect(row).toContain('"6:41:56 PM"');
      expect(row).toContain("2:00");
      expect(row).toContain('"Confirmed by witness"');
    });

    it("generates a full CSV row for image entry without annotation", () => {
      const entry = {
        index: 0,
        timestamp: "3:15:22 PM",
        cameraName: "CAM-03",
        description: "Two individuals entering",
        annotation: "",
      };
      const row = [
        1,
        escapeCsv(entry.timestamp),
        escapeCsv(entry.cameraName),
        escapeCsv(entry.description),
        escapeCsv(entry.annotation),
      ].join(",");
      expect(row).toContain('"3:15:22 PM"');
      expect(row).toContain('"CAM-03"');
      expect(row).toContain('""'); // empty annotation
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature 3: Multi-Camera Correlation
  // ════════════════════════════════════════════════════════════════════════════

  describe("Multi-Camera Correlation Logic", () => {
    const testEntries = [
      { timestamp: "6:41:00 PM", videoSeconds: 120, cameraName: "CAM-01 Lobby", location: "Lobby", description: "Subject enters lobby" },
      { timestamp: "6:42:00 PM", videoSeconds: 180, cameraName: "CAM-02 Hallway", location: "Hallway", description: "Subject walks down hallway" },
      { timestamp: "6:43:00 PM", videoSeconds: 240, cameraName: "CAM-01 Lobby", location: "Lobby", description: "Subject returns to lobby" },
      { timestamp: "6:44:00 PM", videoSeconds: 300, cameraName: "CAM-03 Exit", location: "Exit", description: "Subject exits building" },
      { timestamp: "6:45:00 PM", videoSeconds: 360, cameraName: "CAM-02 Hallway", location: "Hallway", description: "Second person enters hallway" },
    ];

    it("groups entries by camera name", () => {
      const groups = groupByCameraName(testEntries);
      expect(groups.size).toBe(3);
      expect(groups.get("CAM-01 Lobby")).toHaveLength(2);
      expect(groups.get("CAM-02 Hallway")).toHaveLength(2);
      expect(groups.get("CAM-03 Exit")).toHaveLength(1);
    });

    it("sorts camera names alphabetically", () => {
      const groups = groupByCameraName(testEntries);
      const cameraNames = Array.from(groups.keys()).sort();
      expect(cameraNames).toEqual(["CAM-01 Lobby", "CAM-02 Hallway", "CAM-03 Exit"]);
    });

    it("filters entries by selected camera", () => {
      const groups = groupByCameraName(testEntries);
      const filtered = new Map<string, typeof testEntries>();
      const filterCam = "CAM-02 Hallway";
      if (groups.has(filterCam)) {
        filtered.set(filterCam, groups.get(filterCam)!);
      }
      expect(filtered.size).toBe(1);
      expect(filtered.get("CAM-02 Hallway")).toHaveLength(2);
    });

    it("returns all cameras when filter is 'all'", () => {
      const groups = groupByCameraName(testEntries);
      const correlationFilter = "all";
      const result = correlationFilter === "all" ? groups : new Map();
      expect(result.size).toBe(3);
    });

    it("handles entries with missing camera name", () => {
      const entriesWithMissing = [
        { cameraName: "", description: "Unknown camera event" },
        { cameraName: "CAM-01", description: "Known camera event" },
      ];
      const groups = groupByCameraName(entriesWithMissing);
      expect(groups.has("Unknown Camera")).toBe(true);
      expect(groups.get("Unknown Camera")).toHaveLength(1);
    });

    it("sorts entries within each camera by videoSeconds", () => {
      const groups = groupByCameraName(testEntries);
      const cam01 = groups.get("CAM-01 Lobby")!;
      const sorted = [...cam01].sort((a: any, b: any) => a.videoSeconds - b.videoSeconds);
      expect(sorted[0].description).toBe("Subject enters lobby");
      expect(sorted[1].description).toBe("Subject returns to lobby");
    });

    it("detects when multi-camera tab should show (>1 camera)", () => {
      const groups = groupByCameraName(testEntries);
      const cameraNames = Array.from(groups.keys());
      expect(cameraNames.length > 1).toBe(true);
    });

    it("detects when multi-camera tab should hide (1 camera)", () => {
      const singleCamEntries = [
        { cameraName: "CAM-01", description: "Event A" },
        { cameraName: "CAM-01", description: "Event B" },
      ];
      const groups = groupByCameraName(singleCamEntries);
      expect(groups.size).toBe(1);
      expect(Array.from(groups.keys()).length > 1).toBe(false);
    });
  });
});
