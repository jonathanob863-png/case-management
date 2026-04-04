/**
 * Add indexes to large tables that are missing them.
 * Column names verified against actual DB schema.
 */
import mysql from "mysql2/promise";

const conn = await mysql.createConnection(process.env.DATABASE_URL);

const indexes = [
  // regulatory_alerts — 3265 rows
  "CREATE INDEX IF NOT EXISTS idx_reg_alerts_score ON regulatory_alerts (relevance_score)",
  "CREATE INDEX IF NOT EXISTS idx_reg_alerts_feed ON regulatory_alerts (feed_id)",

  // scorecard_metrics — 528 rows
  "CREATE INDEX IF NOT EXISTS idx_scorecard_weekKey ON scorecard_metrics (weekKey)",
  "CREATE INDEX IF NOT EXISTS idx_scorecard_analyst ON scorecard_metrics (analyst)",
  "CREATE INDEX IF NOT EXISTS idx_scorecard_type ON scorecard_metrics (metricType)",
  "CREATE INDEX IF NOT EXISTS idx_scorecard_tenantId ON scorecard_metrics (tenantId)",

  // case_audit_log — 195 rows
  "CREATE INDEX IF NOT EXISTS idx_audit_log_caseRef ON case_audit_log (caseRef)",
  "CREATE INDEX IF NOT EXISTS idx_audit_log_created ON case_audit_log (createdAt)",
  "CREATE INDEX IF NOT EXISTS idx_audit_log_tenantId ON case_audit_log (tenantId)",

  // analyst_capacity — 168 rows
  "CREATE INDEX IF NOT EXISTS idx_capacity_email ON analyst_capacity (analystEmail)",
  "CREATE INDEX IF NOT EXISTS idx_capacity_weekStart ON analyst_capacity (weekStart)",
  "CREATE INDEX IF NOT EXISTS idx_capacity_tenantId ON analyst_capacity (tenantId)",

  // td_hours — 80 rows (coordinator already indexed)
  "CREATE INDEX IF NOT EXISTS idx_td_hours_weekStart ON td_hours (weekStart)",

  // team_analytics — 80 rows
  "CREATE INDEX IF NOT EXISTS idx_team_analytics_dept ON team_analytics (department)",
  "CREATE INDEX IF NOT EXISTS idx_team_analytics_region ON team_analytics (region)",

  // schedule_entries — 10980 rows (largest table!)
  "CREATE INDEX IF NOT EXISTS idx_schedule_date ON schedule_entries (entry_date)",
  "CREATE INDEX IF NOT EXISTS idx_schedule_analyst ON schedule_entries (analyst_name)",
  "CREATE INDEX IF NOT EXISTS idx_schedule_region ON schedule_entries (region)",

  // razor_osint_entries — 548 rows
  "CREATE INDEX IF NOT EXISTS idx_razor_monitor_id ON razor_osint_entries (monitor_id)",
  "CREATE INDEX IF NOT EXISTS idx_razor_escalated ON razor_osint_entries (escalated)",
];

let created = 0;
let errors = 0;

for (const sql of indexes) {
  try {
    await conn.query(sql);
    created++;
    const match = sql.match(/idx_\w+/);
    console.log(`✓ ${match?.[0]}`);
  } catch (e) {
    if (e.code === "ER_DUP_KEYNAME") {
      console.log(`- ${sql.match(/idx_\w+/)?.[0]} (already exists)`);
    } else {
      errors++;
      console.error(`✗ ${sql.slice(0, 60)}:`, e.message);
    }
  }
}

console.log(`\nDone: ${created} created, ${errors} errors`);
await conn.end();
