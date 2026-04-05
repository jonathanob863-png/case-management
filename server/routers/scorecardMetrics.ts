import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { TRPCError } from "@trpc/server";

// ─── SCORECARD METRICS ROUTER ────────────────────────────────────────────────
// Calculates cost-per-product, regional breakdown, weekly/monthly targets,
// and QBR metrics from actual case data + analyst hourly rates.

// Regions are now dynamically derived from case data — no hardcoded list

export const scorecardMetricsRouter = router({
  // ─── Weekly scorecard data ─────────────────────────────────────────────────
  weeklyScorecard: protectedProcedure
    .input(z.object({
      weekNumber: z.number().optional(),
      year: z.number().optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const now = new Date();
      const year = input?.year || now.getFullYear();
      // Calculate week number
      const startOfYear = new Date(year, 0, 1);
      const weekNum = input?.weekNumber || Math.ceil(
        ((now.getTime() - startOfYear.getTime()) / 86400000 + startOfYear.getDay() + 1) / 7
      );

      // Get all completed cases with hours and product info for this week
      const cases = await rawQuery(`
        SELECT c.*, ct.name as productName, ct.defaultPhc, ct.reviewPhc,
               COALESCE(c.ahc, 0) as ahc,
               c.region, c.priority,
               YEARWEEK(c.completedDate, 1) as completedWeek,
               YEARWEEK(c.createdAt, 1) as createdWeek,
               DATEDIFF(c.completedDate, c.createdAt) as completionDays
        FROM cases c
        LEFT JOIN case_templates ct ON ct.name = c.template
        WHERE c.tenantId = ?
        ORDER BY c.createdAt DESC
      `, [tid]) as any[];

      // Get analyst hourly rates
      const analysts = await rawQuery(`
        SELECT name, email, region, team, hourlyRate
        FROM team_members WHERE tenantId = ? AND isActive = 1
      `, [tid]) as any[];

      const analystRateMap: Record<string, number> = {};
      for (const a of analysts) {
        analystRateMap[a.name] = a.hourlyRate || 0;
        analystRateMap[a.email] = a.hourlyRate || 0;
      }

      // Get targets (from scorecard_targets table if exists, otherwise defaults)
      let targets: any[] = [];
      try {
        targets = await rawQuery(`SELECT * FROM scorecard_targets WHERE tenantId = ?`, [tid]) as any[];
      } catch { /* table may not exist yet */ }

      // Calculate current week key
      const currentWeekKey = `${year}${String(weekNum).padStart(2, "0")}`;
      const prevWeekKey = `${year}${String(weekNum - 1).padStart(2, "0")}`;

      // Build per-region metrics
      const regionMetrics: Record<string, any> = {};
      const globalMetrics: any = {
        totalProducts: 0,
        byIntel: 0,
        byProtectiveIntel: 0,
        byInvestigations: 0,
        avgCompletionDays: 0,
        allRequestedByIntel: 0,
        allRequestedByProtectiveIntel: 0,
        allRequestedByInvestigations: 0,
        allRequestedInternally: 0,
        avgTimeAllProducts: 0,
        totalMonitoring: 0,
        monitoringByIntel: 0,
        monitoringByProtectiveIntel: 0,
        monitoringByInvestigations: 0,
        customerSatisfaction: 100,
        highPriorityCompleted: 0,
        avgHighPriorityDays: 0,

      };

      // Dynamically extract all unique regions from the case data
      const uniqueRegions = Array.from(new Set(cases.map((c: any) => (c.region || "").toUpperCase()).filter(Boolean)));

      for (const region of uniqueRegions) {
        const regionCases = cases.filter(c => (c.region || "").toUpperCase() === region);
        const completedThisWeek = regionCases.filter(c => c.completedWeek === currentWeekKey && c.status === "completed");
        const completedPrevWeek = regionCases.filter(c => c.completedWeek === prevWeekKey && c.status === "completed");

        // Classify by pillar
        const byIntel = completedThisWeek.filter(c => isPillar(c, "intel"));
        const byPI = completedThisWeek.filter(c => isPillar(c, "protective_intel"));
        const byInv = completedThisWeek.filter(c => isPillar(c, "investigations"));

        // Monitoring services
        const monitoring = completedThisWeek.filter(c => isMonitoring(c));

        // Completion time
        const completionDays = completedThisWeek
          .filter(c => c.completionDays != null && c.completionDays >= 0)
          .map(c => c.completionDays);
        const avgDays = completionDays.length > 0
          ? +(completionDays.reduce((a: number, b: number) => a + b, 0) / completionDays.length).toFixed(2)
          : 0;

        // High priority
        const highPri = completedThisWeek.filter(c => c.priority === "high" || c.priority === "critical");

        // Cost per service calculations
        const costPerService: Record<string, { product: string; type: string; avgAhc: number; avgRate: number; cost: number }> = {};
        for (const c of completedThisWeek) {
          const pName = c.productName || c.template || "Unknown";
          if (!costPerService[pName]) {
            costPerService[pName] = { product: pName, type: getServiceType(pName), avgAhc: 0, avgRate: 0, cost: 0 };
          }
          const rate = analystRateMap[c.analyst] || analystRateMap[c.analystEmail] || 0;
          const ahc = c.ahc || 0;
          costPerService[pName].avgAhc += ahc;
          costPerService[pName].avgRate = rate || costPerService[pName].avgRate;
        }
        // Average out
        for (const key of Object.keys(costPerService)) {
          const count = completedThisWeek.filter(c => (c.productName || c.template) === key).length || 1;
          costPerService[key].avgAhc = +(costPerService[key].avgAhc / count).toFixed(2);
          costPerService[key].cost = +(costPerService[key].avgAhc * costPerService[key].avgRate).toFixed(2);
        }

        const prevTotal = completedPrevWeek.length;
        const currTotal = completedThisWeek.length;

        regionMetrics[region] = {
          region,
          totalProducts: currTotal,
          prevWeekTotal: prevTotal,
          change: prevTotal > 0 ? +((currTotal - prevTotal) / prevTotal * 100).toFixed(0) : 0,
          byIntel: byIntel.length,
          byProtectiveIntel: byPI.length,
          byInvestigations: byInv.length,
          avgCompletionDays: avgDays,
          totalMonitoring: monitoring.length,
          monitoringByIntel: monitoring.filter(c => isPillar(c, "intel")).length,
          monitoringByProtectiveIntel: monitoring.filter(c => isPillar(c, "protective_intel")).length,
          monitoringByInvestigations: monitoring.filter(c => isPillar(c, "investigations")).length,
          customerSatisfaction: 100,
          highPriorityCompleted: highPri.length,
          avgHighPriorityDays: highPri.length > 0
            ? +(highPri.filter(c => c.completionDays >= 0).reduce((a: number, c: any) => a + c.completionDays, 0) / highPri.length).toFixed(2)
            : 0,
          costPerService: Object.values(costPerService),
          // Cost summary
          totalCost: Object.values(costPerService).reduce((a, b) => a + b.cost, 0),
        };

        // Accumulate global
        globalMetrics.totalProducts += currTotal;
        globalMetrics.byIntel += byIntel.length;
        globalMetrics.byProtectiveIntel += byPI.length;
        globalMetrics.byInvestigations += byInv.length;
        globalMetrics.totalMonitoring += monitoring.length;
        globalMetrics.highPriorityCompleted += highPri.length;
      }

      // 4-week average
      const fourWeekCases = cases.filter(c => {
        if (!c.completedWeek) return false;
        const wk = parseInt(c.completedWeek);
        const curr = parseInt(currentWeekKey);
        return wk >= curr - 4 && wk < curr && c.status === "completed";
      });
      const fourWeekAvg = fourWeekCases.length > 0 ? +(fourWeekCases.length / 4).toFixed(0) : 0;

      return {
        weekNumber: weekNum,
        year,
        currentWeekKey,
        global: {
          ...globalMetrics,
          fourWeekAvg,
          change: fourWeekAvg > 0 ? +((globalMetrics.totalProducts - fourWeekAvg) / fourWeekAvg * 100).toFixed(0) : 0,
        },
        regions: regionMetrics,
        targets: targets.reduce((acc: any, t: any) => { acc[t.metricKey] = t; return acc; }, {}),
        costLogic: getCostLogic(),
      };
    }),

  // ─── Monthly QBR metrics ───────────────────────────────────────────────────
  monthlyQbr: protectedProcedure
    .input(z.object({
      month: z.number().min(1).max(12).optional(),
      year: z.number().optional(),
    }).optional())
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const now = new Date();
      const month = input?.month || (now.getMonth() + 1);
      const year = input?.year || now.getFullYear();

      const cases = await rawQuery(`
        SELECT c.*, ct.name as productName, ct.defaultPhc, ct.reviewPhc,
               COALESCE(c.ahc, 0) as ahc, c.region
        FROM cases c
        LEFT JOIN case_templates ct ON ct.name = c.template
        WHERE c.tenantId = ?
          AND MONTH(c.completedDate) = ? AND YEAR(c.completedDate) = ?
          AND c.status = 'completed'
      `, [tid, month, year]) as any[];

      const analysts = await rawQuery(`
        SELECT name, region, team, hourlyRate FROM team_members WHERE tenantId = ? AND isActive = 1
      `, [tid]) as any[];

      const analystRateMap: Record<string, number> = {};
      for (const a of analysts) analystRateMap[a.name] = a.hourlyRate || 0;

      // Product-level breakdown
      const productBreakdown: Record<string, {
        product: string; count: number; totalAhc: number; avgAhc: number;
        avgRate: number; totalCost: number; avgCost: number;
        byRegion: Record<string, { count: number; totalAhc: number; totalCost: number }>;
      }> = {};

      for (const c of cases) {
        const pName = c.productName || c.template || "Unknown";
        if (!productBreakdown[pName]) {
          productBreakdown[pName] = {
            product: pName, count: 0, totalAhc: 0, avgAhc: 0,
            avgRate: 0, totalCost: 0, avgCost: 0,
            byRegion: {},
          };
        }
        const pb = productBreakdown[pName];
        const rate = analystRateMap[c.analyst] || 0;
        const ahc = c.ahc || 0;
        const cost = ahc * rate;

        pb.count++;
        pb.totalAhc += ahc;
        pb.totalCost += cost;
        pb.avgRate = rate || pb.avgRate;

        const region = (c.region || "GLOBAL").toUpperCase();
        if (!pb.byRegion[region]) pb.byRegion[region] = { count: 0, totalAhc: 0, totalCost: 0 };
        pb.byRegion[region].count++;
        pb.byRegion[region].totalAhc += ahc;
        pb.byRegion[region].totalCost += cost;
      }

      for (const key of Object.keys(productBreakdown)) {
        const pb = productBreakdown[key];
        pb.avgAhc = pb.count > 0 ? +(pb.totalAhc / pb.count).toFixed(2) : 0;
        pb.avgCost = pb.count > 0 ? +(pb.totalCost / pb.count).toFixed(2) : 0;
      }

      // Team cost summary
      const teamCosts: Record<string, { team: string; region: string; totalCases: number; totalHours: number; totalCost: number }> = {};
      for (const a of analysts) {
        const teamKey = a.team || a.region || "Default";
        if (!teamCosts[teamKey]) {
          teamCosts[teamKey] = { team: teamKey, region: a.region, totalCases: 0, totalHours: 0, totalCost: 0 };
        }
      }

      return {
        month,
        year,
        totalCasesCompleted: cases.length,
        totalHours: +cases.reduce((a: number, c: any) => a + (c.ahc || 0), 0).toFixed(2),
        totalCost: +cases.reduce((a: number, c: any) => a + ((c.ahc || 0) * (analystRateMap[c.analyst] || 0)), 0).toFixed(2),
        productBreakdown: Object.values(productBreakdown).sort((a, b) => b.totalCost - a.totalCost),
        teamCosts: Object.values(teamCosts),
        regions: Array.from(new Set(cases.map((c: any) => (c.region || "").toUpperCase()).filter(Boolean))).map(r => ({
          region: r,
          totalCases: cases.filter((c: any) => (c.region || "").toUpperCase() === r).length,
          totalHours: +cases.filter((c: any) => (c.region || "").toUpperCase() === r).reduce((a: number, c: any) => a + (c.ahc || 0), 0).toFixed(2),
          totalCost: +cases.filter((c: any) => (c.region || "").toUpperCase() === r).reduce((a: number, c: any) => a + ((c.ahc || 0) * (analystRateMap[c.analyst] || 0)), 0).toFixed(2),
        })),
      };
    }),

  // ─── Save/update targets ───────────────────────────────────────────────────
  saveTargets: protectedProcedure
    .input(z.object({
      targets: z.array(z.object({
        metricKey: z.string(),
        region: z.string().optional(),
        targetValue: z.number(),
        weekNumber: z.number().optional(),
      })),
    }))
    .mutation(async ({ input }) => {
      // Create targets table if not exists
      await rawExecute(`
        CREATE TABLE IF NOT EXISTS scorecard_targets (
          id INT AUTO_INCREMENT PRIMARY KEY,
          tenantId INT DEFAULT 1,
          metricKey VARCHAR(100) NOT NULL,
          region VARCHAR(50),
          targetValue DECIMAL(10,2) NOT NULL,
          weekNumber INT,
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uq_target (tenantId, metricKey, region, weekNumber)
        )
      `);

      for (const t of input.targets) {
        await rawExecute(`
          INSERT INTO scorecard_targets (tenantId, metricKey, region, targetValue, weekNumber)
          VALUES (1, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE targetValue = VALUES(targetValue)
        `, [t.metricKey, t.region || "GLOBAL", t.targetValue, t.weekNumber || 0]);
      }
      return { success: true };
    }),

  // ─── Historical comparison data ───────────────────────────────────────────
  weeklyTrend: protectedProcedure
    .input(z.object({ weeks: z.number().default(12) }).optional())
    .query(async ({ input, ctx }) => {
      const tid = ctx.user?.tenantId ?? 1;
      const weeks = input?.weeks || 12;
      const rows = await rawQuery(`
        SELECT YEARWEEK(completedDate, 1) as weekKey,
               COUNT(*) as totalCompleted,
               SUM(COALESCE(ahc, 0)) as totalHours,
               AVG(DATEDIFF(completedDate, createdAt)) as avgDays,
               region
        FROM cases
        WHERE tenantId = ? AND status = 'completed'
          AND completedDate >= DATE_SUB(NOW(), INTERVAL ? WEEK)
        GROUP BY weekKey, region
        ORDER BY weekKey ASC
      `, [tid, weeks]) as any[];

      return rows;
    }),
});

// ─── Helper functions ────────────────────────────────────────────────────────

function isPillar(c: any, pillar: string): boolean {
  const name = (c.productName || c.template || "").toLowerCase();
  if (pillar === "intel") {
    return name.includes("intel") && !name.includes("protective");
  }
  if (pillar === "protective_intel") {
    return name.includes("protective") || name.includes("pi ");
  }
  if (pillar === "investigations") {
    return name.includes("investigation") || name.includes("orp") || name.includes("vr/ir") || name.includes("doi");
  }
  return false;
}

function isMonitoring(c: any): boolean {
  const name = (c.productName || c.template || "").toLowerCase();
  return name.includes("monitoring") || name.includes("360") || name.includes("ceo daily");
}

function getServiceType(productName: string): string {
  const name = productName.toLowerCase();
  if (name.includes("monitoring") || name.includes("360") || name.includes("ceo daily")) return "Customer";
  return "Service";
}

function getCostLogic(): Record<string, string> {
  return {
    "PT": "All services completed in the Potential Threat template ONLY - average AHC * average analyst rate",
    "PII": "All services completed in ANY PII template - average AHC * average hourly rate (can be multiple PII template types combined)",
    "ORP": "All services completed in the ORP Cadence template ONLY - average AHC * average hourly rate",
    "ORP - Cadence": "All services completed in the ORP Cadence template ONLY - average AHC * average hourly rate",
    "DOI": "All services completed in the Organisations of Interest template ONLY - average AHC * average hourly rate",
    "Online Inv": "All services completed in the Online Investigation template ONLY - average AHC * average hourly rate",
    "360 Mon": "All services with '360' in the title of the template type - total cost of services * the number of supported program members per region",
    "Intel Mon": "All services completed in the Intel Monitoring template ONLY - average AHC * hourly analyst rate",
    "IR": "All services completed in the Video Review / Investigation Report template ONLY - average AHC * average hourly rate",
  };
}
