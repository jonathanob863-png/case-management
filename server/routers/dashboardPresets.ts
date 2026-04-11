/**
 * Dashboard Role Presets Router
 * Admins can define default dashboard layouts per role (admin, manager, analyst, user).
 * When a user has no personal layout saved, they inherit their role's preset.
 * Admins can also push a preset to all users of a given role.
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, router } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

// ── Ensure table exists ──────────────────────────────────────────────────────
let _tableReady = false;
async function ensureTable() {
  if (_tableReady) return;
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS dashboard_role_presets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      role VARCHAR(50) NOT NULL UNIQUE,
      layout_json TEXT NOT NULL,
      updated_by VARCHAR(255),
      updated_at BIGINT NOT NULL
    )
  ` as any);
  _tableReady = true;
}

// ── Default presets per role ─────────────────────────────────────────────────
const ANALYST_DEFAULT = [
  { id: "cms", enabled: true, order: 0, size: "md" },
  { id: "cms-analyst", enabled: true, order: 1, size: "md" },
  { id: "monitoring-searches", enabled: true, order: 2, size: "md" },
  { id: "sop-bot", enabled: true, order: 3, size: "md" },
  { id: "razor", enabled: true, order: 4, size: "md" },
  { id: "td-dashboard", enabled: true, order: 5, size: "md" },
  { id: "reports", enabled: true, order: 6, size: "md" },
  { id: "subject-monitoring", enabled: true, order: 7, size: "md" },
];

const MANAGER_DEFAULT = [
  { id: "exec-summary", enabled: true, order: 0, size: "md" },
  { id: "scorecard", enabled: true, order: 1, size: "md" },
  { id: "cms-team", enabled: true, order: 2, size: "md" },
  { id: "cms", enabled: true, order: 3, size: "md" },
  { id: "razor", enabled: true, order: 4, size: "md" },
  { id: "country-risk", enabled: true, order: 5, size: "md" },
  { id: "cms-pto", enabled: true, order: 6, size: "md" },
  { id: "reports", enabled: true, order: 7, size: "md" },
  { id: "iso-audit", enabled: true, order: 8, size: "md" },
  { id: "td-dashboard", enabled: true, order: 9, size: "md" },
];

const ADMIN_DEFAULT = [
  { id: "exec-summary", enabled: true, order: 0, size: "md" },
  { id: "scorecard", enabled: true, order: 1, size: "md" },
  { id: "cms", enabled: true, order: 2, size: "md" },
  { id: "cms-team", enabled: true, order: 3, size: "md" },
  { id: "razor", enabled: true, order: 4, size: "md" },
  { id: "globe-intel", enabled: true, order: 5, size: "md" },
  { id: "country-risk", enabled: true, order: 6, size: "md" },
  { id: "iso-audit", enabled: true, order: 7, size: "md" },
  { id: "reports", enabled: true, order: 8, size: "md" },
  { id: "td-dashboard", enabled: true, order: 9, size: "md" },
  { id: "sop-bot", enabled: true, order: 10, size: "md" },
  { id: "subject-monitoring", enabled: true, order: 11, size: "md" },
];

const ROLE_DEFAULTS: Record<string, any[]> = {
  admin: ADMIN_DEFAULT,
  manager: MANAGER_DEFAULT,
  analyst: ANALYST_DEFAULT,
  user: ANALYST_DEFAULT,
};

export const dashboardPresetsRouter = router({
  /** Get the preset for a specific role (admin only) */
  getPreset: protectedProcedure
    .input(z.object({ role: z.string() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await ensureTable();
      const rows = await rawQuery(
        `SELECT layout_json, updated_by, updated_at FROM dashboard_role_presets WHERE role = ?`,
        [input.role]
      ) as any[];
      if (!rows.length) {
        return {
          layout: ROLE_DEFAULTS[input.role] ?? ANALYST_DEFAULT,
          updatedBy: null,
          updatedAt: null,
          isDefault: true,
        };
      }
      try {
        return {
          layout: JSON.parse(rows[0].layout_json),
          updatedBy: rows[0].updated_by,
          updatedAt: rows[0].updated_at,
          isDefault: false,
        };
      } catch {
        return { layout: ROLE_DEFAULTS[input.role] ?? ANALYST_DEFAULT, updatedBy: null, updatedAt: null, isDefault: true };
      }
    }),

  /** Get all presets (admin only) */
  listPresets: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
    await ensureTable();
    const rows = await rawQuery(
      `SELECT role, layout_json, updated_by, updated_at FROM dashboard_role_presets ORDER BY role`
    ) as any[];
    const presets: Record<string, { layout: any[]; updatedBy: string | null; updatedAt: number | null; isDefault: boolean }> = {};
    for (const role of ["admin", "manager", "analyst", "user"]) {
      const row = rows.find((r: any) => r.role === role);
      if (row) {
        try {
          presets[role] = { layout: JSON.parse(row.layout_json), updatedBy: row.updated_by, updatedAt: row.updated_at, isDefault: false };
        } catch {
          presets[role] = { layout: ROLE_DEFAULTS[role] ?? ANALYST_DEFAULT, updatedBy: null, updatedAt: null, isDefault: true };
        }
      } else {
        presets[role] = { layout: ROLE_DEFAULTS[role] ?? ANALYST_DEFAULT, updatedBy: null, updatedAt: null, isDefault: true };
      }
    }
    return presets;
  }),

  /** Save a preset for a role (admin only) */
  savePreset: protectedProcedure
    .input(z.object({
      role: z.enum(["admin", "manager", "analyst", "user"]),
      layout: z.any(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await ensureTable();
      const now = Date.now();
      const existing = await rawQuery(`SELECT id FROM dashboard_role_presets WHERE role = ?`, [input.role]) as any[];
      if (existing.length) {
        await rawExecute(
          `UPDATE dashboard_role_presets SET layout_json = ?, updated_by = ?, updated_at = ? WHERE role = ?`,
          [JSON.stringify(input.layout), ctx.user.name ?? ctx.user.id, now, input.role]
        );
      } else {
        await rawExecute(
          `INSERT INTO dashboard_role_presets (role, layout_json, updated_by, updated_at) VALUES (?, ?, ?, ?)`,
          [input.role, JSON.stringify(input.layout), ctx.user.name ?? ctx.user.id, now]
        );
      }
      return { success: true };
    }),

  /** Push a preset to all users of a given role (admin only) — overwrites their personal layouts */
  pushToRole: protectedProcedure
    .input(z.object({ role: z.enum(["admin", "manager", "analyst", "user"]) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await ensureTable();
      // Get the preset
      const rows = await rawQuery(`SELECT layout_json FROM dashboard_role_presets WHERE role = ?`, [input.role]) as any[];
      const layoutJson = rows.length ? rows[0].layout_json : JSON.stringify(ROLE_DEFAULTS[input.role] ?? ANALYST_DEFAULT);
      // Get all users with this role
      const users = await rawQuery(`SELECT id FROM users WHERE role = ?`, [input.role]) as any[];
      const now = Date.now();
      let updated = 0;
      for (const u of users) {
        const existing = await rawQuery(`SELECT id FROM razor_dashboard_layouts WHERE user_id = ?`, [u.id]) as any[];
        if (existing.length) {
          await rawExecute(
            `UPDATE razor_dashboard_layouts SET layout_json = ?, updated_at = ? WHERE user_id = ?`,
            [layoutJson, now, u.id]
          );
        } else {
          await rawExecute(
            `INSERT INTO razor_dashboard_layouts (user_id, layout_json, updated_at) VALUES (?, ?, ?)`,
            [u.id, layoutJson, now]
          );
        }
        updated++;
      }
      return { success: true, usersUpdated: updated };
    }),

  /** Reset a preset to the built-in default (admin only) */
  resetPreset: protectedProcedure
    .input(z.object({ role: z.enum(["admin", "manager", "analyst", "user"]) }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      await ensureTable();
      await rawExecute(`DELETE FROM dashboard_role_presets WHERE role = ?`, [input.role]);
      return { success: true };
    }),

  /** Get the effective layout for the current user (checks personal → role preset → built-in default) */
  getEffectiveLayout: protectedProcedure.query(async ({ ctx }) => {
    // 1. Check personal layout
    const personal = await rawQuery(
      `SELECT layout_json FROM razor_dashboard_layouts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1`,
      [ctx.user.id]
    ) as any[];
    if (personal.length) {
      try { return { layout: JSON.parse(personal[0].layout_json), source: "personal" as const }; } catch {}
    }
    // 2. Check role preset
    await ensureTable();
    const role = ctx.user.role ?? "user";
    const preset = await rawQuery(
      `SELECT layout_json FROM dashboard_role_presets WHERE role = ?`,
      [role]
    ) as any[];
    if (preset.length) {
      try { return { layout: JSON.parse(preset[0].layout_json), source: "role_preset" as const }; } catch {}
    }
    // 3. Built-in default
    return { layout: ROLE_DEFAULTS[role] ?? ANALYST_DEFAULT, source: "default" as const };
  }),
});
