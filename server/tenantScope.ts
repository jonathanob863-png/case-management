/**
 * Tenant Scope Helpers
 * 
 * Provides centralized tenant isolation for database queries.
 * Import these helpers in routers to automatically scope queries by tenantId.
 * 
 * Usage:
 *   import { tenantWhere, tenantInsert } from "../tenantScope";
 *   
 *   // For SELECT queries:
 *   const rows = await rawQuery(`SELECT * FROM cases WHERE ${tenantWhere(ctx)}`, []);
 *   
 *   // For INSERT queries — adds tenantId to the values:
 *   const { cols, placeholders, params } = tenantInsert(ctx, { title: "Test" });
 */

interface CtxWithUser {
  user: {
    tenantId?: number | null;
    [key: string]: any;
  };
}

/**
 * Returns a SQL WHERE clause fragment for tenant isolation.
 * Falls back to tenantId = 1 if the user has no tenantId.
 */
export function tenantWhere(ctx: CtxWithUser, alias?: string): string {
  const prefix = alias ? `${alias}.` : "";
  const tid = ctx.user.tenantId ?? 1;
  return `${prefix}tenantId = ${Number(tid)}`;
}

/**
 * Returns the tenantId value from context, defaulting to 1.
 */
export function getTenantId(ctx: CtxWithUser): number {
  return ctx.user.tenantId ?? 1;
}

/**
 * Appends tenantId to a raw SQL WHERE clause as a parameterised value.
 * Returns { clause, param } to be spread into your query.
 */
export function tenantParam(ctx: CtxWithUser): { clause: string; param: number } {
  return { clause: "tenantId = ?", param: Number(ctx.user.tenantId ?? 1) };
}

/**
 * Wraps a raw SQL query to add tenant filtering.
 * Assumes the table has a `tenantId` column.
 * 
 * Example:
 *   const sql = scopedSelect("SELECT * FROM cases", ctx);
 *   // → "SELECT * FROM cases WHERE tenantId = 1"
 *   
 *   const sql = scopedSelect("SELECT * FROM cases WHERE status = ?", ctx);
 *   // → "SELECT * FROM cases WHERE status = ? AND tenantId = 1"
 */
export function scopedSelect(baseSql: string, ctx: CtxWithUser): string {
  const tid = Number(ctx.user.tenantId ?? 1);
  const upperSql = baseSql.toUpperCase();
  
  if (upperSql.includes("WHERE")) {
    return `${baseSql} AND tenantId = ${tid}`;
  } else if (upperSql.includes("ORDER BY") || upperSql.includes("LIMIT") || upperSql.includes("GROUP BY")) {
    // Insert WHERE before ORDER BY/LIMIT/GROUP BY
    const insertionKeywords = ["ORDER BY", "LIMIT", "GROUP BY"];
    let insertPos = baseSql.length;
    for (const kw of insertionKeywords) {
      const idx = upperSql.indexOf(kw);
      if (idx !== -1 && idx < insertPos) insertPos = idx;
    }
    return `${baseSql.slice(0, insertPos)} WHERE tenantId = ${tid} ${baseSql.slice(insertPos)}`;
  } else {
    return `${baseSql} WHERE tenantId = ${tid}`;
  }
}
