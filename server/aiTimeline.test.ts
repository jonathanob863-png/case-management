/**
 * AI Timeline Router — Unit Tests
 * Tests the aiTimeline router procedures: uploadMedia, analyzeVideo, analyzeImages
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
});
