/**
 * opsHealthDigest.ts — Ops Health Email Digest
 *
 * Generates and sends a daily or weekly HTML email summarizing:
 * - Composite health score with grade
 * - Top 5 slowest endpoints
 * - Any triggered alerts (slow query + response time)
 * - Slow query count
 *
 * Config stored in ops_health_digest_config table.
 * Sent to the shift handover notify-emails list.
 */
import { logger } from "./logger";
import { rawQuery, rawExecute } from "./rawDb";
import { notifyOwner, notifyTeamEmails } from "./_core/notification";

// ─── Table Setup ──────────────────────────────────────────────────────────────
export async function ensureOpsHealthDigestTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS ops_health_digest_config (
      id INT AUTO_INCREMENT PRIMARY KEY,
      enabled TINYINT(1) DEFAULT 0,
      frequency VARCHAR(20) DEFAULT 'daily',
      last_sent_at BIGINT DEFAULT NULL,
      updated_at BIGINT DEFAULT NULL
    )
  `);
  // Ensure at least one config row
  const rows = await rawQuery<any>("SELECT id FROM ops_health_digest_config LIMIT 1");
  if (rows.length === 0) {
    await rawExecute(
      "INSERT INTO ops_health_digest_config (enabled, frequency, updated_at) VALUES (0, 'daily', ?)",
      [Date.now()]
    );
  }
}

// ─── Config Helpers ───────────────────────────────────────────────────────────
export async function getDigestConfig() {
  await ensureOpsHealthDigestTables();
  const rows = await rawQuery<any>("SELECT * FROM ops_health_digest_config LIMIT 1");
  if (rows.length === 0) return { enabled: false, frequency: "daily" as const, lastSentAt: null };
  const r = rows[0];
  return {
    enabled: r.enabled === 1,
    frequency: (r.frequency ?? "daily") as "daily" | "weekly" | "off",
    lastSentAt: r.last_sent_at ? Number(r.last_sent_at) : null,
  };
}

export async function setDigestConfig(opts: { enabled?: boolean; frequency?: string }) {
  await ensureOpsHealthDigestTables();
  if (opts.enabled !== undefined) {
    await rawExecute("UPDATE ops_health_digest_config SET enabled = ?, updated_at = ?", [opts.enabled ? 1 : 0, Date.now()]);
  }
  if (opts.frequency) {
    await rawExecute("UPDATE ops_health_digest_config SET frequency = ?, updated_at = ?", [opts.frequency, Date.now()]);
  }
}

// ─── Digest Generation ────────────────────────────────────────────────────────
export async function generateOpsHealthDigest(): Promise<{
  html: string;
  subject: string;
  healthScore: number;
  grade: string;
}> {
  // 1. Get health score
  const { getGlobalLatencyStats, getEndpointPercentiles } = await import("./responseTimeTracker.js");
  const { getSlowQueryAlertStatus, getSlowQueryRing } = await import("./rawDb.js");

  const latency = getGlobalLatencyStats();
  const alertStatus = getSlowQueryAlertStatus();
  const slowRing = getSlowQueryRing();
  const topEndpoints = getEndpointPercentiles("p99", 5);

  // Compute health score (same logic as getHealthScore procedure)
  let rtScore = 25;
  if (latency.totalRequests > 0) {
    if (latency.p99 > 5000) rtScore = 0;
    else if (latency.p99 > 2000) rtScore = 5;
    else if (latency.p99 > 1000) rtScore = 12;
    else if (latency.p99 > 500) rtScore = 20;
  }
  const slowCount = slowRing.length;
  let sqScore = 25;
  if (slowCount > 50) sqScore = 0;
  else if (slowCount > 20) sqScore = 5;
  else if (slowCount > 5) sqScore = 12;
  else if (slowCount > 0) sqScore = 20;

  let errScore = 25;
  if (latency.totalRequests > 0) {
    const errRate = latency.errorRate;
    if (errRate > 10) errScore = 0;
    else if (errRate > 5) errScore = 8;
    else if (errRate > 1) errScore = 15;
    else if (errRate > 0) errScore = 22;
  }

  let alertScore = 25;
  if (alertStatus.alertFiring) alertScore = 0;
  else if (alertStatus.inCooldown) alertScore = 15;

  const total = rtScore + sqScore + errScore + alertScore;
  const grade = total >= 90 ? "A" : total >= 75 ? "B" : total >= 60 ? "C" : total >= 40 ? "D" : "F";
  const gradeColor = total >= 90 ? "#22c55e" : total >= 75 ? "#84cc16" : total >= 60 ? "#eab308" : total >= 40 ? "#f97316" : "#ef4444";

  // 2. Build HTML email
  const now = new Date();
  const subject = `Ops Health Digest — Score ${total}/100 (${grade}) — ${now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;

  const endpointRows = topEndpoints
    .map(
      (ep) =>
        `<tr style="border-bottom:1px solid #333">
          <td style="padding:8px 12px;font-family:monospace;font-size:13px;color:#e2e8f0">${ep.method} ${ep.endpoint}</td>
          <td style="padding:8px 12px;text-align:right;color:${ep.p99 > 1000 ? "#ef4444" : ep.p99 > 300 ? "#eab308" : "#22c55e"};font-weight:600">${ep.p99.toFixed(0)}ms</td>
          <td style="padding:8px 12px;text-align:right;color:#94a3b8">${ep.p95.toFixed(0)}ms</td>
          <td style="padding:8px 12px;text-align:right;color:#94a3b8">${ep.totalRequests.toLocaleString()}</td>
        </tr>`
    )
    .join("");

  const alertItems: string[] = [];
  if (alertStatus.alertFiring) alertItems.push("Slow query alert is FIRING");
  if (alertStatus.inCooldown) alertItems.push("Slow query alert in cooldown");
  // Check RT alert
  try {
    const { getRtAlertConfig } = await import("./responseTimeTracker.js");
    const rtAlert = getRtAlertConfig();
    if (rtAlert.alertActive) alertItems.push(`Response time alert ACTIVE (p99 breach ${rtAlert.consecutiveBreaches}/${rtAlert.sustainChecks} checks)`);
  } catch { /* ignore */ }

  const alertSection =
    alertItems.length > 0
      ? `<div style="background:#7f1d1d;border:1px solid #991b1b;border-radius:8px;padding:16px;margin-top:16px">
          <h3 style="color:#fca5a5;margin:0 0 8px 0;font-size:14px">Active Alerts</h3>
          <ul style="margin:0;padding-left:20px;color:#fecaca">${alertItems.map((a) => `<li style="margin-bottom:4px">${a}</li>`).join("")}</ul>
        </div>`
      : `<div style="background:#14532d;border:1px solid #166534;border-radius:8px;padding:16px;margin-top:16px">
          <p style="color:#86efac;margin:0;font-size:14px">No active alerts — all systems nominal.</p>
        </div>`;

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
<div style="max-width:640px;margin:0 auto;padding:32px 16px">
  <!-- Header -->
  <div style="text-align:center;margin-bottom:24px">
    <h1 style="color:#e2e8f0;margin:0;font-size:22px">Operations Health Digest</h1>
    <p style="color:#64748b;margin:4px 0 0 0;font-size:13px">${now.toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" })}</p>
  </div>

  <!-- Health Score Card -->
  <div style="background:#1e293b;border-radius:12px;padding:24px;text-align:center;border:1px solid #334155">
    <div style="font-size:56px;font-weight:900;color:${gradeColor};line-height:1">${total}</div>
    <div style="font-size:14px;color:#94a3b8;margin-top:4px">out of 100</div>
    <div style="display:inline-block;background:${gradeColor}22;color:${gradeColor};padding:4px 16px;border-radius:20px;font-size:18px;font-weight:700;margin-top:12px">Grade ${grade}</div>
    
    <!-- Score Breakdown -->
    <div style="display:flex;justify-content:space-around;margin-top:20px;text-align:center">
      <div>
        <div style="color:#94a3b8;font-size:11px">Response Time</div>
        <div style="color:#e2e8f0;font-size:18px;font-weight:700">${rtScore}/25</div>
      </div>
      <div>
        <div style="color:#94a3b8;font-size:11px">Slow Queries</div>
        <div style="color:#e2e8f0;font-size:18px;font-weight:700">${sqScore}/25</div>
      </div>
      <div>
        <div style="color:#94a3b8;font-size:11px">Error Rate</div>
        <div style="color:#e2e8f0;font-size:18px;font-weight:700">${errScore}/25</div>
      </div>
      <div>
        <div style="color:#94a3b8;font-size:11px">Alert Status</div>
        <div style="color:#e2e8f0;font-size:18px;font-weight:700">${alertScore}/25</div>
      </div>
    </div>
  </div>

  <!-- Key Metrics -->
  <div style="display:flex;gap:12px;margin-top:16px">
    <div style="flex:1;background:#1e293b;border-radius:8px;padding:16px;border:1px solid #334155">
      <div style="color:#94a3b8;font-size:11px">Global p99</div>
      <div style="color:${latency.p99 > 1000 ? "#ef4444" : latency.p99 > 300 ? "#eab308" : "#22c55e"};font-size:24px;font-weight:700">${latency.p99.toFixed(0)}ms</div>
    </div>
    <div style="flex:1;background:#1e293b;border-radius:8px;padding:16px;border:1px solid #334155">
      <div style="color:#94a3b8;font-size:11px">Total Requests</div>
      <div style="color:#e2e8f0;font-size:24px;font-weight:700">${latency.totalRequests.toLocaleString()}</div>
    </div>
    <div style="flex:1;background:#1e293b;border-radius:8px;padding:16px;border:1px solid #334155">
      <div style="color:#94a3b8;font-size:11px">Slow Queries</div>
      <div style="color:${slowCount > 5 ? "#ef4444" : slowCount > 0 ? "#eab308" : "#22c55e"};font-size:24px;font-weight:700">${slowCount}</div>
    </div>
    <div style="flex:1;background:#1e293b;border-radius:8px;padding:16px;border:1px solid #334155">
      <div style="color:#94a3b8;font-size:11px">Error Rate</div>
      <div style="color:${latency.errorRate > 5 ? "#ef4444" : latency.errorRate > 1 ? "#eab308" : "#22c55e"};font-size:24px;font-weight:700">${latency.errorRate.toFixed(1)}%</div>
    </div>
  </div>

  ${alertSection}

  <!-- Top 5 Slowest Endpoints -->
  ${topEndpoints.length > 0 ? `
  <div style="margin-top:24px">
    <h2 style="color:#e2e8f0;font-size:16px;margin:0 0 12px 0">Top 5 Slowest Endpoints</h2>
    <table style="width:100%;border-collapse:collapse;background:#1e293b;border-radius:8px;overflow:hidden;border:1px solid #334155">
      <thead>
        <tr style="border-bottom:2px solid #334155">
          <th style="padding:10px 12px;text-align:left;color:#64748b;font-size:11px;text-transform:uppercase">Endpoint</th>
          <th style="padding:10px 12px;text-align:right;color:#64748b;font-size:11px;text-transform:uppercase">p99</th>
          <th style="padding:10px 12px;text-align:right;color:#64748b;font-size:11px;text-transform:uppercase">p95</th>
          <th style="padding:10px 12px;text-align:right;color:#64748b;font-size:11px;text-transform:uppercase">Requests</th>
        </tr>
      </thead>
      <tbody>${endpointRows}</tbody>
    </table>
  </div>` : ""}

  <!-- Footer -->
  <div style="text-align:center;margin-top:32px;padding-top:16px;border-top:1px solid #334155">
    <p style="color:#475569;font-size:12px;margin:0">TriveraCore Ops Health Digest — Generated automatically</p>
  </div>
</div>
</body>
</html>`;

  return { html, subject, healthScore: total, grade };
}

// ─── Send Digest ──────────────────────────────────────────────────────────────
export async function sendOpsHealthDigest(trigger: "manual" | "scheduled" = "scheduled"): Promise<{
  sent: number;
  healthScore: number;
  grade: string;
}> {
  const { html, subject, healthScore, grade } = await generateOpsHealthDigest();

  // Get notify-emails from shift handover config
  let emails: string[] = [];
  try {
    const configRows = await rawQuery<any>("SELECT notify_emails FROM razor_shift_handover_config LIMIT 1");
    if (configRows.length > 0 && configRows[0].notify_emails) {
      emails = configRows[0].notify_emails.split(",").map((e: string) => e.trim()).filter(Boolean);
    }
  } catch { /* table might not exist yet */ }

  let sent = 0;

  // Always notify owner
  const ownerSent = await notifyOwner({ title: subject, content: html });
  if (ownerSent) sent++;

  // Also send to team emails
  if (emails.length > 0) {
    const teamResult = await notifyTeamEmails(emails, { title: subject, content: html });
    sent += teamResult.sent;
  }

  // Update last sent timestamp
  try {
    await rawExecute("UPDATE ops_health_digest_config SET last_sent_at = ?", [Date.now()]);
  } catch { /* ignore */ }

  logger.info(`[OpsHealthDigest] ${trigger} digest sent — score ${healthScore}/100 (${grade}), ${sent} recipient(s)`);

  return { sent, healthScore, grade };
}

// ─── Scheduled Check ──────────────────────────────────────────────────────────
export async function checkAndSendDigest(): Promise<void> {
  try {
    const config = await getDigestConfig();
    if (!config.enabled || config.frequency === "off") return;

    const now = Date.now();
    const hoursSinceLast = config.lastSentAt ? (now - config.lastSentAt) / (1000 * 60 * 60) : Infinity;

    // Only send at 07:00 UTC
    const currentHour = new Date().getUTCHours();
    const currentMinute = new Date().getUTCMinutes();
    if (currentHour !== 7 || currentMinute !== 0) return;

    if (config.frequency === "daily" && hoursSinceLast < 23) return;
    if (config.frequency === "weekly" && hoursSinceLast < 167) return;

    await sendOpsHealthDigest("scheduled");
  } catch (e: any) {
    logger.error(`[OpsHealthDigest] Scheduler error: ${e?.message}`);
  }
}
