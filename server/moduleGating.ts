/**
 * Module Gating — env-driven feature flags for self-hosted deployments.
 *
 * Set DISABLE_MODULES=<comma-separated module keys> in your .env to disable
 * specific modules at runtime. Example:
 *   DISABLE_MODULES=financial_investigations,saas_admin,lms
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
 *   identity_governance, ai_analysts, workspace_sharing, api_keys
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
] as const;

export type ModuleKey = typeof ALL_MODULE_KEYS[number];

export function getModuleStatus(): Record<string, boolean> {
  return Object.fromEntries(
    ALL_MODULE_KEYS.map(key => [key, isModuleEnabled(key)])
  );
}
