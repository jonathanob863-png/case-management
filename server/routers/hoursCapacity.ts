import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";

// ─── HOURS CAPACITY ROUTER ────────────────────────────────────────────────────
// Manages weekly analyst capacity, PTO/training deductions, and actual hours
// logged against cases. Provides a weekly capacity view for management.

export const hoursCapacityRouter = router({
  // Get capacity for a specific week (all analysts)
  getWeeklyCapacity: protectedProcedure
    .input(z.object({ weekStart: z.string() }))
    .query(async ({ input }) => {
      const db = getDb();
      const [rows] = await (db as any).execute(
        `SELECT ac.*, 
          COALESCE(SUM(ctl.hoursLogged), 0) as actualLoggedHours,
          COUNT(DISTINCT ctl.caseRef) as casesWorked
         FROM analyst_capacity ac
         LEFT JOIN case_time_logs ctl ON ctl.analystName = ac.analystName AND ctl.logDate >= ac.weekStart 
           AND ctl.logDate < DATE_ADD(ac.weekStart, INTERVAL 7 DAY)
         WHERE ac.weekStart = ?
         GROUP BY ac.id
         ORDER BY ac.region, ac.analystName`,
        [input.weekStart]
      ) as [any[], any];
      return rows;
    }),

  // Get all weeks that have capacity data
  getWeeks: protectedProcedure.query(async () => {
    const db = getDb();
    const [rows] = await (db as any).execute(
      `SELECT DISTINCT weekStart FROM analyst_capacity ORDER BY weekStart DESC LIMIT 52`
    ) as [any[], any];
    return rows.map((r: any) => r.weekStart);
  }),

  // Upsert capacity for an analyst for a given week
  upsertCapacity: protectedProcedure
    .input(z.object({
      analystName: z.string(),
      analystEmail: z.string().optional(),
      region: z.string().optional(),
      weekStart: z.string(),
      totalCapacityHours: z.number().default(40),
      ptoHours: z.number().default(0),
      trainingHours: z.number().default(0),
      meetingHours: z.number().default(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const available = input.totalCapacityHours - input.ptoHours - input.trainingHours - input.meetingHours;
      
      // Check if record exists
      const [[existing]] = await (db as any).execute(
        `SELECT id FROM analyst_capacity WHERE analystName = ? AND weekStart = ?`,
        [input.analystName, input.weekStart]
      ) as [any[], any];

      if (existing) {
        await (db as any).execute(
          `UPDATE analyst_capacity SET analystEmail=?, region=?, totalCapacityHours=?, ptoHours=?, trainingHours=?, meetingHours=?, availableHours=?, notes=?, updatedAt=NOW() WHERE id=?`,
          [input.analystEmail || null, input.region || null, input.totalCapacityHours, input.ptoHours, input.trainingHours, input.meetingHours, available, input.notes || null, existing.id]
        );
        return { id: existing.id, action: "updated" };
      } else {
        const [result] = await (db as any).execute(
          `INSERT INTO analyst_capacity (analystName, analystEmail, region, weekStart, totalCapacityHours, ptoHours, trainingHours, meetingHours, availableHours, createdBy) VALUES (?,?,?,?,?,?,?,?,?,?)`,
          [input.analystName, input.analystEmail || null, input.region || null, input.weekStart, input.totalCapacityHours, input.ptoHours, input.trainingHours, input.meetingHours, available, ctx.user.id]
        ) as [any, any];
        return { id: result.insertId, action: "created" };
      }
    }),

  // Bulk import capacity from team members table
  bulkImportFromTeam: protectedProcedure
    .input(z.object({ weekStart: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const [members] = await (db as any).execute(
        `SELECT name, email, region, weeklyCapacityHours FROM team_members WHERE isActive = 1`
      ) as [any[], any];

      let created = 0;
      for (const m of members) {
        const [[existing]] = await (db as any).execute(
          `SELECT id FROM analyst_capacity WHERE analystName = ? AND weekStart = ?`,
          [m.name, input.weekStart]
        ) as [any[], any];
        if (!existing) {
          const cap = m.weeklyCapacityHours || 40;
          await (db as any).execute(
            `INSERT INTO analyst_capacity (analystName, analystEmail, region, weekStart, totalCapacityHours, availableHours, createdBy) VALUES (?,?,?,?,?,?,?)`,
            [m.name, m.email, m.region, input.weekStart, cap, cap, ctx.user.id]
          );
          created++;
        }
      }
      return { created, total: members.length };
    }),

  // Get time logs for a case
  getCaseTimeLogs: protectedProcedure
    .input(z.object({ caseId: z.number() }))
    .query(async ({ input }) => {
      const db = getDb();
      const [rows] = await (db as any).execute(
        `SELECT * FROM case_time_logs WHERE caseId = ? ORDER BY logDate DESC, createdAt DESC`,
        [input.caseId]
      ) as [any[], any];
      return rows;
    }),

  // Log hours against a case
  logHours: protectedProcedure
    .input(z.object({
      caseId: z.number(),
      caseRef: z.string().optional(),
      analystName: z.string(),
      analystEmail: z.string().optional(),
      logDate: z.string(), // YYYY-MM-DD
      hoursLogged: z.number().min(0.25).max(24),
      activityType: z.enum(["research", "writing", "review", "meeting", "admin", "other"]).default("research"),
      description: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = getDb();
      const [result] = await (db as any).execute(
        `INSERT INTO case_time_logs (caseId, caseRef, analystName, analystEmail, logDate, hoursLogged, activityType, description, createdBy) VALUES (?,?,?,?,?,?,?,?,?)`,
        [input.caseId, input.caseRef || null, input.analystName, input.analystEmail || null, input.logDate, input.hoursLogged, input.activityType, input.description || null, ctx.user.id]
      ) as [any, any];

      // Update case AHC
      await (db as any).execute(
        `UPDATE cases SET ahc = (SELECT COALESCE(SUM(hoursLogged),0) FROM case_time_logs WHERE caseId=?) WHERE id=?`,
        [input.caseId, input.caseId]
      );

      // Update analyst capacity logged hours for the week
      const weekStart = getWeekStart(input.logDate);
      await (db as any).execute(
        `UPDATE analyst_capacity SET loggedHours = (
          SELECT COALESCE(SUM(ctl.hoursLogged),0) FROM case_time_logs ctl 
          WHERE ctl.analystName=? AND ctl.logDate >= ? AND ctl.logDate < DATE_ADD(?, INTERVAL 7 DAY)
        ) WHERE analystName=? AND weekStart=?`,
        [input.analystName, weekStart, weekStart, input.analystName, weekStart]
      );

      return { id: result.insertId };
    }),

  // Delete a time log entry
  deleteTimeLog: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const db = getDb();
      const [[log]] = await (db as any).execute(
        `SELECT * FROM case_time_logs WHERE id=?`, [input.id]
      ) as [any[], any];
      if (!log) throw new Error("Time log not found");

      await (db as any).execute(`DELETE FROM case_time_logs WHERE id=?`, [input.id]);

      // Recalculate case AHC
      await (db as any).execute(
        `UPDATE cases SET ahc = (SELECT COALESCE(SUM(hoursLogged),0) FROM case_time_logs WHERE caseId=?) WHERE id=?`,
        [log.caseId, log.caseId]
      );
      return { deleted: true };
    }),

  // Get capacity summary for a date range (for management overview)
  getCapacitySummary: protectedProcedure
    .input(z.object({ fromWeek: z.string(), toWeek: z.string() }))
    .query(async ({ input }) => {
      const db = getDb();
      const [rows] = await (db as any).execute(
        `SELECT 
          ac.weekStart,
          ac.region,
          COUNT(*) as analystCount,
          SUM(ac.availableHours) as totalAvailable,
          SUM(ac.allocatedHours) as totalAllocated,
          SUM(ac.loggedHours) as totalLogged,
          SUM(ac.ptoHours) as totalPto,
          ROUND(AVG(CASE WHEN ac.availableHours > 0 THEN (ac.loggedHours / ac.availableHours) * 100 ELSE 0 END), 1) as utilizationPct
         FROM analyst_capacity ac
         WHERE ac.weekStart >= ? AND ac.weekStart <= ?
         GROUP BY ac.weekStart, ac.region
         ORDER BY ac.weekStart DESC, ac.region`,
        [input.fromWeek, input.toWeek]
      ) as [any[], any];
      return rows;
    }),

  // Get scheduled hours from schedule_entries for a given week (links Hours Capacity to Schedule)
  getScheduledHours: protectedProcedure
    .input(z.object({ weekStart: z.string() }))
    .query(async ({ input }) => {
      const db = getDb();
      // Get all schedule entries within the week window
      const [rows] = await (db as any).execute(
        `SELECT analyst_name, region, shift, entry_date
         FROM schedule_entries
         WHERE entry_date >= ? AND entry_date < DATE_ADD(?, INTERVAL 7 DAY)
         ORDER BY analyst_name, entry_date`,
        [input.weekStart, input.weekStart]
      ) as [any[], any];

      // Parse shift text to hours (e.g. "7am-5pm" = 10h, "9am-5pm" = 8h)
      function parseShiftHours(shift: string): number {
        if (!shift) return 8;
        const m = shift.match(/(\d+)(?:am|pm)?-(\d+)(?:am|pm)?/i);
        if (!m) return 8;
        let [, startH, endH] = m.map(Number);
        // Normalise to 24h: if end <= start, end is PM
        if (endH <= startH) endH += 12;
        return Math.max(endH - startH, 0);
      }

      // Aggregate by analyst
      const byAnalyst: Record<string, { analystName: string; region: string; scheduledDays: number; scheduledHours: number }> = {};
      for (const row of rows) {
        const key = row.analyst_name;
        if (!byAnalyst[key]) {
          byAnalyst[key] = { analystName: row.analyst_name, region: row.region, scheduledDays: 0, scheduledHours: 0 };
        }
        byAnalyst[key].scheduledDays += 1;
        byAnalyst[key].scheduledHours += parseShiftHours(row.shift);
      }
      return Object.values(byAnalyst);
    }),

  // Get analyst utilization for the current week
  getCurrentWeekUtilization: protectedProcedure.query(async () => {
    const db = getDb();
    const weekStart = getWeekStart(new Date().toISOString().slice(0, 10));
    const [rows] = await (db as any).execute(
      `SELECT 
        ac.analystName, ac.region, ac.availableHours,
        COALESCE(SUM(ctl.hoursLogged), 0) as loggedHours,
        COUNT(DISTINCT ctl.caseRef) as activeCases,
        ROUND(CASE WHEN ac.availableHours > 0 THEN (COALESCE(SUM(ctl.hoursLogged),0) / ac.availableHours) * 100 ELSE 0 END, 1) as utilizationPct
       FROM analyst_capacity ac
       LEFT JOIN case_time_logs ctl ON ctl.analystName = ac.analystName 
         AND ctl.logDate >= ac.weekStart AND ctl.logDate < DATE_ADD(ac.weekStart, INTERVAL 7 DAY)
       WHERE ac.weekStart = ?
       GROUP BY ac.id
       ORDER BY utilizationPct DESC`,
      [weekStart]
    ) as [any[], any];
    return { weekStart, analysts: rows };
  }),
});

function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setDate(diff);
  return d.toISOString().slice(0, 10);
}
