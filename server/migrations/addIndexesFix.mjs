/**
 * addIndexesFix.mjs
 * 
 * Fix script for the 13 indexes that failed due to column name mismatches.
 * Uses the actual column names from the database.
 * 
 * Run: node server/migrations/addIndexesFix.mjs
 */
import mysql from "mysql2/promise";
import dotenv from "dotenv";
dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const INDEXES = [
  // razor_osint_entries: uses created_at (snake_case), no deletedAt column
  { table: "razor_osint_entries", name: "idx_razor_tenant_created", columns: "tenantId, created_at" },

  // due_diligence_reports: uses report_ref, created_at (snake_case), no caseId/deletedAt
  { table: "due_diligence_reports", name: "idx_dd_tenant_status", columns: "tenantId, status" },
  { table: "due_diligence_reports", name: "idx_dd_tenant_assigned", columns: "tenantId, assigned_to" },

  // team_analytics: no tenantId column — skip (single-tenant table)
  // → no index needed

  // case_audit_log: uses caseRef not caseId
  { table: "case_audit_log", name: "idx_auditlog_tenant_caseref", columns: "tenantId, caseRef" },

  // screening_results: uses report_id not caseId
  { table: "screening_results", name: "idx_screening_tenant_reportid", columns: "tenantId, report_id" },

  // gdpr_compliance_records: no tenantId column — index on status + purge_due_at for nightly job
  { table: "gdpr_compliance_records", name: "idx_gdpr_status_purgedue", columns: "status, purge_due_at" },

  // security_events: uses occurred_at not createdAt
  { table: "security_events", name: "idx_secevents_tenant_occurred", columns: "tenantId, occurred_at" },

  // periodic_reviews: uses updated_at not deletedAt — index on tenant + status
  { table: "periodic_reviews", name: "idx_periodicrev_tenant_status", columns: "tenantId, status" },

  // schedule_entries: uses tenant_id (snake_case) not tenantId
  { table: "schedule_entries", name: "idx_schedule_tenantid_date", columns: "tenant_id, entry_date" },

  // jml_events: uses event_type (snake_case) not eventType
  { table: "jml_events", name: "idx_jml_tenant_eventtype", columns: "tenantId, event_type" },

  // ddrs_reports: no deletedAt — index on tenant + workflowStatus
  { table: "ddrs_reports", name: "idx_ddrs_tenant_workflow", columns: "tenantId, workflowStatus" },
  { table: "ddrs_reports", name: "idx_ddrs_tenant_caseid", columns: "tenantId, caseId" },
];

async function run() {
  const conn = await mysql.createConnection(DATABASE_URL);
  console.log(`[Indexes Fix] Connected. Creating ${INDEXES.length} indexes...\n`);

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

  console.log(`\n[Indexes Fix] Done: ${created} created, ${skipped} skipped, ${failed} failed`);
  await conn.end();
}

run().catch(e => {
  console.error("[Indexes Fix] Fatal:", e.message);
  process.exit(1);
});
