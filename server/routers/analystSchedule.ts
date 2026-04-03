/**
 * analystSchedule.ts — tRPC router for analyst working-week pattern management.
 *
 * Work patterns:
 *   mon_fri_5x8  — Mon–Fri, 5 × 8 h
 *   wed_sat_4x10 — Wed–Sat, 4 × 10 h
 *   sun_wed_4x10 — Sun–Wed, 4 × 10 h
 *   split_a      — Work Mon/Tue, off Wed/Thu, work Fri/Sat/Sun
 *   split_b      — Work Wed/Thu/Fri, off Sat/Sun
 *
 * Shift times:
 *   am_7_5   07:00–17:00
 *   am_6_4   06:00–16:00
 *   pm_12_10 12:00–22:00
 *   pm_1_11  13:00–23:00
 */

import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { rawQuery, rawExecute } from "../rawDb.js";

export const WORK_PATTERNS = [
  "mon_fri_5x8",
  "wed_sat_4x10",
  "sun_wed_4x10",
  "split_a",
  "split_b",
] as const;

export const SHIFT_TIMES = ["am_7_5", "am_6_4", "pm_12_10", "pm_1_11"] as const;

export const WORK_PATTERN_LABELS: Record<typeof WORK_PATTERNS[number], string> = {
  mon_fri_5x8:  "Mon–Fri (5 × 8 h)",
  wed_sat_4x10: "Wed–Sat (4 × 10 h)",
  sun_wed_4x10: "Sun–Wed (4 × 10 h)",
  split_a:      "Split A — Mon/Tue + Fri/Sat/Sun",
  split_b:      "Split B — Wed/Thu/Fri",
};

/** Working day indices (0=Sun … 6=Sat) for each pattern */
export const WORK_PATTERN_DAYS: Record<typeof WORK_PATTERNS[number], number[]> = {
  mon_fri_5x8:  [1, 2, 3, 4, 5],
  wed_sat_4x10: [3, 4, 5, 6],
  sun_wed_4x10: [0, 1, 2, 3],
  split_a:      [1, 2, 5, 6, 0],
  split_b:      [3, 4, 5],
};

export const SHIFT_TIME_LABELS: Record<typeof SHIFT_TIMES[number], string> = {
  am_7_5:   "AM — 07:00–17:00",
  am_6_4:   "AM — 06:00–16:00",
  pm_12_10: "PM — 12:00–22:00",
  pm_1_11:  "PM — 13:00–23:00",
};

export const SHIFT_TIME_HOURS: Record<typeof SHIFT_TIMES[number], { start: number; end: number }> = {
  am_7_5:   { start: 7,  end: 17 },
  am_6_4:   { start: 6,  end: 16 },
  pm_12_10: { start: 12, end: 22 },
  pm_1_11:  { start: 13, end: 23 },
};

export const analystScheduleRouter = router({

  /** Dropdown options for the UI */
  getOptions: protectedProcedure.query(() => ({
    workPatterns: WORK_PATTERNS.map(p => ({
      value: p,
      label: WORK_PATTERN_LABELS[p],
      days: WORK_PATTERN_DAYS[p],
    })),
    shiftTimes: SHIFT_TIMES.map(s => ({
      value: s,
      label: SHIFT_TIME_LABELS[s],
      hours: SHIFT_TIME_HOURS[s],
    })),
  })),

  /** All analysts with their current (most recent) schedule */
  listAnalysts: protectedProcedure.query(async () => {
    const analysts = await rawQuery<{
      id: number; name: string | null; email: string | null; openId: string;
    }>(
      `SELECT id, name, email, openId FROM users WHERE role = 'analyst' ORDER BY name ASC`
    );

    const schedules = await rawQuery<{
      userId: number; workPattern: string; shiftTime: string;
      effectiveFrom: string; notes: string | null; id: number;
    }>(
      `SELECT s1.* FROM analyst_schedules s1
       INNER JOIN (SELECT userId, MAX(id) as maxId FROM analyst_schedules GROUP BY userId) s2
       ON s1.userId = s2.userId AND s1.id = s2.maxId`
    );

    const scheduleMap = new Map(schedules.map(s => [s.userId, s]));
    return analysts.map(a => ({ ...a, currentSchedule: scheduleMap.get(a.id) ?? null }));
  }),

  /** Full schedule history for one analyst */
  getHistory: protectedProcedure
    .input(z.object({ userId: z.number().int().positive() }))
    .query(async ({ input }) => {
      return rawQuery<{
        id: number; userId: number; workPattern: string; shiftTime: string;
        effectiveFrom: string; notes: string | null; createdAt: Date;
      }>(
        `SELECT id, userId, workPattern, shiftTime, effectiveFrom, notes, createdAt
         FROM analyst_schedules WHERE userId = ? ORDER BY id DESC`,
        [input.userId]
      );
    }),

  /** Assign / update working-week pattern for an analyst (admin/manager only) */
  setSchedule: protectedProcedure
    .input(z.object({
      userId: z.number().int().positive(),
      workPattern: z.enum(WORK_PATTERNS),
      shiftTime: z.enum(SHIFT_TIMES),
      effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD"),
      notes: z.string().max(512).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const role = (ctx.user as any).role;
      if (role !== "admin" && role !== "manager") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admins and managers only" });
      }
      const [target] = await rawQuery<{ id: number; name: string | null; role: string }>(
        `SELECT id, name, role FROM users WHERE id = ?`, [input.userId]
      );
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      if (target.role !== "analyst") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Target user is not an analyst" });
      }
      await rawExecute(
        `INSERT INTO analyst_schedules (userId, workPattern, shiftTime, effectiveFrom, notes, createdBy)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [input.userId, input.workPattern, input.shiftTime, input.effectiveFrom, input.notes ?? null, ctx.user.id]
      );
      return {
        success: true,
        analystName: target.name,
        workPattern: WORK_PATTERN_LABELS[input.workPattern],
        shiftTime: SHIFT_TIME_LABELS[input.shiftTime],
        effectiveFrom: input.effectiveFrom,
      };
    }),

  /**
   * Check for PTO conflicts before assigning a new schedule.
   * Returns a list of conflict descriptions (empty = no conflicts).
   */
  checkConflicts: protectedProcedure
    .input(z.object({
      userId: z.number().int().positive(),
      workPattern: z.enum(WORK_PATTERNS),
      effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }))
    .query(async ({ input }) => {
      const [userRow] = await rawQuery<{ email: string | null; name: string | null }>(
        `SELECT email, name FROM users WHERE id = ?`, [input.userId]
      );
      if (!userRow) return { conflicts: [], suggestedDate: null };

      const effectiveMs = new Date(input.effectiveFrom).getTime();
      const windowEnd = effectiveMs + 60 * 86400000;
      const workDays = WORK_PATTERN_DAYS[input.workPattern];
      const conflicts: string[] = [];
      // Track the latest PTO end date that overlaps a work day — used to suggest next clear start
      let latestPtoEnd: Date | null = null;

      if (userRow.email) {
        const ptoRows = await rawQuery<{ startDate: Date; endDate: Date; type: string; status: string }>(
          `SELECT startDate, endDate, type, status FROM pto_requests
           WHERE memberEmail = ? AND status IN ('approved','pending')
           AND startDate < ? AND endDate > ?`,
          [userRow.email, windowEnd, effectiveMs]
        );
        for (const pto of ptoRows) {
          const start = new Date(pto.startDate);
          const end = new Date(pto.endDate);
          const cur = new Date(start);
          let hasWorkDayConflict = false;
          while (cur <= end) {
            const dow = cur.getDay();
            if (workDays.includes(dow)) {
              if (!hasWorkDayConflict) {
                const dateStr = cur.toISOString().slice(0, 10);
                conflicts.push(
                  `PTO conflict: ${pto.type} (${pto.status}) on ${dateStr} — this is a scheduled work day for the selected pattern`
                );
                hasWorkDayConflict = true;
              }
              // Track the latest PTO end across all conflicting blocks
              if (!latestPtoEnd || end > latestPtoEnd) latestPtoEnd = end;
            }
            cur.setDate(cur.getDate() + 1);
          }
        }
      }

      // Suggest the first work day after the last conflicting PTO block ends
      let suggestedDate: string | null = null;
      if (conflicts.length > 0 && latestPtoEnd) {
        const candidate = new Date(latestPtoEnd);
        candidate.setDate(candidate.getDate() + 1); // day after PTO ends
        // Advance to the next scheduled work day for this pattern
        for (let i = 0; i < 14; i++) {
          if (workDays.includes(candidate.getDay())) {
            suggestedDate = candidate.toISOString().slice(0, 10);
            break;
          }
          candidate.setDate(candidate.getDate() + 1);
        }
      }

      return { conflicts, suggestedDate };
    }),

  /** Get the current coverage threshold (minimum analysts per day). */
  getCoverageThreshold: protectedProcedure.query(async () => {
    try {
      const [row] = await rawQuery<{ configValue: string }>(
        `SELECT configValue FROM app_config WHERE configKey = 'coverage_threshold' LIMIT 1`
      );
      return { threshold: row ? parseInt(row.configValue, 10) : 2 };
    } catch {
      return { threshold: 2 };
    }
  }),

  /** Set the coverage threshold (admin/manager only). */
  setCoverageThreshold: protectedProcedure
    .input(z.object({ threshold: z.number().int().min(1).max(20) }))
    .mutation(async ({ input, ctx }) => {
      const role = (ctx.user as any).role;
      if (role !== 'admin' && role !== 'manager') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admins and managers only' });
      }
      await rawExecute(
        `INSERT INTO app_config (configKey, configValue, updatedBy)
         VALUES ('coverage_threshold', ?, ?)
         ON DUPLICATE KEY UPDATE configValue = VALUES(configValue), updatedBy = VALUES(updatedBy)`,
        [String(input.threshold), ctx.user.id]
      );
      return { success: true, threshold: input.threshold };
    }),

  /**
   * Bulk import analyst schedules from a validated CSV payload.
   * Each row: analystEmail, workPattern, shiftTime, effectiveFrom, notes?
   */
  bulkImport: protectedProcedure
    .input(z.object({
      rows: z.array(z.object({
        analystEmail: z.string().email(),
        workPattern: z.enum(WORK_PATTERNS),
        shiftTime: z.enum(SHIFT_TIMES),
        effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        notes: z.string().max(512).optional(),
      })).min(1).max(200),
    }))
    .mutation(async ({ input, ctx }) => {
      const role = (ctx.user as any).role;
      if (role !== 'admin' && role !== 'manager') {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'Admins and managers only' });
      }
      const results: { email: string; success: boolean; message: string }[] = [];
      for (const row of input.rows) {
        try {
          const [user] = await rawQuery<{ id: number; role: string }>(
            `SELECT id, role FROM users WHERE email = ? LIMIT 1`,
            [row.analystEmail]
          );
          if (!user) {
            results.push({ email: row.analystEmail, success: false, message: 'User not found' });
            continue;
          }
          if (user.role !== 'analyst') {
            results.push({ email: row.analystEmail, success: false, message: 'User is not an analyst' });
            continue;
          }
          await rawExecute(
            `INSERT INTO analyst_schedules (userId, workPattern, shiftTime, effectiveFrom, notes, createdBy)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [user.id, row.workPattern, row.shiftTime, row.effectiveFrom, row.notes ?? null, ctx.user.id]
          );
          results.push({ email: row.analystEmail, success: true, message: `Assigned ${WORK_PATTERN_LABELS[row.workPattern]}` });
        } catch (err: any) {
          results.push({ email: row.analystEmail, success: false, message: err?.message ?? 'Unknown error' });
        }
      }
      const successCount = results.filter(r => r.success).length;
      return { successCount, failCount: results.length - successCount, results };
    }),

  /** Delete a schedule entry (admin only) */
  deleteEntry: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      if ((ctx.user as any).role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      }
      await rawExecute(`DELETE FROM analyst_schedules WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  /**
   * Weekly coverage summary — for each day of the week, how many analysts are
   * scheduled and which shift windows are covered.
   */
  getCoverageSummary: protectedProcedure.query(async () => {
    const schedules = await rawQuery<{
      userId: number; name: string | null; workPattern: string; shiftTime: string;
    }>(
      `SELECT s.userId, u.name, s.workPattern, s.shiftTime
       FROM analyst_schedules s
       INNER JOIN (SELECT userId, MAX(id) as maxId FROM analyst_schedules GROUP BY userId) latest
       ON s.userId = latest.userId AND s.id = latest.maxId
       INNER JOIN users u ON u.id = s.userId`
    );

    const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const coverage: Record<string, { analysts: string[]; shifts: string[] }> = {};
    for (const d of DAY_NAMES) coverage[d] = { analysts: [], shifts: [] };

    for (const s of schedules) {
      const pattern = s.workPattern as typeof WORK_PATTERNS[number];
      const shift = s.shiftTime as typeof SHIFT_TIMES[number];
      const days = WORK_PATTERN_DAYS[pattern] ?? [];
      for (const dayIdx of days) {
        const d = DAY_NAMES[dayIdx];
        coverage[d].analysts.push(s.name ?? `User ${s.userId}`);
        const lbl = SHIFT_TIME_LABELS[shift];
        if (!coverage[d].shifts.includes(lbl)) coverage[d].shifts.push(lbl);
      }
    }

    return DAY_NAMES.map(d => ({
      day: d,
      count: coverage[d].analysts.length,
      analysts: coverage[d].analysts,
      shifts: coverage[d].shifts,
    }));
  }),
});
