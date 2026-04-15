/**
 * Operations Health Service
 *
 * Inspired by show-me-the-money's Business Health Score (0–10 dashboard).
 * Adapted for intelligence operations: measures platform health across
 * 5 weighted dimensions with visual scoring and trend tracking.
 *
 * Dimensions:
 *   1. RAZOR Feed Health  (20%) — feed freshness, classification rate, error rate
 *   2. Case SLA Compliance (25%) — on-time completion, breach count
 *   3. Report Completion   (20%) — report generation success, approval rate
 *   4. System Ops Reliability (15%) — scheduled task success, uptime
 *   5. Team Capacity       (20%) — utilisation, overload detection
 *
 * Also provides:
 *   - Safety guardrails for destructive actions
 *   - Canary monitoring for post-change baseline comparison
 */

import { rawQuery, rawExecute } from "../rawDb";

// ─── TYPES ──────────────────────────────────────────────────────────────────

export interface DimensionScore {
  name: string;
  weight: number;
  score: number;        // 0–10
  label: string;        // Human-readable status
  detail: string;       // One-line explanation
  metrics: Record<string, number | string>;
}

export interface HealthScore {
  composite: number;    // Weighted 0–10
  dimensions: DimensionScore[];
  bottleneck: string;   // Lowest-scoring dimension name
  trend: "improving" | "stable" | "declining";
  previousComposite: number | null;
  generatedAt: number;
}

// ─── SCORING HELPERS ────────────────────────────────────────────────────────

function scoreLabel(score: number): string {
  if (score >= 9) return "Excellent";
  if (score >= 7) return "Good";
  if (score >= 5) return "Fair";
  if (score >= 3) return "Poor";
  return "Critical";
}

function clamp(val: number, min = 0, max = 10): number {
  return Math.max(min, Math.min(max, val));
}

// ─── DIMENSION CALCULATORS ──────────────────────────────────────────────────

async function scoreRazorFeedHealth(): Promise<DimensionScore> {
  const now = Date.now();
  const oneDayAgo = now - 86400000;
  const oneWeekAgo = now - 7 * 86400000;

  let totalEntries = 0, recentEntries = 0, classifiedCount = 0, errorCount = 0;

  try {
    const [weekTotal] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE createdAt > ?", [oneWeekAgo]
    ) as any[];
    totalEntries = Number(weekTotal?.cnt || 0);

    const [dayTotal] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE createdAt > ?", [oneDayAgo]
    ) as any[];
    recentEntries = Number(dayTotal?.cnt || 0);

    const [classified] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM razor_osint_entries WHERE createdAt > ? AND category IS NOT NULL AND category != ''",
      [oneWeekAgo]
    ) as any[];
    classifiedCount = Number(classified?.cnt || 0);
  } catch { /* tables may not exist */ }

  const classificationRate = totalEntries > 0 ? (classifiedCount / totalEntries) * 100 : 100;
  const freshness = recentEntries > 0 ? 10 : (totalEntries > 0 ? 5 : 2);
  const classScore = classificationRate >= 90 ? 10 : classificationRate >= 70 ? 7 : classificationRate >= 50 ? 5 : 3;

  const score = clamp(Math.round((freshness * 0.5 + classScore * 0.5) * 10) / 10);

  return {
    name: "RAZOR Feed Health",
    weight: 0.20,
    score,
    label: scoreLabel(score),
    detail: `${recentEntries} entries (24h), ${classificationRate.toFixed(0)}% classified`,
    metrics: { totalWeekEntries: totalEntries, recentEntries, classificationRate: Number(classificationRate.toFixed(1)) },
  };
}

async function scoreCaseSlaCompliance(): Promise<DimensionScore> {
  let openCases = 0, breachedCases = 0, completedThisWeek = 0, totalThisWeek = 0;

  try {
    const [open] = await rawQuery("SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('Closed','Completed','Cancelled')") as any[];
    openCases = Number(open?.cnt || 0);

    const [breached] = await rawQuery("SELECT COUNT(*) as cnt FROM cases WHERE status NOT IN ('Closed','Completed','Cancelled') AND slaBreached = 1") as any[];
    breachedCases = Number(breached?.cnt || 0);

    const oneWeekAgo = Date.now() - 7 * 86400000;
    const [completed] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM cases WHERE status IN ('Closed','Completed') AND completedDate > ?",
      [new Date(oneWeekAgo).toISOString().slice(0, 10)]
    ) as any[];
    completedThisWeek = Number(completed?.cnt || 0);

    const [total] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM cases WHERE createdAt > ?", [oneWeekAgo]
    ) as any[];
    totalThisWeek = Number(total?.cnt || 0);
  } catch { /* tables may not exist */ }

  const breachRate = openCases > 0 ? (breachedCases / openCases) * 100 : 0;
  let score: number;
  if (breachRate === 0) score = 10;
  else if (breachRate < 5) score = 8;
  else if (breachRate < 10) score = 6;
  else if (breachRate < 20) score = 4;
  else score = 2;

  return {
    name: "Case SLA Compliance",
    weight: 0.25,
    score: clamp(score),
    label: scoreLabel(score),
    detail: `${breachedCases} breaches out of ${openCases} open cases (${breachRate.toFixed(0)}%)`,
    metrics: { openCases, breachedCases, breachRate: Number(breachRate.toFixed(1)), completedThisWeek },
  };
}

async function scoreReportCompletion(): Promise<DimensionScore> {
  let totalReports = 0, completedReports = 0, approvedReports = 0;

  try {
    const oneMonthAgo = Date.now() - 30 * 86400000;
    const [total] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM automated_reports WHERE createdAt > ?", [oneMonthAgo]
    ) as any[];
    totalReports = Number(total?.cnt || 0);

    const [completed] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM automated_reports WHERE createdAt > ? AND status IN ('completed','approved','sent')",
      [oneMonthAgo]
    ) as any[];
    completedReports = Number(completed?.cnt || 0);

    const [approved] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM automated_reports WHERE createdAt > ? AND status IN ('approved','sent')",
      [oneMonthAgo]
    ) as any[];
    approvedReports = Number(approved?.cnt || 0);
  } catch { /* tables may not exist */ }

  const completionRate = totalReports > 0 ? (completedReports / totalReports) * 100 : 100;
  let score: number;
  if (completionRate >= 95) score = 10;
  else if (completionRate >= 85) score = 8;
  else if (completionRate >= 70) score = 6;
  else if (completionRate >= 50) score = 4;
  else score = 2;

  return {
    name: "Report Completion",
    weight: 0.20,
    score: clamp(score),
    label: scoreLabel(score),
    detail: `${completedReports}/${totalReports} reports completed (${completionRate.toFixed(0)}%)`,
    metrics: { totalReports, completedReports, approvedReports, completionRate: Number(completionRate.toFixed(1)) },
  };
}

async function scoreSystemOpsReliability(): Promise<DimensionScore> {
  let totalOps = 0, successOps = 0, errorOps = 0;

  try {
    const oneWeekAgo = Date.now() - 7 * 86400000;
    // Check AI discipline logs as a proxy for system ops
    const [total] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE createdAt > ?", [oneWeekAgo]
    ) as any[];
    totalOps = Number(total?.cnt || 0);

    const [success] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE createdAt > ? AND status = 'success'", [oneWeekAgo]
    ) as any[];
    successOps = Number(success?.cnt || 0);

    const [errors] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM ai_discipline_logs WHERE createdAt > ? AND status = 'error'", [oneWeekAgo]
    ) as any[];
    errorOps = Number(errors?.cnt || 0);
  } catch { /* tables may not exist */ }

  // Also check RSS feed health
  let feedErrors = 0;
  try {
    const oneWeekAgo = Date.now() - 7 * 86400000;
    const [fe] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM rss_feeds WHERE lastError IS NOT NULL AND lastFetched > ?",
      [oneWeekAgo]
    ) as any[];
    feedErrors = Number(fe?.cnt || 0);
  } catch {}

  const successRate = totalOps > 0 ? (successOps / totalOps) * 100 : 100;
  let score: number;
  if (successRate >= 95 && feedErrors === 0) score = 10;
  else if (successRate >= 90) score = 8;
  else if (successRate >= 80) score = 6;
  else if (successRate >= 60) score = 4;
  else score = 2;

  // Penalise for feed errors
  if (feedErrors > 0) score = clamp(score - Math.min(feedErrors, 3));

  return {
    name: "System Ops Reliability",
    weight: 0.15,
    score: clamp(score),
    label: scoreLabel(score),
    detail: `${successRate.toFixed(0)}% ops success, ${feedErrors} feed errors`,
    metrics: { totalOps, successOps, errorOps, feedErrors, successRate: Number(successRate.toFixed(1)) },
  };
}

async function scoreTeamCapacity(): Promise<DimensionScore> {
  let totalAnalysts = 0, activeAnalysts = 0, avgUtilisation = 0;

  try {
    const [total] = await rawQuery(
      "SELECT COUNT(*) as cnt FROM team_members WHERE isActive = 1"
    ) as any[];
    totalAnalysts = Number(total?.cnt || 0);

    // Check capacity data
    const [cap] = await rawQuery(
      "SELECT AVG(CASE WHEN currentLoad IS NOT NULL THEN currentLoad ELSE 50 END) as avg FROM team_members WHERE isActive = 1"
    ) as any[];
    avgUtilisation = Number(cap?.avg || 50);
  } catch { /* tables may not exist */ }

  // Ideal utilisation is 60-80%. Too low = underused, too high = overloaded
  let score: number;
  if (avgUtilisation >= 60 && avgUtilisation <= 80) score = 10;
  else if (avgUtilisation >= 50 && avgUtilisation <= 90) score = 7;
  else if (avgUtilisation >= 40 && avgUtilisation <= 95) score = 5;
  else if (avgUtilisation > 95) score = 3; // overloaded
  else score = 4; // underutilised

  return {
    name: "Team Capacity",
    weight: 0.20,
    score: clamp(score),
    label: scoreLabel(score),
    detail: `${totalAnalysts} analysts, ${avgUtilisation.toFixed(0)}% avg utilisation`,
    metrics: { totalAnalysts, avgUtilisation: Number(avgUtilisation.toFixed(1)) },
  };
}

// ─── COMPOSITE HEALTH SCORE ─────────────────────────────────────────────────

export async function computeHealthScore(): Promise<HealthScore> {
  const dimensions = await Promise.all([
    scoreRazorFeedHealth(),
    scoreCaseSlaCompliance(),
    scoreReportCompletion(),
    scoreSystemOpsReliability(),
    scoreTeamCapacity(),
  ]);

  const composite = Number(
    dimensions.reduce((sum, d) => sum + d.score * d.weight, 0).toFixed(1)
  );

  // Find bottleneck (lowest score)
  const bottleneck = dimensions.reduce((min, d) => d.score < min.score ? d : min, dimensions[0]);

  // Get previous score for trend
  let previousComposite: number | null = null;
  let trend: "improving" | "stable" | "declining" = "stable";
  try {
    const [prev] = await rawQuery(
      "SELECT compositeScore FROM ops_health_history ORDER BY createdAt DESC LIMIT 1"
    ) as any[];
    if (prev) {
      previousComposite = Number(prev.compositeScore);
      const delta = composite - previousComposite;
      if (delta > 0.3) trend = "improving";
      else if (delta < -0.3) trend = "declining";
    }
  } catch { /* table may not exist yet */ }

  return {
    composite,
    dimensions,
    bottleneck: bottleneck.name,
    trend,
    previousComposite,
    generatedAt: Date.now(),
  };
}

// ─── HISTORY TRACKING ───────────────────────────────────────────────────────

export async function ensureOpsHealthTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ops_health_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      compositeScore DECIMAL(4,1) NOT NULL,
      razorScore DECIMAL(4,1),
      caseScore DECIMAL(4,1),
      reportScore DECIMAL(4,1),
      opsScore DECIMAL(4,1),
      teamScore DECIMAL(4,1),
      bottleneck VARCHAR(128),
      trend VARCHAR(32),
      dimensionsJson TEXT,
      createdAt BIGINT NOT NULL,
      INDEX idx_created (createdAt)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS guardrail_role_thresholds (
      id INT AUTO_INCREMENT PRIMARY KEY,
      role VARCHAR(50) NOT NULL UNIQUE,
      config_json TEXT NOT NULL,
      updated_by VARCHAR(255),
      updated_at BIGINT NOT NULL
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS safety_guardrail_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      actionType VARCHAR(128) NOT NULL,
      actionDescription TEXT,
      riskLevel ENUM('low','medium','high','critical') DEFAULT 'medium',
      userId VARCHAR(256),
      userName VARCHAR(256),
      confirmed TINYINT(1) DEFAULT 0,
      confirmedAt BIGINT,
      blockedReason TEXT,
      createdAt BIGINT NOT NULL,
      INDEX idx_action (actionType),
      INDEX idx_risk (riskLevel),
      INDEX idx_created (createdAt)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS threshold_change_audit (
      id INT AUTO_INCREMENT PRIMARY KEY,
      role VARCHAR(50) NOT NULL,
      field_changed VARCHAR(64) NOT NULL,
      old_value VARCHAR(64),
      new_value VARCHAR(64) NOT NULL,
      changed_by VARCHAR(255) NOT NULL,
      changed_by_id VARCHAR(256),
      changed_at BIGINT NOT NULL,
      INDEX idx_role (role),
      INDEX idx_changed_at (changed_at)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS custom_guardrail_rules (
      id INT AUTO_INCREMENT PRIMARY KEY,
      pattern VARCHAR(512) NOT NULL,
      risk_level ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
      reason TEXT NOT NULL,
      enabled TINYINT(1) DEFAULT 1,
      created_by VARCHAR(255),
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX idx_enabled (enabled)
    )
  `);

  await rawExecute(`
    CREATE TABLE IF NOT EXISTS canary_baselines (
      id INT AUTO_INCREMENT PRIMARY KEY,
      changeDescription TEXT NOT NULL,
      baselineMetrics TEXT NOT NULL,
      currentMetrics TEXT,
      status ENUM('monitoring','passed','failed','expired') DEFAULT 'monitoring',
      checkCount INT DEFAULT 0,
      maxChecks INT DEFAULT 12,
      regressionDetected TINYINT(1) DEFAULT 0,
      regressionDetails TEXT,
      createdBy VARCHAR(256),
      createdAt BIGINT NOT NULL,
      expiresAt BIGINT NOT NULL,
      updatedAt BIGINT NOT NULL,
      INDEX idx_status (status),
      INDEX idx_created (createdAt)
    )
  `);
}

export async function saveHealthSnapshot(health: HealthScore) {
  const dims = health.dimensions;
  const findDim = (name: string) => dims.find(d => d.name === name)?.score ?? null;

  await rawExecute(
    `INSERT INTO ops_health_history (compositeScore, razorScore, caseScore, reportScore, opsScore, teamScore, bottleneck, trend, dimensionsJson, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      health.composite,
      findDim("RAZOR Feed Health"),
      findDim("Case SLA Compliance"),
      findDim("Report Completion"),
      findDim("System Ops Reliability"),
      findDim("Team Capacity"),
      health.bottleneck,
      health.trend,
      JSON.stringify(health.dimensions),
      Date.now(),
    ]
  );
}

// ─── SAFETY GUARDRAILS ──────────────────────────────────────────────────────

export interface GuardrailCheck {
  allowed: boolean;
  requiresConfirmation: boolean;
  riskLevel: "low" | "medium" | "high" | "critical";
  reason: string;
  bypassed?: boolean;
  bypassReason?: string;
}

// ── Role-based guardrail threshold defaults ─────────────────────────────────
// bypassBelow: actions below this risk level are auto-approved for the role
// e.g. "high" means low + medium are auto-approved, high + critical still require confirmation
const RISK_ORDER: Record<string, number> = { low: 0, medium: 1, high: 2, critical: 3 };

export const DEFAULT_ROLE_THRESHOLDS: Record<string, { bypassBelow: string; requireTypedConfirm: string; description: string }> = {
  admin:    { bypassBelow: "high",     requireTypedConfirm: "critical", description: "Admins bypass low and medium risk. Must type CONFIRM for critical." },
  manager:  { bypassBelow: "medium",   requireTypedConfirm: "critical", description: "Managers bypass low risk. Confirm medium+. Type CONFIRM for critical." },
  analyst:  { bypassBelow: "low",      requireTypedConfirm: "critical", description: "Analysts confirm all flagged actions. Type CONFIRM for critical." },
  user:     { bypassBelow: "low",      requireTypedConfirm: "high",     description: "Standard users confirm all flagged actions. Type CONFIRM for high+." },
  requester:{ bypassBelow: "low",      requireTypedConfirm: "high",     description: "Requesters confirm all flagged actions. Type CONFIRM for high+." },
};

export async function getThresholdForRole(role: string): Promise<{ bypassBelow: string; requireTypedConfirm: string }> {
  try {
    const rows = await rawQuery(
      `SELECT config_json FROM guardrail_role_thresholds WHERE role = ? LIMIT 1`,
      [role]
    ) as any[];
    if (rows.length) {
      const config = JSON.parse(rows[0].config_json);
      return { bypassBelow: config.bypassBelow || "low", requireTypedConfirm: config.requireTypedConfirm || "critical" };
    }
  } catch { /* table may not exist yet */ }
  const def = DEFAULT_ROLE_THRESHOLDS[role] || DEFAULT_ROLE_THRESHOLDS.user;
  return { bypassBelow: def.bypassBelow, requireTypedConfirm: def.requireTypedConfirm };
}

export function applyRoleThreshold(
  check: GuardrailCheck,
  threshold: { bypassBelow: string; requireTypedConfirm: string }
): GuardrailCheck {
  const riskNum = RISK_ORDER[check.riskLevel] ?? 0;
  const bypassNum = RISK_ORDER[threshold.bypassBelow] ?? 0;
  const typedNum = RISK_ORDER[threshold.requireTypedConfirm] ?? 3;

  if (riskNum < bypassNum) {
    return {
      ...check,
      allowed: true,
      requiresConfirmation: false,
      bypassed: true,
      bypassReason: `Auto-approved: ${check.riskLevel} risk is below your role threshold (${threshold.bypassBelow})`,
    };
  }

  return {
    ...check,
    requiresConfirmation: true,
    // requireTypedConfirm is handled by the frontend using the threshold
  };
}

const HIGH_RISK_ACTIONS = [
  { pattern: /delete.*case/i, risk: "critical" as const, reason: "Deleting cases is irreversible and may affect compliance records" },
  { pattern: /purge|wipe|truncate/i, risk: "critical" as const, reason: "Bulk data deletion requires explicit confirmation" },
  { pattern: /bulk.*reassign/i, risk: "high" as const, reason: "Bulk reassignment affects multiple analysts' workloads" },
  { pattern: /disable.*feed|disable.*monitor/i, risk: "high" as const, reason: "Disabling feeds/monitors creates intelligence gaps" },
  { pattern: /export.*all|download.*all/i, risk: "medium" as const, reason: "Bulk export may contain sensitive data" },
  { pattern: /change.*role|promote.*admin/i, risk: "high" as const, reason: "Role changes affect system access controls" },
  { pattern: /reset.*password/i, risk: "medium" as const, reason: "Password resets affect user access" },
];

export function evaluateGuardrail(actionDescription: string, roleThreshold?: { bypassBelow: string; requireTypedConfirm: string }): GuardrailCheck {
  for (const rule of HIGH_RISK_ACTIONS) {
    if (rule.pattern.test(actionDescription)) {
      return {
        allowed: rule.risk !== "critical", // critical actions are blocked until confirmed
        requiresConfirmation: true,
        riskLevel: rule.risk,
        reason: rule.reason,
      };
    }
  }

  const baseResult: GuardrailCheck = {
    allowed: true,
    requiresConfirmation: false,
    riskLevel: "low",
    reason: "Standard operation — no guardrail triggered",
  };
  return baseResult;
}

// ─── THRESHOLD CHANGE AUDIT ────────────────────────────────────────────────

export async function logThresholdChange(opts: {
  role: string;
  fieldChanged: string;
  oldValue: string | null;
  newValue: string;
  changedBy: string;
  changedById: string;
}) {
  await rawExecute(
    `INSERT INTO threshold_change_audit (role, field_changed, old_value, new_value, changed_by, changed_by_id, changed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [opts.role, opts.fieldChanged, opts.oldValue, opts.newValue, opts.changedBy, opts.changedById, Date.now()]
  );
}

export async function getThresholdAuditLog(role?: string, limit = 50): Promise<any[]> {
  if (role) {
    return rawQuery(
      `SELECT * FROM threshold_change_audit WHERE role = ? ORDER BY changed_at DESC LIMIT ?`,
      [role, limit]
    ) as Promise<any[]>;
  }
  return rawQuery(
    `SELECT * FROM threshold_change_audit ORDER BY changed_at DESC LIMIT ?`,
    [limit]
  ) as Promise<any[]>;
}

// ─── CUSTOM GUARDRAIL RULES ────────────────────────────────────────────────

export async function getCustomRules(): Promise<any[]> {
  return rawQuery(
    `SELECT * FROM custom_guardrail_rules WHERE enabled = 1 ORDER BY created_at DESC`
  ) as Promise<any[]>;
}

export async function getAllCustomRules(): Promise<any[]> {
  return rawQuery(
    `SELECT * FROM custom_guardrail_rules ORDER BY created_at DESC`
  ) as Promise<any[]>;
}

export async function createCustomRule(opts: {
  pattern: string;
  riskLevel: string;
  reason: string;
  createdBy: string;
}) {
  const now = Date.now();
  await rawExecute(
    `INSERT INTO custom_guardrail_rules (pattern, risk_level, reason, enabled, created_by, created_at, updated_at)
     VALUES (?, ?, ?, 1, ?, ?, ?)`,
    [opts.pattern, opts.riskLevel, opts.reason, opts.createdBy, now, now]
  );
}

export async function updateCustomRule(id: number, opts: {
  pattern?: string;
  riskLevel?: string;
  reason?: string;
  enabled?: boolean;
}) {
  const sets: string[] = [];
  const params: any[] = [];
  if (opts.pattern !== undefined) { sets.push("pattern = ?"); params.push(opts.pattern); }
  if (opts.riskLevel !== undefined) { sets.push("risk_level = ?"); params.push(opts.riskLevel); }
  if (opts.reason !== undefined) { sets.push("reason = ?"); params.push(opts.reason); }
  if (opts.enabled !== undefined) { sets.push("enabled = ?"); params.push(opts.enabled ? 1 : 0); }
  sets.push("updated_at = ?");
  params.push(Date.now());
  params.push(id);
  await rawExecute(
    `UPDATE custom_guardrail_rules SET ${sets.join(", ")} WHERE id = ?`,
    params
  );
}

export async function deleteCustomRule(id: number) {
  await rawExecute(`DELETE FROM custom_guardrail_rules WHERE id = ?`, [id]);
}

// Enhanced evaluateGuardrail that also checks custom rules
export async function evaluateGuardrailWithCustomRules(actionDescription: string): Promise<GuardrailCheck> {
  // First check built-in rules
  for (const rule of HIGH_RISK_ACTIONS) {
    if (rule.pattern.test(actionDescription)) {
      return {
        allowed: rule.risk !== "critical",
        requiresConfirmation: true,
        riskLevel: rule.risk,
        reason: rule.reason,
      };
    }
  }

  // Then check custom rules
  try {
    const customRules = await getCustomRules();
    for (const rule of customRules) {
      try {
        const regex = new RegExp(rule.pattern, "i");
        if (regex.test(actionDescription)) {
          return {
            allowed: rule.risk_level !== "critical",
            requiresConfirmation: true,
            riskLevel: rule.risk_level,
            reason: `[Custom] ${rule.reason}`,
          };
        }
      } catch { /* invalid regex, skip */ }
    }
  } catch { /* table may not exist yet */ }

  return {
    allowed: true,
    requiresConfirmation: false,
    riskLevel: "low",
    reason: "Standard operation — no guardrail triggered",
  };
}

export async function logGuardrailEvent(event: {
  actionType: string;
  actionDescription: string;
  riskLevel: string;
  userId: string;
  userName: string;
  confirmed: boolean;
  blockedReason?: string;
}) {
  await rawExecute(
    `INSERT INTO safety_guardrail_logs (actionType, actionDescription, riskLevel, userId, userName, confirmed, confirmedAt, blockedReason, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      event.actionType,
      event.actionDescription,
      event.riskLevel,
      event.userId,
      event.userName,
      event.confirmed ? 1 : 0,
      event.confirmed ? Date.now() : null,
      event.blockedReason || null,
      Date.now(),
    ]
  );
}

// ─── CANARY MONITORING ──────────────────────────────────────────────────────

export async function createCanaryBaseline(opts: {
  changeDescription: string;
  createdBy: string;
  monitoringHours?: number;
}) {
  const health = await computeHealthScore();
  const baselineMetrics = JSON.stringify({
    composite: health.composite,
    dimensions: health.dimensions.map(d => ({ name: d.name, score: d.score })),
    timestamp: Date.now(),
  });

  const monitoringMs = (opts.monitoringHours || 24) * 3600000;
  const now = Date.now();

  await rawExecute(
    `INSERT INTO canary_baselines (changeDescription, baselineMetrics, status, checkCount, maxChecks, createdBy, createdAt, expiresAt, updatedAt)
     VALUES (?, ?, 'monitoring', 0, ?, ?, ?, ?, ?)`,
    [
      opts.changeDescription,
      baselineMetrics,
      Math.ceil(monitoringMs / 7200000), // check every 2h
      opts.createdBy,
      now,
      now + monitoringMs,
      now,
    ]
  );

  return { baselineMetrics: JSON.parse(baselineMetrics), expiresAt: now + monitoringMs };
}

export async function checkCanaryStatus(canaryId: number) {
  const rows = await rawQuery("SELECT * FROM canary_baselines WHERE id = ?", [canaryId]) as any[];
  const canary = rows[0];
  if (!canary) return null;

  if (canary.status !== "monitoring") return canary;

  // Check if expired
  if (Date.now() > canary.expiresAt) {
    await rawExecute(
      "UPDATE canary_baselines SET status = 'passed', updatedAt = ? WHERE id = ?",
      [Date.now(), canaryId]
    );
    return { ...canary, status: "passed" };
  }

  // Compare current health to baseline
  const currentHealth = await computeHealthScore();
  const baseline = JSON.parse(canary.baselineMetrics);
  const delta = currentHealth.composite - baseline.composite;

  const currentMetrics = JSON.stringify({
    composite: currentHealth.composite,
    dimensions: currentHealth.dimensions.map(d => ({ name: d.name, score: d.score })),
    timestamp: Date.now(),
  });

  const regressionDetected = delta < -2; // >2 point drop = regression
  const newCheckCount = (canary.checkCount || 0) + 1;

  let newStatus = "monitoring";
  let regressionDetails: string | null = null;

  if (regressionDetected) {
    // Check if this is the second consecutive regression
    if (canary.regressionDetected) {
      newStatus = "failed";
      regressionDetails = `Health score dropped from ${baseline.composite} to ${currentHealth.composite} (delta: ${delta.toFixed(1)}). Two consecutive regression checks.`;
    } else {
      regressionDetails = `Warning: Health score dropped from ${baseline.composite} to ${currentHealth.composite} (delta: ${delta.toFixed(1)}). Monitoring continues.`;
    }
  }

  await rawExecute(
    `UPDATE canary_baselines SET currentMetrics = ?, checkCount = ?, regressionDetected = ?, regressionDetails = ?, status = ?, updatedAt = ? WHERE id = ?`,
    [currentMetrics, newCheckCount, regressionDetected ? 1 : 0, regressionDetails, newStatus, Date.now(), canaryId]
  );

  return {
    ...canary,
    currentMetrics,
    checkCount: newCheckCount,
    regressionDetected,
    regressionDetails,
    status: newStatus,
  };
}
