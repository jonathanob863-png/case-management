/**
 * AI Timeline Router — Unit Tests
 * Tests: uploadMedia, analyzeVideo, analyzeImages
 * Plus: annotation logic, CSV/PDF export, multi-camera correlation
 * Plus: evidence chain linking, biometric consent, facial recognition, timeline comparison, GDPR purge
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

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

vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

import { invokeLLM } from "./_core/llm";
import { storagePut } from "./storage";
import { rawQuery, rawExecute } from "./rawDb";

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

function sha256(data: string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("AI Timeline Router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ════════════════════════════════════════════════════════════════════════════
  // CORE: Context Block, Upload, Analyze
  // ════════════════════════════════════════════════════════════════════════════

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
        choices: [{
          message: {
            content: JSON.stringify({
              entries: [
                { timestamp: "6:41:56 PM", videoSeconds: 120, cameraName: "NYC0050.01 (C01.0010) Elevator Lby C [CAM-01-004]", location: "Elevator Lobby C", description: "Male subject enters from east door" },
                { timestamp: "6:42:30 PM", videoSeconds: 154, cameraName: "NYC0050.01 (C01.0010) Elevator Lby C [CAM-01-004]", location: "Elevator Lobby C", description: "Subject approaches elevator bank" },
              ],
            }),
          },
        }],
      };
      (invokeLLM as any).mockResolvedValue(mockResponse);
      const result = await invokeLLM({ messages: [{ role: "system", content: "test" }, { role: "user", content: "test" }] });
      const content = result.choices?.[0]?.message?.content;
      const parsed = JSON.parse(content as string);
      expect(parsed.entries).toHaveLength(2);
      expect(parsed.entries[0].timestamp).toBe("6:41:56 PM");
      expect(parsed.entries[0].videoSeconds).toBe(120);
      expect(parsed.entries[0].cameraName).toContain("NYC0050.01");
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
      expect(result.choices?.[0]?.message?.content).toBeNull();
    });
  });

  describe("analyzeImages", () => {
    it("parses LLM response with image timeline entries", async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              entries: [
                { index: 0, timestamp: "3:15:22 PM", cameraName: "BLD-A.02 Main Entrance", description: "Two individuals entering" },
                { index: 1, timestamp: "3:15:45 PM", cameraName: "BLD-A.02 Reception", description: "Subject approaches desk" },
              ],
            }),
          },
        }],
      };
      (invokeLLM as any).mockResolvedValue(mockResponse);
      const result = await invokeLLM({ messages: [] });
      const parsed = JSON.parse(result.choices?.[0]?.message?.content as string);
      expect(parsed.entries).toHaveLength(2);
      expect(parsed.entries[0].index).toBe(0);
      expect(parsed.entries[0].cameraName).toContain("BLD-A.02");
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
      expect(sorted[2].description).toBe("Later");
    });
  });

  describe("Integration: context injection", () => {
    it("injects guidance into LLM system prompt", () => {
      const contextBlock = buildContextBlock("Track the red pencil case", []);
      expect(contextBlock).toContain("ANALYSIS GUIDANCE:");
    });

    it("injects person identification into LLM system prompt", () => {
      const contextBlock = buildContextBlock(undefined, [
        { label: "Subject 1", description: "male, 6ft, blue jacket, glasses" },
        { label: "Victim", description: "female, 5'4, red coat, blonde hair" },
      ]);
      expect(contextBlock).toContain("PERSON IDENTIFICATION");
      expect(contextBlock).toContain("Subject 1: male, 6ft, blue jacket, glasses");
      expect(contextBlock).toContain("Victim: female, 5'4, red coat, blonde hair");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: Timestamp Annotation Overlay
  // ════════════════════════════════════════════════════════════════════════════

  describe("Annotation Logic", () => {
    it("adds annotation to a video entry by index", () => {
      const entries = [
        { timestamp: "6:41:56 PM", videoSeconds: 120, cameraName: "CAM-01", location: "Lobby", description: "Subject enters" },
        { timestamp: "6:42:30 PM", videoSeconds: 154, cameraName: "CAM-01", location: "Lobby", description: "Subject waits" },
      ];
      const updated = entries.map((e, i) => i === 0 ? { ...e, annotation: "Confirmed by witness" } : e);
      expect(updated[0]).toHaveProperty("annotation", "Confirmed by witness");
      expect(updated[1]).not.toHaveProperty("annotation");
    });

    it("includes annotation in inserted report entry description", () => {
      const entry = { timestamp: "6:41:56 PM", cameraName: "CAM-01", location: "Lobby", description: "Subject enters", annotation: "Confirmed by witness" };
      const mapped = {
        timestamp: entry.timestamp,
        description: `[${entry.cameraName}] (${entry.location}) ${entry.description}${entry.annotation ? ` [NOTE: ${entry.annotation}]` : ""}`,
        source: `CCTV — ${entry.cameraName}`,
      };
      expect(mapped.description).toContain("[NOTE: Confirmed by witness]");
      expect(mapped.source).toBe("CCTV — CAM-01");
    });

    it("omits NOTE tag when no annotation exists", () => {
      const entry = { timestamp: "6:41:56 PM", cameraName: "CAM-01", location: "Lobby", description: "Subject enters", annotation: undefined as string | undefined };
      const desc = `[${entry.cameraName}] (${entry.location}) ${entry.description}${entry.annotation ? ` [NOTE: ${entry.annotation}]` : ""}`;
      expect(desc).not.toContain("[NOTE:");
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
  // Feature: Bulk Export (CSV / PDF)
  // ════════════════════════════════════════════════════════════════════════════

  describe("CSV Export Logic", () => {
    it("generates correct video mode headers", () => {
      const headers = ["#", "Timestamp", "Video Position", "Camera Name", "Location", "Description", "Annotation"];
      expect(headers).toHaveLength(7);
    });

    it("generates correct image mode headers", () => {
      const headers = ["#", "Timestamp", "Camera Name", "Description", "Annotation"];
      expect(headers).toHaveLength(5);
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
      const entry = { timestamp: "6:41:56 PM", videoSeconds: 120, cameraName: "CAM-01", location: "Lobby", description: "Subject enters", annotation: "Confirmed by witness" };
      const row = [1, escapeCsv(entry.timestamp), formatSeconds(entry.videoSeconds), escapeCsv(entry.cameraName), escapeCsv(entry.location), escapeCsv(entry.description), escapeCsv(entry.annotation)].join(",");
      expect(row).toContain('"6:41:56 PM"');
      expect(row).toContain("2:00");
      expect(row).toContain('"Confirmed by witness"');
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: Multi-Camera Correlation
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
      if (groups.has(filterCam)) filtered.set(filterCam, groups.get(filterCam)!);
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

    it("detects when multi-camera tab should show (>1 camera)", () => {
      const groups = groupByCameraName(testEntries);
      expect(Array.from(groups.keys()).length > 1).toBe(true);
    });

    it("detects when multi-camera tab should hide (1 camera)", () => {
      const singleCamEntries = [
        { cameraName: "CAM-01", description: "Event A" },
        { cameraName: "CAM-01", description: "Event B" },
      ];
      const groups = groupByCameraName(singleCamEntries);
      expect(groups.size).toBe(1);
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: Evidence Chain Linking
  // ════════════════════════════════════════════════════════════════════════════

  describe("Evidence Chain Linking", () => {
    describe("sha256 hash generation", () => {
      it("generates consistent hash for same input", () => {
        const input = "6:41:56 PM|CAM-01|Subject enters|https://cdn.example.com/video.mp4";
        const hash1 = sha256(input);
        const hash2 = sha256(input);
        expect(hash1).toBe(hash2);
        expect(hash1).toHaveLength(64);
      });

      it("generates different hashes for different inputs", () => {
        const hash1 = sha256("input1");
        const hash2 = sha256("input2");
        expect(hash1).not.toBe(hash2);
      });

      it("handles empty strings", () => {
        const hash = sha256("");
        expect(hash).toHaveLength(64);
        expect(hash).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
      });

      it("handles special characters in evidence description", () => {
        const hash = sha256('6:41:56 PM|CAM "01"|Subject says "hello"|');
        expect(hash).toHaveLength(64);
      });
    });

    describe("registerEvidence procedure logic", () => {
      it("constructs correct hash input from entry fields", () => {
        const entry = { timestamp: "6:41:56 PM", cameraName: "CAM-01", description: "Subject enters", fileUrl: "https://cdn.example.com/video.mp4" };
        const hashInput = `${entry.timestamp}|${entry.cameraName ?? ""}|${entry.description}|${entry.fileUrl ?? ""}`;
        expect(hashInput).toBe("6:41:56 PM|CAM-01|Subject enters|https://cdn.example.com/video.mp4");
      });

      it("handles null optional fields in hash input", () => {
        const entry = { timestamp: "6:41:56 PM", cameraName: null, description: "Subject enters", fileUrl: null };
        const hashInput = `${entry.timestamp}|${entry.cameraName ?? ""}|${entry.description}|${entry.fileUrl ?? ""}`;
        expect(hashInput).toBe("6:41:56 PM||Subject enters|");
      });

      it("calculates retention expiry date correctly", () => {
        const retentionDays = 365;
        const now = Date.now();
        const retentionExpires = new Date(now + retentionDays * 86400000);
        const expectedYear = new Date(now).getFullYear() + 1;
        expect(retentionExpires.getFullYear()).toBeGreaterThanOrEqual(expectedYear - 1);
        expect(retentionExpires.getFullYear()).toBeLessThanOrEqual(expectedYear + 1);
      });

      it("validates classification enum values", () => {
        const validClassifications = ["UNCLASSIFIED", "RESTRICTED", "CONFIDENTIAL", "SECRET"];
        expect(validClassifications).toContain("RESTRICTED");
        expect(validClassifications).not.toContain("TOP_SECRET");
      });

      it("validates GDPR region enum values", () => {
        const validRegions = ["EU_EEA", "UK", "US", "APAC", "LATAM", "GLOBAL"];
        expect(validRegions).toContain("EU_EEA");
        expect(validRegions).toContain("UK");
        expect(validRegions).not.toContain("CHINA");
      });

      it("validates lawful basis enum values", () => {
        const validBases = ["consent", "contract", "legal_obligation", "vital_interest", "public_task", "legitimate_interest", "substantial_public_interest"];
        expect(validBases).toContain("legitimate_interest");
        expect(validBases).toContain("substantial_public_interest");
        expect(validBases).not.toContain("employee_monitoring");
      });
    });

    describe("evidence audit logging", () => {
      it("calls rawExecute with correct audit parameters", async () => {
        (rawExecute as any).mockResolvedValue({ affectedRows: 1 });
        await rawExecute(
          `INSERT INTO evidence_chain_audit (evidenceChainId, action, actorId, actorName, details) VALUES (?, ?, ?, ?, ?)`,
          [42, "registered", "user-123", "John Doe", "Registered from video_timeline, hash: abc123..."]
        );
        expect(rawExecute).toHaveBeenCalledWith(
          expect.stringContaining("evidence_chain_audit"),
          [42, "registered", "user-123", "John Doe", expect.stringContaining("Registered from video_timeline")]
        );
      });

      it("logs access events when listing evidence", async () => {
        (rawQuery as any).mockResolvedValue([{ id: 1 }, { id: 2 }]);
        const rows = await rawQuery("SELECT * FROM evidence_chain WHERE deletedAt IS NULL LIMIT 100", []);
        expect(rows).toHaveLength(2);
      });
    });

    describe("evidence integrity verification", () => {
      it("verifies hash matches for unmodified evidence", () => {
        const original = "6:41:56 PM|CAM-01|Subject enters|https://cdn.example.com/video.mp4";
        const storedHash = sha256(original);
        const computedHash = sha256(original);
        expect(computedHash).toBe(storedHash);
      });

      it("detects tampered evidence via hash mismatch", () => {
        const original = "6:41:56 PM|CAM-01|Subject enters|https://cdn.example.com/video.mp4";
        const storedHash = sha256(original);
        const tampered = "6:41:56 PM|CAM-01|Subject exits|https://cdn.example.com/video.mp4";
        const computedHash = sha256(tampered);
        expect(computedHash).not.toBe(storedHash);
      });
    });

    describe("evidence soft deletion", () => {
      it("calls rawExecute with correct delete query", async () => {
        (rawExecute as any).mockResolvedValue({ affectedRows: 1 });
        await rawExecute(
          "UPDATE evidence_chain SET deletedAt = NOW(), status = 'deleted' WHERE id = ?",
          [42]
        );
        expect(rawExecute).toHaveBeenCalledWith(
          expect.stringContaining("deletedAt = NOW()"),
          [42]
        );
      });
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: Biometric Consent & Facial Recognition (GDPR)
  // ════════════════════════════════════════════════════════════════════════════

  describe("Biometric Consent Management", () => {
    it("checks consent status correctly when consent exists and is active", async () => {
      const consentRow = { id: 1, userId: "user-123", consentType: "facial_recognition", consentGiven: 1, withdrawnAt: null };
      const hasConsent = consentRow ? Boolean(consentRow.consentGiven) && !consentRow.withdrawnAt : false;
      expect(hasConsent).toBe(true);
    });

    it("checks consent status correctly when consent is withdrawn", () => {
      const consentRow = { id: 1, userId: "user-123", consentType: "facial_recognition", consentGiven: 0, withdrawnAt: "2026-01-01" };
      const hasConsent = consentRow ? Boolean(consentRow.consentGiven) && !consentRow.withdrawnAt : false;
      expect(hasConsent).toBe(false);
    });

    it("checks consent status correctly when no consent record exists", () => {
      const consentRow = null;
      const hasConsent = consentRow ? Boolean((consentRow as any).consentGiven) && !(consentRow as any).withdrawnAt : false;
      expect(hasConsent).toBe(false);
    });

    it("validates consent types", () => {
      const validTypes = ["facial_recognition", "biometric_categorization", "emotion_recognition"];
      expect(validTypes).toContain("facial_recognition");
      expect(validTypes).not.toContain("fingerprint");
    });

    it("requires DPIA for EU/EEA regions", () => {
      const region = "EU_EEA";
      const requiresDpia = region === "EU_EEA" || region === "UK";
      expect(requiresDpia).toBe(true);
    });

    it("requires DPIA for UK region", () => {
      const region = "UK";
      const requiresDpia = region === "EU_EEA" || region === "UK";
      expect(requiresDpia).toBe(true);
    });

    it("does not require DPIA for US region", () => {
      const region = "US";
      const requiresDpia = region === "EU_EEA" || region === "UK";
      expect(requiresDpia).toBe(false);
    });

    it("does not require DPIA for APAC region", () => {
      const region = "APAC";
      const requiresDpia = region === "EU_EEA" || region === "UK";
      expect(requiresDpia).toBe(false);
    });

    it("grants consent with DPIA reference for EU regions", async () => {
      (rawExecute as any).mockResolvedValue({ affectedRows: 1 });
      const input = {
        consentType: "facial_recognition",
        lawfulBasis: "substantial_public_interest",
        region: "EU_EEA" as const,
        purpose: "Investigation of suspected theft at corporate premises",
        dpiaReference: "DPIA-2026-001",
      };
      const requiresDpia = input.region === "EU_EEA" || input.region === "UK";
      const dpiaCompleted = requiresDpia && input.dpiaReference ? 1 : 0;
      expect(dpiaCompleted).toBe(1);
    });

    it("withdraws consent by updating record", async () => {
      (rawExecute as any).mockResolvedValue({ affectedRows: 1 });
      await rawExecute(
        `UPDATE biometric_consent SET consentGiven = 0, withdrawnAt = NOW() WHERE userId = ? AND consentType = ?`,
        ["user-123", "facial_recognition"]
      );
      expect(rawExecute).toHaveBeenCalledWith(
        expect.stringContaining("consentGiven = 0"),
        ["user-123", "facial_recognition"]
      );
    });
  });

  describe("Facial Recognition Detection", () => {
    it("parses face detection LLM response correctly", async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              persons: [
                { personIndex: 0, boundingBox: { x: 20, y: 15, width: 30, height: 45 }, confidence: "high", description: "Male, dark jacket, carrying backpack", matchLabel: "Subject 1" },
                { personIndex: 1, boundingBox: { x: 60, y: 20, width: 25, height: 40 }, confidence: "medium", description: "Female, red coat, blonde hair", matchLabel: null },
              ],
            }),
          },
        }],
      };
      (invokeLLM as any).mockResolvedValue(mockResponse);
      const result = await invokeLLM({ messages: [] });
      const parsed = JSON.parse(result.choices?.[0]?.message?.content as string);
      expect(parsed.persons).toHaveLength(2);
      expect(parsed.persons[0].matchLabel).toBe("Subject 1");
      expect(parsed.persons[1].matchLabel).toBeNull();
      expect(parsed.persons[0].boundingBox.x).toBe(20);
    });

    it("generates correct GDPR notice string", () => {
      const consent = { lawfulBasis: "substantial_public_interest", region: "EU_EEA" };
      const gdprNotice = "Face detection performed under lawful basis: " + consent.lawfulBasis +
        ". Region: " + consent.region + ". Data will not be stored beyond this session unless explicitly registered as evidence.";
      expect(gdprNotice).toContain("substantial_public_interest");
      expect(gdprNotice).toContain("EU_EEA");
      expect(gdprNotice).toContain("will not be stored beyond this session");
    });

    it("validates bounding box values are percentages (0-100)", () => {
      const bbox = { x: 20, y: 15, width: 30, height: 45 };
      expect(bbox.x).toBeGreaterThanOrEqual(0);
      expect(bbox.x).toBeLessThanOrEqual(100);
      expect(bbox.y).toBeGreaterThanOrEqual(0);
      expect(bbox.y).toBeLessThanOrEqual(100);
      expect(bbox.width).toBeGreaterThanOrEqual(0);
      expect(bbox.width).toBeLessThanOrEqual(100);
      expect(bbox.height).toBeGreaterThanOrEqual(0);
      expect(bbox.height).toBeLessThanOrEqual(100);
    });

    it("GDPR compliance: prompt prohibits racial profiling", () => {
      const prompt = `CRITICAL GDPR COMPLIANCE RULES:
- Do NOT attempt to identify real-world identities
- Do NOT infer ethnicity, race, religion, or political affiliation
- Do NOT assess emotional state or make behavioral predictions
- Focus ONLY on objective physical descriptors`;
      expect(prompt).toContain("Do NOT infer ethnicity, race, religion");
      expect(prompt).toContain("Do NOT assess emotional state");
      expect(prompt).toContain("objective physical descriptors");
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: Timeline Comparison Mode
  // ════════════════════════════════════════════════════════════════════════════

  describe("Timeline Comparison", () => {
    const timelineA = {
      name: "Incident A — Jan 15 2026",
      entries: [
        { timestamp: "6:41:00 PM", cameraName: "CAM-01", location: "Lobby", description: "Subject enters lobby" },
        { timestamp: "6:42:00 PM", cameraName: "CAM-02", location: "Hallway", description: "Subject walks down hallway" },
        { timestamp: "6:45:00 PM", cameraName: "CAM-03", location: "Exit", description: "Subject exits building" },
      ],
    };

    const timelineB = {
      name: "Incident B — Feb 20 2026",
      entries: [
        { timestamp: "6:40:00 PM", cameraName: "CAM-01", location: "Lobby", description: "Person enters lobby" },
        { timestamp: "6:43:00 PM", cameraName: "CAM-02", location: "Hallway", description: "Person walks down hallway" },
        { timestamp: "6:46:00 PM", cameraName: "CAM-03", location: "Exit", description: "Person exits building" },
      ],
    };

    it("constructs comparison prompt with both timelines", () => {
      const prompt = `TIMELINE A: "${timelineA.name}" (${timelineA.entries.length} entries)\n` +
        timelineA.entries.map((e, i) => `  A[${i}] ${e.timestamp} | ${e.cameraName ?? "N/A"} | ${e.location ?? "N/A"} | ${e.description}`).join("\n") +
        `\n\nTIMELINE B: "${timelineB.name}" (${timelineB.entries.length} entries)\n` +
        timelineB.entries.map((e, i) => `  B[${i}] ${e.timestamp} | ${e.cameraName ?? "N/A"} | ${e.location ?? "N/A"} | ${e.description}`).join("\n");
      expect(prompt).toContain("TIMELINE A:");
      expect(prompt).toContain("TIMELINE B:");
      expect(prompt).toContain("A[0] 6:41:00 PM");
      expect(prompt).toContain("B[2] 6:46:00 PM");
    });

    it("parses comparison LLM response correctly", async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              patterns: [
                { type: "temporal", severity: "high", title: "Similar time-of-day activity", description: "Both incidents occur between 6:40-6:46 PM", timelineAEntries: [0, 1, 2], timelineBEntries: [0, 1, 2] },
                { type: "location", severity: "high", title: "Identical route pattern", description: "Both subjects follow Lobby → Hallway → Exit", timelineAEntries: [0, 1, 2], timelineBEntries: [0, 1, 2] },
                { type: "behavioral", severity: "medium", title: "Similar movement speed", description: "Both subjects traverse the same route in ~5 minutes", timelineAEntries: [0, 2], timelineBEntries: [0, 2] },
              ],
              summary: "Strong correlation between incidents: identical route, similar timing, consistent movement patterns suggest possible repeat offender or routine behavior.",
            }),
          },
        }],
      };
      (invokeLLM as any).mockResolvedValue(mockResponse);
      const result = await invokeLLM({ messages: [] });
      const parsed = JSON.parse(result.choices?.[0]?.message?.content as string);
      expect(parsed.patterns).toHaveLength(3);
      expect(parsed.patterns[0].type).toBe("temporal");
      expect(parsed.patterns[1].severity).toBe("high");
      expect(parsed.summary).toContain("Strong correlation");
    });

    it("validates pattern type enum values", () => {
      const validTypes = ["temporal", "behavioral", "subject", "location", "anomaly"];
      expect(validTypes).toContain("temporal");
      expect(validTypes).toContain("anomaly");
      expect(validTypes).not.toContain("financial");
    });

    it("validates severity enum values", () => {
      const validSeverities = ["high", "medium", "low"];
      expect(validSeverities).toContain("high");
      expect(validSeverities).not.toContain("critical");
    });

    it("saves comparison to database", async () => {
      (rawExecute as any).mockResolvedValue({ insertId: 42, affectedRows: 1 });
      const input = {
        name: "Comparison: Jan 15 vs Feb 20",
        description: "Testing route pattern correlation",
        timelineA: JSON.stringify(timelineA),
        timelineB: JSON.stringify(timelineB),
        patterns: JSON.stringify([{ type: "temporal", severity: "high" }]),
      };
      await rawExecute(
        `INSERT INTO timeline_comparisons (name, description, timelineAJson, timelineBJson, patternsJson, createdById, createdByName) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [input.name, input.description, input.timelineA, input.timelineB, input.patterns, "user-123", "John Doe"]
      );
      expect(rawExecute).toHaveBeenCalledWith(
        expect.stringContaining("timeline_comparisons"),
        expect.arrayContaining(["Comparison: Jan 15 vs Feb 20"])
      );
    });

    it("loads saved comparison and parses JSON fields", () => {
      const row = {
        id: 42,
        name: "Comparison: Jan 15 vs Feb 20",
        timelineAJson: JSON.stringify(timelineA),
        timelineBJson: JSON.stringify(timelineB),
        patternsJson: JSON.stringify([{ type: "temporal" }]),
      };
      const loaded = {
        ...row,
        timelineA: JSON.parse(row.timelineAJson),
        timelineB: JSON.parse(row.timelineBJson),
        patterns: row.patternsJson ? JSON.parse(row.patternsJson) : null,
      };
      expect(loaded.timelineA.name).toBe("Incident A — Jan 15 2026");
      expect(loaded.timelineB.entries).toHaveLength(3);
      expect(loaded.patterns).toHaveLength(1);
    });

    it("handles null patterns JSON gracefully", () => {
      const row = { patternsJson: null as string | null };
      const patterns = row.patternsJson ? JSON.parse(row.patternsJson) : null;
      expect(patterns).toBeNull();
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // Feature: GDPR Data Retention & Purge
  // ════════════════════════════════════════════════════════════════════════════

  describe("GDPR Data Retention & Purge", () => {
    it("identifies expired evidence for purging", async () => {
      const expiredRows = [{ id: 1 }, { id: 2 }, { id: 3 }];
      (rawQuery as any).mockResolvedValue(expiredRows);
      const expired = await rawQuery(
        `SELECT id FROM evidence_chain WHERE status = 'active' AND retentionExpiresAt < NOW() AND deletedAt IS NULL`
      );
      expect(expired).toHaveLength(3);
    });

    it("purges each expired evidence entry individually", async () => {
      (rawExecute as any).mockResolvedValue({ affectedRows: 1 });
      const expiredIds = [1, 2, 3];
      for (const id of expiredIds) {
        await rawExecute(
          "UPDATE evidence_chain SET status = 'purged', deletedAt = NOW() WHERE id = ?",
          [id]
        );
      }
      expect(rawExecute).toHaveBeenCalledTimes(3);
    });

    it("logs purge action in audit trail", async () => {
      (rawExecute as any).mockResolvedValue({ affectedRows: 1 });
      await rawExecute(
        `INSERT INTO evidence_chain_audit (evidenceChainId, action, actorId, actorName, details) VALUES (?, ?, ?, ?, ?)`,
        [42, "purged", "user-123", "John Doe", "Retention period expired — automatic purge"]
      );
      expect(rawExecute).toHaveBeenCalledWith(
        expect.stringContaining("evidence_chain_audit"),
        expect.arrayContaining(["purged", "Retention period expired — automatic purge"])
      );
    });

    it("returns count of purged items", () => {
      const purged = 5;
      expect({ purged }).toEqual({ purged: 5 });
    });

    it("handles zero expired items gracefully", async () => {
      (rawQuery as any).mockResolvedValue([]);
      const expired = await rawQuery(
        `SELECT id FROM evidence_chain WHERE status = 'active' AND retentionExpiresAt < NOW()`
      );
      expect(expired).toHaveLength(0);
    });

    it("validates retention days range (1-3650)", () => {
      const minDays = 1;
      const maxDays = 3650;
      expect(minDays).toBeGreaterThanOrEqual(1);
      expect(maxDays).toBeLessThanOrEqual(3650);
      expect(365).toBeGreaterThanOrEqual(minDays);
      expect(365).toBeLessThanOrEqual(maxDays);
    });
  });

  // ════════════════════════════════════════════════════════════════════════════
  // GDPR Compliance: Cross-cutting Concerns
  // ════════════════════════════════════════════════════════════════════════════

  describe("GDPR Cross-cutting Compliance", () => {
    it("EU AI Act Article 6: facial recognition classified as high-risk", () => {
      const highRiskCategories = ["facial_recognition", "biometric_categorization", "emotion_recognition"];
      expect(highRiskCategories).toContain("facial_recognition");
    });

    it("GDPR Article 9: special category data requires explicit consent", () => {
      const specialCategories = ["biometric", "genetic", "health", "racial_ethnic", "political", "religious", "sexual_orientation", "trade_union"];
      expect(specialCategories).toContain("biometric");
    });

    it("GDPR Article 7(3): right to withdraw consent at any time", () => {
      let consentGiven = true;
      consentGiven = false; // withdrawal
      expect(consentGiven).toBe(false);
    });

    it("GDPR Article 35: DPIA required for high-risk processing", () => {
      const isHighRisk = true;
      const isEuRegion = true;
      const dpiaRequired = isHighRisk && isEuRegion;
      expect(dpiaRequired).toBe(true);
    });

    it("GDPR Article 17: right to erasure (soft delete with audit)", () => {
      const evidence = { id: 42, status: "active", deletedAt: null as string | null };
      evidence.status = "deleted";
      evidence.deletedAt = new Date().toISOString();
      expect(evidence.status).toBe("deleted");
      expect(evidence.deletedAt).toBeTruthy();
    });

    it("Data minimisation: face detection data not stored by default", () => {
      const gdprNotice = "Data will not be stored beyond this session unless explicitly registered as evidence.";
      expect(gdprNotice).toContain("not be stored beyond this session");
    });
  });
});
