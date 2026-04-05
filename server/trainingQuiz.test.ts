import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock rawDb before importing the router
vi.mock("./rawDb", () => ({
  rawQuery: vi.fn(),
  rawExecute: vi.fn(),
}));

import { rawQuery, rawExecute } from "./rawDb";

const mockRawQuery = rawQuery as ReturnType<typeof vi.fn>;
const mockRawExecute = rawExecute as ReturnType<typeof vi.fn>;

// We test the router procedures by calling them directly via the caller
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

describe("trainingQuiz router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("list", () => {
    it("returns all quizzes when no filters", async () => {
      const mockQuizzes = [
        { id: 1, title: "SOP Quiz 1", category: "sop_knowledge", questions: '[{"id":1,"question":"Q1"}]', status: "active" },
        { id: 2, title: "Tool Quiz", category: "tool_proficiency", questions: '[]', status: "draft" },
      ];
      mockRawQuery.mockResolvedValue(mockQuizzes);

      const caller = makeCaller();
      const result = await caller.trainingQuiz.list();

      expect(result).toHaveLength(2);
      expect(result[0].title).toBe("SOP Quiz 1");
      expect(result[0].questions).toEqual([{ id: 1, question: "Q1" }]);
      expect(mockRawQuery).toHaveBeenCalledTimes(1);
    });

    it("filters by status", async () => {
      mockRawQuery.mockResolvedValue([]);

      const caller = makeCaller();
      await caller.trainingQuiz.list({ status: "active" });

      const sql = mockRawQuery.mock.calls[0][0] as string;
      expect(sql).toContain("AND status = ?");
      expect(mockRawQuery.mock.calls[0][1]).toContain("active");
    });

    it("filters by category", async () => {
      mockRawQuery.mockResolvedValue([]);

      const caller = makeCaller();
      await caller.trainingQuiz.list({ category: "sop_knowledge" });

      const sql = mockRawQuery.mock.calls[0][0] as string;
      expect(sql).toContain("AND category = ?");
      expect(mockRawQuery.mock.calls[0][1]).toContain("sop_knowledge");
    });
  });

  describe("get", () => {
    it("returns quiz by id", async () => {
      mockRawQuery.mockResolvedValue([{
        id: 1,
        title: "Test Quiz",
        questions: JSON.stringify([{ id: 1, question: "What is X?", type: "multiple_choice", correctAnswer: "A", points: 1 }]),
      }]);

      const caller = makeCaller();
      const result = await caller.trainingQuiz.get({ id: 1 });

      expect(result).not.toBeNull();
      expect(result!.title).toBe("Test Quiz");
      expect(result!.questions).toHaveLength(1);
    });

    it("returns null for non-existent quiz", async () => {
      mockRawQuery.mockResolvedValue([]);

      const caller = makeCaller();
      const result = await caller.trainingQuiz.get({ id: 999 });

      expect(result).toBeNull();
    });
  });

  describe("create", () => {
    it("creates a quiz and returns id", async () => {
      mockRawExecute.mockResolvedValue({ insertId: 42 });

      const caller = makeCaller();
      const result = await caller.trainingQuiz.create({
        title: "New Quiz",
        category: "sop_knowledge",
        questions: [{ id: 1, question: "Q1?", type: "multiple_choice", correctAnswer: "A", points: 1 }],
        passingScore: 80,
        timeLimitMinutes: 0,
        allowRetake: true,
        maxAttempts: 3,
        status: "draft",
      });

      expect(result.id).toBe(42);
      expect(mockRawExecute).toHaveBeenCalledTimes(1);
      const sql = mockRawExecute.mock.calls[0][0] as string;
      expect(sql).toContain("INSERT INTO training_quizzes");
    });
  });

  describe("submitAttempt", () => {
    it("scores answers correctly", async () => {
      // First call: get quiz
      mockRawQuery.mockResolvedValueOnce([{
        id: 1,
        passingScore: 50,
        allowRetake: 1,
        maxAttempts: 3,
        questions: JSON.stringify([
          { id: 1, question: "Q1?", type: "multiple_choice", correctAnswer: "A", points: 2 },
          { id: 2, question: "Q2?", type: "true_false", correctAnswer: "True", points: 1 },
        ]),
      }]);
      // Second call: attempt count
      mockRawQuery.mockResolvedValueOnce([{ cnt: 0 }]);
      // Insert attempt
      mockRawExecute.mockResolvedValue({ insertId: 10 });

      const caller = makeCaller();
      const result = await caller.trainingQuiz.submitAttempt({
        quizId: 1,
        answers: [
          { questionId: 1, answer: "A" },
          { questionId: 2, answer: "False" },
        ],
        timeTakenSeconds: 120,
      });

      expect(result.score).toBe(2); // Q1 correct (2pts), Q2 wrong (0pts)
      expect(result.maxScore).toBe(3);
      expect(result.percentage).toBe(67); // 2/3 = 67%
      expect(result.passed).toBe(true); // 67% >= 50%
      expect(result.attemptNumber).toBe(1);
    });

    it("rejects when max attempts reached", async () => {
      mockRawQuery.mockResolvedValueOnce([{
        id: 1,
        passingScore: 80,
        allowRetake: 1,
        maxAttempts: 2,
        questions: "[]",
      }]);
      mockRawQuery.mockResolvedValueOnce([{ cnt: 2 }]);

      const caller = makeCaller();
      await expect(caller.trainingQuiz.submitAttempt({
        quizId: 1,
        answers: [],
      })).rejects.toThrow("Maximum attempts reached");
    });

    it("rejects retake when not allowed", async () => {
      mockRawQuery.mockResolvedValueOnce([{
        id: 1,
        passingScore: 80,
        allowRetake: 0,
        maxAttempts: 1,
        questions: "[]",
      }]);
      mockRawQuery.mockResolvedValueOnce([{ cnt: 1 }]);

      const caller = makeCaller();
      await expect(caller.trainingQuiz.submitAttempt({
        quizId: 1,
        answers: [],
      })).rejects.toThrow("Retakes not allowed");
    });
  });

  describe("stats", () => {
    it("returns quiz statistics", async () => {
      mockRawQuery.mockResolvedValue([{
        totalAttempts: 10,
        uniqueUsers: 5,
        avgScore: 75.5,
        highScore: 100,
        lowScore: 40,
        passCount: 7,
        failCount: 3,
      }]);

      const caller = makeCaller();
      const result = await caller.trainingQuiz.stats({ quizId: 1 });

      expect(result.totalAttempts).toBe(10);
      expect(result.uniqueUsers).toBe(5);
      expect(result.avgScore).toBe(75.5);
      expect(result.passCount).toBe(7);
    });
  });

  describe("delete", () => {
    it("deletes quiz and its attempts", async () => {
      mockRawExecute.mockResolvedValue({ affectedRows: 1 });

      const caller = makeCaller();
      const result = await caller.trainingQuiz.delete({ id: 1 });

      expect(result.ok).toBe(true);
      expect(mockRawExecute).toHaveBeenCalledTimes(2);
      // First call deletes attempts, second deletes quiz
      expect(mockRawExecute.mock.calls[0][0]).toContain("training_quiz_attempts");
      expect(mockRawExecute.mock.calls[1][0]).toContain("training_quizzes");
    });
  });
});
