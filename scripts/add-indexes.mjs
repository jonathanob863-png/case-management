/**
 * add-indexes.mjs
 * Adds database indexes to all critical tables for query performance.
 * Safe to run multiple times — uses CREATE INDEX IF NOT EXISTS pattern.
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) { console.error("DATABASE_URL not set"); process.exit(1); }

const conn = await mysql.createConnection(DATABASE_URL);

const indexes = [
  // ── Cases (most queried table) ──────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_cases_status ON cases (status)",
  "CREATE INDEX IF NOT EXISTS idx_cases_analyst ON cases (analyst)",
  "CREATE INDEX IF NOT EXISTS idx_cases_region ON cases (region)",
  "CREATE INDEX IF NOT EXISTS idx_cases_caseRef ON cases (caseRef)",
  "CREATE INDEX IF NOT EXISTS idx_cases_tenantId ON cases (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_cases_tenantId_status ON cases (tenantId, status)",
  "CREATE INDEX IF NOT EXISTS idx_cases_createdAt ON cases (createdAt)",
  "CREATE INDEX IF NOT EXISTS idx_cases_priority ON cases (priority)",

  // ── Case Notes / Activity ───────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_case_notes_caseId ON case_notes (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_case_notes_tenantId ON case_notes (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_case_notes_createdAt ON case_notes (createdAt)",

  // ── Case Archive ────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_case_archive_tenantId ON case_archive (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_case_archive_region ON case_archive (region)",

  // ── Case Audit Log ──────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_case_audit_log_caseId ON case_audit_log (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_case_audit_log_tenantId ON case_audit_log (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_case_audit_log_createdAt ON case_audit_log (createdAt)",

  // ── Case Templates ──────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_case_templates_tenantId ON case_templates (tenantId)",

  // ── Case Time Logs ──────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_case_time_logs_caseId ON case_time_logs (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_case_time_logs_tenantId ON case_time_logs (tenantId)",

  // ── Case Schedules ──────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_case_schedules_tenantId ON case_schedules (tenantId)",

  // ── Service Requests ────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_service_requests_status ON service_requests (status)",
  "CREATE INDEX IF NOT EXISTS idx_service_requests_tenantId ON service_requests (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_service_requests_created_at ON service_requests (created_at)",

  // ── Service Request Comments ────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_service_request_comments_requestId ON service_request_comments (requestId)",
  "CREATE INDEX IF NOT EXISTS idx_service_request_comments_tenantId ON service_request_comments (tenantId)",

  // ── Reports (IR, DDRS, ORP, RA, FinCrime, Crypto) ──────────────────────
  "CREATE INDEX IF NOT EXISTS idx_ir_reports_tenantId ON ir_reports (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_ir_reports_caseId ON ir_reports (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_ddrs_reports_tenantId ON ddrs_reports (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_ddrs_reports_caseId ON ddrs_reports (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_orp_profiles_tenantId ON orp_profiles (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_orp_profiles_caseId ON orp_profiles (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_ra_reports_tenantId ON ra_reports (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_ra_reports_caseId ON ra_reports (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_fincrime_reports_tenantId ON fincrime_reports (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_fincrime_reports_caseId ON fincrime_reports (caseId)",
  "CREATE INDEX IF NOT EXISTS idx_crypto_reports_tenantId ON crypto_reports (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_crypto_reports_caseId ON crypto_reports (caseId)",

  // ── Report Exports ──────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_report_exports_tenantId ON report_exports (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_report_exports_createdAt ON report_exports (createdAt)",

  // ── Monitoring Searches ─────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_monitoring_searches_tenantId ON monitoring_searches (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_monitoring_searches_createdAt ON monitoring_searches (createdAt)",

  // ── Monitoring Alerts ───────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_monitoring_alerts_tenantId ON monitoring_alerts (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_monitoring_alerts_searchId ON monitoring_alerts (searchId)",

  // ── Monitoring Categories ───────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_monitoring_categories_tenantId ON monitoring_categories (tenantId)",

  // ── Monitoring Audit Log ────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_monitoring_audit_log_tenantId ON monitoring_audit_log (tenantId)",

  // ── Escalations ─────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_escalations_tenantId ON escalations (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_escalations_status ON escalations (status)",

  // ── Scorecard Metrics ───────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_scorecard_metrics_tenantId ON scorecard_metrics (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_scorecard_metrics_weekKey ON scorecard_metrics (weekKey)",
  "CREATE INDEX IF NOT EXISTS idx_scorecard_metrics_region ON scorecard_metrics (region)",

  // ── Scorecard Targets ───────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_scorecard_targets_tenantId ON scorecard_targets (tenantId)",

  // ── Team Members ────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_team_members_tenantId ON team_members (tenantId)",

  // ── Analyst Capacity ────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_analyst_capacity_tenantId ON analyst_capacity (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_analyst_capacity_weekStart ON analyst_capacity (weekStart)",

  // ── PTO Requests ────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_pto_requests_tenantId ON pto_requests (tenantId)",

  // ── SOM Passdowns ───────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_som_passdowns_tenantId ON som_passdowns (tenantId)",

  // ── SOPs ────────────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_sops_tenantId ON sops (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_sops_createdAt ON sops (createdAt)",

  // ── Automated Reports ───────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_automated_reports_tenantId ON automated_reports (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_automated_reports_reportType ON automated_reports (reportType)",
  "CREATE INDEX IF NOT EXISTS idx_automated_reports_status ON automated_reports (status)",

  // ── Compliance ──────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_compliance_audits_tenantId ON compliance_audits (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_compliance_controls_tenantId ON compliance_controls (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_compliance_frameworks_tenantId ON compliance_frameworks (tenantId)",

  // ── ISO Audits ──────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_iso_audits_tenantId ON iso_audits (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_iso_findings_tenantId ON iso_findings (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_iso_findings_auditId ON iso_findings (auditId)",
  "CREATE INDEX IF NOT EXISTS idx_iso_corrective_actions_tenantId ON iso_corrective_actions (tenantId)",

  // ── GDPR ────────────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_gdpr_controls_tenantId ON gdpr_controls (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_gdpr_breach_actions_tenantId ON gdpr_breach_actions (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_gdpr_breach_stakeholders_tenantId ON gdpr_breach_stakeholders (tenantId)",

  // ── Other Compliance Frameworks ─────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_nist_controls_tenantId ON nist_controls (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_sox_controls_tenantId ON sox_controls (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_dora_controls_tenantId ON dora_controls (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_itil_controls_tenantId ON itil_controls (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_fraud_controls_tenantId ON fraud_controls (tenantId)",

  // ── Background Investigations ───────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_background_investigations_tenantId ON background_investigations (tenantId)",

  // ── HR Investigations ───────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_hr_investigations_status ON hr_investigations (status)",

  // ── Country Risk ────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_country_risk_register_tenantId ON country_risk_register (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_country_risk_profiles_country ON country_risk_profiles (country)",

  // ── Corporate Registry ──────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_corporate_registry_lookups_caseId ON corporate_registry_lookups (caseId)",

  // ── Sanctions Screenings ────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_sanctions_screenings_caseId ON sanctions_screenings (caseId)",

  // ── Watchlist ───────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_watchlist_tenantId ON watchlist (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_watchlist_createdAt ON watchlist (createdAt)",

  // ── In-App Notifications ────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_in_app_notifications_userId ON in_app_notifications (userId)",
  "CREATE INDEX IF NOT EXISTS idx_in_app_notifications_tenantId ON in_app_notifications (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_in_app_notifications_createdAt ON in_app_notifications (createdAt)",

  // ── Notification Rules ──────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_notification_rules_tenantId ON notification_rules (tenantId)",

  // ── API Keys ────────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_api_keys_tenantId ON api_keys (tenantId)",

  // ── Periodic Reviews ────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_periodic_reviews_tenantId ON periodic_reviews (tenantId)",

  // ── Recap Schedules ─────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_recap_schedules_tenantId ON recap_schedules (tenantId)",

  // ── POI Profiles & Citations ────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_poi_profiles_tenantId ON poi_profiles (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_poi_citations_tenantId ON poi_citations (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_poi_citations_profileId ON poi_citations (profileId)",

  // ── Subject Entities ────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_subject_entities_tenantId ON subject_entities (tenantId)",

  // ── Supply Chain ────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_supply_chain_investigations_tenantId ON supply_chain_investigations (tenantId)",

  // ── T&D ─────────────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_td_tasks_tenantId ON td_tasks (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_td_qc_status_tenantId ON td_qc_status (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_td_pto_tenantId ON td_pto (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_td_hours_tenantId ON td_hours (tenantId)",

  // ── Training ────────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_trainees_tenantId ON trainees (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_trainee_progress_tenantId ON trainee_progress (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_trainee_progress_traineeId ON trainee_progress (traineeId)",
  "CREATE INDEX IF NOT EXISTS idx_training_module_progress_userId ON training_module_progress (userId)",

  // ── RSS Feed Sources ────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_rss_feed_sources_tenantId ON rss_feed_sources (tenantId)",

  // ── Workspace ───────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_workspace_integrations_tenantId ON workspace_integrations (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_workspace_event_log_tenantId ON workspace_event_log (tenantId)",

  // ── Stakeholder Tokens ──────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_stakeholder_tokens_tenantId ON stakeholder_tokens (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_stakeholder_tokens_token ON stakeholder_tokens (token)",

  // ── Platform & Tenant Templates ─────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_platform_templates_category ON platform_templates (category)",
  "CREATE INDEX IF NOT EXISTS idx_tenant_templates_tenantId ON tenant_templates (tenantId)",
  "CREATE INDEX IF NOT EXISTS idx_tenant_templates_platformTemplateId ON tenant_templates (platformTemplateId)",

  // ── Users ───────────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_users_openId ON users (openId)",
  "CREATE INDEX IF NOT EXISTS idx_users_email ON users (email)",

  // ── KYC Profiles ────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_kyc_profiles_status ON kyc_profiles (status)",

  // ── Digital Footprint ───────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_digital_footprint_scans_status ON digital_footprint_scans (status)",

  // ── Inquiries ───────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries (status)",
  "CREATE INDEX IF NOT EXISTS idx_inquiries_createdAt ON inquiries (createdAt)",

  // ── Demo Leads ──────────────────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_demo_leads_createdAt ON demo_leads (createdAt)",

  // ── Password Reset Tokens ───────────────────────────────────────────────
  "CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON password_reset_tokens (token)",
  "CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_userId ON password_reset_tokens (userId)",
];

let success = 0;
let skipped = 0;
let failed = 0;

for (const sql of indexes) {
  try {
    await conn.execute(sql);
    success++;
    const name = sql.match(/idx_\w+/)?.[0] || sql;
    process.stdout.write(`  ✓ ${name}\n`);
  } catch (e) {
    const msg = e.message || "";
    if (msg.includes("Duplicate") || msg.includes("already exists")) {
      skipped++;
    } else if (msg.includes("Unknown column") || msg.includes("doesn't exist")) {
      // Table or column doesn't exist in this environment — skip
      const name = sql.match(/idx_\w+/)?.[0] || sql;
      process.stdout.write(`  ⊘ ${name} (table/column missing)\n`);
      skipped++;
    } else {
      failed++;
      const name = sql.match(/idx_\w+/)?.[0] || sql;
      console.error(`  ✗ ${name}: ${msg}`);
    }
  }
}

console.log(`\n✅ Done: ${success} created, ${skipped} skipped, ${failed} failed (${indexes.length} total)`);
await conn.end();
