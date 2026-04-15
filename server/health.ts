import mysql from "mysql2/promise";
import fs from "fs";
import path from "path";

export interface HealthCheck {
  name: string;
  status: "ok" | "error" | "warn";
  message?: string;
  duration_ms?: number;
  detail?: Record<string, unknown>;
}

export async function runHealthChecks(): Promise<HealthCheck[]> {
  const checks: HealthCheck[] = [];
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);

  try {
    // ─── Check 1: Database connectivity ──────────────────────────────────────
    const startPing = Date.now();
    try {
      await conn.execute("SELECT 1");
      checks.push({ name: "db_connectivity", status: "ok", duration_ms: Date.now() - startPing });
    } catch (e: any) {
      checks.push({ name: "db_connectivity", status: "error", message: e.message, duration_ms: Date.now() - startPing });
    }

    // ─── Check 2: Table count vs schema expectation ──────────────────────────
    const startTables = Date.now();
    try {
      const [tables] = await conn.execute(
        "SELECT COUNT(*) as cnt FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()"
      ) as any;
      const tableCount = tables[0]?.cnt ?? 0;
      // Read schema file to count expected tables
      let expectedCount = 0;
      try {
        const schemaPath = path.resolve(process.cwd(), "drizzle/schema.ts");
        const schemaContent = fs.readFileSync(schemaPath, "utf-8");
        expectedCount = (schemaContent.match(/export const \w+ = mysqlTable\(/g) || []).length;
      } catch { /* schema file not available in production */ }

      const missing = expectedCount > 0 ? Math.max(0, expectedCount - tableCount) : 0;
      checks.push({
        name: "table_count",
        status: missing > 5 ? "error" : missing > 0 ? "warn" : "ok",
        duration_ms: Date.now() - startTables,
        detail: {
          actual_tables: tableCount,
          expected_tables: expectedCount || "unknown",
          missing_tables: missing,
        },
      });
    } catch (e: any) {
      checks.push({ name: "table_count", status: "error", message: e.message });
    }

    // ─── Check 3: Migration status ───────────────────────────────────────────
    const startMigrations = Date.now();
    try {
      const [applied] = await conn.execute(
        "SELECT COUNT(*) as cnt FROM __drizzle_migrations"
      ) as any;
      const appliedCount = applied[0]?.cnt ?? 0;

      let expectedMigrations = 0;
      let latestTag = "unknown";
      try {
        const journalPath = path.resolve(process.cwd(), "drizzle/meta/_journal.json");
        const journal = JSON.parse(fs.readFileSync(journalPath, "utf-8"));
        expectedMigrations = journal.entries?.length ?? 0;
        if (journal.entries?.length > 0) {
          latestTag = journal.entries[journal.entries.length - 1].tag;
        }
      } catch { /* journal not available in production */ }

      const pending = expectedMigrations > 0 ? Math.max(0, expectedMigrations - appliedCount) : 0;
      checks.push({
        name: "migration_status",
        status: pending > 0 ? "warn" : "ok",
        duration_ms: Date.now() - startMigrations,
        detail: {
          applied_migrations: appliedCount,
          expected_migrations: expectedMigrations || "unknown",
          pending_migrations: pending,
          latest_migration_tag: latestTag,
        },
      });
    } catch (e: any) {
      checks.push({
        name: "migration_status",
        status: "error",
        message: e.message?.includes("doesn't exist")
          ? "Migration tracking table not found — run pnpm db:push"
          : e.message,
        duration_ms: Date.now() - startMigrations,
      });
    }

    // ─── Check 4: Open cases count ───────────────────────────────────────────
    const start4 = Date.now();
    try {
      const [rows] = await conn.execute(
        "SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('closed','archived')"
      ) as any;
      checks.push({
        name: "cases_open_count",
        status: "ok",
        duration_ms: Date.now() - start4,
        detail: { open_cases: rows[0]?.cnt ?? 0 },
      });
    } catch (e: any) {
      checks.push({ name: "cases_open_count", status: "error", message: e.message });
    }

    // ─── Check 5: Cases SLA breach ───────────────────────────────────────────
    const start5 = Date.now();
    try {
      const [rows] = await conn.execute(
        "SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('closed','archived') AND createdAt < DATE_SUB(NOW(), INTERVAL 7 DAY)"
      ) as any;
      const breachCount = rows[0]?.cnt ?? 0;
      checks.push({
        name: "cases_sla_breach",
        status: breachCount > 10 ? "warn" : "ok",
        duration_ms: Date.now() - start5,
        detail: { breached_cases: breachCount },
      });
    } catch (e: any) {
      checks.push({ name: "cases_sla_breach", status: "error", message: e.message });
    }

    // ─── Check 6: RAZOR critical/high 24h ────────────────────────────────────
    const start6 = Date.now();
    try {
      const [rows] = await conn.execute(
        "SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE severity IN ('CRITICAL','HIGH') AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)"
      ) as any;
      checks.push({
        name: "razor_critical_24h",
        status: "ok",
        duration_ms: Date.now() - start6,
        detail: { critical_high_entries: rows[0]?.cnt ?? 0 },
      });
    } catch (e: any) {
      checks.push({ name: "razor_critical_24h", status: "error", message: e.message });
    }

    // ─── Check 7: ISO audits compliance ──────────────────────────────────────
    const start7 = Date.now();
    try {
      const [total] = await conn.execute("SELECT COUNT(*) as cnt FROM iso_audits") as any;
      const [completed] = await conn.execute("SELECT COUNT(*) as cnt FROM iso_audits WHERE status = 'completed'") as any;
      const totalCount = total[0]?.cnt ?? 0;
      const completedCount = completed[0]?.cnt ?? 0;
      const rate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 100;
      checks.push({
        name: "iso_compliance",
        status: rate < 50 ? "warn" : "ok",
        duration_ms: Date.now() - start7,
        detail: { total_audits: totalCount, completed_audits: completedCount, compliance_rate_pct: rate },
      });
    } catch (e: any) {
      checks.push({ name: "iso_compliance", status: "error", message: e.message });
    }

    // ─── Check 8: ISO overdue corrective actions ─────────────────────────────
    const start8 = Date.now();
    try {
      const [rows] = await conn.execute(
        "SELECT COUNT(*) as cnt FROM iso_corrective_actions WHERE status = 'overdue' OR (status != 'completed' AND dueDate < CURDATE())"
      ) as any;
      const overdueCount = rows[0]?.cnt ?? 0;
      checks.push({
        name: "iso_overdue_actions",
        status: overdueCount > 5 ? "warn" : "ok",
        duration_ms: Date.now() - start8,
        detail: { overdue_actions: overdueCount },
      });
    } catch (e: any) {
      checks.push({ name: "iso_overdue_actions", status: "error", message: e.message });
    }

    // ─── Check 9: Active escalations ─────────────────────────────────────────
    const start9 = Date.now();
    try {
      const [rows] = await conn.execute("SELECT COUNT(*) as cnt FROM escalations WHERE status = 'open'") as any;
      checks.push({
        name: "escalations_open",
        status: "ok",
        duration_ms: Date.now() - start9,
        detail: { open_escalations: rows[0]?.cnt ?? 0 },
      });
    } catch (e: any) {
      checks.push({ name: "escalations_open", status: "error", message: e.message });
    }

    // ─── Check 10: High-risk countries ───────────────────────────────────────
    const start10 = Date.now();
    try {
      const [rows] = await conn.execute(
        "SELECT COUNT(*) as cnt FROM country_risk_register WHERE risk_rating IN ('High', 'Critical')"
      ) as any;
      checks.push({
        name: "country_risk_high",
        status: "ok",
        duration_ms: Date.now() - start10,
        detail: { high_risk_countries: rows[0]?.cnt ?? 0 },
      });
    } catch (e: any) {
      checks.push({ name: "country_risk_high", status: "error", message: e.message });
    }

    // ─── Check 11: RAZOR dashboard stats ─────────────────────────────────────
    const start11 = Date.now();
    try {
      const [stats] = await conn.execute(
        "SELECT COUNT(*) as total_entries, SUM(CASE WHEN created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 ELSE 0 END) as entries_24h FROM razor_osint_entries"
      ) as any;
      const [watchlist] = await conn.execute(
        "SELECT COUNT(*) as active_watchlist FROM razor_watchlist WHERE status = 'active'"
      ) as any;
      checks.push({
        name: "razor_dashboard_stats",
        status: "ok",
        duration_ms: Date.now() - start11,
        detail: {
          total_entries: stats[0]?.total_entries ?? 0,
          entries_24h: stats[0]?.entries_24h ?? 0,
          active_watchlist: watchlist[0]?.active_watchlist ?? 0,
        },
      });
    } catch (e: any) {
      checks.push({ name: "razor_dashboard_stats", status: "error", message: e.message });
    }
  } finally {
    await conn.end();
  }

  return checks;
}
