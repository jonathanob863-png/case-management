import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import mysql from "mysql2/promise";

async function getRawConn() {
  return mysql.createConnection(process.env.DATABASE_URL!);
}

export const scheduleRouter = router({
  // Get all available months in chronological order
  getMonths: protectedProcedure.query(async () => {
    const conn = await getRawConn();
    try {
      const [rows] = await conn.execute(`
        SELECT month_sheet, MIN(entry_date) as first_date
        FROM schedule_entries
        GROUP BY month_sheet
        ORDER BY first_date ASC
      `) as any[];
      return (rows as any[]).map((r: any) => r.month_sheet as string);
    } finally {
      await conn.end();
    }
  }),

  // Get schedule for a specific month with optional region filter
  getMonthSchedule: protectedProcedure
    .input(z.object({
      monthSheet: z.string().max(1024),
      region: z.string().max(1024).optional(),
    }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        let rows: any[];
        if (input.region && input.region !== 'ALL') {
          [rows] = await conn.execute(`
            SELECT analyst_name, region, products, entry_date, shift
            FROM schedule_entries
            WHERE month_sheet = ? AND region = ?
            ORDER BY region, analyst_name, entry_date
          `, [input.monthSheet, input.region]) as any[];
        } else {
          [rows] = await conn.execute(`
            SELECT analyst_name, region, products, entry_date, shift
            FROM schedule_entries
            WHERE month_sheet = ?
            ORDER BY region, analyst_name, entry_date
          `, [input.monthSheet]) as any[];
        }
        return rows as Array<{
          analyst_name: string;
          region: string;
          products: string | null;
          entry_date: string;
          shift: string;
        }>;
      } finally {
        await conn.end();
      }
    }),

  // Get all holidays
  getHolidays: protectedProcedure.query(async () => {
    const conn = await getRawConn();
    try {
      const [rows] = await conn.execute(`
        SELECT holiday_date, holiday_name, region
        FROM schedule_holidays
        ORDER BY holiday_date
      `) as any[];
      return rows as Array<{
        holiday_date: string;
        holiday_name: string;
        region: string;
      }>;
    } finally {
      await conn.end();
    }
  }),

  // Get today's on-shift analysts
  getTodayShift: protectedProcedure.query(async () => {
    const conn = await getRawConn();
    try {
      const today = new Date().toISOString().split('T')[0];
      const [rows] = await conn.execute(`
        SELECT analyst_name, region, products, shift
        FROM schedule_entries
        WHERE entry_date = ?
        AND shift NOT IN ('OFF', 'PTO', 'LOA', 'Sick', 'Training', 'Holiday')
        ORDER BY region, shift, analyst_name
      `, [today]) as any[];
      return rows as Array<{
        analyst_name: string;
        region: string;
        products: string | null;
        shift: string;
      }>;
    } finally {
      await conn.end();
    }
  }),

  // Get all unique analysts
  getAnalysts: protectedProcedure.query(async () => {
    const conn = await getRawConn();
    try {
      const [rows] = await conn.execute(`
        SELECT DISTINCT analyst_name, region, products
        FROM schedule_entries
        ORDER BY region, analyst_name
      `) as any[];
      return rows as Array<{ analyst_name: string; region: string; products: string | null }>;
    } finally {
      await conn.end();
    }
  }),

  // Sync PTO/LOA/Sick entries from schedule into pto_requests table
  syncPtoFromSchedule: protectedProcedure
    .input(z.object({ monthSheet: z.string().optional() }))
    .mutation(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const params: any[] = [];
        const whereExtra = input.monthSheet ? 'AND month_sheet = ?' : '';
        if (input.monthSheet) params.push(input.monthSheet);

        const [ptoRows] = await conn.execute(`
          SELECT analyst_name, region, entry_date, shift
          FROM schedule_entries
          WHERE shift IN ('PTO', 'LOA', 'Sick') ${whereExtra}
          ORDER BY entry_date
        `, params) as any[];

        let synced = 0;
        let conflicts = 0;
        const conflictList: string[] = [];

        for (const row of ptoRows as any[]) {
          const entryDate = typeof row.entry_date === 'string'
            ? row.entry_date.substring(0, 10)
            : new Date(row.entry_date).toISOString().substring(0, 10);

          const [existing] = await conn.execute(`
            SELECT id FROM pto_requests
            WHERE analyst_name = ? AND start_date <= ? AND end_date >= ?
            LIMIT 1
          `, [row.analyst_name, entryDate, entryDate]) as any[];

          if ((existing as any[]).length > 0) {
            conflicts++;
            conflictList.push(`${row.analyst_name} on ${entryDate} (${row.shift})`);
            continue;
          }

          const leaveType = row.shift === 'PTO' ? 'Annual Leave'
            : row.shift === 'LOA' ? 'Leave of Absence' : 'Sick Leave';

          await conn.execute(`
            INSERT INTO pto_requests (analyst_name, region, start_date, end_date, leave_type, status, notes, created_at)
            VALUES (?, ?, ?, ?, ?, 'approved', 'Synced from schedule', NOW())
          `, [row.analyst_name, row.region, entryDate, entryDate, leaveType]);
          synced++;
        }

        return { synced, conflicts, conflictList, total: (ptoRows as any[]).length };
      } finally {
        await conn.end();
      }
    }),

  // Get coverage stats for a month
  getCoverageStats: protectedProcedure
    .input(z.object({ monthSheet: z.string() }))
    .query(async ({ input, ctx }) => {
      const conn = await getRawConn();
      try {
        const [rows] = await conn.execute(`
          SELECT entry_date, region,
            SUM(CASE WHEN shift NOT IN ('OFF', 'PTO', 'LOA', 'Sick', 'Training', 'Holiday') THEN 1 ELSE 0 END) as on_shift,
            SUM(CASE WHEN shift = 'OFF' THEN 1 ELSE 0 END) as off_count,
            SUM(CASE WHEN shift = 'PTO' THEN 1 ELSE 0 END) as pto_count
          FROM schedule_entries
          WHERE month_sheet = ?
          GROUP BY entry_date, region
          ORDER BY entry_date, region
        `, [input.monthSheet]) as any[];
        return rows as Array<{
          entry_date: string;
          region: string;
          on_shift: number;
          off_count: number;
          pto_count: number;
        }>;
      } finally {
        await conn.end();
      }
    }),
});
