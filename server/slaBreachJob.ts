/**
 * SLA Breach Auto-Escalation Job
 *
 * Runs 3 minutes after server startup, then every 5 minutes.
 * Checks all open (new/notified) subject alerts against their SLA window.
 * Alerts that exceed the SLA are automatically escalated and the case manager is notified.
 *
 * Uses the shared connection pool (rawQuery/rawExecute) for reliability.
 */

import { rawQuery, rawExecute } from "./rawDb";
import { notifyOwner } from "./_core/notification";
import { dispatchComplianceWebhooks } from "./routers/aiTimeline";
import { logger } from "./logger";

const INTERVAL_MS = 5 * 60 * 1000;       // 5 minutes
const STARTUP_DELAY_MS = 3 * 60 * 1000;  // 3 minutes

interface SlaConfig {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

interface OpenAlert {
  id: number;
  subjectName: string;
  incidentCount: number;
  alertLevel: string;
  acknowledged: number;
  createdAt: string;
  incidentIds: string;
}

async function getSlaConfig(): Promise<SlaConfig> {
  try {
    const rows: any[] = await rawQuery(
      `SELECT configJson FROM alert_sla_config ORDER BY id DESC LIMIT 1`
    );
    if (rows.length > 0 && rows[0].configJson) {
      const parsed = JSON.parse(rows[0].configJson);
      return {
        critical: parsed.critical ?? 30,
        high: parsed.high ?? 120,
        medium: parsed.medium ?? 480,
        low: parsed.low ?? 1440,
      };
    }
    return { critical: 30, high: 120, medium: 480, low: 1440 };
  } catch {
    // Table might not exist yet — return defaults
    return { critical: 30, high: 120, medium: 480, low: 1440 };
  }
}

function getSlaMinutesForSeverity(severity: string, config: SlaConfig): number {
  const s = severity?.toLowerCase();
  if (s === "critical" || s === "escalated") return config.critical;
  if (s === "high") return config.high;
  if (s === "medium" || s === "warning") return config.medium;
  if (s === "low") return config.low;
  return config.medium; // default fallback
}

async function runSlaBreachCheck(): Promise<void> {
  try {
    const config = await getSlaConfig();

    // Fetch all open alerts (not yet acknowledged, not already escalated)
    const openAlerts: OpenAlert[] = await rawQuery(
      `SELECT id, subjectName, incidentCount, alertLevel, acknowledged, createdAt, incidentIds
       FROM subject_alerts
       WHERE acknowledged = 0 AND alertLevel != 'escalated'
       ORDER BY createdAt ASC`
    );

    if (openAlerts.length === 0) {
      return; // Nothing to check — silent return
    }

    const now = Date.now();
    let escalatedCount = 0;

    for (const alert of openAlerts) {
      const createdMs = new Date(alert.createdAt).getTime();
      const slaMinutes = getSlaMinutesForSeverity(alert.alertLevel, config);
      const slaMs = slaMinutes * 60 * 1000;
      const deadline = createdMs + slaMs;

      if (now > deadline) {
        // SLA breached — auto-escalate
        await rawExecute(
          `UPDATE subject_alerts
           SET alertLevel = 'escalated', slaBreachedAt = NOW()
           WHERE id = ? AND acknowledged = 0`,
          [alert.id]
        );

        escalatedCount++;
      }
    }

    if (escalatedCount > 0) {
      const msg = `⚠️ **SLA Breach Auto-Escalation**

**${escalatedCount}** alert${escalatedCount > 1 ? "s" : ""} exceeded their SLA response window and have been automatically escalated.

**SLA Configuration:**
- Critical: ${config.critical} min
- High: ${config.high} min
- Medium: ${config.medium} min
- Low: ${config.low} min

Please review the Subject Intelligence → Alerts panel for details.`;

      await notifyOwner({
        title: `Alert SLA Breach: ${escalatedCount} alert${escalatedCount > 1 ? "s" : ""} auto-escalated`,
        content: msg,
      });

      logger.info(`[SLA] Breach check complete — escalated: ${escalatedCount} of ${openAlerts.length} open alerts`);

      // Dispatch compliance webhooks for SLA breach events
      try {
        await dispatchComplianceWebhooks({
          eventType: "sla_breach",
          severity: "high",
          title: `SLA Breach: ${escalatedCount} alert(s) auto-escalated`,
          description: `${escalatedCount} subject alert(s) exceeded their SLA response window and were automatically escalated. SLA config: Critical=${config.critical}min, High=${config.high}min, Medium=${config.medium}min, Low=${config.low}min.`,
          metadata: { escalatedCount, slaConfig: config },
        });
      } catch { /* webhook dispatch should never block main flow */ }
    }
  } catch (err: any) {
    logger.error({ err: err.message }, "[SLA] Breach check error:");
  }
}

let slaIntervalHandle: ReturnType<typeof setInterval> | null = null;
let slaStartupTimeout: ReturnType<typeof setTimeout> | null = null;

export function startSlaBreachJob() {
  slaStartupTimeout = setTimeout(() => {
    runSlaBreachCheck().catch((e: any) => logger.error(e));
  }, STARTUP_DELAY_MS);

  slaIntervalHandle = setInterval(() => {
    runSlaBreachCheck().catch((e: any) => logger.error(e));
  }, INTERVAL_MS);

  logger.info(`[SLA] Breach scanner scheduled — first run in ${STARTUP_DELAY_MS / 60000} min, then every ${INTERVAL_MS / 60000} min`);
}

export function stopSlaBreachJob() {
  if (slaStartupTimeout) { clearTimeout(slaStartupTimeout); slaStartupTimeout = null; }
  if (slaIntervalHandle) { clearInterval(slaIntervalHandle); slaIntervalHandle = null; }
}
