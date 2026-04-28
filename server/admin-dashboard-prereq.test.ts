import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing the router
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({ choices: [{ message: { content: "Great work!" } }] }),
}));

vi.mock("./_core/notification", () => ({
  notifyOwner: vi.fn().mockResolvedValue(true),
}));

vi.mock("./emailNotifications", () => ({
  sendEmailNotification: vi.fn().mockResolvedValue(true),
}));

vi.mock("nanoid", () => ({
  nanoid: vi.fn(() => "ABCDE12345"),
}));

vi.mock("./logger", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

vi.mock("./trainingCertificatePdf", () => ({
  generateCertificatePdf: vi.fn().mockResolvedValue(Buffer.from("fake-pdf")),
}));

import { rawQuery, rawExecute } from "./rawDb";
const mockRawQuery = rawQuery as ReturnType<typeof vi.fn>;
const mockRawExecute = rawExecute as ReturnType<typeof vi.fn>;

import { appRouter } from "./routers";
import { curriculum } from "./training/curriculum";

const adminCtx = { user: { id: 1, openId: "admin-1", name: "Admin User", role: "admin", email: "admin@test.com", loginMethod: "manus" as const } } as any;
const managerCtx = { user: { id: 2, openId: "mgr-1", name: "Manager", role: "manager", email: "mgr@test.com", loginMethod: "manus" as const } } as any;
const userCtx = { user: { id: 3, openId: "user-1", name: "Trainee", role: "user", email: "user@test.com", loginMethod: "manus" as const } } as any;

describe("Training Admin Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAdminDashboard", () => {
    function mockAdminDashboardQueries(overrides: Partial<{
      enrollmentStats: any[];
      enrollmentTrend: any[];
      quizStats: any[];
      gradingQueue: any[];
      completionMetrics: any[];
      moduleCompletion: any[];
      totalLearners: any[];
      recentActivity: any[];
    }> = {}) {
      mockRawQuery
        .mockResolvedValueOnce(overrides.enrollmentStats ?? [])
        .mockResolvedValueOnce(overrides.enrollmentTrend ?? [])
        .mockResolvedValueOnce(overrides.quizStats ?? [])
        .mockResolvedValueOnce(overrides.gradingQueue ?? [])
        .mockResolvedValueOnce(overrides.completionMetrics ?? [])
        .mockResolvedValueOnce(overrides.moduleCompletion ?? [])
        .mockResolvedValueOnce(overrides.totalLearners ?? [{ count: "0" }])
        .mockResolvedValueOnce(overrides.recentActivity ?? []);
    }

    it("should return dashboard data for admin users", async () => {
      const caller = appRouter.createCaller(adminCtx);

      mockAdminDashboardQueries({
        enrollmentStats: [
          { trackId: "4-week", totalEnrollments: "5", activeEnrollments: "3", completedEnrollments: "2" },
          { trackId: "gdpr", totalEnrollments: "3", activeEnrollments: "2", completedEnrollments: "1" },
        ],
        enrollmentTrend: [
          { weekStart: "2026-04-14", enrollments: "2" },
          { weekStart: "2026-04-21", enrollments: "3" },
        ],
        quizStats: [
          { trackId: "4-week", avgScore: "85.5", minScore: "60", maxScore: "100", totalAttempts: "10", passedAttempts: "8", perfectScores: "3" },
        ],
        gradingQueue: [
          { trackId: "4-week", totalSubmissions: "8", pendingGrading: "2", graded: "5", inProgress: "1" },
        ],
        completionMetrics: [
          { trackId: "4-week", completedCount: "2", avgDaysToComplete: "21.5", fastestDays: "14.0", slowestDays: "29.0" },
        ],
        moduleCompletion: [
          { trackId: "4-week", uniqueModulesStarted: "10", totalCompletions: "25", uniqueLearners: "5" },
        ],
        totalLearners: [{ count: "8" }],
        recentActivity: [
          { type: "enrollment", userId: "user-1", trackId: "4-week", timestamp: "1710000000000", detail: null },
          { type: "quiz", userId: "user-2", trackId: "gdpr", timestamp: "1709900000000", detail: "85%" },
        ],
      });

      const result = await caller.lms.getAdminDashboard();

      expect(result.enrollmentStats).toHaveLength(2);
      expect(result.enrollmentStats[0].trackId).toBe("4-week");
      expect(result.enrollmentStats[0].totalEnrollments).toBe(5);
      expect(result.enrollmentStats[0].completionRate).toBe(40);

      expect(result.enrollmentTrend).toHaveLength(2);
      expect(result.enrollmentTrend[0].enrollments).toBe(2);

      expect(result.quizStats).toHaveLength(1);
      expect(result.quizStats[0].avgScore).toBe(85.5);
      expect(result.quizStats[0].passRate).toBe(80);

      expect(result.gradingQueue[0].pendingGrading).toBe(2);
      expect(result.completionMetrics[0].avgDaysToComplete).toBe(21.5);
      expect(result.totalUniqueLearners).toBe(8);
      expect(result.recentActivity).toHaveLength(2);
    });

    it("should allow manager role access", async () => {
      const caller = appRouter.createCaller(managerCtx);
      mockAdminDashboardQueries();

      const result = await caller.lms.getAdminDashboard();
      expect(result.totalUniqueLearners).toBe(0);
      expect(result.enrollmentStats).toHaveLength(0);
    });

    it("should deny access to regular users", async () => {
      const caller = appRouter.createCaller(userCtx);
      await expect(caller.lms.getAdminDashboard()).rejects.toThrow("Admin access required");
    });

    it("should calculate completion rate correctly", async () => {
      const caller = appRouter.createCaller(adminCtx);
      mockAdminDashboardQueries({
        enrollmentStats: [
          { trackId: "4-week", totalEnrollments: "10", activeEnrollments: "4", completedEnrollments: "6" },
        ],
      });

      const result = await caller.lms.getAdminDashboard();
      expect(result.enrollmentStats[0].completionRate).toBe(60);
    });

    it("should handle zero enrollments without division by zero", async () => {
      const caller = appRouter.createCaller(adminCtx);
      mockAdminDashboardQueries({
        enrollmentStats: [
          { trackId: "8-week", totalEnrollments: "0", activeEnrollments: "0", completedEnrollments: "0" },
        ],
      });

      const result = await caller.lms.getAdminDashboard();
      expect(result.enrollmentStats[0].completionRate).toBe(0);
    });

    it("should calculate pass rate correctly", async () => {
      const caller = appRouter.createCaller(adminCtx);
      mockAdminDashboardQueries({
        quizStats: [
          { trackId: "gdpr", avgScore: "72.0", minScore: "40", maxScore: "100", totalAttempts: "20", passedAttempts: "15", perfectScores: "5" },
        ],
      });

      const result = await caller.lms.getAdminDashboard();
      expect(result.quizStats[0].passRate).toBe(75);
      expect(result.quizStats[0].perfectScores).toBe(5);
    });
  });

  describe("getPrerequisiteStatus", () => {
    it("should show tracks as locked when 4-week not completed", async () => {
      const caller = appRouter.createCaller(userCtx);

      // 1. completedRows query
      mockRawQuery.mockResolvedValueOnce([{ completedCount: "0" }]);
      // 2. enrollmentRows query
      mockRawQuery.mockResolvedValueOnce([]);

      const result = await caller.lms.getPrerequisiteStatus();

      expect(result.fourWeekCompleted).toBe(false);
      expect(result.tracks["4-week"].locked).toBe(false);
      expect(result.tracks["8-week"].locked).toBe(true);
      expect(result.tracks["8-week"].reason).toContain("Complete the 4-Week");
      expect(result.tracks["12-week"].locked).toBe(true);
      expect(result.tracks["gdpr"].locked).toBe(false);
    });

    it("should unlock 8-week and 12-week when 4-week is completed", async () => {
      const caller = appRouter.createCaller(userCtx);
      const fourWeekTrack = curriculum["4-week"];
      const totalModules = fourWeekTrack.weeks.reduce((sum, w) => sum + w.modules.length, 0);

      // 1. completedRows - all modules done
      mockRawQuery.mockResolvedValueOnce([{ completedCount: String(totalModules) }]);
      // 2. enrollmentRows
      mockRawQuery.mockResolvedValueOnce([
        { trackId: "4-week", status: "completed" },
        { trackId: "8-week", status: "active" },
      ]);

      const result = await caller.lms.getPrerequisiteStatus();

      expect(result.fourWeekCompleted).toBe(true);
      expect(result.tracks["8-week"].locked).toBe(false);
      expect(result.tracks["8-week"].reason).toBeNull();
      expect(result.tracks["8-week"].enrolled).toBe(true);
      expect(result.tracks["12-week"].locked).toBe(false);
      expect(result.tracks["12-week"].enrolled).toBe(false);
    });

    it("should include progress counts", async () => {
      const caller = appRouter.createCaller(userCtx);
      const fourWeekTrack = curriculum["4-week"];
      const totalModules = fourWeekTrack.weeks.reduce((sum, w) => sum + w.modules.length, 0);

      mockRawQuery.mockResolvedValueOnce([{ completedCount: "5" }]);
      mockRawQuery.mockResolvedValueOnce([{ trackId: "4-week", status: "active" }]);

      const result = await caller.lms.getPrerequisiteStatus();

      expect(result.fourWeekProgress.completed).toBe(5);
      expect(result.fourWeekProgress.total).toBe(totalModules);
    });

    it("should show GDPR track as always unlocked", async () => {
      const caller = appRouter.createCaller(userCtx);

      mockRawQuery.mockResolvedValueOnce([{ completedCount: "0" }]);
      mockRawQuery.mockResolvedValueOnce([]);

      const result = await caller.lms.getPrerequisiteStatus();

      expect(result.tracks["gdpr"].locked).toBe(false);
      expect(result.tracks["gdpr"].reason).toBeNull();
    });
  });

  describe("Prerequisite enforcement in enroll", () => {
    it("should block enrollment in 8-week without 4-week completion", async () => {
      const caller = appRouter.createCaller(userCtx);

      // rawExecute for prerequisite check returns [[{cnt: 0}]]
      mockRawExecute.mockResolvedValueOnce([[{ cnt: 0 }]]);

      await expect(
        caller.lms.enroll({ trackId: "8-week" })
      ).rejects.toThrow(/must complete the 4-Week Accelerated track/i);
    });

    it("should block enrollment in 12-week with partial 4-week completion", async () => {
      const caller = appRouter.createCaller(userCtx);

      // rawExecute for prerequisite check - only 3 of 14 done
      mockRawExecute.mockResolvedValueOnce([[{ cnt: 3 }]]);

      await expect(
        caller.lms.enroll({ trackId: "12-week" })
      ).rejects.toThrow(/must complete the 4-Week Accelerated track/i);
    });

    it("should include progress info in error message", async () => {
      const caller = appRouter.createCaller(userCtx);
      const fourWeekTrack = curriculum["4-week"];
      const totalModules = fourWeekTrack.weeks.reduce((sum, w) => sum + w.modules.length, 0);

      mockRawExecute.mockResolvedValueOnce([[{ cnt: 7 }]]);

      await expect(
        caller.lms.enroll({ trackId: "8-week" })
      ).rejects.toThrow(`7/${totalModules} modules completed`);
    });

    it("should allow enrollment in 4-week without prerequisites", async () => {
      const caller = appRouter.createCaller(userCtx);

      // No prerequisite check for 4-week — goes straight to INSERT via rawExecute
      mockRawExecute.mockResolvedValueOnce([]);

      const result = await caller.lms.enroll({ trackId: "4-week" });
      expect(result.success).toBe(true);
    });

    it("should allow enrollment in GDPR without prerequisites", async () => {
      const caller = appRouter.createCaller(userCtx);

      // No prerequisite check for GDPR — goes straight to INSERT via rawExecute
      mockRawExecute.mockResolvedValueOnce([]);

      const result = await caller.lms.enroll({ trackId: "gdpr" });
      expect(result.success).toBe(true);
    });

    it("should allow enrollment in 8-week when 4-week is fully completed", async () => {
      const caller = appRouter.createCaller(userCtx);
      const fourWeekTrack = curriculum["4-week"];
      const totalModules = fourWeekTrack.weeks.reduce((sum, w) => sum + w.modules.length, 0);

      // Prerequisite check passes (rawExecute)
      mockRawExecute.mockResolvedValueOnce([[{ cnt: totalModules }]]);
      // INSERT enrollment (rawExecute)
      mockRawExecute.mockResolvedValueOnce([]);

      const result = await caller.lms.enroll({ trackId: "8-week" });
      expect(result.success).toBe(true);
    });

    it("should handle re-enrollment gracefully via ON DUPLICATE KEY UPDATE", async () => {
      const caller = appRouter.createCaller(userCtx);

      // No prerequisite for 4-week, INSERT with ON DUPLICATE KEY UPDATE
      mockRawExecute.mockResolvedValueOnce([]);

      const result = await caller.lms.enroll({ trackId: "4-week" });
      expect(result.success).toBe(true);
    });
  });
});
