import mysql from "mysql2/promise";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { cmsRouter } from "./routers/cms";
import { fincrimeRouter } from "./routers/fincrime";
import { cryptoRouter } from "./routers/crypto";
import { scheduleRouter } from "./routers/schedule";
import { razorRouter } from "./routers/razor";
import { notificationsRouter } from "./routers/notifications";
import { sopDownloadRouter } from "./routers/sopDownload";
import { isoAuditRouter } from "./routers/isoAudit";
import { rssFeedsRouter } from "./routers/rssFeeds";
import { countryRiskRouter } from "./routers/countryRisk";
import { worldMonitorRouter } from "./routers/worldMonitor";
import { entityRegisterRouter } from "./routers/entityRegister";
import { periodicReviewsRouter } from "./routers/periodicReviews";
import { stakeholderPortalRouter } from "./routers/stakeholderPortal";
import { notificationRulesRouter } from "./routers/notificationRules";
import { subjectMonitoringRouter } from "./routers/subjectMonitoring";
import { gdprComplianceRouter } from "./routers/gdprCompliance";
import { gdprBreachRouter } from "./routers/gdprBreach";
import { runPipeline, getStepsForType } from "./services/agenticPipeline";
import { piiRemovalRouter } from "./routers/piiRemoval";
import { intelReportGenRouter } from "./routers/intelReportGen";
import { locationMonitorRouter } from "./routers/locationMonitor";
import { hoursCapacityRouter } from "./routers/hoursCapacity";
import { automatedReportsRouter } from "./routers/automatedReports";
import { performanceReportsRouter } from "./routers/performanceReports";
import { workspaceIntegrationsRouter } from "./routers/workspaceIntegrations";
import { serviceRequestsRouter } from "./routers/serviceRequests";
import { saasRouter } from "./routers/saas";
import { aiAnalystsRouter } from "./routers/aiAnalysts";
import { ragRecommenderRouter } from "./routers/ragRecommender";
import { workspaceSharingRouter } from "./routers/workspaceSharing";
import { apiKeysRouter } from "./routers/apiKeys";
import { lmsRouter } from "./routers/lms";
import { complianceRouter } from "./routers/compliance";
import { complianceWorkspaceRouter } from "./routers/complianceWorkspace";
import { customDashboardRouter } from "./routers/customDashboard";
import { entityGraphRouter } from "./routers/entityGraph";
import { kycAmlRouter } from "./routers/kycAml";
import { hrInvestigationsRouter } from "./routers/hrInvestigations";
import { investigationCaseFilesRouter } from "./routers/investigationCaseFiles";
import { aiWritingRouter } from "./routers/aiWriting";
import { sectionArchiveRouter } from "./routers/sectionArchive";
import { complianceVaultRouter } from "./routers/complianceVault";
import { complianceOnboardingRouter } from "./routers/complianceOnboarding";
import { teamUpdatesRouter } from "./routers/teamUpdates";
import { sarGeneratorRouter } from "./routers/sarGenerator";
import { auditFrameworksRouter } from "./routers/auditFrameworks";
import { financialInvestigationsRouter } from "./routers/financialInvestigations";
import { siemEventsRouter } from "./routers/siemEvents";
import { iamRouter } from "./routers/iam";
import { jmlRouter } from "./routers/jml";
import { helpCentreRouter } from "./routers/helpCentre";
import { icpRouter } from "./routers/icp";
import { analystScheduleRouter } from "./routers/analystSchedule";
import { getSessionCookieOptions } from "./_core/cookies";
import { caseWorkflowRouter } from "./routers/caseWorkflow";
import { scorecardMetricsRouter } from "./routers/scorecardMetrics";
import { watchlistScannerRouter } from "./routers/watchlistScanner";
import { supplyChainRouter } from "./routers/supplyChain";
import { backgroundInvestigationsRouter } from "./routers/backgroundInvestigations";
import { teamAnalyticsRouter } from "./routers/teamAnalytics";
import { attestationRouter } from "./routers/attestation";
import { aiGovernanceRouter } from "./routers/aiGovernance";
import { gdprGatingRouter } from "./routers/gdprGating";
import { execIntelRouter } from "./routers/execIntel";
import { securityInvestigatorRouter } from "./routers/securityInvestigator";
import { translationRouter } from "./routers/translation";
import { aiTimelineRouter } from "./routers/aiTimeline";
import { platformAssistantRouter } from "./routers/platformAssistant";
import { globalSearchRouter } from "./routers/globalSearch";
import { reportExportRouter } from "./routers/reportExport";
import { detectionEngineRouter } from "./routers/detectionEngine";
import { osintSearchRouter } from "./routers/osintSearch";
import { threatIntelRouter } from "./routers/threatIntel";
import { weeklyRecapRouter } from "./routers/weeklyRecap";
import { inquiriesRouter } from "./routers/inquiries";
import { whitepaperRouter } from "./routers/whitepaper";
import { demoBookingRouter } from "./routers/demoBooking";
import { regionsRouter } from "./routers/regions";
import { sanctionsScreeningRouter } from "./routers/sanctionsScreening";
import { corporateRegistryRouter } from "./routers/corporateRegistry";
import { digitalFootprintRouter } from "./routers/digitalFootprint";
import { irPlaybooksRouter } from "./routers/irPlaybooks";
import { caseToReportRouter } from "./routers/caseToReport";
import { templateManagerRouter } from "./routers/templateManager";
import { trainingPlanRouter } from "./routers/trainingPlan";
import { trainingQuizRouter } from "./routers/trainingQuiz";
import { projectsRouter } from "./routers/projects";
import { domainManagementRouter } from "./routers/domainManagement";
import { mcpSecurityRouter } from "./routers/mcpSecurity";
import { cybersecSkillsRouter } from "./routers/cybersecSkills";
import { osintToolRegistryRouter } from "./routers/osintToolRegistry";
import { caseEvidenceRouter } from "./routers/caseEvidence";
import { agenticInvestigationRouter } from "./routers/agenticInvestigation";
import { dashboardPresetsRouter } from "./routers/dashboardPresets";
import { onboardingWizardRouter } from "./routers/onboardingWizard";
import { monitoringGroupsRouter } from "./routers/monitoringGroups";
import { notificationCenterRouter } from "./routers/notificationCenter";
import { userPreferencesRouter } from "./routers/userPreferences";
import { xyopsRouter } from "./routers/xyopsRouter";
import { publicApisRouter } from "./routers/publicApis";
import { playbooksRouter } from "./routers/playbooks";
import { geoLayersRouter } from "./routers/geoLayers";
import { escalationRulesRouter } from "./routers/escalationRules";
import { geoAlertZonesRouter } from "./routers/geoAlertZones";
import { aiDisciplineRouter } from "./routers/aiDiscipline";
import { opsHealthRouter } from "./routers/opsHealth";
import { stripeRouter } from "./stripeIntegration";
import { dataExportRouter } from "./routers/dataExport";
import { sopRecommendationsRouter } from "./routers/sopRecommendations";
import { ENV } from "./_core/env";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { logLogout, logSoftDelete, logRestore } from "./siemLogger";
import { invokeLLM } from "./_core/llm";
import { notifyOwner } from "./_core/notification";
import { sendEmailNotification, buildSopReviewEmail, buildSopApprovedEmail, buildSopRejectedEmail } from "./emailNotifications";
import { rawQuery, rawExecute } from "./rawDb";
import { getModuleStatus, getCachedOrgConfig, setCachedOrgConfig, type OrgPlatformConfig } from "./moduleGating";
import { getDb } from "./db";
import {
  cases, sops, monitoringSearches, escalations,
  tdTasks, tdQcStatus, tdPto, tdHours,
  trainees, traineeProgress,
  reports, scorecardMetrics, scorecardTargets,
  orpProfiles,
  irReports, ddrsReports, raReports,
  poiProfiles, poiCitations, watchlist, monitoringAuditLog,
  monitoringCategories, monitoringAlerts,
  reportExports, users, demoLeads, trainingModuleProgress
} from "../drizzle/schema";
import { eq, like, or, desc, and, isNull, sql } from "drizzle-orm";
import { softDelete as doSoftDelete, restoreDeleted as doRestoreDeleted } from "./softDelete";
import { z } from "zod";
import { nanoid } from "nanoid";
import { logger } from "./logger";

// ─── Demo Lead Router ────────────────────────────────────────────────────────────────────────────────
const demoRouter = router({
  /** Submit a demo access request (public — no auth required) */
  submitLead: publicProcedure
    .input(z.object({
      name: z.string().min(1).max(256),
      email: z.string().email().max(320),
      organisation: z.string().max(256).optional(),
      teamSize: z.string().max(64).optional(),
      message: z.string().max(2000).optional(),
      source: z.string().max(128).optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
      await db.insert(demoLeads).values({
        name: input.name,
        email: input.email,
        organisation: input.organisation ?? null,
        teamSize: input.teamSize ?? null,
        message: input.message ?? null,
        source: input.source ?? 'demo_page',
        status: 'new',
      });
      // Notify owner
      await notifyOwner({
        title: `🌟 New Demo Request — ${input.name}`,
        content: `**Name:** ${input.name}\n**Email:** ${input.email}\n**Org:** ${input.organisation ?? 'N/A'}\n**Team size:** ${input.teamSize ?? 'N/A'}\n**Message:** ${input.message ?? 'None'}\n**Source:** ${input.source ?? 'demo_page'}`,
      });
      return { success: true };
    }),

  /** List all demo leads (admin only) */
  listLeads: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN' });
    const db = await getDb();
    if (!db) return [];
    return db.select().from(demoLeads).orderBy(desc(demoLeads.createdAt));
  }),

  /** Update lead status (admin only) */
  updateLeadStatus: protectedProcedure
    .input(z.object({ id: z.number(), status: z.enum(['new', 'contacted', 'converted', 'closed']) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN' });
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      await db.update(demoLeads).set({ status: input.status }).where(eq(demoLeads.id, input.id));
      return { success: true };
    }),
});

export const appRouter = router({
  icp: icpRouter,
  siemEvents: siemEventsRouter,
  iam: iamRouter,
  jml: jmlRouter,
  helpCentre: helpCentreRouter,
  platformAssistant: platformAssistantRouter,
  globalSearch: globalSearchRouter,
  reportExport: reportExportRouter,
  sanctionsScreening: sanctionsScreeningRouter,
  corporateRegistry: corporateRegistryRouter,
  digitalFootprint: digitalFootprintRouter,
  irPlaybooks: irPlaybooksRouter,
  caseToReport: caseToReportRouter,
  templateManager: templateManagerRouter,
  trainingPlan: trainingPlanRouter,
  trainingQuiz: trainingQuizRouter,
  ragRecommender: ragRecommenderRouter,
  weeklyRecap: weeklyRecapRouter,
  inquiries: inquiriesRouter,
  whitepaper: whitepaperRouter,
  demoBooking: demoBookingRouter,
  regions: regionsRouter,
  system: systemRouter,
  apiKeys: apiKeysRouter,
  demo: demoRouter,
  projects: projectsRouter,
  domainManagement: domainManagementRouter,
  mcpSecurity: mcpSecurityRouter,
  cybersecSkills: cybersecSkillsRouter,
  osintToolRegistry: osintToolRegistryRouter,
  caseEvidence: caseEvidenceRouter,
  agenticInvestigation: agenticInvestigationRouter,
  dashboardPresets: dashboardPresetsRouter,
  onboardingWizard: onboardingWizardRouter,
  monitoringGroups: monitoringGroupsRouter,
  geoLayers: geoLayersRouter,
  escalationRules: escalationRulesRouter,
  geoAlertZones: geoAlertZonesRouter,
  aiDiscipline: aiDisciplineRouter,
  opsHealth: opsHealthRouter,
  worldMonitor: worldMonitorRouter,
  // ── Admin: user management ─────────────────────────────────────────────────
  admin: router({
    // ── Report Scheduling ─────────────────────────────────────────────────────
    getReportScheduleConfig: protectedProcedure.query(async ({ ctx }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN' });
      const rows = await rawQuery<any>('SELECT * FROM report_schedule_config ORDER BY reportType');
      return rows as Array<{ id: string; reportType: 'weekly' | 'monthly'; enabled: number; recipients: string; sendTime: string; createdAt: number; updatedAt: number }>;
    }),
    updateReportScheduleConfig: protectedProcedure
      .input(z.object({
        reportType: z.enum(['weekly', 'monthly']),
        enabled: z.boolean(),
        recipients: z.string().max(2000),
        sendTime: z.string().max(10).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN' });
        const now = Date.now();
        await rawExecute(
          'UPDATE report_schedule_config SET enabled = ?, recipients = ?, sendTime = ?, updatedAt = ? WHERE reportType = ?',
          [input.enabled ? 1 : 0, input.recipients, input.sendTime ?? '08:00', now, input.reportType]
        );
        return { success: true };
      }),
    triggerReportNow: protectedProcedure
      .input(z.object({ reportType: z.enum(['weekly', 'monthly']) }))
      .mutation(async ({ ctx, input }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN' });
        if (input.reportType === 'weekly') {
          const { sendScheduledWeeklyReport } = await import('./performanceReportScheduler.js');
          const result = await sendScheduledWeeklyReport();
          return { sent: result.sent };
        } else {
          const { sendScheduledMonthlyReport } = await import('./performanceReportScheduler.js');
          const result = await sendScheduledMonthlyReport();
          return { sent: result.sent, month: (result as any).month };
        }
      }),
    listUsers: protectedProcedure.query(async ({ ctx }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) {
        return [];
      }
      const db = await getDb();
      if (!db) return [];
      const allUsers = await db
        .select({ id: users.id, name: users.name, email: users.email, role: users.role, openId: users.openId, createdAt: users.createdAt, lastSignedIn: users.lastSignedIn })
        .from(users)
        .orderBy(desc(users.lastSignedIn));
      return allUsers;
    }),
    updateUserRole: protectedProcedure
      .input(z.object({
        userId: z.number(),
        role: z.enum(['user', 'analyst', 'manager', 'admin', 'requester']),
      }))
      .mutation(async ({ ctx, input }) => {
        // Only admins can change roles; managers can promote to analyst/manager but not admin
        const callerRole = ctx.user.role ?? 'user';
        if (callerRole !== 'admin' && callerRole !== 'manager') {
          throw new TRPCError({ code: "FORBIDDEN", message: 'Insufficient permissions' });
        }
        if (callerRole === 'manager' && input.role === 'admin') {
          throw new TRPCError({ code: "FORBIDDEN", message: 'Managers cannot grant admin role' });
        }
        // Prevent self-demotion
        if (ctx.user.id === input.userId && input.role !== 'admin') {
          throw new TRPCError({ code: "FORBIDDEN", message: 'Cannot change your own role' });
        }
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.update(users).set({ role: input.role }).where(eq(users.id, input.userId));
        return { success: true };
      }),
  }),
  auth: router({
    me: publicProcedure.query(opts => {
      if (!opts.ctx.user) return null;
      // Strip sensitive fields before sending to client
      const { passwordHash, ...safeUser } = opts.ctx.user;
      return safeUser;
    }),
    /** Returns server-side auth configuration flags for the frontend. */
    config: publicProcedure.query(() => ({
      localAuthEnabled: ENV.localAuthEnabled,
      oauthEnabled: false, // SSO disabled — local auth only
      allowRegistration: ENV.allowRegistration,
      moduleStatus: getModuleStatus(),
      orgConfig: getCachedOrgConfig() as OrgPlatformConfig | null,
    })),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      // SIEM: log logout event
      if (ctx.user) {
        logLogout({
          actor_id: (ctx.user as any).openId ?? (ctx.user as any).id ?? 'unknown',
          actor_name: (ctx.user as any).name ?? undefined,
          actor_role: (ctx.user as any).role ?? undefined,
          ip_address: ctx.req.ip ?? ctx.req.socket?.remoteAddress ?? undefined,
        }).catch(() => {});
      }
      return { success: true } as const;
    }),
  }),

  // ─── TOOL 1: SOP BOT ────────────────────────────────────────────────────────
  sop: router({
    list: protectedProcedure
      .input(z.object({ search: z.string().max(1024).optional(), category: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        if (input.search) {
          return db.select().from(sops).where(
            and(
              isNull(sops.deletedAt),
              or(
                like(sops.title, `%${input.search}%`),
                like(sops.content, `%${input.search}%`),
                like(sops.tags, `%${input.search}%`)
              )
            )
          ).orderBy(desc(sops.updatedAt));
        }
        if (input.category) {
          return db.select().from(sops).where(and(isNull(sops.deletedAt), eq(sops.category, input.category))).orderBy(desc(sops.updatedAt));
        }
        return db.select().from(sops).where(isNull(sops.deletedAt)).orderBy(desc(sops.updatedAt));
      }),
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1),
        category: z.string().max(1024).optional(),
        content: z.string().max(100000).optional(),
        tags: z.string().max(1024).optional(),
        driveUrl: z.string().max(1024).optional(),
        version: z.string().max(1024).optional(),
        owner: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(sops).values(input);
        // Notify owner of new SOP creation
        notifyOwner({
          title: `SOP Created: ${input.title}`,
          content: `A new SOP has been created.\n\nTitle: ${input.title}\nCategory: ${input.category ?? "General"}\nCreated by: ${ctx.user.name ?? "Unknown"}\nTags: ${input.tags ?? "none"}`,
        }).catch(() => {});
        return { success: true };
      }),
    update: protectedProcedure
      .input(z.object({ id: z.number(), title: z.string().max(512).optional(), category: z.string().max(1024).optional(), content: z.string().max(100000).optional(), tags: z.string().max(1024).optional(), driveUrl: z.string().max(1024).optional(), version: z.string().max(1024).optional(), owner: z.string().max(1024).optional(), changeNote: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, changeNote, ...rest } = input;
        // Snapshot current version before overwriting
        const [current] = await db.select().from(sops).where(eq(sops.id, id));
        if (current) {
          await rawExecute(
            `INSERT INTO sop_versions (sop_id, version, title, content, tags, drive_url, owner, edited_by_id, edited_by_name, change_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, current.version ?? null, current.title, current.content ?? null, current.tags ?? null, current.driveUrl ?? null, current.owner ?? null, ctx.user.id, ctx.user.name, changeNote ?? null, Date.now()]
          );
        }
        await db.update(sops).set({ ...rest, updatedAt: new Date() }).where(eq(sops.id, id));
        // Notify owner of SOP update
        const changedFields = Object.keys(rest).filter(k => (rest as any)[k] !== undefined);
        notifyOwner({
          title: `SOP Updated: ${current?.title ?? `SOP #${id}`}`,
          content: `An SOP has been updated.\n\nSOP: ${current?.title ?? `#${id}`}\nFields changed: ${changedFields.join(", ")}\nUpdated by: ${ctx.user.name ?? "Unknown"}${changeNote ? `\nChange note: ${changeNote}` : ""}`,
        }).catch(() => {});
        return { success: true };
      }),
    getVersionHistory: protectedProcedure
      .input(z.object({ sopId: z.number() }))
      .query(async ({ input }) => {
        const rows = await rawQuery(
          `SELECT * FROM sop_versions WHERE sop_id = ? ORDER BY created_at DESC LIMIT 20`,
          [input.sopId]
        );
        return rows as Array<{ id: number; sop_id: number; version: string | null; title: string; content: string | null; edited_by_name: string | null; change_note: string | null; created_at: number }>;
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        // Fetch title before deletion for notification
        const [sopToDelete] = await db.select({ title: sops.title }).from(sops).where(eq(sops.id, input.id));
        await doSoftDelete(db, sops, eq(sops.id, input.id));
        logSoftDelete({ actor_id: String(ctx.user.id), actor_name: ctx.user.name ?? undefined, actor_role: ctx.user.role ?? undefined, resource: `sops/${input.id}`, record_id: input.id, table_name: 'sops' }).catch(() => {});
        // Notify owner of SOP deletion
        notifyOwner({
          title: `SOP Deleted: ${sopToDelete?.title ?? `SOP #${input.id}`}`,
          content: `An SOP has been soft-deleted.\n\nSOP: ${sopToDelete?.title ?? `#${input.id}`}\nDeleted by: ${ctx.user.name ?? "Unknown"}\nTime: ${new Date().toISOString()}`,
        }).catch(() => {});
        return { success: true };
      }),
    listDeleted: protectedProcedure.query(async ({ ctx }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
      const db = await getDb(); if (!db) return [];
      return db.select().from(sops).where(sql`${sops.deletedAt} IS NOT NULL`).orderBy(desc(sops.deletedAt)).limit(100);
    }),
    restore: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
        const db = await getDb(); if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        await doRestoreDeleted(db, sops, eq(sops.id, input.id));
        logRestore({ actor_id: String(ctx.user.id), actor_name: ctx.user.name ?? undefined, actor_role: ctx.user.role ?? undefined, resource: `sops/${input.id}`, record_id: input.id, table_name: 'sops' }).catch(() => {});
        return { success: true };
      }),
    askAI: protectedProcedure
      .input(z.object({ question: z.string().max(1024), context: z.string().optional() }))
      .mutation(async ({ input }) => {
        // Pull full SOP content from database for richer context
        const db = await getDb();
        let sopContext = input.context ?? "";
        if (db) {
          try {
            const allSops = await db.select().from(sops).where(isNull(sops.deletedAt));
            const queryLower = input.question.toLowerCase();
            const terms = queryLower.split(/\s+/).filter(t => t.length > 2);
            const scored = allSops.map(s => {
              const titleText = (s.title ?? "").toLowerCase();
              const bodyText = `${s.content ?? ""} ${s.category ?? ""} ${(s as any).toolKey ?? ""}`.toLowerCase();
              let score = 0;
              for (const t of terms) {
                if (titleText.includes(t)) score += 3;
                if (bodyText.includes(t)) score += 1;
              }
              return { ...s, score };
            }).filter(s => s.score > 0).sort((a, b) => b.score - a.score);
            if (scored.length > 0) {
              sopContext = scored.slice(0, 3).map(s => {
                const typeLabel = (s as any).sopType === 'wi' ? 'Working Instruction' : 'SOP';
                return `## ${s.title} (${typeLabel})\nCategory: ${s.category ?? "General"}\n${(s.content ?? "").substring(0, 3000)}`;
              }).join("\n---\n");
            }
          } catch { /* fallback to provided context */ }
        }
        const response = await invokeLLM({
          messages: [
            { role: "system", content: `You are the Operations SOP Bot. You help team members find and understand standard operating procedures and working instructions. Answer concisely and accurately based on the provided SOP content. If you reference a procedure, cite the SOP title. Use British English.\n\nAvailable SOPs:\n${sopContext || "No directly relevant SOPs found."}` },
            { role: "user", content: input.question },
          ],
        });
        return { answer: response.choices[0]?.message?.content ?? "No response" };
      }),

    // ─── AGENTIC AI: Multi-step SOP Resolver ──────────────────────────────
    aiResolveQuery: protectedProcedure
      .input(z.object({
        question: z.string().max(1024),
        conversationHistory: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })).optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        // Step 1: Extract key terms from the question
        const keyTermsResp = await invokeLLM({
          messages: [
            { role: "system", content: "Extract 3-5 key search terms from this question that would help find relevant SOPs. Reply with JSON: { terms: string[] }" },
            { role: "user", content: input.question },
          ],
          response_format: { type: "json_schema", json_schema: { name: "terms", strict: true, schema: { type: "object", properties: { terms: { type: "array", items: { type: "string" } } }, required: ["terms"], additionalProperties: false } } },
        });
        const { terms } = JSON.parse(String(keyTermsResp.choices?.[0]?.message?.content ?? '{"terms":[]}'));
        // Step 2: Search SOPs for each term
        const allSops = await db.select().from(sops);
        const relevantSops: typeof allSops = [];
        for (const sop of allSops) {
          const text = `${sop.title} ${sop.content ?? ""} ${sop.tags ?? ""}`.toLowerCase();
          const matches = (terms as string[]).filter((t: string) => text.includes(t.toLowerCase()));
          if (matches.length > 0) relevantSops.push(sop);
        }
        // Step 3: Build context from relevant SOPs
        const sopContext = relevantSops.slice(0, 5).map(s =>
          `## ${s.title}\nCategory: ${s.category ?? "General"}\n${s.content ?? "No content available"}\n`
        ).join("\n---\n");
        // Step 4: Generate comprehensive answer with conversation history
        const messages: any[] = [
          { role: "system", content: `You are an expert Operations SOP Bot with deep knowledge of security operations procedures. You provide accurate, step-by-step guidance based on official SOPs. You can ask clarifying questions if needed. Always cite which SOP you're referencing.\n\nAvailable SOPs:\n${sopContext || "No directly relevant SOPs found. Answer based on general security operations best practices."}` },
        ];
        if (input.conversationHistory) {
          messages.push(...input.conversationHistory);
        }
        messages.push({ role: "user", content: input.question });
        const resp = await invokeLLM({ messages });
        return {
          answer: String(resp.choices?.[0]?.message?.content ?? ""),
          sopCount: relevantSops.length,
          referencedSops: relevantSops.slice(0, 5).map(s => ({ id: s.id, title: s.title, category: s.category })),
          searchTerms: terms,
        };
      }),

    // ─── AGENTIC AI: SOP Gap Analyser ─────────────────────────────────────
    aiAnalyseGaps: protectedProcedure
      .mutation(async () => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const allSops = await db.select().from(sops);
        const sopList = allSops.map(s => `- ${s.title} (${s.category ?? "Uncategorised"}) — Last updated: ${s.updatedAt ? new Date(s.updatedAt).toLocaleDateString() : "Unknown"}`).join("\n");
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a security operations quality assurance specialist. Analyse the provided SOP library and identify: 1) Coverage gaps (common security operations areas without SOPs), 2) Potentially outdated SOPs (based on titles/categories), 3) Recommended new SOPs to create. Be specific and actionable." },
            { role: "user", content: `Current SOP Library (${allSops.length} documents):\n${sopList || "No SOPs found."}` },
          ],
        });
         return { analysis: String(resp.choices?.[0]?.message?.content ?? ""), sopCount: allSops.length };
      }),

    // ─── SOP APPROVAL WORKFLOW ───────────────────────────────────────────────
    submitForReview: protectedProcedure
      .input(z.object({ id: z.number(), portalUrl: z.string().url().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        // Fetch the SOP title
        const [sop] = await db.select({ title: sops.title }).from(sops).where(eq(sops.id, input.id)).limit(1);
        await db.update(sops).set({
          approvalStatus: 'in_review',
          submittedForReviewAt: new Date(),
        } as any).where(eq(sops.id, input.id));
        // Notify owner via in-app
        await notifyOwner({
          title: `📋 SOP Submitted for Review`,
          content: `SOP "${sop?.title ?? `ID ${input.id}`}" has been submitted for review by ${ctx.user.name ?? ctx.user.id}.`,
        });
        // Email all admin + manager users
        try {
          const admins = await rawQuery(
            `SELECT name, email FROM users WHERE role IN ('admin','manager') AND email IS NOT NULL AND email != ''`
          ) as Array<{ name: string; email: string }>;
          const portalUrl = input.portalUrl ?? process.env.PORTAL_URL ?? '';
          await Promise.allSettled(admins.map(admin =>
            sendEmailNotification(buildSopReviewEmail({
              sopTitle: sop?.title ?? `SOP #${input.id}`,
              sopId: input.id,
              submittedBy: ctx.user.name ?? String(ctx.user.id),
              adminName: admin.name,
              adminEmail: admin.email,
              portalUrl,
            }))
          ));
        } catch { /* non-blocking */ }
        return { success: true };
      }),

    approve: protectedProcedure
      .input(z.object({ id: z.number(), notes: z.string().max(2000).optional(), portalUrl: z.string().url().optional() }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        const [sop] = await db.select({ title: sops.title, owner: sops.owner }).from(sops).where(eq(sops.id, input.id)).limit(1);
        await db.update(sops).set({
          approvalStatus: 'approved',
          approvedBy: ctx.user.name ?? String(ctx.user.id),
          approvedAt: new Date(),
          reviewNotes: input.notes ?? null,
        } as any).where(eq(sops.id, input.id));
        await notifyOwner({
          title: `✅ SOP Approved`,
          content: `SOP "${sop?.title ?? `ID ${input.id}`}" was approved by ${ctx.user.name ?? ctx.user.id}.${input.notes ? ` Notes: ${input.notes}` : ''}`,
        });
        // Email the SOP owner if they have an account
        try {
          if (sop?.owner) {
            const [author] = await rawQuery(
              `SELECT name, email FROM users WHERE (name=? OR email=?) AND email IS NOT NULL LIMIT 1`,
              [sop.owner, sop.owner]
            ) as Array<{ name: string; email: string }>;
            if (author?.email) {
              await sendEmailNotification(buildSopApprovedEmail({
                sopTitle: sop.title ?? `SOP #${input.id}`,
                sopId: input.id,
                approvedBy: ctx.user.name ?? String(ctx.user.id),
                authorEmail: author.email,
                authorName: author.name,
                notes: input.notes,
                portalUrl: input.portalUrl ?? process.env.PORTAL_URL ?? '',
              }));
            }
          }
        } catch { /* non-blocking */ }
        return { success: true };
      }),

    reject: protectedProcedure
      .input(z.object({ id: z.number(), notes: z.string().max(2000), portalUrl: z.string().url().optional() }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        const [sop] = await db.select({ title: sops.title, owner: sops.owner }).from(sops).where(eq(sops.id, input.id)).limit(1);
        await db.update(sops).set({
          approvalStatus: 'rejected',
          reviewedBy: ctx.user.name ?? String(ctx.user.id),
          reviewNotes: input.notes,
        } as any).where(eq(sops.id, input.id));
        await notifyOwner({
          title: `❌ SOP Rejected`,
          content: `SOP "${sop?.title ?? `ID ${input.id}`}" was rejected by ${ctx.user.name ?? ctx.user.id}. Reason: ${input.notes}`,
        });
        // Email the SOP owner
        try {
          if (sop?.owner) {
            const [author] = await rawQuery(
              `SELECT name, email FROM users WHERE (name=? OR email=?) AND email IS NOT NULL LIMIT 1`,
              [sop.owner, sop.owner]
            ) as Array<{ name: string; email: string }>;
            if (author?.email) {
              await sendEmailNotification(buildSopRejectedEmail({
                sopTitle: sop.title ?? `SOP #${input.id}`,
                sopId: input.id,
                rejectedBy: ctx.user.name ?? String(ctx.user.id),
                authorEmail: author.email,
                authorName: author.name,
                notes: input.notes,
                portalUrl: input.portalUrl ?? process.env.PORTAL_URL ?? '',
              }));
            }
          }
        } catch { /* non-blocking */ }
        return { success: true };
      }),

    /** Set or clear the expiry date on a SOP */
    setExpiry: protectedProcedure
      .input(z.object({ id: z.number(), expiresAt: z.number().nullable() }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN' });
        await rawQuery(
          `UPDATE sops SET expires_at = ? WHERE id = ?`,
          [input.expiresAt, input.id]
        );
        return { success: true };
      }),

    /** List SOPs expiring within the next N days */
    getExpiring: protectedProcedure
      .input(z.object({ days: z.number().min(1).max(365).optional() }))
      .query(async ({ input, ctx }) => {
        const days = input.days ?? 30;
        const cutoff = Date.now() + days * 86400000;
        return rawQuery(
          `SELECT id, title, owner, approval_status, expires_at, tenant_id
           FROM sops
           WHERE expires_at IS NOT NULL AND expires_at <= ? AND expires_at >= ? AND deleted_at IS NULL
           ORDER BY expires_at ASC`,
          [cutoff, Date.now()]
        ) as Promise<Array<{ id: number; title: string; owner: string; approval_status: string; expires_at: number; tenant_id: string }>>;
      }),

    /**
     * Manually trigger the SOP expiry digest (admin only).
     * The same function runs automatically every Monday 08:00 UTC.
     */
    sendExpiryDigest: protectedProcedure.mutation(async ({ ctx }) => {
      if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
      const { sendSopExpiryDigest } = await import('./sopExpiryDigest.js');
      return sendSopExpiryDigest();
    }),

    /** Get the SOP review schedule — upcoming reviews grouped by month */
    getReviewSchedule: protectedProcedure
      .input(z.object({ months: z.number().min(1).max(24).optional() }))
      .query(async ({ input }) => {
        const months = input.months ?? 12;
        const cutoff = new Date();
        cutoff.setMonth(cutoff.getMonth() + months);
        const rows = await rawQuery(
          `SELECT id, title, category, toolKey, owner, version, reviewCycle, nextReviewDate, reviewedBy, reviewNotes, reviewAssignedTo, reviewAssignedAt
           FROM sops
           WHERE deletedAt IS NULL AND nextReviewDate IS NOT NULL AND nextReviewDate <= ?
           ORDER BY nextReviewDate ASC`,
          [cutoff]
        ) as Array<{ id: number; title: string; category: string; toolKey: string; owner: string; version: string; reviewCycle: string; nextReviewDate: string; reviewedBy: string | null; reviewNotes: string | null; reviewAssignedTo: string | null; reviewAssignedAt: string | null }>;
        return rows;
      }),

    /** Update review date after a review is completed */
    completeReview: protectedProcedure
      .input(z.object({ id: z.number(), notes: z.string().max(2000).optional() }))
      .mutation(async ({ input, ctx }) => {
        const isAdminOrManager = ['admin', 'manager'].includes(ctx.user.role ?? '');
        // Also allow the user who has been delegated this review
        if (!isAdminOrManager) {
          const db2 = await getDb();
          if (db2) {
            const [sop] = await db2.select({ reviewAssignedTo: sops.reviewAssignedTo }).from(sops).where(eq(sops.id, input.id));
            const isDelegated = sop?.reviewAssignedTo && sop.reviewAssignedTo.toLowerCase() === (ctx.user.name ?? '').toLowerCase();
            if (!isDelegated) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
          } else {
            throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
          }
        }
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        // Get current review cycle to calculate next date
        const [current] = await db.select({ reviewCycle: sops.reviewCycle, nextReviewDate: sops.nextReviewDate }).from(sops).where(eq(sops.id, input.id));
        const cycle = current?.reviewCycle ?? 'quarterly';
        const monthsToAdd = cycle === 'annual' ? 12 : cycle === 'semi-annual' ? 6 : 3;
        const nextDate = new Date();
        nextDate.setMonth(nextDate.getMonth() + monthsToAdd);
        await rawQuery(
          `UPDATE sops SET nextReviewDate = ?, reviewNotes = ?, reviewedBy = ? WHERE id = ?`,
          [nextDate, input.notes ?? null, ctx.user.name ?? String(ctx.user.id), input.id]
        );
        // Log version snapshot
        await rawQuery(
          `INSERT INTO sop_versions (sop_id, version, title, content, edited_by_id, edited_by_name, change_note, created_at) SELECT id, version, title, content, ?, ?, ?, ? FROM sops WHERE id = ?`,
          [ctx.user.id, ctx.user.name ?? String(ctx.user.id), `Review completed. Next review: ${nextDate.toISOString().split('T')[0]}. ${input.notes ?? ''}`, Date.now(), input.id]
        );
        return { success: true, nextReviewDate: nextDate.toISOString() };
      }),

    /** Get SOPs linked to training modules — shows which SOPs have training coverage */
    getTrainingLinks: protectedProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      const allSops = await db.select({
        id: sops.id,
        title: sops.title,
        category: sops.category,
        toolKey: sops.toolKey,
        sopType: sops.sopType,
        estimatedMinutes: sops.estimatedMinutes,
      }).from(sops).where(isNull(sops.deletedAt));

      // Check which toolKeys have training plans
      const plans = await rawQuery(
        `SELECT selectedTools FROM training_plans WHERE status != 'cancelled'`
      ) as Array<{ selectedTools: string | string[] }>;
      const trainedToolKeys = new Set<string>();
      for (const p of plans) {
        const tools = typeof p.selectedTools === 'string' ? JSON.parse(p.selectedTools) : p.selectedTools;
        if (Array.isArray(tools)) tools.forEach((t: string) => trainedToolKeys.add(t));
      }

      // Check which SOPs have quizzes
      const quizzes = await rawQuery(
        `SELECT DISTINCT sopId FROM training_quizzes WHERE status = 'active'`
      ) as Array<{ sopId: number }>;
      const quizzedSopIds = new Set(quizzes.map(q => q.sopId));

      return allSops.map(s => ({
        ...s,
        hasTrainingPlan: trainedToolKeys.has(s.toolKey ?? ''),
        hasQuiz: quizzedSopIds.has(s.id),
        trainingCoverage: (trainedToolKeys.has(s.toolKey ?? '') ? 1 : 0) + (quizzedSopIds.has(s.id) ? 1 : 0),
      }));
    }),

    /** Generate quarterly SOP review report — summary of reviews completed/missed per quarter */
    generateQuarterlyReport: protectedProcedure
      .input(z.object({
        quarter: z.enum(['Q1', 'Q2', 'Q3', 'Q4']),
        year: z.number().min(2024).max(2030),
        exportToGoogleDocs: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
        // Calculate quarter date range
        const qMap: Record<string, [number, number]> = { Q1: [0, 2], Q2: [3, 5], Q3: [6, 8], Q4: [9, 11] };
        const [startMonth, endMonth] = qMap[input.quarter];
        const startDate = new Date(input.year, startMonth, 1);
        const endDate = new Date(input.year, endMonth + 1, 0, 23, 59, 59);

        // Get all SOPs with review dates in this quarter
        const allSops = await rawQuery(
          `SELECT id, title, category, toolKey, owner, version, reviewCycle, nextReviewDate, reviewedBy, reviewNotes
           FROM sops WHERE deletedAt IS NULL AND nextReviewDate IS NOT NULL
           ORDER BY category, title`,
          []
        ) as Array<{ id: number; title: string; category: string; toolKey: string; owner: string; version: string; reviewCycle: string; nextReviewDate: string; reviewedBy: string | null; reviewNotes: string | null }>;

        // Get version history for reviews completed in this quarter
        const reviewVersions = await rawQuery(
          `SELECT sop_id, version, edited_by_name, change_note, created_at
           FROM sop_versions
           WHERE change_note LIKE '%Review completed%' AND created_at >= ? AND created_at <= ?
           ORDER BY created_at DESC`,
          [startDate.getTime(), endDate.getTime()]
        ) as Array<{ sop_id: number; version: string; edited_by_name: string; change_note: string; created_at: number }>;

        const completedIds = new Set(reviewVersions.map(v => v.sop_id));

        // Categorise SOPs
        const dueThisQuarter = allSops.filter(s => {
          const d = new Date(s.nextReviewDate);
          // If review was completed, the nextReviewDate moved forward — check version history
          return completedIds.has(s.id) || (d >= startDate && d <= endDate);
        });

        const completed = dueThisQuarter.filter(s => completedIds.has(s.id));
        const missed = dueThisQuarter.filter(s => !completedIds.has(s.id) && new Date(s.nextReviewDate) < new Date());
        const upcoming = dueThisQuarter.filter(s => !completedIds.has(s.id) && new Date(s.nextReviewDate) >= new Date());

        // Get training coverage
        const plans = await rawQuery(
          `SELECT selectedTools FROM training_plans WHERE status != 'cancelled'`
        ) as Array<{ selectedTools: string | string[] }>;
        const trainedToolKeys = new Set<string>();
        for (const p of plans) {
          const tools = typeof p.selectedTools === 'string' ? JSON.parse(p.selectedTools) : p.selectedTools;
          if (Array.isArray(tools)) tools.forEach((t: string) => trainedToolKeys.add(t));
        }

        // Build category breakdown
        const categoryMap = new Map<string, { total: number; completed: number; missed: number; upcoming: number; trained: number }>();
        for (const s of allSops) {
          const cat = s.category || 'Uncategorised';
          if (!categoryMap.has(cat)) categoryMap.set(cat, { total: 0, completed: 0, missed: 0, upcoming: 0, trained: 0 });
          const entry = categoryMap.get(cat)!;
          entry.total++;
          if (completedIds.has(s.id)) entry.completed++;
          if (missed.some(m => m.id === s.id)) entry.missed++;
          if (upcoming.some(u => u.id === s.id)) entry.upcoming++;
          if (trainedToolKeys.has(s.toolKey ?? '')) entry.trained++;
        }

        const categories = [...categoryMap.entries()].map(([name, stats]) => ({
          name,
          ...stats,
          trainingCoverage: stats.total > 0 ? Math.round((stats.trained / stats.total) * 100) : 0,
        })).sort((a, b) => b.total - a.total);

        const report = {
          quarter: input.quarter,
          year: input.year,
          generatedAt: new Date().toISOString(),
          generatedBy: ctx.user.name ?? String(ctx.user.id),
          summary: {
            totalSops: allSops.length,
            dueThisQuarter: dueThisQuarter.length,
            completed: completed.length,
            missed: missed.length,
            upcoming: upcoming.length,
            completionRate: dueThisQuarter.length > 0 ? Math.round((completed.length / dueThisQuarter.length) * 100) : 100,
            globalTrainingCoverage: allSops.length > 0 ? Math.round(([...trainedToolKeys].length / allSops.length) * 100) : 0,
          },
          categories,
          completedReviews: reviewVersions.map(v => {
            const sop = allSops.find(s => s.id === v.sop_id);
            return {
              sopId: v.sop_id,
              title: sop?.title ?? `SOP #${v.sop_id}`,
              category: sop?.category ?? 'Unknown',
              reviewedBy: v.edited_by_name,
              reviewedAt: new Date(v.created_at).toISOString(),
              notes: v.change_note,
            };
          }),
          missedReviews: missed.map(s => ({
            sopId: s.id,
            title: s.title,
            category: s.category,
            owner: s.owner,
            dueDate: s.nextReviewDate,
            daysPastDue: Math.floor((Date.now() - new Date(s.nextReviewDate).getTime()) / (1000 * 60 * 60 * 24)),
          })),
          upcomingReviews: upcoming.map(s => ({
            sopId: s.id,
            title: s.title,
            category: s.category,
            owner: s.owner,
            dueDate: s.nextReviewDate,
          })),
        };

        // Optionally export to Google Docs
        let googleDocsUrl: string | undefined;
        if (input.exportToGoogleDocs) {
          try {
            const { execSync } = await import('child_process');
            const reportJson = JSON.stringify(report);
            const result = execSync(
              `cd /home/ubuntu/team-portal-showcase && python3 scripts/export_quarterly_review.py '${reportJson.replace(/'/g, "'\\'")}'  2>&1`,
              { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }
            );
            const response = JSON.parse(result);
            googleDocsUrl = response.url;
            await rawQuery(
              `INSERT INTO report_exports (reportType, title, docsUrl, exportedBy, exportedByEmail) VALUES (?, ?, ?, ?, ?)`,
              ['quarterly_review', `${input.quarter} ${input.year} SOP Review Report`, googleDocsUrl, ctx.user.name ?? '', ctx.user.email ?? '']
            ).catch(() => {});
          } catch (e: any) {
            logger.error({ err: e.message }, '[QuarterlyReport] Google Docs export failed:');
          }
        }

        return { ...report, googleDocsUrl };
      }),

    /** Delegate SOP review to a specific analyst */
    delegateReview: protectedProcedure
      .input(z.object({
        sopId: z.number(),
        assigneeName: z.string().min(1).max(128),
      }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
        await rawExecute(
          `UPDATE sops SET reviewAssignedTo = ?, reviewAssignedAt = NOW() WHERE id = ? AND deletedAt IS NULL`,
          [input.assigneeName, input.sopId]
        );
        // Notify the assignee via owner notification + email
        try {
          const { notifyOwner } = await import('./_core/notification');
          const [sop] = await rawQuery(`SELECT title, category, nextReviewDate FROM sops WHERE id = ?`, [input.sopId]) as any[];
          await notifyOwner({
            title: `SOP Review Delegated: ${sop?.title || 'Unknown'}`,
            content: `${ctx.user.name || 'A manager'} has assigned the review of "${sop?.title}" to ${input.assigneeName}. Please complete the review before the next review date.`,
          });
          // Send email notification to the assignee
          const { buildSopDelegationEmail, sendEmailNotification } = await import('./emailNotifications');
          const users = await rawQuery<{ email: string; name: string }>(
            `SELECT email, name FROM users WHERE name = ? LIMIT 1`, [input.assigneeName]
          );
          if (users.length > 0 && users[0].email) {
            const origin = ctx.req?.headers?.origin || '';
            const emailPayload = buildSopDelegationEmail({
              sopTitle: sop?.title || 'Unknown',
              sopId: input.sopId,
              sopCategory: sop?.category || '',
              nextReviewDate: sop?.nextReviewDate || null,
              delegatedBy: ctx.user.name || 'A manager',
              assigneeName: users[0].name,
              assigneeEmail: users[0].email,
              portalUrl: origin,
            });
            await sendEmailNotification(emailPayload);
          }
        } catch (e) { /* notification is best-effort */ }
        return { success: true, assignedTo: input.assigneeName };
      }),

    /** Bulk delegate reviews by category */
    bulkDelegateReviews: protectedProcedure
      .input(z.object({
        category: z.string().min(1),
        assigneeName: z.string().min(1).max(128),
      }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
        const result = await rawExecute(
          `UPDATE sops SET reviewAssignedTo = ?, reviewAssignedAt = NOW() WHERE category = ? AND deletedAt IS NULL AND nextReviewDate IS NOT NULL`,
          [input.assigneeName, input.category]
        );
        // Send email notification for bulk delegation
        try {
          const { buildBulkDelegationEmail, sendEmailNotification } = await import('./emailNotifications');
          const users = await rawQuery<{ email: string; name: string }>(
            `SELECT email, name FROM users WHERE name = ? LIMIT 1`, [input.assigneeName]
          );
          if (users.length > 0 && users[0].email) {
            const sopRows = await rawQuery<{ title: string }>(
              `SELECT title FROM sops WHERE category = ? AND deletedAt IS NULL AND nextReviewDate IS NOT NULL AND reviewAssignedTo = ?`,
              [input.category, input.assigneeName]
            );
            const origin = ctx.req?.headers?.origin || '';
            const emailPayload = buildBulkDelegationEmail({
              category: input.category,
              sopCount: result.affectedRows || sopRows.length,
              delegatedBy: ctx.user.name || 'A manager',
              assigneeName: users[0].name,
              assigneeEmail: users[0].email,
              portalUrl: origin,
              sopTitles: sopRows.map(s => s.title),
            });
            await sendEmailNotification(emailPayload);
          }
        } catch (e) { /* email notification is best-effort */ }
        return { success: true, assignedTo: input.assigneeName, count: result.affectedRows || 0 };
      }),

    /** Remove delegation from an SOP */
    removeDelegation: protectedProcedure
      .input(z.object({ sopId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
        await rawExecute(
          `UPDATE sops SET reviewAssignedTo = NULL, reviewAssignedAt = NULL WHERE id = ?`,
          [input.sopId]
        );
        return { success: true };
      }),

    /** Get delegation summary — who is assigned to review what */
    getDelegationSummary: protectedProcedure.query(async () => {
      const delegations = await rawQuery(
        `SELECT id, title, category, owner, nextReviewDate, reviewCycle, reviewAssignedTo, reviewAssignedAt, reviewedBy
         FROM sops WHERE deletedAt IS NULL AND reviewAssignedTo IS NOT NULL
         ORDER BY reviewAssignedTo, nextReviewDate`,
        []
      ) as any[];
      // Group by assignee
      const byAssignee = new Map<string, any[]>();
      for (const d of delegations) {
        const key = d.reviewAssignedTo;
        if (!byAssignee.has(key)) byAssignee.set(key, []);
        byAssignee.get(key)!.push(d);
      }
      return {
        totalDelegated: delegations.length,
        assignees: [...byAssignee.entries()].map(([name, sops]) => ({
          name,
          count: sops.length,
          overdue: sops.filter((s: any) => s.nextReviewDate && new Date(s.nextReviewDate) < new Date()).length,
          sops: sops.map((s: any) => ({
            id: s.id,
            title: s.title,
            category: s.category,
            nextReviewDate: s.nextReviewDate,
            reviewedBy: s.reviewedBy,
          })),
        })).sort((a, b) => b.count - a.count),
      };
    }),
  }),
  // ─── TRAINING PROGRESS ────────────────────────────────────────────────────────────────────────
  trainingProgress: router({
    /** Get all module progress records for the current user */
    getAll: protectedProcedure.query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(trainingModuleProgress).where(eq(trainingModuleProgress.userId, ctx.user.id));
    }),

    /** Upsert progress for a single module */
    upsert: protectedProcedure
      .input(z.object({
        moduleId: z.string().max(128),
        completedSteps: z.array(z.number()),
        sopDownloaded: z.boolean().optional(),
        wiDownloaded: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        // Determine if all steps done (we'll set completedAt if steps >= module total — client passes this)
        const existing = await db.select().from(trainingModuleProgress)
          .where(and(eq(trainingModuleProgress.userId, ctx.user.id), eq(trainingModuleProgress.moduleId, input.moduleId)))
          .limit(1);
        if (existing.length === 0) {
          await db.insert(trainingModuleProgress).values({
            userId: ctx.user.id,
            moduleId: input.moduleId,
            completedSteps: input.completedSteps,
            sopDownloaded: input.sopDownloaded ?? false,
            wiDownloaded: input.wiDownloaded ?? false,
          });
        } else {
          await db.update(trainingModuleProgress).set({
            completedSteps: input.completedSteps,
            sopDownloaded: input.sopDownloaded ?? existing[0].sopDownloaded ?? false,
            wiDownloaded: input.wiDownloaded ?? existing[0].wiDownloaded ?? false,
          }).where(and(eq(trainingModuleProgress.userId, ctx.user.id), eq(trainingModuleProgress.moduleId, input.moduleId)));
        }
        return { success: true };
      }),

    /** Mark a module as fully completed */
    markComplete: protectedProcedure
      .input(z.object({ moduleId: z.string().max(128) }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        await db.update(trainingModuleProgress).set({ completedAt: new Date() })
          .where(and(eq(trainingModuleProgress.userId, ctx.user.id), eq(trainingModuleProgress.moduleId, input.moduleId)));
        return { success: true };
      }),

    /** Leaderboard: aggregate per-user completion stats (admin/manager only) */
    leaderboard: protectedProcedure.query(async ({ ctx }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Managers and admins only' });
      const rows = await rawQuery(
        `SELECT
           u.id AS userId,
           u.name,
           u.email,
           u.role,
           COUNT(tmp.id) AS modulesStarted,
           SUM(CASE WHEN tmp.completedAt IS NOT NULL THEN 1 ELSE 0 END) AS modulesCompleted,
           MAX(tmp.updatedAt) AS lastActivity
         FROM users u
         LEFT JOIN training_module_progress tmp ON tmp.userId = u.id
         WHERE u.role NOT IN ('requester')
         GROUP BY u.id, u.name, u.email, u.role
         ORDER BY modulesCompleted DESC, lastActivity DESC`
      ) as Array<{
        userId: string;
        name: string;
        email: string;
        role: string;
        modulesStarted: number;
        modulesCompleted: number;
        lastActivity: Date | null;
      }>;
      return rows;
    }),
  }),

  // ─── CERTIFICATE REGISTRY ────────────────────────────────────────────────────
  certificates: router({
    /** Issue a certificate and store it in the registry */
    issue: protectedProcedure
      .input(z.object({
        certId: z.string().max(64),
        moduleId: z.string().max(100),
        moduleTitle: z.string().max(255),
        completedAt: z.number(),
      }))
      .mutation(async ({ input, ctx }) => {
        await rawQuery(
          `INSERT IGNORE INTO training_certificates (cert_id, user_id, user_name, module_id, module_title, completed_at, issued_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [input.certId, ctx.user.id, ctx.user.name ?? ctx.user.email, input.moduleId, input.moduleTitle, input.completedAt, Date.now()]
        );
        return { success: true };
      }),

    /** Get all certificates for the current user */
    myList: protectedProcedure.query(async ({ ctx }) => {
      return rawQuery(
        `SELECT * FROM training_certificates WHERE user_id = ? AND revoked = 0 ORDER BY issued_at DESC`,
        [ctx.user.id]
      ) as Promise<Array<{ id: number; cert_id: string; module_id: string; module_title: string; completed_at: number; issued_at: number }>>;
    }),

    /** Admin: list all issued certificates */
    adminList: protectedProcedure
      .input(z.object({ search: z.string().optional(), moduleId: z.string().optional() }))
      .query(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN' });
        let sql = `SELECT tc.*, u.email FROM training_certificates tc LEFT JOIN users u ON u.id = tc.user_id WHERE 1=1`;
        const params: any[] = [];
        if (input.search) { sql += ` AND (tc.user_name LIKE ? OR tc.cert_id LIKE ?)`; params.push(`%${input.search}%`, `%${input.search}%`); }
        if (input.moduleId) { sql += ` AND tc.module_id = ?`; params.push(input.moduleId); }
        sql += ` ORDER BY tc.issued_at DESC LIMIT 200`;
        return rawQuery(sql, params) as Promise<Array<any>>;
      }),

    /** Verify a certificate by ID (public) */
    verify: publicProcedure
      .input(z.object({ certId: z.string().max(64) }))
      .query(async ({ input }) => {
        const rows = await rawQuery(
          `SELECT tc.*, u.email FROM training_certificates tc LEFT JOIN users u ON u.id = tc.user_id WHERE tc.cert_id = ? LIMIT 1`,
          [input.certId]
        ) as Array<any>;
        if (rows.length === 0) return { valid: false };
        const cert = rows[0];
        return { valid: !cert.revoked, cert: cert.revoked ? null : cert };
      }),

    /** Admin: revoke a certificate */
    revoke: protectedProcedure
      .input(z.object({ certId: z.string().max(64), reason: z.string().max(500) }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== 'admin') throw new TRPCError({ code: 'FORBIDDEN' });
        await rawQuery(
          `UPDATE training_certificates SET revoked = 1, revoked_reason = ? WHERE cert_id = ?`,
          [input.reason, input.certId]
        );
        return { success: true };
      }),
  }),

  // ─── TOOL 2: MONITORING SEARCHES ────────────────────────────────────────────
  monitoringSearch: router({
    list: protectedProcedure
      .input(z.object({ category: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        if (input.category) {
          return db.select().from(monitoringSearches).where(and(eq(monitoringSearches.category, input.category), eq(monitoringSearches.isActive, true))).orderBy(monitoringSearches.name);
        }
        return db.select().from(monitoringSearches).where(eq(monitoringSearches.isActive, true)).orderBy(monitoringSearches.name);
      }),
    create: protectedProcedure
      .input(z.object({ name: z.string().min(1), query: z.string().min(1), platforms: z.array(z.string().max(512)).optional(), category: z.string().max(1024).optional(), description: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(monitoringSearches).values({ ...input, createdBy: ctx.user.id });
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.update(monitoringSearches).set({ isActive: false }).where(eq(monitoringSearches.id, input.id));
        return { success: true };
      }),

    // ─── AGENTIC AI: Search Term Suggester ────────────────────────────────
    aiSuggestSearchTerms: protectedProcedure
      .input(z.object({
        topic: z.string().max(1024),
        region: z.string().max(1024).optional(),
        threatType: z.string().max(1024).optional(),
        existingSearches: z.array(z.string().max(512)).optional(),
      }))
      .mutation(async ({ input }) => {
        const existing = input.existingSearches?.join(", ") ?? "None";
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are an OSINT and threat intelligence specialist. Generate effective search queries for monitoring a specific topic or threat. Reply with JSON." },
            { role: "user", content: `Topic: ${input.topic}\nRegion: ${input.region ?? "Global"}\nThreat Type: ${input.threatType ?? "General"}\nExisting searches (avoid duplicates): ${existing}` },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "search_suggestions", strict: true,
              schema: {
                type: "object",
                properties: {
                  suggestions: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        query: { type: "string" },
                        platform: { type: "string" },
                        rationale: { type: "string" },
                        category: { type: "string" },
                      },
                      required: ["query", "platform", "rationale", "category"],
                      additionalProperties: false,
                    },
                  },
                  coverageGaps: { type: "string" },
                },
                required: ["suggestions", "coverageGaps"],
                additionalProperties: false,
              },
            },
          },
        });
        return JSON.parse(String(resp.choices?.[0]?.message?.content ?? "{}"));
      }),

    // ─── AGENTIC AI: Hit Classifier ───────────────────────────────────────
    aiClassifyHit: protectedProcedure
      .input(z.object({
        searchQuery: z.string().max(1024),
        hitContent: z.string().max(1024),
        hitSource: z.string().max(1024).optional(),
        hitUrl: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a threat intelligence analyst. Classify this monitoring search hit and determine if it requires action. Reply with JSON." },
            { role: "user", content: `Search Query: ${input.searchQuery}\nSource: ${input.hitSource ?? "Unknown"}\nURL: ${input.hitUrl ?? "N/A"}\n\nHit Content:\n${input.hitContent}` },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "hit_classification", strict: true,
              schema: {
                type: "object",
                properties: {
                  relevance: { type: "string", description: "high, medium, low, or false_positive" },
                  threatLevel: { type: "string", description: "critical, high, medium, low, or none" },
                  requiresAction: { type: "boolean" },
                  recommendedAction: { type: "string" },
                  summary: { type: "string" },
                  tags: { type: "string", description: "Comma-separated relevant tags" },
                },
                required: ["relevance", "threatLevel", "requiresAction", "recommendedAction", "summary", "tags"],
                additionalProperties: false,
              },
            },
          },
        });
        return JSON.parse(String(resp.choices?.[0]?.message?.content ?? "{}"));
      }),
  }),

  // ─── TOOL 3: MONITORING ESCALATION ──────────────────────────────────────────
  escalation: router({
    list: protectedProcedure
      .input(z.object({ status: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        if (input.status) {
          return db.select().from(escalations).where(eq(escalations.status, input.status as any)).orderBy(desc(escalations.createdAt));
        }
        return db.select().from(escalations).orderBy(desc(escalations.createdAt));
      }),
    create: protectedProcedure
      .input(z.object({
        subject: z.string().min(1),
        description: z.string().max(100000).optional(),
        severity: z.enum(["low", "medium", "high", "critical"]).optional(),
        platform: z.string().max(1024).optional(),
        sourceUrl: z.string().max(2048).optional(),
        assignedTo: z.string().max(1024).optional(),
        butterflyRef: z.string().max(1024).optional(),
        notes: z.string().max(100000).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(escalations).values({ ...input, createdBy: ctx.user.id });
        return { success: true };
      }),
    update: protectedProcedure
      .input(z.object({ id: z.number(), status: z.enum(["open", "in_progress", "escalated", "closed"]).optional(), assignedTo: z.string().max(1024).optional(), butterflyRef: z.string().max(1024).optional(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        await db.update(escalations).set(rest).where(eq(escalations.id, id));
        return { success: true };
      }),
  }),

  // ─── TOOL 4: T&D TASK DASHBOARD ─────────────────────────────────────────────
  tdTask: router({
    list: protectedProcedure
      .input(z.object({ weekKey: z.string().max(1024).optional(), assignee: z.string().max(1024).optional(), status: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        let conditions: any[] = [isNull(tdTasks.deletedAt)];
        if (input.weekKey) conditions.push(eq(tdTasks.weekKey, input.weekKey));
        if (input.assignee) conditions.push(eq(tdTasks.assignee, input.assignee));
        if (input.status) conditions.push(eq(tdTasks.status, input.status as any));
        return db.select().from(tdTasks).where(and(...conditions)).orderBy(desc(tdTasks.createdAt));
      }),
    create: protectedProcedure
      .input(z.object({ name: z.string().min(1), assignee: z.string().max(1024).optional(), priority: z.enum(["low", "medium", "high", "critical"]).optional(), areaOfFocus: z.string().max(1024).optional(), dueDate: z.date().optional(), estimatedHours: z.number().optional(), notes: z.string().max(100000).optional(), smsLink: z.string().max(2048).optional(), weekKey: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(tdTasks).values(input);
        return { success: true };
      }),
    update: protectedProcedure
      .input(z.object({ id: z.number(), status: z.enum(["not_started", "in_progress", "on_hold", "completed"]).optional(), hoursSpent: z.number().optional(), notes: z.string().max(100000).optional(), assignee: z.string().max(1024).optional(), priority: z.enum(["low", "medium", "high", "critical"]).optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        const updateData: any = { ...rest };
        if (rest.status === "completed") updateData.completedDate = new Date();
        await db.update(tdTasks).set(updateData).where(eq(tdTasks.id, id));
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await doSoftDelete(db, tdTasks, eq(tdTasks.id, input.id));
        return { success: true };
      }),
    generateRecap: protectedProcedure
      .input(z.object({ weekKey: z.string().max(1024), tasks: z.array(z.any()) }))
      .mutation(async ({ input }) => {
        const taskSummary = input.tasks.map((t: any) =>
          `- ${t.name} (${t.assignee ?? "unassigned"}) — Status: ${t.status}, Hours: ${t.hoursSpent ?? 0}h`
        ).join("\n");

        // Gather project data for the recap
        let projectSection = "";
        try {
          const { rawQuery: rq } = await import("./rawDb");
          const activeProjects = await rq(
            `SELECT p.name, p.category, p.status, p.priority, p.assignee, p.progress,
                    p.dueDate,
                    (SELECT COUNT(*) FROM project_tasks pt WHERE pt.projectId = p.id) as totalTasks,
                    (SELECT COUNT(*) FROM project_tasks pt WHERE pt.projectId = p.id AND pt.completed = 1) as doneTasks
             FROM projects p
             WHERE p.status IN ('planning', 'active', 'on_hold')
             ORDER BY p.priority DESC, p.dueDate ASC`
          );
          const completedProjects = await rq(
            `SELECT p.name, p.category, p.assignee FROM projects p
             WHERE p.status = 'completed'
             ORDER BY p.completedAt DESC LIMIT 5`
          );
          const overdueProjects = await rq(
            `SELECT p.name, p.category, p.dueDate, p.progress, p.assignee FROM projects p
             WHERE p.status IN ('planning', 'active') AND p.dueDate IS NOT NULL AND p.dueDate < CURDATE()
             ORDER BY p.dueDate ASC`
          );

          const activeSummary = activeProjects.map((p: any) =>
            `  - ${p.name} (${p.category}) — ${p.progress ?? 0}% complete, ${p.doneTasks ?? 0}/${p.totalTasks ?? 0} tasks, Status: ${p.status}, Due: ${p.dueDate || "TBD"}`
          ).join("\n") || "  (none)";
          const completedSummary = completedProjects.map((p: any) =>
            `  - ${p.name} (${p.category}) — Assignee: ${p.assignee || "Unassigned"}`
          ).join("\n") || "  (none)";
          const overdueSummary = overdueProjects.map((p: any) =>
            `  - ${p.name} (${p.category}) — Due: ${p.dueDate}, Progress: ${p.progress ?? 0}%`
          ).join("\n") || "  (none)";

          projectSection = `\n\nProjects & Operations:\nActive Projects (${activeProjects.length}):\n${activeSummary}\n\nRecently Completed Projects:\n${completedSummary}\n\nOverdue Projects (${overdueProjects.length}):\n${overdueSummary}`;
        } catch {
          // projects tables may not exist yet
        }

        const response = await invokeLLM({
          messages: [
            { role: "system", content: "You are a T&D operations assistant. Generate a concise, professional weekly recap summary for the team manager based on the task data provided. Format it clearly with sections for completed work, in-progress items, blockers, and a Projects & Operations section covering active projects, completions, and overdue items by category (T&D, Audits, Reviews, SOPs, Compliance, Training, Process Improvements)." },
            { role: "user", content: `Week: ${input.weekKey}\n\nTasks:\n${taskSummary}${projectSection}\n\nGenerate a weekly recap.` },
          ],
        });
        return { recap: response.choices[0]?.message?.content ?? "" };
      }),
    exportRecapToGoogleDocs: protectedProcedure
      .input(z.object({ weekKey: z.string().max(1024), recapText: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const { execSync } = await import('child_process');
        // Escape single quotes in the recap text for shell safety
        const safeRecap = input.recapText.replace(/'/g, "'\\''");
        const result = execSync(
          `cd /home/ubuntu/team-portal-showcase && python3 scripts/export_td_recap_to_gdocs.py '${input.weekKey}' '${safeRecap}' 2>&1`,
          { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }
        );
        const response = JSON.parse(result);
        const db = await getDb();
        if (db) {
          await db.insert(reportExports).values({
            reportType: 'td_recap',
            title: `T&D Weekly Recap — ${input.weekKey}`,
            docsUrl: response.url,
            exportedBy: ctx.user.name ?? undefined,
            exportedByEmail: ctx.user.email ?? undefined,
          }).catch(() => {});
        }
        return { url: response.url };
      }),
    exportRecapToGoogleSlides: protectedProcedure
      .input(z.object({ weekKey: z.string().max(1024), recapText: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const { execSync } = await import('child_process');
        const titleStr = `T&D Weekly Recap — ${input.weekKey}`;
        // Create a blank presentation
        const createResult = JSON.parse(execSync(
          `gws slides presentations create --json '{"title": "${titleStr.replace(/'/g, "")}'"}'`,
          { encoding: 'utf8' }
        ));
        const presentationId = createResult.presentationId;
        const firstSlide = createResult.slides?.[0];
        const requests: any[] = [];
        // Update title slide
        if (firstSlide) {
          const titleEl = firstSlide.pageElements?.find((e: any) =>
            e.shape?.placeholder?.type === 'CENTERED_TITLE' || e.shape?.placeholder?.type === 'TITLE'
          );
          const subtitleEl = firstSlide.pageElements?.find((e: any) =>
            e.shape?.placeholder?.type === 'SUBTITLE' || e.shape?.placeholder?.type === 'BODY'
          );
          if (titleEl) {
            requests.push({ deleteText: { objectId: titleEl.objectId, textRange: { type: 'ALL' } } });
            requests.push({ insertText: { objectId: titleEl.objectId, text: `Weekly Recap — ${input.weekKey}`, insertionIndex: 0 } });
          }
          if (subtitleEl) {
            requests.push({ deleteText: { objectId: subtitleEl.objectId, textRange: { type: 'ALL' } } });
            requests.push({ insertText: { objectId: subtitleEl.objectId, text: `Generated by: ${ctx.user.name ?? 'System'}\n${new Date().toLocaleDateString()}`, insertionIndex: 0 } });
          }
        }
        // Parse recap into sections
        const lines = input.recapText.split('\n');
        const sections: { title: string; body: string }[] = [];
        let currentTitle = '';
        let currentBody: string[] = [];
        for (const line of lines) {
          if (line.startsWith('## ') || line.startsWith('### ')) {
            if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join('\n').trim() });
            currentTitle = line.replace(/^#+\s*/, '').trim();
            currentBody = [];
          } else if (!line.startsWith('# ')) {
            currentBody.push(line);
          }
        }
        if (currentTitle) sections.push({ title: currentTitle, body: currentBody.join('\n').trim() });
        // Add one slide per section (max 10)
        for (const section of sections.slice(0, 10)) {
          const ts = Date.now().toString(36);
          const rand = Math.random().toString(36).slice(2, 6);
          const newSlideId = 'slide_' + ts + '_' + rand;
          const titleId = 'title_' + newSlideId;
          const bodyId = 'body_' + newSlideId;
          requests.push({
            createSlide: {
              objectId: newSlideId,
              slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
              placeholderIdMappings: [
                { layoutPlaceholder: { type: 'TITLE' }, objectId: titleId },
                { layoutPlaceholder: { type: 'BODY' }, objectId: bodyId },
              ],
            },
          });
          requests.push({ insertText: { objectId: titleId, text: section.title, insertionIndex: 0 } });
          const bodyText = section.body.replace(/^[*-] /gm, '\u2022 ').slice(0, 2000);
          requests.push({ insertText: { objectId: bodyId, text: bodyText || 'No content', insertionIndex: 0 } });
        }
        if (requests.length > 0) {
          const batchBody = JSON.stringify({ requests });
          const safeBody = batchBody.replace(/'/g, "\\'");
          execSync(
            `gws slides presentations batchUpdate --params '{"presentationId": "${presentationId}"}' --json '${safeBody}'`,
            { encoding: 'utf8' }
          );
        }
        // Log the export
        const db = await getDb();
        if (db) {
          await db.insert(reportExports).values({
            reportType: 'td_recap_slides',
            title: `T&D Weekly Recap Slides — ${input.weekKey}`,
            docsUrl: `https://docs.google.com/presentation/d/${presentationId}/edit`,
            exportedBy: ctx.user.name ?? undefined,
            exportedByEmail: ctx.user.email ?? undefined,
          }).catch(() => {});
        }
        return {
          success: true,
          presentationId,
          url: `https://docs.google.com/presentation/d/${presentationId}/edit`,
        };
      }),
    qcList: protectedProcedure
      .input(z.object({ weekKey: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        if (input.weekKey) return db.select().from(tdQcStatus).where(eq(tdQcStatus.weekKey, input.weekKey));
        return db.select().from(tdQcStatus).orderBy(desc(tdQcStatus.updatedAt));
      }),
    qcUpdate: protectedProcedure
      .input(z.object({ id: z.number().optional(), product: z.string().max(1024), status: z.enum(["pass", "fail", "pending", "na"]), notes: z.string().max(100000).optional(), link: z.string().max(2048).optional(), weekKey: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        if (input.id) {
          const { id, ...rest } = input;
          await db.update(tdQcStatus).set(rest).where(eq(tdQcStatus.id, id));
        } else {
          await db.insert(tdQcStatus).values(input);
        }
        return { success: true };
      }),
    ptoList: protectedProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(tdPto).orderBy(tdPto.startDate);
    }),
    ptoCreate: protectedProcedure
      .input(z.object({ coordinator: z.string().max(1024), startDate: z.date(), endDate: z.date(), type: z.enum(["annual", "sick", "public_holiday", "other"]).optional(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(tdPto).values(input);
        return { success: true };
      }),
    hoursList: protectedProcedure
      .input(z.object({ weekKey: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        if (input.weekKey) return db.select().from(tdHours).where(eq(tdHours.weekKey, input.weekKey));
        return db.select().from(tdHours).orderBy(desc(tdHours.createdAt));
      }),
    hoursUpdate: protectedProcedure
      .input(z.object({ coordinator: z.string().max(1024), weekKey: z.string().max(1024), hours: z.number(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(tdHours).values(input);
        return { success: true };
      }),
  }),

  // ─── TOOL 5: ONBOARDING PORTAL ──────────────────────────────────────────────
  onboarding: router({
    listTrainees: protectedProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      return db.select().from(trainees).orderBy(desc(trainees.createdAt));
    }),
    createTrainee: protectedProcedure
      .input(z.object({ name: z.string().min(1), email: z.string().max(320).optional(), region: z.string().max(1024).optional(), coordinator: z.string().max(1024).optional(), startDate: z.date().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(trainees).values(input);
        return { success: true };
      }),
    updateTrainee: protectedProcedure
      .input(z.object({ id: z.number(), currentWeek: z.number().optional(), status: z.enum(["active", "completed", "on_hold", "withdrawn"]).optional(), readinessScore: z.number().optional(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        await db.update(trainees).set(rest).where(eq(trainees.id, id));
        return { success: true };
      }),
    getProgress: protectedProcedure
      .input(z.object({ traineeId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        return db.select().from(traineeProgress).where(eq(traineeProgress.traineeId, input.traineeId)).orderBy(traineeProgress.week, traineeProgress.day);
      }),
    updateProgress: protectedProcedure
      .input(z.object({ traineeId: z.number(), week: z.number(), day: z.number(), taskName: z.string().max(1024), taskType: z.enum(["quiz", "reflection", "meeting", "document"]).optional(), status: z.enum(["not_started", "in_progress", "completed", "skipped"]), score: z.number().optional(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const existing = await db.select().from(traineeProgress).where(
          and(eq(traineeProgress.traineeId, input.traineeId), eq(traineeProgress.week, input.week), eq(traineeProgress.day, input.day))
        ).limit(1);
        if (existing.length > 0) {
          await db.update(traineeProgress).set({ status: input.status, score: input.score, notes: input.notes, completedAt: input.status === "completed" ? new Date() : undefined }).where(eq(traineeProgress.id, existing[0].id));
        } else {
          await db.insert(traineeProgress).values({ ...input, completedAt: input.status === "completed" ? new Date() : undefined });
        }
        return { success: true };
      }),
  }),

  // ─── TOOL 6: REPORTS DASHBOARD ──────────────────────────────────────────────
  report: router({
    list: protectedProcedure
      .input(z.object({ status: z.string().max(1024).optional(), type: z.string().max(1024).optional(), assignedTo: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        let conditions: any[] = [];
        if (input.status) conditions.push(eq(reports.status, input.status as any));
        if (input.type) conditions.push(eq(reports.type, input.type as any));
        if (input.assignedTo) conditions.push(eq(reports.assignedTo, input.assignedTo));
        if (conditions.length > 0) return db.select().from(reports).where(and(...conditions)).orderBy(desc(reports.updatedAt));
        return db.select().from(reports).orderBy(desc(reports.updatedAt));
      }),
    create: protectedProcedure
      .input(z.object({ title: z.string().min(1), type: z.enum(["orp", "ddrs", "era", "tra", "intel", "investigation", "other"]).optional(), subject: z.string().max(512).optional(), region: z.string().max(1024).optional(), priority: z.enum(["low", "medium", "high", "critical"]).optional(), content: z.string().max(100000).optional(), summary: z.string().max(100000).optional(), assignedTo: z.string().max(1024).optional(), docsUrl: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(reports).values({ ...input, createdBy: ctx.user.id });
        return { success: true };
      }),
    update: protectedProcedure
      .input(z.object({ id: z.number(), status: z.enum(["draft", "in_review", "approved", "published", "archived"]).optional(), reviewedBy: z.string().max(1024).optional(), summary: z.string().max(100000).optional(), content: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { id, ...rest } = input;
        await db.update(reports).set(rest).where(eq(reports.id, id));
        return { success: true };
      }),
    generateSummary: protectedProcedure
      .input(z.object({ content: z.string().max(100000), type: z.string() }))
      .mutation(async ({ input }) => {
        const response = await invokeLLM({
          messages: [
            { role: "system", content: `You are a senior intelligence analyst. Generate a concise executive summary for a ${input.type.toUpperCase()} report. Be precise, professional, and highlight key findings.` },
            { role: "user", content: input.content },
          ],
        });
        return { summary: response.choices[0]?.message?.content ?? "" };
      }),
    stats: protectedProcedure.query(async () => {
      const db = await getDb();
      if (!db) return {
        investigation: { drafts: 0, pending: 0, completed: 0 },
        ddrs: { drafts: 0, pending: 0, completed: 0 },
        orp: { drafts: 0, pending: 0, completed: 0 },
        ra: { drafts: 0, pending: 0, completed: 0, tra: 0, era: 0 },
        total: 0,
      };
      const all = await db.select().from(reports).orderBy(desc(reports.updatedAt));
      const count = (type: string, status: string) =>
        all.filter(r => r.type === type && r.status === status).length;
      const countType = (type: string) => all.filter(r => r.type === type).length;
      return {
        investigation: {
          drafts: count("investigation", "draft"),
          pending: count("investigation", "in_review"),
          completed: count("investigation", "approved") + count("investigation", "published"),
        },
        ddrs: {
          drafts: count("ddrs", "draft"),
          pending: count("ddrs", "in_review"),
          completed: count("ddrs", "approved") + count("ddrs", "published"),
        },
        orp: {
          drafts: count("orp", "draft"),
          pending: count("orp", "in_review"),
          completed: count("orp", "approved") + count("orp", "published"),
        },
        ra: {
          drafts: count("tra", "draft") + count("era", "draft"),
          pending: count("tra", "in_review") + count("era", "in_review"),
          completed: count("tra", "approved") + count("tra", "published") + count("era", "approved") + count("era", "published"),
          tra: countType("tra"),
          era: countType("era"),
        },
        total: all.length,
      };
    }),
    recent: protectedProcedure
      .input(z.object({ limit: z.number().default(8) }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        return db.select().from(reports).orderBy(desc(reports.updatedAt)).limit(input.limit);
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const { eq: eqFn } = await import("drizzle-orm");
        await db.delete(reports).where(eqFn(reports.id, input.id));
        return { success: true };
      }),
  }),

  // ─── TOOL 7: CASE MANAGEMENT ────────────────────────────────────────────────
  // case router replaced by cms.cases — see cmsRouter below

  // ─── TOOL 8: SCORECARD DASHBOARD ────────────────────────────────────────────
  scorecard: router({
    list: protectedProcedure
      .input(z.object({ weekKey: z.string().max(1024).optional(), analyst: z.string().max(1024).optional(), region: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        let conditions: any[] = [];
        if (input.weekKey) conditions.push(eq(scorecardMetrics.weekKey, input.weekKey));
        if (input.analyst) conditions.push(eq(scorecardMetrics.analyst, input.analyst));
        if (input.region) conditions.push(eq(scorecardMetrics.region, input.region));
        if (conditions.length > 0) return db.select().from(scorecardMetrics).where(and(...conditions)).orderBy(scorecardMetrics.metricType);
        return db.select().from(scorecardMetrics).orderBy(desc(scorecardMetrics.createdAt));
      }),
    upsert: protectedProcedure
      .input(z.object({ weekKey: z.string().max(1024), analyst: z.string().max(1024).optional(), region: z.string().max(1024).optional(), metricType: z.string().max(1024), value: z.number(), target: z.number().optional(), notes: z.string().optional() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        await db.insert(scorecardMetrics).values(input);
        return { success: true };
      }),
    bulkImport: protectedProcedure
      .input(z.object({
        rows: z.array(z.object({
          weekKey: z.string().max(1024),
          region: z.string().max(1024),
          metricType: z.string().max(1024),
          value: z.number(),
          analyst: z.string().max(1024).optional(),
          target: z.number().optional(),
        }))
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const VALID_METRICS = ['highPriorityCompleted', 'avgTimeHighPriority', 'avgTimeToComplete', 'avgTimeAllProducts', 'customerSatisfaction'];
        const valid = input.rows.filter(r => r.region && VALID_METRICS.includes(r.metricType) && r.weekKey.match(/^\d{4}-W\d{2}$/));
        if (valid.length === 0) return { imported: 0, skipped: input.rows.length };
        for (const row of valid) {
          await db.insert(scorecardMetrics).values(row);
        }
        return { imported: valid.length, skipped: input.rows.length - valid.length };
      }),
    getAnalystBreakdown: protectedProcedure
      .input(z.object({ weekKey: z.string().max(1024), region: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const rows = await db.select({
          analyst: scorecardMetrics.analyst,
          metricType: scorecardMetrics.metricType,
          value: scorecardMetrics.value,
        }).from(scorecardMetrics).where(
          and(
            eq(scorecardMetrics.weekKey, input.weekKey),
            eq(scorecardMetrics.region, input.region),
          )
        ).orderBy(scorecardMetrics.analyst, scorecardMetrics.metricType);
        // Group by analyst
        const byAnalyst: Record<string, Record<string, number>> = {};
        for (const row of rows) {
          if (!row.analyst) continue;
          if (!byAnalyst[row.analyst]) byAnalyst[row.analyst] = {};
          byAnalyst[row.analyst][row.metricType] = row.value ?? 0;
        }
        return Object.entries(byAnalyst).map(([analyst, metrics]) => ({ analyst, metrics }));
      }),
     getWeeks: protectedProcedure.query(async () => {
      const db = await getDb();
      if (!db) return [];
      const rows = await db.select({ weekKey: scorecardMetrics.weekKey }).from(scorecardMetrics).orderBy(desc(scorecardMetrics.weekKey));
      const seen = new Set<string>();
      const unique: string[] = [];
      for (const r of rows) {
        if (r.weekKey && !seen.has(r.weekKey)) { seen.add(r.weekKey); unique.push(r.weekKey); }
      }
      return unique;
    }),
    getDashboard: protectedProcedure
      .input(z.object({ selectedWeek: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return { availableWeeks: [] as string[], selectedWeek: '', currentData: {} as Record<string, Record<string, number>>, trends: {} as Record<string, Record<string, { change: number; direction: string; percentChange: string }>>, allWeeksData: [] as { week: string; data: Record<string, Record<string, number>> }[] };

        const weekRows = await db.select({ weekKey: scorecardMetrics.weekKey }).from(scorecardMetrics).orderBy(scorecardMetrics.weekKey);
        const seen2 = new Set<string>();
        const availableWeeks: string[] = [];
        for (const r of weekRows) {
          if (r.weekKey && !seen2.has(r.weekKey)) { seen2.add(r.weekKey); availableWeeks.push(r.weekKey); }
        }

        const selectedWeek = (input.selectedWeek && availableWeeks.includes(input.selectedWeek))
          ? input.selectedWeek
          : (availableWeeks[availableWeeks.length - 1] ?? '');

        const OPS_METRICS = ['highPriorityCompleted', 'avgTimeHighPriority', 'avgTimeToComplete', 'avgTimeAllProducts', 'customerSatisfaction'];
        // Dynamically discover regions from the data
        const allRegionRows = await db.selectDistinct({ region: scorecardMetrics.region }).from(scorecardMetrics);
        const REGIONS = Array.from(new Set(allRegionRows.map(r => r.region).filter(Boolean) as string[]));
        if (!REGIONS.includes('Global')) REGIONS.unshift('Global');
        function buildRegionData(rows2: { region: string | null; metricType: string; value: number | null }[]): Record<string, Record<string, number>> {
          const result: Record<string, Record<string, number>> = {};
          for (const region of REGIONS) {
            result[region] = {};
            for (const m of OPS_METRICS) result[region][m] = 0;
          }
          for (const row of rows2) {
            const region = row.region ?? 'Global';
            if (OPS_METRICS.includes(row.metricType)) {
              if (!result[region]) { result[region] = {}; for (const m of OPS_METRICS) result[region][m] = 0; }
              result[region][row.metricType] = row.value ?? 0;
            }
          }
          return result;
        }

        const currentRows = await db.select({ region: scorecardMetrics.region, metricType: scorecardMetrics.metricType, value: scorecardMetrics.value }).from(scorecardMetrics).where(eq(scorecardMetrics.weekKey, selectedWeek));
        const currentData = buildRegionData(currentRows);

        const currentIdx = availableWeeks.indexOf(selectedWeek);
        let previousData: Record<string, Record<string, number>> = {};
        if (currentIdx > 0) {
          const prevWeek = availableWeeks[currentIdx - 1]!;
          const prevRows = await db.select({ region: scorecardMetrics.region, metricType: scorecardMetrics.metricType, value: scorecardMetrics.value }).from(scorecardMetrics).where(eq(scorecardMetrics.weekKey, prevWeek));
          previousData = buildRegionData(prevRows);
        }

        const trends: Record<string, Record<string, { change: number; direction: string; percentChange: string }>> = {};
        for (const region of REGIONS) {
          trends[region] = {};
          for (const metric of OPS_METRICS) {
            const current = currentData[region]?.[metric] ?? 0;
            const previous = previousData[region]?.[metric] ?? 0;
            const change = current - previous;
            trends[region][metric] = { change, direction: change > 0 ? 'up' : change < 0 ? 'down' : 'same', percentChange: previous !== 0 ? ((change / previous) * 100).toFixed(1) : '0' };
          }
        }

        const allWeeksData: { week: string; data: Record<string, Record<string, number>> }[] = [];
        for (const week of availableWeeks) {
          const wRows = await db.select({ region: scorecardMetrics.region, metricType: scorecardMetrics.metricType, value: scorecardMetrics.value }).from(scorecardMetrics).where(eq(scorecardMetrics.weekKey, week));
          allWeeksData.push({ week, data: buildRegionData(wRows) });
        }

        return { availableWeeks, selectedWeek, currentData, trends, allWeeksData };
      }),
    getTargets: protectedProcedure.query(async () => {
        const db = await getDb();
        if (!db) return {} as Record<string, number>;
        const rows = await db.select().from(scorecardTargets);
        const result: Record<string, number> = {};
        for (const row of rows) result[row.metricKey] = row.targetValue;
        return result;
      }),
    saveTargets: protectedProcedure
      .input(z.object({ targets: z.record(z.string(), z.number()) }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const now = Date.now();
        for (const [key, val] of Object.entries(input.targets)) {
          await db.insert(scorecardTargets)
            .values({ metricKey: key, targetValue: val, updatedAt: now })
            .onDuplicateKeyUpdate({ set: { targetValue: val, updatedAt: now } });
        }
        return { success: true };
      }),
    sendScorecardSummary: protectedProcedure
      .input(z.object({ weekKey: z.string() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const DYNAMIC_COLORS = ['#f85149', '#58a6ff', '#f0883e', '#a371f7', '#3fb950', '#f778ba', '#d2a8ff', '#79c0ff'];
        const OPS_METRICS = [
          { key: 'highPriorityCompleted', label: 'High Priority Completed', suffix: '', higherIsBetter: true },
          { key: 'avgTimeHighPriority', label: 'Avg Time High Priority', suffix: ' days', higherIsBetter: false },
          { key: 'avgTimeToComplete', label: 'Avg Time to Complete', suffix: ' days', higherIsBetter: false },
          { key: 'avgTimeAllProducts', label: 'Avg Time All Products', suffix: ' days', higherIsBetter: false },
          { key: 'customerSatisfaction', label: 'Customer Satisfaction', suffix: '%', higherIsBetter: true },
        ];
        // Load saved targets
        const savedTargets = await db.select().from(scorecardTargets);
        const TARGETS: Record<string, number> = { highPriorityCompleted: 25, avgTimeHighPriority: 2.0, avgTimeToComplete: 3.5, avgTimeAllProducts: 4.5, customerSatisfaction: 90 };
        for (const t of savedTargets) TARGETS[t.metricKey] = t.targetValue;
        const rows = await db.select({
          region: scorecardMetrics.region, metricType: scorecardMetrics.metricType, value: scorecardMetrics.value
        }).from(scorecardMetrics).where(eq(scorecardMetrics.weekKey, input.weekKey));
        // Dynamically discover regions from data
        const REGIONS = Array.from(new Set(rows.map(r => r.region).filter(Boolean) as string[]));
        if (!REGIONS.includes('Global')) REGIONS.unshift('Global');
        const data: Record<string, Record<string, number>> = {};
        for (const region of REGIONS) { data[region] = {}; for (const m of OPS_METRICS) data[region][m.key] = 0; }
        for (const row of rows) {
          const region = row.region ?? 'Global';
          if (!data[region]) { data[region] = {}; for (const m of OPS_METRICS) data[region][m.key] = 0; }
          if (OPS_METRICS.some(m => m.key === row.metricType)) data[region][row.metricType] = row.value ?? 0;
        }
        // Build HTML email
        const regionBlocks = REGIONS.map((region, idx) => {
          const color = DYNAMIC_COLORS[idx % DYNAMIC_COLORS.length];
          const icon = '🌐';
          const rows2 = OPS_METRICS.map(m => {
            const val = data[region][m.key] ?? 0;
            const target = TARGETS[m.key] ?? 0;
            const pct = target > 0 ? Math.min(100, Math.round((m.higherIsBetter ? val / target : target / val) * 100)) : 0;
            const barColor = pct >= 90 ? '#3fb950' : pct >= 70 ? '#f0883e' : '#f85149';
            const displayVal = val % 1 === 0 ? val : val.toFixed(1);
            return `<tr>
              <td style="padding:6px 8px;font-size:12px;color:#8b949e;">${m.label}</td>
              <td style="padding:6px 8px;font-size:13px;font-weight:700;color:#e6edf3;text-align:right;">${displayVal}${m.suffix}</td>
              <td style="padding:6px 8px;width:100px;">
                <div style="background:#21262d;border-radius:4px;height:8px;overflow:hidden;">
                  <div style="background:${barColor};height:8px;width:${pct}%;border-radius:4px;"></div>
                </div>
                <div style="font-size:10px;color:${barColor};text-align:right;margin-top:2px;">${pct}%</div>
              </td>
            </tr>`;
          }).join('');
          return `<div style="margin-bottom:24px;border:1px solid ${color}33;border-radius:12px;overflow:hidden;">
            <div style="background:${color}22;padding:12px 16px;border-bottom:1px solid ${color}33;">
              <span style="font-size:18px;">${icon}</span>
              <span style="font-size:14px;font-weight:700;color:${color};margin-left:8px;text-transform:uppercase;letter-spacing:1px;">${region}</span>
            </div>
            <table style="width:100%;border-collapse:collapse;background:#161b22;">${rows2}</table>
          </div>`;
        }).join('');
        const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="background:#0d1117;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;margin:0;padding:24px;">
          <div style="max-width:600px;margin:0 auto;">
            <div style="text-align:center;margin-bottom:28px;">
              <h1 style="color:#e6edf3;font-size:22px;margin:0;">📊 Scorecard Summary</h1>
              <p style="color:#8b949e;font-size:13px;margin:6px 0 0;">Week: <strong style="color:#58a6ff;">${input.weekKey}</strong></p>
            </div>
            ${regionBlocks}
            <p style="text-align:center;font-size:11px;color:#484f58;margin-top:16px;">Generated by TriveraCore</p>
          </div>
        </body></html>`;
        await notifyOwner({ title: `Scorecard Summary — ${input.weekKey}`, content: html });
        return { success: true };
      }),

    // ─── AGENTIC AI: Regional Narrative Generator ──────────────────────────
    aiGenerateNarrative: protectedProcedure
      .input(z.object({
        weekKey: z.string().max(1024),
        region: z.string().max(1024),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const metrics = await db.select().from(scorecardMetrics).where(
          and(eq(scorecardMetrics.weekKey, input.weekKey), eq(scorecardMetrics.region, input.region))
        );
        const targets = await db.select().from(scorecardTargets);
        const targetMap: Record<string, number> = {};
        for (const t of targets) targetMap[t.metricType] = t.target ?? 0;
        const metricsText = metrics.map(m => {
          const target = targetMap[m.metricType] ?? 0;
          const pct = target > 0 ? Math.round((m.value ?? 0) / target * 100) : 0;
          return `${m.metricType}: ${m.value} (target: ${target}, ${pct}% of target)`;
        }).join("\n");
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior operations analyst writing a weekly performance narrative for a security operations team. Write a concise, professional narrative (3-4 paragraphs) that: 1) Summarises overall performance, 2) Highlights strong areas, 3) Identifies areas needing attention, 4) Recommends specific actions for the next week. Use formal but accessible language." },
            { role: "user", content: `Region: ${input.region}\nWeek: ${input.weekKey}\n\nMetrics vs Targets:\n${metricsText || "No metrics available for this week."}` },
          ],
        });
        return { narrative: String(resp.choices?.[0]?.message?.content ?? "") };
      }),

    // ─── AGENTIC AI: Anomaly Detector ─────────────────────────────────────
    aiDetectAnomalies: protectedProcedure
      .input(z.object({ weekKey: z.string() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        // Get last 4 weeks of data
        const allWeeks = await db.select({ weekKey: scorecardMetrics.weekKey }).from(scorecardMetrics).orderBy(desc(scorecardMetrics.weekKey));
        const uniqueWeeks = Array.from(new Set(allWeeks.map(r => r.weekKey).filter((w): w is string => w !== null))).slice(0, 8);
        const allMetrics = uniqueWeeks.length > 0
          ? await db.select().from(scorecardMetrics).where(or(...uniqueWeeks.map(w => eq(scorecardMetrics.weekKey, w as string))))
          : [];
        // Group by region+metric, compute averages and detect outliers
        const grouped: Record<string, number[]> = {};
        for (const m of allMetrics) {
          const key = `${m.region}::${m.metricType}`;
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(m.value ?? 0);
        }
        const anomalies: Array<{ region: string; metric: string; currentValue: number; avgValue: number; deviation: number; direction: string }> = [];
        for (const [key, values] of Object.entries(grouped)) {
          if (values.length < 2) continue;
          const [region, metric] = key.split("::");
          const avg = values.reduce((a, b) => a + b, 0) / values.length;
          const stdDev = Math.sqrt(values.map(v => Math.pow(v - avg, 2)).reduce((a, b) => a + b, 0) / values.length);
          const current = values[0]; // most recent
          const deviation = stdDev > 0 ? Math.abs(current - avg) / stdDev : 0;
          if (deviation > 1.5) {
            anomalies.push({ region: region!, metric: metric!, currentValue: current, avgValue: Math.round(avg * 100) / 100, deviation: Math.round(deviation * 100) / 100, direction: current > avg ? "above" : "below" });
          }
        }
        if (anomalies.length === 0) {
          return { anomalies: [], summary: "No significant anomalies detected this week. All metrics are within normal ranges." };
        }
        const anomalyText = anomalies.map(a => `${a.region} — ${a.metric}: ${a.currentValue} (avg: ${a.avgValue}, ${a.deviation}σ ${a.direction} average)`).join("\n");
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a data analyst specialising in operational metrics. Briefly explain the detected anomalies and their potential causes or implications. Be concise (2-3 sentences per anomaly)." },
            { role: "user", content: `Week: ${input.weekKey}\n\nDetected anomalies (>1.5 standard deviations from recent average):\n${anomalyText}` },
          ],
        });
        return { anomalies, summary: String(resp.choices?.[0]?.message?.content ?? "") };
      }),

    // ─── AUTO-POPULATE: Calculate scorecard metrics from live case data ────
    autoPopulateFromCases: protectedProcedure
      .input(z.object({ weekKey: z.string() })) // e.g. "2026-W14"
      .mutation(async ({ input, ctx }) => {
        const db = getDb();
        // Parse week key to get date range
        const [year, weekPart] = input.weekKey.split("-W");
        const weekNum = parseInt(weekPart || "1", 10);
        const weekStart = getISOWeekStart(parseInt(year || "2026", 10), weekNum);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        const weekEndStr = weekEnd.toISOString().slice(0, 10);

        // Gather metrics from cases table
        const caseStats = await rawQuery(
          `SELECT 
            region,
            COUNT(*) as totalCases,
            SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as completedCases,
            SUM(CASE WHEN priority='high' THEN 1 ELSE 0 END) as highPriorityCases,
            AVG(ahc) as avgHoursPerCase,
            SUM(CASE WHEN status NOT IN ('completed','closed') AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 ELSE 0 END) as overdueCount
           FROM cases 
           WHERE DATE(created_at) BETWEEN ? AND ?
           GROUP BY region`,
          [weekStart, weekEndStr]
        );

        // Gather RAZOR intelligence volume
        const razorStats = await rawQuery(
          `SELECT severity, COUNT(*) as cnt FROM osint_entries WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY severity`,
          [weekStart, weekEndStr]
        );

        // Gather capacity utilisation
        const capacityStats = await rawQuery(
          `SELECT region, 
            SUM(availableHours) as totalAvail, 
            SUM(loggedHours) as totalLogged,
            COUNT(*) as analysts
           FROM analyst_capacity WHERE weekStart = ?
           GROUP BY region`,
          [weekStart]
        );

        const inserted: string[] = [];
        const regions = Array.from(new Set([
          ...caseStats.map((r: any) => r.region as string),
          ...capacityStats.map((r: any) => r.region as string),
        ])).filter(Boolean);

        for (const region of regions) {
          const caseRow = caseStats.find((r: any) => r.region === region);
          const capRow = capacityStats.find((r: any) => r.region === region);
          const razorCritical = razorStats.find((r: any) => r.severity === "critical")?.cnt || 0;
          const razorHigh = razorStats.find((r: any) => r.severity === "high")?.cnt || 0;

          const metricsToInsert: Array<{ metricType: string; value: number }> = [
            { metricType: "cases_completed", value: Number(caseRow?.completedCases || 0) },
            { metricType: "cases_total", value: Number(caseRow?.totalCases || 0) },
            { metricType: "high_priority_cases", value: Number(caseRow?.highPriorityCases || 0) },
            { metricType: "avg_hours_per_case", value: Math.round(Number(caseRow?.avgHoursPerCase || 0) * 10) / 10 },
            { metricType: "overdue_cases", value: Number(caseRow?.overdueCount || 0) },
            { metricType: "capacity_utilisation_pct", value: capRow?.totalAvail > 0 ? Math.round((capRow.totalLogged / capRow.totalAvail) * 100) : 0 },
            { metricType: "razor_critical_alerts", value: razorCritical },
            { metricType: "razor_high_alerts", value: razorHigh },
          ];

          for (const metric of metricsToInsert) {
            // Upsert: check if exists
            const existingRows = await rawQuery(
              `SELECT id FROM scorecard_metrics WHERE weekKey=? AND region=? AND metricType=?`,
              [input.weekKey, region, metric.metricType]
            );
            const existing = existingRows[0];

            if (existing) {
              await rawExecute(
                `UPDATE scorecard_metrics SET value=? WHERE id=?`,
                [metric.value, existing.id]
              );
            } else {
              await rawExecute(
                `INSERT INTO scorecard_metrics (weekKey, region, metricType, value, createdBy) VALUES (?,?,?,?,?)`,
                [input.weekKey, region, metric.metricType, metric.value, ctx.user.id]
              );
            }
            inserted.push(`${region}:${metric.metricType}=${metric.value}`);
          }
        }

        return { populated: inserted.length, metrics: inserted };
      }),

    // ── Scorecard AI (enhanced) ──────────────────────────────────────────────
    aiGenerateNarrativeV2: protectedProcedure
      .input(z.object({ weekKey: z.string(), region: z.string().optional() }))
      .mutation(async ({ input }) => {
        try {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
          const rows = await db.select().from(scorecardMetrics).where(eq(scorecardMetrics.weekKey, input.weekKey));
          const savedTargets = await db.select().from(scorecardTargets);
          const TARGETS: Record<string, number> = { highPriorityCompleted: 25, avgTimeHighPriority: 2.0, avgTimeToComplete: 3.5, avgTimeAllProducts: 4.5, customerSatisfaction: 90 };
          for (const t of savedTargets) TARGETS[t.metricKey] = t.targetValue;
          const regions = input.region ? [input.region] : Array.from(new Set(rows.map(r => r.region).filter(Boolean) as string[]));
          const dataContext = regions.map(region => {
            const regionRows = rows.filter(r => r.region === region);
            const metrics = regionRows.map(r => `${r.metricType}: ${r.value} (target: ${TARGETS[r.metricType] ?? 'N/A'})`).join(', ');
            return `${region}: ${metrics}`;
          }).join('\n');
          const llmRes = await invokeLLM({
            messages: [
              { role: 'system', content: 'You are a performance analyst writing executive summaries for a security operations scorecard. Be concise, data-driven, and actionable. Use Markdown formatting.' },
              { role: 'user', content: `Generate a performance narrative for week ${input.weekKey}.\n\nData by region:\n${dataContext}\n\nWrite 2-3 paragraphs covering: overall performance vs targets, regional highlights (best/worst), and specific recommendations. Reference actual numbers.` },
            ],
          });
          return { narrative: llmRes.choices?.[0]?.message?.content ?? 'Unable to generate narrative.', regions };
        } catch (e) {
          logger.error({ err: e }, '[Scorecard AI] Narrative generation failed:');
          return { narrative: 'AI narrative generation temporarily unavailable.', regions: [] };
        }
      }),

    aiFlagAnomalies: protectedProcedure
      .input(z.object({ weekKey: z.string() }))
      .mutation(async ({ input }) => {
        try {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
          // Get current week + previous 4 weeks for trend comparison
          const allRows = await db.select().from(scorecardMetrics).orderBy(desc(scorecardMetrics.weekKey));
          const weekKeys = Array.from(new Set(allRows.map(r => r.weekKey))).sort().reverse().slice(0, 5);
          const trendData = weekKeys.map(wk => {
            const wkRows = allRows.filter(r => r.weekKey === wk);
            return { week: wk, metrics: wkRows.map(r => ({ region: r.region, type: r.metricType, value: r.value })) };
          });
          const context = JSON.stringify(trendData.slice(0, 3), null, 1);
          const llmRes = await invokeLLM({
            messages: [
              { role: 'system', content: 'You are a data analyst specialising in anomaly detection for operational KPIs. Identify sudden changes, outliers, and concerning trends.' },
              { role: 'user', content: `Analyse these scorecard metrics for anomalies (last ${weekKeys.length} weeks):\n\n${context}\n\nReturn JSON with: anomalies (array of {region: string, metric: string, type: "spike"|"drop"|"trend"|"outlier", description: string, severity: "low"|"medium"|"high", currentValue: number, previousValue: number}), summary (string, 1-2 sentences).` },
            ],
            response_format: {
              type: 'json_schema',
              json_schema: {
                name: 'anomaly_detection',
                strict: true,
                schema: {
                  type: 'object',
                  properties: {
                    anomalies: { type: 'array', items: { type: 'object', properties: { region: { type: 'string' }, metric: { type: 'string' }, type: { type: 'string' }, description: { type: 'string' }, severity: { type: 'string' }, currentValue: { type: 'number' }, previousValue: { type: 'number' } }, required: ['region', 'metric', 'type', 'description', 'severity', 'currentValue', 'previousValue'], additionalProperties: false } },
                    summary: { type: 'string' },
                  },
                  required: ['anomalies', 'summary'],
                  additionalProperties: false,
                },
              },
            },
          });
          const parsed = JSON.parse(String(llmRes.choices?.[0]?.message?.content ?? '{}'));
          return { anomalies: parsed.anomalies ?? [], summary: parsed.summary ?? 'No anomalies detected.', weeksAnalysed: weekKeys.length };
        } catch (e) {
          logger.error({ err: e }, '[Scorecard AI] Anomaly detection failed:');
          return { anomalies: [], summary: 'Anomaly detection temporarily unavailable.', weeksAnalysed: 0 };
        }
      }),

    aiSuggestActions: protectedProcedure
      .input(z.object({ weekKey: z.string(), region: z.string().optional() }))
      .mutation(async ({ input }) => {
        try {
          const db = await getDb();
          if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
          const rows = await db.select().from(scorecardMetrics).where(eq(scorecardMetrics.weekKey, input.weekKey));
          const savedTargets = await db.select().from(scorecardTargets);
          const TARGETS: Record<string, number> = { highPriorityCompleted: 25, avgTimeHighPriority: 2.0, avgTimeToComplete: 3.5, avgTimeAllProducts: 4.5, customerSatisfaction: 90 };
          for (const t of savedTargets) TARGETS[t.metricKey] = t.targetValue;
          const regionData = input.region
            ? rows.filter(r => r.region === input.region)
            : rows;
          const context = regionData.map(r => `${r.region} - ${r.metricType}: ${r.value} (target: ${TARGETS[r.metricType] ?? 'N/A'})`).join('\n');
          const llmRes = await invokeLLM({
            messages: [
              { role: 'system', content: 'You are an operations improvement advisor. Suggest specific, actionable corrective measures for underperforming KPIs.' },
              { role: 'user', content: `Based on this scorecard data for week ${input.weekKey}:\n\n${context}\n\nReturn JSON with: actions (array of {region: string, metric: string, action: string, priority: "low"|"medium"|"high", expectedImpact: string}), overallRecommendation (string, 2-3 sentences).` },
            ],
            response_format: {
              type: 'json_schema',
              json_schema: {
                name: 'action_suggestions',
                strict: true,
                schema: {
                  type: 'object',
                  properties: {
                    actions: { type: 'array', items: { type: 'object', properties: { region: { type: 'string' }, metric: { type: 'string' }, action: { type: 'string' }, priority: { type: 'string' }, expectedImpact: { type: 'string' } }, required: ['region', 'metric', 'action', 'priority', 'expectedImpact'], additionalProperties: false } },
                    overallRecommendation: { type: 'string' },
                  },
                  required: ['actions', 'overallRecommendation'],
                  additionalProperties: false,
                },
              },
            },
          });
          const parsed = JSON.parse(String(llmRes.choices?.[0]?.message?.content ?? '{}'));
          return { actions: parsed.actions ?? [], overallRecommendation: parsed.overallRecommendation ?? 'No recommendations available.' };
        } catch (e) {
          logger.error({ err: e }, '[Scorecard AI] Action suggestions failed:');
          return { actions: [], overallRecommendation: 'AI action suggestions temporarily unavailable.' };
        }
      }),
  }),
  // ─── TOOL 9: ONLINE RISK PROFILE ──────────────────────────────────────────
  orp: router({
    list: protectedProcedure
      .input(z.object({ search: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        if (input.search) {
          return db.select().from(orpProfiles).where(
            or(
              like(orpProfiles.subjectName, `%${input.search}%`),
              like(orpProfiles.caseRef, `%${input.search}%`)
            )
          ).orderBy(desc(orpProfiles.updatedAt));
        }
        return db.select().from(orpProfiles).orderBy(desc(orpProfiles.updatedAt));
      }),
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;
        const rows = await db.select().from(orpProfiles).where(eq(orpProfiles.id, input.id)).limit(1);
        return rows[0] ?? null;
      }),
    create: protectedProcedure
      .input(z.object({
        subjectName: z.string().min(1),
        titleCompany: z.string().max(1024).optional(),
        caseRef: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const profileRef = 'ORP_' + nanoid(8).toUpperCase();
        await db.insert(orpProfiles).values({
          profileRef,
          subjectName: input.subjectName,
          titleCompany: input.titleCompany ?? '',
          caseRef: input.caseRef ?? '',
          analyst: ctx.user?.email ?? ctx.user?.name ?? 'unknown',
          createdBy: ctx.user?.id,
        });
        const rows = await db.select().from(orpProfiles).where(eq(orpProfiles.profileRef, profileRef)).limit(1);
        return rows[0];
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        subjectName: z.string().max(1024).optional(),
        titleCompany: z.string().max(1024).optional(),
        caseRef: z.string().max(1024).optional(),
        riskCategory: z.enum(['UNASSESSED','LOW','MEDIUM','HIGH','CRITICAL']).optional(),
        mediaProfileLevel: z.enum(['Low','Average','High']).optional(),
        workflowStatus: z.enum(['analyst_draft','sme_review','analyst_accept','ready']).optional(),
        execSummary: z.string().max(1024).optional(),
        subjectNotes: z.string().max(1024).optional(),
        addressNotes: z.string().max(1024).optional(),
        socialMediaNotes: z.string().max(1024).optional(),
        mediaNegative: z.string().max(1024).optional(),
        mediaAffiliations: z.string().max(1024).optional(),
        familyNotes: z.string().max(1024).optional(),
        cyberNotes: z.string().max(1024).optional(),
        piiAka: z.string().max(1024).optional(),
        piiDob: z.string().max(1024).optional(),
        piiResAddress: z.string().max(1024).optional(),
        piiBusAddress: z.string().max(1024).optional(),
        piiPhones: z.string().max(1024).optional(),
        piiEmails: z.string().max(1024).optional(),
        piiSpouse: z.string().max(1024).optional(),
        piiChildren: z.string().max(1024).optional(),
        doneExec: z.boolean().optional(),
        doneSubject: z.boolean().optional(),
        doneAddress: z.boolean().optional(),
        doneSocial: z.boolean().optional(),
        doneMedia: z.boolean().optional(),
        doneFamily: z.boolean().optional(),
        doneCyber: z.boolean().optional(),
        doneRecommendations: z.boolean().optional(),
        recommendations: z.string().optional(),
        timeSpentSeconds: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const { id, ...updates } = input;
        await db.update(orpProfiles).set(updates).where(eq(orpProfiles.id, id));
        const rows = await db.select().from(orpProfiles).where(eq(orpProfiles.id, id)).limit(1);
        return rows[0];
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.delete(orpProfiles).where(eq(orpProfiles.id, input.id));
        return { success: true };
      }),
    exportToGoogleDocs: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const [report] = await db.select().from(orpProfiles).where(eq(orpProfiles.id, input.id)).limit(1);
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: 'Report not found' });
        
        const { execSync } = await import('child_process');
        const reportJson = JSON.stringify(report);
        const result = execSync(
          `cd /home/ubuntu/team-portal-showcase && python3 scripts/export_report_to_gdocs.py orp '${reportJson.replace(/'/g, "'\\''")}'  2>&1`,
          { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }
        );
        
        const response = JSON.parse(result);
        await db.insert(reportExports).values({
          reportType: 'orp',
          title: report.subjectName ?? `ORP #${report.id}`,
          docsUrl: response.url,
          exportedBy: ctx.user.name ?? undefined,
          exportedByEmail: ctx.user.email ?? undefined,
        }).catch(() => {});
        return { url: response.url };
      }),
    generateSearchUrls: protectedProcedure
      .input(z.object({
        subjectName: z.string().max(1024),
        phones: z.string().max(1024).optional(),
        emails: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input }) => {
        const parts = input.subjectName.trim().split(' ');
        const first = encodeURIComponent(parts[0] ?? '');
        const last = encodeURIComponent(parts[parts.length - 1] ?? '');
        const name = encodeURIComponent(input.subjectName.trim());
        const neg = 'Lawsuit OR Fraud OR Accused OR Warrant OR Crime OR Settlement OR Sued OR Corruption OR Arrest OR Investigation OR Alleged OR Charged OR Scam OR Embezzlement OR Guilty OR Jail OR Laundering OR Bankruptcy OR Resigned OR Suspicion OR Conviction OR Bribe OR DUI OR DWI OR Divorce';
        const fam = 'Wife OR Husband OR Child OR Children OR Father OR Mother OR Family OR Brother OR Sister OR Cousin OR Uncle OR Daughter OR Nephew OR Niece';
        const searches: { category: string; source: string; url: string }[] = [
          // People Search
          { category: 'People Search', source: 'TruePeopleSearch', url: `https://www.truepeoplesearch.com/results?name=${first}-${last}` },
          { category: 'People Search', source: 'WhitePages', url: `https://www.whitepages.com/name/${first}-${last}` },
          { category: 'People Search', source: 'FastPeopleSearch', url: `https://www.fastpeoplesearch.com/name/${first}-${last}` },
          { category: 'People Search', source: 'Spokeo', url: `https://www.spokeo.com/${first}-${last}` },
          { category: 'People Search', source: 'PeekYou', url: `https://www.peekyou.com/${first}_${last}` },
          { category: 'People Search', source: 'WebMii', url: `https://webmii.com/people?n=%22${first}+${last}%22` },
          { category: 'People Search', source: 'FamilyTreeNow', url: `https://www.familytreenow.com/search/genealogy/results?first=${first}&last=${last}` },
          // Social Media Dorks
          { category: 'Social Media', source: 'Facebook Dork', url: `https://www.google.com/search?q=%22${name}%22+%22Facebook%22` },
          { category: 'Social Media', source: 'Instagram Dork', url: `https://www.google.com/search?q=%22${name}%22+%22Instagram%22` },
          { category: 'Social Media', source: 'LinkedIn Dork', url: `https://www.google.com/search?q=%22${name}%22+%22LinkedIn%22` },
          { category: 'Social Media', source: 'Twitter/X Dork', url: `https://www.google.com/search?q=%22${name}%22+%22Twitter%22` },
          // Negative
          { category: 'Negative Mentions', source: 'Google Dork', url: `https://www.google.com/search?q=${encodeURIComponent('"' + input.subjectName + '" ' + neg)}` },
          { category: 'Negative Mentions', source: 'Google News', url: `https://news.google.com/search?q=${name}` },
          // Family
          { category: 'Family Search', source: 'Google Dork', url: `https://www.google.com/search?q=${encodeURIComponent('"' + input.subjectName + '" ' + fam)}` },
          // Cyber
          { category: 'Cyber Risk', source: 'WiGLE.net', url: 'https://wigle.net' },
          { category: 'Cyber Risk', source: 'Shodan', url: 'https://www.shodan.io' },
          { category: 'Cyber Risk', source: 'WHOIS', url: 'https://who.is' },
        ];
        // Phone searches
        if (input.phones) {
          const phones = input.phones.split(';').map(p => p.trim()).filter(Boolean);
          for (const ph of phones) {
            const clean = ph.replace(/[\-\(\)\s]/g, '');
            searches.push({ category: 'Phone Search', source: 'TruePeopleSearch', url: `https://www.truepeoplesearch.com/results?phoneno=${encodeURIComponent(ph)}` });
            searches.push({ category: 'Phone Search', source: 'WhitePages', url: `https://www.whitepages.com/phone/${clean}` });
            searches.push({ category: 'Phone Search', source: 'TrueCaller', url: `https://www.truecaller.com/search/us/${encodeURIComponent(ph)}` });
          }
        }
        // Email searches
        if (input.emails) {
          const emails = input.emails.split(';').map(e => e.trim()).filter(Boolean);
          for (const em of emails) {
            searches.push({ category: 'Email Search', source: 'HaveIBeenPwned', url: `https://haveibeenpwned.com/account/${encodeURIComponent(em)}` });
            searches.push({ category: 'Email Search', source: 'IntelligenceX', url: `https://intelx.io/?s=${encodeURIComponent(em)}` });
            searches.push({ category: 'Email Search', source: 'Dehashed', url: `https://dehashed.com/search?query=${encodeURIComponent(em)}` });
          }
        }
        return searches;
      }),
    generateRecommendations: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const rows = await db.select().from(orpProfiles).where(eq(orpProfiles.id, input.id)).limit(1);
        const profile = rows[0];
        if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Profile not found" });
        const sections = [
          profile.execSummary && `EXECUTIVE SUMMARY:\n${profile.execSummary}`,
          profile.subjectNotes && `SUBJECT PROFILE:\n${profile.subjectNotes}`,
          profile.addressNotes && `ASSOCIATED ADDRESS:\n${profile.addressNotes}`,
          profile.socialMediaNotes && `SOCIAL MEDIA PRESENCE:\n${profile.socialMediaNotes}`,
          profile.mediaNegative && `NEGATIVE MEDIA:\n${profile.mediaNegative}`,
          profile.mediaAffiliations && `AFFILIATIONS:\n${profile.mediaAffiliations}`,
          profile.familyNotes && `FAMILY CONNECTIONS:\n${profile.familyNotes}`,
          profile.cyberNotes && `CYBER RISK:\n${profile.cyberNotes}`,
        ].filter(Boolean).join("\n\n");
        if (!sections.trim()) {
          return { recommendations: "No findings available to generate recommendations. Please complete at least one section first." };
        }
        const response = await invokeLLM({
          messages: [
            { role: "system", content: `You are a senior intelligence analyst writing the Recommendations & Mitigations section of an Online Risk Profile (ORP). Based on the findings provided, generate structured, actionable recommendations. Format your output as follows:\n\n## Risk Summary\nA 2-3 sentence summary of the overall risk posture.\n\n## Immediate Actions\n- Numbered list of urgent actions the client should take now\n\n## Ongoing Mitigations\n- Numbered list of ongoing security measures and monitoring recommendations\n\n## Digital Hygiene Recommendations\n- Numbered list of recommendations for improving online privacy and security posture\n\n## Monitoring Recommendations\n- What should be monitored going forward and at what frequency\n\nBe specific, professional, and actionable. Reference specific findings from the profile. Do not fabricate information not present in the findings.` },
            { role: "user", content: `Generate recommendations for the following Online Risk Profile:\n\nSubject: ${profile.subjectName}\nRisk Category: ${profile.riskCategory}\n\n${sections}` }
          ],
        });
        const recommendations = response?.choices?.[0]?.message?.content ?? "Unable to generate recommendations. Please try again.";
        await db.update(orpProfiles).set({ recommendations }).where(eq(orpProfiles.id, input.id));
        return { recommendations };
      }),
    agentRunInvestigation: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const tid = ctx.user?.tenantId ?? 1;
        return runPipeline("orp", input.id, tid);
      }),
    getPipelineSteps: publicProcedure
      .query(() => getStepsForType("orp").map(s => ({ id: s.id, label: s.label, section: s.section }))),
  }),

  // ─── POI PROFILES ─────────────────────────────────────────────────────────
  poi: router({
    list: protectedProcedure.query(async () => {
      const db = await getDb(); if (!db) return [];
      return db.select().from(poiProfiles).where(isNull(poiProfiles.deletedAt)).orderBy(desc(poiProfiles.createdAt));
    }),
    create: protectedProcedure
      .input(z.object({
        subjectName: z.string().min(1),
        caseRef: z.string().max(1024).optional(),
        reportDate: z.string().max(1024).optional(),
        employer: z.string().max(1024).optional(),
        jobTitle: z.string().max(1024).optional(),
        email: z.string().max(320).optional(),
        phone: z.string().max(1024).optional(),
        address: z.string().max(1024).optional(),
        twitterHandle: z.string().max(1024).optional(),
        instagramHandle: z.string().max(1024).optional(),
        linkedInProfile: z.string().max(1024).optional(),
        tiktokHandle: z.string().max(1024).optional(),
        youtubeChannel: z.string().max(1024).optional(),
        telegramHandle: z.string().max(1024).optional(),
        organizations: z.string().max(1024).optional(),
        associates: z.string().max(1024).optional(),
        keywords: z.string().max(1024).optional(),
        excludeTerms: z.string().max(1024).optional(),
        notes: z.string().max(100000).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.insert(poiProfiles).values({ ...input, analystName: ctx.user?.name ?? '' });
        await db.insert(monitoringAuditLog).values({ userEmail: ctx.user?.email ?? '', userName: ctx.user?.name ?? '', action: 'CREATE_POI', detail: `Created POI profile for ${input.subjectName}` });
        return { success: true };
      }),
    update: protectedProcedure
      .input(z.object({ id: z.number(), notes: z.string().max(100000).optional(), status: z.enum(['draft','active','closed']).optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const { id, ...rest } = input;
        await db.update(poiProfiles).set(rest).where(eq(poiProfiles.id, id));
        await db.insert(monitoringAuditLog).values({ userEmail: ctx.user?.email ?? '', userName: ctx.user?.name ?? '', action: 'UPDATE_POI', detail: `Updated POI profile ID ${id}` });
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await doSoftDelete(db, poiProfiles, eq(poiProfiles.id, input.id));
        await db.insert(monitoringAuditLog).values({ userEmail: ctx.user?.email ?? '', userName: ctx.user?.name ?? '', action: 'DELETE_POI', detail: `Soft-deleted POI profile ID ${input.id}` });
        logSoftDelete({ actor_id: String(ctx.user.id), actor_name: ctx.user.name ?? undefined, actor_role: ctx.user.role ?? undefined, resource: `poi_profiles/${input.id}`, record_id: input.id, table_name: 'poi_profiles' }).catch(() => {});
        return { success: true };
      }),
    listDeleted: protectedProcedure.query(async ({ ctx }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
      const db = await getDb(); if (!db) return [];
      return db.select().from(poiProfiles).where(sql`${poiProfiles.deletedAt} IS NOT NULL`).orderBy(desc(poiProfiles.deletedAt)).limit(100);
    }),
    restore: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
        const db = await getDb(); if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        await doRestoreDeleted(db, poiProfiles, eq(poiProfiles.id, input.id));
        await db.insert(monitoringAuditLog).values({ userEmail: ctx.user?.email ?? '', userName: ctx.user?.name ?? '', action: 'RESTORE_POI', detail: `Restored POI profile ID ${input.id}` });
        logRestore({ actor_id: String(ctx.user.id), actor_name: ctx.user.name ?? undefined, actor_role: ctx.user.role ?? undefined, resource: `poi_profiles/${input.id}`, record_id: input.id, table_name: 'poi_profiles' }).catch(() => {});
        return { success: true };
      }),
  }),

  // ─── CITATIONS ────────────────────────────────────────────────────────────
  citation: router({
    list: protectedProcedure
      .input(z.object({ poiProfileId: z.number().optional() }))
      .query(async ({ input }) => {
        const db = await getDb(); if (!db) return [];
        if (input.poiProfileId) {
          return db.select().from(poiCitations).where(eq(poiCitations.poiProfileId, input.poiProfileId)).orderBy(desc(poiCitations.createdAt));
        }
        return db.select().from(poiCitations).orderBy(desc(poiCitations.createdAt));
      }),
    create: protectedProcedure
      .input(z.object({ poiProfileId: z.number().optional(), url: z.string().min(1), section: z.string().max(1024).optional(), notes: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.insert(poiCitations).values({ ...input, addedBy: ctx.user?.name ?? '' });
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.delete(poiCitations).where(eq(poiCitations.id, input.id));
        return { success: true };
      }),
  }),

  // ─── WATCHLIST ────────────────────────────────────────────────────────────
  watchlistRouter: router({
    list: protectedProcedure.query(async () => {
      const db = await getDb(); if (!db) return [];
      return db.select().from(watchlist).where(isNull(watchlist.deletedAt)).orderBy(desc(watchlist.createdAt));
    }),
    create: protectedProcedure
      .input(z.object({ name: z.string().min(1), company: z.string().max(1024).optional(), reason: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.insert(watchlist).values({ ...input, addedBy: ctx.user?.name ?? '' });
        await db.insert(monitoringAuditLog).values({ userEmail: ctx.user?.email ?? '', userName: ctx.user?.name ?? '', action: 'ADD_WATCHLIST', detail: `Added ${input.name} to watchlist` });
        return { success: true };
      }),
    updateSentiment: protectedProcedure
      .input(z.object({ id: z.number(), sentiment: z.enum(['positive','negative','neutral']) }))
      .mutation(async ({ input }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.update(watchlist).set({ sentiment: input.sentiment }).where(eq(watchlist.id, input.id));
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await doSoftDelete(db, watchlist, eq(watchlist.id, input.id));
        logSoftDelete({ actor_id: String(ctx.user.id), actor_name: ctx.user.name ?? undefined, actor_role: ctx.user.role ?? undefined, resource: `watchlist/${input.id}`, record_id: input.id, table_name: 'watchlist' }).catch(() => {});
        return { success: true };
      }),
  }),

  // ─── AUDIT LOG ────────────────────────────────────────────────────────────
  auditLog: router({
    list: protectedProcedure.query(async () => {
      const db = await getDb(); if (!db) return [];
      return db.select().from(monitoringAuditLog).orderBy(desc(monitoringAuditLog.createdAt)).limit(200);
    }),
  }),

  // ─── TOOL 3: MONITORING ESCALATION ────────────────────────────────────────
  monitorEscalation: router({
    // Get all category stats (total/pending/escalated per category)
    categoryStats: protectedProcedure.query(async () => {
      const db = await getDb(); if (!db) return [];
      const alerts = await db.select().from(monitoringAlerts);
      const CATEGORIES = [
        { key: 'idc', name: 'IDC Threat & Anti-DC', icon: '🏢', color: '#e91e63' },
        { key: 'protest', name: 'Protest Monitoring', icon: '✊', color: '#f5576c' },
        { key: 'marketplace', name: 'Marketplace & eBay', icon: '🛒', color: '#ff9800' },
        { key: 'worldleaders', name: 'World Leaders', icon: '🌍', color: '#2196f3' },
        { key: 'elections', name: 'EU Elections', icon: '🗳️', color: '#9c27b0' },
        { key: 'schoolthreats', name: 'Bay Area Schools', icon: '🏫', color: '#f44336' },
        { key: 'insider', name: 'Insider Protection', icon: '🔐', color: '#607d8b' },
        { key: 'weather', name: 'DC Weather', icon: '⛈️', color: '#00bcd4' },
        { key: 'criticalevents', name: 'VCC Critical Events', icon: '🚨', color: '#ff5722' },
      ];
      return CATEGORIES.map(cat => {
        const catAlerts = alerts.filter(a => a.categoryKey === cat.key);
        return {
          ...cat,
          total: catAlerts.length,
          pending: catAlerts.filter(a => a.status === 'pending').length,
          escalated: catAlerts.filter(a => a.status === 'escalated').length,
        };
      });
    }),

    // Get alerts for a specific category
    listAlerts: protectedProcedure
      .input(z.object({ categoryKey: z.string().max(1024), status: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb(); if (!db) return [];
        if (input.status) {
          return db.select().from(monitoringAlerts)
            .where(and(eq(monitoringAlerts.categoryKey, input.categoryKey), eq(monitoringAlerts.status, input.status as any)))
            .orderBy(desc(monitoringAlerts.createdAt)).limit(100);
        }
        return db.select().from(monitoringAlerts)
          .where(eq(monitoringAlerts.categoryKey, input.categoryKey))
          .orderBy(desc(monitoringAlerts.createdAt)).limit(100);
      }),

    // Create a new alert/escalation
    createAlert: protectedProcedure
      .input(z.object({
        categoryKey: z.string().max(1024),
        title: z.string().min(1),
        summary: z.string().max(100000).optional(),
        severity: z.enum(['low','medium','high','critical']).default('medium'),
        status: z.enum(['pending','reviewed','escalated','closed']).default('pending'),
        sourceUrl: z.string().max(2048).optional(),
        sourceLabel: z.string().max(1024).optional(),
        region: z.string().max(1024).optional(),
        assignedTo: z.string().max(1024).optional(),
        escalationRef: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.insert(monitoringAlerts).values({
          ...input,
          createdBy: ctx.user?.id ?? null,
        });
        await db.insert(monitoringAuditLog).values({
          userEmail: ctx.user?.email ?? '',
          userName: ctx.user?.name ?? '',
          action: 'CREATE_ALERT',
          detail: `Created ${input.severity} alert in ${input.categoryKey}: ${input.title}`,
        });
        // Send notification to owner when alert is created
        const categoryName = input.categoryKey.toUpperCase();
        const severityEmoji = { low: '🟢', medium: '🟡', high: '🟠', critical: '🔴' }[input.severity] || '⚠️';
        await notifyOwner({
          title: `${severityEmoji} New ${input.severity.toUpperCase()} Alert: ${categoryName}`,
          content: `**Alert Title:** ${input.title}\n\n**Category:** ${categoryName}\n**Severity:** ${input.severity}\n**Region:** ${input.region || 'N/A'}\n**Assigned To:** ${input.assignedTo || 'Unassigned'}\n\n**Summary:**\n${input.summary || 'No summary provided'}\n\n**Source:** ${input.sourceLabel || 'N/A'}\n**Created by:** ${ctx.user?.name || 'Unknown'}`,
        }).catch(err => logger.warn({ err: err }, '[Monitoring] Failed to send alert notification:'));
        return { success: true };
      }),

    // Update alert status
    updateStatus: protectedProcedure
      .input(z.object({
        id: z.number(),
        status: z.enum(['pending','reviewed','escalated','closed']),
        escalationRef: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        // Get the alert details before updating for notification
        const [alert] = await db.select().from(monitoringAlerts).where(eq(monitoringAlerts.id, input.id)).limit(1);
        await db.update(monitoringAlerts)
          .set({ status: input.status, escalationRef: input.escalationRef, updatedAt: new Date() })
          .where(eq(monitoringAlerts.id, input.id));
        await db.insert(monitoringAuditLog).values({
          userEmail: ctx.user?.email ?? '',
          userName: ctx.user?.name ?? '',
          action: 'UPDATE_ALERT_STATUS',
          detail: `Alert #${input.id} status → ${input.status}`,
        });
        // Send notification when alert is escalated
        if (input.status === 'escalated' && alert) {
          const categoryName = alert.categoryKey?.toUpperCase() || 'UNKNOWN';
          const severityEmojiMap: Record<string, string> = { low: '🟢', medium: '🟡', high: '🟠', critical: '🔴' };
          const severityEmoji = severityEmojiMap[alert.severity || 'medium'] || '⚠️';
          await notifyOwner({
            title: `🚨 Alert ESCALATED: ${categoryName} — ${alert.title}`,
            content: `**Alert #${input.id} has been escalated**\n\n**Title:** ${alert.title}\n**Category:** ${categoryName}\n**Severity:** ${severityEmoji} ${alert.severity?.toUpperCase() || 'MEDIUM'}\n**Region:** ${alert.region || 'N/A'}\n**Assigned To:** ${alert.assignedTo || 'Unassigned'}\n**Escalation Ref:** ${input.escalationRef || 'N/A'}\n\n**Summary:**\n${alert.summary || 'No summary provided'}\n\n**Escalated by:** ${ctx.user?.name || 'Unknown'}`,
          }).catch(err => logger.warn({ err: err }, '[Monitoring] Failed to send escalation notification:'));
        }
        return { success: true };
      }),

    // Get all alerts (global view)
    allAlerts: protectedProcedure
      .input(z.object({ limit: z.number().default(200) }))
      .query(async ({ input }) => {
        const db = await getDb(); if (!db) return [];
        return db.select().from(monitoringAlerts)
          .orderBy(desc(monitoringAlerts.createdAt))
          .limit(input.limit);
      }),
  }),

  // ─── INVESTIGATION REPORTS ──────────────────────────────────────────────────
  ir: router({
    list: protectedProcedure
      .input(z.object({ search: z.string().optional() }))
      .query(async ({ input }) => {
        const db = await getDb(); if (!db) return [];
        if (input.search) {
          return db.select().from(irReports).where(
            and(
              isNull(irReports.deletedAt),
              or(like(irReports.caseName, `%${input.search}%`), like(irReports.caseRef, `%${input.search}%`), like(irReports.investigator, `%${input.search}%`))
            )
          ).orderBy(desc(irReports.updatedAt));
        }
        return db.select().from(irReports).where(isNull(irReports.deletedAt)).orderBy(desc(irReports.updatedAt));
      }),
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb(); if (!db) return null;
        const rows = await db.select().from(irReports).where(and(eq(irReports.id, input.id), isNull(irReports.deletedAt))).limit(1);
        return rows[0] ?? null;
      }),
    save: protectedProcedure
      .input(z.object({
        id: z.number().optional(),
        caseName: z.string().min(1),
        incidentDate: z.string().max(1024).optional(),
        businessUnit: z.string().max(1024).optional(),
        caseRef: z.string().max(1024).optional(),
        secondaryRef: z.string().max(1024).optional(),
        incidentLocation: z.string().max(1024).optional(),
        investigator: z.string().max(1024).optional(),
        department: z.string().max(1024).optional(),
        category: z.string().max(1024).optional(),
        subcategory: z.string().max(1024).optional(),
        workflowStatus: z.enum(['analyst_draft','sme_review_1','rtl_review','finalized']).optional(),
        isHighPriority: z.boolean().optional(),
        basisOfInvestigation: z.string().max(1024).optional(),
        summaryOfInvestigation: z.string().max(1024).optional(),
        findings: z.string().max(100000).optional(),
        timeline: z.string().max(1024).optional(),
        timelineDescription: z.string().max(1024).optional(),
        evidence: z.string().max(100000).optional(),
        additionalEvidence: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const { id, ...data } = input;
        const saveData: any = { ...data, analyst: ctx.user?.email ?? ctx.user?.name ?? 'unknown' };
        if (id) {
          await db.update(irReports).set(saveData).where(eq(irReports.id, id));
          const rows = await db.select().from(irReports).where(eq(irReports.id, id)).limit(1);
          return rows[0];
        } else {
          await db.insert(irReports).values({ ...saveData, caseName: saveData.caseName || 'Untitled', createdBy: ctx.user?.id });
          const rows = await db.select().from(irReports).orderBy(desc(irReports.createdAt)).limit(1);
          return rows[0];
        }
      }),
    aiAssist: protectedProcedure
      .input(z.object({ fieldId: z.string().max(1024), notes: z.string() }))
      .mutation(async ({ input }) => {
        const prompts: Record<string, string> = {
          basisOfInvestigation: 'You are a professional security investigator. Write a formal Basis of Investigation paragraph based on these notes. Use professional language suitable for an official investigation report.',
          summaryOfInvestigation: 'You are a professional security investigator. Write a formal Summary of Investigation based on these notes. Use professional language suitable for an official investigation report.',
          findings: 'You are a professional security investigator. Write a formal Findings section based on these notes. Use professional language suitable for an official investigation report.',
        };
        const systemPrompt = prompts[input.fieldId] || 'You are a professional security investigator. Write formal prose based on these notes.';
        const resp = await invokeLLM({ messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: input.notes }] });
        return { text: resp.choices?.[0]?.message?.content ?? '' };
      }),
    generatePlan: protectedProcedure
      .input(z.object({ caseSummary: z.string() }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({ messages: [
          { role: 'system', content: "You are a professional security investigator. Generate a structured investigation plan using the 5 W's framework (Who, What, When, Where, Why/How). Format with clear headings and bullet points." },
          { role: 'user', content: `Case Summary: ${input.caseSummary}` },
        ]});
        return { plan: resp.choices?.[0]?.message?.content ?? '' };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await doSoftDelete(db, irReports, eq(irReports.id, input.id));
        logSoftDelete({ actor_id: String(ctx.user.id), actor_name: ctx.user.name ?? undefined, actor_role: ctx.user.role ?? undefined, resource: `ir_reports/${input.id}`, record_id: input.id, table_name: 'ir_reports' }).catch(() => {});
        return { success: true };
      }),
    listDeleted: protectedProcedure.query(async ({ ctx }) => {
      if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
      const db = await getDb(); if (!db) return [];
      return db.select().from(irReports).where(sql`${irReports.deletedAt} IS NOT NULL`).orderBy(desc(irReports.deletedAt)).limit(100);
    }),
    restore: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        if (!['admin', 'manager'].includes(ctx.user.role ?? '')) throw new TRPCError({ code: 'FORBIDDEN', message: 'Admin only' });
        const db = await getDb(); if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'DB unavailable' });
        await doRestoreDeleted(db, irReports, eq(irReports.id, input.id));
        logRestore({ actor_id: String(ctx.user.id), actor_name: ctx.user.name ?? undefined, actor_role: ctx.user.role ?? undefined, resource: `ir_reports/${input.id}`, record_id: input.id, table_name: 'ir_reports' }).catch(() => {});
        return { success: true };
      }),
    importFromDdrs: protectedProcedure
      .input(z.object({ irId: z.number(), ddrsId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const [ddrs] = await db.select().from(ddrsReports).where(eq(ddrsReports.id, input.ddrsId)).limit(1);
        if (!ddrs) throw new TRPCError({ code: "NOT_FOUND", message: 'DDRS report not found' });
        const sections = ddrs.sectionResponses ?? {};
        const findingsArr: string[] = [];
        if (ddrs.adverseMediaNotes) findingsArr.push(`**Adverse Media:**\n${ddrs.adverseMediaNotes}`);
        if (ddrs.sanctionsNotes) findingsArr.push(`**Sanctions:**\n${ddrs.sanctionsNotes}`);
        if (ddrs.pepsNotes) findingsArr.push(`**PEPs:**\n${ddrs.pepsNotes}`);
        if (ddrs.legalNotes) findingsArr.push(`**Legal:**\n${ddrs.legalNotes}`);
        if (ddrs.financialNotes) findingsArr.push(`**Financial:**\n${ddrs.financialNotes}`);
        if (ddrs.reputationalNotes) findingsArr.push(`**Reputational:**\n${ddrs.reputationalNotes}`);
        // Also pull from sectionResponses JSON
        for (const [key, val] of Object.entries(sections)) {
          if (val && typeof val === 'string' && val.trim()) findingsArr.push(`**${key}:**\n${val}`);
        }
        const importedFindings = findingsArr.length > 0
          ? `## Imported from Due Diligence ${ddrs.reportRef}\n\n${findingsArr.join('\n\n')}`
          : '';
        const basisText = `Investigation initiated based on Due Diligence ${ddrs.reportRef} (${ddrs.ddrsType}) for subject: ${ddrs.subjectName}. Risk rating: ${ddrs.riskRating ?? 'Unrated'}.`;
        const updateData: any = {
          caseName: `[DDRS Import] ${ddrs.subjectName}`,
          basisOfInvestigation: basisText,
        };
        if (importedFindings) updateData.findings = importedFindings;
        if (ddrs.execSummary) updateData.summaryOfInvestigation = ddrs.execSummary;
        if (ddrs.region) updateData.incidentLocation = ddrs.region;
        await db.update(irReports).set(updateData).where(eq(irReports.id, input.irId));
        const [updated] = await db.select().from(irReports).where(eq(irReports.id, input.irId)).limit(1);
        return updated;
      }),
    exportToGoogleDocs: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const [report] = await db.select().from(irReports).where(eq(irReports.id, input.id)).limit(1);
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: 'Report not found' });
        
        const { execSync } = await import('child_process');
        const reportJson = JSON.stringify(report);
        const result = execSync(
          `cd /home/ubuntu/team-portal-showcase && python3 scripts/export_report_to_gdocs.py ir '${reportJson.replace(/'/g, "'\\''")}'  2>&1`,
          { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }
        );
        
        const response = JSON.parse(result);
        // Log export to history
        await db.insert(reportExports).values({
          reportType: 'ir',
          title: report.caseName ?? `IR #${report.id}`,
          docsUrl: response.url,
          exportedBy: ctx.user.name ?? undefined,
          exportedByEmail: ctx.user.email ?? undefined,
        }).catch(() => {});
        return { url: response.url };
      }),
    agentRunInvestigation: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const tid = ctx.user?.tenantId ?? 1;
        return runPipeline("ir", input.id, tid);
      }),
    getPipelineSteps: publicProcedure
      .query(() => getStepsForType("ir").map(s => ({ id: s.id, label: s.label, section: s.section }))),
  }),

  // ─── DUE DILIGENCE REPORTS ───────────────────────────────────────────────────────────
  ddrs: router({
    list: protectedProcedure
      .input(z.object({ search: z.string().optional(), ddrsType: z.enum(['individual','entity','affiliations','human_rights']).optional() }))
      .query(async ({ input }) => {
        const db = await getDb(); if (!db) return [];
        const conditions: any[] = [];
        if (input.search) conditions.push(or(like(ddrsReports.subjectName, `%${input.search}%`), like(ddrsReports.company, `%${input.search}%`)));
        if (input.ddrsType) conditions.push(eq(ddrsReports.ddrsType, input.ddrsType));
        if (conditions.length > 0) {
          return db.select().from(ddrsReports).where(and(...conditions)).orderBy(desc(ddrsReports.updatedAt)).limit(200);
        }
        return db.select().from(ddrsReports).orderBy(desc(ddrsReports.updatedAt)).limit(200);
      }),
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb(); if (!db) return null;
        const rows = await db.select().from(ddrsReports).where(eq(ddrsReports.id, input.id)).limit(1);
        return rows[0] ?? null;
      }),
    create: protectedProcedure
      .input(z.object({
        subjectName: z.string().min(1),
        ddrsType: z.enum(['individual','entity','affiliations','human_rights']).default('entity'),
        company: z.string().max(1024).optional(),
        region: z.string().max(1024).optional(),
        reportType: z.enum(['Standard','Enhanced','Expedited','Continuous']).optional(),
        caseId: z.number().optional(),
        caseRef: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const typePrefix = { individual: 'IND', entity: 'ENT', affiliations: 'AFF', human_rights: 'HRA' };
        const reportRef = `DDRS_${typePrefix[input.ddrsType]}_${nanoid(6).toUpperCase()}`;
        await db.insert(ddrsReports).values({
          reportRef,
          subjectName: input.subjectName,
          ddrsType: input.ddrsType,
          company: input.company ?? '',
          region: input.region ?? '',
          reportType: input.reportType ?? 'Standard',
          caseId: input.caseId,
          caseRef: input.caseRef,
          analyst: ctx.user?.email ?? ctx.user?.name ?? 'unknown',
          createdBy: ctx.user?.id,
        });
        const rows = await db.select().from(ddrsReports).where(eq(ddrsReports.reportRef, reportRef)).limit(1);
        return rows[0];
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        subjectName: z.string().max(1024).optional(), company: z.string().max(1024).optional(), region: z.string().max(1024).optional(),
        ddrsType: z.enum(['individual','entity','affiliations','human_rights']).optional(),
        reportType: z.enum(['Standard','Enhanced','Expedited','Continuous']).optional(),
        riskRating: z.enum(['Low','Medium','High','Critical']).optional(),
        workflowStatus: z.enum(['analyst_draft','sme_review','analyst_accept','ready']).optional(),
        sectionResponses: z.record(z.string(), z.string()).optional(),
        sectionCompleted: z.record(z.string(), z.boolean()).optional(),
        execSummary: z.string().optional(),
        timeSpentSeconds: z.number().optional(),
        subjectWebsite: z.string().max(1024).optional(),
        reportDate: z.string().max(64).optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const { id, ...updates } = input;
        await db.update(ddrsReports).set({ ...updates, updatedAt: new Date() } as any).where(eq(ddrsReports.id, id));
        const rows = await db.select().from(ddrsReports).where(eq(ddrsReports.id, id)).limit(1);
        return rows[0];
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.delete(ddrsReports).where(eq(ddrsReports.id, input.id));
        return { success: true };
      }),
    exportToGoogleDocs: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const [report] = await db.select().from(ddrsReports).where(eq(ddrsReports.id, input.id)).limit(1);
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: 'Report not found' });
        const { execSync } = await import('child_process');
        const reportJson = JSON.stringify(report);
        const result = execSync(
          `cd /home/ubuntu/team-portal-showcase && python3 scripts/export_report_to_gdocs.py ddrs '${reportJson.replace(/'/g, "'\\''")}'  2>&1`,
          { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }
        );
        const response = JSON.parse(result);
        await db.insert(reportExports).values({
          reportType: 'ddrs',
          title: `${report.ddrsType?.toUpperCase() ?? 'DDRS'}: ${report.subjectName ?? `#${report.id}`}`,
          docsUrl: response.url,
          exportedBy: ctx.user.name ?? undefined,
          exportedByEmail: ctx.user.email ?? undefined,
        }).catch(() => {});
        return { url: response.url };
      }),
    save: protectedProcedure
      .input(z.object({
        report: z.object({
          id: z.number().optional(),
          ddrsType: z.enum(['individual','entity','affiliations','human_rights']).optional(),
          reportType: z.string().max(1024).optional(),
          subjectName: z.string().max(1024).optional(),
          subjectWebsite: z.string().max(1024).optional(),
          subjectCountry: z.string().max(1024).optional(),
          reportDate: z.string().max(1024).optional(),
          workflowStage: z.string().max(1024).optional(),
          responses: z.record(z.string(), z.string()).optional(),
          completedSections: z.record(z.string(), z.boolean()).optional(),
        })
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const { id, subjectName, subjectCountry, workflowStage, responses, completedSections, ddrsType } = input.report;
        const updates: any = {
          subjectName: subjectName ?? '',
          company: subjectName ?? '',
          region: subjectCountry ?? '',
          subjectWebsite: input.report.subjectWebsite ?? '',
          reportDate: input.report.reportDate ?? '',
          sectionResponses: responses ?? {},
          sectionCompleted: completedSections ?? {},
          execSummary: String(responses?.executive ?? ''),
          corporateNotes: String(responses?.profile ?? ''),
          reputationalNotes: String(responses?.riskprofile ?? ''),
          workflowStatus: (workflowStage ?? 'analyst_draft') as any,
        };
        if (ddrsType) updates.ddrsType = ddrsType;
        if (id) {
          await db.update(ddrsReports).set({ ...updates, updatedAt: new Date() }).where(eq(ddrsReports.id, id));
          const rows = await db.select().from(ddrsReports).where(eq(ddrsReports.id, id)).limit(1);
          return { report: rows[0] };
        } else {
          const typePrefix = { individual: 'IND', entity: 'ENT', affiliations: 'AFF', human_rights: 'HRA' };
          const prefix = typePrefix[(ddrsType ?? 'entity') as keyof typeof typePrefix] ?? 'ENT';
          const reportRef = `DDRS_${prefix}_${nanoid(6).toUpperCase()}`;
          await db.insert(ddrsReports).values({ reportRef, ddrsType: ddrsType ?? 'entity', analyst: ctx.user?.email ?? 'unknown', createdBy: ctx.user?.id, ...updates });
          const rows = await db.select().from(ddrsReports).where(eq(ddrsReports.reportRef, reportRef)).limit(1);
          return { report: rows[0] };
        }
      }),
    agentRunInvestigation: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const tid = ctx.user?.tenantId ?? 1;
        return runPipeline("ddrs", input.id, tid);
      }),
    getPipelineSteps: publicProcedure
      .query(() => getStepsForType("ddrs").map(s => ({ id: s.id, label: s.label, section: s.section }))),
  }),

  // ─── RISK ASSESSMENT REPORTS ────────────────────────────────────────────────
  ra: router({
    list: protectedProcedure
      .input(z.object({ search: z.string().max(1024).optional(), reportType: z.enum(['TRA','ERA']).optional() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) return [];
        const tid = ctx.user?.tenantId ?? 1;
        const tenantFilter = eq(raReports.tenantId, tid);
        if (input.reportType) {
          return db.select().from(raReports).where(and(tenantFilter, eq(raReports.reportType, input.reportType))).orderBy(desc(raReports.updatedAt));
        }
        if (input.search) {
          return db.select().from(raReports).where(and(
            tenantFilter,
            or(like(raReports.location, `%${input.search}%`), like(raReports.eventName, `%${input.search}%`), like(raReports.country, `%${input.search}%`))
          )).orderBy(desc(raReports.updatedAt));
        }
        return db.select().from(raReports).where(tenantFilter).orderBy(desc(raReports.updatedAt));
      }),
    get: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) return null;
        const tid = ctx.user?.tenantId ?? 1;
        const rows = await db.select().from(raReports).where(and(eq(raReports.id, input.id), eq(raReports.tenantId, tid))).limit(1);
        return rows[0] ?? null;
      }),
    create: protectedProcedure
      .input(z.object({ reportType: z.enum(['TRA','ERA']).default('TRA'), location: z.string().max(1024).optional(), country: z.string().max(1024).optional(), eventName: z.string().max(1024).optional(), venue: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const reportRef = (input.reportType === 'ERA' ? 'ERA_' : 'TRA_') + nanoid(8).toUpperCase();
        const tid = ctx.user?.tenantId ?? 1;
        await db.insert(raReports).values({ reportRef, reportType: input.reportType, location: input.location ?? '', country: input.country ?? '', eventName: input.eventName ?? '', venue: input.venue ?? '', analyst: ctx.user?.email ?? ctx.user?.name ?? 'unknown', createdBy: ctx.user?.id, tenantId: tid });
        const rows = await db.select().from(raReports).where(eq(raReports.reportRef, reportRef)).limit(1);
        return rows[0];
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        reportType: z.enum(['TRA','ERA']).optional(),
        location: z.string().max(1024).optional(), country: z.string().max(1024).optional(), eventName: z.string().max(1024).optional(),
        venue: z.string().max(1024).optional(), eventDate: z.string().max(1024).optional(), pubDate: z.string().max(1024).optional(), asOfDate: z.string().max(1024).optional(),
        riskRating: z.enum(['Low','Medium','High','Critical']).optional(),
        workflowStatus: z.enum(['analyst_draft','sme_review','analyst_accept','ready']).optional(),
        execSummary: z.string().max(1024).optional(), countryOverview: z.string().max(1024).optional(), securityEnvironment: z.string().max(1024).optional(),
        terrorismNotes: z.string().max(1024).optional(), crimeNotes: z.string().max(1024).optional(), civilUnrestNotes: z.string().max(1024).optional(),
        healthNotes: z.string().max(1024).optional(), naturalDisasterNotes: z.string().max(1024).optional(), transportNotes: z.string().max(1024).optional(),
        recommendations: z.string().max(1024).optional(),
        // ERA-specific sections
        venueSecurityNotes: z.string().max(1024).optional(), crowdManagementNotes: z.string().max(1024).optional(),
        reputationalRiskNotes: z.string().max(1024).optional(),
        doneExec: z.boolean().optional(), doneCountry: z.boolean().optional(), doneSecurity: z.boolean().optional(),
        doneTerrorism: z.boolean().optional(), doneCrime: z.boolean().optional(), doneCivilUnrest: z.boolean().optional(),
        doneHealth: z.boolean().optional(), doneNaturalDisaster: z.boolean().optional(), doneTransport: z.boolean().optional(),
        doneRecommendations: z.boolean().optional(),
        // ERA-specific completion flags
        doneVenueSecurity: z.boolean().optional(), doneCrowdManagement: z.boolean().optional(),
        doneReputationalRisk: z.boolean().optional(),
        timeSpentSeconds: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const { id, ...updates } = input;
        const tid = ctx.user?.tenantId ?? 1;
        await db.update(raReports).set(updates).where(and(eq(raReports.id, id), eq(raReports.tenantId, tid)));
        const rows = await db.select().from(raReports).where(and(eq(raReports.id, id), eq(raReports.tenantId, tid))).limit(1);
        return rows[0];
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const tid = ctx.user?.tenantId ?? 1;
        await db.delete(raReports).where(and(eq(raReports.id, input.id), eq(raReports.tenantId, tid)));
        return { success: true };
      }),
    exportToGoogleDocs: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const tid = ctx.user?.tenantId ?? 1;
        const [report] = await db.select().from(raReports).where(and(eq(raReports.id, input.id), eq(raReports.tenantId, tid))).limit(1);
        if (!report) throw new TRPCError({ code: "NOT_FOUND", message: 'Report not found' });
        
        const { execSync } = await import('child_process');
        const reportJson = JSON.stringify(report);
        const result = execSync(
          `cd /home/ubuntu/team-portal-showcase && python3 scripts/export_report_to_gdocs.py ra '${reportJson.replace(/'/g, "'\\''")}'  2>&1`,
          { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }
        );
        
        const response = JSON.parse(result);
        await db.insert(reportExports).values({
          reportType: report.reportType?.toLowerCase() ?? 'ra',
          title: report.location ?? `RA #${report.id}`,
          docsUrl: response.url,
          exportedBy: ctx.user.name ?? undefined,
          exportedByEmail: ctx.user.email ?? undefined,
        }).catch(() => {});
        return { url: response.url };
      }),
    save: protectedProcedure
      .input(z.object({
        report: z.object({
          id: z.number().optional(),
          reportType: z.string().max(1024).optional(),
          subjectName: z.string().max(1024).optional(),
          subjectCountry: z.string().max(1024).optional(),
          reportDate: z.string().max(1024).optional(),
          workflowStage: z.string().max(1024).optional(),
          responses: z.record(z.string(), z.string()).optional(),
          completedSections: z.record(z.string(), z.boolean()).optional(),
        })
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb(); if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        const { id, reportType, subjectName, subjectCountry, workflowStage, responses } = input.report;
        const extras = {
          location: subjectName ?? '',
          country: subjectCountry ?? '',
          execSummary: String(responses?.executive ?? responses?.exec ?? ''),
          workflowStatus: (workflowStage ?? 'analyst_draft') as any,
        };
        const tid = ctx.user?.tenantId ?? 1;
        if (id) {
          await db.update(raReports).set({ reportType: (reportType ?? 'TRA') as any, ...extras, updatedAt: new Date() }).where(and(eq(raReports.id, id), eq(raReports.tenantId, tid)));
          const rows = await db.select().from(raReports).where(and(eq(raReports.id, id), eq(raReports.tenantId, tid))).limit(1);
          return { report: rows[0] };
        } else {
          const reportRef = (reportType === 'ERA' ? 'ERA_' : 'TRA_') + nanoid(8).toUpperCase();
          await db.insert(raReports).values({ reportRef, reportType: (reportType ?? 'TRA') as any, analyst: ctx.user?.email ?? 'unknown', createdBy: ctx.user?.id, tenantId: tid, ...extras });
          const rows = await db.select().from(raReports).where(eq(raReports.reportRef, reportRef)).limit(1);
          return { report: rows[0] };
        }
      }),
    agentRunInvestigation: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB unavailable" });
        const tid = ctx.user?.tenantId ?? 1;
        return runPipeline("ra", input.id, tid);
      }),
    getPipelineSteps: publicProcedure
      .query(() => getStepsForType("ra").map(s => ({ id: s.id, label: s.label, section: s.section }))),
  }),
  cms: cmsRouter,
  schedule: scheduleRouter,
  razor: razorRouter,
  notifications: notificationsRouter,
  fincrime: fincrimeRouter,
  crypto: cryptoRouter,
  // ─── REPORT EXPORTS HISTORYY ──────────────────────────────────────────────────────────
  exports: router({
    list: protectedProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        return db.select().from(reportExports).orderBy(desc(reportExports.createdAt)).limit(input.limit ?? 20);
      }),

    log: protectedProcedure
      .input(z.object({
        reportType: z.string().max(1024),
        title: z.string().max(512),
        docsUrl: z.string().max(1024),
        fileCount: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: 'DB unavailable' });
        await db.insert(reportExports).values({
          reportType: input.reportType,
          title: input.title,
          docsUrl: input.docsUrl,
          exportedBy: ctx.user.name ?? undefined,
          exportedByEmail: ctx.user.email ?? undefined,
          fileCount: input.fileCount ?? 1,
        });
        return { success: true };
      }),
  }),

  // ─── AGENTIC AI: Report Orchestrators ────────────────────────────────────────
  aiReport: router({
    // Auto-generate Due Diligence narrative from subject data
    generateDdrsNarrative: protectedProcedure
      .input(z.object({
        subjectName: z.string().max(1024),
        company: z.string().max(1024).optional(),
        region: z.string().max(1024).optional(),
        reportType: z.string().max(1024).optional(),
        existingFindings: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior due diligence analyst. Generate a professional, structured due diligence report narrative. Include: Executive Summary, Subject Background, Adverse Media Findings, Regulatory & Legal Findings, Reputational Risk Assessment, and Recommendations. Use formal investigative language. Do not fabricate specific facts — note where further research is required." },
            { role: "user", content: `Subject: ${input.subjectName}\nCompany: ${input.company ?? "Unknown"}\nRegion: ${input.region ?? "Unknown"}\nReport Type: ${input.reportType ?? "Standard Due Diligence"}\n\nExisting Findings:\n${input.existingFindings ?? "No prior findings provided. Generate a template narrative with placeholder sections."}` },
          ],
        });
        return { narrative: String(resp.choices?.[0]?.message?.content ?? "") };
      }),

    // Auto-generate IR investigation narrative
    generateIrNarrative: protectedProcedure
      .input(z.object({
        caseName: z.string().max(1024),
        investigator: z.string().max(1024).optional(),
        incidentType: z.string().max(1024).optional(),
        incidentDate: z.string().max(1024).optional(),
        existingFindings: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior security investigator. Generate a professional Investigation Report narrative. Structure: 1) Incident Overview, 2) Timeline of Events, 3) Evidence Gathered, 4) Witness Accounts, 5) Analysis & Findings, 6) Conclusions, 7) Recommendations. Use formal investigative language." },
            { role: "user", content: `Case: ${input.caseName}\nInvestigator: ${input.investigator ?? "Unknown"}\nIncident Type: ${input.incidentType ?? "Unknown"}\nIncident Date: ${input.incidentDate ?? "Unknown"}\n\nExisting Findings:\n${input.existingFindings ?? "No prior findings. Generate a structured template."}` },
          ],
        });
        return { narrative: String(resp.choices?.[0]?.message?.content ?? "") };
      }),

    // Auto-generate Risk Assessment narrative
    generateRaNarrative: protectedProcedure
      .input(z.object({
        location: z.string().max(1024),
        country: z.string().max(1024).optional(),
        eventName: z.string().max(1024).optional(),
        reportType: z.string().max(1024).optional(),
        existingFindings: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You are a senior security risk analyst. Generate a professional Risk Assessment report. Structure: 1) Executive Summary, 2) Location/Event Overview, 3) Threat Landscape, 4) Vulnerability Assessment, 5) Risk Matrix (Likelihood × Impact), 6) Mitigation Measures, 7) Residual Risk, 8) Recommendations. Be specific and actionable." },
            { role: "user", content: `Location: ${input.location}\nCountry: ${input.country ?? "Unknown"}\nEvent: ${input.eventName ?? "General Assessment"}\nReport Type: ${input.reportType ?? "TRA"}\n\nExisting Context:\n${input.existingFindings ?? "No prior context. Generate a structured template."}` },
          ],
        });
        return { narrative: String(resp.choices?.[0]?.message?.content ?? "") };
      }),

    // Smart section filler — fill any report section with AI content
    fillSection: protectedProcedure
      .input(z.object({
        reportType: z.string().max(1024),
        sectionName: z.string().max(1024),
        reportContext: z.string().max(1024),
        instruction: z.string().max(1024).optional(),
      }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: `You are an expert security analyst completing a ${input.reportType} report. Fill in the "${input.sectionName}" section professionally and concisely. Base your response on the provided context. ${input.instruction ?? ""}` },
            { role: "user", content: `Report Context:\n${input.reportContext}\n\nPlease complete the "${input.sectionName}" section:` },
          ],
        });
        return { content: String(resp.choices?.[0]?.message?.content ?? "") };
      }),

    // Executive summary generator for any report
    generateExecutiveSummary: protectedProcedure
      .input(z.object({
        reportType: z.string().max(1024),
        reportContent: z.string().max(1024),
        audienceLevel: z.enum(["operational", "management", "executive"]).default("management"),
      }))
      .mutation(async ({ input }) => {
        const audienceInstructions: Record<string, string> = {
          operational: "Write for operational security analysts — include technical details and specific action items.",
          management: "Write for security managers — balance detail with strategic context, highlight key risks and decisions needed.",
          executive: "Write for senior executives — focus on business impact, key risks, and strategic recommendations. Avoid operational jargon.",
        };
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: `You are a senior security analyst writing an executive summary for a ${input.reportType} report. ${audienceInstructions[input.audienceLevel]} Keep it under 250 words.` },
            { role: "user", content: `Full Report Content:\n${input.reportContent}` },
          ],
        });
        return { summary: String(resp.choices?.[0]?.message?.content ?? "") };
      }),
  }),


  sopDownload: sopDownloadRouter,
  isoAudit: isoAuditRouter,
  auditFrameworks: auditFrameworksRouter,
  finInvestigations: financialInvestigationsRouter,
  rssFeeds: rssFeedsRouter,
  countryRisk: countryRiskRouter,
  entityRegister: entityRegisterRouter,
  periodicReviews: periodicReviewsRouter,
  stakeholderPortal: stakeholderPortalRouter,
  notificationRules: notificationRulesRouter,
  subjectMonitoring: subjectMonitoringRouter,
  gdpr: gdprComplianceRouter,
  gdprBreach: gdprBreachRouter,
  piiRemoval: piiRemovalRouter,
  intelReport: intelReportGenRouter,
  locationMonitor: locationMonitorRouter,
  hoursCapacity: hoursCapacityRouter,
  automatedReports: automatedReportsRouter,
  performanceReports: performanceReportsRouter,
  workspaceIntegrations: workspaceIntegrationsRouter,
  serviceRequests: serviceRequestsRouter,
  lms: lmsRouter,
  compliance: complianceRouter,
  complianceWorkspace: complianceWorkspaceRouter,
  customDashboard: customDashboardRouter,
  entityGraph: entityGraphRouter,
  kycAml: kycAmlRouter,
  hrInvestigations: hrInvestigationsRouter,
  investigationCaseFiles: investigationCaseFilesRouter,
  aiWriting: aiWritingRouter,
  sectionArchive: sectionArchiveRouter,
  complianceVault: complianceVaultRouter,
  complianceOnboard: complianceOnboardingRouter,
  teamUpdates: teamUpdatesRouter,
  sarGenerator: sarGeneratorRouter,
  saas: saasRouter,
  stripe: stripeRouter,
  aiAnalysts: aiAnalystsRouter,
  workspaceSharing: workspaceSharingRouter,
  // Hub live metrics
  hub: router({
    getManagerMetrics: protectedProcedure.query(async () => {
        // Approval queue — service requests awaiting manager approval
        const _srPending_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM service_requests WHERE status IN ('pending_approval','pending_gdpr')"
        );
        const srPending = (_srPending_arr as any[])[0];

        // SLA breaches — active cases past their due date
        const _slaBreach_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('completed','closed') AND dueDate IS NOT NULL AND dueDate < NOW()"
        );
        const slaBreach = (_slaBreach_arr as any[])[0];

        // SLA approaching — active cases due within the next 3 days
        const _slaWarn_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('completed','closed') AND dueDate IS NOT NULL AND dueDate BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 3 DAY)"
        );
        const slaWarn = (_slaWarn_arr as any[])[0];

        // Total active (non-completed) cases
        const _openCases_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status != 'completed'"
        );
        const openCases = (_openCases_arr as any[])[0];

        // Cases completed this week (Mon–Sun)
        const _closedWeek_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status = 'completed' AND updatedAt >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)"
        );
        const closedWeek = (_closedWeek_arr as any[])[0];

        // Active service requests (in progress)
        const _srActive_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM service_requests WHERE status = 'active'"
        );
        const srActive = (_srActive_arr as any[])[0];

        // High-priority active cases (priority enum: 'regular' | 'high')
        const _highPri_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status != 'completed' AND priority = 'high'"
        );
        const highPri = (_highPri_arr as any[])[0];

        // Team capacity: distinct analysts assigned to active cases / total active team members
        const _totalAnalysts_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM team_members WHERE isActive = 1"
        );
        const totalAnalysts = (_totalAnalysts_arr as any[])[0];
        const _busyAnalysts_arr = await rawQuery(
          "SELECT COUNT(DISTINCT analyst) as cnt FROM cases WHERE status NOT IN ('completed','closed') AND analyst IS NOT NULL AND analyst != ''"
        );
        const busyAnalysts = (_busyAnalysts_arr as any[])[0];
        const totalA = Number(totalAnalysts?.cnt ?? 0);
        const busyA = Number(busyAnalysts?.cnt ?? 0);
        const capacityPct = totalA > 0 ? Math.round((busyA / totalA) * 100) : null;

        // ── Week-over-week deltas ─────────────────────────────────────────────
        // Last week's open cases (Mon–Sun of previous week)
        const _lastWkOpen_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status != 'completed' AND createdAt < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)"
        );
        const lastWkOpen = Number((_lastWkOpen_arr as any[])[0]?.cnt ?? 0);

        // Last week's SLA breaches (overdue as of 7 days ago)
        const _lastWkSla_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('completed','closed') AND dueDate IS NOT NULL AND dueDate < DATE_SUB(NOW(), INTERVAL 7 DAY)"
        );
        const lastWkSla = Number((_lastWkSla_arr as any[])[0]?.cnt ?? 0);

        // Last week's high priority
        const _lastWkHigh_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status != 'completed' AND priority = 'high' AND createdAt < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)"
        );
        const lastWkHigh = Number((_lastWkHigh_arr as any[])[0]?.cnt ?? 0);

        // Last week's completed
        const _lastWkClosed_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status = 'completed' AND updatedAt >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) + 7 DAY) AND updatedAt < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)"
        );
        const lastWkClosed = Number((_lastWkClosed_arr as any[])[0]?.cnt ?? 0);

        // Last week's active SRs
        const _lastWkSr_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM service_requests WHERE status = 'active' AND createdAt < DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)"
        );
        const lastWkSr = Number((_lastWkSr_arr as any[])[0]?.cnt ?? 0);

        // Helper: compute delta (positive = increase, negative = decrease)
        const delta = (now: number, prev: number) => prev === 0 ? null : now - prev;

        // 30-day trend: completed cases per day for last 30 days
        const _trend30Completed = await rawQuery(`
          SELECT DATE(updatedAt) as day, COUNT(*) as cnt
          FROM cases
          WHERE status = 'completed' AND updatedAt >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
          GROUP BY DATE(updatedAt)
          ORDER BY day ASC
        `);
        // 30-day trend: SLA breaches per day (cases that went overdue, grouped by due date)
        const _trend30Sla = await rawQuery(`
          SELECT DATE(dueDate) as day, COUNT(*) as cnt
          FROM cases
          WHERE status NOT IN ('completed','closed') AND dueDate IS NOT NULL AND dueDate < NOW()
            AND dueDate >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
          GROUP BY DATE(dueDate)
          ORDER BY day ASC
        `);

        // Build 30-slot array (day -29 to today)
        const build30Trend = (rows: Array<{ day: string; cnt: number }>) => {
          const map: Record<string, number> = {};
          for (const r of rows) map[r.day] = Number(r.cnt);
          const result: Array<{ date: string; value: number }> = [];
          for (let i = 29; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split('T')[0];
            result.push({ date: key, value: map[key] ?? 0 });
          }
          return result;
        };
        const trend30Completed = build30Trend(_trend30Completed as Array<{ day: string; cnt: number }>);
        const trend30SlaBreaches = build30Trend(_trend30Sla as Array<{ day: string; cnt: number }>);

        // 7-day trends: cases opened per day for last 7 days
        const _caseTrend = await rawQuery(`
          SELECT DATE(createdAt) as day, COUNT(*) as cnt
          FROM cases
          WHERE createdAt >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
          GROUP BY DATE(createdAt)
          ORDER BY day ASC
        `);
        const caseTrendRows = _caseTrend as Array<{ day: string; cnt: number }>;
        // Build a 7-slot array (day -6 to today)
        const buildTrend = (rows: Array<{ day: string; cnt: number }>) => {
          const map: Record<string, number> = {};
          for (const r of rows) map[r.day] = Number(r.cnt);
          const result: number[] = [];
          for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split('T')[0];
            result.push(map[key] ?? 0);
          }
          return result;
        };
        const openCasesTrend = buildTrend(caseTrendRows);

        // 7-day SLA breach trend (cases that went overdue, grouped by due date)
        const _slaTrend = await rawQuery(`
          SELECT DATE(dueDate) as day, COUNT(*) as cnt
          FROM cases
          WHERE status NOT IN ('completed','closed') AND dueDate IS NOT NULL AND dueDate < NOW()
            AND dueDate >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
          GROUP BY DATE(dueDate)
          ORDER BY day ASC
        `);
        const slaBreachTrend = buildTrend(_slaTrend as Array<{ day: string; cnt: number }>);

        // 7-day completed cases trend
        const _completedTrend = await rawQuery(`
          SELECT DATE(updatedAt) as day, COUNT(*) as cnt
          FROM cases
          WHERE status = 'completed' AND updatedAt >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
          GROUP BY DATE(updatedAt)
          ORDER BY day ASC
        `);
        const completedTrend = buildTrend(_completedTrend as Array<{ day: string; cnt: number }>);

        // 7-day SR trend
        const _srTrend = await rawQuery(`
          SELECT DATE(createdAt) as day, COUNT(*) as cnt
          FROM service_requests
          WHERE createdAt >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
          GROUP BY DATE(createdAt)
          ORDER BY day ASC
        `);
        const srTrend = buildTrend(_srTrend as Array<{ day: string; cnt: number }>);

        const openCasesNow = Number(openCases?.cnt ?? 0);
        const slaBreachesNow = Number(slaBreach?.cnt ?? 0);
        const highPriNow = Number(highPri?.cnt ?? 0);
        const closedWeekNow = Number(closedWeek?.cnt ?? 0);
        const srActiveNow = Number(srActive?.cnt ?? 0);

        return {
          approvalQueueDepth: Number(srPending?.cnt ?? 0),
          slaBreaches: slaBreachesNow,
          slaApproaching: Number(slaWarn?.cnt ?? 0),
          openCases: openCasesNow,
          closedThisWeek: closedWeekNow,
          activeServiceRequests: srActiveNow,
          highPriorityCases: highPriNow,
          teamCapacityPct: capacityPct,
          // Week-over-week deltas (null = no prior data)
          deltaOpenCases: delta(openCasesNow, lastWkOpen),
          deltaSlaBreaches: delta(slaBreachesNow, lastWkSla),
          deltaHighPriority: delta(highPriNow, lastWkHigh),
          deltaClosedThisWeek: delta(closedWeekNow, lastWkClosed),
          deltaActiveServiceRequests: delta(srActiveNow, lastWkSr),
          // 7-day sparkline trends
          openCasesTrend,
          slaBreachTrend,
          completedTrend,
          srTrend,
          // 30-day trend data for print/share view
          trend30Completed,
          trend30SlaBreaches,
         };
    }),
    getLiveMetrics: protectedProcedure.query(async ({ ctx }) => {
      const { cacheWrap, TTL } = await import("./cache");
      const cacheKey = `hub:liveMetrics:${ctx.user.tenantId ?? 0}`;
      return cacheWrap(cacheKey, TTL.LIVE_METRICS, async () => {
        // Open cases
        const _rows_casesRow_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('closed','archived')"
        );
        const casesRow = (_rows_casesRow_arr as any[])[0]
        // Cases breaching SLA — active cases past their due date
        const _rows_slaRow_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('completed','closed','archived') AND dueDate IS NOT NULL AND dueDate < NOW()"
        );
        const slaRow = (_rows_slaRow_arr as any[])[0]
        // RAZOR critical/high in last 7 days — table is razor_osint_entries, column is created_at (YYYYMMDDHHMMSS int)
        const _rows_razorRow_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE UPPER(severity) IN ('CRITICAL','HIGH') AND created_at > DATE_FORMAT(NOW() - INTERVAL 7 DAY, '%Y%m%d%H%i%S')"
        );
        const razorRow = (_rows_razorRow_arr as any[])[0]
        // ISO compliance: average complianceScore from completed audits that have a score
        const _rows_isoScoreRows_arr = await rawQuery(
          "SELECT AVG(complianceScore) as avgScore FROM iso_audits WHERE status = 'completed' AND complianceScore IS NOT NULL"
        );
        const isoScoreRow = (_rows_isoScoreRows_arr as any[])[0];
        const rawIsoScore = isoScoreRow?.avgScore != null ? Number(isoScoreRow.avgScore) : null;
        const isoPercent: number | null = rawIsoScore !== null ? Math.round(rawIsoScore) : null;
        // Overdue ISO corrective actions
        const _rows_overdueRow_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM iso_corrective_actions WHERE status = 'Overdue' OR (status NOT IN ('Closed', 'Overdue') AND targetDate < CURDATE())"
        );
        const overdueRow = (_rows_overdueRow_arr as any[])[0]
        // Active escalations — use the escalations table, status field
        const _rows_escalationsRow_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM escalations WHERE status = 'open'"
        );
        const escalationsRow = (_rows_escalationsRow_arr as any[])[0]
        // Country risk: HIGH/CRITICAL count — column is risk_rating
        const _rows_highRiskRow_arr = await rawQuery(
          "SELECT COUNT(*) as cnt FROM country_risk_register WHERE risk_rating IN ('High', 'Critical')"
        );
        const highRiskRow = (_rows_highRiskRow_arr as any[])[0]
        return {
          openCases: Number(casesRow?.cnt ?? 0),
          slaCases: Number(slaRow?.cnt ?? 0),
          razorAlerts24h: Number(razorRow?.cnt ?? 0),
          isoCompliancePercent: isoPercent,
          overdueCorrectiveActions: Number(overdueRow?.cnt ?? 0),
          activeEscalations: Number(escalationsRow?.cnt ?? 0),
          highRiskCountries: Number(highRiskRow?.cnt ?? 0),
        };
      }); // end cacheWrap
    }),

    // ── Saved Snapshots (DB-backed) ──────────────────────────────────────────
    listSnapshots: protectedProcedure.query(async ({ ctx }) => {
        const rows = await rawQuery(
          'SELECT * FROM hub_snapshots WHERE userId = ? ORDER BY savedAt DESC LIMIT 50',
          [ctx.user.id]
        ) as any;
        return (rows as any[]).map((r: any) => ({
          ...r,
          metrics: typeof r.metrics === 'string' ? JSON.parse(r.metrics) : r.metrics,
          isBaseline: r.isBaseline === 1,
        }));
    }),

    saveSnapshot: protectedProcedure
      .input(z.object({
        id: z.string().max(256),
        label: z.string().max(512),
        isBaseline: z.boolean().optional(),
        savedAt: z.number(),
        metrics: z.record(z.string(), z.any()),
      }))
      .mutation(async ({ ctx, input }) => {
          await rawExecute(
            'INSERT INTO hub_snapshots (id, userId, label, isBaseline, savedAt, metrics) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE label=VALUES(label), isBaseline=VALUES(isBaseline), metrics=VALUES(metrics)',
            [input.id, ctx.user.id, input.label, input.isBaseline ? 1 : 0, input.savedAt, JSON.stringify(input.metrics)]
          );
          return { ok: true };
      }),

    deleteSnapshot: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
          await rawExecute('DELETE FROM hub_snapshots WHERE id = ? AND userId = ?', [input.id, ctx.user.id]);
          return { ok: true };
      }),

    setBaseline: protectedProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
          await rawExecute('UPDATE hub_snapshots SET isBaseline = 0 WHERE userId = ?', [ctx.user.id]);
          await rawExecute('UPDATE hub_snapshots SET isBaseline = 1 WHERE id = ? AND userId = ?', [input.id, ctx.user.id]);
          return { ok: true };
      }),

    // ── User Preferences (DB-backed) ─────────────────────────────────────────
    getPrefs: protectedProcedure.query(async ({ ctx }) => {
        const rows = await rawQuery('SELECT * FROM hub_user_prefs WHERE userId = ?', [ctx.user.id]) as any;
        const row = (rows as any[])[0];
        if (!row) return { exportCadence: 'none', exportFormat: 'csv', notificationThreshold: 5, recentExports: [] };
        return {
          exportCadence: row.exportCadence,
          exportFormat: row.exportFormat,
          notificationThreshold: row.notificationThreshold,
          recentExports: typeof row.recentExports === 'string' ? JSON.parse(row.recentExports || '[]') : (row.recentExports ?? []),
        };
    }),

    savePrefs: protectedProcedure
      .input(z.object({
        exportCadence: z.string().max(1024).optional(),
        exportFormat: z.string().max(1024).optional(),
        notificationThreshold: z.number().optional(),
        recentExports: z.array(z.any()).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
          await rawExecute(
            `INSERT INTO hub_user_prefs (userId, exportCadence, exportFormat, notificationThreshold, recentExports, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               exportCadence = COALESCE(VALUES(exportCadence), exportCadence),
               exportFormat = COALESCE(VALUES(exportFormat), exportFormat),
               notificationThreshold = COALESCE(VALUES(notificationThreshold), notificationThreshold),
               recentExports = COALESCE(VALUES(recentExports), recentExports),
               updatedAt = VALUES(updatedAt)`,
            [ctx.user.id, input.exportCadence ?? 'none', input.exportFormat ?? 'csv',
             input.notificationThreshold ?? 5, JSON.stringify(input.recentExports ?? []), Date.now()]
          );
          return { ok: true };
      }),

    // ── Reassignment History (DB-backed) ─────────────────────────────────────
    listReassignments: protectedProcedure
      .input(z.object({ limit: z.number().optional() }).optional())
      .query(async () => {
          const rows = await rawQuery(
            'SELECT * FROM case_reassignment_history ORDER BY reassignedAt DESC LIMIT 50'
          ) as any;
          return rows as any[];
      }),

    logReassignment: protectedProcedure
      .input(z.object({
        caseId: z.string().max(256),
        caseTitle: z.string().max(512).optional(),
        fromAnalyst: z.string().max(1024).optional(),
        toAnalyst: z.string().max(1024),
        reason: z.string().max(1024).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
          await rawExecute(
            'INSERT INTO case_reassignment_history (caseId, caseTitle, fromAnalyst, toAnalyst, reason, reassignedBy, reassignedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [input.caseId, input.caseTitle ?? null, input.fromAnalyst ?? null, input.toAnalyst, input.reason ?? null, ctx.user.name ?? String(ctx.user.id), Date.now()]
          );
          return { ok: true };
      }),
    // ── Executive Summary KPIs ────────────────────────────────────────────────
    getExecSummary: protectedProcedure.query(async () => {
        const [openCasesRow] = await rawQuery("SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('closed','archived','completed')") as any;
        const [slaPassRow] = await rawQuery("SELECT COUNT(*) as cnt FROM cases WHERE status IN ('completed','closed') AND completedDate IS NOT NULL AND TIMESTAMPDIFF(DAY, createdAt, completedDate) <= 7 AND createdAt >= DATE_SUB(NOW(), INTERVAL 30 DAY)") as any;
        const [slaTotalRow] = await rawQuery("SELECT COUNT(*) as cnt FROM cases WHERE status IN ('completed','closed') AND createdAt >= DATE_SUB(NOW(), INTERVAL 30 DAY)") as any;
        const slaTotal = Number(slaTotalRow?.cnt ?? 0);
        const slaPass = Number(slaPassRow?.cnt ?? 0);
        const slaRate = slaTotal > 0 ? Math.round((slaPass / slaTotal) * 100) : null;
        const [isoRow] = await rawQuery("SELECT value FROM scorecard_metrics WHERE metricType = 'customerSatisfaction' ORDER BY weekKey DESC LIMIT 1") as any;
        const [razorRow] = await rawQuery("SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE UPPER(severity) IN ('HIGH','CRITICAL') AND created_at >= DATE_FORMAT(NOW() - INTERVAL 7 DAY, '%Y%m%d%H%i%S')") as any;
        const [sopRow] = await rawQuery("SELECT value FROM scorecard_metrics WHERE metricType = 'sop_compliance_pct' ORDER BY weekKey DESC LIMIT 1") as any;
        const [activeAnalystsRow] = await rawQuery("SELECT COUNT(DISTINCT analyst) as cnt FROM cases WHERE status NOT IN ('closed','archived','completed') AND analyst IS NOT NULL AND analyst != ''") as any;
        const [highRiskRow] = await rawQuery("SELECT COUNT(*) as cnt FROM country_risk_register WHERE UPPER(risk_rating) IN ('HIGH','CRITICAL')") as any;
        const [overdueRow] = await rawQuery("SELECT COUNT(*) as cnt FROM cases WHERE dueDate < NOW() AND status NOT IN ('completed','closed','archived')") as any;
        const [highPriorityRow] = await rawQuery("SELECT COUNT(*) as cnt FROM cases WHERE priority = 'high' AND status NOT IN ('completed','closed','archived')") as any;
        const trendRows = await rawQuery(`
          SELECT DATE_FORMAT(createdAt, '%Y-W%u') as week,
            COUNT(*) as opened,
            SUM(status IN ('completed','closed')) as closed
          FROM cases WHERE createdAt >= DATE_SUB(NOW(), INTERVAL 28 DAY)
          GROUP BY week ORDER BY week ASC
        `) as any;
        const regionRows = await rawQuery(`
          SELECT region, COUNT(*) as cnt FROM cases
          WHERE status NOT IN ('closed','archived','completed') GROUP BY region ORDER BY cnt DESC
        `) as any;
        const priorityRows = await rawQuery(`
          SELECT priority, COUNT(*) as cnt FROM cases
          WHERE status NOT IN ('closed','archived','completed') GROUP BY priority
        `) as any;
        return {
          openCases: Number(openCasesRow?.cnt ?? 0),
          slaRate,
          isoScore: isoRow?.value ? Math.round(Number(isoRow.value)) : null,
          razorAlerts7d: Number(razorRow?.cnt ?? 0),
          sopCompliance: sopRow?.value ? Math.round(Number(sopRow.value)) : null,
          activeAnalysts: Number(activeAnalystsRow?.cnt ?? 0),
          highRiskCountries: Number(highRiskRow?.cnt ?? 0),
          overdueCases: Number(overdueRow?.cnt ?? 0),
          highPriorityCases: Number(highPriorityRow?.cnt ?? 0),
          weeklyTrend: (trendRows as any[]).map((r: any) => ({ week: r.week, opened: Number(r.opened), closed: Number(r.closed) })),
          byRegion: (regionRows as any[]).map((r: any) => ({ region: r.region ?? 'Unknown', count: Number(r.cnt) })),
          byPriority: (priorityRows as any[]).map((r: any) => ({ priority: r.priority ?? 'unknown', count: Number(r.cnt) })),
        };
    }),
    // ── Real analyst workload from cases table ──────────────────────────────────────────────────────────────────────────────────
    getAnalystWorkload: protectedProcedure.query(async () => {
        const caseRows = await rawQuery(`
          SELECT
            analyst,
            region,
            COUNT(*) as totalCases,
            SUM(status IN ('new','in_progress','in_review','on_hold')) as activeCases,
            SUM(status = 'completed') as completedCases,
            SUM(priority = 'high') as highPriority,
            SUM(status = 'on_hold') as onHold,
            SUM(dueDate < NOW() AND status NOT IN ('completed')) as overdue,
            SUM(COALESCE(phc, 0)) as totalPhc,
            SUM(COALESCE(ahc, 0)) as totalAhc
          FROM cases
          WHERE analyst IS NOT NULL AND analyst != ''
          GROUP BY analyst, region
          ORDER BY analyst ASC
        `) as any;
        const weekStart = new Date();
        weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
        const weekStartStr = weekStart.toISOString().slice(0, 10);
        const capRows = await rawQuery(
          `SELECT * FROM analyst_capacity WHERE weekStart = ? ORDER BY analystName ASC`,
          [weekStartStr]
        ) as any;
        const recentRows = await rawQuery(`
          SELECT analyst, id, caseRef, title, status, priority, dueDate, serviceType
          FROM cases
          WHERE analyst IS NOT NULL AND analyst != ''
          ORDER BY updatedAt DESC
          LIMIT 100
        `) as any;
        const recentByAnalyst: Record<string, any[]> = {};
        for (const c of (recentRows as any[])) {
          if (!recentByAnalyst[c.analyst]) recentByAnalyst[c.analyst] = [];
          if (recentByAnalyst[c.analyst].length < 5) recentByAnalyst[c.analyst].push(c);
        }
        const capMap: Record<string, any> = {};
        for (const cap of (capRows as any[])) capMap[cap.analystName] = cap;
        const analysts = (caseRows as any[]).map((row: any) => ({
          name: row.analyst as string,
          region: (row.region ?? 'EMEA') as string,
          totalCases: Number(row.totalCases),
          activeCases: Number(row.activeCases),
          completedCases: Number(row.completedCases),
          highPriority: Number(row.highPriority),
          onHold: Number(row.onHold),
          overdue: Number(row.overdue),
          totalPhc: Number(row.totalPhc),
          totalAhc: Number(row.totalAhc),
          capacity: capMap[row.analyst] ?? null,
          recentCases: recentByAnalyst[row.analyst] ?? [],
        }));
        return analysts;
    }),
  }),
  analystSchedule: analystScheduleRouter,
  caseWorkflow: caseWorkflowRouter,
  scorecardMetrics: scorecardMetricsRouter,
  watchlistScanner: watchlistScannerRouter,
  supplyChain: supplyChainRouter,
  backgroundInvestigations: backgroundInvestigationsRouter,
  detectionEngine: detectionEngineRouter,
  osintSearch: osintSearchRouter,
  threatIntel: threatIntelRouter,
  teamAnalytics: teamAnalyticsRouter,
  attestation: attestationRouter,
  aiGovernance: aiGovernanceRouter,
  gdprGating: gdprGatingRouter,
  execIntel: execIntelRouter,
  securityInvestigator: securityInvestigatorRouter,
  translation: translationRouter,
  aiTimeline: aiTimelineRouter,
  notificationCenter: notificationCenterRouter,
  userPreferences: userPreferencesRouter,
  xyops: xyopsRouter,
  publicApis: publicApisRouter,
  playbooks: playbooksRouter,
  dataExport: dataExportRouter,
  sopRecommendations: sopRecommendationsRouter,
});
export type AppRouter = typeof appRouter;

// ─── HELPER FUNCTIONS ─────────────────────────────────────────────────────────
function getISOWeekStart(year: number, week: number): string {
  // Get the date of the Monday of the given ISO week
  const jan4 = new Date(year, 0, 4); // Jan 4 is always in week 1
  const startOfWeek1 = new Date(jan4);
  startOfWeek1.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7));
  const weekStart = new Date(startOfWeek1);
  weekStart.setDate(startOfWeek1.getDate() + (week - 1) * 7);
  return weekStart.toISOString().slice(0, 10);
}
