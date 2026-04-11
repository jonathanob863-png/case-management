import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

// ── Onboarding Steps Definition ──────────────────────────────────────────
const ONBOARDING_STEPS = [
  { id: "welcome", title: "Welcome to TriveraCore", description: "Get an overview of the platform and its 7 workspaces", workspace: "all" },
  { id: "hub", title: "Explore the Hub", description: "Visit the Hub dashboard to see your operational KPIs at a glance", workspace: "core" },
  { id: "cases", title: "Case Management", description: "Create your first case or browse existing cases in the CMS", workspace: "core" },
  { id: "razor", title: "RAZOR Intelligence", description: "Check the OSINT feed and explore the 9 customisable monitors", workspace: "intelligence" },
  { id: "compliance", title: "Compliance Hub", description: "Review your compliance posture across 9 regulatory frameworks", workspace: "compliance" },
  { id: "reports", title: "Generate a Report", description: "Use the report builder to create an investigation report with AI assistance", workspace: "core" },
  { id: "scorecard", title: "Team Scorecard", description: "View team KPIs and log your first scorecard metric", workspace: "operations" },
  { id: "sop_bot", title: "Ask the SOP Bot", description: "Ask a question about any of the 85 standard operating procedures", workspace: "platform" },
  { id: "dashboard", title: "Customise Your Dashboard", description: "Personalise your MyDashboard with widgets that matter to you", workspace: "core" },
  { id: "profile", title: "Complete Your Profile", description: "Set your region, notification preferences, and language", workspace: "all" },
] as const;

const ensureTable = async () => {
  await rawExecute(`CREATE TABLE IF NOT EXISTS user_onboarding (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    step_id VARCHAR(100) NOT NULL,
    completed BOOLEAN DEFAULT FALSE,
    completed_at BIGINT,
    created_at BIGINT DEFAULT (UNIX_TIMESTAMP(NOW(3)) * 1000),
    UNIQUE KEY unique_user_step (user_id, step_id)
  )`);
  await rawExecute(`CREATE TABLE IF NOT EXISTS user_onboarding_state (
    user_id VARCHAR(255) PRIMARY KEY,
    dismissed BOOLEAN DEFAULT FALSE,
    dismissed_at BIGINT,
    current_step INT DEFAULT 0,
    created_at BIGINT DEFAULT (UNIX_TIMESTAMP(NOW(3)) * 1000),
    updated_at BIGINT DEFAULT (UNIX_TIMESTAMP(NOW(3)) * 1000)
  )`);
};

export const onboardingWizardRouter = router({
  /** Get onboarding steps and user's progress */
  getProgress: protectedProcedure.query(async ({ ctx }) => {
    await ensureTable();
    const userId = ctx.user.openId;

    // Get state
    const stateRows = await rawQuery(
      `SELECT * FROM user_onboarding_state WHERE user_id = ?`, [userId]
    ) as any[];
    const state = (stateRows[0] || stateRows)?.[0] || null;

    // Get completed steps
    const completedRows = await rawQuery(
      `SELECT step_id, completed_at FROM user_onboarding WHERE user_id = ? AND completed = TRUE`, [userId]
    ) as any[];
    const completedSteps = new Set(((completedRows[0] || completedRows) as any[]).map((r: any) => r.step_id));

    const steps = ONBOARDING_STEPS.map(s => ({
      ...s,
      completed: completedSteps.has(s.id),
    }));

    const totalCompleted = steps.filter(s => s.completed).length;

    return {
      steps,
      totalSteps: ONBOARDING_STEPS.length,
      completedCount: totalCompleted,
      progressPercent: Math.round((totalCompleted / ONBOARDING_STEPS.length) * 100),
      dismissed: state?.dismissed ?? false,
      currentStep: state?.current_step ?? 0,
      isNewUser: !state,
    };
  }),

  /** Mark a step as completed */
  completeStep: protectedProcedure
    .input(z.object({ stepId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ensureTable();
      const userId = ctx.user.openId;

      await rawExecute(
        `INSERT INTO user_onboarding (user_id, step_id, completed, completed_at) VALUES (?, ?, TRUE, ?)
         ON DUPLICATE KEY UPDATE completed = TRUE, completed_at = ?`,
        [userId, input.stepId, Date.now(), Date.now()]
      );

      // Update current step index
      const stepIndex = ONBOARDING_STEPS.findIndex(s => s.id === input.stepId);
      if (stepIndex >= 0) {
        await rawExecute(
          `INSERT INTO user_onboarding_state (user_id, current_step, updated_at) VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE current_step = GREATEST(current_step, ?), updated_at = ?`,
          [userId, stepIndex + 1, Date.now(), stepIndex + 1, Date.now()]
        );
      }

      return { success: true };
    }),

  /** Dismiss the onboarding wizard */
  dismiss: protectedProcedure.mutation(async ({ ctx }) => {
    await ensureTable();
    const userId = ctx.user.openId;

    await rawExecute(
      `INSERT INTO user_onboarding_state (user_id, dismissed, dismissed_at, updated_at) VALUES (?, TRUE, ?, ?)
       ON DUPLICATE KEY UPDATE dismissed = TRUE, dismissed_at = ?, updated_at = ?`,
      [userId, Date.now(), Date.now(), Date.now(), Date.now()]
    );

    return { success: true };
  }),

  /** Reset onboarding (restart tour) */
  reset: protectedProcedure.mutation(async ({ ctx }) => {
    await ensureTable();
    const userId = ctx.user.openId;

    await rawExecute(`DELETE FROM user_onboarding WHERE user_id = ?`, [userId]);
    await rawExecute(
      `INSERT INTO user_onboarding_state (user_id, dismissed, dismissed_at, current_step, updated_at) VALUES (?, FALSE, NULL, 0, ?)
       ON DUPLICATE KEY UPDATE dismissed = FALSE, dismissed_at = NULL, current_step = 0, updated_at = ?`,
      [userId, Date.now(), Date.now()]
    );

    return { success: true };
  }),

  /** Get step definitions (for reference) */
  getStepDefinitions: protectedProcedure.query(() => {
    return ONBOARDING_STEPS.map(s => ({ ...s }));
  }),
});
