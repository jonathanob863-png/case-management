/**
 * Migration: Add tenantId column to all raw SQL tables that are missing it.
 * This ensures proper multi-tenant data isolation.
 * 
 * Tables affected:
 * - security_events, siem_webhook_config, siem_blocked_ips, siem_webhook_deliveries
 * - detection_rules, threat_paths, detection_alerts
 * - osint_search_profiles, osint_search_results, osint_search_templates, osint_watchlists
 * - threat_intel_feeds, threat_intel_alerts, threat_intel_frameworks
 * - due_diligence_reports, screening_results, pep_entities, sanctions_entries, fin_inv_audit_log, fin_regulatory_frameworks, sanctions_refresh_log
 * - pii_removal_analysis, pii_removal_items
 * - subject_monitoring_profiles, subject_monitoring_results
 * - monitored_locations, monitored_personnel, location_alerts, saved_location_sets, personnel_itinerary
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const tables = [
  // SIEM
  "security_events",
  "siem_webhook_config",
  "siem_blocked_ips",
  "siem_webhook_deliveries",
  // Detection Engine
  "detection_rules",
  "threat_paths",
  "detection_alerts",
  // OSINT Search
  "osint_search_profiles",
  "osint_search_results",
  "osint_search_templates",
  "osint_watchlists",
  // Threat Intel
  "threat_intel_feeds",
  "threat_intel_alerts",
  "threat_intel_frameworks",
  // Financial Investigations
  "due_diligence_reports",
  "screening_results",
  "pep_entities",
  "sanctions_entries",
  "fin_inv_audit_log",
  "fin_regulatory_frameworks",
  "sanctions_refresh_log",
  // PII Removal
  "pii_removal_analysis",
  "pii_removal_items",
  // Subject Monitoring
  "subject_monitoring_profiles",
  "subject_monitoring_results",
  // Location Monitor
  "monitored_locations",
  "monitored_personnel",
  "location_alerts",
  "saved_location_sets",
  "personnel_itinerary",
];

let added = 0;
let skipped = 0;
let missing = 0;

for (const table of tables) {
  try {
    // Check if table exists
    const [rows] = await conn.query(`SHOW TABLES LIKE ?`, [table]);
    if (!rows || rows.length === 0) {
      console.log(`  SKIP (table does not exist): ${table}`);
      missing++;
      continue;
    }

    // Check if tenantId column already exists
    const [cols] = await conn.query(`SHOW COLUMNS FROM \`${table}\` LIKE 'tenantId'`);
    if (cols.length > 0) {
      console.log(`  SKIP (already has tenantId): ${table}`);
      skipped++;
      continue;
    }

    // Add tenantId column with default 1
    await conn.execute(`ALTER TABLE \`${table}\` ADD COLUMN tenantId INT NOT NULL DEFAULT 1`);
    // Add index for tenant scoping performance
    await conn.execute(`ALTER TABLE \`${table}\` ADD INDEX idx_${table}_tenantId (tenantId)`);
    console.log(`  ADDED tenantId to: ${table}`);
    added++;
  } catch (err) {
    console.error(`  ERROR on ${table}:`, err.message);
  }
}

console.log(`\nDone. Added: ${added}, Skipped: ${skipped}, Missing: ${missing}`);
await conn.end();
