/**
 * Tenant Scope Helpers
 * Tenant-scoped operations fail closed when no valid tenant is available.
 */
interface CtxWithUser {
  user: { tenantId?: number | null; [key: string]: any };
}
function requireTenantId(ctx: CtxWithUser): number {
  const tenantId = ctx.user?.tenantId;
  if (!Number.isSafeInteger(tenantId) || Number(tenantId) <= 0) {
    throw new Error("A valid tenant context is required.");
  }
  return Number(tenantId);
}
export function tenantWhere(ctx: CtxWithUser, alias?: string): string {
  return (alias ? alias + "." : "") + "tenantId = " + requireTenantId(ctx);
}
export function getTenantId(ctx: CtxWithUser): number {
  return requireTenantId(ctx);
}
export function tenantParam(ctx: CtxWithUser): { clause: string; param: number } {
  return { clause: "tenantId = ?", param: requireTenantId(ctx) };
}
export function scopedSelect(baseSql: string, ctx: CtxWithUser): string {
  const tid = requireTenantId(ctx);
  const upper = baseSql.toUpperCase();
  const keywords = ["GROUP BY", "ORDER BY", "LIMIT"];
  let pos = baseSql.length;
  for (const keyword of keywords) {
    const index = upper.indexOf(keyword);
    if (index !== -1 && index < pos) pos = index;
  }
  const head = baseSql.slice(0, pos).trimEnd();
  const tail = baseSql.slice(pos).trimStart();
  const predicate = upper.slice(0, pos).includes("WHERE") ? " AND tenantId = " + tid : " WHERE tenantId = " + tid;
  return (head + predicate + (tail ? " " + tail : "")).trim();
}
