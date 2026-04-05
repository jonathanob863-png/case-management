/**
 * SIEM Security Events Router
 * - Event log query (list, stats, exportCsv)
 * - Webhook management (CRUD + test delivery)
 * - Anomaly detection (brute-force detection, blocked IPs management)
 * - Per-user security history
 */

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { ENV } from "../_core/env";
import crypto from "crypto";

// ─── Webhook delivery helper ──────────────────────────────────────────────────
export async function dispatchWebhooks(event: {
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
}) {
  try {
    const webhooks = await rawQuery(
      `SELECT * FROM siem_webhook_config WHERE enabled = 1
       AND (
         FIELD(min_severity, 'info','low','medium','high','critical') <=
         FIELD(?, 'info','low','medium','high','critical')
       )`,
      [event.severity]
    ) as any[];

    for (const wh of webhooks) {
      // Check event_types filter
      if (wh.event_types) {
        const allowed: string[] = typeof wh.event_types === "string"
          ? JSON.parse(wh.event_types)
          : wh.event_types;
        if (!allowed.includes(event.event_type)) continue;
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
        const res = await fetch(wh.url, { method: "POST", headers, body: payload, signal: AbortSignal.timeout(10000) });
        httpStatus = res.status;
        responseBody = (await res.text()).slice(0, 500);
        status = res.ok ? "delivered" : "failed";
      } catch (err: any) {
        responseBody = err?.message ?? "Network error";
      }

      await rawExecute(
        `INSERT INTO siem_webhook_deliveries
           (webhook_id, security_event_id, status, http_status, response_body, attempt_count, delivered_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [wh.id, event.id, status, httpStatus || null, responseBody, status === "delivered" ? new Date() : null]
      );
    }
  } catch (err) {
    console.error("[SIEM Webhook] Dispatch error:", err);
  }
}

// ─── Anomaly detection: brute-force check ────────────────────────────────────
export async function checkAndBlockBruteForce(ipAddress: string): Promise<boolean> {
  if (!ipAddress || ipAddress === "unknown") return false;
  try {
    // Count auth failures from this IP in the last 15 minutes
    const _rows = await rawQuery(
      `SELECT COUNT(*) as cnt FROM security_events
       WHERE event_type = 'auth.failure'
         AND ip_address = ?
         AND occurred_at >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)`,
      [ipAddress]
    ) as any[];
    const row = _rows[0];

    const failCount = Number(row?.cnt ?? 0);
    if (failCount < 5) return false;

    // Check if already blocked
    const _existingRows = await rawQuery(
      `SELECT id FROM siem_blocked_ips WHERE ip_address = ? AND unblocked_at IS NULL`,
      [ipAddress]
    ) as any[];
    const existing = _existingRows[0];

    if (existing) return true; // already blocked

    // Insert block — expires in 1 hour
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await rawExecute(
      `INSERT INTO siem_blocked_ips (ip_address, reason, failure_count, first_failure_at, last_failure_at, blocked_at, expires_at)
       VALUES (?, 'brute_force', ?, DATE_SUB(NOW(), INTERVAL 15 MINUTE), NOW(), NOW(), ?)
       ON DUPLICATE KEY UPDATE
         failure_count = VALUES(failure_count),
         last_failure_at = NOW(),
         blocked_at = NOW(),
         expires_at = VALUES(expires_at),
         unblocked_at = NULL,
         unblocked_by = NULL`,
      [ipAddress, failCount, expiresAt]
    );

    // Log a blocked security event
    await rawExecute(
      `INSERT INTO security_events
         (event_type, severity, ip_address, action, outcome, details, occurred_at)
       VALUES ('auth.brute_force_blocked', 'critical', ?, ?, 'blocked', ?, NOW())`,
      [
        ipAddress,
        `IP blocked after ${failCount} auth failures in 15 minutes`,
        JSON.stringify({ failure_count: failCount, expires_at: expiresAt }),
      ]
    );

    return true;
  } catch (err) {
    console.error("[SIEM Anomaly] Brute-force check error:", err);
    return false;
  }
}

// ─── Router ───────────────────────────────────────────────────────────────────
export const siemEventsRouter = router({

  // ── Event log ──────────────────────────────────────────────────────────────
  list: protectedProcedure
    .input(z.object({
      limit: z.number().default(100),
      offset: z.number().default(0),
      event_type: z.string().max(1024).optional(),
      severity: z.enum(["info", "low", "medium", "high", "critical"]).optional(),
      outcome: z.enum(["success", "failure", "blocked"]).optional(),
      actor_id: z.string().max(1024).optional(),
      from_date: z.string().max(1024).optional(),
      to_date: z.string().max(1024).optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const conditions: string[] = [];
      const params: (string | number)[] = [];
      if (input?.event_type) { conditions.push("event_type LIKE ?"); params.push(`%${input.event_type}%`); }
      if (input?.severity) { conditions.push("severity = ?"); params.push(input.severity); }
      if (input?.outcome) { conditions.push("outcome = ?"); params.push(input.outcome); }
      if (input?.actor_id) { conditions.push("actor_id = ?"); params.push(input.actor_id); }
      if (input?.from_date) { conditions.push("occurred_at >= ?"); params.push(input.from_date); }
      if (input?.to_date) { conditions.push("occurred_at <= ?"); params.push(input.to_date); }
      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const limit = Math.min(Math.floor(Number(input?.limit ?? 100)), 5000);
      const offset = Math.max(0, Math.floor(Number(input?.offset ?? 0)));
      const rows = await rawQuery(
        `SELECT id, event_type, severity, actor_id, actor_name, actor_role,
                ip_address, resource, action, outcome, details,
                session_id, request_id, occurred_at
         FROM security_events ${where}
         ORDER BY occurred_at DESC LIMIT ${limit} OFFSET ${offset}`,
        params
      ) as any[];
      const _countRows = await rawQuery(
        `SELECT COUNT(*) as total FROM security_events ${where}`, params
      ) as any[];
      const countRow = _countRows[0];
      return { events: rows, total: countRow?.total ?? 0 };
    }),

  stats: protectedProcedure.query(async () => {
    const rows = await rawQuery(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN severity IN ('high','critical') THEN 1 ELSE 0 END) as high_severity,
        SUM(CASE WHEN outcome = 'failure' THEN 1 ELSE 0 END) as failures,
        SUM(CASE WHEN event_type = 'auth.login' THEN 1 ELSE 0 END) as logins,
        SUM(CASE WHEN event_type = 'auth.failure' THEN 1 ELSE 0 END) as auth_failures,
        SUM(CASE WHEN event_type = 'data.export' THEN 1 ELSE 0 END) as exports,
        SUM(CASE WHEN event_type = 'pep.tier_upgrade' THEN 1 ELSE 0 END) as tier_upgrades,
        SUM(CASE WHEN event_type = 'mlro.decision' THEN 1 ELSE 0 END) as mlro_decisions,
        SUM(CASE WHEN occurred_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 ELSE 0 END) as last_24h
      FROM security_events
    `) as any[];
    return rows[0] ?? {};
  }),

  exportCsv: protectedProcedure
    .input(z.object({ limit: z.number().default(5000) }).optional())
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT id, event_type, severity, actor_id, actor_name, actor_role,
                ip_address, resource, action, outcome, details,
                session_id, request_id, occurred_at
         FROM security_events ORDER BY occurred_at DESC LIMIT ${input?.limit ?? 5000}`
      ) as any[];
      const headers = ["ID","Event Type","Severity","Actor ID","Actor Name","Actor Role","IP Address","Resource","Action","Outcome","Details","Session ID","Request ID","Occurred At"];
      const csvRows = (rows as any[]).map((r: any) => [
        r.id, r.event_type, r.severity, r.actor_id ?? "",
        (r.actor_name ?? "").replace(/,/g, ";"), r.actor_role ?? "",
        r.ip_address ?? "", (r.resource ?? "").replace(/,/g, ";"),
        (r.action ?? "").replace(/,/g, ";"), r.outcome,
        r.details ? JSON.stringify(r.details).replace(/,/g, ";") : "",
        r.session_id ?? "", r.request_id ?? "",
        r.occurred_at ? new Date(r.occurred_at).toISOString() : "",
      ].join(","));
      return { csv: [headers.join(","), ...csvRows].join("\n"), count: (rows as any[]).length };
    }),

  // ── Per-user security history ───────────────────────────────────────────────
  userHistory: protectedProcedure
    .input(z.object({ actor_id: z.string().max(1024), limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery(
        `SELECT id, event_type, severity, ip_address, resource, action, outcome, details, occurred_at
         FROM security_events
         WHERE actor_id = ?
         ORDER BY occurred_at DESC LIMIT ?`,
        [input.actor_id, input.limit]
      ) as any[];
      return rows;
    }),
});
