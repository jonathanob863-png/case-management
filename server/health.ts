import mysql from "mysql2/promise";

export interface HealthCheck {
  name: string;
  status: "ok" | "error";
  message?: string;
  duration_ms?: number;
}

export async function runHealthChecks(): Promise<HealthCheck[]> {
  const checks: HealthCheck[] = [];
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);

  try {
    // Check 1: Open cases count
    const start1 = Date.now();
    try {
      await conn.execute("SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('closed','archived')");
      checks.push({ name: "cases_open_count", status: "ok", duration_ms: Date.now() - start1 });
    } catch (e: any) {
      checks.push({ name: "cases_open_count", status: "error", message: e.message });
    }

    // Check 2: Cases SLA breach
    const start2 = Date.now();
    try {
      await conn.execute("SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('closed','archived') AND createdAt < DATE_SUB(NOW(), INTERVAL 7 DAY)");
      checks.push({ name: "cases_sla_breach", status: "ok", duration_ms: Date.now() - start2 });
    } catch (e: any) {
      checks.push({ name: "cases_sla_breach", status: "error", message: e.message });
    }

    // Check 3: RAZOR critical/high 24h
    const start3 = Date.now();
    try {
      await conn.execute("SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE severity IN ('CRITICAL','HIGH') AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)");
      checks.push({ name: "razor_critical_24h", status: "ok", duration_ms: Date.now() - start3 });
    } catch (e: any) {
      checks.push({ name: "razor_critical_24h", status: "error", message: e.message });
    }

    // Check 4: ISO audits compliance
    const start4 = Date.now();
    try {
      await conn.execute("SELECT COUNT(*) as cnt FROM iso_audits");
      await conn.execute("SELECT COUNT(*) as cnt FROM iso_audits WHERE status = 'completed'");
      checks.push({ name: "iso_compliance", status: "ok", duration_ms: Date.now() - start4 });
    } catch (e: any) {
      checks.push({ name: "iso_compliance", status: "error", message: e.message });
    }

    // Check 5: ISO overdue corrective actions
    const start5 = Date.now();
    try {
      await conn.execute("SELECT COUNT(*) as cnt FROM iso_corrective_actions WHERE status = 'overdue' OR (status != 'completed' AND dueDate < CURDATE())");
      checks.push({ name: "iso_overdue_actions", status: "ok", duration_ms: Date.now() - start5 });
    } catch (e: any) {
      checks.push({ name: "iso_overdue_actions", status: "error", message: e.message });
    }

    // Check 6: Active escalations
    const start6 = Date.now();
    try {
      await conn.execute("SELECT COUNT(*) as cnt FROM escalations WHERE status = 'open'");
      checks.push({ name: "escalations_open", status: "ok", duration_ms: Date.now() - start6 });
    } catch (e: any) {
      checks.push({ name: "escalations_open", status: "error", message: e.message });
    }

    // Check 7: High-risk countries
    const start7 = Date.now();
    try {
      await conn.execute("SELECT COUNT(*) as cnt FROM country_risk_register WHERE risk_rating IN ('High', 'Critical')");
      checks.push({ name: "country_risk_high", status: "ok", duration_ms: Date.now() - start7 });
    } catch (e: any) {
      checks.push({ name: "country_risk_high", status: "error", message: e.message });
    }

    // Check 8: RAZOR dashboard stats (all queries)
    const start8 = Date.now();
    try {
      const last24h = Date.now() - 24 * 60 * 60 * 1000;
      await conn.execute("SELECT COUNT(*) as total_entries, SUM(CASE WHEN created_at > ? THEN 1 ELSE 0 END) as entries_24h FROM razor_osint_entries", [last24h]);
      await conn.execute("SELECT COUNT(*) as active_watchlist FROM razor_watchlist WHERE status = 'active'");
      checks.push({ name: "razor_dashboard_stats", status: "ok", duration_ms: Date.now() - start8 });
    } catch (e: any) {
      checks.push({ name: "razor_dashboard_stats", status: "error", message: e.message });
    }

  } finally {
    await conn.end();
  }

  return checks;
}
