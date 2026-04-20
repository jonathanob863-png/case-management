/**
 * SIEM Security Event Logger
 *
 * Writes structured security events to the `security_events` table.
 * The schema mirrors CEF (Common Event Format) / LEEF field naming so
 * events can be forwarded to external SIEM platforms (Splunk, QRadar,
 * Microsoft Sentinel, Elastic SIEM) via a simple log-shipper or webhook.
 *
 * Event taxonomy (event_type):
 *   auth.login          — successful OAuth login
 *   auth.logout         — user-initiated logout
 *   auth.failure        — failed authentication attempt
 *   auth.session_expired— session token expired / rejected
 *   data.export         — bulk data export (CSV, PDF, etc.)
 *   data.access         — sensitive record viewed
 *   admin.action        — privileged operation performed
 *   sanctions.refresh   — sanctions list refresh cycle
 *   pep.tier_upgrade    — PEP risk tier escalation
 *   pep.rescreen        — automated PEP re-screen completed
 *   mlro.decision       — MLRO sign-off decision recorded
 *   api.error           — unhandled server error (4xx/5xx)
 *   system.startup      — server process started
 *   system.config_change— configuration or schema change
 */

import mysql from "mysql2/promise";
import { ENV } from "./_core/env";
import crypto from "crypto";
import { logger } from "./logger";

export type SecurityEventSeverity = "info" | "low" | "medium" | "high" | "critical";
export type SecurityEventOutcome = "success" | "failure" | "blocked";

export interface SecurityEventPayload {
  event_type: string;
  severity?: SecurityEventSeverity;
  actor_id?: string | null;
  actor_name?: string | null;
  actor_role?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  resource?: string | null;
  action?: string | null;
  outcome?: SecurityEventOutcome;
  details?: Record<string, unknown> | null;
  session_id?: string | null;
}

// ─── Connection pool helper ───────────────────────────────────────────────────
function getConn() {
  return mysql.createConnection(ENV.databaseUrl);
}

// ─── Cor// ─── Core log function ────────────────────────────────────────────────────────
export async function logSecurityEvent(payload: SecurityEventPayload): Promise<void> {
  const request_id = crypto.randomBytes(8).toString("hex");
  try {
    const conn = await getConn();
    const [result] = await conn.execute(
      `INSERT INTO security_events
         (event_type, severity, actor_id, actor_name, actor_role, ip_address, user_agent, resource, action, outcome,
          details, session_id, request_id, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        payload.event_type,
        payload.severity ?? "info",
        payload.actor_id ?? null,
        payload.actor_name ?? null,
        payload.actor_role ?? null,
        payload.ip_address ?? null,
        payload.user_agent ? payload.user_agent.slice(0, 500) : null,
        payload.resource ?? null,
        payload.action ?? null,
        payload.outcome ?? "success",
        payload.details ? JSON.stringify(payload.details) : null,
        payload.session_id ?? null,
        request_id,
      ]
    ) as any;
    await conn.end();

    // Dispatch webhooks for high/critical events (fire-and-forget)
    const severity = payload.severity ?? "info";
    if (["high", "critical", "medium"].includes(severity)) {
      const insertId = (result as any).insertId;
      import("./webhookDispatch").then(({ dispatchWebhooks }) => {
        dispatchWebhooks({
          id: insertId,
          event_type: payload.event_type,
          severity,
          actor_id: payload.actor_id,
          actor_name: payload.actor_name,
          ip_address: payload.ip_address,
          resource: payload.resource,
          action: payload.action,
          outcome: payload.outcome ?? "success",
          details: payload.details,
          occurred_at: new Date(),
        });
      }).catch(() => {});
    }
  } catch (err) {
    // Never let SIEM logging crash the main request path
    logger.error({ err: err }, "[SIEM] Failed to log security event:");
  }
}

// ─── Convenience helpers ──────────────────────────────────────────────────────

/** Log a successful login */
export function logLogin(opts: {
  actor_id: string;
  actor_name: string;
  actor_role?: string;
  ip_address?: string;
  user_agent?: string;
  session_id?: string;
  login_method?: string;
}) {
  return logSecurityEvent({
    event_type: "auth.login",
    severity: "info",
    outcome: "success",
    ...opts,
    action: "User authenticated via OAuth",
    resource: "/api/oauth/callback",
    details: { login_method: opts.login_method ?? "oauth" },
  });
}

/** Log a logout */
export function logLogout(opts: {
  actor_id: string;
  actor_name?: string;
  actor_role?: string;
  ip_address?: string;
  session_id?: string;
}) {
  return logSecurityEvent({
    event_type: "auth.logout",
    severity: "info",
    outcome: "success",
    ...opts,
    action: "User session terminated",
    resource: "/api/trpc/auth.logout",
  });
}

/** Log a failed authentication */
export function logAuthFailure(opts: {
  ip_address?: string;
  user_agent?: string;
  reason?: string;
  resource?: string;
}) {
  return logSecurityEvent({
    event_type: "auth.failure",
    severity: "medium",
    outcome: "failure",
    ...opts,
    action: "Authentication failed",
    details: { reason: opts.reason },
  });
}

/** Log a data export (CSV, PDF, etc.) */
export function logDataExport(opts: {
  actor_id: string;
  actor_name?: string;
  actor_role?: string;
  resource: string;
  record_count?: number;
  export_format?: string;
  ip_address?: string;
}) {
  return logSecurityEvent({
    event_type: "data.export",
    severity: "low",
    outcome: "success",
    ...opts,
    action: `Data exported as ${opts.export_format ?? "unknown"}`,
    details: { record_count: opts.record_count, export_format: opts.export_format },
  });
}

/** Log an MLRO decision */
export function logMlroDecision(opts: {
  actor_id: string;
  actor_name?: string;
  report_id: number;
  decision: string;
  ip_address?: string;
}) {
  return logSecurityEvent({
    event_type: "mlro.decision",
    severity: "medium",
    outcome: "success",
    ...opts,
    action: `MLRO decision: ${opts.decision}`,
    resource: `due_diligence_reports/${opts.report_id}`,
    details: { report_id: opts.report_id, decision: opts.decision },
  });
}

/** Log a sanctions refresh cycle */
export function logSanctionsRefresh(opts: {
  list_name: string;
  status: string;
  records_added: number;
  records_updated: number;
  records_total: number;
  before_count?: number;
  after_count?: number;
}) {
  return logSecurityEvent({
    event_type: "sanctions.refresh",
    severity: opts.status === "failed" ? "high" : "info",
    actor_id: "system",
    actor_name: "Sanctions Refresh Scheduler",
    outcome: opts.status === "failed" ? "failure" : "success",
    action: `Sanctions list refreshed: ${opts.list_name}`,
    resource: "sanctions_entries",
    details: opts,
  });
}

/** Log a PEP tier upgrade */
export function logPepTierUpgrade(opts: {
  pep_id: number;
  pep_name: string;
  previous_risk_level: string;
  new_risk_level: string;
  previous_tier: number;
  new_tier: number;
  risk_score: number;
}) {
  return logSecurityEvent({
    event_type: "pep.tier_upgrade",
    severity: opts.new_risk_level === "critical" ? "critical" : "high",
    actor_id: "system",
    actor_name: "PEP Re-screen Scheduler",
    outcome: "success",
    action: `PEP tier upgraded: ${opts.pep_name} (${opts.previous_risk_level} → ${opts.new_risk_level})`,
    resource: `pep_entities/${opts.pep_id}`,
    details: opts,
  });
}

/** Log a soft-delete (reversible deletion) of a record */
export function logSoftDelete(opts: {
  actor_id: string;
  actor_name?: string;
  actor_role?: string;
  resource: string;   // e.g. "sops/42"
  record_id: number;
  table_name: string;
  ip_address?: string;
}) {
  return logSecurityEvent({
    event_type: "data.soft_delete",
    severity: "low",
    outcome: "success",
    ...opts,
    action: `Soft-deleted ${opts.table_name} record ID ${opts.record_id}`,
    details: { table_name: opts.table_name, record_id: opts.record_id },
  });
}

/** Log a restore (un-delete) of a soft-deleted record */
export function logRestore(opts: {
  actor_id: string;
  actor_name?: string;
  actor_role?: string;
  resource: string;   // e.g. "sops/42"
  record_id: number;
  table_name: string;
  ip_address?: string;
}) {
  return logSecurityEvent({
    event_type: "data.restore",
    severity: "low",
    outcome: "success",
    ...opts,
    action: `Restored soft-deleted ${opts.table_name} record ID ${opts.record_id}`,
    details: { table_name: opts.table_name, record_id: opts.record_id },
  });
}

/** Log an API/server error */
export function logApiError(opts: {
  actor_id?: string;
  actor_name?: string;
  resource?: string;
  error_code?: string | number;
  error_message?: string;
  ip_address?: string;
}) {
  return logSecurityEvent({
    event_type: "api.error",
    severity: "medium",
    outcome: "failure",
    ...opts,
    action: `API error: ${opts.error_code ?? "unknown"}`,
    details: { error_code: opts.error_code, error_message: opts.error_message },
  });
}
