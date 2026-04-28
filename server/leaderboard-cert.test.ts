import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock rawDb ─────────────────────────────────────────────────────────────
const mockRawQuery = vi.fn();
const mockRawExecute = vi.fn();
vi.mock("./rawDb", () => ({
  rawQuery: (...args: any[]) => mockRawQuery(...args),
  rawExecute: (...args: any[]) => mockRawExecute(...args),
}));

// ─── Mock LLM ───────────────────────────────────────────────────────────────
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: JSON.stringify({ score: 85, grade: "Merit", feedback: "Good work" }) } }],
  }),
}));

// ─── Mock email ─────────────────────────────────────────────────────────────
vi.mock("./emailNotifications", () => ({
  sendEmailNotification: vi.fn().mockResolvedValue(true),
}));

// ─── Mock certificate PDF ───────────────────────────────────────────────────
vi.mock("./trainingCertificatePdf.js", () => ({
  generateCertificatePdf: vi.fn().mockResolvedValue(Buffer.from("fake-pdf-content")),
}));

import { lmsRouter } from "./routers/lms";

// ─── Helper: create a tRPC caller ───────────────────────────────────────────
function createCaller(userId: string | number = 1, userName = "Test User", email = "test@example.com") {
  return lmsRouter.createCaller({
    user: { id: userId, name: userName, email, openId: `open-${userId}`, role: "user" },
    req: { headers: { origin: "http://localhost:3000" } },
  } as any);
}

beforeEach(() => {
  vi.clearAllMocks();
});

// ═══════════════════════════════════════════════════════════════════════════
// LEADERBOARD TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe("LMS Leaderboard — getLeaderboard", () => {
  it("should return an empty array when no enrollments exist", async () => {
    mockRawQuery.mockResolvedValueOnce([]); // leaderRows
    mockRawQuery.mockResolvedValueOnce([]); // trackBreakdown

    const caller = createCaller();
    const result = await caller.getLeaderboard();

    expect(result).toEqual([]);
  });

  it("should return ranked learners with stats", async () => {
    mockRawQuery.mockResolvedValueOnce([
      {
        userId: "1", userName: "Alice", tracksEnrolled: 2,
        completedModules: 10, totalModulesStarted: 12,
        perfectScores: 3, totalQuizzesPassed: 8, certificatesEarned: 1,
      },
      {
        userId: "2", userName: "Bob", tracksEnrolled: 1,
        completedModules: 5, totalModulesStarted: 5,
        perfectScores: 1, totalQuizzesPassed: 4, certificatesEarned: 0,
      },
    ]);
    mockRawQuery.mockResolvedValueOnce([
      { userId: "1", trackId: "4-week", status: "completed", completedModules: 5, perfectScores: 2 },
      { userId: "1", trackId: "gdpr", status: "active", completedModules: 5, perfectScores: 1 },
      { userId: "2", trackId: "8-week", status: "active", completedModules: 5, perfectScores: 1 },
    ]);

    const caller = createCaller();
    const result = await caller.getLeaderboard();

    expect(result).toHaveLength(2);
    expect(result[0].rank).toBe(1);
    expect(result[0].userName).toBe("Alice");
    expect(result[0].completedModules).toBe(10);
    expect(result[0].perfectScores).toBe(3);
    expect(result[0].certificatesEarned).toBe(1);
    expect(result[0].tracksEnrolled).toBe(2);
    expect(result[0].tracks).toHaveLength(2);
    expect(result[0].tracks[0].trackId).toBe("4-week");
    expect(result[0].tracks[1].trackId).toBe("gdpr");

    expect(result[1].rank).toBe(2);
    expect(result[1].userName).toBe("Bob");
    expect(result[1].completedModules).toBe(5);
  });

  it("should assign correct badges based on stats", async () => {
    mockRawQuery.mockResolvedValueOnce([
      {
        userId: "1", userName: "Power User", tracksEnrolled: 4,
        completedModules: 25, totalModulesStarted: 25,
        perfectScores: 12, totalQuizzesPassed: 20, certificatesEarned: 3,
      },
    ]);
    mockRawQuery.mockResolvedValueOnce([]);

    const caller = createCaller();
    const result = await caller.getLeaderboard();

    const badges = result[0].badges;
    const badgeIds = badges.map((b: any) => b.id);

    // Should have module badges
    expect(badgeIds).toContain("first-step");
    expect(badgeIds).toContain("dedicated-learner");
    expect(badgeIds).toContain("knowledge-seeker");
    expect(badgeIds).toContain("master-analyst");

    // Should have quiz badges
    expect(badgeIds).toContain("sharp-mind");
    expect(badgeIds).toContain("quiz-master");
    expect(badgeIds).toContain("perfectionist");

    // Should have certificate badges
    expect(badgeIds).toContain("certified");
    expect(badgeIds).toContain("triple-certified");

    // Should have multi-track badges
    expect(badgeIds).toContain("multi-track");
    expect(badgeIds).toContain("all-rounder");
  });

  it("should assign minimal badges for a new learner", async () => {
    mockRawQuery.mockResolvedValueOnce([
      {
        userId: "3", userName: "Newbie", tracksEnrolled: 1,
        completedModules: 1, totalModulesStarted: 1,
        perfectScores: 0, totalQuizzesPassed: 1, certificatesEarned: 0,
      },
    ]);
    mockRawQuery.mockResolvedValueOnce([]);

    const caller = createCaller();
    const result = await caller.getLeaderboard();

    const badgeIds = result[0].badges.map((b: any) => b.id);
    expect(badgeIds).toContain("first-step");
    expect(badgeIds).not.toContain("dedicated-learner");
    expect(badgeIds).not.toContain("sharp-mind");
    expect(badgeIds).not.toContain("certified");
    expect(badgeIds).not.toContain("multi-track");
  });

  it("should handle null userName gracefully", async () => {
    mockRawQuery.mockResolvedValueOnce([
      {
        userId: "4", userName: null, tracksEnrolled: 1,
        completedModules: 0, totalModulesStarted: 0,
        perfectScores: 0, totalQuizzesPassed: 0, certificatesEarned: 0,
      },
    ]);
    mockRawQuery.mockResolvedValueOnce([]);

    const caller = createCaller();
    const result = await caller.getLeaderboard();

    expect(result[0].userName).toBe("Unknown");
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// CERTIFICATE DOWNLOAD TESTS (GDPR track)
// ═══════════════════════════════════════════════════════════════════════════

describe("LMS Certificate — downloadCertificate for GDPR", () => {
  it("should download a GDPR certificate successfully", async () => {
    mockRawQuery.mockResolvedValueOnce([
      {
        cert_id: "TC-GDPR-ABC123",
        user_id: 1,
        user_name: "Test User",
        track_id: "gdpr",
        module_title: "GDPR & Data Protection Compliance",
        completed_at: Date.now(),
        issued_at: Date.now(),
      },
    ]);

    const caller = createCaller(1);
    const result = await caller.downloadCertificate({ certId: "TC-GDPR-ABC123" });

    expect(result.certId).toBe("TC-GDPR-ABC123");
    expect(result.pdfBase64).toBeTruthy();
    // Verify it called generateCertificatePdf
    const { generateCertificatePdf } = await import("./trainingCertificatePdf.js");
    expect(generateCertificatePdf).toHaveBeenCalledWith(
      expect.objectContaining({
        certId: "TC-GDPR-ABC123",
        trackId: "gdpr",
      })
    );
  });

  it("should throw NOT_FOUND for non-existent certificate", async () => {
    mockRawQuery.mockResolvedValueOnce([]);

    const caller = createCaller(1);
    await expect(caller.downloadCertificate({ certId: "TC-FAKE-XYZ" })).rejects.toThrow();
  });

  it("should throw NOT_FOUND if cert belongs to different user", async () => {
    // The query filters by user_id, so if user 1 queries user 2's cert, it returns empty
    mockRawQuery.mockResolvedValueOnce([]);

    const caller = createCaller(1);
    await expect(caller.downloadCertificate({ certId: "TC-GDPR-OTHER" })).rejects.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// GDPR TRACK COMPLETION + CERTIFICATE ISSUANCE
// ═══════════════════════════════════════════════════════════════════════════

describe("LMS Certificate — checkTrackCompletion for GDPR", () => {
  it("should issue a certificate when all 6 GDPR modules are complete", async () => {
    // Query 1: completed count from lms_progress
    mockRawQuery.mockResolvedValueOnce([{ completedCount: 6 }]);
    // Query 2: existing cert check from training_certificates
    mockRawQuery.mockResolvedValueOnce([]);
    // Execute 1: insert cert
    mockRawExecute.mockResolvedValueOnce({});
    // Execute 2: update enrollment status
    mockRawExecute.mockResolvedValueOnce({});

    const caller = createCaller(1, "GDPR Learner", "gdpr@example.com");
    const result = await caller.checkTrackCompletion({ trackId: "gdpr" });

    expect(result.completed).toBe(true);
    expect(result.certId).toBeTruthy();
    expect(result.certId).toMatch(/^TC-GDPR-/);
    expect(result.alreadyIssued).toBe(false);
  });

  it("should return existing cert if already issued", async () => {
    // Query 1: completed count
    mockRawQuery.mockResolvedValueOnce([{ completedCount: 6 }]);
    // Query 2: existing cert found
    mockRawQuery.mockResolvedValueOnce([{ cert_id: "TC-GDPR-EXISTING" }]);

    const caller = createCaller(1);
    const result = await caller.checkTrackCompletion({ trackId: "gdpr" });

    expect(result.completed).toBe(true);
    expect(result.certId).toBe("TC-GDPR-EXISTING");
    expect(result.alreadyIssued).toBe(true);
  });

  it("should not issue cert if not all modules are complete", async () => {
    // Query 1: completed count (only 4 of 6)
    mockRawQuery.mockResolvedValueOnce([{ completedCount: 4 }]);

    const caller = createCaller(1);
    const result = await caller.checkTrackCompletion({ trackId: "gdpr" });

    expect(result.completed).toBe(false);
    expect(result.certId).toBeNull();
  });
});
