import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { invokeLLM } from "../_core/llm";
import { sendEmailNotification } from "../emailNotifications";
import { curriculum, practiceAssignments, type TrainingTrack } from "../training/curriculum";
import { nanoid } from "nanoid";
import { logger } from "../logger";

// Available tracks defined in curriculum.ts

export const lmsRouter = router({
  // Get the full curriculum for a given track
  getCurriculum: protectedProcedure
    .input(z.object({ trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]) }))
    .query(async ({ input, ctx }) => {
      const now = Date.now();
      const userId = ctx.user.id;

      // Get enrollment
      const enrollmentRows = await rawQuery<any>(
        "SELECT * FROM lms_enrollments WHERE userId = ? AND trackId = ?",
        [userId, input.trackId]
      );
      const enrollment = enrollmentRows[0] || null;

      // Get all progress records for this user/track
      const progressRows = await rawQuery<any>(
        "SELECT * FROM lms_progress WHERE userId = ? AND trackId = ?",
        [userId, input.trackId]
      );
      const progressMap = new Map<string, any>();
      for (const p of progressRows) {
        progressMap.set(p.moduleId, p);
      }

      // Get latest quiz attempt per module
      const quizRows = await rawQuery<any>(
        "SELECT moduleId, MAX(score) as bestScore, MAX(passed) as passed, COUNT(*) as attempts FROM lms_quiz_attempts WHERE userId = ? AND trackId = ? GROUP BY moduleId",
        [userId, input.trackId]
      );
      const quizMap = new Map<string, any>();
      for (const q of quizRows) {
        quizMap.set(q.moduleId, q);
      }

      const track = curriculum[input.trackId];
      const weeks = track.weeks.map(week => ({
        ...week,
        modules: week.modules.map(mod => ({
          id: mod.id,
          title: mod.title,
          weekNumber: mod.weekNumber,
          moduleNumber: mod.moduleNumber,
          estimatedMinutes: mod.estimatedMinutes,
          content: mod.content,
          videoUrl: mod.videoUrl ?? null,
          hasQuiz: (mod.quiz?.length ?? 0) > 0,
          quizQuestionCount: mod.quiz?.length ?? 0,
          progress: progressMap.get(mod.id) || null,
          quizBest: quizMap.get(mod.id) || null,
        })),
      }));

      return {
        trackId: input.trackId,
        title: track.title,
        description: track.description,
        totalWeeks: track.totalWeeks,
        weeks,
        enrollment,
      };
    }),

  // Enroll in a track
  enroll: protectedProcedure
    .input(z.object({ trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]) }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const userId = ctx.user.id;

      // ─── Prerequisite enforcement ──────────────────────────────────────
      // 8-week and 12-week tracks require completion of the 4-week track
      if (input.trackId === "8-week" || input.trackId === "12-week") {
        const fourWeekTrack = curriculum["4-week"];
        const totalModules = fourWeekTrack.weeks.reduce((sum: number, w: any) => sum + w.modules.length, 0);
        const [completedRows] = await rawExecute(
          `SELECT COUNT(*) as cnt FROM lms_progress WHERE userId = ? AND trackId = '4-week' AND completed = 1`,
          [userId]
        ) as any[];
        const completedModules = Number((completedRows as any[])?.[0]?.cnt ?? 0);
        if (completedModules < totalModules) {
          throw new TRPCError({
            code: 'PRECONDITION_FAILED',
            message: `You must complete the 4-Week Accelerated track before enrolling in the ${input.trackId === '8-week' ? '8-Week Standard' : '12-Week Foundation'} track. Progress: ${completedModules}/${totalModules} modules completed.`,
          });
        }
      }

      const track = curriculum[input.trackId];
      const weeksMs = track.totalWeeks * 7 * 24 * 60 * 60 * 1000;
      const targetCompletion = now + weeksMs;

      await rawExecute(
        `INSERT INTO lms_enrollments (id, userId, trackId, enrolledAt, targetCompletionDate, status)
         VALUES (UUID(), ?, ?, ?, ?, 'active')
         ON DUPLICATE KEY UPDATE status = 'active', enrolledAt = ?, targetCompletionDate = ?`,
        [userId, input.trackId, now, targetCompletion, now, targetCompletion]
      );

      return { success: true };
    }),

  // Mark a module as started / update time spent
  updateProgress: protectedProcedure
    .input(z.object({
      trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]),
      moduleId: z.string().max(1024),
      weekNumber: z.number(),
      completed: z.boolean().optional(),
      timeSpentSeconds: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const userId = ctx.user.id;

      const completedAt = input.completed ? now : null;

      await rawExecute(
        `INSERT INTO lms_progress (id, userId, trackId, moduleId, weekNumber, completed, completedAt, timeSpentSeconds, createdAt, updatedAt)
         VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           completed = GREATEST(completed, VALUES(completed)),
           completedAt = COALESCE(completedAt, VALUES(completedAt)),
           timeSpentSeconds = timeSpentSeconds + VALUES(timeSpentSeconds),
           updatedAt = VALUES(updatedAt)`,
        [
          userId,
          input.trackId,
          input.moduleId,
          input.weekNumber,
          input.completed ? 1 : 0,
          completedAt,
          input.timeSpentSeconds ?? 0,
          now,
          now,
        ]
      );

      return { success: true };
    }),

  // Get quiz questions for a module (without answers)
  getQuiz: protectedProcedure
    .input(z.object({
      trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]),
      moduleId: z.string().max(1024),
    }))
    .query(async ({ input, ctx }) => {
      const track = curriculum[input.trackId];
      for (const week of track.weeks) {
        const mod = week.modules.find(m => m.id === input.moduleId);
        if (mod?.quiz) {
          // Return questions without correct answers
          return {
            moduleId: input.moduleId,
            moduleTitle: mod.title,
            questions: mod.quiz.map(q => ({
              id: q.id,
              question: q.question,
              options: q.options,
              // Do NOT include correctIndex here
            })),
            passingScore: 70, // Default 70% passing score
          };
        }
      }
      return null;
    }),

  // Submit quiz answers
  submitQuiz: protectedProcedure
    .input(z.object({
      trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]),
      moduleId: z.string().max(1024),
      answers: z.record(z.string(), z.string()), // questionId -> selectedOption
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const userId = ctx.user.id;

      // Find the module and quiz
      const track = curriculum[input.trackId];
      let quizModule: any = null;
      let weekNumber = 0;
      for (const week of track.weeks) {
        const mod = week.modules.find(m => m.id === input.moduleId);
        if (mod?.quiz && mod.quiz.length > 0) {
          quizModule = mod;
          weekNumber = week.weekNumber;
          break;
        }
      }

      if (!quizModule) throw new TRPCError({ code: "NOT_FOUND", message: "Quiz not found" });

      // Grade the quiz
      const questions = quizModule.quiz;
      let correct = 0;
      const results: Record<string, { correct: boolean; correctIndex: number }> = {};

      for (const q of questions) {
        const userAnswer = input.answers[q.id]; // This is the option text
        const correctOption = q.options[q.correctIndex];
        const isCorrect = userAnswer === correctOption;
        if (isCorrect) correct++;
        results[q.id] = { correct: isCorrect, correctIndex: q.correctIndex };
      }

      const score = Math.round((correct / questions.length) * 100);
      const passed = score >= 70; // 70% passing score

      // Get attempt number
      const attemptRows = await rawQuery<any>(
        "SELECT COUNT(*) as count FROM lms_quiz_attempts WHERE userId = ? AND moduleId = ?",
        [userId, input.moduleId]
      );
      const attemptNumber = (attemptRows[0]?.count ?? 0) + 1;

      // Save attempt
      await rawExecute(
        `INSERT INTO lms_quiz_attempts (id, userId, moduleId, trackId, answers, score, totalQuestions, passed, attemptNumber, createdAt)
         VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, input.moduleId, input.trackId, JSON.stringify(input.answers), score, questions.length, passed ? 1 : 0, attemptNumber, now]
      );

      // If passed, mark module as complete
      if (passed) {
        await rawExecute(
          `INSERT INTO lms_progress (id, userId, trackId, moduleId, weekNumber, completed, completedAt, timeSpentSeconds, createdAt, updatedAt)
           VALUES (UUID(), ?, ?, ?, ?, 1, ?, 0, ?, ?)
           ON DUPLICATE KEY UPDATE completed = 1, completedAt = COALESCE(completedAt, VALUES(completedAt)), updatedAt = VALUES(updatedAt)`,
          [userId, input.trackId, input.moduleId, weekNumber, now, now, now]
        );
      }

      return {
        score,
        correct,
        total: questions.length,
        passed,
        passingScore: quizModule.quiz.passingScore,
        results,
        attemptNumber,
      };
    }),

  // Get all practice assignments for a track
  getAssignments: protectedProcedure
    .input(z.object({ trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]) }))
    .query(async ({ input, ctx }) => {
      const userId = ctx.user.id;

      const submissionRows = await rawQuery<any>(
        "SELECT * FROM lms_assignments WHERE userId = ? AND trackId = ?",
        [userId, input.trackId]
      );
      const submissionMap = new Map<string, any>();
      for (const s of submissionRows) {
        submissionMap.set(s.assignmentId, s);
      }

      // Filter assignments for this track's week count
      const track = curriculum[input.trackId];
      const trackAssignments = practiceAssignments.filter(
        a => a.weekNumber <= track.totalWeeks
      );

      return trackAssignments.map(a => ({
        id: a.id,
        weekNumber: a.weekNumber,
        title: a.title,
        scenarioType: a.scenarioType,
        brief: a.brief,
        gradingRubric: a.gradingRubric,
        submission: submissionMap.get(a.id) || null,
      }));
    }),

  // Submit or save a practice assignment
  submitAssignment: protectedProcedure
    .input(z.object({
      trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]),
      assignmentId: z.string().max(1024),
      weekNumber: z.number(),
      title: z.string().max(512),
      submissionText: z.string().max(1024),
      isDraft: z.boolean().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const userId = ctx.user.id;

      const status = input.isDraft ? "in_progress" : "submitted";
      const submittedAt = input.isDraft ? null : now;

      await rawExecute(
        `INSERT INTO lms_assignments (id, userId, trackId, weekNumber, assignmentId, title, status, submissionText, submittedAt, createdAt, updatedAt)
         VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status = VALUES(status),
           submissionText = VALUES(submissionText),
           submittedAt = COALESCE(lms_assignments.submittedAt, VALUES(submittedAt)),
           updatedAt = VALUES(updatedAt)`,
        [userId, input.trackId, input.weekNumber, input.assignmentId, input.title, status, input.submissionText, submittedAt, now, now]
      );

      // If submitted (not draft), trigger AI feedback
      if (!input.isDraft) {
        const assignment = practiceAssignments.find(a => a.id === input.assignmentId);
        if (assignment) {
          // Generate AI feedback asynchronously
          generateAIFeedback(String(userId), input.assignmentId, input.submissionText, assignment).catch((e: any) => logger.error(e));
        }
      }

      return { success: true, status };
    }),

  // Get AI feedback for an assignment (polls until ready)
  getAssignmentFeedback: protectedProcedure
    .input(z.object({ assignmentId: z.string() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery<any>(
        "SELECT aiFeedback, aiScore, aiGrade, managerFeedback, managerScore, managerGrade, status FROM lms_assignments WHERE userId = ? AND assignmentId = ?",
        [ctx.user.id, input.assignmentId]
      );
      return rows[0] || null;
    }),

  // Manager: grade an assignment
  gradeAssignment: protectedProcedure
    .input(z.object({
      userId: z.string().max(256),
      assignmentId: z.string().max(1024),
      feedback: z.string().max(1024),
      score: z.number().min(0).max(100),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();

      // Only managers and admins can grade
      if (!["manager", "admin"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Only managers can grade assignments" });
      }

      const grade = input.score >= 80 ? "Distinction" : input.score >= 65 ? "Merit" : input.score >= 50 ? "Pass" : "Needs Improvement";

      await rawExecute(
        `UPDATE lms_assignments SET managerFeedback = ?, managerScore = ?, managerGrade = ?, gradedBy = ?, gradedAt = ?, status = 'graded', updatedAt = ?
         WHERE userId = ? AND assignmentId = ?`,
        [input.feedback, input.score, grade, ctx.user.name, now, now, input.userId, input.assignmentId]
      );

      return { success: true, grade };
    }),

  // Get all submissions pending grading (manager view)
  getPendingGrading: protectedProcedure
    .query(async ({ ctx }) => {
      if (!["manager", "admin"].includes(ctx.user.role ?? "")) {
        return [];
      }

      const rows = await rawQuery<any>(
        `SELECT a.*, u.name as learnerName, u.email as learnerEmail
         FROM lms_assignments a
         LEFT JOIN users u ON a.userId = u.id
         WHERE a.status IN ('submitted', 'graded')
         ORDER BY a.submittedAt DESC
         LIMIT 100`
      );

      return rows;
    }),

  // Check if a track is fully complete and auto-issue certificate
  checkTrackCompletion: protectedProcedure
    .input(z.object({ trackId: z.enum(["4-week", "8-week", "12-week", "gdpr"]) }))
    .mutation(async ({ input, ctx }) => {
      const userId = ctx.user.id;
      const track = curriculum[input.trackId];

      // Count total modules for this track (exclude empty weeks)
      const totalModules = track.weeks.reduce((sum, w) => sum + w.modules.length, 0);
      if (totalModules === 0) return { completed: false, certId: null };

      // Count completed modules
      const rows = await rawQuery<any>(
        "SELECT COUNT(*) as completedCount FROM lms_progress WHERE userId = ? AND trackId = ? AND completed = 1",
        [userId, input.trackId]
      );
      const completedCount = rows[0]?.completedCount ?? 0;

      if (completedCount < totalModules) return { completed: false, certId: null, completedCount, totalModules };

      // All modules complete — check if cert already issued
      const existing = await rawQuery<any>(
        "SELECT cert_id FROM training_certificates WHERE user_id = ? AND track_id = ? AND revoked = 0 LIMIT 1",
        [userId, input.trackId]
      );
      if (existing.length > 0) return { completed: true, certId: existing[0].cert_id, alreadyIssued: true };

      // Issue new certificate
      const certId = `TC-${input.trackId.toUpperCase()}-${nanoid(10).toUpperCase()}`;
      const now = Date.now();
      await rawExecute(
        `INSERT INTO training_certificates (cert_id, user_id, user_name, module_id, track_id, module_title, completed_at, issued_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [certId, userId, ctx.user.name ?? ctx.user.email ?? 'Learner', `track:${input.trackId}`, input.trackId, track.title, now, now]
      );

      // Update enrollment status
      await rawExecute(
        "UPDATE lms_enrollments SET status = 'completed' WHERE userId = ? AND trackId = ?",
        [userId, input.trackId]
      );

      // Email the certificate if user has an email
      const userEmail = ctx.user.email;
      if (userEmail) {
        const { generateCertificatePdf } = await import('../trainingCertificatePdf.js');
        const pdfBuffer = await generateCertificatePdf({
          certId, userName: ctx.user.name ?? userEmail,
          trackTitle: track.title, trackId: input.trackId,
          completedAt: now, issuedAt: now,
        }).catch(() => null);
        if (pdfBuffer) {
          await sendEmailNotification({
            to: userEmail,
            subject: `🎓 Your TriveraCore Certificate — ${track.title}`,
            bodyText: `Congratulations! You have successfully completed the ${track.title} on TriveraCore. Your certificate ID is: ${certId}`,
            bodyHtml: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#060a12;color:#e2e8f0;padding:32px;border-radius:12px">
              <h2 style="color:#60a5fa">Congratulations, ${ctx.user.name ?? 'Learner'}!</h2>
              <p>You have successfully completed the <strong>${track.title}</strong> on TriveraCore.</p>
              <p>Your certificate is attached to this email. Your certificate ID is: <code style="color:#60a5fa">${certId}</code></p>
              <p style="color:#64748b;font-size:12px">This certificate can be verified at any time using your certificate ID.</p>
            </div>`,
            attachments: [{ filename: `TriveraCore-Certificate-${certId}.pdf`, content: pdfBuffer, contentType: 'application/pdf' }],
          }).catch(() => {});
        }
      }

      return { completed: true, certId, alreadyIssued: false };
    }),

  // Download a certificate PDF by certId
  downloadCertificate: protectedProcedure
    .input(z.object({ certId: z.string().max(64) }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery<any>(
        "SELECT * FROM training_certificates WHERE cert_id = ? AND user_id = ? AND revoked = 0 LIMIT 1",
        [input.certId, ctx.user.id]
      );
      if (rows.length === 0) throw new TRPCError({ code: 'NOT_FOUND' });
      const cert = rows[0];
      const trackId = cert.track_id as '4-week' | '8-week' | '12-week' | 'gdpr';
      const track = curriculum[trackId];
      const { generateCertificatePdf } = await import('../trainingCertificatePdf.js');
      const pdfBuffer = await generateCertificatePdf({
        certId: cert.cert_id,
        userName: cert.user_name,
        trackTitle: track?.title ?? cert.module_title,
        trackId,
        completedAt: cert.completed_at,
        issuedAt: cert.issued_at,
      });
      return { pdfBase64: pdfBuffer.toString('base64'), certId: cert.cert_id };
    }),

  // Get overall progress summary for the current user
  getMyProgress: protectedProcedure
    .query(async ({ ctx }) => {
      const userId = ctx.user.id;

      const enrollmentRows = await rawQuery<any>(
        "SELECT * FROM lms_enrollments WHERE userId = ?",
        [userId]
      );

      const progressRows = await rawQuery<any>(
        "SELECT trackId, COUNT(*) as totalModules, SUM(completed) as completedModules FROM lms_progress WHERE userId = ? GROUP BY trackId",
        [userId]
      );

      const quizRows = await rawQuery<any>(
        "SELECT trackId, COUNT(DISTINCT moduleId) as quizzesPassed FROM lms_quiz_attempts WHERE userId = ? AND passed = 1 GROUP BY trackId",
        [userId]
      );

      const assignmentRows = await rawQuery<any>(
        "SELECT trackId, status, COUNT(*) as count FROM lms_assignments WHERE userId = ? GROUP BY trackId, status",
        [userId]
      );

      return {
        enrollments: enrollmentRows,
        progress: progressRows,
        quizzes: quizRows,
        assignments: assignmentRows,
      };
    }),

  // ─── Leaderboard ──────────────────────────────────────────────────────────
  getLeaderboard: protectedProcedure
    .query(async () => {
      // Get all users with at least one enrollment
      const leaderRows = await rawQuery<any>(
        `SELECT 
          e.userId,
          u.name AS userName,
          COUNT(DISTINCT e.trackId) AS tracksEnrolled,
          COALESCE(prog.completedModules, 0) AS completedModules,
          COALESCE(prog.totalModulesStarted, 0) AS totalModulesStarted,
          COALESCE(quiz.perfectScores, 0) AS perfectScores,
          COALESCE(quiz.totalQuizzesPassed, 0) AS totalQuizzesPassed,
          COALESCE(cert.certificateCount, 0) AS certificatesEarned
        FROM lms_enrollments e
        LEFT JOIN users u ON u.id = e.userId
        LEFT JOIN (
          SELECT userId, 
            SUM(completed) AS completedModules,
            COUNT(*) AS totalModulesStarted
          FROM lms_progress
          GROUP BY userId
        ) prog ON prog.userId = e.userId
        LEFT JOIN (
          SELECT userId,
            SUM(CASE WHEN score = 100 THEN 1 ELSE 0 END) AS perfectScores,
            SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) AS totalQuizzesPassed
          FROM lms_quiz_attempts
          GROUP BY userId
        ) quiz ON quiz.userId = e.userId
        LEFT JOIN (
          SELECT user_id AS certUserId, COUNT(*) AS certificateCount
          FROM training_certificates
          WHERE revoked = 0
          GROUP BY user_id
        ) cert ON cert.certUserId = e.userId
        GROUP BY e.userId, u.name, prog.completedModules, prog.totalModulesStarted, quiz.perfectScores, quiz.totalQuizzesPassed, cert.certificateCount
        ORDER BY completedModules DESC, perfectScores DESC, totalQuizzesPassed DESC
        LIMIT 50`,
        []
      );

      // Get per-track breakdown for each user
      const trackBreakdown = await rawQuery<any>(
        `SELECT 
          e.userId,
          e.trackId,
          e.status,
          COALESCE(p.completed, 0) AS completedModules,
          COALESCE(q.perfectScores, 0) AS perfectScores
        FROM lms_enrollments e
        LEFT JOIN (
          SELECT userId, trackId, SUM(completed) AS completed
          FROM lms_progress
          GROUP BY userId, trackId
        ) p ON p.userId = e.userId AND p.trackId = e.trackId
        LEFT JOIN (
          SELECT userId, trackId,
            SUM(CASE WHEN score = 100 THEN 1 ELSE 0 END) AS perfectScores
          FROM lms_quiz_attempts
          GROUP BY userId, trackId
        ) q ON q.userId = e.userId AND q.trackId = e.trackId
        ORDER BY e.userId, e.trackId`,
        []
      );

      // Group track breakdown by userId
      const trackMap = new Map<string, any[]>();
      for (const row of trackBreakdown) {
        const existing = trackMap.get(String(row.userId)) || [];
        existing.push({
          trackId: row.trackId,
          status: row.status,
          completedModules: Number(row.completedModules),
          perfectScores: Number(row.perfectScores),
        });
        trackMap.set(String(row.userId), existing);
      }

      return leaderRows.map((row: any, index: number) => ({
        rank: index + 1,
        userId: String(row.userId),
        userName: row.userName || "Unknown",
        tracksEnrolled: Number(row.tracksEnrolled),
        completedModules: Number(row.completedModules),
        perfectScores: Number(row.perfectScores),
        totalQuizzesPassed: Number(row.totalQuizzesPassed),
        certificatesEarned: Number(row.certificatesEarned),
        tracks: trackMap.get(String(row.userId)) || [],
        badges: getBadges({
          completedModules: Number(row.completedModules),
          perfectScores: Number(row.perfectScores),
          certificatesEarned: Number(row.certificatesEarned),
          tracksEnrolled: Number(row.tracksEnrolled),
        }),
      }));
    }),

  // ─── Admin Dashboard ────────────────────────────────────────────────────
  getAdminDashboard: protectedProcedure
    .query(async ({ ctx }) => {
      // Only managers and admins can view admin dashboard
      if (!["manager", "admin"].includes(ctx.user.role ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
      }

      // 1. Enrollment stats per track
      const enrollmentStats = await rawQuery<any>(
        `SELECT 
          trackId,
          COUNT(*) AS totalEnrollments,
          SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeEnrollments,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedEnrollments,
          MIN(enrolledAt) AS firstEnrollment,
          MAX(enrolledAt) AS latestEnrollment
        FROM lms_enrollments
        GROUP BY trackId`,
        []
      );

      // 2. Enrollment trend (last 12 weeks)
      const enrollmentTrend = await rawQuery<any>(
        `SELECT 
          YEARWEEK(FROM_UNIXTIME(enrolledAt / 1000), 1) AS weekKey,
          DATE_FORMAT(MIN(FROM_UNIXTIME(enrolledAt / 1000)), '%Y-%m-%d') AS weekStart,
          COUNT(*) AS enrollments
        FROM lms_enrollments
        WHERE enrolledAt > ?
        GROUP BY weekKey
        ORDER BY weekKey ASC`,
        [Date.now() - 12 * 7 * 24 * 60 * 60 * 1000]
      );

      // 3. Average quiz scores per track
      const quizStats = await rawQuery<any>(
        `SELECT 
          trackId,
          ROUND(AVG(score), 1) AS avgScore,
          ROUND(MIN(score), 1) AS minScore,
          ROUND(MAX(score), 1) AS maxScore,
          COUNT(*) AS totalAttempts,
          SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) AS passedAttempts,
          SUM(CASE WHEN score = 100 THEN 1 ELSE 0 END) AS perfectScores
        FROM lms_quiz_attempts
        GROUP BY trackId`,
        []
      );

      // 4. Assignment grading queue
      const gradingQueue = await rawQuery<any>(
        `SELECT 
          trackId,
          COUNT(*) AS totalSubmissions,
          SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) AS pendingGrading,
          SUM(CASE WHEN status = 'graded' THEN 1 ELSE 0 END) AS graded,
          SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS inProgress
        FROM lms_assignments
        GROUP BY trackId`,
        []
      );

      // 5. Time-to-completion metrics (for completed enrollments)
      const completionMetrics = await rawQuery<any>(
        `SELECT 
          e.trackId,
          COUNT(*) AS completedCount,
          ROUND(AVG(
            (COALESCE(p.lastCompletedAt, e.enrolledAt) - e.enrolledAt) / 86400000
          ), 1) AS avgDaysToComplete,
          ROUND(MIN(
            (COALESCE(p.lastCompletedAt, e.enrolledAt) - e.enrolledAt) / 86400000
          ), 1) AS fastestDays,
          ROUND(MAX(
            (COALESCE(p.lastCompletedAt, e.enrolledAt) - e.enrolledAt) / 86400000
          ), 1) AS slowestDays
        FROM lms_enrollments e
        LEFT JOIN (
          SELECT userId, trackId, MAX(completedAt) AS lastCompletedAt
          FROM lms_progress WHERE completed = 1
          GROUP BY userId, trackId
        ) p ON p.userId = e.userId AND p.trackId = e.trackId
        WHERE e.status = 'completed'
        GROUP BY e.trackId`,
        []
      );

      // 6. Module-level completion rates
      const moduleCompletion = await rawQuery<any>(
        `SELECT 
          trackId,
          COUNT(DISTINCT moduleId) AS uniqueModulesStarted,
          SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS totalCompletions,
          COUNT(DISTINCT userId) AS uniqueLearners
        FROM lms_progress
        GROUP BY trackId`,
        []
      );

      // 7. Total unique learners
      const totalLearners = await rawQuery<any>(
        `SELECT COUNT(DISTINCT userId) AS count FROM lms_enrollments`,
        []
      );

      // 8. Recent activity (last 10 events)
      const recentActivity = await rawQuery<any>(
        `(SELECT 'enrollment' AS type, userId, trackId, enrolledAt AS timestamp, NULL AS detail FROM lms_enrollments ORDER BY enrolledAt DESC LIMIT 5)
         UNION ALL
         (SELECT 'quiz' AS type, userId, trackId, createdAt AS timestamp, CONCAT(score, '%') AS detail FROM lms_quiz_attempts ORDER BY createdAt DESC LIMIT 5)
         ORDER BY timestamp DESC LIMIT 10`,
        []
      );

      return {
        enrollmentStats: enrollmentStats.map((r: any) => ({
          trackId: r.trackId,
          totalEnrollments: Number(r.totalEnrollments),
          activeEnrollments: Number(r.activeEnrollments),
          completedEnrollments: Number(r.completedEnrollments),
          completionRate: Number(r.totalEnrollments) > 0
            ? Math.round((Number(r.completedEnrollments) / Number(r.totalEnrollments)) * 100)
            : 0,
        })),
        enrollmentTrend: enrollmentTrend.map((r: any) => ({
          weekStart: r.weekStart,
          enrollments: Number(r.enrollments),
        })),
        quizStats: quizStats.map((r: any) => ({
          trackId: r.trackId,
          avgScore: Number(r.avgScore),
          minScore: Number(r.minScore),
          maxScore: Number(r.maxScore),
          totalAttempts: Number(r.totalAttempts),
          passRate: Number(r.totalAttempts) > 0
            ? Math.round((Number(r.passedAttempts) / Number(r.totalAttempts)) * 100)
            : 0,
          perfectScores: Number(r.perfectScores),
        })),
        gradingQueue: gradingQueue.map((r: any) => ({
          trackId: r.trackId,
          totalSubmissions: Number(r.totalSubmissions),
          pendingGrading: Number(r.pendingGrading),
          graded: Number(r.graded),
          inProgress: Number(r.inProgress),
        })),
        completionMetrics: completionMetrics.map((r: any) => ({
          trackId: r.trackId,
          completedCount: Number(r.completedCount),
          avgDaysToComplete: Number(r.avgDaysToComplete),
          fastestDays: Number(r.fastestDays),
          slowestDays: Number(r.slowestDays),
        })),
        moduleCompletion: moduleCompletion.map((r: any) => ({
          trackId: r.trackId,
          uniqueModulesStarted: Number(r.uniqueModulesStarted),
          totalCompletions: Number(r.totalCompletions),
          uniqueLearners: Number(r.uniqueLearners),
        })),
        totalUniqueLearners: Number(totalLearners[0]?.count ?? 0),
        recentActivity: recentActivity.map((r: any) => ({
          type: r.type,
          userId: String(r.userId),
          trackId: r.trackId,
          timestamp: Number(r.timestamp),
          detail: r.detail,
        })),
      };
    }),

  // ─── Prerequisite Check ─────────────────────────────────────────────────
  getPrerequisiteStatus: protectedProcedure
    .query(async ({ ctx }) => {
      const userId = ctx.user.id;

      // Check if user has completed the 4-week track
      const fourWeekTrack = curriculum["4-week"];
      const totalModules4Week = fourWeekTrack.weeks.reduce((sum, w) => sum + w.modules.length, 0);

      const completedRows = await rawQuery<any>(
        "SELECT COUNT(*) AS completedCount FROM lms_progress WHERE userId = ? AND trackId = '4-week' AND completed = 1",
        [userId]
      );
      const completedCount = Number(completedRows[0]?.completedCount ?? 0);
      const fourWeekCompleted = completedCount >= totalModules4Week;

      // Check enrollment status
      const enrollmentRows = await rawQuery<any>(
        "SELECT trackId, status FROM lms_enrollments WHERE userId = ?",
        [userId]
      );
      const enrollments = new Map<string, string>();
      for (const row of enrollmentRows) {
        enrollments.set(row.trackId, row.status);
      }

      return {
        fourWeekCompleted,
        fourWeekProgress: { completed: completedCount, total: totalModules4Week },
        tracks: {
          "4-week": { locked: false, reason: null, enrolled: enrollments.has("4-week") },
          "8-week": {
            locked: !fourWeekCompleted,
            reason: fourWeekCompleted ? null : "Complete the 4-Week Accelerated track first",
            enrolled: enrollments.has("8-week"),
          },
          "12-week": {
            locked: !fourWeekCompleted,
            reason: fourWeekCompleted ? null : "Complete the 4-Week Accelerated track first",
            enrolled: enrollments.has("12-week"),
          },
          "gdpr": { locked: false, reason: null, enrolled: enrollments.has("gdpr") },
        },
      };
    }),
});

// Helper: generate AI feedback for a submitted assignment
async function generateAIFeedback(
  userId: string,
  assignmentId: string,
  submissionText: string,
  assignment: { brief: string; gradingRubric: string; title: string }
) {
  try {
    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `You are an experienced intelligence operations trainer and assessor. You provide constructive, specific, and professional feedback on intelligence reports and analysis assignments. Your feedback should be encouraging but honest, identifying both strengths and areas for improvement. Always reference the grading rubric criteria in your feedback.`,
        },
        {
          role: "user",
          content: `Please assess the following assignment submission and provide structured feedback.

## Assignment: ${assignment.title}

## Assignment Brief:
${assignment.brief}

## Grading Rubric:
${assignment.gradingRubric}

## Learner's Submission:
${submissionText}

Please provide:
1. An overall score out of 100
2. A grade (Distinction / Merit / Pass / Needs Improvement)
3. Specific feedback on each rubric criterion
4. 3 key strengths
5. 3 specific areas for improvement
6. An overall summary paragraph

Format your response as JSON with this structure:
{
  "score": number,
  "grade": "Distinction" | "Merit" | "Pass" | "Needs Improvement",
  "criteriaFeedback": { "criterionName": "feedback text" },
  "strengths": ["strength1", "strength2", "strength3"],
  "improvements": ["improvement1", "improvement2", "improvement3"],
  "summary": "overall summary paragraph"
}`,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "assignment_feedback",
          strict: true,
          schema: {
            type: "object",
            properties: {
              score: { type: "number" },
              grade: { type: "string" },
              criteriaFeedback: { type: "object", additionalProperties: { type: "string" } },
              strengths: { type: "array", items: { type: "string" } },
              improvements: { type: "array", items: { type: "string" } },
              summary: { type: "string" },
            },
            required: ["score", "grade", "criteriaFeedback", "strengths", "improvements", "summary"],
            additionalProperties: false,
          },
        },
      },
    });

    const content = response.choices[0]?.message?.content;
    if (!content || typeof content !== 'string') return;
    const feedback = JSON.parse(content);
    const now = Date.now();

    const feedbackText = `## AI Assessment\n\n**Score:** ${feedback.score}/100\n**Grade:** ${feedback.grade}\n\n### Criteria Feedback\n${Object.entries(feedback.criteriaFeedback).map(([k, v]) => `**${k}:** ${String(v)}`).join("\n\n")}\n\n### Key Strengths\n${feedback.strengths.map((s: string) => `- ${s}`).join("\n")}\n\n### Areas for Improvement\n${feedback.improvements.map((i: string) => `- ${i}`).join("\n")}\n\n### Overall Summary\n${feedback.summary}`;

    await rawExecute(
      `UPDATE lms_assignments SET aiFeedback = ?, aiScore = ?, aiGrade = ?, status = 'graded', updatedAt = ?
       WHERE userId = ? AND assignmentId = ?`,
      [feedbackText, feedback.score, feedback.grade, now, userId, assignmentId]
    );
  } catch (err) {
    logger.error({ err: err }, "[LMS] AI feedback generation failed:");
  }
}


// Helper: compute achievement badges based on learner stats
function getBadges(stats: {
  completedModules: number;
  perfectScores: number;
  certificatesEarned: number;
  tracksEnrolled: number;
}): { id: string; label: string; icon: string; description: string }[] {
  const badges: { id: string; label: string; icon: string; description: string }[] = [];

  // Module completion milestones
  if (stats.completedModules >= 1) {
    badges.push({ id: "first-step", label: "First Step", icon: "🎯", description: "Completed your first module" });
  }
  if (stats.completedModules >= 5) {
    badges.push({ id: "dedicated-learner", label: "Dedicated Learner", icon: "📚", description: "Completed 5 modules" });
  }
  if (stats.completedModules >= 10) {
    badges.push({ id: "knowledge-seeker", label: "Knowledge Seeker", icon: "🔍", description: "Completed 10 modules" });
  }
  if (stats.completedModules >= 20) {
    badges.push({ id: "master-analyst", label: "Master Analyst", icon: "🏆", description: "Completed 20+ modules" });
  }

  // Perfect quiz scores
  if (stats.perfectScores >= 1) {
    badges.push({ id: "sharp-mind", label: "Sharp Mind", icon: "⭐", description: "Scored 100% on a quiz" });
  }
  if (stats.perfectScores >= 5) {
    badges.push({ id: "quiz-master", label: "Quiz Master", icon: "🌟", description: "Scored 100% on 5 quizzes" });
  }
  if (stats.perfectScores >= 10) {
    badges.push({ id: "perfectionist", label: "Perfectionist", icon: "💎", description: "Scored 100% on 10+ quizzes" });
  }

  // Certificates
  if (stats.certificatesEarned >= 1) {
    badges.push({ id: "certified", label: "Certified", icon: "📜", description: "Earned your first certificate" });
  }
  if (stats.certificatesEarned >= 3) {
    badges.push({ id: "triple-certified", label: "Triple Certified", icon: "🎓", description: "Earned 3+ certificates" });
  }

  // Multi-track
  if (stats.tracksEnrolled >= 2) {
    badges.push({ id: "multi-track", label: "Multi-Track", icon: "🛤️", description: "Enrolled in 2+ tracks" });
  }
  if (stats.tracksEnrolled >= 4) {
    badges.push({ id: "all-rounder", label: "All-Rounder", icon: "🌐", description: "Enrolled in all tracks" });
  }

  return badges;
}
