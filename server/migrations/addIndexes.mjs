/**
 * addIndexes.mjs
 * 
 * Creates composite indexes on the highest-volume tables to optimise
 * query performance at scale (2,500+ cases/month).
 * 
 * Run: node server/migrations/addIndexes.mjs
 * 
 * Safe to re-run — uses CREATE INDEX IF NOT EXISTS (MySQL 8+/TiDB).
 * If the target database doesn't support IF NOT EXISTS on indexes,
 * the script catches duplicate-key errors and continues.
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

/**
 * Index definitions grouped by table.
 * 
 * Priority key:
 *   P1 = Critical (119+ queries, every page load)
 *   P2 = High (15-25 queries, frequent dashboards)
 *   P3 = Medium (9-15 queries, periodic jobs)
 */
const INDEXES = [
  // ─── P1: cases (119 queries) ──────────────────────────────────────────────
  // Most common pattern: WHERE tenantId = ? AND deletedAt IS NULL
  { table: "cases", name: "idx_cases_tenant_deleted", columns: "tenantId, deletedAt" },
  // Analyst Portal: WHERE tenantId = ? AND analystEmail = ? AND deletedAt IS NULL
  { table: "cases", name: "idx_cases_tenant_analyst_deleted", columns: "tenantId, analystEmail, deletedAt" },
  // CMS Dashboard: WHERE tenantId = ? AND status = ? AND deletedAt IS NULL
  { table: "cases", name: "idx_cases_tenant_status_deleted", columns: "tenantId, status, deletedAt" },
  // SOM Dashboard: WHERE tenantId = ? AND region = ? AND deletedAt IS NULL
  { table: "cases", name: "idx_cases_tenant_region_deleted", columns: "tenantId, region, deletedAt" },
  // SLA breach monitor: WHERE dueDate < NOW() AND status NOT IN ('completed')
  { table: "cases", name: "idx_cases_duedate_status", columns: "dueDate, status" },
  // Case lookup by ref
  // (caseRef already has UNIQUE constraint which creates an index)

  // ─── P2: razor_osint_entries (25 queries) ─────────────────────────────────
  { table: "razor_osint_entries", name: "idx_razor_tenant_deleted", columns: "tenantId, deletedAt" },
  { table: "razor_osint_entries", name: "idx_razor_tenant_severity", columns: "tenantId, severity" },
  { table: "razor_osint_entries", name: "idx_razor_tenant_created", columns: "tenantId, createdAt" },

  // ─── P2: analyst_capacity (23 queries) ────────────────────────────────────
  { table: "analyst_capacity", name: "idx_analyst_cap_tenant", columns: "tenantId" },
  { table: "analyst_capacity", name: "idx_analyst_cap_tenant_email", columns: "tenantId, analystEmail" },

  // ─── P2: service_requests (19 queries) ────────────────────────────────────
  { table: "service_requests", name: "idx_svcreq_tenant_status", columns: "tenantId, status" },
  { table: "service_requests", name: "idx_svcreq_tenant_deleted", columns: "tenantId, deletedAt" },

  // ─── P2: case_time_logs (18 queries) ──────────────────────────────────────
  { table: "case_time_logs", name: "idx_timelogs_tenant_caseid", columns: "tenantId, caseId" },
  { table: "case_time_logs", name: "idx_timelogs_tenant_analyst", columns: "tenantId, analystEmail" },

  // ─── P2: due_diligence_reports (15 queries) ───────────────────────────────
  { table: "due_diligence_reports", name: "idx_dd_tenant_caseid", columns: "tenantId, caseId" },
  { table: "due_diligence_reports", name: "idx_dd_tenant_deleted", columns: "tenantId, deletedAt" },

  // ─── P2: country_risk_register (15 queries) ───────────────────────────────
  { table: "country_risk_register", name: "idx_countryrisk_tenant", columns: "tenantId" },

  // ─── P2: team_analytics (15 queries) ──────────────────────────────────────
  { table: "team_analytics", name: "idx_teamanalytics_tenant_period", columns: "tenantId, periodStart" },

  // ─── P3: case_notes (frequent joins) ──────────────────────────────────────
  { table: "case_notes", name: "idx_casenotes_tenant_caseid", columns: "tenantId, caseId" },
  { table: "case_notes", name: "idx_casenotes_tenant_deleted", columns: "tenantId, deletedAt" },

  // ─── P3: case_audit_log ───────────────────────────────────────────────────
  { table: "case_audit_log", name: "idx_auditlog_tenant_caseid", columns: "tenantId, caseId" },

  // ─── P3: compliance_documents (11 queries) ────────────────────────────────
  { table: "compliance_documents", name: "idx_compdocs_tenant_deleted", columns: "tenantId, deletedAt" },

  // ─── P3: screening_results (9 queries) ────────────────────────────────────
  { table: "screening_results", name: "idx_screening_tenant_caseid", columns: "tenantId, caseId" },

  // ─── P3: gdpr_compliance_records (9 queries, nightly purge) ───────────────
  { table: "gdpr_compliance_records", name: "idx_gdpr_tenant_status", columns: "tenantId, status" },

  // ─── P3: security_events (9 queries) ──────────────────────────────────────
  { table: "security_events", name: "idx_secevents_tenant_created", columns: "tenantId, createdAt" },

  // ─── P3: periodic_reviews (8 queries) ─────────────────────────────────────
  { table: "periodic_reviews", name: "idx_periodicrev_tenant_deleted", columns: "tenantId, deletedAt" },

  // ─── P3: sops (soft-delete purge target) ──────────────────────────────────
  { table: "sops", name: "idx_sops_tenant_deleted", columns: "tenantId, deletedAt" },

  // ─── P3: td_tasks (T&D dashboard) ────────────────────────────────────────
  { table: "td_tasks", name: "idx_tdtasks_tenant_deleted", columns: "tenantId, deletedAt" },

  // ─── P3: users (auth lookups) ─────────────────────────────────────────────
  { table: "users", name: "idx_users_tenant_role", columns: "tenantId, role" },

  // ─── P3: monitoring_alerts ────────────────────────────────────────────────
  { table: "monitoring_alerts", name: "idx_monalerts_tenant_status", columns: "tenantId, status" },

  // ─── P3: automated_reports (18 queries) ───────────────────────────────────
  { table: "automated_reports", name: "idx_autoreports_tenant_type", columns: "tenantId, reportType" },

  // ─── P3: schedule_entries (9 queries) ─────────────────────────────────────
  { table: "schedule_entries", name: "idx_schedule_tenant_date", columns: "tenantId, date" },

  // ─── P3: jml_events (9 queries) ───────────────────────────────────────────
  { table: "jml_events", name: "idx_jml_tenant_type", columns: "tenantId, eventType" },

  // ─── Nightly purge: all soft-delete tables need (tenantId, deletedAt) ─────
  // Most already covered above; add remaining ones:
  { table: "watchlist", name: "idx_watchlist_tenant_deleted", columns: "tenantId, deletedAt" },
  { table: "poi_profiles", name: "idx_poi_tenant_deleted", columns: "tenantId, deletedAt" },
  { table: "ir_reports", name: "idx_ir_tenant_deleted", columns: "tenantId, deletedAt" },
  { table: "ddrs_reports", name: "idx_ddrs_tenant_deleted", columns: "tenantId, deletedAt" },
];

async function run() {
  const conn = await mysql.createConnection(DATABASE_URL);
  console.log(`[Indexes] Connected. Creating ${INDEXES.length} indexes...\n`);

  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const idx of INDEXES) {
    const sql = `CREATE INDEX \`${idx.name}\` ON \`${idx.table}\` (${idx.columns})`;
    try {
      await conn.execute(sql);
      console.log(`  ✓ ${idx.name} ON ${idx.table}(${idx.columns})`);
      created++;
    } catch (e) {
      // Error 1061 = Duplicate key name (index already exists)
      // Error 1146 = Table doesn't exist (table not yet created at runtime)
      if (e.errno === 1061) {
        console.log(`  ○ ${idx.name} — already exists (skipped)`);
        skipped++;
      } else if (e.errno === 1146) {
        console.log(`  ⊘ ${idx.name} — table ${idx.table} not found (skipped)`);
        skipped++;
      } else {
        console.error(`  ✗ ${idx.name} — ${e.message}`);
        failed++;
      }
    }
  }

  console.log(`\n[Indexes] Done: ${created} created, ${skipped} skipped, ${failed} failed`);
  await conn.end();
}

run().catch(e => {
  console.error("[Indexes] Fatal:", e.message);
  process.exit(1);
});
