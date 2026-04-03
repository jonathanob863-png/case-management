import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";
import { ENV } from "./env";
import { getModuleStatus } from "../moduleGating";
import { sendMonthlyComplianceReport } from "../complianceReport";
import { rawQuery } from "../rawDb";

export const systemRouter = router({
  /** Safe deployment configuration — no secrets, only booleans and non-sensitive values */
  deploymentConfig: adminProcedure.query(() => {
    const modules = getModuleStatus();
    return {
      // Auth
      localAuthEnabled: ENV.localAuthEnabled,
      allowRegistration: ENV.allowRegistration,
      oauthEnabled: !!ENV.appId && !!ENV.oAuthServerUrl,
      // App URL
      appBaseUrl: ENV.appBaseUrl || null,
      // LLM
      llmConfigured: !!(ENV.openaiApiKey),
      llmProvider: ENV.openaiApiKey ? "openai" : "none",
      llmBaseUrl: ENV.openaiApiUrl || null,
      // SMTP
      smtpConfigured: !!(ENV.smtpHost && ENV.smtpUser),
      smtpHost: ENV.smtpHost || null,
      smtpPort: ENV.smtpPort,
      smtpFrom: ENV.smtpFrom || null,
      notifyEmail: ENV.notifyEmail || null,
      // Database
      databaseConfigured: !!ENV.databaseUrl,
      // Modules
      modules,
      // Runtime
      nodeEnv: process.env.NODE_ENV ?? "development",
      version: process.env.npm_package_version ?? "unknown",
    };
  }),

  health: publicProcedure
    .input(
      z.object({
        timestamp: z.number().min(0, "timestamp cannot be negative"),
      })
    )
    .query(() => ({
      ok: true,
    })),

  notifyOwner: adminProcedure
    .input(
      z.object({
        title: z.string().min(1, "title is required"),
        content: z.string().min(1, "content is required"),
      })
    )
    .mutation(async ({ input }) => {
      const delivered = await notifyOwner(input);
      return {
        success: delivered,
      } as const;
    }),

  sendComplianceReport: adminProcedure
    .mutation(async ({ ctx }) => {
      const result = await sendMonthlyComplianceReport(ctx.user.name ?? ctx.user.email ?? "Admin");
      // Log to compliance_reports table
      try {
        await rawQuery(
          `INSERT INTO compliance_reports (report_month, triggered_by, sent_to, iso_rate, dora_rate, gdpr_rate, open_findings, overdue_cas, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            result.month,
            `manual:${ctx.user.email ?? ctx.user.name ?? 'admin'}`,
            result.sent,
            result.stats.complianceRate ?? 0,
            result.stats.doraRate ?? 0,
            result.stats.gdprRate ?? 0,
            result.stats.openCAs ?? 0,
            result.stats.overdueCAs ?? 0,
            Date.now(),
          ]
        );
      } catch (_) { /* non-fatal */ }
      return {
        success: true,
        sent: result.sent,
        month: result.month,
        complianceRate: result.stats.complianceRate,
        doraRate: result.stats.doraRate,
        gdprRate: result.stats.gdprRate,
      };
    }),

  /** List past compliance reports (admin only) */
  complianceReportHistory: adminProcedure
    .input(z.object({ limit: z.number().min(1).max(100).optional() }))
    .query(async ({ input }) => {
      const limit = input.limit ?? 24;
      return rawQuery(
        `SELECT * FROM compliance_reports ORDER BY created_at DESC LIMIT ?`,
        [limit]
      ) as Promise<Array<{
        id: number;
        report_month: string;
        triggered_by: string;
        sent_to: number;
        iso_rate: number;
        dora_rate: number;
        gdpr_rate: number;
        open_findings: number;
        overdue_cas: number;
        created_at: number;
      }>>;
    }),
});
