/**
 * healthAlerting.ts — Proactive health check alerting
 *
 * Runs health checks on a configurable interval (default: 5 minutes).
 * Tracks the previous status of each check and fires notifyOwner()
 * when any check transitions from "ok" to "error" or "warn".
 * Includes a cooldown period (default: 30 minutes) to prevent alert storms.
 *
 * Also notifies on recovery (error/warn → ok) so the owner knows when
 * issues are resolved.
 */

import { notifyOwner } from "./_core/notification";
import { runHealthChecks, type HealthCheck } from "./health";
import { logger, healthLog } from "./logger";

// ─── Configuration ───────────────────────────────────────────────────────────

const CHECK_INTERVAL_MS = parseInt(process.env.HEALTH_CHECK_INTERVAL_MS || "300000", 10); // 5 min
const ALERT_COOLDOWN_MS = parseInt(process.env.HEALTH_ALERT_COOLDOWN_MS || "1800000", 10); // 30 min

// ─── State tracking ──────────────────────────────────────────────────────────

export interface CheckState {
  status: "ok" | "warn" | "error";
  lastAlertedAt: number | null; // epoch ms of last alert sent for this check
  message?: string;
}

// In-memory state — resets on server restart (by design: first run after restart
// establishes baseline without firing alerts)
const previousState = new Map<string, CheckState>();

let intervalHandle: ReturnType<typeof setInterval> | null = null;
let isFirstRun = true;

// ─── Alert logic ─────────────────────────────────────────────────────────────

function shouldAlert(checkName: string, newStatus: string, now: number): boolean {
  const prev = previousState.get(checkName);
  if (!prev) return false; // First observation — establish baseline, don't alert

  // Only alert on transitions
  if (prev.status === newStatus) return false;

  // Check cooldown
  if (prev.lastAlertedAt && (now - prev.lastAlertedAt) < ALERT_COOLDOWN_MS) return false;

  return true;
}

function formatCheckDetail(check: HealthCheck): string {
  const parts: string[] = [];
  if (check.message) parts.push(`Message: ${check.message}`);
  if (check.duration_ms !== undefined) parts.push(`Response time: ${check.duration_ms}ms`);
  if (check.detail) {
    for (const [key, value] of Object.entries(check.detail)) {
      parts.push(`${key.replace(/_/g, " ")}: ${value}`);
    }
  }
  return parts.length > 0 ? "\n" + parts.map(p => `  • ${p}`).join("\n") : "";
}

async function processCheckResults(checks: HealthCheck[]): Promise<void> {
  const now = Date.now();
  const degraded: HealthCheck[] = [];
  const recovered: HealthCheck[] = [];

  for (const check of checks) {
    const prev = previousState.get(check.name);

    if (shouldAlert(check.name, check.status, now)) {
      const wasOk = prev?.status === "ok";
      const isNowOk = check.status === "ok";

      if (wasOk && !isNowOk) {
        // Degradation: ok → warn/error
        degraded.push(check);
      } else if (!wasOk && isNowOk) {
        // Recovery: warn/error → ok
        recovered.push(check);
      } else if (prev?.status === "warn" && check.status === "error") {
        // Escalation: warn → error
        degraded.push(check);
      }
    }

    // Update state
    const alertFired = degraded.includes(check) || recovered.includes(check);
    previousState.set(check.name, {
      status: check.status,
      lastAlertedAt: alertFired ? now : (prev?.lastAlertedAt ?? null),
      message: check.message,
    });
  }

  // Send consolidated degradation alert
  if (degraded.length > 0) {
    const checkList = degraded
      .map(c => {
        const prev = previousState.get(c.name);
        return `[${c.status.toUpperCase()}] ${c.name}${formatCheckDetail(c)}`;
      })
      .join("\n\n");

    const title = degraded.length === 1
      ? `Health Alert: ${degraded[0].name} is ${degraded[0].status}`
      : `Health Alert: ${degraded.length} checks degraded`;

    await notifyOwner({
      title,
      content:
        `${degraded.length} health check(s) have degraded:\n\n` +
        `${checkList}\n\n` +
        `Timestamp: ${new Date().toISOString()}\n` +
        `Next check in: ${Math.round(CHECK_INTERVAL_MS / 60000)} minutes\n` +
        `Alert cooldown: ${Math.round(ALERT_COOLDOWN_MS / 60000)} minutes`,
    });

    healthLog.warn(
      `[HealthAlerting] DEGRADATION ALERT sent for: ${degraded.map(c => c.name).join(", ")}`
    );
  }

  // Send consolidated recovery alert
  if (recovered.length > 0) {
    const checkList = recovered.map(c => `[OK] ${c.name}`).join("\n");

    await notifyOwner({
      title: recovered.length === 1
        ? `Health Recovered: ${recovered[0].name} is OK`
        : `Health Recovered: ${recovered.length} checks restored`,
      content:
        `${recovered.length} health check(s) have recovered:\n\n` +
        `${checkList}\n\n` +
        `Timestamp: ${new Date().toISOString()}`,
    });

    healthLog.info(
      `[HealthAlerting] RECOVERY ALERT sent for: ${recovered.map(c => c.name).join(", ")}`
    );
  }
}

// ─── Polling loop ────────────────────────────────────────────────────────────

async function runAlertingCycle(): Promise<void> {
  try {
    const checks = await runHealthChecks();

    if (isFirstRun) {
      // First run: establish baseline without alerting
      for (const check of checks) {
        previousState.set(check.name, {
          status: check.status,
          lastAlertedAt: null,
          message: check.message,
        });
      }
      const okCount = checks.filter(c => c.status === "ok").length;
      const warnCount = checks.filter(c => c.status === "warn").length;
      const errCount = checks.filter(c => c.status === "error").length;
      healthLog.info(
        `[HealthAlerting] Baseline established — ${checks.length} checks: ` +
        `${okCount} ok, ${warnCount} warn, ${errCount} error. ` +
        `Polling every ${Math.round(CHECK_INTERVAL_MS / 60000)}m, cooldown ${Math.round(ALERT_COOLDOWN_MS / 60000)}m.`
      );
      isFirstRun = false;
      return;
    }

    await processCheckResults(checks);
  } catch (error) {
    healthLog.error({ err: error }, "[HealthAlerting] Cycle failed:");
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Start the health alerting background loop.
 * Safe to call multiple times — subsequent calls are no-ops.
 */
export function startHealthAlerting(): void {
  if (intervalHandle) {
    healthLog.info("[HealthAlerting] Already running, skipping duplicate start.");
    return;
  }

  healthLog.info(`[HealthAlerting] Starting background health monitoring (interval: ${CHECK_INTERVAL_MS}ms)`);

  // Run first cycle after a short delay to let the server fully boot
  setTimeout(() => {
    runAlertingCycle();
    intervalHandle = setInterval(runAlertingCycle, CHECK_INTERVAL_MS);
  }, 10000); // 10s delay after server start
}

/**
 * Stop the health alerting background loop.
 */
export function stopHealthAlerting(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    healthLog.info("[HealthAlerting] Stopped.");
  }
}

/**
 * Get the current state of all tracked checks (for debugging/testing).
 */
export function getAlertingState(): Map<string, CheckState> {
  return new Map(previousState);
}

/**
 * Reset alerting state (for testing).
 */
export function resetAlertingState(): void {
  previousState.clear();
  isFirstRun = true;
}

/**
 * Manually trigger one alerting cycle (for testing or on-demand checks).
 */
export async function triggerAlertingCycle(): Promise<void> {
  await runAlertingCycle();
}
