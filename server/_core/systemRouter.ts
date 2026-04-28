import { z } from "zod";
import { notifyOwner } from "./notification";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./trpc";
import { ENV } from "./env";
import { getModuleStatus } from "../moduleGating";
import { sendMonthlyComplianceReport } from "../complianceReport";
import { rawQuery, rawExecute } from "../rawDb";
import { detectDeployMode, validateEnvironment } from "../startupValidation";
import { runAllProbes, probeDatabase, probeAuth, probeSMTP, probeLLM, probeS3, probeMaps, probeStripe, probeRedis } from "../serviceProbes";
import { logger } from "../logger";

/* ── Audit helper ─────────────────────────────────────────────────────── */
const SENSITIVE_KEYS = new Set([
  "OPENAI_API_KEY", "SMTP_PASS", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET",
  "S3_SECRET_KEY", "S3_ACCESS_KEY", "AWS_SECRET_ACCESS_KEY", "REDIS_URL",
  "JWT_SECRET", "PII_ENCRYPTION_KEY", "DATABASE_URL",
]);

function maskValue(key: string, value: string | null | undefined): string | null {
  if (!value) return null;
  if (SENSITIVE_KEYS.has(key)) {
    if (value.length <= 8) return "****";
    return value.slice(0, 4) + "****" + value.slice(-4);
  }
  return value;
}

async function logSetupAudit(opts: {
  action: string;
  envKey?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  userId?: number | null;
  userName?: string | null;
  metadata?: Record<string, any> | null;
}) {
  try {
    await rawExecute(
      `INSERT INTO setup_audit_log (action, envKey, oldValue, newValue, userId, userName, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?)` as any,
      [
        opts.action,
        opts.envKey ?? null,
        opts.envKey ? maskValue(opts.envKey, opts.oldValue ?? null) : (opts.oldValue ?? null),
        opts.envKey ? maskValue(opts.envKey, opts.newValue ?? null) : (opts.newValue ?? null),
        opts.userId ?? null,
        opts.userName ?? null,
        opts.metadata ? JSON.stringify(opts.metadata) : null,
      ]
    );
  } catch (e) {
    logger.warn({ err: e }, "[SetupAudit] Failed to log");
  }
}

export const systemRouter = router({
  /** Return the Google Maps API key for client-side map loading */
  getMapsApiKey: protectedProcedure.query(() => {
    return { key: ENV.googleMapsApiKey || null };
  }),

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
      await logSetupAudit({ action: "complete_setup" });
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

      // Format validation per key
      const validationRules: Record<string, { validate: (v: string) => boolean; message: string }> = {
        DATABASE_URL: {
          validate: v => /^mysql(s)?:\/\/.+/.test(v),
          message: "DATABASE_URL must start with mysql:// or mysqls://",
        },
        SMTP_HOST: {
          validate: v => /^[a-zA-Z0-9][a-zA-Z0-9.\-]+$/.test(v),
          message: "SMTP_HOST must be a valid hostname (e.g., smtp.gmail.com)",
        },
        SMTP_PORT: {
          validate: v => /^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 65535,
          message: "SMTP_PORT must be a number between 1 and 65535",
        },
        SMTP_USER: {
          validate: v => v.length >= 1,
          message: "SMTP_USER cannot be empty",
        },
        OPENAI_API_KEY: {
          validate: v => v.startsWith("sk-") || v.startsWith("sk_") || v.length >= 20,
          message: "OPENAI_API_KEY should start with 'sk-' or be at least 20 characters",
        },
        OPENAI_API_URL: {
          validate: v => /^https?:\/\/.+/.test(v),
          message: "OPENAI_API_URL must be a valid URL starting with http:// or https://",
        },
        S3_ENDPOINT: {
          validate: v => /^https?:\/\/.+/.test(v),
          message: "S3_ENDPOINT must be a valid URL starting with http:// or https://",
        },
        S3_REGION: {
          validate: v => /^[a-z]{2}-[a-z]+-\d+$/.test(v),
          message: "S3_REGION should match format like 'us-east-1'",
        },
        GOOGLE_MAPS_API_KEY: {
          validate: v => v.startsWith("AIza") || v.length >= 20,
          message: "Google Maps API key should start with 'AIza'",
        },
        VITE_GOOGLE_MAPS_API_KEY: {
          validate: v => v.startsWith("AIza") || v.length >= 20,
          message: "Google Maps API key should start with 'AIza'",
        },
        STRIPE_SECRET_KEY: {
          validate: v => v.startsWith("sk_test_") || v.startsWith("sk_live_") || v.startsWith("rk_"),
          message: "Stripe secret key should start with 'sk_test_' or 'sk_live_'",
        },
        VITE_STRIPE_PUBLISHABLE_KEY: {
          validate: v => v.startsWith("pk_test_") || v.startsWith("pk_live_"),
          message: "Stripe publishable key should start with 'pk_test_' or 'pk_live_'",
        },
        STRIPE_WEBHOOK_SECRET: {
          validate: v => v.startsWith("whsec_"),
          message: "Stripe webhook secret should start with 'whsec_'",
        },
        REDIS_URL: {
          validate: v => /^redis(s)?:\/\/.+/.test(v),
          message: "REDIS_URL must start with redis:// or rediss://",
        },
        LOCAL_AUTH_ENABLED: {
          validate: v => v === "true" || v === "false",
          message: "LOCAL_AUTH_ENABLED must be 'true' or 'false'",
        },
        ALLOW_REGISTRATION: {
          validate: v => v === "true" || v === "false",
          message: "ALLOW_REGISTRATION must be 'true' or 'false'",
        },
      };

      const rule = validationRules[input.key];
      if (rule && !rule.validate(input.value)) {
        return { ok: false, error: rule.message };
      }

      try {
        // Fetch old value for audit
        let oldValue: string | null = null;
        try {
          const oldRows = await rawQuery(
            "SELECT configValue FROM app_config WHERE configKey = ? LIMIT 1",
            [`env_${input.key}`]
          ) as Array<{ configValue: string }>;
          oldValue = oldRows?.[0]?.configValue ?? null;
        } catch { /* first run, table may be empty */ }

        const configKey = `env_${input.key}`;
        await rawExecute(
          `INSERT INTO app_config (configKey, configValue) VALUES (?, ?)
           ON DUPLICATE KEY UPDATE configValue = ?, updatedAt = NOW()` as any,
          [configKey, input.value, input.value]
        );
        // Also set in process.env for immediate effect (until restart)
        process.env[input.key] = input.value;

        await logSetupAudit({
          action: "save",
          envKey: input.key,
          oldValue,
          newValue: input.value,
        });

        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message ?? "Failed to save env variable" };
      }
    }),

  /** Export all env config as .env file content */
  exportEnvConfig: publicProcedure.query(async () => {
    try {
      const rows = await rawQuery(
        "SELECT configKey, configValue FROM app_config WHERE configKey LIKE 'env_%' ORDER BY configKey"
      ) as Array<{ configKey: string; configValue: string }>;
      const lines = rows.map(r => {
        const key = r.configKey.replace(/^env_/, "");
        // Quote values that contain spaces, #, or special chars
        const needsQuote = /[\s#"'\\]/.test(r.configValue);
        const val = needsQuote ? `"${r.configValue.replace(/"/g, '\\"')}"` : r.configValue;
        return `${key}=${val}`;
      });
      const content = `# TriveraCore Environment Configuration\n# Exported ${new Date().toISOString()}\n\n${lines.join("\n")}\n`;

      await logSetupAudit({
        action: "export",
        metadata: { count: rows.length },
      });

      return { ok: true, content, count: rows.length };
    } catch (err: any) {
      return { ok: false, content: "", count: 0, error: err?.message ?? "Failed to export" };
    }
  }),

  /** Import env config from .env file content (bulk upsert) */
  importEnvConfig: publicProcedure
    .input(z.object({ content: z.string().max(65536) }))
    .mutation(async ({ input }) => {
      const BLOCKED_KEYS = ["JWT_SECRET", "DATABASE_URL", "PII_ENCRYPTION_KEY"];
      const lines = input.content.split("\n");
      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const line of lines) {
        const trimmed = line.trim();
        // Skip comments and empty lines
        if (!trimmed || trimmed.startsWith("#")) continue;

        // Parse KEY=VALUE (handle quoted values)
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx === -1) continue;

        const key = trimmed.slice(0, eqIdx).trim();
        let value = trimmed.slice(eqIdx + 1).trim();

        // Remove surrounding quotes
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }

        if (!key || BLOCKED_KEYS.includes(key)) {
          skipped++;
          continue;
        }

        try {
          const configKey = `env_${key}`;
          await rawExecute(
            `INSERT INTO app_config (configKey, configValue) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE configValue = ?, updatedAt = NOW()` as any,
            [configKey, value, value]
          );
          process.env[key] = value;
          imported++;
        } catch (err: any) {
          errors.push(`${key}: ${err?.message ?? "failed"}`);
        }
      }

      await logSetupAudit({
        action: "import",
        metadata: { imported, skipped, errorCount: errors.length, errors: errors.slice(0, 5) },
      });

      return { ok: true, imported, skipped, errors };
    }),

  /** Delete an env config value from app_config */
  deleteEnvConfig: publicProcedure
    .input(z.object({ key: z.string().min(1).max(128) }))
    .mutation(async ({ input }) => {
      try {
        // Fetch old value for audit
        let oldValue: string | null = null;
        try {
          const oldRows = await rawQuery(
            "SELECT configValue FROM app_config WHERE configKey = ? LIMIT 1",
            [`env_${input.key}`]
          ) as Array<{ configValue: string }>;
          oldValue = oldRows?.[0]?.configValue ?? null;
        } catch { /* ignore */ }

        const configKey = `env_${input.key}`;
        await rawExecute(
          `DELETE FROM app_config WHERE configKey = ?` as any,
          [configKey]
        );
        delete process.env[input.key];

        await logSetupAudit({
          action: "delete",
          envKey: input.key,
          oldValue,
          newValue: null,
        });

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

  /** Query the setup audit log — admin only */
  setupAuditLog: adminProcedure
    .input(z.object({
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().min(0).default(0),
    }).optional())
    .query(async ({ input }) => {
      const limit = input?.limit ?? 50;
      const offset = input?.offset ?? 0;
      try {
        const rows = await rawQuery(
          `SELECT id, action, envKey, oldValue, newValue, userId, userName, metadata, createdAt
           FROM setup_audit_log ORDER BY createdAt DESC LIMIT ? OFFSET ?`,
          [limit, offset]
        ) as Array<{
          id: number; action: string; envKey: string | null;
          oldValue: string | null; newValue: string | null;
          userId: number | null; userName: string | null;
          metadata: string | null; createdAt: Date;
        }>;
        const countRows = await rawQuery("SELECT COUNT(*) as cnt FROM setup_audit_log") as Array<{ cnt: number }>;
        return {
          ok: true,
          entries: rows.map(r => ({
            ...r,
            metadata: r.metadata ? JSON.parse(r.metadata as string) : null,
          })),
          total: countRows?.[0]?.cnt ?? 0,
        };
      } catch {
        return { ok: true, entries: [] as any[], total: 0 };
      }
    }),

  /** Get step progress for the current user (or all steps if no user) */
  getStepProgress: publicProcedure
    .input(z.object({ userId: z.number().optional() }).optional())
    .query(async ({ input }) => {
      const userId = input?.userId;
      if (!userId) return { ok: true, steps: {} as Record<string, boolean> };
      try {
        const rows = await rawQuery(
          "SELECT stepKey, reviewed FROM setup_step_progress WHERE userId = ?",
          [userId]
        ) as Array<{ stepKey: string; reviewed: number }>;
        const steps: Record<string, boolean> = {};
        for (const r of rows) steps[r.stepKey] = r.reviewed === 1;
        return { ok: true, steps };
      } catch {
        return { ok: true, steps: {} as Record<string, boolean> };
      }
    }),

  /** Report a client-side error (structured error boundary reporting) */
  reportClientError: protectedProcedure
    .input(z.object({
      message: z.string().max(2000),
      stack: z.string().max(8000).optional(),
      componentStack: z.string().max(8000).optional(),
      url: z.string().max(500).optional(),
      userAgent: z.string().max(500).optional(),
      timestamp: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const user = ctx.user;
      logger.error({
        module: "ClientError",
        userId: user?.id,
        userName: user?.name,
        url: input.url,
        errorMessage: input.message,
        componentStack: input.componentStack?.slice(0, 500),
      }, `[ClientError] ${input.message}`);
      try {
        await notifyOwner({
          title: `Client Error: ${input.message.slice(0, 80)}`,
          content: [
            `**User:** ${user?.name ?? "Unknown"} (${user?.email ?? "N/A"})`,
            `**URL:** ${input.url ?? "N/A"}`,
            `**Time:** ${input.timestamp ?? new Date().toISOString()}`,
            `**Error:** ${input.message}`,
            input.componentStack ? `**Component Stack:**\n\`\`\`\n${input.componentStack.slice(0, 500)}\n\`\`\`` : "",
          ].filter(Boolean).join("\n\n"),
        });
      } catch {
        // Notification delivery is best-effort
      }
      return { reported: true };
    }),

  /** Send a test email to verify SMTP configuration */
  testSmtpEmail: adminProcedure
    .input(z.object({ recipientEmail: z.string().email() }))
    .mutation(async ({ input }) => {
      if (!ENV.smtpHost || !ENV.smtpUser || !ENV.smtpPass) {
        return { ok: false, error: "SMTP is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS first." };
      }
      try {
        const nodemailer = await import("nodemailer");
        const transporter = nodemailer.createTransport({
          host: ENV.smtpHost,
          port: ENV.smtpPort,
          secure: ENV.smtpPort === 465,
          auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
        });
        // Verify connection first
        await transporter.verify();
        // Send test email
        await transporter.sendMail({
          from: ENV.smtpFrom ? `"TriveraCore" <${ENV.smtpFrom}>` : ENV.smtpUser,
          to: input.recipientEmail,
          subject: "[TriveraCore] SMTP Test — Email Delivery Confirmed",
          text: `This is a test email from TriveraCore.\n\nIf you received this, your SMTP configuration is working correctly.\n\nServer: ${ENV.smtpHost}:${ENV.smtpPort}\nFrom: ${ENV.smtpFrom || ENV.smtpUser}\nTimestamp: ${new Date().toISOString()}`,
          html: `
            <div style="font-family:system-ui,-apple-system,sans-serif;max-width:500px;margin:0 auto;">
              <div style="background:#059669;padding:16px 20px;border-radius:8px 8px 0 0;">
                <h2 style="color:#fff;margin:0;font-size:16px;">SMTP Test Successful</h2>
              </div>
              <div style="border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;padding:20px;">
                <p style="color:#334155;">Your SMTP configuration is working correctly.</p>
                <table style="width:100%;font-size:13px;border-collapse:collapse;margin:12px 0;">
                  <tr><td style="padding:6px 0;color:#64748b;">Server</td><td>${ENV.smtpHost}:${ENV.smtpPort}</td></tr>
                  <tr><td style="padding:6px 0;color:#64748b;">From</td><td>${ENV.smtpFrom || ENV.smtpUser}</td></tr>
                  <tr><td style="padding:6px 0;color:#64748b;">Sent</td><td>${new Date().toISOString()}</td></tr>
                </table>
                <p style="color:#94a3b8;font-size:11px;margin-top:16px;">TriveraCore — Operations Platform</p>
              </div>
            </div>`,
        });
        return { ok: true, message: `Test email sent to ${input.recipientEmail}` };
      } catch (err: any) {
        return { ok: false, error: err?.message ?? "SMTP connection failed" };
      }
    }),

  /** Mark a wizard step as reviewed for the current user */
  markStepReviewed: publicProcedure
    .input(z.object({
      userId: z.number(),
      stepKey: z.string().min(1).max(64),
      reviewed: z.boolean().default(true),
    }))
    .mutation(async ({ input }) => {
      try {
        await rawExecute(
          `INSERT INTO setup_step_progress (userId, stepKey, reviewed, reviewedAt)
           VALUES (?, ?, ?, NOW())
           ON DUPLICATE KEY UPDATE reviewed = ?, reviewedAt = NOW(), updatedAt = NOW()` as any,
          [input.userId, input.stepKey, input.reviewed ? 1 : 0, input.reviewed ? 1 : 0]
        );
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message ?? "Failed to save step progress" };
      }
    }),
});
