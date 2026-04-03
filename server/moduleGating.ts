/**
 * Module Gating — env-driven + DB-driven feature flags for self-hosted deployments.
 *
 * Env-level: Set DISABLE_MODULES=<comma-separated module keys> in your .env to disable
 * specific modules at runtime. Example:
 *   DISABLE_MODULES=financial_investigations,saas_admin,lms
 *
 * Org-level: Admins can save a platform config via the Build Your Platform page.
 * The config is stored in `tenant_platform_configs` and returned via auth.config
 * so the sidebar can gate navigation items for all users in the org.
 *
 * Available module keys (matches sidebar nav paths):
 *   core, intelligence, operations, compliance, platform, admin,
 *   financial_investigations, saas_admin, lms, iso_audit, gdpr,
 *   location_monitor, geo_intel, globe_intel, monitoring_searches,
 *   monitoring_escalation, financial_intelligence, entity_register,
 *   country_risk, pii_removal, subject_monitoring, razor, sop_bot,
 *   training, activity_log, case_stream, intel_registers, intel_reports,
 *   collection_planning, country_risk_assessment, online_risk_profile,
 *   td_dashboard, team_workload, reports, schedule, hours_capacity,
 *   report_builder, scorecard, saved_snapshots, compliance_hub,
 *   periodic_reviews, gdpr_breach, stakeholder_portals, notification_rules,
 *   integrations, admin_console, system_health, security_log,
 *   identity_governance, ai_analysts, workspace_sharing, api_keys,
 *   my_dashboard, build_your_own
 */

const DISABLED_MODULES: Set<string> = new Set(
  (process.env.DISABLE_MODULES ?? "")
    .split(",")
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)
);

/**
 * Returns true if the module is enabled (not in DISABLE_MODULES).
 */
export function isModuleEnabled(moduleKey: string): boolean {
  return !DISABLED_MODULES.has(moduleKey.toLowerCase());
}

/**
 * Returns the full list of disabled module keys.
 */
export function getDisabledModules(): string[] {
  return Array.from(DISABLED_MODULES);
}

/**
 * Returns a map of all known modules with their enabled/disabled status.
 * Used by the auth.config endpoint to expose gating state to the frontend.
 */
export const ALL_MODULE_KEYS = [
  "core", "intelligence", "operations", "compliance", "platform", "admin",
  "financial_investigations", "saas_admin", "lms", "iso_audit", "gdpr",
  "location_monitor", "geo_intel", "globe_intel", "monitoring_searches",
  "monitoring_escalation", "financial_intelligence", "entity_register",
  "country_risk", "pii_removal", "subject_monitoring", "razor", "sop_bot",
  "training", "activity_log", "case_stream", "intel_registers", "intel_reports",
  "collection_planning", "country_risk_assessment", "online_risk_profile",
  "td_dashboard", "team_workload", "reports", "schedule", "hours_capacity",
  "report_builder", "scorecard", "saved_snapshots", "compliance_hub",
  "periodic_reviews", "gdpr_breach", "stakeholder_portals", "notification_rules",
  "integrations", "admin_console", "system_health", "security_log",
  "identity_governance", "ai_analysts", "workspace_sharing", "api_keys",
  "my_dashboard", "build_your_own",
] as const;

export type ModuleKey = typeof ALL_MODULE_KEYS[number];

export function getModuleStatus(): Record<string, boolean> {
  return Object.fromEntries(
    ALL_MODULE_KEYS.map(key => [key, isModuleEnabled(key)])
  );
}

// ── Org-level platform config (DB-driven) ─────────────────────────────────────

export interface OrgPlatformConfig {
  platformName: string;
  platformTagline: string;
  accentColor: string;
  activeModules: string[];   // module IDs from BuildYourOwn catalogue
  defaultLanding: string;
  updatedAt: number;
  updatedBy: string;
}

/**
 * In-memory cache of the active org config.
 * Populated by loadOrgConfig() on server start and after saves.
 */
let _orgConfigCache: OrgPlatformConfig | null = null;

export function getCachedOrgConfig(): OrgPlatformConfig | null {
  return _orgConfigCache;
}

export function setCachedOrgConfig(cfg: OrgPlatformConfig | null): void {
  _orgConfigCache = cfg;
}
