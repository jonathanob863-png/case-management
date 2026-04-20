/**
 * xyOps Webhook Handler
 *
 * Receives webhook callbacks from xyOps when jobs complete, fail, or trigger alerts.
 * Integrates with TriveraCore's notification system to surface job events to admins.
 *
 * Webhook endpoint: POST /api/xyops/webhook
 *
 * xyOps sends these event types:
 *   - job_complete: A job finished successfully
 *   - job_failure: A job failed (non-zero exit code)
 *   - job_timeout: A job exceeded its time limit
 *   - alert_triggered: A custom alert condition was met
 */

import type { Express, Request, Response } from "express";
import { reportJobRun, markJobRunning, getLocalJob } from "./services/xyops.js";
import { notifyOwner } from "./_core/notification.js";
import { rawExecute } from "./rawDb.js";
import { logger } from "./logger";

interface XyOpsWebhookPayload {
  action: "job_start" | "job_complete" | "job_failure" | "job_timeout" | "alert_triggered";
  event?: string;       // event ID (job name)
  job?: string;         // job instance ID
  code?: number;        // exit code
  description?: string; // error message
  elapsed?: number;     // seconds
  perf?: {
    cpu?: { total: number };
    mem?: { max: number };
  };
  alert?: {
    id: string;
    title: string;
    message: string;
    severity: "info" | "warning" | "critical";
  };
}

const XYOPS_WEBHOOK_SECRET = process.env.XYOPS_WEBHOOK_SECRET || "";

export function registerXyOpsWebhook(app: Express): void {
  app.post("/api/xyops/webhook", async (req: Request, res: Response) => {
    try {
      // Verify webhook secret if configured
      if (XYOPS_WEBHOOK_SECRET) {
        const authHeader = req.headers["x-webhook-secret"] || req.headers["authorization"];
        if (authHeader !== XYOPS_WEBHOOK_SECRET && authHeader !== `Bearer ${XYOPS_WEBHOOK_SECRET}`) {
          logger.warn("[xyOps Webhook] Invalid secret — rejecting");
          return res.status(401).json({ error: "Unauthorized" });
        }
      }

      const payload = req.body as XyOpsWebhookPayload;
      const { action, event: eventId, elapsed, code, description } = payload;

      logger.info(`[xyOps Webhook] Received: ${action} for event=${eventId ?? "?"}`);

      switch (action) {
        case "job_start": {
          if (eventId) markJobRunning(eventId);
          break;
        }

        case "job_complete": {
          if (eventId) {
            reportJobRun(eventId, {
              durationMs: (elapsed ?? 0) * 1000,
              success: true,
            });
          }
          break;
        }

        case "job_failure":
        case "job_timeout": {
          const errorMsg = description ?? (action === "job_timeout" ? "Job exceeded time limit" : "Job failed");
          if (eventId) {
            reportJobRun(eventId, {
              durationMs: (elapsed ?? 0) * 1000,
              success: false,
              error: errorMsg,
            });
          }

          // Notify owner of failures
          const jobDef = eventId ? getLocalJob(eventId) : null;
          const title = action === "job_timeout"
            ? `Job Timeout: ${jobDef?.title ?? eventId}`
            : `Job Failed: ${jobDef?.title ?? eventId}`;

          await notifyOwner({
            title,
            content: [
              `**Job:** ${jobDef?.title ?? eventId}`,
              `**Action:** ${action}`,
              `**Exit Code:** ${code ?? "N/A"}`,
              `**Error:** ${errorMsg}`,
              `**Duration:** ${elapsed ? `${elapsed}s` : "N/A"}`,
              `**Category:** ${jobDef?.category ?? "unknown"}`,
            ].join("\n"),
          });

          // Log to SIEM
          try {
            await rawExecute(
              `INSERT INTO siem_events (eventType, severity, source, message, metadata, createdAt)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [
                "job_failure",
                action === "job_timeout" ? "high" : "medium",
                "xyops",
                `${title}: ${errorMsg}`,
                JSON.stringify({ eventId, code, elapsed, action }),
                Date.now(),
              ]
            );
          } catch (e: any) {
            logger.error({ err: e?.message }, "[xyOps Webhook] Failed to log SIEM event:");
          }
          break;
        }

        case "alert_triggered": {
          const alert = payload.alert;
          if (alert) {
            await notifyOwner({
              title: `xyOps Alert: ${alert.title}`,
              content: [
                `**Severity:** ${alert.severity}`,
                `**Message:** ${alert.message}`,
                `**Alert ID:** ${alert.id}`,
              ].join("\n"),
            });

            // Log to SIEM
            try {
              await rawExecute(
                `INSERT INTO siem_events (eventType, severity, source, message, metadata, createdAt)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                  "xyops_alert",
                  alert.severity === "critical" ? "critical" : alert.severity === "warning" ? "high" : "medium",
                  "xyops",
                  `${alert.title}: ${alert.message}`,
                  JSON.stringify(alert),
                  Date.now(),
                ]
              );
            } catch (e: any) {
              logger.error({ err: e?.message }, "[xyOps Webhook] Failed to log SIEM event:");
            }
          }
          break;
        }

        default:
          logger.info(`[xyOps Webhook] Unknown action: ${action}`);
      }

      res.json({ ok: true });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[xyOps Webhook] Error:");
      res.status(500).json({ error: "Internal error" });
    }
  });

  logger.info("[xyOps] Webhook endpoint registered at POST /api/xyops/webhook");
}
