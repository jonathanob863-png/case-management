import { logger } from "./logger";
import { sql, and, isNull } from "drizzle-orm";

/**
 * Soft-delete helpers for Drizzle ORM.
 *
 * Pattern:
 *  - All tables that support soft-delete have a nullable `deletedAt` timestamp column.
 *  - Soft-deleted rows are excluded from all normal queries via `withoutDeleted(table)`.
 *  - Admins can list, restore, or permanently delete soft-deleted rows.
 */

/**
 * WHERE clause fragment that excludes soft-deleted rows.
 * Usage: .where(and(eq(table.id, id), withoutDeleted(table)))
 */
export function withoutDeleted(table: any) {
  return isNull(table.deletedAt);
}

/**
 * Merge soft-delete exclusion into an existing conditions array.
 * Usage: excludeDeleted(conditions, table) → and(...conditions, isNull(table.deletedAt))
 */
export function excludeDeleted(whereConditions: any[], table: any) {
  return and(...whereConditions, isNull(table.deletedAt));
}

/**
 * WHERE clause fragment that selects ONLY soft-deleted rows.
 * Usage: .where(and(eq(table.tenantId, tid), onlyDeleted(table)))
 */
export function onlyDeleted(table: any) {
  return sql`${table.deletedAt} IS NOT NULL`;
}

/**
 * Soft-delete: stamp `deletedAt` (and `updatedAt` if present) on matching rows.
 * This is reversible — use `restoreDeleted` to undo.
 */
export async function softDelete(db: any, table: any, condition: any) {
  return db.update(table).set({ deletedAt: new Date(), updatedAt: new Date() }).where(condition);
}

/**
 * Restore a soft-deleted row by clearing `deletedAt`.
 */
export async function restoreDeleted(db: any, table: any, condition: any) {
  return db.update(table).set({ deletedAt: null, updatedAt: new Date() }).where(condition);
}

/**
 * Permanently (hard) delete rows. IRREVERSIBLE — admin only.
 */
export async function hardDelete(db: any, table: any, condition: any) {
  logger.warn("[SoftDelete] Hard delete executed — this is irreversible!");
  return db.delete(table).where(condition);
}
