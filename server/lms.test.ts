import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing the router
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

// Mock LLM (used by AI feedback in submitAssignment)
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockResolvedValue({
    choices: [{ message: { content: JSON.stringify({ score: 75, grade: "Merit", criteriaFeedback: {}, strengths: ["a"], improvements: ["b"], summary: "Good" }) } }],
  }),
}));

// Mock email notifications
vi.mock("./emailNotifications", () => ({
  sendEmailNotification: vi.fn().mockResolvedValue(true),
}));

// Mock nanoid
vi.mock("nanoid", () => ({
  nanoid: vi.fn(() => "ABCDE12345"),
}));

// Mock logger
vi.mock("./logger", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

// Mock the certificate PDF generator
vi.mock("./trainingCertificatePdf", () => ({
  generateCertificatePdf: vi.fn().mockResolvedValue(Buffer.from("fake-pdf")),
}));

import { rawQuery, rawExecute } from "./rawDb";

const mockRawQuery = rawQuery as ReturnType<typeof vi.fn>;
const mockRawExecute = rawExecute as ReturnType<typeof vi.fn>;

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function makeCaller(user?: Partial<NonNullable<TrpcContext["user"]>>) {
  const defaultUser = {
    id: 1,
    openId: "test-user",
    name: "Test User",
    email: "test@example.com",
    loginMethod: "manus" as const,
    role: "admin" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...user,
  };
  const ctx: TrpcContext = {
    user: defaultUser as any,
    req: {} as any,
    res: { clearCookie: () => {} } as any,
  };
  return appRouter.createCaller(ctx);
}

describe("LMS Router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ─────────────────────────────────────────────────────────────────
  // enroll
  // ─────────────────────────────────────────────────────────────────
  describe("enroll", () => {
    it("enrolls user in 4-week track", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.enroll({ trackId: "4-week" });

      expect(result.success).toBe(true);
      expect(mockRawExecute).toHaveBeenCalledTimes(1);
      const sql = mockRawExecute.mock.calls[0][0] as string;
      expect(sql).toContain("INSERT INTO lms_enrollments");
      expect(sql).toContain("ON DUPLICATE KEY UPDATE");
      // Verify params include userId and trackId
      const params = mockRawExecute.mock.calls[0][1] as any[];
      expect(params[0]).toBe(1); // userId
      expect(params[1]).toBe("4-week"); // trackId
    });

    it("enrolls user in 8-week track", async () => {
      // First rawExecute call: prerequisite check (4-week completed with 14 modules)
      mockRawExecute.mockResolvedValueOnce([[{ cnt: 14 }]]);
      // Second rawExecute call: INSERT enrollment
      mockRawExecute.mockResolvedValueOnce({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.enroll({ trackId: "8-week" });

      expect(result.success).toBe(true);
      const params = mockRawExecute.mock.calls[1][1] as any[];
      expect(params[1]).toBe("8-week");
    });

    it("enrolls user in 12-week track", async () => {
      // First rawExecute call: prerequisite check (4-week completed with 14 modules)
      mockRawExecute.mockResolvedValueOnce([[{ cnt: 14 }]]);
      // Second rawExecute call: INSERT enrollment
      mockRawExecute.mockResolvedValueOnce({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.enroll({ trackId: "12-week" });

      expect(result.success).toBe(true);
      const params = mockRawExecute.mock.calls[1][1] as any[];
      expect(params[1]).toBe("12-week");
    });

    it("calculates correct target completion date for 4-week track", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      await caller.lms.enroll({ trackId: "4-week" });

      const params = mockRawExecute.mock.calls[0][1] as any[];
      const enrolledAt = params[2] as number;
      const targetCompletion = params[3] as number;
      // 4 weeks = 28 days in ms
      const fourWeeksMs = 4 * 7 * 24 * 60 * 60 * 1000;
      expect(targetCompletion - enrolledAt).toBe(fourWeeksMs);
    });

    it("handles duplicate enrollment gracefully (ON DUPLICATE KEY UPDATE)", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 2 }); // 2 = updated existing row

      const caller = makeCaller();
      const result = await caller.lms.enroll({ trackId: "4-week" });

      expect(result.success).toBe(true);
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // getCurriculum
  // ─────────────────────────────────────────────────────────────────
  describe("getCurriculum", () => {
    it("returns curriculum with enrollment and progress data for 4-week track", async () => {
      // 1st call: enrollment
      mockRawQuery.mockResolvedValueOnce([{ userId: 1, trackId: "4-week", status: "active", enrolledAt: Date.now() }]);
      // 2nd call: progress
      mockRawQuery.mockResolvedValueOnce([{ moduleId: "w1m1", completed: 1, timeSpentSeconds: 300 }]);
      // 3rd call: quiz attempts
      mockRawQuery.mockResolvedValueOnce([{ moduleId: "w1m1", bestScore: 90, passed: 1, attempts: 1 }]);

      const caller = makeCaller();
      const result = await caller.lms.getCurriculum({ trackId: "4-week" });

      expect(result.trackId).toBe("4-week");
      expect(result.totalWeeks).toBe(4);
      expect(result.weeks).toHaveLength(4);
      expect(result.enrollment).not.toBeNull();
      expect(result.enrollment!.status).toBe("active");
      // First week should have modules
      expect(result.weeks[0].modules.length).toBeGreaterThan(0);
    });

    it("returns null enrollment when user is not enrolled", async () => {
      mockRawQuery.mockResolvedValueOnce([]); // no enrollment
      mockRawQuery.mockResolvedValueOnce([]); // no progress
      mockRawQuery.mockResolvedValueOnce([]); // no quizzes

      const caller = makeCaller();
      const result = await caller.lms.getCurriculum({ trackId: "8-week" });

      expect(result.enrollment).toBeNull();
      expect(result.totalWeeks).toBe(8);
      expect(result.weeks).toHaveLength(8);
    });

    it("maps progress and quiz data to modules correctly", async () => {
      mockRawQuery.mockResolvedValueOnce([{ userId: 1, trackId: "4-week", status: "active" }]);
      mockRawQuery.mockResolvedValueOnce([
        { moduleId: "w1m1", completed: 1, timeSpentSeconds: 600 },
        { moduleId: "w1m2", completed: 0, timeSpentSeconds: 120 },
      ]);
      mockRawQuery.mockResolvedValueOnce([
        { moduleId: "w1m1", bestScore: 85, passed: 1, attempts: 2 },
      ]);

      const caller = makeCaller();
      const result = await caller.lms.getCurriculum({ trackId: "4-week" });

      const w1m1 = result.weeks[0].modules.find((m: any) => m.id === "w1m1");
      expect(w1m1).toBeDefined();
      expect(w1m1!.progress).not.toBeNull();
      expect(w1m1!.progress.completed).toBe(1);
      expect(w1m1!.quizBest).not.toBeNull();
      expect(w1m1!.quizBest.bestScore).toBe(85);

      const w1m2 = result.weeks[0].modules.find((m: any) => m.id === "w1m2");
      expect(w1m2!.progress).not.toBeNull();
      expect(w1m2!.quizBest).toBeNull(); // no quiz attempt for w1m2
    });

    it("includes hasQuiz and quizQuestionCount for modules", async () => {
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller();
      const result = await caller.lms.getCurriculum({ trackId: "4-week" });

      // w1m1 has quiz questions (we know from curriculum data)
      const w1m1 = result.weeks[0].modules.find((m: any) => m.id === "w1m1");
      expect(w1m1!.hasQuiz).toBe(true);
      expect(w1m1!.quizQuestionCount).toBeGreaterThan(0);
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // updateProgress
  // ─────────────────────────────────────────────────────────────────
  describe("updateProgress", () => {
    it("marks a module as started (not completed)", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.updateProgress({
        trackId: "4-week",
        moduleId: "w1m1",
        weekNumber: 1,
        completed: false,
        timeSpentSeconds: 120,
      });

      expect(result.success).toBe(true);
      const sql = mockRawExecute.mock.calls[0][0] as string;
      expect(sql).toContain("INSERT INTO lms_progress");
      expect(sql).toContain("ON DUPLICATE KEY UPDATE");
      const params = mockRawExecute.mock.calls[0][1] as any[];
      expect(params[4]).toBe(0); // completed = 0
      expect(params[5]).toBeNull(); // completedAt = null
    });

    it("marks a module as completed", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.updateProgress({
        trackId: "4-week",
        moduleId: "w1m1",
        weekNumber: 1,
        completed: true,
        timeSpentSeconds: 600,
      });

      expect(result.success).toBe(true);
      const params = mockRawExecute.mock.calls[0][1] as any[];
      expect(params[4]).toBe(1); // completed = 1
      expect(params[5]).toBeGreaterThan(0); // completedAt is a timestamp
    });

    it("accumulates time spent on duplicate key update", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 2 });

      const caller = makeCaller();
      const result = await caller.lms.updateProgress({
        trackId: "8-week",
        moduleId: "w2m1",
        weekNumber: 2,
        timeSpentSeconds: 300,
      });

      expect(result.success).toBe(true);
      const sql = mockRawExecute.mock.calls[0][0] as string;
      expect(sql).toContain("timeSpentSeconds = timeSpentSeconds + VALUES(timeSpentSeconds)");
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // getQuiz
  // ─────────────────────────────────────────────────────────────────
  describe("getQuiz", () => {
    it("returns quiz questions without correct answers for w1m1", async () => {
      const caller = makeCaller();
      const result = await caller.lms.getQuiz({ trackId: "4-week", moduleId: "w1m1" });

      expect(result).not.toBeNull();
      expect(result!.moduleId).toBe("w1m1");
      expect(result!.questions.length).toBeGreaterThan(0);
      // Verify correctIndex is NOT included
      for (const q of result!.questions) {
        expect(q).not.toHaveProperty("correctIndex");
        expect(q).toHaveProperty("id");
        expect(q).toHaveProperty("question");
        expect(q).toHaveProperty("options");
      }
    });

    it("returns null for module without quiz", async () => {
      // Use a module that doesn't exist
      const caller = makeCaller();
      const result = await caller.lms.getQuiz({ trackId: "4-week", moduleId: "nonexistent" });

      expect(result).toBeNull();
    });

    it("returns 70% passing score", async () => {
      const caller = makeCaller();
      const result = await caller.lms.getQuiz({ trackId: "4-week", moduleId: "w1m1" });

      expect(result!.passingScore).toBe(70);
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // submitQuiz
  // ─────────────────────────────────────────────────────────────────
  describe("submitQuiz", () => {
    it("scores a perfect quiz submission correctly", async () => {
      // Mock attempt count
      mockRawQuery.mockResolvedValueOnce([{ count: 0 }]);
      // Mock insert
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      // Get the quiz first to know the correct answers
      const quiz = await caller.lms.getQuiz({ trackId: "4-week", moduleId: "w1m1" });
      expect(quiz).not.toBeNull();

      // Build perfect answers using curriculum data (we know correctIndex from curriculum)
      // w1m1 has 5 questions: q1=2, q2=2, q3=1, q4=1, q5=1
      const answers: Record<string, string> = {
        "w1m1q1": "Analysed, assessed information that is actionable and answers 'so what?'",
        "w1m1q2": "Direction (Planning & Requirements)",
        "w1m1q3": "A finding should be corroborated by at least three independent sources before being presented as established fact",
        "w1m1q4": "Confirmation bias",
        "w1m1q5": "Open Source Intelligence",
      };

      const result = await caller.lms.submitQuiz({
        trackId: "4-week",
        moduleId: "w1m1",
        answers,
      });

      expect(result.score).toBe(100);
      expect(result.passed).toBe(true);
      expect(result.correct).toBe(result.total);
      expect(result.attemptNumber).toBe(1);
    });

    it("scores an incorrect quiz submission correctly", async () => {
      mockRawQuery.mockResolvedValueOnce([{ count: 0 }]);
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      // Submit all wrong answers (5 questions)
      const answers: Record<string, string> = {
        "w1m1q1": "Any information collected about a subject",
        "w1m1q2": "Collection",
        "w1m1q3": "You must use exactly three databases for every search",
        "w1m1q4": "Source scepticism",
        "w1m1q5": "Operational Security Intelligence Network Technology",
      };

      const result = await caller.lms.submitQuiz({
        trackId: "4-week",
        moduleId: "w1m1",
        answers,
      });

      expect(result.score).toBe(0);
      expect(result.passed).toBe(false);
      expect(result.correct).toBe(0);
    });

    it("throws NOT_FOUND for non-existent module quiz", async () => {
      const caller = makeCaller();
      await expect(
        caller.lms.submitQuiz({
          trackId: "4-week",
          moduleId: "nonexistent",
          answers: {},
        })
      ).rejects.toThrow("Quiz not found");
    });

    it("records attempt in database", async () => {
      mockRawQuery.mockResolvedValueOnce([{ count: 2 }]);
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.submitQuiz({
        trackId: "4-week",
        moduleId: "w1m1",
        answers: { "w1m1q1": "wrong" },
      });

      expect(result.attemptNumber).toBe(3);
      // Verify INSERT was called for quiz attempt
      const insertSql = mockRawExecute.mock.calls[0][0] as string;
      expect(insertSql).toContain("INSERT INTO lms_quiz_attempts");
    });

    it("marks module complete when quiz is passed", async () => {
      mockRawQuery.mockResolvedValueOnce([{ count: 0 }]);
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.submitQuiz({
        trackId: "4-week",
        moduleId: "w1m1",
        answers: {
          "w1m1q1": "Analysed, assessed information that is actionable and answers 'so what?'",
          "w1m1q2": "Direction (Planning & Requirements)",
          "w1m1q3": "A finding should be corroborated by at least three independent sources before being presented as established fact",
          "w1m1q4": "Confirmation bias",
          "w1m1q5": "Open Source Intelligence",
        },
      });

      expect(result.passed).toBe(true);
      // Should have 2 rawExecute calls: 1 for quiz attempt, 1 for progress update
      expect(mockRawExecute).toHaveBeenCalledTimes(2);
      const progressSql = mockRawExecute.mock.calls[1][0] as string;
      expect(progressSql).toContain("INSERT INTO lms_progress");
      expect(progressSql).toContain("completed = 1");
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // getAssignments
  // ─────────────────────────────────────────────────────────────────
  describe("getAssignments", () => {
    it("returns assignments for 4-week track with no submissions", async () => {
      mockRawQuery.mockResolvedValueOnce([]); // no submissions

      const caller = makeCaller();
      const result = await caller.lms.getAssignments({ trackId: "4-week" });

      expect(result.length).toBeGreaterThan(0);
      for (const a of result) {
        expect(a.submission).toBeNull();
        expect(a).toHaveProperty("id");
        expect(a).toHaveProperty("title");
        expect(a).toHaveProperty("brief");
        expect(a).toHaveProperty("gradingRubric");
        expect(a.weekNumber).toBeLessThanOrEqual(4);
      }
    });

    it("maps existing submissions to assignments", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { assignmentId: "pa-w1", status: "submitted", submissionText: "My report..." },
      ]);

      const caller = makeCaller();
      const result = await caller.lms.getAssignments({ trackId: "4-week" });

      const w1Assignment = result.find((a: any) => a.id === "pa-w1");
      expect(w1Assignment).toBeDefined();
      expect(w1Assignment!.submission).not.toBeNull();
      expect(w1Assignment!.submission.status).toBe("submitted");
    });

    it("filters assignments by track week count", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller();
      const result4 = await caller.lms.getAssignments({ trackId: "4-week" });

      mockRawQuery.mockResolvedValueOnce([]);
      const result12 = await caller.lms.getAssignments({ trackId: "12-week" });

      // 12-week track should have >= as many assignments as 4-week
      expect(result12.length).toBeGreaterThanOrEqual(result4.length);
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // submitAssignment
  // ─────────────────────────────────────────────────────────────────
  describe("submitAssignment", () => {
    it("saves a draft assignment", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.submitAssignment({
        trackId: "4-week",
        assignmentId: "pa-w1",
        weekNumber: 1,
        title: "Week 1 Assignment",
        submissionText: "Draft content...",
        isDraft: true,
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe("in_progress");
      const sql = mockRawExecute.mock.calls[0][0] as string;
      expect(sql).toContain("INSERT INTO lms_assignments");
      const params = mockRawExecute.mock.calls[0][1] as any[];
      // status should be "in_progress"
      expect(params).toContain("in_progress");
    });

    it("submits a final assignment", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.lms.submitAssignment({
        trackId: "4-week",
        assignmentId: "pa-w1",
        weekNumber: 1,
        title: "Week 1 Assignment",
        submissionText: "Final submission content...",
        isDraft: false,
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe("submitted");
      const params = mockRawExecute.mock.calls[0][1] as any[];
      expect(params).toContain("submitted");
    });

    it("uses ON DUPLICATE KEY UPDATE for resubmission", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 2 });

      const caller = makeCaller();
      await caller.lms.submitAssignment({
        trackId: "4-week",
        assignmentId: "pa-w1",
        weekNumber: 1,
        title: "Week 1 Assignment",
        submissionText: "Updated content...",
        isDraft: false,
      });

      const sql = mockRawExecute.mock.calls[0][0] as string;
      expect(sql).toContain("ON DUPLICATE KEY UPDATE");
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // getAssignmentFeedback
  // ─────────────────────────────────────────────────────────────────
  describe("getAssignmentFeedback", () => {
    it("returns feedback for a graded assignment", async () => {
      mockRawQuery.mockResolvedValueOnce([{
        aiFeedback: "## AI Assessment\n\nGood work",
        aiScore: 78,
        aiGrade: "Merit",
        managerFeedback: null,
        managerScore: null,
        managerGrade: null,
        status: "graded",
      }]);

      const caller = makeCaller();
      const result = await caller.lms.getAssignmentFeedback({ assignmentId: "pa-w1" });

      expect(result).not.toBeNull();
      expect(result!.aiScore).toBe(78);
      expect(result!.aiGrade).toBe("Merit");
      expect(result!.status).toBe("graded");
    });

    it("returns null when no submission exists", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller();
      const result = await caller.lms.getAssignmentFeedback({ assignmentId: "nonexistent" });

      expect(result).toBeNull();
    });

    it("queries with correct userId from context", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller({ id: 42 });
      await caller.lms.getAssignmentFeedback({ assignmentId: "pa-w1" });

      const params = mockRawQuery.mock.calls[0][1] as any[];
      expect(params[0]).toBe(42);
      expect(params[1]).toBe("pa-w1");
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // gradeAssignment
  // ─────────────────────────────────────────────────────────────────
  describe("gradeAssignment", () => {
    it("allows admin to grade an assignment with Distinction", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller({ role: "admin" });
      const result = await caller.lms.gradeAssignment({
        userId: "user-123",
        assignmentId: "pa-w1",
        feedback: "Excellent work, well structured.",
        score: 85,
      });

      expect(result.success).toBe(true);
      expect(result.grade).toBe("Distinction");
      const sql = mockRawExecute.mock.calls[0][0] as string;
      expect(sql).toContain("UPDATE lms_assignments");
      expect(sql).toContain("managerFeedback");
    });

    it("calculates grade correctly — Merit (65-79)", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller({ role: "admin" });
      const result = await caller.lms.gradeAssignment({
        userId: "user-123",
        assignmentId: "pa-w1",
        feedback: "Good work.",
        score: 72,
      });

      expect(result.grade).toBe("Merit");
    });

    it("calculates grade correctly — Pass (50-64)", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller({ role: "admin" });
      const result = await caller.lms.gradeAssignment({
        userId: "user-123",
        assignmentId: "pa-w1",
        feedback: "Adequate.",
        score: 55,
      });

      expect(result.grade).toBe("Pass");
    });

    it("calculates grade correctly — Needs Improvement (<50)", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller({ role: "admin" });
      const result = await caller.lms.gradeAssignment({
        userId: "user-123",
        assignmentId: "pa-w1",
        feedback: "Needs more work.",
        score: 35,
      });

      expect(result.grade).toBe("Needs Improvement");
    });

    it("rejects grading by non-admin/non-manager user", async () => {
      const caller = makeCaller({ role: "user" });
      await expect(
        caller.lms.gradeAssignment({
          userId: "user-123",
          assignmentId: "pa-w1",
          feedback: "Trying to grade...",
          score: 90,
        })
      ).rejects.toThrow("Only managers can grade assignments");
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // getPendingGrading
  // ─────────────────────────────────────────────────────────────────
  describe("getPendingGrading", () => {
    it("returns pending submissions for admin", async () => {
      mockRawQuery.mockResolvedValueOnce([
        { assignmentId: "pa-w1", userId: "user-1", status: "submitted", learnerName: "Alice" },
        { assignmentId: "pa-w2", userId: "user-2", status: "graded", learnerName: "Bob" },
      ]);

      const caller = makeCaller({ role: "admin" });
      const result = await caller.lms.getPendingGrading();

      expect(result).toHaveLength(2);
      expect(result[0].learnerName).toBe("Alice");
    });

    it("returns empty array for non-admin user", async () => {
      const caller = makeCaller({ role: "user" });
      const result = await caller.lms.getPendingGrading();

      expect(result).toEqual([]);
      expect(mockRawQuery).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // checkTrackCompletion
  // ─────────────────────────────────────────────────────────────────
  describe("checkTrackCompletion", () => {
    it("returns not completed when modules are incomplete", async () => {
      // completed count
      mockRawQuery.mockResolvedValueOnce([{ completedCount: 2 }]);

      const caller = makeCaller();
      const result = await caller.lms.checkTrackCompletion({ trackId: "4-week" });

      expect(result.completed).toBe(false);
      expect(result.certId).toBeNull();
    });

    it("returns already-issued certificate if one exists", async () => {
      // 4-week track has 14 modules (w1:7, w2:2, w3:3, w4:2)
      const totalModules = 14;

      // completed count = totalModules
      mockRawQuery.mockResolvedValueOnce([{ completedCount: totalModules }]);
      // existing cert
      mockRawQuery.mockResolvedValueOnce([{ cert_id: "TC-4-WEEK-EXISTING" }]);

      const caller = makeCaller();
      const result = await caller.lms.checkTrackCompletion({ trackId: "4-week" });

      expect(result.completed).toBe(true);
      expect(result.certId).toBe("TC-4-WEEK-EXISTING");
      expect(result.alreadyIssued).toBe(true);
    });

    it("issues new certificate when all modules complete and no existing cert", async () => {
      const totalModules = 14;

      // completed count
      mockRawQuery.mockResolvedValueOnce([{ completedCount: totalModules }]);
      // no existing cert
      mockRawQuery.mockResolvedValueOnce([]);
      // insert cert + update enrollment
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller({ name: "Test User", email: "test@example.com" });
      const result = await caller.lms.checkTrackCompletion({ trackId: "4-week" });

      expect(result.completed).toBe(true);
      expect(result.certId).toContain("TC-4-WEEK-");
      expect(result.alreadyIssued).toBe(false);

      // Verify cert was inserted
      const insertSql = mockRawExecute.mock.calls[0][0] as string;
      expect(insertSql).toContain("INSERT INTO training_certificates");

      // Verify enrollment was updated to completed
      const updateSql = mockRawExecute.mock.calls[1][0] as string;
      expect(updateSql).toContain("UPDATE lms_enrollments");
      expect(updateSql).toContain("completed");
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // downloadCertificate
  // ─────────────────────────────────────────────────────────────────
  describe("downloadCertificate", () => {
    it("returns PDF base64 for valid certificate", async () => {
      mockRawQuery.mockResolvedValueOnce([{
        cert_id: "TC-4-WEEK-ABC123",
        user_id: 1,
        user_name: "Test User",
        track_id: "4-week",
        module_title: "4-Week Intelligence Analyst Foundation",
        completed_at: Date.now(),
        issued_at: Date.now(),
      }]);

      const caller = makeCaller();
      const result = await caller.lms.downloadCertificate({ certId: "TC-4-WEEK-ABC123" });

      expect(result.pdfBase64).toBeDefined();
      expect(typeof result.pdfBase64).toBe("string");
      expect(result.certId).toBe("TC-4-WEEK-ABC123");
    });

    it("throws NOT_FOUND for non-existent certificate", async () => {
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller();
      await expect(
        caller.lms.downloadCertificate({ certId: "NONEXISTENT" })
      ).rejects.toThrow();
    });

    it("queries with correct user_id and certId parameters", async () => {
      mockRawQuery.mockResolvedValueOnce([]); // no cert found

      const caller = makeCaller({ id: 999 });
      await expect(
        caller.lms.downloadCertificate({ certId: "TC-4-WEEK-ABC123" })
      ).rejects.toThrow();

      // Verify query includes user_id check
      const params = mockRawQuery.mock.calls[0][1] as any[];
      expect(params[0]).toBe("TC-4-WEEK-ABC123"); // certId
      expect(params[1]).toBe(999); // userId
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // getMyProgress
  // ─────────────────────────────────────────────────────────────────
  describe("getMyProgress", () => {
    it("returns aggregated progress for the current user", async () => {
      // The getMyProgress procedure makes 4 sequential rawQuery calls
      // enrollments
      mockRawQuery.mockResolvedValueOnce([
        { userId: 1, trackId: "4-week", status: "active" },
        { userId: 1, trackId: "8-week", status: "active" },
      ]);
      // progress
      mockRawQuery.mockResolvedValueOnce([
        { trackId: "4-week", totalModules: 5, completedModules: 3 },
        { trackId: "8-week", totalModules: 8, completedModules: 1 },
      ]);
      // quizzes
      mockRawQuery.mockResolvedValueOnce([
        { trackId: "4-week", quizzesPassed: 2 },
      ]);
      // assignments
      mockRawQuery.mockResolvedValueOnce([
        { trackId: "4-week", status: "submitted", count: 1 },
        { trackId: "4-week", status: "graded", count: 1 },
      ]);

      const caller = makeCaller();
      const result = await caller.lms.getMyProgress();

      expect(result.enrollments).toHaveLength(2);
      expect(result.progress).toHaveLength(2);
      expect(result.quizzes).toHaveLength(1);
      expect(result.assignments).toHaveLength(2);
    });

    it("returns empty arrays when user has no activity", async () => {
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller();
      const result = await caller.lms.getMyProgress();

      expect(result.enrollments).toEqual([]);
      expect(result.progress).toEqual([]);
      expect(result.quizzes).toEqual([]);
      expect(result.assignments).toEqual([]);
    });

    it("queries with the correct userId from context", async () => {
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);
      mockRawQuery.mockResolvedValueOnce([]);

      const caller = makeCaller({ id: 77 });
      await caller.lms.getMyProgress();

      // All 4 queries should use userId = 77
      for (let i = 0; i < 4; i++) {
        const params = mockRawQuery.mock.calls[i][1] as any[];
        expect(params[0]).toBe(77);
      }
    });
  });

  // ─────────────────────────────────────────────────────────────────
  // Cross-track enrollment tests
  // ─────────────────────────────────────────────────────────────────
  describe("cross-track validation", () => {
    it("rejects invalid track ID", async () => {
      const caller = makeCaller();
      await expect(
        caller.lms.enroll({ trackId: "invalid" as any })
      ).rejects.toThrow();
    });

    it("all three tracks have valid curriculum data", async () => {
      for (const trackId of ["4-week", "8-week", "12-week"] as const) {
        mockRawQuery.mockResolvedValueOnce([]);
        mockRawQuery.mockResolvedValueOnce([]);
        mockRawQuery.mockResolvedValueOnce([]);

        const caller = makeCaller();
        const result = await caller.lms.getCurriculum({ trackId });

        expect(result.trackId).toBe(trackId);
        expect(result.weeks.length).toBeGreaterThan(0);
        expect(result.title).toBeDefined();
        expect(result.description).toBeDefined();
      }
    });
  });
});
