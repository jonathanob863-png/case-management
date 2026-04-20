/**
 * Training Quiz Router
 * CRUD for quizzes + attempt tracking + scoring
 */
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { TRPCError } from "@trpc/server";
import { logger } from "../logger";

/** Fisher-Yates shuffle — returns a new shuffled copy */
function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const questionSchema = z.object({
  id: z.number(),
  question: z.string(),
  type: z.enum(["multiple_choice", "true_false", "short_answer"]),
  options: z.array(z.string()).optional(),
  correctAnswer: z.string(),
  explanation: z.string().optional(),
  points: z.number().default(1),
  tags: z.array(z.string()).optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
});

export const trainingQuizRouter = router({
  // ─── List quizzes ──────────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["draft", "active", "archived"]).optional(),
      category: z.enum(["sop_knowledge", "tool_proficiency", "process_compliance", "scenario_based"]).optional(),
      sopId: z.number().optional(),
      planId: z.number().optional(),
    }).optional())
    .query(async ({ input }) => {
      let sql = "SELECT * FROM training_quizzes WHERE 1=1";
      const params: any[] = [];
      if (input?.status) { sql += " AND status = ?"; params.push(input.status); }
      if (input?.category) { sql += " AND category = ?"; params.push(input.category); }
      if (input?.sopId) { sql += " AND sopId = ?"; params.push(input.sopId); }
      if (input?.planId) { sql += " AND planId = ?"; params.push(input.planId); }
      sql += " ORDER BY createdAt DESC";
      const rows = await rawQuery<any>(sql, params);
      return rows.map((r: any) => ({
        ...r,
        questions: typeof r.questions === "string" ? JSON.parse(r.questions) : r.questions,
      }));
    }),

  // ─── Get single quiz ───────────────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number(), randomize: z.boolean().optional(), adaptive: z.boolean().optional() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery<any>("SELECT * FROM training_quizzes WHERE id = ?", [input.id]);
      if (!rows.length) return null;
      const r = rows[0];
      let questions: any[] = typeof r.questions === "string" ? JSON.parse(r.questions) : r.questions;

      // Adaptive difficulty: check user's last attempt score and bias question selection
      let adaptiveLevel: "standard" | "harder" | "hardest" = "standard";
      if (input.adaptive && Array.isArray(questions) && questions.some((q: any) => q.difficulty)) {
        try {
          const lastAttempt = await rawQuery<any>(
            "SELECT percentage FROM training_quiz_attempts WHERE quizId = ? AND userId = ? ORDER BY completedAt DESC LIMIT 1",
            [input.id, ctx.user.id]
          );
          if (lastAttempt.length > 0) {
            const lastScore = Number(lastAttempt[0].percentage);
            if (lastScore >= 95) {
              adaptiveLevel = "hardest";
            } else if (lastScore >= 90) {
              adaptiveLevel = "harder";
            }
          }
        } catch { /* no previous attempts — use standard */ }

        if (adaptiveLevel !== "standard") {
          // Separate questions by difficulty
          const easy = questions.filter((q: any) => q.difficulty === "easy");
          const medium = questions.filter((q: any) => q.difficulty === "medium");
          const hard = questions.filter((q: any) => q.difficulty === "hard");
          const untagged = questions.filter((q: any) => !q.difficulty);
          const totalQ = questions.length;

          if (adaptiveLevel === "hardest" && hard.length > 0) {
            // 60% hard, 30% medium, 10% easy
            const hardCount = Math.max(1, Math.ceil(totalQ * 0.6));
            const medCount = Math.max(0, Math.ceil(totalQ * 0.3));
            const easyCount = Math.max(0, totalQ - hardCount - medCount);
            questions = [
              ...shuffleArray(hard).slice(0, hardCount),
              ...shuffleArray(medium).slice(0, medCount),
              ...shuffleArray(easy).slice(0, easyCount),
              ...shuffleArray(untagged),
            ].slice(0, totalQ);
          } else if (adaptiveLevel === "harder" && (hard.length > 0 || medium.length > 0)) {
            // 40% hard, 40% medium, 20% easy
            const hardCount = Math.max(1, Math.ceil(totalQ * 0.4));
            const medCount = Math.max(0, Math.ceil(totalQ * 0.4));
            const easyCount = Math.max(0, totalQ - hardCount - medCount);
            questions = [
              ...shuffleArray(hard).slice(0, hardCount),
              ...shuffleArray(medium).slice(0, medCount),
              ...shuffleArray(easy).slice(0, easyCount),
              ...shuffleArray(untagged),
            ].slice(0, totalQ);
          }
        }
      }

      // Shuffle questions and options when randomize flag is set
      if (input.randomize && Array.isArray(questions)) {
        questions = shuffleArray([...questions]).map((q: any) => {
          if (q.options && Array.isArray(q.options) && q.type === "multiple_choice") {
            return { ...q, options: shuffleArray([...q.options]) };
          }
          return q;
        });
      }
      return { ...r, questions, adaptiveLevel };
    }),

  // ─── Get quiz by title (for onboarding integration) ─────────────────────────
  getByTitle: protectedProcedure
    .input(z.object({ title: z.string() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>("SELECT id, title FROM training_quizzes WHERE title = ? AND status = 'active' LIMIT 1", [input.title]);
      return rows[0] ?? null;
    }),

  // ─── Lookup multiple quizzes by titles (batch) ─────────────────────────────
  getIdsByTitles: protectedProcedure
    .input(z.object({ titles: z.array(z.string()) }))
    .query(async ({ input }) => {
      if (!input.titles.length) return {};
      const placeholders = input.titles.map(() => "?").join(",");
      const rows = await rawQuery<any>(
        `SELECT id, title FROM training_quizzes WHERE title IN (${placeholders}) AND status = 'active'`,
        input.titles
      );
      const map: Record<string, number> = {};
      rows.forEach((r: any) => { map[r.title] = r.id; });
      return map;
    }),

  // ─── Create quiz ──────────────────────────────────────────────────────────
  create: protectedProcedure
    .input(z.object({
      title: z.string().max(512),
      description: z.string().optional(),
      sopId: z.number().optional(),
      planId: z.number().optional(),
      category: z.enum(["sop_knowledge", "tool_proficiency", "process_compliance", "scenario_based"]).default("sop_knowledge"),
      questions: z.array(questionSchema),
      passingScore: z.number().min(0).max(100).default(80),
      timeLimitMinutes: z.number().default(0),
      allowRetake: z.boolean().default(true),
      maxAttempts: z.number().default(3),
      status: z.enum(["draft", "active", "archived"]).default("draft"),
    }))
    .mutation(async ({ input, ctx }) => {
      const result = await rawExecute(
        `INSERT INTO training_quizzes (title, description, sopId, planId, category, questions, passingScore, timeLimitMinutes, allowRetake, maxAttempts, status, createdBy)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          input.title,
          input.description || null,
          input.sopId || null,
          input.planId || null,
          input.category,
          JSON.stringify(input.questions),
          input.passingScore,
          input.timeLimitMinutes,
          input.allowRetake ? 1 : 0,
          input.maxAttempts,
          input.status,
          ctx.user.id,
        ]
      );
      return { id: result.insertId };
    }),

  // ─── Update quiz ──────────────────────────────────────────────────────────
  update: protectedProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().max(512).optional(),
      description: z.string().optional(),
      sopId: z.number().nullable().optional(),
      planId: z.number().nullable().optional(),
      category: z.enum(["sop_knowledge", "tool_proficiency", "process_compliance", "scenario_based"]).optional(),
      questions: z.array(questionSchema).optional(),
      passingScore: z.number().min(0).max(100).optional(),
      timeLimitMinutes: z.number().optional(),
      allowRetake: z.boolean().optional(),
      maxAttempts: z.number().optional(),
      status: z.enum(["draft", "active", "archived"]).optional(),
    }))
    .mutation(async ({ input }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.title !== undefined) { sets.push("title = ?"); params.push(input.title); }
      if (input.description !== undefined) { sets.push("description = ?"); params.push(input.description); }
      if (input.sopId !== undefined) { sets.push("sopId = ?"); params.push(input.sopId); }
      if (input.planId !== undefined) { sets.push("planId = ?"); params.push(input.planId); }
      if (input.category !== undefined) { sets.push("category = ?"); params.push(input.category); }
      if (input.questions !== undefined) { sets.push("questions = ?"); params.push(JSON.stringify(input.questions)); }
      if (input.passingScore !== undefined) { sets.push("passingScore = ?"); params.push(input.passingScore); }
      if (input.timeLimitMinutes !== undefined) { sets.push("timeLimitMinutes = ?"); params.push(input.timeLimitMinutes); }
      if (input.allowRetake !== undefined) { sets.push("allowRetake = ?"); params.push(input.allowRetake ? 1 : 0); }
      if (input.maxAttempts !== undefined) { sets.push("maxAttempts = ?"); params.push(input.maxAttempts); }
      if (input.status !== undefined) { sets.push("status = ?"); params.push(input.status); }
      if (!sets.length) return { ok: true };
      params.push(input.id);
      await rawExecute(`UPDATE training_quizzes SET ${sets.join(", ")} WHERE id = ?`, params);
      return { ok: true };
    }),

  // ─── Delete quiz ──────────────────────────────────────────────────────────
  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("DELETE FROM training_quiz_attempts WHERE quizId = ?", [input.id]);
      await rawExecute("DELETE FROM training_quizzes WHERE id = ?", [input.id]);
      return { ok: true };
    }),

  // ─── Submit attempt ────────────────────────────────────────────────────────
  submitAttempt: protectedProcedure
    .input(z.object({
      quizId: z.number(),
      answers: z.array(z.object({
        questionId: z.number(),
        answer: z.string(),
      })),
      timeTakenSeconds: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      // Get quiz
      const quizRows = await rawQuery<any>("SELECT * FROM training_quizzes WHERE id = ?", [input.quizId]);
      if (!quizRows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Quiz not found" });
      const quiz = quizRows[0];
      const questions = typeof quiz.questions === "string" ? JSON.parse(quiz.questions) : quiz.questions;

      // Check attempt count
      const attemptRows = await rawQuery<any>(
        "SELECT COUNT(*) as cnt FROM training_quiz_attempts WHERE quizId = ? AND userId = ?",
        [input.quizId, ctx.user.id]
      );
      const attemptCount = attemptRows[0]?.cnt || 0;
      if (!quiz.allowRetake && attemptCount > 0) throw new TRPCError({ code: "FORBIDDEN", message: "Retakes not allowed for this quiz" });
      if (quiz.maxAttempts > 0 && attemptCount >= quiz.maxAttempts) throw new TRPCError({ code: "FORBIDDEN", message: "Maximum attempts reached" });

      // Score answers
      let totalScore = 0;
      let maxScore = 0;
      const scoredAnswers = input.answers.map(a => {
        const q = questions.find((qq: any) => qq.id === a.questionId);
        if (!q) return { questionId: a.questionId, answer: a.answer, correct: false, pointsEarned: 0 };
        maxScore += q.points || 1;
        const isCorrect = a.answer.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
        const pointsEarned = isCorrect ? (q.points || 1) : 0;
        totalScore += pointsEarned;
        return { questionId: a.questionId, answer: a.answer, correct: isCorrect, pointsEarned };
      });

      // Add points for unanswered questions to maxScore
      for (const q of questions) {
        if (!input.answers.find(a => a.questionId === q.id)) {
          maxScore += q.points || 1;
        }
      }

      const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
      const passed = percentage >= quiz.passingScore;

      const result = await rawExecute(
        `INSERT INTO training_quiz_attempts (quizId, userId, userName, answers, score, maxScore, percentage, passed, timeTakenSeconds, attemptNumber, completedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,NOW())`,
        [
          input.quizId,
          ctx.user.id,
          ctx.user.name || ctx.user.email,
          JSON.stringify(scoredAnswers),
          totalScore,
          maxScore,
          percentage,
          passed ? 1 : 0,
          input.timeTakenSeconds || null,
          attemptCount + 1,
        ]
      );

      // Generate certificate if passed
      let certificateUrl: string | null = null;
      if (passed) {
        try {
          const { generateCertificate } = await import("../services/certificateGenerator");
          const certResult = await generateCertificate({
            userName: ctx.user.name || ctx.user.email || `User ${ctx.user.id}`,
            userId: ctx.user.id,
            quizTitle: quiz.title,
            score: percentage,
            passingScore: quiz.passingScore,
            completedAt: new Date(),
            certificateId: "",
          });
          certificateUrl = certResult.url;
          // Store in DB
          try {
            await rawExecute(
              `INSERT INTO quiz_certificates (userId, userName, certificateType, certificateId, quizId, score, url, createdAt)
               VALUES (?, ?, 'quiz', ?, ?, ?, ?, NOW())`,
              [ctx.user.id, ctx.user.name || ctx.user.email, certResult.certId, input.quizId, percentage, certResult.url]
            );
          } catch { /* table may not exist yet */ }
        } catch (e) {
          logger.error({ err: e }, "[Certificate] Generation failed:");
        }
      }

      // Send email notification to trainee
      try {
        const { buildQuizCompletionEmail, buildQuizManagerNotificationEmail, sendEmailNotification } = await import("../emailNotifications");
        const traineeEmail = ctx.user.email;
        if (traineeEmail) {
          const emailData = {
            traineeName: ctx.user.name || traineeEmail,
            quizTitle: quiz.title,
            score: percentage,
            passingScore: quiz.passingScore,
            passed,
            attemptNumber: attemptCount + 1,
            certificateUrl,
          };
          // Email to trainee
          const traineePayload = buildQuizCompletionEmail(emailData);
          traineePayload.to = traineeEmail;
          traineePayload.toName = ctx.user.name || undefined;
          traineePayload.referenceId = Number(result.insertId);
          sendEmailNotification(traineePayload).catch(() => {});

          // Email to manager/admin (owner)
          try {
            const { ENV } = await import("../_core/env");
            const ownerName = process.env.OWNER_NAME ?? "";
            if (ENV.notifyEmail || ownerName) {
              const managerPayload = buildQuizManagerNotificationEmail({ ...emailData, managerName: ownerName || undefined });
              managerPayload.to = ENV.notifyEmail || "";
              managerPayload.referenceId = Number(result.insertId);
              if (managerPayload.to) sendEmailNotification(managerPayload).catch(() => {});
            }
          } catch { /* no manager email configured */ }
        }
      } catch (e) {
        logger.error({ err: e }, "[QuizEmail] Notification failed:");
      }

      return {
        id: result.insertId,
        score: totalScore,
        maxScore,
        percentage,
        passed,
        attemptNumber: attemptCount + 1,
        answers: scoredAnswers,
        certificateUrl,
      };
    }),

  // ─── Get my attempts for a quiz ────────────────────────────────────────────
  myAttempts: protectedProcedure
    .input(z.object({ quizId: z.number() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery<any>(
        "SELECT * FROM training_quiz_attempts WHERE quizId = ? AND userId = ? ORDER BY attemptNumber DESC",
        [input.quizId, ctx.user.id]
      );
      return rows.map((r: any) => ({
        ...r,
        answers: typeof r.answers === "string" ? JSON.parse(r.answers) : r.answers,
      }));
    }),

  // ─── Get all attempts for a quiz (admin) ───────────────────────────────────
  allAttempts: protectedProcedure
    .input(z.object({ quizId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>(
        "SELECT * FROM training_quiz_attempts WHERE quizId = ? ORDER BY completedAt DESC",
        [input.quizId]
      );
      return rows.map((r: any) => ({
        ...r,
        answers: typeof r.answers === "string" ? JSON.parse(r.answers) : r.answers,
      }));
    }),

    // ─── Quiz stats ──────────────────────────────────────────────────────────
  stats: protectedProcedure
    .input(z.object({ quizId: z.number() }))
    .query(async ({ input }) => {
      const rows = await rawQuery<any>(
        `SELECT
           COUNT(*) as totalAttempts,
           COUNT(DISTINCT userId) as uniqueUsers,
           AVG(percentage) as avgScore,
           MAX(percentage) as highScore,
           MIN(percentage) as lowScore,
           SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) as passCount,
           SUM(CASE WHEN passed = 0 THEN 1 ELSE 0 END) as failCount
         FROM training_quiz_attempts WHERE quizId = ?`,
        [input.quizId]
      );
      return rows[0] || { totalAttempts: 0, uniqueUsers: 0, avgScore: 0, highScore: 0, lowScore: 0, passCount: 0, failCount: 0 };
    }),

  // ─── Global quiz program stats ───────────────────────────────────────────
  globalStats: protectedProcedure.query(async () => {
    const quizCount = await rawQuery<any>("SELECT COUNT(*) as c FROM training_quizzes WHERE status = 'active'", []);
    const attemptStats = await rawQuery<any>(
      `SELECT
         COUNT(*) as totalAttempts,
         COUNT(DISTINCT userId) as uniqueUsers,
         AVG(percentage) as avgScore,
         SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) as passCount
       FROM training_quiz_attempts`,
      []
    );
    const s = attemptStats[0] || {};
    return {
      activeQuizzes: Number(quizCount[0]?.c || 0),
      totalAttempts: Number(s.totalAttempts || 0),
      uniqueUsers: Number(s.uniqueUsers || 0),
      avgScore: Math.round(Number(s.avgScore || 0)),
      passRate: s.totalAttempts > 0 ? Math.round((Number(s.passCount || 0) / Number(s.totalAttempts)) * 100) : 0,
    };
  }),

  // ─── Per-trainee quiz progress ───────────────────────────────────────────
  traineeProgress: protectedProcedure.query(async () => {
    const rows = await rawQuery<any>(
      `SELECT
         a.userId,
         a.userName,
         COUNT(DISTINCT a.quizId) as quizzesTaken,
         COUNT(*) as totalAttempts,
         ROUND(AVG(a.percentage)) as avgScore,
         SUM(CASE WHEN a.passed = 1 THEN 1 ELSE 0 END) as passCount,
         MAX(a.completedAt) as lastAttemptAt
       FROM training_quiz_attempts a
       GROUP BY a.userId, a.userName
       ORDER BY avgScore DESC`,
      []
    );
    return rows.map((r: any) => ({
      userId: r.userId,
      userName: r.userName || `User ${r.userId}`,
      quizzesTaken: Number(r.quizzesTaken),
      totalAttempts: Number(r.totalAttempts),
      avgScore: Number(r.avgScore || 0),
      passRate: r.totalAttempts > 0 ? Math.round((Number(r.passCount) / Number(r.totalAttempts)) * 100) : 0,
      lastAttemptAt: r.lastAttemptAt,
    }));
  }),

  // ─── Archive / restore quiz ─────────────────────────────────────────────
  archive: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("UPDATE training_quizzes SET status = 'archived' WHERE id = ?", [input.id]);
      return { success: true };
    }),

  restore: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await rawExecute("UPDATE training_quizzes SET status = 'active' WHERE id = ?", [input.id]);
      return { success: true };
    }),

  // ─── Export quiz questions as CSV rows ──────────────────────────────────
  exportQuiz: protectedProcedure
    .input(z.object({ quizId: z.number().optional() }))
    .query(async ({ input }) => {
      let sql = "SELECT * FROM training_quizzes";
      const params: any[] = [];
      if (input.quizId) {
        sql += " WHERE id = ?";
        params.push(input.quizId);
      }
      sql += " ORDER BY title ASC";
      const quizzes = await rawQuery<any>(sql, params);
      const csvRows: any[] = [];
      for (const q of quizzes) {
        const questions = typeof q.questions === "string" ? JSON.parse(q.questions) : (q.questions || []);
        for (const qn of questions) {
          csvRows.push({
            quizTitle: q.title,
            quizCategory: q.category,
            quizPassingScore: q.passingScore,
            quizTimeLimitMinutes: q.timeLimitMinutes,
            questionId: qn.id,
            questionType: qn.type,
            question: qn.question,
            options: (qn.options || []).join(" | "),
            correctAnswer: qn.correctAnswer,
            explanation: qn.explanation || "",
            points: qn.points || 1,
          });
        }
      }
      return csvRows;
    }),

  // ─── Import quiz from parsed CSV rows ──────────────────────────────────
  importQuiz: protectedProcedure
    .input(z.object({
      title: z.string(),
      description: z.string().optional(),
      category: z.enum(["sop_knowledge", "tool_proficiency", "process_compliance", "scenario_based"]).default("sop_knowledge"),
      passingScore: z.number().default(80),
      timeLimitMinutes: z.number().default(0),
      questions: z.array(z.object({
        question: z.string(),
        type: z.enum(["multiple_choice", "true_false", "short_answer"]),
        options: z.array(z.string()).optional(),
        correctAnswer: z.string(),
        explanation: z.string().optional(),
        points: z.number().default(1),
      })),
    }))
    .mutation(async ({ input, ctx }) => {
      const questions = input.questions.map((q, i) => ({
        ...q,
        id: Date.now() + i,
      }));
      await rawExecute(
        `INSERT INTO training_quizzes (title, description, category, questions, passingScore, timeLimitMinutes, allowRetake, maxAttempts, status, createdBy, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, 1, 3, 'active', ?, NOW())`,
        [
          input.title,
          input.description || "",
          input.category,
          JSON.stringify(questions),
          input.passingScore,
          input.timeLimitMinutes,
          ctx.user.id,
        ]
      );
      return { success: true, questionCount: questions.length };
    }),

  // ─── Trainee detail — per-quiz breakdown for a single user ─────────────
  traineeDetail: protectedProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      // Get user info from first attempt
      const userRows = await rawQuery<any>(
        "SELECT DISTINCT userName FROM training_quiz_attempts WHERE userId = ? LIMIT 1",
        [input.userId]
      );
      const userName = userRows[0]?.userName || `User ${input.userId}`;

      // Per-quiz breakdown
      const quizBreakdown = await rawQuery<any>(
        `SELECT
           a.quizId,
           q.title as quizTitle,
           q.category as quizCategory,
           q.passingScore,
           COUNT(*) as attempts,
           MAX(a.percentage) as bestScore,
           ROUND(AVG(a.percentage)) as avgScore,
           SUM(CASE WHEN a.passed = 1 THEN 1 ELSE 0 END) as passCount,
           MIN(a.completedAt) as firstAttemptAt,
           MAX(a.completedAt) as lastAttemptAt
         FROM training_quiz_attempts a
         LEFT JOIN training_quizzes q ON q.id = a.quizId
         WHERE a.userId = ?
         GROUP BY a.quizId, q.title, q.category, q.passingScore
         ORDER BY a.quizId ASC`,
        [input.userId]
      );

      // Recent attempts (last 20) for trend
      const recentAttempts = await rawQuery<any>(
        `SELECT a.quizId, q.title as quizTitle, a.percentage, a.passed, a.completedAt, a.attemptNumber, a.timeTakenSeconds
         FROM training_quiz_attempts a
         LEFT JOIN training_quizzes q ON q.id = a.quizId
         WHERE a.userId = ?
         ORDER BY a.completedAt DESC
         LIMIT 20`,
        [input.userId]
      );

      return {
        userId: input.userId,
        userName,
        quizBreakdown: quizBreakdown.map((r: any) => ({
          quizId: r.quizId,
          quizTitle: r.quizTitle || `Quiz #${r.quizId}`,
          quizCategory: r.quizCategory || "unknown",
          passingScore: Number(r.passingScore || 80),
          attempts: Number(r.attempts),
          bestScore: Number(r.bestScore || 0),
          avgScore: Number(r.avgScore || 0),
          passed: Number(r.passCount) > 0,
          firstAttemptAt: r.firstAttemptAt,
          lastAttemptAt: r.lastAttemptAt,
        })),
        recentAttempts: recentAttempts.map((r: any) => ({
          quizId: r.quizId,
          quizTitle: r.quizTitle || `Quiz #${r.quizId}`,
          percentage: Number(r.percentage),
          passed: !!r.passed,
          completedAt: r.completedAt,
          attemptNumber: r.attemptNumber,
          timeTakenSeconds: r.timeTakenSeconds,
        })),
      };
    }),

  // ─── My certificates ──────────────────────────────────────────────────────
  myCertificates: protectedProcedure.query(async ({ ctx }) => {
    try {
      const rows = await rawQuery<any>(
        "SELECT * FROM quiz_certificates WHERE userId = ? ORDER BY createdAt DESC",
        [ctx.user.id]
      );
      return rows;
    } catch {
      return []; // Table may not exist yet
    }
  }),

  // ─── Trend data — pass/fail counts over time (weekly buckets) ─────────────
  trendData: protectedProcedure
    .input(z.object({ weeks: z.number().min(1).max(52).default(12) }).optional())
    .query(async ({ input }) => {
      const weeks = input?.weeks || 12;
      const rows = await rawQuery<any>(
        `SELECT
           DATE_FORMAT(completedAt, '%Y-%u') as weekKey,
           MIN(completedAt) as weekStart,
           SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) as passCount,
           SUM(CASE WHEN passed = 0 THEN 1 ELSE 0 END) as failCount,
           COUNT(*) as totalAttempts,
           ROUND(AVG(percentage)) as avgScore
         FROM training_quiz_attempts
         WHERE completedAt >= DATE_SUB(NOW(), INTERVAL ? WEEK)
         GROUP BY weekKey
         ORDER BY weekKey ASC`,
        [weeks]
      );
      return rows.map((r: any) => ({
        weekKey: r.weekKey,
        weekStart: r.weekStart,
        passCount: Number(r.passCount || 0),
        failCount: Number(r.failCount || 0),
        totalAttempts: Number(r.totalAttempts || 0),
        avgScore: Number(r.avgScore || 0),
      }));
    }),

  /** Leaderboard — ranked trainees by avg score and completion rate */
  leaderboard: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(25),
      period: z.enum(["all", "month", "quarter", "year"]).default("all"),
    }).optional())
    .query(async ({ input }) => {
      const limit = input?.limit ?? 25;
      const period = input?.period ?? "all";

      let dateFilter = "";
      if (period === "month") dateFilter = "AND a.completedAt >= DATE_SUB(NOW(), INTERVAL 1 MONTH)";
      else if (period === "quarter") dateFilter = "AND a.completedAt >= DATE_SUB(NOW(), INTERVAL 3 MONTH)";
      else if (period === "year") dateFilter = "AND a.completedAt >= DATE_SUB(NOW(), INTERVAL 1 YEAR)";

      const rows = await rawQuery(
        `SELECT
           a.userId,
           u.name as userName,
           u.avatarUrl,
           COUNT(DISTINCT a.quizId) as quizzesAttempted,
           COUNT(*) as totalAttempts,
           ROUND(AVG(a.percentage), 1) as avgScore,
           ROUND(SUM(CASE WHEN a.passed = 1 THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) as passRate,
           MAX(a.percentage) as bestScore,
           SUM(CASE WHEN a.passed = 1 THEN 1 ELSE 0 END) as totalPassed,
           MAX(a.completedAt) as lastAttempt
         FROM training_quiz_attempts a
         JOIN users u ON u.id = a.userId
         WHERE 1=1 ${dateFilter}
         GROUP BY a.userId, u.name, u.avatarUrl
         HAVING COUNT(*) >= 1
         ORDER BY avgScore DESC, passRate DESC, totalPassed DESC
         LIMIT ?`,
        [limit]
      );

      // Get total active quizzes for completion rate
      const [{ total: totalQuizzes }] = await rawQuery(
        `SELECT COUNT(*) as total FROM training_quizzes WHERE status = 'active'`
      ) as any[];

      return {
        leaderboard: rows.map((r: any, idx: number) => ({
          rank: idx + 1,
          userId: r.userId,
          userName: r.userName || "Unknown",
          avatarUrl: r.avatarUrl || null,
          quizzesAttempted: Number(r.quizzesAttempted || 0),
          totalQuizzes: Number(totalQuizzes || 0),
          completionRate: totalQuizzes > 0
            ? Math.round((Number(r.quizzesAttempted) / Number(totalQuizzes)) * 100)
            : 0,
          totalAttempts: Number(r.totalAttempts || 0),
          avgScore: Number(r.avgScore || 0),
          passRate: Number(r.passRate || 0),
          bestScore: Number(r.bestScore || 0),
          totalPassed: Number(r.totalPassed || 0),
          lastAttempt: r.lastAttempt,
        })),
        totalQuizzes: Number(totalQuizzes || 0),
      };
    }),
});
