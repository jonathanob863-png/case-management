import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";

export const scheduleRouter = router({
  // Get all available months in chronological order
  getMonths: protectedProcedure.query(async ({ ctx }) => {
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery(`
      SELECT month_sheet, MIN(entry_date) as first_date
      FROM schedule_entries
      WHERE tenant_id = ?
      GROUP BY month_sheet
      ORDER BY first_date ASC
    `, [tid]);
    return (rows as any[]).map((r: any) => r.month_sheet as string);
  }),

  // Get schedule for a specific month with optional region filter
  getMonthSchedule: protectedProcedure
    .input(z.object({
      monthSheet: z.string().max(1024),
      region: z.string().max(1024).optional(),
    }))
    .query(async ({ input, ctx }) => {
      const tid = ctx.user.tenantId ?? 1;
      const params: any[] = [input.monthSheet, tid];
      let regionFilter = '';
      if (input.region && input.region !== 'ALL') {
        regionFilter = ' AND region = ?';
        params.push(input.region);
      }
      const rows = await rawQuery(`
        SELECT analyst_name, region, products, entry_date, shift
        FROM schedule_entries
        WHERE month_sheet = ? AND tenant_id = ?${regionFilter}
        ORDER BY region, analyst_name, entry_date
      `, params);
      return rows as Array<{
        analyst_name: string;
        region: string;
        products: string | null;
        entry_date: string;
        shift: string;
      }>;
    }),

  // Get all holidays
  getHolidays: protectedProcedure.query(async ({ ctx }) => {
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery(`
      SELECT holiday_date, holiday_name, region
      FROM schedule_holidays
      WHERE tenant_id = ?
      ORDER BY holiday_date
    `, [tid]);
    return rows as Array<{
      holiday_date: string;
      holiday_name: string;
      region: string;
    }>;
  }),

  // Get today's on-shift analysts
  getTodayShift: protectedProcedure.query(async ({ ctx }) => {
    const tid = ctx.user.tenantId ?? 1;
    const today = new Date().toISOString().split('T')[0];
    const rows = await rawQuery(`
      SELECT analyst_name, region, products, shift
      FROM schedule_entries
      WHERE entry_date = ? AND tenant_id = ?
      AND shift NOT IN ('OFF', 'PTO', 'LOA', 'Sick', 'Training', 'Holiday')
      ORDER BY region, shift, analyst_name
    `, [today, tid]);
    return rows as Array<{
      analyst_name: string;
      region: string;
      products: string | null;
      shift: string;
    }>;
  }),

  // Get all unique analysts
  getAnalysts: protectedProcedure.query(async ({ ctx }) => {
    const tid = ctx.user.tenantId ?? 1;
    const rows = await rawQuery(`
      SELECT DISTINCT analyst_name, region, products
      FROM schedule_entries
      WHERE tenant_id = ?
      ORDER BY region, analyst_name
    `, [tid]);
    return rows as Array<{ analyst_name: string; region: string; products: string | null }>;
  }),

  // Sync PTO/LOA/Sick entries from schedule into pto_requests table
  syncPtoFromSchedule: protectedProcedure
    .input(z.object({ monthSheet: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const tid = ctx.user.tenantId ?? 1;
      const params: any[] = [tid];
      const whereExtra = input.monthSheet ? 'AND month_sheet = ?' : '';
      if (input.monthSheet) params.push(input.monthSheet);

      const ptoRows = await rawQuery(`
        SELECT analyst_name, region, entry_date, shift
        FROM schedule_entries
        WHERE tenant_id = ? AND shift IN ('PTO', 'LOA', 'Sick') ${whereExtra}
        ORDER BY entry_date
      `, params);

      let synced = 0;
      let conflicts = 0;
      const conflictList: string[] = [];

      for (const row of ptoRows as any[]) {
        const entryDate = typeof row.entry_date === 'string'
          ? row.entry_date.substring(0, 10)
          : new Date(row.entry_date).toISOString().substring(0, 10);

        const existing = await rawQuery(`
          SELECT id FROM pto_requests
          WHERE analyst_name = ? AND start_date <= ? AND end_date >= ?
          LIMIT 1
        `, [row.analyst_name, entryDate, entryDate]);

        if ((existing as any[]).length > 0) {
          conflicts++;
          conflictList.push(`${row.analyst_name} on ${entryDate} (${row.shift})`);
          continue;
        }

        const leaveType = row.shift === 'PTO' ? 'Annual Leave'
          : row.shift === 'LOA' ? 'Leave of Absence' : 'Sick Leave';

        await rawExecute(`
          INSERT INTO pto_requests (analyst_name, region, start_date, end_date, leave_type, status, notes, created_at)
          VALUES (?, ?, ?, ?, ?, 'approved', 'Synced from schedule', NOW())
        `, [row.analyst_name, row.region, entryDate, entryDate, leaveType]);
        synced++;
      }

      return { synced, conflicts, conflictList, total: (ptoRows as any[]).length };
    }),

  // Get coverage stats for a month
  getCoverageStats: protectedProcedure
    .input(z.object({ monthSheet: z.string() }))
    .query(async ({ input, ctx }) => {
      const tid = ctx.user.tenantId ?? 1;
      const rows = await rawQuery(`
        SELECT entry_date, region,
          SUM(CASE WHEN shift NOT IN ('OFF', 'PTO', 'LOA', 'Sick', 'Training', 'Holiday') THEN 1 ELSE 0 END) as on_shift,
          SUM(CASE WHEN shift = 'OFF' THEN 1 ELSE 0 END) as off_count,
          SUM(CASE WHEN shift = 'PTO' THEN 1 ELSE 0 END) as pto_count
        FROM schedule_entries
        WHERE month_sheet = ? AND tenant_id = ?
        GROUP BY entry_date, region
        ORDER BY entry_date, region
      `, [input.monthSheet, tid]);
      return rows as Array<{
        entry_date: string;
        region: string;
        on_shift: number;
        off_count: number;
        pto_count: number;
      }>;
    }),
});
