/**
 * envValidation.ts — Startup environment variable validation
 * ─────────────────────────────────────────────────────────────────────────────
 * Categorises env vars into REQUIRED (server won't start), RECOMMENDED
 * (degraded mode with warnings), and OPTIONAL (informational). Runs once
 * at startup before any service initialisation.
 *
 * Production Audit P1-A
 */

import { logger } from "./logger";

interface EnvRule {
  key: string;
  level: "required" | "recommended" | "optional";
  description: string;
  /** Custom validator — return an error message or null if valid */
  validate?: (value: string) => string | null;
}

const ENV_RULES: EnvRule[] = [
  // ─── Required (server cannot function without these) ─────────────────────
  {
    key: "DATABASE_URL",
    level: "required",
    description: "MySQL/TiDB connection string",
    validate: (v) => (v.includes("mysql") || v.includes("tidb") ? null : "Must be a mysql:// or tidb:// connection string"),
  },
  {
    key: "JWT_SECRET",
    level: "required",
    description: "Session cookie signing secret",
    validate: (v) => (v.length >= 16 ? null : "Must be at least 16 characters for security"),
  },

  // ─── Recommended (degraded functionality without these) ──────────────────
  {
    key: "VITE_APP_ID",
    level: "recommended",
    description: "Manus OAuth application ID — OAuth login will not work without this",
  },
  {
    key: "OAUTH_SERVER_URL",
    level: "recommended",
    description: "Manus OAuth backend base URL — OAuth login will not work without this",
  },
  {
    key: "BUILT_IN_FORGE_API_KEY",
    level: "recommended",
    description: "LLM API key — AI features (shift briefs, corridor reports, agentic pipeline) will be disabled",
  },
  {
    key: "BUILT_IN_FORGE_API_URL",
    level: "recommended",
    description: "LLM API base URL — AI features will be disabled",
  },

  // ─── Optional (nice to have) ────────────────────────────────────────────
  {
    key: "SMTP_HOST",
    level: "optional",
    description: "SMTP server for email notifications — email alerts will be disabled",
  },
  {
    key: "STRIPE_SECRET_KEY",
    level: "optional",
    description: "Stripe secret key — payment features will be disabled",
  },
  {
    key: "GOOGLE_MAPS_API_KEY",
    level: "optional",
    description: "Google Maps API key — server-side geocoding will be disabled",
  },
  {
    key: "NOTIFY_EMAIL",
    level: "optional",
    description: "Default notification email address",
  },
];

export interface EnvValidationResult {
  valid: boolean;
  missing: { key: string; level: string; description: string }[];
  warnings: { key: string; message: string }[];
  degradedFeatures: string[];
}

export function validateEnvironment(): EnvValidationResult {
  const missing: EnvValidationResult["missing"] = [];
  const warnings: EnvValidationResult["warnings"] = [];
  const degradedFeatures: string[] = [];
  let hasRequiredFailure = false;

  for (const rule of ENV_RULES) {
    const value = process.env[rule.key] ?? "";

    if (!value) {
      missing.push({ key: rule.key, level: rule.level, description: rule.description });
      if (rule.level === "required") {
        hasRequiredFailure = true;
      } else if (rule.level === "recommended") {
        degradedFeatures.push(rule.description);
      }
      continue;
    }

    if (rule.validate) {
      const error = rule.validate(value);
      if (error) {
        warnings.push({ key: rule.key, message: error });
        if (rule.level === "required") {
          hasRequiredFailure = true;
        }
      }
    }
  }

  return {
    valid: !hasRequiredFailure,
    missing,
    warnings,
    degradedFeatures,
  };
}

/**
 * Run at startup — logs results and throws if required vars are missing.
 */
export function runEnvValidation(): void {
  const result = validateEnvironment();

  // Log required failures
  const requiredMissing = result.missing.filter((m) => m.level === "required");
  if (requiredMissing.length > 0) {
    logger.error(
      { missing: requiredMissing.map((m) => m.key) },
      `[EnvValidation] FATAL — ${requiredMissing.length} required env vars missing`
    );
    for (const m of requiredMissing) {
      logger.error(`  ✗ ${m.key}: ${m.description}`);
    }
  }

  // Log recommended warnings
  const recommendedMissing = result.missing.filter((m) => m.level === "recommended");
  if (recommendedMissing.length > 0) {
    logger.warn(
      { missing: recommendedMissing.map((m) => m.key) },
      `[EnvValidation] ${recommendedMissing.length} recommended env vars missing — some features degraded`
    );
    for (const m of recommendedMissing) {
      logger.warn(`  ⚠ ${m.key}: ${m.description}`);
    }
  }

  // Log validation warnings
  for (const w of result.warnings) {
    logger.warn(`[EnvValidation] ${w.key}: ${w.message}`);
  }

  // Log optional info
  const optionalMissing = result.missing.filter((m) => m.level === "optional");
  if (optionalMissing.length > 0) {
    logger.info(
      `[EnvValidation] ${optionalMissing.length} optional env vars not set: ${optionalMissing.map((m) => m.key).join(", ")}`
    );
  }

  // Summary
  const total = ENV_RULES.length;
  const configured = total - result.missing.length;
  logger.info(
    `[EnvValidation] ${configured}/${total} env vars configured. ` +
      (result.valid ? "✓ All required vars present." : "✗ Missing required vars — server may not function correctly.")
  );

  // In production, throw on required failure to prevent a broken deployment
  if (!result.valid && process.env.NODE_ENV === "production") {
    throw new Error(
      `[EnvValidation] Cannot start in production — missing required env vars: ${requiredMissing.map((m) => m.key).join(", ")}`
    );
  }
}
