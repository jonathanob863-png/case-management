import { logger } from "./logger";
/**
 * Startup Validation — Environment & Service Readiness Checks
 *
 * Runs at server boot to verify all required environment variables are set
 * and critical services (database) are reachable. Logs warnings for optional
 * services that are not configured rather than failing hard.
 *
 * Deploy modes:
 *   - "manus"      — Hosted on Manus platform; most env vars are auto-injected
 *   - "standalone"  — Self-hosted (Railway, Docker, bare metal); all vars must be set manually
 *
 * The mode is determined by DEPLOY_MODE env var, defaulting to auto-detection:
 *   - If BUILT_IN_FORGE_API_KEY is set → "manus"
 *   - Otherwise → "standalone"
 */

type ValidationResult = {
  mode: "manus" | "standalone";
  errors: string[];
  warnings: string[];
};

export function detectDeployMode(): "manus" | "standalone" {
  const explicit = process.env.DEPLOY_MODE?.toLowerCase();
  if (explicit === "manus") return "manus";
  if (explicit === "standalone") return "standalone";
  // Auto-detect: Manus platform injects BUILT_IN_FORGE_API_KEY
  return process.env.BUILT_IN_FORGE_API_KEY ? "manus" : "standalone";
}

export function validateEnvironment(): ValidationResult {
  const mode = detectDeployMode();
  const errors: string[] = [];
  const warnings: string[] = [];

  // ── Always required ─────────────────────────────────────────────────────────
  if (!process.env.DATABASE_URL) {
    errors.push("DATABASE_URL is required — provide a MySQL/TiDB connection string");
  }
  if (!process.env.JWT_SECRET) {
    errors.push("JWT_SECRET is required — generate with: openssl rand -hex 32");
  }

  // ── Auth validation ─────────────────────────────────────────────────────────
  const localAuth = process.env.LOCAL_AUTH_ENABLED === "true";
  const hasOAuth = !!(process.env.VITE_APP_ID && process.env.OAUTH_SERVER_URL);

  if (!localAuth && !hasOAuth) {
    if (mode === "standalone") {
      errors.push(
        "No authentication configured. Set LOCAL_AUTH_ENABLED=true for email/password login, " +
        "or set VITE_APP_ID + OAUTH_SERVER_URL for OAuth/SSO"
      );
    }
    // In Manus mode, OAuth is auto-configured — no error needed
  }

  // ── Optional service warnings ───────────────────────────────────────────────
  const openaiKey = process.env.OPENAI_API_KEY || process.env.BUILT_IN_FORGE_API_KEY;
  if (!openaiKey) {
    warnings.push(
      "OPENAI_API_KEY not set — AI features (weekly recap, SAR drafts, SOP Bot, image generation, " +
      "voice transcription) will be unavailable"
    );
  }

  const hasSmtp = !!(process.env.SMTP_HOST && process.env.SMTP_USER);
  if (!hasSmtp) {
    warnings.push(
      "SMTP not configured — email notifications (password resets, case alerts, digests) " +
      "will fall back to console logging"
    );
  }

  const hasS3 = !!(
    (process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID) &&
    (process.env.S3_BUCKET_NAME || process.env.S3_BUCKET)
  );
  if (!hasS3 && mode === "standalone") {
    warnings.push(
      "S3 storage not configured — file uploads (case attachments, report exports) " +
      "will fail. Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and S3_BUCKET_NAME"
    );
  }

  const hasMaps = !!(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY);
  if (!hasMaps) {
    warnings.push(
      "GOOGLE_MAPS_API_KEY not set — Geo Intel Map and location features will be unavailable"
    );
  }

  const hasRedis = !!process.env.REDIS_URL;
  if (!hasRedis) {
    warnings.push(
      "REDIS_URL not set — using in-process LRU cache (suitable for single-instance deployments)"
    );
  }

  const hasStripe = !!process.env.STRIPE_SECRET_KEY;
  if (!hasStripe) {
    warnings.push(
      "STRIPE_SECRET_KEY not set — payment features will be unavailable"
    );
  }

  return { mode, errors, warnings };
}

/**
 * Run validation and log results. Exits the process if critical errors are found.
 */
export function runStartupValidation(): void {
  const { mode, errors, warnings } = validateEnvironment();

  logger.info(`\n╔══════════════════════════════════════════════════════════════╗`);
  logger.info(`║  TriveraCore — Startup Validation                          ║`);
  logger.info(`║  Deploy mode: ${mode.padEnd(46)}║`);
  logger.info(`╚══════════════════════════════════════════════════════════════╝\n`);

  if (warnings.length > 0) {
    logger.info(`⚠  ${warnings.length} warning(s):`);
    for (const w of warnings) {
      logger.info(`   → ${w}`);
    }
    logger.info("");
  }

  if (errors.length > 0) {
    logger.error(`✖  ${errors.length} critical error(s):`);
    for (const e of errors) {
      logger.error(`   → ${e}`);
    }
    logger.error(
      `\nCannot start TriveraCore. Fix the errors above and try again.` +
      `\nSee ENV_VARS.md for the full environment variable reference.\n`
    );
    process.exit(1);
  }

  logger.info(`✔  Environment validated — all critical requirements met\n`);
}
