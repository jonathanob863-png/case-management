import "dotenv/config";
import express from "express";
import compression from "compression";
import { createServer } from "http";
import net from "net";
import helmet from "helmet";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { registerLocalAuthRoutes } from "../routers/localAuth";
import { registerForgotPasswordRoutes } from "../routers/forgotPassword";
import { apiKeyMiddleware, createApiV1Router } from "../routers/apiKeys";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { startDripProcessor, stopDripProcessor } from "../emailDrip";
import rateLimit from "express-rate-limit";

// ─── Rate limiters ────────────────────────────────────────────────────────────
/** General tRPC API limiter: 300 requests / 1 minute per IP */
const trpcLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please slow down." },
  skip: () => process.env.NODE_ENV === "test",
});

/** Strict limiter for auth endpoints: 20 requests / 15 minutes per IP */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts, please try again later." },
  skip: () => process.env.NODE_ENV === "test",
});
/** Stricter limiter for public form submissions: 10 requests / 5 minutes per IP */
const publicMutationLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many submissions, please try again later." },
  skip: () => process.env.NODE_ENV === "test",
});

/** AI/LLM endpoint limiter: 30 requests / 1 minute per IP */
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "AI rate limit exceeded. Please wait before sending more requests." },
  skip: () => process.env.NODE_ENV === "test",
});

/** Bulk operation limiter: 10 requests / 1 minute per IP */
const bulkOpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many bulk operations. Please wait before trying again." },
  skip: () => process.env.NODE_ENV === "test",
});

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  // ── Startup validation — check env vars and detect deploy mode ──────────────
  const { runStartupValidation } = await import("../startupValidation");
  runStartupValidation();

  // ── Env var validation — categorise required/recommended/optional ──────────
  const { runEnvValidation } = await import("../envValidation");
  runEnvValidation();

  // Initialise cache layer (Redis if REDIS_URL is set, in-process LRU otherwise)
  const { initCache } = await import("../cache");
  await initCache();

  const app = express();
  const server = createServer(app);

  // Trust the first proxy hop — required for express-rate-limit behind Manus/nginx reverse proxy
  app.set("trust proxy", 1);

  // ─── Security headers (helmet) ────────────────────────────────────────────
  app.use(helmet({
    // Allow inline scripts/styles needed by Vite in development
    contentSecurityPolicy: process.env.NODE_ENV === 'production' ? {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "https://maps.googleapis.com",       // Google Maps JS API
        ],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",                    // Tailwind + shadcn runtime styles
          "https://fonts.googleapis.com",       // Google Fonts CSS
        ],
        fontSrc: [
          "'self'",
          "https://fonts.gstatic.com",          // Google Fonts files
        ],
        imgSrc: [
          "'self'",
          "data:",                               // Base64 inline images
          "blob:",                               // Canvas / generated images
          "https://d2xsxph8kpxj0f.cloudfront.net", // CDN static assets
          "https://maps.googleapis.com",         // Google Maps tiles
          "https://maps.gstatic.com",            // Google Maps static assets
          "https://*.ggpht.com",                 // Google Maps Street View
          "https://*.google.com",                // Google Maps satellite
          "https://*.googleapis.com",            // Google Maps API images
        ],
        connectSrc: [
          "'self'",
          "https://maps.googleapis.com",         // Google Maps API
          "https://api.manus.im",                // Manus OAuth
          "https://*.manus.im",                  // Manus services
        ],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: [],
      },
    } : false,
    // Don't set COEP in dev — breaks Vite HMR
    crossOriginEmbedderPolicy: process.env.NODE_ENV === 'production',
  }));

  // ─── Stripe webhook (MUST be before express.json to get raw body) ─────────
  const { handleStripeWebhook } = await import("../stripeIntegration");
  app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), handleStripeWebhook);

  // ─── Response compression (gzip/brotli) ──────────────────────────────────
  // Compress all responses > 1KB. Skip SSE streams (they need chunked transfer).
  app.use(compression({
    level: 6,           // balanced speed vs ratio (1=fastest, 9=best compression)
    threshold: 1024,    // only compress responses > 1KB
    filter: (req, res) => {
      // Don't compress SSE streams or already-compressed responses
      if (req.path.startsWith('/api/sse/stream')) return false;
      if (req.headers['accept'] === 'text/event-stream') return false;
      return compression.filter(req, res);
    },
  }));

  // ─── API Response Time Tracking ──────────────────────────────────────────
  const { responseTimeMiddleware } = await import("../responseTimeTracker.js");
  app.use(responseTimeMiddleware);

  // ─── Lazy Job Runner (CloudRun-compatible background jobs) ────────────────
  const { lazyJobMiddleware, startFallbackTimer } = await import("../lazyJobRunner.js");
  app.use(lazyJobMiddleware());
  startFallbackTimer();

  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  // Storage proxy for /manus-storage/* paths
  registerStorageProxy(app);
  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);
  // Apply strict rate limiting to all auth endpoints
  app.use("/api/auth", authLimiter);
  app.use("/api/oauth", authLimiter);
  // Email+password auth for self-hosted deployments (enabled via LOCAL_AUTH_ENABLED=true)
  registerLocalAuthRoutes(app);
  // Forgot-password / reset-password routes (self-hosted only)
  registerForgotPasswordRoutes(app);
  // xyOps job orchestration webhook
  const { registerXyOpsWebhook } = await import("../xyopsWebhook.js");
  registerXyOpsWebhook(app);
  // API key Bearer token middleware — authenticates programmatic requests
  app.use(apiKeyMiddleware);
  // REST API v1 — programmatic access (GET /api/v1/health, GET /api/v1/me)
  app.use('/api/v1', createApiV1Router());

  // DEV-ONLY: Auto-login endpoint for screen recording purposes
  if (process.env.NODE_ENV === 'development') {
    app.get('/dev-autologin', async (req, res) => {
      try {
        const { sdk } = await import('./sdk');
        const { ENV } = await import('./env');
        const { getSessionCookieOptions } = await import('./cookies');
        const { COOKIE_NAME, ONE_YEAR_MS } = await import('../../shared/const');
        const token = await sdk.createSessionToken(ENV.ownerOpenId, {
          name: process.env.OWNER_NAME || 'Owner',
          expiresInMs: ONE_YEAR_MS,
        });
        // Use Lax sameSite for localhost HTTP (SameSite=None requires HTTPS)
        res.cookie(COOKIE_NAME, token, {
          httpOnly: true,
          path: '/',
          sameSite: 'lax',
          secure: false,
          maxAge: ONE_YEAR_MS,
        });
        // Prevent open redirect — only allow relative paths
        const rawRedirect = (req.query.to as string) || '/';
        const redirect = rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/';
        res.redirect(redirect);
      } catch (e: any) {
        res.status(500).send('Auto-login failed');
      }
    });
  }

  // Lightweight DB connectivity probe — used by load balancers and uptime monitors
  app.get('/api/health/db', async (_req, res) => {
    const start = Date.now();
    try {
      const mysql = await import('mysql2/promise');
      const conn = await mysql.default.createConnection(process.env.DATABASE_URL!);
      try {
        await conn.execute('SELECT 1');
        const latency_ms = Date.now() - start;
        res.status(200).json({
          status: 'ok',
          latency_ms,
          timestamp: new Date().toISOString(),
        });
      } finally {
        await conn.end();
      }
    } catch (e: any) {
      res.status(503).json({
        status: 'error',
        latency_ms: Date.now() - start,
        message: process.env.NODE_ENV === 'development' ? e.message : 'Database connectivity check failed',
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Health check endpoint — validates all critical DB queries
  app.get('/api/health', async (_req, res) => {
    try {
      const { runHealthChecks } = await import('../health');
      const checks = await runHealthChecks();
      const allOk = checks.every(c => c.status === 'ok');
      res.status(allOk ? 200 : 207).json({
        status: allOk ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        checks,
      });
    } catch (e: any) {
      res.status(500).json({ status: 'error', message: process.env.NODE_ENV === 'development' ? e.message : 'Health check failed' });
    }
  });

  // ─── Session auth guard for REST endpoints ─────────────────────────────────
  // Protects non-tRPC REST routes that handle sensitive data (CSV import, PDF export)
  const requireSessionAuth: express.RequestHandler = async (req, res, next) => {
    try {
      // Skip if already authenticated via API key middleware
      if ((req as any).apiKey) return next();
      const { sdk: authSdk } = await import('./sdk');
      const user = await authSdk.authenticateRequest(req);
      if (!user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      (req as any).user = user;
      next();
    } catch {
      res.status(401).json({ error: 'Authentication required' });
    }
  };

  // SSE real-time event stream (auth optional — userId extracted from session)
  const { createSSERouter } = await import('../sseEventBus.js');
  app.use(createSSERouter());

  // CSV Bulk Import REST endpoints (auth required — admin-level data ingestion)
  const { csvImportRouter } = await import('../csvImport.js');
  app.use('/api/import', requireSessionAuth, csvImportRouter);

  // Due Diligence PDF Export (auth required — contains sensitive case data)
  const { ddPdfRouter } = await import('../ddPdfExport.js');
  app.use('/api/dd-report', requireSessionAuth, ddPdfRouter);

  // Performance Report PDF Export (auth required — contains operational metrics)
  const { performanceReportPdfRouter } = await import('../performanceReportPdf.js');
  app.use('/api/reports', requireSessionAuth, performanceReportPdfRouter);

  // Tag Governance Scheduled Report (auth required — weekly compliance summary)
  const { tagGovernanceReportRouter } = await import('../tagGovernanceReport.js');
  app.use('/api/scheduled/tag-governance-report', requireSessionAuth, tagGovernanceReportRouter);

  // SOP Review Reminders Scheduled Endpoint (auth required — review date alerts)
  const { sopReviewRemindersRouter } = await import('../sopReviewReminders.js');
  app.use('/api/scheduled/sop-review-reminders', requireSessionAuth, sopReviewRemindersRouter);

  // Tag Trend Snapshot Scheduled Endpoint (auth required — weekly tag usage capture)
  const { tagTrendSnapshotRouter } = await import('../tagTrendSnapshot.js');
  app.use('/api/scheduled/tag-trend-snapshot', requireSessionAuth, tagTrendSnapshotRouter);

  // ─── Persistent iCal Compliance Calendar Feed ────────────────────────────
  app.get('/api/compliance-calendar.ics', async (req, res) => {
    try {
      const { generateComplianceIcal } = await import('../routers/aiTimeline.js');
      const { rawQuery } = await import('../rawDb.js');

      const monthsParam = parseInt(req.query.months as string) || 3;
      const typesParam = req.query.types as string | undefined;
      const allowedTypes = typesParam ? typesParam.split(',').map(t => t.trim()) : null;

      // Calculate date range: from start of current month to N months ahead
      const now = new Date();
      const startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const endRaw = new Date(now.getFullYear(), now.getMonth() + monthsParam, 1);
      const endDate = `${endRaw.getFullYear()}-${String(endRaw.getMonth() + 1).padStart(2, '0')}-01`;

      const allEvents: Array<{ date: string; type: string; title: string; description?: string }> = [];

      // DPIA reviews
      if (!allowedTypes || allowedTypes.includes('dpia')) {
        try {
          const dpias = await rawQuery<any>(
            `SELECT dpiaId, dpiaName, nextReviewDate FROM dpia_approvals WHERE nextReviewDate >= ? AND nextReviewDate < ? AND status = 'approved'`,
            [startDate, endDate]
          );
          for (const d of dpias) {
            if (d.nextReviewDate) {
              allEvents.push({
                date: new Date(d.nextReviewDate).toISOString().slice(0, 10),
                type: 'dpia_review',
                title: `DPIA Review: ${d.dpiaName || d.dpiaId}`,
                description: `Scheduled DPIA review for ${d.dpiaName || d.dpiaId}`,
              });
            }
          }
        } catch { /* table may not exist */ }
      }

      // SLA breaches
      if (!allowedTypes || allowedTypes.includes('sla')) {
        try {
          const breaches = await rawQuery<any>(
            `SELECT id, subjectName, slaBreachedAt, alertLevel FROM subject_alerts WHERE slaBreachedAt >= ? AND slaBreachedAt < ?`,
            [startDate, endDate]
          );
          for (const b of breaches) {
            allEvents.push({
              date: new Date(b.slaBreachedAt).toISOString().slice(0, 10),
              type: 'sla_deadline',
              title: `SLA Breach: ${b.subjectName}`,
              description: `SLA breach for subject ${b.subjectName} (alert level: ${b.alertLevel})`,
            });
          }
        } catch { /* table may not exist */ }
      }

      // Integrity checks
      if (!allowedTypes || allowedTypes.includes('integrity')) {
        try {
          const checks = await rawQuery<any>(
            `SELECT id, completedAt, totalChecked, passed, failed FROM integrity_check_runs WHERE completedAt >= ? AND completedAt < ?`,
            [startDate, endDate]
          );
          for (const c of checks) {
            allEvents.push({
              date: new Date(c.completedAt).toISOString().slice(0, 10),
              type: 'integrity_check',
              title: `Integrity Check: ${c.totalChecked} items (${c.failed > 0 ? c.failed + ' failed' : 'all passed'})`,
              description: `Evidence integrity check: ${c.totalChecked} checked, ${c.passed} passed, ${c.failed} failed`,
            });
          }
        } catch { /* table may not exist */ }
      }

      const icalContent = generateComplianceIcal(allEvents);
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', 'inline; filename="compliance-calendar.ics"');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(icalContent);
    } catch (err) {
      console.error('[iCal Feed] Error:', err);
      res.status(500).send('Internal Server Error');
    }
  });

  // tRPC API
  app.use("/api/trpc", trpcLimiter);
  // Stricter rate limit for public form submission endpoints
  app.use("/api/trpc/inquiries.submit", publicMutationLimiter);
  app.use("/api/trpc/serviceRequests.submit", publicMutationLimiter);
  app.use("/api/trpc/stakeholderPortal.submitFeedback", publicMutationLimiter);
  // AI/LLM endpoint rate limiting
  app.use("/api/trpc/razor.askSentinel", aiLimiter);
  app.use("/api/trpc/razor.generateShiftBrief", aiLimiter);
  app.use("/api/trpc/razor.aiClassifyThreat", aiLimiter);
  app.use("/api/trpc/razor.aiAnalysePatterns", aiLimiter);
  app.use("/api/trpc/cms.admin.suggestAssignment", aiLimiter);
  app.use("/api/trpc/aiTimeline.analyseMedia", aiLimiter);
  app.use("/api/trpc/aiTimeline.generateComplianceAssessment", aiLimiter);
  app.use("/api/trpc/weeklyRecap.generate", aiLimiter);
  app.use("/api/trpc/monthlyReport.generate", aiLimiter);
  app.use("/api/trpc/sopBot.ask", aiLimiter);
  // Bulk operation rate limiting
  app.use("/api/trpc/cms.bulkUpdateStatus", bulkOpLimiter);
  app.use("/api/trpc/cms.bulkAssign", bulkOpLimiter);
  app.use("/api/trpc/cms.bulkExport", bulkOpLimiter);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // ─── Global Express error-handling middleware ──────────────────────────────
  // Catches unhandled errors from non-tRPC REST endpoints (CSV import, PDF export, health)
  // Must be registered AFTER all routes but BEFORE Vite/static middleware
  app.use((err: any, _req: any, res: any, _next: any) => {
    const statusCode = err.statusCode || err.status || 500;
    console.error('[Express] Unhandled route error:', {
      message: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
      path: _req?.path,
      method: _req?.method,
    });
    // Never leak stack traces or internal details in production
    res.status(statusCode).json({
      error: statusCode === 500 ? 'Internal server error' : err.message || 'Request failed',
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
    });
  });

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    startDripProcessor();

    // Start background health check alerting
    import('../healthAlerting').then(({ startHealthAlerting }) => {
      startHealthAlerting();
    }).catch(err => {
      console.warn('[HealthAlerting] Failed to start:', err.message);
    });
  });
}

startServer().catch(console.error);

// ─── Interval timer registry (for graceful shutdown) ────────────────────────
const _intervalHandles: ReturnType<typeof setInterval>[] = [];
function managedInterval(fn: () => Promise<void> | void, ms: number): ReturnType<typeof setInterval> {
  const handle = setInterval(fn, ms);
  _intervalHandles.push(handle);
  return handle;
}

// ─── Graceful shutdown ────────────────────────────────────────────────────────
async function gracefulShutdown(signal: string) {
  console.log(`\n[Server] ${signal} received — shutting down gracefully...`);
  // 1. Clear all managed intervals
  for (const h of _intervalHandles) clearInterval(h);
  console.log(`[Server] Cleared ${_intervalHandles.length} interval timers`);
  // 2. Stop GDPR job
  try {
    const { stopGdprNotificationJob } = await import('../gdprNotificationJob.js');
    stopGdprNotificationJob();
  } catch { /* ignore */ }
  // 2b. Stop SLA breach job
  try {
    const { stopSlaBreachJob } = await import('../slaBreachJob.js');
    stopSlaBreachJob();
  } catch { /* ignore */ }
  // 2c. Stop integrity check job
  try {
    const { stopIntegrityCheckJob } = await import('../integrityCheckJob.js');
    stopIntegrityCheckJob();
  } catch { /* ignore */ }
  // 2d. Stop compliance digest job
  try {
    const { stopComplianceDigestJob } = await import('../complianceDigestJob.js');
    stopComplianceDigestJob();
  } catch { /* ignore */ }
  // 2e. Stop retention archive job
  try {
    const { stopRetentionArchiveJob } = await import('../retentionArchiveJob.js');
    stopRetentionArchiveJob();
  } catch { /* ignore */ }
  // 2f. Stop monitoring digest job
  try {
    const { stopMonitoringDigestJob } = await import('../monitoringDigestJob.js');
    stopMonitoringDigestJob();
  } catch { /* ignore */ }
  // 2g. Stop OSINT health checker
  try {
    const { stopOsintHealthChecker } = await import('../routers/osintToolRegistry.js');
    stopOsintHealthChecker();
  } catch { /* ignore */ }
  try {
    const { stopShiftHandoverScheduler } = await import('../routers/razor.js');
    stopShiftHandoverScheduler();
  } catch { /* ignore */ }
  // 3. Stop email drip processor
  try { stopDripProcessor(); } catch { /* ignore */ }
  // 4. Stop all cron jobs
  try {
    const { stopAllCronJobs } = await import('../cronScheduler.js');
    stopAllCronJobs();
  } catch { /* ignore */ }
  // 4b. Stop lazy jobs
  try {
    const { stopLazyJobs } = await import('../lazyJobRunner.js');
    stopLazyJobs();
  } catch { /* ignore */ }
  // 4. Close DB pool
  try {
    const { closeDb } = await import('../rawDb.js');
    await closeDb();
  } catch (e: any) {
    console.error('[Server] Error closing DB pool:', e?.message);
  }
  process.exit(0);
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ─── Global error handlers — prevent unhandled errors from crashing the process ─
process.on('unhandledRejection', (reason: unknown) => {
  console.error('[FATAL] Unhandled promise rejection:', reason);
  // Attempt to notify the owner (best-effort, non-blocking)
  import('../emailNotifications.js')
    .then(({ sendEmailNotification }) =>
      sendEmailNotification({
        to: process.env.NOTIFY_EMAIL || '',
        subject: 'TriveraCore — Unhandled Promise Rejection',
        bodyText: String(reason),
      }).catch(() => {})
    )
    .catch(() => {});
  // Do NOT call process.exit — keep the server alive
});

process.on('uncaughtException', (err: Error) => {
  console.error('[FATAL] Uncaught exception:', err);
  // Attempt to notify the owner (best-effort, non-blocking)
  import('../emailNotifications.js')
    .then(({ sendEmailNotification }) =>
      sendEmailNotification({
        to: process.env.NOTIFY_EMAIL || '',
        subject: 'TriveraCore — Uncaught Exception',
        bodyText: err.stack || err.message,
      }).catch(() => {})
    )
    .catch(() => {});
  // Do NOT call process.exit — keep the server alive for recoverable errors
});

// ─── Consolidated table creation (single source of truth) ────────────────────
import("../startupMigrations.js").then(({ runStartupMigrations }) => runStartupMigrations()).catch((e: any) => console.error("[StartupMigrations] Error:", e?.message));

// Seed SOP documents into the database on startup
import("../seedSops.js").then(({ seedSops }) => seedSops()).catch((e: any) => console.error("[SOP Seed] Error:", e));
// Seed action permissions matrix
import("../seedActionPermissions.js").then(({ seedActionPermissions }) => seedActionPermissions()).catch((e: any) => console.error("[Action Permissions] Import error:", e?.message));
// Cybersecurity Skills Knowledge Base (Anthropic Cybersecurity Skills — Apache 2.0)
import("../routers/cybersecSkills.js").then(({ ensureCybersecSkillsTables, seedCybersecSkills }) => ensureCybersecSkillsTables().then(() => seedCybersecSkills())).catch((e: any) => console.error("[CybersecSkills] Init error:", e?.message));
// OSINT Tool Registry (curated from Awesome-OSINT, OSINT-Cheat-sheet, People-Search-OSINT, Recordly)
import("../routers/osintToolRegistry.js").then(({ ensureOsintToolRegistryTables, seedOsintToolRegistry }) => ensureOsintToolRegistryTables().then(() => seedOsintToolRegistry())).catch((e: any) => console.error("[OsintToolRegistry] Init error:", e?.message));

// ─── xyOps Job Registry ─────────────────────────────────────────────────────
import("../services/xyops.js").then(({ initJobRegistry }) => {
  initJobRegistry();
}).catch((e: any) => console.error('[xyOps] Registry init error:', e?.message));

// ─── RSS Feed Ingestion ─────────────────────────────────────────────────────
import("../rssIngestion.js").then(async ({ seedDefaultFeeds, pollRssFeeds }) => {
  try {
    await seedDefaultFeeds();
    console.log('[RSS] Default feed sources seeded');
    const result = await pollRssFeeds();
    console.log(`[RSS] Initial poll — processed: ${result.processed}, created: ${result.created}, errors: ${result.errors}`);
  } catch (e: any) {
    console.error('[RSS] Startup error:', e?.message);
  }
}).catch((e: any) => console.error('[RSS] Import error:', e?.message));

managedInterval(async () => {
  try {
    const { pollRssFeeds } = await import('../rssIngestion.js');
    const result = await pollRssFeeds();
    if (result.created > 0) console.log(`[RSS] Poll — ${result.created} new entries ingested`);
  } catch (e: any) {
    console.error('[RSS] Poll error:', e?.message);
  }
  // Run proximity alert check after each RSS poll
  try {
    const { runProximityAlertCheck } = await import('../routers/locationMonitor.js');
    const alertResult = await runProximityAlertCheck();
    if (alertResult.alerts > 0) console.log(`[Location Monitor] ${alertResult.alerts} new proximity alerts triggered`);
  } catch (e: any) {
    console.error('[Location Monitor] Proximity check error:', e?.message);
  }
}, 15 * 60 * 1000);

// ─── Regulatory Change Monitor ──────────────────────────────────────────────
import("../regulatoryMonitor.js").then(async ({ runRegulatoryMonitor }) => {
  // Initial run on startup (delayed 2 min to let server settle)
  setTimeout(async () => {
    try {
      const result = await runRegulatoryMonitor();
      console.log(`[RegMonitor] Startup check — checked: ${result.checked}, alerts: ${result.alerts}`);
    } catch (e: any) { console.error('[RegMonitor] Startup error:', e?.message); }
  }, 2 * 60 * 1000);

  // Run every 6 hours
  managedInterval(async () => {
    try {
      const result = await runRegulatoryMonitor();
      if (result.alerts > 0) console.log(`[RegMonitor] Poll — ${result.alerts} new regulatory alerts`);
    } catch (e: any) { console.error('[RegMonitor] Poll error:', e?.message); }
  }, 6 * 60 * 60 * 1000);
}).catch((e: any) => console.error('[RegMonitor] Import error:', e?.message));

// ─── Threat Intelligence Poller (OTX + NVD) ────────────────────────────
import("../threatIntelPoller.js").then(async ({ runThreatIntelPoller }) => {
  // Initial run on startup (delayed 3 min to let server + DB settle)
  setTimeout(async () => {
    try {
      const result = await runThreatIntelPoller();
      console.log(`[ThreatIntelPoller] Startup check — checked: ${result.checked}, alerts: ${result.alerts}`);
    } catch (e: any) { console.error('[ThreatIntelPoller] Startup error:', e?.message); }
  }, 3 * 60 * 1000);

  // Run every 4 hours
  managedInterval(async () => {
    try {
      const result = await runThreatIntelPoller();
      if (result.alerts > 0) console.log(`[ThreatIntelPoller] Poll — ${result.alerts} new threat intel alerts`);
    } catch (e: any) { console.error('[ThreatIntelPoller] Poll error:', e?.message); }
  }, 4 * 60 * 60 * 1000);
}).catch((e: any) => console.error('[ThreatIntelPoller] Import error:', e?.message));

// ─── Weekly Feed Gap Analysis Report ───────────────────────────────────────
import("../weeklyGapReport.js").then(async ({ generateWeeklyGapReport }) => {
  // Initial run on startup (delayed 5 min to let feeds seed)
  setTimeout(async () => {
    try {
      const result = await generateWeeklyGapReport();
      console.log(`[WeeklyGapReport] Startup report — sent: ${result.sent}`);
    } catch (e: any) { console.error('[WeeklyGapReport] Startup error:', e?.message); }
  }, 5 * 60 * 1000);

  // Run every 7 days (168 hours)
  managedInterval(async () => {
    try {
      const result = await generateWeeklyGapReport();
      console.log(`[WeeklyGapReport] Weekly report — sent: ${result.sent}`);
    } catch (e: any) { console.error('[WeeklyGapReport] Error:', e?.message); }
  }, 7 * 24 * 60 * 60 * 1000);
}).catch((e: any) => console.error('[WeeklyGapReport] Import error:', e?.message));

// ─── GDPR Notification & Auto-Purge Job ─────────────────────────────────────
import("../gdprNotificationJob.js").then(({ startGdprNotificationJob }) => {
  startGdprNotificationJob();
}).catch((e: any) => console.error('[GDPR] Job import error:', e?.message));

// ─── Due Diligence Review Reminder ──────────────────────────────────────────
import("../ddReviewReminder.js").then(({ startDDReviewReminderScheduler }) => {
  startDDReviewReminderScheduler();
}).catch((e: any) => console.error('[DD Review Reminder] Import error:', e?.message));

// ─── Sanctions List Auto-Refresh (daily at 02:00 UTC) ────────────────────────
import("../sanctionsRefresh.js").then(({ startSanctionsRefreshScheduler }) => {
  startSanctionsRefreshScheduler();
}).catch((e: any) => console.error('[Sanctions Refresh] Import error:', e?.message));

// ─── PEP Re-screen Scheduler (Tier 1: 30d, Tier 2: 60d, Tier 3: 90d) ──────────
import("../pepRescreenScheduler.js").then(({ startPepRescreenScheduler }) => {
  startPepRescreenScheduler();
}).catch((e: any) => console.error('[PEP Rescreen] Import error:', e?.message));

// ─── RAZOR Saved Search & Exec Intel Cadence Scheduler ─────────────────────
import("../jobScheduler.js").then(({ startJobScheduler }) => {
  startJobScheduler();
}).catch((e: any) => console.error('[JobScheduler] Import error:', e?.message));

// ─── SLA Breach Auto-Escalation Scanner ─────────────────────────────────────
import("../slaBreachJob.js").then(({ startSlaBreachJob }) => {
  startSlaBreachJob();
}).catch((e: any) => console.error('[SLA] Job import error:', e?.message));

// ─── Daily Integrity Check Scheduler ─────────────────────────────────────────────────
import("../integrityCheckJob.js").then(({ startIntegrityCheckJob }) => {
  startIntegrityCheckJob();
}).catch((e: any) => console.error('[IntegrityCheck] Job import error:', e?.message));

// ─── Compliance Digest Job ─────────────────────────────────────────────────
import("../complianceDigestJob.js").then(({ startComplianceDigestJob }) => {
  startComplianceDigestJob();
}).catch((e: any) => console.error('[ComplianceDigest] Job import error:', e?.message));

// ─── Monitoring Group Digest Job ──────────────────────────────────────────
import("../monitoringDigestJob.js").then(({ startMonitoringDigestJob }) => {
  startMonitoringDigestJob();
}).catch((e: any) => console.error('[MonitoringDigest] Job import error:', e?.message));

/// ─── Retention Archive Job ─────────────────────────────────────────
import("../retentionArchiveJob.js").then(({ startRetentionArchiveJob }) => {
  startRetentionArchiveJob();
}).catch((e: any) => console.error('[RetentionArchive] Job import error:', e?.message));

// ─── Canary Health Check Job (every 2 hours) ───────────────────────────
import("../canaryCheckJob.js").then(({ startCanaryCheckJob }) => {
  startCanaryCheckJob();
}).catch((e: any) => console.error('[Canary] Job import error:', e?.message));

// ─── OSINT Tool Health Checker (every 6 hours) ─────────────────────────────────────────────
import("../routers/osintToolRegistry.js").then(({ startOsintHealthChecker }) => {
  startOsintHealthChecker();
}).catch((e: any) => console.error('[OsintHealthChecker] Job import error:', e?.message));

// ─── RAZOR Shift Handover Scheduler (checks every minute for configured shift times) ───────
import("../routers/razor.js").then(({ startShiftHandoverScheduler }) => {
  startShiftHandoverScheduler();
}).catch((e: any) => console.error('[ShiftHandover] Job import error:', e?.message));

// ─── OSINT Health History Cleanup (daily — prune rows older than 30 days) ──────────────────
managedInterval(async () => {
  try {
    const { rawQuery } = await import('../rawDb.js');
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const result = await rawQuery(`DELETE FROM osint_health_history WHERE checkedAt < ?`, [cutoff]) as any;
    const deleted = result?.affectedRows ?? 0;
    if (deleted > 0) console.log(`[HealthHistoryCleanup] Pruned ${deleted} rows older than 30 days`);
  } catch (e: any) {
    console.error('[HealthHistoryCleanup] Error:', e?.message);
  }
}, 24 * 60 * 60 * 1000); // Every 24 hours

// ─── OSINT Auto-Discovery (configurable frequency — GitHub scan for new OSINT tools) ───────────
let lastDiscoveryRunAt = 0;
const FREQUENCY_MS: Record<string, number> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  biweekly: 14 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
};
managedInterval(async () => {
  try {
    const { rawQuery } = await import('../rawDb.js');
    const { notifyOwner } = await import('./notification.js');

    // Read discovery config from DB
    let enabled = true, frequency = 'weekly', minStars = 50;
    try {
      const cfgRows = await rawQuery(`SELECT * FROM osint_discovery_config ORDER BY id DESC LIMIT 1`) as any[];
      if (cfgRows.length > 0) {
        enabled = !!cfgRows[0].enabled;
        frequency = cfgRows[0].frequency ?? 'weekly';
        minStars = cfgRows[0].min_stars ?? 50;
      }
    } catch { /* table may not exist yet — use defaults */ }

    // Skip if disabled or frequency is 'off'
    if (!enabled || frequency === 'off') return;

    // Check if enough time has elapsed since last run
    const intervalMs = FREQUENCY_MS[frequency] ?? FREQUENCY_MS.weekly;
    if (lastDiscoveryRunAt > 0 && Date.now() - lastDiscoveryRunAt < intervalMs) return;
    lastDiscoveryRunAt = Date.now();

    // Run the same GitHub search queries as the manual trigger
    const queries = [
      'osint tools', 'osint framework', 'open source intelligence',
      'osint reconnaissance', 'social media intelligence socmint',
      'threat intelligence tools', 'digital forensics tools',
      'geolocation osint', 'dark web monitoring'
    ];
    let discovered = 0, duplicates = 0;
    const existingSlugs = (await rawQuery(`SELECT slug FROM osint_tool_registry`) as any[]).map((r: any) => r.slug);
    const existingDiscoveries = (await rawQuery(`SELECT slug FROM osint_tool_discoveries`) as any[]).map((r: any) => r.slug);
    const knownSlugs = new Set([...existingSlugs, ...existingDiscoveries]);

    for (const query of queries) {
      try {
        const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=20`;
        const resp = await fetch(url, { headers: { "Accept": "application/vnd.github.v3+json", "User-Agent": "TriveraCore-OSINT-Discovery" } });
        if (!resp.ok) continue;
        const data = await resp.json() as any;
        for (const repo of (data.items || [])) {
          if (!repo.html_url || repo.stargazers_count < minStars) continue;
          const slug = repo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
          if (knownSlugs.has(slug)) { duplicates++; continue; }
          knownSlugs.add(slug);
          const now = Date.now();
          await rawQuery(
            `INSERT IGNORE INTO osint_tool_discoveries (source, sourceUrl, name, slug, description, url, category, subcategory, tags, accessType, platform, githubStars, githubLanguage, githubLastUpdated, status, discoveredAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
            ['github', repo.html_url, repo.name, slug, (repo.description || '').slice(0, 500), repo.html_url, 'Uncategorised', '', JSON.stringify(repo.topics?.slice(0, 10) || []), 'free', repo.language === 'Python' ? 'cli' : 'web', repo.stargazers_count, repo.language || 'unknown', repo.pushed_at ? new Date(repo.pushed_at).getTime() : now, now, now]
          );
          discovered++;
        }
        await new Promise(r => setTimeout(r, 2000)); // Rate limit
      } catch { /* skip query */ }
    }

    if (discovered > 0) {
      console.log(`[AutoDiscovery] ${frequency} scan: ${discovered} new tools found, ${duplicates} duplicates skipped`);
      await notifyOwner({
        title: `OSINT Auto-Discovery: ${discovered} new tools found`,
        content: `The ${frequency} GitHub scan discovered ${discovered} new OSINT tools (min ${minStars} stars). ${duplicates} duplicates were skipped. Review them in the OSINT Tool Registry > Discovery tab.`
      });
    } else {
      console.log(`[AutoDiscovery] ${frequency} scan: no new tools (${duplicates} duplicates)`);
    }
  } catch (e: any) {
    console.error('[AutoDiscovery] Scan error:', e?.message);
  }
}, 60 * 60 * 1000); // Check every hour, actual run gated by frequency config

// ─── Compliance Webhook Retry Job (every 5 min) ─────────────────────────────────────────────
managedInterval(async () => {
  try {
    const { retryFailedWebhookDeliveries } = await import('../routers/aiTimeline.js');
    await retryFailedWebhookDeliveries();
  } catch (e: any) {
    console.error('[Webhook Retry] Error:', e?.message);
  }
}, 5 * 60 * 1000); // Every 5 minutes

// ─── Calendar Reminder Job (every 30 min) ─────────────────────────────────────────
managedInterval(async () => {
  try {
    const { processCalendarReminders } = await import('../routers/aiTimeline.js');
    const sent = await processCalendarReminders();
    if (sent > 0) console.log(`[Calendar Reminders] Sent ${sent} reminder(s)`);
  } catch (e: any) {
    console.error('[Calendar Reminders] Error:', e?.message);
  }
}, 30 * 60 * 1000); // Every 30 minutes

// ─── Scheduled Jobs ──────────────────────────────────────────────────────────

/**
 * Weekly Recap Scheduler — runs every Friday at 17:00 server time.
 * Generates a T&D weekly recap from this week's tasks and sends it via notifyOwner.
 */
function getWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function sendWeeklyRecap() {
  try {
    const { getDb } = await import('../db');
    const { tdTasks } = await import('../../drizzle/schema');
    const { invokeLLM } = await import('./llm');
    const { notifyOwner } = await import('./notification');
    const { eq } = await import('drizzle-orm');

    const db = await getDb();
    if (!db) return;

    const weekKey = getWeekKey();
    const tasks = await db.select().from(tdTasks).where(eq(tdTasks.weekKey, weekKey));

    if (tasks.length === 0) {
      console.log('[Scheduler] No tasks found for weekly recap, skipping.');
      return;
    }

    const taskSummary = tasks.map((t: any) =>
      `- ${t.name} (${t.assignee ?? 'unassigned'}) — Status: ${t.status}, Hours: ${t.hoursSpent ?? 0}h`
    ).join('\n');

    const response = await invokeLLM({
      messages: [
        { role: 'system', content: 'You are a T&D operations assistant. Generate a concise, professional weekly recap summary for the team manager based on the task data provided. Format it clearly with sections for completed work, in-progress items, and any blockers.' },
        { role: 'user', content: `Week: ${weekKey}\n\nTasks:\n${taskSummary}\n\nGenerate a weekly recap.` },
      ],
    });

    const recap = (response.choices[0]?.message?.content as string) ?? 'No recap generated.';

    await notifyOwner({
      title: `📊 T&D Weekly Recap — ${weekKey}`,
      content: recap,
    });

    console.log(`[Scheduler] Weekly recap sent for ${weekKey}`);
  } catch (err) {
    console.error('[Scheduler] Weekly recap failed:', err);
  }
}

// ─── ISO Audit Overdue Corrective Actions Daily Scan ───────────────────────
// Runs every day at 08:00 server time to flag overdue corrective actions
// and fire notification rules for any that have passed their due date.
managedInterval(async () => {
  const now = new Date();
  const isEightAM = now.getHours() === 8 && now.getMinutes() === 0;
  if (!isEightAM) return;
  try {
    const { scanOverdueCorrectiveActions } = await import('../routers/isoAudit.js');
    const result = await scanOverdueCorrectiveActions();
    if (result.flagged > 0) console.log(`[ISO Audit] Daily scan — ${result.flagged} overdue corrective actions flagged`);
  } catch (e: any) {
    console.error('[ISO Audit] Overdue scan error:', e?.message);
  }
}, 60 * 1000);

// ─── DST-aware Weekly Recap Scheduler ─────────────────────────────────────
// Checks every 15 minutes against per-region schedules in recap_schedules table.
// Replaces the old fixed Friday 17:00 trigger.
managedInterval(async () => {
  try {
    const { checkRecapSchedules } = await import('../routers/weeklyRecap.js');
    await checkRecapSchedules();
  } catch (e: any) {
    console.error('[WeeklyRecap] Scheduler error:', e?.message);
  }
}, 15 * 60 * 1000); // every 15 minutes

// ─── Monthly Compliance Report (1st of month, 08:00 UTC) ────────────────────────
// Sends a compliance summary email to all admin users on the 1st of each month
managedInterval(async () => {
  const now = new Date();
  const isFirstOfMonth = now.getUTCDate() === 1;
  const isEightAM = now.getUTCHours() === 8 && now.getUTCMinutes() === 0;
  if (!isFirstOfMonth || !isEightAM) return;
  console.log('[ComplianceReport] 1st of month 08:00 UTC — sending monthly compliance report...');
  try {
    const { sendMonthlyComplianceReport } = await import('../complianceReport.js');
    const result = await sendMonthlyComplianceReport('scheduled');
    console.log(`[ComplianceReport] Sent to ${result.sent} admins for ${result.month}`);
  } catch (e: any) {
    console.error('[ComplianceReport] Scheduler error:', e?.message);
  }
}, 60 * 1000);

// ─── Weekly SOP Expiry Digest (Monday 08:00 UTC) ────────────────────────────
// Sends a digest of SOPs expiring within 30 days to the owner every Monday
managedInterval(async () => {
  const now = new Date();
  const isMonday = now.getUTCDay() === 1;
  const isEightAM = now.getUTCHours() === 8 && now.getUTCMinutes() === 0;
  if (!isMonday || !isEightAM) return;
  console.log('[SopExpiryDigest] Monday 08:00 UTC — sending weekly SOP expiry digest...');
  try {
    const { sendSopExpiryDigest } = await import('../sopExpiryDigest.js');
    const result = await sendSopExpiryDigest();
    if (result.count > 0) {
      console.log(`[SopExpiryDigest] Digest sent — ${result.count} expiring SOPs`);
    } else {
      console.log('[SopExpiryDigest] No expiring SOPs this week — digest skipped.');
    }
  } catch (e: any) {
    console.error('[SopExpiryDigest] Scheduler error:', e?.message);
  }
}, 60 * 1000);
// ─── Daily SOP Review Reminder (08:00 UTC) ──────────────────────────────────
// Sends reminders for SOPs due for review within 7 days or overdue
managedInterval(async () => {
  const now = new Date();
  const isEightAM = now.getUTCHours() === 8 && now.getUTCMinutes() === 0;
  if (!isEightAM) return;
  console.log('[SopReviewReminder] 08:00 UTC — checking for SOPs due for review...');
  try {
    const { sendSopReviewReminders } = await import('../sopReviewReminder.js');
    const result = await sendSopReviewReminders();
    if (result.sent) {
      console.log(`[SopReviewReminder] Sent — ${result.overdueCount} overdue, ${result.upcomingCount} upcoming, ${result.ownerEmailsSent} owner emails.`);
    } else {
      console.log('[SopReviewReminder] No SOPs due for review — skipped.');
    }
  } catch (e: any) {
    console.error('[SopReviewReminder] Scheduler error:', e?.message);
  }
}, 60 * 1000);
// ─── Performance Report Scheduler (Weekly Mon 08:00 UTC, Monthly 1st 08:00 UTC) ──────
// Sends Weekly PDF every Monday and Monthly PDF on the 1st of each month
managedInterval(async () => {
  const now = new Date();
  const isMonday = now.getUTCDay() === 1;
  const isFirstOfMonth = now.getUTCDate() === 1;
  const isEightAM = now.getUTCHours() === 8 && now.getUTCMinutes() === 0;
  if (!isEightAM) return;
  if (isMonday) {
    console.log('[ReportScheduler] Monday 08:00 UTC — sending scheduled weekly performance report...');
    try {
      const { sendScheduledWeeklyReport } = await import('../performanceReportScheduler.js');
      const result = await sendScheduledWeeklyReport();
      console.log(`[ReportScheduler] Weekly report sent — recipients: ${result.sent}`);
    } catch (e: any) {
      console.error('[ReportScheduler] Weekly report error:', e?.message);
    }
  }
  if (isFirstOfMonth) {
    console.log('[ReportScheduler] 1st of month 08:00 UTC — sending scheduled monthly performance report...');
    try {
      const { sendScheduledMonthlyReport } = await import('../performanceReportScheduler.js');
      const result = await sendScheduledMonthlyReport();
      console.log(`[ReportScheduler] Monthly report sent — month: ${result.month}, recipients: ${result.sent}`);
    } catch (e: any) {
      console.error('[ReportScheduler] Monthly report error:', e?.message);
    }
  }
}, 60 * 1000);

// Init report scheduler tables on startup
(async () => {
  try {
    const { initReportSchedulerTables } = await import('../performanceReportScheduler.js');
    await initReportSchedulerTables();
    console.log('[ReportScheduler] Tables initialised');
  } catch (e: any) {
    console.error('[ReportScheduler] Table init error:', e?.message);
  }
})();

// Init Custom Dashboard tables on startup
(async () => {
  try {
    const { ensureCustomDashboardTables } = await import('../routers/customDashboard.js');
    await ensureCustomDashboardTables();
    console.log('[CustomDashboard] Tables initialised');
  } catch (e: any) {
    console.error('[CustomDashboard] Table init error:', e?.message);
  }
})();

// Init Compliance Workspace tables on startup
(async () => {
  try {
    const { ensureComplianceWorkspaceTables } = await import('../routers/complianceWorkspace.js');
    await ensureComplianceWorkspaceTables();
    console.log('[ComplianceWorkspace] Tables initialised');
  } catch (e: any) {
    console.error('[ComplianceWorkspace] Table init error:', e?.message);
  }
})();

// Init Entity Graph tables on startup
(async () => {
  try {
    const { ensureEntityGraphTables } = await import('../routers/entityGraph.js');
    await ensureEntityGraphTables();
    console.log('[EntityGraph] Tables initialised');
  } catch (e: any) {
    console.error('[EntityGraph] Table init error:', e?.message);
  }
})();

// Init watchlist scanner tables
(async () => {
  try {
    const { ensureWatchlistScannerTables } = await import('../routers/watchlistScanner.js');
    await ensureWatchlistScannerTables();
    console.log('[WatchlistScanner] Tables initialised');
  } catch (e: any) {
    console.error('[WatchlistScanner] Table init error:', e?.message);
  }
})();

// Init AI Governance tables on startup
(async () => {
  try {
    const { ensureAiGovernanceTables } = await import('../routers/aiGovernance.js');
    await ensureAiGovernanceTables();
    console.log('[AiGovernance] Tables initialised');
  } catch (e: any) {
    console.error('[AiGovernance] Table init error:', e?.message);
  }
})();

// Init Attestation tables on startup
(async () => {
  try {
    const { ensureAttestationTables } = await import('../routers/attestation.js');
    await ensureAttestationTables();
    console.log('[Attestation] Tables initialised');
  } catch (e: any) {
    console.error('[Attestation] Table init error:', e?.message);
  }
})();

(async () => {
  try {
    const { ensureGdprGatingTables } = await import('../routers/gdprGating.js');
    await ensureGdprGatingTables();
    console.log('[GDPR Gating] Tables initialised');
  } catch (e: any) {
    console.error('[GDPR Gating] Table init error:', e?.message);
  }
})();

(async () => {
  try {
    const { ensureExecIntelTables } = await import('../routers/execIntel.js');
    await ensureExecIntelTables();
    console.log('[ExecIntel] Tables initialised');
  } catch (e: any) {
    console.error('[ExecIntel] Table init error:', e?.message);
  }
})();

(async () => {
  try {
    const { ensureDetectionEngineTables } = await import('../routers/detectionEngine.js');
    await ensureDetectionEngineTables();
    console.log('[DetectionEngine] Tables initialised');
  } catch (e: any) {
    console.error('[DetectionEngine] Table init error:', e?.message);
  }
})();

(async () => {
  try {
    const { ensureOsintSearchTables } = await import('../routers/osintSearch.js');
    await ensureOsintSearchTables();
    console.log('[OsintSearch] Tables initialised');
  } catch (e: any) {
    console.error('[OsintSearch] Table init error:', e?.message);
  }
})();

(async () => {
  try {
    const { ensureThreatIntelTables } = await import('../routers/threatIntel.js');
    await ensureThreatIntelTables();
    console.log('[ThreatIntel] Tables initialised');
  } catch (e: any) {
    console.error('[ThreatIntel] Table init error:', e?.message);
  }
})();

// Init CMS template columns + comprehensive seed
(async () => {
  try {
    const { addTemplateColumns, seedComprehensiveTemplates } = await import('../migrations/addTemplateColumns.js');
    await addTemplateColumns();
    await seedComprehensiveTemplates();
    const { fillLegacyTemplates } = await import('../migrations/fillLegacyTemplates.js');
    await fillLegacyTemplates();
    const { fillLegacyTemplates2 } = await import('../migrations/fillLegacyTemplates2.js');
    await fillLegacyTemplates2();
    const { fillLegacyTemplates3 } = await import('../migrations/fillLegacyTemplates3.js');
    await fillLegacyTemplates3();
    const { migrateTrainingQuizzes } = await import('../migrations/addTrainingQuizzes.js');
    await migrateTrainingQuizzes();
    const { seedOnboardingQuizzes } = await import('../migrations/seedOnboardingQuizzes.js');
    await seedOnboardingQuizzes();
    const { migrateCustomDomains } = await import('../migrations/addCustomDomains.js');
    await migrateCustomDomains();
    const { migrateMcpSecurity } = await import('../routers/mcpSecurity.js');
    await migrateMcpSecurity();
    const { addArchiveFields } = await import('../migrations/addArchiveFields.js');
    await addArchiveFields();
    const { renameIrColumns } = await import('../migrations/renameIrColumns.js');
    await renameIrColumns();
    const { createQuizCertificatesTable } = await import('../migrations/createQuizCertificates.js');
    await createQuizCertificatesTable();
  } catch (e: any) {
    console.error('[CMS Templates] Migration/seed error:', e?.message);
  }
})();

// ─── Performance Indexes ────────────────────────────────────────────────────────────────
// Add indexes on hot columns to speed up common WHERE/ORDER BY patterns.
// CREATE INDEX IF NOT EXISTS is MySQL 8.0.29+ safe; silently no-ops if index exists.
(async () => {
  try {
    const { rawExecute } = await import('../rawDb.js');
    const indexes = [
      // cases — most queried table (76 FROM references)
      'CREATE INDEX IF NOT EXISTS idx_cases_status ON cases (status)',
      'CREATE INDEX IF NOT EXISTS idx_cases_tenantId ON cases (tenantId)',
      'CREATE INDEX IF NOT EXISTS idx_cases_userId ON cases (userId)',
      'CREATE INDEX IF NOT EXISTS idx_cases_createdAt ON cases (createdAt)',
      'CREATE INDEX IF NOT EXISTS idx_cases_deletedAt ON cases (deletedAt)',
      'CREATE INDEX IF NOT EXISTS idx_cases_priority ON cases (priority)',
      // razor_osint_entries (33 refs)
      'CREATE INDEX IF NOT EXISTS idx_osint_entries_status ON razor_osint_entries (status)',
      'CREATE INDEX IF NOT EXISTS idx_osint_entries_userId ON razor_osint_entries (userId)',
      'CREATE INDEX IF NOT EXISTS idx_osint_entries_createdAt ON razor_osint_entries (createdAt)',
      'CREATE INDEX IF NOT EXISTS idx_osint_entries_sourceUrl ON razor_osint_entries (source_url(255))',
      // case_time_logs (19 refs)
      'CREATE INDEX IF NOT EXISTS idx_time_logs_caseId ON case_time_logs (caseId)',
      'CREATE INDEX IF NOT EXISTS idx_time_logs_userId ON case_time_logs (userId)',
      // service_requests (16 refs)
      'CREATE INDEX IF NOT EXISTS idx_svc_req_status ON service_requests (status)',
      'CREATE INDEX IF NOT EXISTS idx_svc_req_tenantId ON service_requests (tenantId)',
      // team_analytics (16 refs)
      'CREATE INDEX IF NOT EXISTS idx_team_analytics_weekStart ON team_analytics (weekStart)',
      // osint_tool_registry (16 refs)
      'CREATE INDEX IF NOT EXISTS idx_osint_reg_status ON osint_tool_registry (status)',
      'CREATE INDEX IF NOT EXISTS idx_osint_reg_category ON osint_tool_registry (category)',
      // automated_reports (18 refs)
      'CREATE INDEX IF NOT EXISTS idx_auto_reports_status ON automated_reports (status)',
      'CREATE INDEX IF NOT EXISTS idx_auto_reports_userId ON automated_reports (userId)',
      // analyst_capacity (15 refs)
      'CREATE INDEX IF NOT EXISTS idx_analyst_cap_userId ON analyst_capacity (userId)',
      // ai_usage_logs
      'CREATE INDEX IF NOT EXISTS idx_ai_usage_status ON ai_usage_logs (status)',
      'CREATE INDEX IF NOT EXISTS idx_ai_usage_feature ON ai_usage_logs (feature)',
      // sops (9 refs)
      'CREATE INDEX IF NOT EXISTS idx_sops_status ON sops (status)',
      // compliance_documents (11 refs)
      'CREATE INDEX IF NOT EXISTS idx_comp_docs_status ON compliance_documents (status)',
      // subject_entities (10 refs)
      'CREATE INDEX IF NOT EXISTS idx_subject_entities_status ON subject_entities (status)',
    ];
    let created = 0;
    for (const sql of indexes) {
      try {
        await rawExecute(sql);
        created++;
      } catch (e: any) {
        // Silently skip if table doesn't exist yet or index already exists
        if (!e?.message?.includes("doesn't exist")) {
          console.warn(`[Indexes] Skipped: ${e?.message}`);
        }
      }
    }
    console.log(`[Indexes] Ensured ${created}/${indexes.length} performance indexes`);
  } catch (e: any) {
    console.error('[Indexes] Error creating indexes:', e?.message);
  }
})();

// ─── Nightly Soft-Delete Purge (02:30 UTC) ────────────────────────────────────────────/ Permanently hard-deletes records where deletedAt < NOW() - 90 days 90 days
managedInterval(async () => {
  const now = new Date();
  const isTarget = now.getUTCHours() === 2 && now.getUTCMinutes() === 30;
  if (!isTarget) return;
  console.log('[Purge] 02:30 UTC — running nightly soft-delete purge...');
  const isDryRun = process.env.PURGE_DRY_RUN === 'true';
  if (isDryRun) console.log('[Purge] DRY RUN mode — no records will be deleted');
  try {
    const { rawExecute, rawQuery } = await import('../rawDb.js');
    // Ensure audit_purge_log table exists
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS audit_purge_log (
        id INT AUTO_INCREMENT PRIMARY KEY,
        tableName VARCHAR(64) NOT NULL,
        recordId INT NOT NULL,
        tenantId INT DEFAULT NULL,
        deletedAt DATETIME DEFAULT NULL,
        purgedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_purge_table (tableName),
        INDEX idx_purge_date (purgedAt)
      )
    `);
    const cutoffMs = Date.now() - 90 * 24 * 60 * 60 * 1000;
    const cutoff = new Date(cutoffMs);
    const tables = [
      'sops', 'td_tasks', 'cases', 'case_notes', 'poi_profiles',
      'watchlist', 'ir_reports', 'iso_audits', 'iso_findings',
      'iso_corrective_actions', 'service_requests', 'api_keys',
    ];
    let totalPurged = 0;
    for (const table of tables) {
      try {
        // Log IDs before deleting for audit trail
        const toDelete = await rawQuery(
          `SELECT id, ${table === 'api_keys' ? '1 as' : ''} tenantId, deletedAt FROM \`${table}\` WHERE deletedAt IS NOT NULL AND deletedAt < ?`,
          [cutoff]
        ) as any[];
        if (toDelete.length > 0) {
          // Write audit log entries
          for (const row of toDelete) {
            await rawExecute(
              `INSERT INTO audit_purge_log (tableName, recordId, tenantId, deletedAt) VALUES (?, ?, ?, ?)`,
              [table, row.id, row.tenantId ?? null, row.deletedAt]
            ).catch(() => {});
          }
          if (!isDryRun) {
            const result = await rawExecute(
              `DELETE FROM \`${table}\` WHERE deletedAt IS NOT NULL AND deletedAt < ?`,
              [cutoff]
            );
            totalPurged += (result as any).affectedRows ?? 0;
          } else {
            console.log(`[Purge] DRY RUN — would delete ${toDelete.length} records from ${table}`);
          }
        }
      } catch (e: any) {
        console.error(`[Purge] Error purging ${table}:`, e?.message);
      }
    }
    if (totalPurged > 0) {
      console.log(`[Purge] Complete — permanently deleted ${totalPurged} soft-deleted records older than 90 days`);
    } else {
      console.log(`[Purge] Complete — ${isDryRun ? 'dry run finished' : 'no records to purge'}`);
    }
  } catch (e: any) {
    console.error('[Purge] Unhandled error:', e?.message);
  }
}, 60 * 1000);


// ─── Automated SLA Breach Check (every 15 min, 24/7/365) ────────────────────
// Checks all active cases with due dates and notifies owner when cases breach or approach SLA
// Uses sla_notifications_sent table to prevent duplicate alerts within 4 hours
(async () => {
  try {
    const { rawExecute } = await import('../rawDb.js');
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS sla_notifications_sent (
        id INT AUTO_INCREMENT PRIMARY KEY,
        caseId INT NOT NULL,
        alertLevel VARCHAR(32) NOT NULL,
        sentAt BIGINT NOT NULL,
        INDEX idx_case_alert (caseId, alertLevel)
      )
    `);
    console.log('[SLA Monitor] Notification tracking table ready');
  } catch (e: any) {
    console.error('[SLA Monitor] Table init error:', e?.message);
  }
})();

managedInterval(async () => {
  try {
    const { rawQuery, rawExecute } = await import('../rawDb.js');
    const { notifyOwner } = await import('./notification.js');

    // Get all active cases with due dates (tenant-scoped — tenantId column exists on cases)
    let activeCases: any[];
    try {
      const result = await rawQuery(
        `SELECT id, caseRef, title, analyst, region, priority, status, dueDate, tenantId
         FROM cases
         WHERE status NOT IN ('completed', 'archived')
           AND dueDate IS NOT NULL
           AND deletedAt IS NULL`
      );
      activeCases = Array.isArray(result) ? result : [];
    } catch { activeCases = []; }

    if (activeCases.length === 0) return;

    const now = Date.now();
    const fourHoursMs = 4 * 60 * 60 * 1000;

    // Get recently sent notifications to prevent duplicates
    let recentNotifs: any[] = [];
    try {
      const rn = await rawQuery(`SELECT caseId, alertLevel FROM sla_notifications_sent WHERE sentAt > ?`, [now - fourHoursMs]);
      recentNotifs = Array.isArray(rn) ? rn : [];
    } catch { /* table may not exist yet */ }
    const recentSet = new Set(
      (recentNotifs ?? []).map((n: any) => `${n.caseId}:${n.alertLevel}`)
    );

    const overdue: string[] = [];
    const critical: string[] = []; // < 24h
    const warning: string[] = [];  // < 48h
    const newAlerts: { caseId: number; level: string }[] = [];

    for (const c of activeCases) {
      if (!c.dueDate) continue;
      const due = new Date(c.dueDate).getTime();
      const hoursLeft = (due - now) / 3600000;
      const label = `${c.caseRef} — ${c.title} (${c.analyst ?? "Unassigned"}, ${c.region ?? "?"}, ${c.priority ?? "regular"})`;

      if (hoursLeft < 0) {
        if (!recentSet.has(`${c.id}:overdue`)) {
          overdue.push(label);
          newAlerts.push({ caseId: c.id, level: 'overdue' });
        }
      } else if (hoursLeft < 24) {
        if (!recentSet.has(`${c.id}:critical`)) {
          critical.push(label);
          newAlerts.push({ caseId: c.id, level: 'critical' });
        }
      } else if (hoursLeft < 48) {
        if (!recentSet.has(`${c.id}:warning`)) {
          warning.push(label);
          newAlerts.push({ caseId: c.id, level: 'warning' });
        }
      }
    }

    if (newAlerts.length === 0) return;

    const sections: string[] = [];
    if (overdue.length > 0) sections.push(`🔴 OVERDUE (${overdue.length}):\n${overdue.join("\n")}`);
    if (critical.length > 0) sections.push(`🟠 DUE WITHIN 24H (${critical.length}):\n${critical.join("\n")}`);
    if (warning.length > 0) sections.push(`🟡 DUE WITHIN 48H (${warning.length}):\n${warning.join("\n")}`);

    const sent = await notifyOwner({
      title: `⚠️ SLA Alert — ${overdue.length + critical.length} urgent, ${warning.length} warning`,
      content: `24/7/365 automated SLA check at ${new Date().toISOString()}\n\n${sections.join("\n\n")}`,
    });

    if (sent) {
      // Record sent notifications to prevent duplicates
      for (const alert of newAlerts) {
        try {
          await rawExecute(
            `INSERT INTO sla_notifications_sent (caseId, alertLevel, sentAt) VALUES (?, ?, ?)`,
            [alert.caseId, alert.level, now]
          );
        } catch (_) { /* ignore */ }
      }
      console.log(`[SLA Monitor] Alert sent — ${overdue.length} overdue, ${critical.length} critical, ${warning.length} warning`);
    }

    // Cleanup old notification records (older than 7 days)
    try {
      await rawExecute(`DELETE FROM sla_notifications_sent WHERE sentAt < ?`, [now - 7 * 86400000]);
    } catch (_) { /* ignore */ }
  } catch (e: any) {
    console.error('[SLA Monitor] Error:', e?.message);
  }
}, 15 * 60 * 1000); // Every 15 minutes

// ─── 2nd-Tier SLA Escalation (every 30 min) ─────────────────────────────────
// If a case has been overdue for 24+ hours, escalate to regional lead (SOM) via email
// Uses sla_notifications_sent with alertLevel='escalation' for dedup
managedInterval(async () => {
  try {
    const { rawQuery, rawExecute } = await import('../rawDb.js');
    const { notifyOwner } = await import('./notification.js');
    let sendEmail: ((payload: any) => Promise<boolean>) | null = null;
    try {
      const emailMod = await import('../emailNotifications.js');
      sendEmail = emailMod.sendEmailNotification;
    } catch (_) { /* email module not available */ }

    const now = Date.now();
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;
    const dedupWindowMs = 24 * 60 * 60 * 1000; // 24h dedup for escalations

    // Find cases overdue by 24+ hours (includes tenantId for multi-tenant awareness)
    const overdueCasesResult = await rawQuery(
      `SELECT c.id, c.caseRef, c.title, c.analyst, c.analystEmail, c.region, c.priority, c.dueDate, c.tenantId
       FROM cases c
       WHERE c.status NOT IN ('completed', 'archived')
         AND c.dueDate IS NOT NULL
         AND c.deletedAt IS NULL
         AND UNIX_TIMESTAMP(c.dueDate) * 1000 < ?`,
      [now - twentyFourHoursMs]
    ) as any;
    const overdueCases = Array.isArray(overdueCasesResult?.[0]) ? overdueCasesResult[0] : Array.isArray(overdueCasesResult) ? overdueCasesResult : [];

    if (!overdueCases || overdueCases.length === 0) return;

    // Check which have already been escalated recently
    const recentEscalations = await rawQuery(
      `SELECT caseId FROM sla_notifications_sent WHERE alertLevel = 'escalation' AND sentAt > ?`,
      [now - dedupWindowMs]
    ) as any[];
    const escalatedSet = new Set((recentEscalations ?? []).map((r: any) => r.caseId));

    const toEscalate = overdueCases.filter((c: any) => !escalatedSet.has(c.id));
    if (toEscalate.length === 0) return;

    // Find SOMs (regional leads) for each region
    const regions = Array.from(new Set(toEscalate.map((c: any) => c.region).filter(Boolean)));
    const somsByRegion: Record<string, { name: string; email: string }[]> = {};
    for (const region of regions) {
      try {
        const soms = await rawQuery(
          `SELECT name, email FROM team_members WHERE role = 'som' AND region = ? AND isActive = 1`,
          [region]
        ) as any;
        somsByRegion[region as string] = Array.isArray(soms) ? soms : [];
      } catch (_) { /* ignore */ }
    }

    // Group escalations by region for consolidated emails
    const byRegion: Record<string, string[]> = {};
    for (const c of toEscalate) {
      const r = c.region ?? 'Unknown';
      if (!byRegion[r]) byRegion[r] = [];
      const overdueHrs = Math.round((now - new Date(c.dueDate).getTime()) / 3600000);
      byRegion[r].push(`${c.caseRef} — ${c.title} (${c.analyst ?? 'Unassigned'}, overdue by ${overdueHrs}h)`);
    }

    // Send escalation emails to regional SOMs
    for (const [region, caseLines] of Object.entries(byRegion)) {
      const soms = somsByRegion[region] ?? [];
      const subject = `🚨 SLA ESCALATION — ${caseLines.length} case(s) overdue 24h+ in ${region}`;
      const body = `The following cases have been overdue for more than 24 hours and require immediate attention:\n\n${caseLines.join('\n')}\n\nPlease review and take action to resolve these cases.`;

      for (const som of soms) {
        if (sendEmail) {
          try {
            await sendEmail({
              to: som.email,
              toName: som.name,
              subject,
              bodyText: body,
            });
          } catch (_) { /* fallback below */ }
        }
      }
    }

    // Always also notify owner with consolidated escalation
    const allLines = Object.entries(byRegion).map(([r, lines]) =>
      `📍 ${r} (${lines.length}):\n${lines.join('\n')}`
    ).join('\n\n');
    await notifyOwner({
      title: `🚨 SLA ESCALATION — ${toEscalate.length} case(s) overdue 24h+`,
      content: `2nd-tier escalation at ${new Date().toISOString()}\n\n${allLines}`,
    });

    // Record escalation to prevent duplicates
    for (const c of toEscalate) {
      try {
        await rawExecute(
          `INSERT INTO sla_notifications_sent (caseId, alertLevel, sentAt) VALUES (?, 'escalation', ?)`,
          [c.id, now]
        );
      } catch (_) { /* ignore */ }
    }
    console.log(`[SLA Escalation] 2nd-tier alert sent for ${toEscalate.length} cases overdue 24h+`);

    // Dispatch compliance webhooks for escalation events
    try {
      const { dispatchComplianceWebhooks } = await import('../routers/aiTimeline.js');
      await dispatchComplianceWebhooks({
        eventType: "escalation",
        severity: "critical",
        title: `SLA Escalation: ${toEscalate.length} case(s) overdue 24h+`,
        description: `2nd-tier SLA escalation triggered for ${toEscalate.length} case(s) that have been overdue for 24+ hours. Regions affected: ${regions.join(", ") || "Unknown"}.`,
        metadata: { escalatedCount: toEscalate.length, regions, caseIds: toEscalate.map((c: any) => c.id) },
      });
    } catch { /* webhook dispatch should never block main flow */ }
  } catch (e: any) {
    console.error('[SLA Escalation] Error:', e?.message);
  }
}, 30 * 60 * 1000); // Every 30 minutes

// ─── Cadence Work Scheduler (every 10 min, 24/7/365) ─────────────────────────
// Checks case_schedules for active schedules where nextRunDate <= now
// Auto-creates cases from templates and advances nextRunDate based on cadence
managedInterval(async () => {
  try {
    const { rawQuery, rawExecute } = await import('../rawDb.js');
    const now = new Date();

    // Find all active schedules where nextRunDate has passed
    const dueSchedules = await rawQuery(
      `SELECT cs.*, ct.name as templateName, ct.category, ct.description,
              ct.defaultPhc, ct.searchRequirements, ct.reviewChecklist,
              ct.serviceType, ct.priorityDefault, ct.estimatedDays
       FROM case_schedules cs
       LEFT JOIN case_templates ct ON cs.templateId = ct.id
       WHERE cs.isActive = 1 AND cs.nextRunDate <= NOW()`
    ) as any;

    if (!dueSchedules || dueSchedules.length === 0) return;

    let created = 0;
    for (const sched of dueSchedules) {
      try {
        // Generate case ref (crypto-safe random)
        const { randomBytes: rb } = await import('crypto');
        const prefix = (sched.templateName ?? 'CASE').substring(0, 4).toUpperCase().replace(/[^A-Z]/g, 'X');
        const seq = (rb(2).readUInt16BE(0) % 9000) + 1000;
        const caseRef = `${prefix}-${new Date().getFullYear()}-${seq}`;

        // Parse template data
        let checklist: string[] = [];
        let searchReqs: string[] = [];
        try {
          checklist = typeof sched.reviewChecklist === 'string' ? JSON.parse(sched.reviewChecklist) : (Array.isArray(sched.reviewChecklist) ? sched.reviewChecklist : []);
        } catch { checklist = []; }
        try {
          searchReqs = typeof sched.searchRequirements === 'string' ? JSON.parse(sched.searchRequirements) : (Array.isArray(sched.searchRequirements) ? sched.searchRequirements : []);
        } catch { searchReqs = []; }

        // Calculate due date from estimatedDays
        let dueDate: Date | null = null;
        if (sched.estimatedDays) {
          dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + sched.estimatedDays);
        }

        // Create the case
        await rawExecute(
          `INSERT INTO cases (tenantId, caseRef, title, template, type, status, priority, region,
            analyst, analystEmail, phc, dueDate, notes, templateId, templateChecklist,
            templateSearchReqs, checklistProgress, startedAt, createdAt, updatedAt)
           VALUES (1, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), NOW())`,
          [
            caseRef,
            sched.title,
            sched.templateName ?? 'Scheduled Case',
            sched.serviceType ?? sched.category ?? 'General',
            sched.priority ?? sched.priorityDefault ?? 'regular',
            sched.region,
            sched.assignee ?? null,
            sched.assigneeEmail ?? null,
            sched.defaultPhc ?? 0,
            dueDate,
            sched.description ?? null,
            sched.templateId,
            checklist.length > 0 ? JSON.stringify(checklist) : null,
            searchReqs.length > 0 ? JSON.stringify(searchReqs) : null,
            checklist.length > 0 ? JSON.stringify(checklist.map(() => false)) : null,
          ]
        );

        // Calculate next run date based on cadence
        const nextRun = new Date(sched.nextRunDate);
        switch (sched.cadence) {
          case 'daily': nextRun.setDate(nextRun.getDate() + 1); break;
          case 'every_2_days': nextRun.setDate(nextRun.getDate() + 2); break;
          case 'every_3_days': nextRun.setDate(nextRun.getDate() + 3); break;
          case 'weekly': nextRun.setDate(nextRun.getDate() + 7); break;
          case 'bi_weekly': nextRun.setDate(nextRun.getDate() + 14); break;
          case 'monthly': nextRun.setMonth(nextRun.getMonth() + 1); break;
          case 'quarterly': nextRun.setMonth(nextRun.getMonth() + 3); break;
          case 'yearly': nextRun.setFullYear(nextRun.getFullYear() + 1); break;
          default: nextRun.setDate(nextRun.getDate() + 7); break;
        }

        // Update schedule with new nextRunDate and increment lastRunCount
        await rawExecute(
          `UPDATE case_schedules SET nextRunDate = ?, lastRunDate = NOW(), lastRunCount = COALESCE(lastRunCount, 0) + 1 WHERE id = ?`,
          [nextRun, sched.id]
        );

        created++;
      } catch (e: any) {
        console.error(`[Cadence] Error creating case for schedule ${sched.id}:`, e?.message);
      }
    }

    if (created > 0) {
      console.log(`[Cadence Scheduler] Auto-created ${created} case(s) from ${dueSchedules.length} due schedule(s)`);
    }
  } catch (e: any) {
    console.error('[Cadence Scheduler] Error:', e?.message);
  }
}, 10 * 60 * 1000); // Every 10 minutes

// ─── Ops Health Email Digest Scheduler (daily/weekly at 07:00 UTC) ─────────
managedInterval(async () => {
  try {
    const { checkAndSendDigest } = await import('../opsHealthDigest.js');
    await checkAndSendDigest();
  } catch (e: any) {
    console.error('[OpsHealthDigest] Scheduler error:', e?.message);
  }
}, 60 * 1000);

// ─── Health Score Snapshot (hourly) ────────────────────────────────────────────
managedInterval(async () => {
  try {
    const { rawExecute, rawQuery } = await import('../rawDb.js');
    await rawExecute(`
      CREATE TABLE IF NOT EXISTS health_score_snapshots (
        id INT AUTO_INCREMENT PRIMARY KEY,
        total INT NOT NULL,
        grade VARCHAR(2) NOT NULL,
        rt_score INT NOT NULL DEFAULT 0,
        sq_score INT NOT NULL DEFAULT 0,
        err_score INT NOT NULL DEFAULT 0,
        alert_score INT NOT NULL DEFAULT 0,
        p99 DOUBLE DEFAULT 0,
        slow_count INT DEFAULT 0,
        error_rate DOUBLE DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const { getGlobalLatencyStats } = await import('../responseTimeTracker.js');
    const { getSlowQueryAlertStatus, getSlowQueryRing } = await import('../rawDb.js');

    const latency = getGlobalLatencyStats();
    const alertStatus = getSlowQueryAlertStatus();
    const slowRing = getSlowQueryRing();

    // Compute score (same logic as getHealthScore)
    let rtScore = 25;
    if (latency.totalRequests > 0) {
      if (latency.p99 > 5000) rtScore = 0;
      else if (latency.p99 > 2000) rtScore = 5;
      else if (latency.p99 > 1000) rtScore = 12;
      else if (latency.p99 > 500) rtScore = 20;
    }
    const slowCount = slowRing.length;
    let sqScore = 25;
    if (slowCount > 50) sqScore = 0;
    else if (slowCount > 20) sqScore = 5;
    else if (slowCount > 5) sqScore = 12;
    else if (slowCount > 0) sqScore = 20;

    let errScore = 25;
    if (latency.totalRequests > 0) {
      const errRate = latency.errorRate;
      if (errRate > 10) errScore = 0;
      else if (errRate > 5) errScore = 8;
      else if (errRate > 1) errScore = 15;
      else if (errRate > 0) errScore = 22;
    }

    let alertScore = 25;
    if (alertStatus.alertFiring) alertScore = 0;
    else if (alertStatus.inCooldown) alertScore = 15;

    const total = rtScore + sqScore + errScore + alertScore;
    const grade = total >= 90 ? 'A' : total >= 75 ? 'B' : total >= 60 ? 'C' : total >= 40 ? 'D' : 'F';

    await rawExecute(
      `INSERT INTO health_score_snapshots (total, grade, rt_score, sq_score, err_score, alert_score, p99, slow_count, error_rate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [total, grade, rtScore, sqScore, errScore, alertScore, latency.p99, slowCount, latency.errorRate]
    );

    // ─── Anomaly Detection ───────────────────────────────────────────────
    // Compare current score against the previous snapshot; if drop > 15 points, escalate
    try {
      const prevRows = await rawQuery<any>(
        'SELECT total, grade FROM health_score_snapshots ORDER BY created_at DESC LIMIT 2'
      );
      // prevRows[0] is the one we just inserted, prevRows[1] is the previous
      if (prevRows.length >= 2) {
        const currentTotal = prevRows[0].total;
        const previousTotal = prevRows[1].total;
        const drop = previousTotal - currentTotal;
        if (drop >= 15) {
          console.warn(`[HealthAnomaly] Score dropped ${drop} points (${previousTotal} → ${currentTotal})`);
          const { notifyOwner } = await import('./notification.js');
          const dropGrade = currentTotal >= 90 ? 'A' : currentTotal >= 75 ? 'B' : currentTotal >= 60 ? 'C' : currentTotal >= 40 ? 'D' : 'F';
          const prevGrade = previousTotal >= 90 ? 'A' : previousTotal >= 75 ? 'B' : previousTotal >= 60 ? 'C' : previousTotal >= 40 ? 'D' : 'F';
          await notifyOwner({
            title: `Health Score Anomaly: ${drop}-point drop detected (${prevGrade}→${dropGrade})`,
            content: `The health score dropped by ${drop} points in the last hour.\n\nPrevious: ${previousTotal}/100 (Grade ${prevGrade})\nCurrent: ${currentTotal}/100 (Grade ${dropGrade})\n\nBreakdown:\n• Response Time: ${rtScore}/25\n• Slow Queries: ${sqScore}/25\n• Error Rate: ${errScore}/25\n• Alert Status: ${alertScore}/25\n\nPlease investigate immediately.`,
          });
          // Also send to shift handover emails
          try {
            const shiftRows = await rawQuery<any>('SELECT notify_emails FROM razor_shift_handover_config LIMIT 1');
            if (shiftRows.length > 0 && shiftRows[0].notify_emails) {
              const emails = shiftRows[0].notify_emails.split(',').map((e: string) => e.trim()).filter(Boolean);
              if (emails.length > 0) {
                const { notifyTeamEmails } = await import('./notification.js');
                await notifyTeamEmails(emails, {
                  title: `Health Score Anomaly: ${drop}-point drop (${prevGrade}→${dropGrade})`,
                  content: `Score dropped ${drop} points (${previousTotal}→${currentTotal}) in the last hour. Investigate immediately.`,
                });
              }
            }
          } catch { /* shift handover table may not exist */ }

          // Log anomaly to DB for history
          await rawExecute(`
            CREATE TABLE IF NOT EXISTS health_score_anomalies (
              id INT AUTO_INCREMENT PRIMARY KEY,
              previous_score INT NOT NULL,
              current_score INT NOT NULL,
              drop_amount INT NOT NULL,
              previous_grade VARCHAR(2),
              current_grade VARCHAR(2),
              notified TINYINT(1) DEFAULT 1,
              created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
          `);
          await rawExecute(
            'INSERT INTO health_score_anomalies (previous_score, current_score, drop_amount, previous_grade, current_grade) VALUES (?, ?, ?, ?, ?)',
            [previousTotal, currentTotal, drop, prevGrade, dropGrade]
          );
        }
      }
    } catch (anomalyErr: any) {
      console.error('[HealthAnomaly] Detection error:', anomalyErr?.message);
    }

    // Cleanup: keep only 30 days of snapshots
    await rawExecute(
      `DELETE FROM health_score_snapshots WHERE created_at < DATE_SUB(NOW(), INTERVAL 30 DAY)`
    );
  } catch (e: any) {
    console.error('[HealthScoreSnapshot] Error:', e?.message);
  }
}, 60 * 60 * 1000); // Every hour

// ─── Index Auto-Apply Check (every 5 minutes) ─────────────────────────────────
managedInterval(async () => {
  try {
    const { rawQuery, rawExecute, analyzeSlowQueriesForIndexes } = await import('../rawDb.js');
    // Check if auto-apply is enabled
    const configRows = await rawQuery<any>('SELECT enabled FROM ops_auto_apply_config LIMIT 1').catch(() => []);
    if (configRows.length === 0 || configRows[0].enabled !== 1) return;

    const suggestions = analyzeSlowQueriesForIndexes();
    const highPriority = suggestions.filter((s: any) => s.priority === 'high');
    if (highPriority.length === 0) return;

    let applied = 0;
    for (const suggestion of highPriority) {
      try {
        await rawExecute(suggestion.createStatement);
        applied++;
      } catch (e: any) {
        // Skip if already exists
        if (!e?.message?.includes('Duplicate key name')) {
          console.warn(`[IndexAutoApply] Failed: ${e?.message}`);
        }
      }
    }

    if (applied > 0) {
      console.log(`[IndexAutoApply] Auto-applied ${applied} high-priority index(es)`);
      // Notify owner
      const { notifyOwner } = await import('./notification.js');
      await notifyOwner({
        title: `Index Auto-Apply: ${applied} index(es) created`,
        content: `The auto-apply system detected and created ${applied} high-priority database index(es) based on slow query analysis.\n\nIndexes applied:\n${highPriority.slice(0, applied).map((s: any) => `• ${s.createStatement}`).join('\n')}`,
      });
    }
  } catch (e: any) {
    console.error('[IndexAutoApply] Error:', e?.message);
  }
}, 5 * 60 * 1000); // Every 5 minutes
