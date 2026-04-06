import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { rawQuery, rawExecute, rawQueryScoped, rawExecuteScoped } from "../rawDb";

// Admin guard
const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
  return next({ ctx });
});

export const teamAnalyticsRouter = router({
  // Get all team members with analytics
  list: adminProcedure
    .input(z.object({
      department: z.string().optional(),
      region: z.string().optional(),
      status: z.enum(["active", "exited", "all"]).default("all"),
    }).optional())
    .query(async ({ ctx, input }) => {
      let sql = "SELECT * FROM team_analytics WHERE tenantId = ?";
      const params: any[] = [ctx.user!.tenantId ?? 1];
      if (input?.department) { sql += " AND department = ?"; params.push(input.department); }
      if (input?.region) { sql += " AND region = ?"; params.push(input.region); }
      if (input?.status === "active") { sql += " AND isActive = 1"; }
      if (input?.status === "exited") { sql += " AND isActive = 0"; }
      sql += " ORDER BY name ASC";
      return rawQuery(sql, params);
    }),

  // Dashboard aggregate stats
  dashboardStats: adminProcedure.query(async ({ ctx }) => {
    const tid = ctx.user!.tenantId ?? 1;
    const [total] = await rawQueryScoped("SELECT COUNT(*) as cnt FROM team_analytics", [], tid);
    const [active] = await rawQueryScoped("SELECT COUNT(*) as cnt FROM team_analytics WHERE isActive = 1", [], tid);
    const [exited] = await rawQueryScoped("SELECT COUNT(*) as cnt FROM team_analytics WHERE isActive = 0", [], tid);
    const [avgSat] = await rawQueryScoped("SELECT AVG(satisfactionScore) as avg FROM team_analytics WHERE isActive = 1", [], tid);
    const [avgPerf] = await rawQueryScoped("SELECT AVG(performanceScore) as avg FROM team_analytics WHERE isActive = 1", [], tid);
    const [avgEng] = await rawQueryScoped("SELECT AVG(engagementScore) as avg FROM team_analytics WHERE isActive = 1", [], tid);
    const [avgTenure] = await rawQueryScoped("SELECT AVG(tenure) as avg FROM team_analytics WHERE isActive = 1", [], tid);
    const [highRisk] = await rawQueryScoped("SELECT COUNT(*) as cnt FROM team_analytics WHERE attritionRisk = 'High' AND isActive = 1", [], tid);
    
    return {
      totalEmployees: Number(total?.cnt || 0),
      activeEmployees: Number(active?.cnt || 0),
      exitedEmployees: Number(exited?.cnt || 0),
      avgSatisfaction: Number(Number(avgSat?.avg || 0).toFixed(1)),
      avgPerformance: Number(Number(avgPerf?.avg || 0).toFixed(1)),
      avgEngagement: Number(Number(avgEng?.avg || 0).toFixed(1)),
      avgTenure: Number(Number(avgTenure?.avg || 0).toFixed(1)),
      highRiskCount: Number(highRisk?.cnt || 0),
      retentionRate: Number(active?.cnt || 0) > 0 && Number(total?.cnt || 0) > 0
        ? Number(((Number(active?.cnt) / Number(total?.cnt)) * 100).toFixed(1))
        : 0,
    };
  }),

  // Department breakdown
  byDepartment: adminProcedure.query(async ({ ctx }) => {
    return rawQueryScoped(`
      SELECT department, 
        COUNT(*) as total,
        SUM(CASE WHEN isActive = 1 THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN isActive = 0 THEN 1 ELSE 0 END) as exited,
        AVG(satisfactionScore) as avgSatisfaction,
        AVG(performanceScore) as avgPerformance,
        AVG(overtimeHours) as avgOvertime,
        AVG(tenure) as avgTenure
      FROM team_analytics GROUP BY department ORDER BY department
    `, [], ctx.user!.tenantId ?? 1);
  }),

  // Region breakdown
  byRegion: adminProcedure.query(async ({ ctx }) => {
    return rawQueryScoped(`
      SELECT region,
        COUNT(*) as total,
        SUM(CASE WHEN isActive = 1 THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN isActive = 0 THEN 1 ELSE 0 END) as exited,
        AVG(satisfactionScore) as avgSatisfaction,
        AVG(performanceScore) as avgPerformance
      FROM team_analytics GROUP BY region ORDER BY region
    `, [], ctx.user!.tenantId ?? 1);
  }),

  // Attrition by reason
  attritionReasons: adminProcedure.query(async ({ ctx }) => {
    return rawQueryScoped(`
      SELECT exitReason, COUNT(*) as cnt
      FROM team_analytics WHERE isActive = 0 AND exitReason IS NOT NULL
      GROUP BY exitReason ORDER BY cnt DESC
    `, [], ctx.user!.tenantId ?? 1);
  }),

  // Contract type breakdown
  byContractType: adminProcedure.query(async ({ ctx }) => {
    return rawQueryScoped(`
      SELECT contractType,
        COUNT(*) as total,
        SUM(CASE WHEN isActive = 1 THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN isActive = 0 THEN 1 ELSE 0 END) as exited
      FROM team_analytics GROUP BY contractType ORDER BY contractType
    `, [], ctx.user!.tenantId ?? 1);
  }),

  // Salary band distribution
  bySalaryBand: adminProcedure.query(async ({ ctx }) => {
    return rawQueryScoped(`
      SELECT salaryBand,
        COUNT(*) as total,
        AVG(satisfactionScore) as avgSatisfaction,
        AVG(performanceScore) as avgPerformance,
        SUM(CASE WHEN isActive = 0 THEN 1 ELSE 0 END) as exited
      FROM team_analytics WHERE salaryBand IS NOT NULL
      GROUP BY salaryBand ORDER BY salaryBand
    `, [], ctx.user!.tenantId ?? 1);
  }),

  // Travel frequency impact
  byTravelFrequency: adminProcedure.query(async ({ ctx }) => {
    return rawQueryScoped(`
      SELECT travelFrequency,
        COUNT(*) as total,
        SUM(CASE WHEN isActive = 0 THEN 1 ELSE 0 END) as exited,
        AVG(satisfactionScore) as avgSatisfaction
      FROM team_analytics GROUP BY travelFrequency ORDER BY travelFrequency
    `, [], ctx.user!.tenantId ?? 1);
  }),

  // Risk distribution
  byRiskLevel: adminProcedure.query(async ({ ctx }) => {
    return rawQueryScoped(`
      SELECT attritionRisk,
        COUNT(*) as cnt
      FROM team_analytics WHERE isActive = 1
      GROUP BY attritionRisk ORDER BY FIELD(attritionRisk, 'High', 'Medium', 'Low')
    `, [], ctx.user!.tenantId ?? 1);
  }),

  // Add employee
  create: adminProcedure
    .input(z.object({
      employeeId: z.string(),
      name: z.string(),
      department: z.string().optional(),
      region: z.string().optional(),
      role: z.string().optional(),
      tenure: z.number().default(0),
      satisfactionScore: z.number().optional(),
      performanceScore: z.number().optional(),
      engagementScore: z.number().optional(),
      overtimeHours: z.number().default(0),
      travelFrequency: z.string().default("None"),
      contractType: z.string().default("Permanent"),
      salaryBand: z.string().optional(),
      attritionRisk: z.string().default("Low"),
      joinDate: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const now = Date.now();
      const tid = ctx.user!.tenantId ?? 1;
      await rawExecute(
        `INSERT INTO team_analytics (tenantId, employeeId, name, department, region, role, tenure, satisfactionScore, performanceScore, engagementScore, overtimeHours, travelFrequency, contractType, salaryBand, attritionRisk, joinDate, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [tid, input.employeeId, input.name, input.department, input.region, input.role, input.tenure,
         input.satisfactionScore, input.performanceScore, input.engagementScore, input.overtimeHours,
         input.travelFrequency, input.contractType, input.salaryBand, input.attritionRisk,
         input.joinDate || now, now, now]
      );
      return { success: true };
    }),

  // Update employee
  update: adminProcedure
    .input(z.object({
      id: z.number(),
      satisfactionScore: z.number().optional(),
      performanceScore: z.number().optional(),
      engagementScore: z.number().optional(),
      overtimeHours: z.number().optional(),
      attritionRisk: z.string().optional(),
      isActive: z.boolean().optional(),
      exitDate: z.number().optional(),
      exitReason: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const sets: string[] = [];
      const params: any[] = [];
      if (input.satisfactionScore !== undefined) { sets.push("satisfactionScore = ?"); params.push(input.satisfactionScore); }
      if (input.performanceScore !== undefined) { sets.push("performanceScore = ?"); params.push(input.performanceScore); }
      if (input.engagementScore !== undefined) { sets.push("engagementScore = ?"); params.push(input.engagementScore); }
      if (input.overtimeHours !== undefined) { sets.push("overtimeHours = ?"); params.push(input.overtimeHours); }
      if (input.attritionRisk !== undefined) { sets.push("attritionRisk = ?"); params.push(input.attritionRisk); }
      if (input.isActive !== undefined) { sets.push("isActive = ?"); params.push(input.isActive ? 1 : 0); }
      if (input.exitDate !== undefined) { sets.push("exitDate = ?"); params.push(input.exitDate); }
      if (input.exitReason !== undefined) { sets.push("exitReason = ?"); params.push(input.exitReason); }
      sets.push("updatedAt = ?"); params.push(Date.now());
      params.push(input.id);
      await rawExecuteScoped(`UPDATE team_analytics SET ${sets.join(", ")} WHERE id = ?`, params, ctx.user!.tenantId ?? 1);
      return { success: true };
    }),
});
