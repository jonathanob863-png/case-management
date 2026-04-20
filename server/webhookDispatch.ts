/**
 * SIEM Webhook Dispatcher
 * Sends security events to configured webhook endpoints.
 * Extracted to avoid circular imports between siemLogger ↔ siemEventsRouter.
 */

import mysql from "mysql2/promise";
import { ENV } from "./_core/env";
import crypto from "crypto";
import { logger } from "./logger";

function getConn() {
  return mysql.createConnection(ENV.databaseUrl);
}

export interface WebhookEventPayload {
  id: number;
  event_type: string;
  severity: string;
  actor_id?: string | null;
  actor_name?: string | null;
  ip_address?: string | null;
  resource?: string | null;
  action?: string | null;
  outcome: string;
  details?: any;
  occurred_at?: Date | string;
}

export async function dispatchWebhooks(event: WebhookEventPayload): Promise<void> {
  let conn: mysql.Connection | null = null;
  try {
    conn = await getConn();

    // Fetch enabled webhooks whose min_severity is <= this event's severity
    const severityOrder = ["info", "low", "medium", "high", "critical"];
    const eventSevIdx = severityOrder.indexOf(event.severity);

    const [webhooks] = await conn.execute(
      `SELECT * FROM siem_webhook_config WHERE enabled = 1`
    ) as any;

    for (const wh of webhooks as any[]) {
      // Check min_severity threshold
      const whSevIdx = severityOrder.indexOf(wh.min_severity);
      if (eventSevIdx < whSevIdx) continue;

      // Check event_types filter
      if (wh.event_types) {
        const allowed: string[] = typeof wh.event_types === "string"
          ? JSON.parse(wh.event_types)
          : wh.event_types;
        if (allowed.length > 0 && !allowed.includes(event.event_type)) continue;
      }

      const payload = JSON.stringify({
        id: event.id,
        event_type: event.event_type,
        severity: event.severity,
        actor_id: event.actor_id,
        actor_name: event.actor_name,
        ip_address: event.ip_address,
        resource: event.resource,
        action: event.action,
        outcome: event.outcome,
        details: event.details,
        occurred_at: event.occurred_at,
        source: "triveracore-siem",
      });

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "User-Agent": "TriveraCore-SIEM/1.0",
      };

      if (wh.secret) {
        const sig = crypto.createHmac("sha256", wh.secret).update(payload).digest("hex");
        headers["X-SIEM-Signature"] = `sha256=${sig}`;
      }

      let httpStatus = 0;
      let responseBody = "";
      let status = "failed";

      try {
        const res = await fetch(wh.url, {
          method: "POST",
          headers,
          body: payload,
          signal: AbortSignal.timeout(10000),
        });
        httpStatus = res.status;
        responseBody = (await res.text()).slice(0, 500);
        status = res.ok ? "delivered" : "failed";
      } catch (err: any) {
        responseBody = err?.message ?? "Network error";
      }

      await conn.execute(
        `INSERT INTO siem_webhook_deliveries
           (webhook_id, security_event_id, status, http_status, response_body, attempt_count, delivered_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [wh.id, event.id, status, httpStatus || null, responseBody, status === "delivered" ? new Date() : null]
      );
    }
  } catch (err) {
    logger.error({ err: err }, "[SIEM Webhook] Dispatch error:");
  } finally {
    if (conn) await conn.end().catch(() => {});
  }
}
