import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, publicProcedure, router } from "./trpc";
import { ENV } from "./env";
import { getModuleStatus } from "../moduleGating";
import { sendMonthlyComplianceReport } from "../complianceReport";
import { rawQuery, rawExecute } from "../rawDb";
import { detectDeployMode, validateEnvironment } from "../startupValidation";
import { runAllProbes, probeDatabase, probeAuth, probeSMTP, probeLLM, probeS3, probeMaps, probeStripe, probeRedis } from "../serviceProbes";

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

  /** Public setup status — used by the first-run onboarding wizard (no auth required) */
  setupStatus: publicProcedure.query(async () => {
    // Count users to detect first-run
    const result = await rawQuery("SELECT COUNT(*) as cnt FROM users") as Array<{ cnt: number }>;
    const userCount = result?.[0]?.cnt ?? 0;
    const isFirstRun = userCount === 0;
    const mode = detectDeployMode();
    const services = {
      database: !!ENV.databaseUrl,
      auth: !!(ENV.localAuthEnabled || (ENV.appId && ENV.oAuthServerUrl)),
      smtp: !!(ENV.smtpHost && ENV.smtpUser),
      llm: !!ENV.openaiApiKey,
      s3: !!(process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY),
      maps: !!(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY),
      stripe: !!process.env.STRIPE_SECRET_KEY,
      redis: !!process.env.REDIS_URL,
    };
    const configuredCount = Object.values(services).filter(Boolean).length;
    const requiredOk = services.database && services.auth;

    // Check persistent setup_completed flag
    let setupCompleted = false;
    try {
      const cfgRows = await rawQuery(
        "SELECT configValue FROM app_config WHERE configKey = 'setup_completed' LIMIT 1"
      ) as Array<{ configValue: string }>;
      setupCompleted = cfgRows?.[0]?.configValue === "true";
    } catch {
      // Table may not exist yet on very first run
    }

    return {
      isFirstRun,
      userCount,
      mode,
      services,
      configuredCount,
      totalCount: Object.keys(services).length,
      requiredOk,
      ready: requiredOk,
      setupCompleted,
    };
  }),

  /** Mark setup as completed — persists flag so the redirect stops firing */
  completeSetup: publicProcedure.mutation(async () => {
    try {
      await rawQuery(
        `INSERT INTO app_config (configKey, configValue) VALUES ('setup_completed', 'true')
         ON DUPLICATE KEY UPDATE configValue = 'true', updatedAt = NOW()`
      );
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message ?? "Failed to persist setup flag" };
    }
  }),

  /** Read all env config values from app_config (env_ prefixed keys) */
  getEnvConfig: publicProcedure.query(async () => {
    try {
      const rows = await rawQuery(
        "SELECT configKey, configValue FROM app_config WHERE configKey LIKE 'env_%' ORDER BY configKey"
      ) as Array<{ configKey: string; configValue: string }>;
      const envMap: Record<string, string> = {};
      for (const row of rows) {
        // Strip 'env_' prefix to get the actual env var name
        envMap[row.configKey.replace(/^env_/, "")] = row.configValue;
      }
      return { ok: true, envVars: envMap };
    } catch {
      return { ok: true, envVars: {} as Record<string, string> };
    }
  }),

  /** Save an env config value to app_config (persisted, takes effect on restart) */
  setEnvConfig: publicProcedure
    .input(z.object({
      key: z.string().min(1).max(128),
      value: z.string().max(4096),
    }))
    .mutation(async ({ input }) => {
      // Disallow setting sensitive system keys that should never be editable
      const BLOCKED_KEYS = ["JWT_SECRET", "DATABASE_URL", "PII_ENCRYPTION_KEY"];
      if (BLOCKED_KEYS.includes(input.key)) {
        return { ok: false, error: `${input.key} cannot be modified through the wizard for security reasons.` };
      }
      try {
        const configKey = `env_${input.key}`;
        await rawExecute(
          `INSERT INTO app_config (configKey, configValue) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE configValue = ?, updatedAt = NOW()` as any,
          [configKey, input.value, input.value]
        );
        // Also set in process.env for immediate effect (until restart)
        process.env[input.key] = input.value;
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message ?? "Failed to save env variable" };
      }
    }),

  /** Delete an env config value from app_config */
  deleteEnvConfig: publicProcedure
    .input(z.object({ key: z.string().min(1).max(128) }))
    .mutation(async ({ input }) => {
      try {
        const configKey = `env_${input.key}`;
        await rawExecute(
          `DELETE FROM app_config WHERE configKey = ?` as any,
          [configKey]
        );
        delete process.env[input.key];
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message ?? "Failed to delete env variable" };
      }
    }),

  /** Public test connection — used by the setup wizard to test individual services */
  testConnection: publicProcedure
    .input(z.object({ service: z.enum(["database", "auth", "smtp", "llm", "s3", "maps", "stripe", "redis"]) }))
    .mutation(async ({ input }) => {
      const probeMap: Record<string, () => Promise<any>> = {
        database: probeDatabase,
        auth: probeAuth,
        smtp: probeSMTP,
        llm: probeLLM,
        s3: probeS3,
        maps: probeMaps,
        stripe: probeStripe,
        redis: probeRedis,
      };
      const probeFn = probeMap[input.service];
      if (!probeFn) return { ok: false, detail: "Unknown service" };
      const result = await probeFn();
      return {
        ok: result.status === "healthy" || result.status === "degraded",
        status: result.status,
        responseMs: result.responseMs,
        detail: result.detail,
      };
    }),

  /** Public test all connections — runs all 8 probes in parallel for the setup wizard */
  testAllConnections: publicProcedure.mutation(async () => {
    return runAllProbes();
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

  /** Deploy status — environment mode, configured services, and diagnostics */
  deployStatus: adminProcedure.query(async () => {
    const mode = detectDeployMode();
    const { warnings } = validateEnvironment();
    const uptime = process.uptime();

    const services = [
      {
        name: "Database",
        key: "database",
        status: (!!ENV.databaseUrl ? "configured" : "missing") as "configured" | "missing",
        detail: ENV.databaseUrl ? "Connected" : "DATABASE_URL not set",
        required: true,
      },
      {
        name: "Authentication",
        key: "auth",
        status: ((ENV.localAuthEnabled || (!!ENV.appId && !!ENV.oAuthServerUrl)) ? "configured" : "missing") as "configured" | "missing",
        detail: ENV.localAuthEnabled
          ? "Local email/password"
          : (!!ENV.appId && !!ENV.oAuthServerUrl)
            ? "Manus OAuth"
            : "No auth provider configured",
        required: true,
      },
      {
        name: "LLM / AI",
        key: "llm",
        status: (!!ENV.openaiApiKey ? "configured" : "missing") as "configured" | "missing",
        detail: ENV.openaiApiKey
          ? `OpenAI${ENV.openaiApiUrl ? " (custom endpoint)" : ""}`
          : "OPENAI_API_KEY not set — AI features disabled",
        required: false,
      },
      {
        name: "Email / SMTP",
        key: "smtp",
        status: (!!(ENV.smtpHost && ENV.smtpUser) ? "configured" : "missing") as "configured" | "missing",
        detail: (ENV.smtpHost && ENV.smtpUser)
          ? `${ENV.smtpHost}:${ENV.smtpPort}`
          : "SMTP not configured — email notifications disabled",
        required: false,
      },
      {
        name: "File Storage (S3)",
        key: "s3",
        status: (!!(process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY)
          ? "configured" : "missing") as "configured" | "missing",
        detail: (process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY)
          ? `Bucket: ${process.env.S3_BUCKET_NAME || process.env.S3_BUCKET || "default"}`
          : "S3 not configured — file uploads disabled",
        required: false,
      },
      {
        name: "Google Maps",
        key: "maps",
        status: (!!(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY)
          ? "configured" : "missing") as "configured" | "missing",
        detail: (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY)
          ? "API key configured"
          : "No API key — Geo Intel Map disabled",
        required: false,
      },
      {
        name: "Stripe Payments",
        key: "stripe",
        status: (!!process.env.STRIPE_SECRET_KEY ? "configured" : "missing") as "configured" | "missing",
        detail: process.env.STRIPE_SECRET_KEY
          ? "Stripe connected"
          : "STRIPE_SECRET_KEY not set — payments disabled",
        required: false,
      },
      {
        name: "Redis Cache",
        key: "redis",
        status: (!!process.env.REDIS_URL ? "configured" : "missing") as "configured" | "missing",
        detail: process.env.REDIS_URL
          ? "Connected"
          : "Using in-process LRU cache",
        required: false,
      },
    ];

    const configuredCount = services.filter(s => s.status === "configured").length;
    const totalCount = services.length;

    return {
      mode,
      environment: process.env.NODE_ENV ?? "development",
      version: process.env.npm_package_version ?? "unknown",
      uptime: Math.floor(uptime),
      services,
      configuredCount,
      totalCount,
      warnings,
    };
  }),

  /** Active service health probes — pings each configured service and returns response times */
  serviceProbes: adminProcedure.query(async () => {
    return runAllProbes();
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
