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
