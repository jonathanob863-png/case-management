/**
 * Financial Investigations Audit Trail
 * Immutable log of all actions taken on DD reports, PEP entities,
 * sanctions entries, and screening results.
 *
 * Every write operation in the finInvestigations router should call logAudit().
 */
import mysql from "mysql2/promise";
import { logger } from "./logger";

export type AuditEntityType = "report" | "pep_entity" | "sanctions_entry" | "screening_result";

export interface AuditLogEntry {
  reportId?: number;
  entityType: AuditEntityType;
  entityId?: number;
  action: string;
  actor?: string;
  actorRole?: string;
  oldValue?: Record<string, unknown>;
  newValue?: Record<string, unknown>;
  ipAddress?: string;
  notes?: string;
}

export async function logAudit(entry: AuditLogEntry): Promise<void> {
  try {
    const conn = await mysql.createConnection(process.env.DATABASE_URL!);
    await conn.execute(
      `INSERT INTO fin_inv_audit_log
        (report_id, entity_type, entity_id, action, actor, actor_role, old_value, new_value, ip_address, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        entry.reportId ?? null,
        entry.entityType,
        entry.entityId ?? null,
        entry.action,
        entry.actor ?? null,
        entry.actorRole ?? null,
        entry.oldValue ? JSON.stringify(entry.oldValue) : null,
        entry.newValue ? JSON.stringify(entry.newValue) : null,
        entry.ipAddress ?? null,
        entry.notes ?? null,
      ]
    );
    await conn.end();
  } catch (err) {
    // Audit log failures should never break the main operation
    logger.error({ err: err }, "[FinInvAudit] Failed to write audit log:");
  }
}

export async function getAuditLog(
  reportId?: number,
  entityType?: AuditEntityType,
  limit = 100
): Promise<mysql.RowDataPacket[]> {
  const conn = await mysql.createConnection(process.env.DATABASE_URL!);
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (reportId) { conditions.push("report_id = ?"); params.push(reportId); }
  if (entityType) { conditions.push("entity_type = ?"); params.push(entityType); }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const safeLimit = Number(limit);
  const [rows] = await conn.execute<mysql.RowDataPacket[]>(
    `SELECT * FROM fin_inv_audit_log ${where} ORDER BY created_at DESC LIMIT ${safeLimit}`,
    params
  );
  await conn.end();
  return rows;
}
