/**
 * SIEM Security Events Router
 * Provides query access to the security_events table for the Security Log viewer.
 */

import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import mysql from "mysql2/promise";
import { ENV } from "../_core/env";

function getConn() {
  return mysql.createConnection(ENV.databaseUrl);
}

export const siemEventsRouter = router({
  // ─── List security events with optional filters ──────────────────────────
  list: protectedProcedure
    .input(z.object({
      limit: z.number().default(100),
      offset: z.number().default(0),
      event_type: z.string().optional(),
      severity: z.enum(["info", "low", "medium", "high", "critical"]).optional(),
      outcome: z.enum(["success", "failure", "blocked"]).optional(),
      actor_id: z.string().optional(),
      from_date: z.string().optional(), // ISO date string
      to_date: z.string().optional(),
    }).optional())
    .query(async ({ input }) => {
      const conn = await getConn();
      const conditions: string[] = [];
      const params: (string | number)[] = [];

      if (input?.event_type) { conditions.push("event_type LIKE ?"); params.push(`%${input.event_type}%`); }
      if (input?.severity) { conditions.push("severity = ?"); params.push(input.severity); }
      if (input?.outcome) { conditions.push("outcome = ?"); params.push(input.outcome); }
      if (input?.actor_id) { conditions.push("actor_id = ?"); params.push(input.actor_id); }
      if (input?.from_date) { conditions.push("occurred_at >= ?"); params.push(input.from_date); }
      if (input?.to_date) { conditions.push("occurred_at <= ?"); params.push(input.to_date); }

      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const limit = input?.limit ?? 100;
      const offset = input?.offset ?? 0;

      const [rows] = await conn.execute(
        `SELECT id, event_type, severity, actor_id, actor_name, actor_role,
                ip_address, resource, action, outcome, details,
                session_id, request_id, occurred_at
         FROM security_events ${where}
         ORDER BY occurred_at DESC
         LIMIT ${limit} OFFSET ${offset}`,
        params
      ) as any;

      const [[countRow]] = await conn.execute(
        `SELECT COUNT(*) as total FROM security_events ${where}`,
        params
      ) as any;

      await conn.end();
      return { events: rows, total: countRow?.total ?? 0 };
    }),

  // ─── Summary stats for the dashboard widget ──────────────────────────────
  stats: protectedProcedure
    .query(async () => {
      const conn = await getConn();
      const [rows] = await conn.execute(`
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
      `) as any;
      await conn.end();
      return rows[0] ?? {};
    }),

  // ─── Export as CEF-compatible CSV ────────────────────────────────────────
  exportCsv: protectedProcedure
    .input(z.object({ limit: z.number().default(5000) }).optional())
    .query(async ({ input }) => {
      const conn = await getConn();
      const [rows] = await conn.execute(
        `SELECT id, event_type, severity, actor_id, actor_name, actor_role,
                ip_address, resource, action, outcome, details,
                session_id, request_id, occurred_at
         FROM security_events ORDER BY occurred_at DESC LIMIT ${input?.limit ?? 5000}`
      ) as any;
      await conn.end();

      const headers = [
        "ID", "Event Type", "Severity", "Actor ID", "Actor Name", "Actor Role",
        "IP Address", "Resource", "Action", "Outcome", "Details",
        "Session ID", "Request ID", "Occurred At"
      ];
      const csvRows = (rows as any[]).map((r: any) => [
        r.id,
        r.event_type,
        r.severity,
        r.actor_id ?? "",
        (r.actor_name ?? "").replace(/,/g, ";"),
        r.actor_role ?? "",
        r.ip_address ?? "",
        (r.resource ?? "").replace(/,/g, ";"),
        (r.action ?? "").replace(/,/g, ";"),
        r.outcome,
        r.details ? JSON.stringify(r.details).replace(/,/g, ";") : "",
        r.session_id ?? "",
        r.request_id ?? "",
        r.occurred_at ? new Date(r.occurred_at).toISOString() : "",
      ].join(","));

      return { csv: [headers.join(","), ...csvRows].join("\n"), count: (rows as any[]).length };
    }),
});
