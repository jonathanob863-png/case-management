/**
 * customDashboard.ts — Build Your Own Investigation Dashboard
 *
 * Lets analysts create named dashboards from a library of intel widgets.
 * Widgets include: RSS feed tiles, case counters, watchlist alerts,
 * location map, subject monitoring summary, open tasks, recent reports, etc.
 *
 * Tables:
 *   custom_dashboards   — named dashboard per user (or shared org-wide)
 *   custom_widgets      — widget instances placed on a dashboard
 */
import { router, protectedProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { rawQuery, rawExecute, getRawDb, rawQueryScoped, rawExecuteScoped } from "../rawDb";

// ── Table init ────────────────────────────────────────────────────────────────
export async function ensureCustomDashboardTables() {
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS custom_dashboards (
      id          VARCHAR(36) NOT NULL PRIMARY KEY,
      userId      VARCHAR(255) NOT NULL,
      name        VARCHAR(255) NOT NULL,
      description TEXT,
      isShared    TINYINT(1) NOT NULL DEFAULT 0,
      isDefault   TINYINT(1) NOT NULL DEFAULT 0,
      theme       VARCHAR(32) DEFAULT 'dark',
      createdAt   BIGINT NOT NULL,
      updatedAt   BIGINT NOT NULL
    )
  `);
  await rawExecute(`
    CREATE TABLE IF NOT EXISTS custom_widgets (
      id            VARCHAR(36) NOT NULL PRIMARY KEY,
      dashboardId   VARCHAR(36) NOT NULL,
      widgetType    VARCHAR(64) NOT NULL,
      title         VARCHAR(255),
      config        TEXT,
      posX          INT NOT NULL DEFAULT 0,
      posY          INT NOT NULL DEFAULT 0,
      width         INT NOT NULL DEFAULT 2,
      height        INT NOT NULL DEFAULT 2,
      createdAt     BIGINT NOT NULL
    )
  `);
}

// ── Widget catalogue (static) ─────────────────────────────────────────────────
export const WIDGET_CATALOGUE = [
  // Intelligence
  { type: "rss_feed",         category: "Intelligence",   title: "RSS Intel Feed",         desc: "Live threat intelligence articles from your managed feeds", icon: "Rss", size: { w: 3, h: 3 } },
  { type: "globe_intel",      category: "Intelligence",   title: "Globe Intel Map",         desc: "3D globe with live geo-tagged intelligence events", icon: "Globe", size: { w: 4, h: 3 } },
  { type: "location_monitor", category: "Intelligence",   title: "Location Monitor",        desc: "Live proximity alerts for monitored locations", icon: "MapPin", size: { w: 3, h: 2 } },
  { type: "subject_monitor",  category: "Intelligence",   title: "Subject Monitoring",      desc: "Active monitoring searches and alert counts", icon: "Eye", size: { w: 2, h: 2 } },
  { type: "watchlist_alerts", category: "Intelligence",   title: "Watchlist Alerts",        desc: "Recent hits from the entity watchlist", icon: "AlertTriangle", size: { w: 3, h: 2 } },
  { type: "country_risk",     category: "Intelligence",   title: "Country Risk Heatmap",    desc: "Risk scores by country from the country risk register", icon: "Globe2", size: { w: 3, h: 2 } },
  // Cases
  { type: "case_counter",     category: "Cases",          title: "Case Counter",            desc: "Open, in-progress, and closed case counts", icon: "Briefcase", size: { w: 2, h: 2 } },
  { type: "case_stream",      category: "Cases",          title: "Case Stream",             desc: "Live feed of recent case updates and activity", icon: "Activity", size: { w: 3, h: 3 } },
  { type: "my_tasks",         category: "Cases",          title: "My Tasks",                desc: "Your open tasks with priority and due date", icon: "CheckSquare", size: { w: 3, h: 2 } },
  { type: "service_requests", category: "Cases",          title: "Service Requests",        desc: "Pending and recent service request queue", icon: "Inbox", size: { w: 2, h: 2 } },
  // Reports & Analytics
  { type: "scorecard",        category: "Analytics",      title: "Scorecard KPIs",          desc: "Key performance indicators from the team scorecard", icon: "BarChart2", size: { w: 3, h: 2 } },
  { type: "recent_reports",   category: "Analytics",      title: "Recent Reports",          desc: "Latest investigation and intelligence reports", icon: "FileText", size: { w: 3, h: 2 } },
  { type: "weekly_summary",   category: "Analytics",      title: "Weekly Summary",          desc: "This week's task completion and hours summary", icon: "TrendingUp", size: { w: 2, h: 2 } },
  // Compliance
  { type: "compliance_status",category: "Compliance",     title: "Compliance Status",       desc: "Framework completion percentages at a glance", icon: "ShieldCheck", size: { w: 3, h: 2 } },
  { type: "iso_findings",     category: "Compliance",     title: "ISO Findings",            desc: "Open ISO 27001 findings and corrective actions", icon: "AlertOctagon", size: { w: 2, h: 2 } },
  { type: "gdpr_breaches",    category: "Compliance",     title: "GDPR Breach Register",    desc: "Recent GDPR breach notifications and status", icon: "Scale", size: { w: 2, h: 2 } },
  // Platform
  { type: "system_health",    category: "Platform",       title: "System Health",           desc: "Live health checks for all platform components", icon: "HeartPulse", size: { w: 2, h: 2 } },
  { type: "sop_expiry",       category: "Platform",       title: "SOP Expiry Tracker",      desc: "SOPs expiring in the next 30 days", icon: "BookOpen", size: { w: 2, h: 2 } },
  { type: "team_online",      category: "Platform",       title: "Team Online",             desc: "Who's currently active on the platform", icon: "Users", size: { w: 2, h: 2 } },
  // Custom
  { type: "notes",            category: "Custom",         title: "Notes / Pinboard",        desc: "Free-text notes and pinned links for your investigation", icon: "StickyNote", size: { w: 2, h: 2 } },
  { type: "link_list",        category: "Custom",         title: "Quick Links",             desc: "Pinned links to external resources or internal pages", icon: "Link", size: { w: 2, h: 2 } },
];

// ── Router ────────────────────────────────────────────────────────────────────
export const customDashboardRouter = router({
  // Get widget catalogue
  getCatalogue: protectedProcedure.query(() => WIDGET_CATALOGUE),

  // List user's dashboards
  listDashboards: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery<any>(
      `SELECT * FROM custom_dashboards WHERE userId = ? OR isShared = 1 ORDER BY isDefault DESC, updatedAt DESC`,
      [ctx.user.openId]
    );
    return rows;
  }),

  // Get a single dashboard with its widgets
  getDashboard: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input, ctx }) => {
      const [dashboard] = await rawQuery<any>(
        `SELECT * FROM custom_dashboards WHERE id = ? AND (userId = ? OR isShared = 1)`,
        [input.id, ctx.user.openId]
      );
      if (!dashboard) throw new TRPCError({ code: "NOT_FOUND", message: "Dashboard not found" });
      const widgets = await rawQuery<any>(
        `SELECT * FROM custom_widgets WHERE dashboardId = ? ORDER BY posY, posX`,
        [input.id]
      );
      return { ...dashboard, widgets };
    }),

  // Create a new dashboard
  createDashboard: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(100),
      description: z.string().max(500).optional(),
      isShared: z.boolean().optional().default(false),
      theme: z.enum(["dark", "light"]).optional().default("dark"),
    }))
    .mutation(async ({ input, ctx }) => {
      const id = crypto.randomUUID();
      const now = Date.now();
      await rawExecute(
        `INSERT INTO custom_dashboards (id, userId, name, description, isShared, isDefault, theme, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [id, ctx.user.openId, input.name, input.description ?? null, input.isShared ? 1 : 0, input.theme, now, now]
      );
      return { id };
    }),

  // Update dashboard metadata
  updateDashboard: protectedProcedure
    .input(z.object({
      id: z.string(),
      name: z.string().min(1).max(100).optional(),
      description: z.string().max(500).optional(),
      isShared: z.boolean().optional(),
      isDefault: z.boolean().optional(),
      theme: z.enum(["dark", "light"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const sets: string[] = [];
      const vals: any[] = [];
      if (input.name !== undefined) { sets.push("name = ?"); vals.push(input.name); }
      if (input.description !== undefined) { sets.push("description = ?"); vals.push(input.description); }
      if (input.isShared !== undefined) { sets.push("isShared = ?"); vals.push(input.isShared ? 1 : 0); }
      if (input.isDefault !== undefined) { sets.push("isDefault = ?"); vals.push(input.isDefault ? 1 : 0); }
      if (input.theme !== undefined) { sets.push("theme = ?"); vals.push(input.theme); }
      sets.push("updatedAt = ?"); vals.push(Date.now());
      vals.push(input.id, ctx.user.openId);
      if (sets.length > 1) {
        await rawExecute(
          `UPDATE custom_dashboards SET ${sets.join(", ")} WHERE id = ? AND userId = ?`,
          vals
        );
      }
      return { ok: true };
    }),

  // Delete a dashboard
  deleteDashboard: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input, ctx }) => {
      const pool = await getRawDb();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(`DELETE FROM custom_widgets WHERE dashboardId = ?`, [input.id]);
        await conn.execute(`DELETE FROM custom_dashboards WHERE id = ? AND userId = ?`, [input.id, ctx.user.openId]);
        await conn.commit();
      } catch (txErr) {
        await conn.rollback();
        throw txErr;
      } finally {
        conn.release();
      }
      return { ok: true };
    }),

  // Add a widget to a dashboard
  addWidget: protectedProcedure
    .input(z.object({
      dashboardId: z.string(),
      widgetType: z.string(),
      title: z.string().optional(),
      config: z.string().optional(), // JSON string
      posX: z.number().int().min(0).default(0),
      posY: z.number().int().min(0).default(0),
      width: z.number().int().min(1).max(12).default(2),
      height: z.number().int().min(1).max(6).default(2),
    }))
    .mutation(async ({ input, ctx }) => {
      // Verify ownership
      const [dash] = await rawQuery<any>(
        `SELECT id FROM custom_dashboards WHERE id = ? AND userId = ?`,
        [input.dashboardId, ctx.user.openId]
      );
      if (!dash) throw new TRPCError({ code: "NOT_FOUND", message: "Dashboard not found" });
      const id = crypto.randomUUID();
      await rawExecute(
        `INSERT INTO custom_widgets (id, dashboardId, widgetType, title, config, posX, posY, width, height, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, input.dashboardId, input.widgetType, input.title ?? null, input.config ?? null,
         input.posX, input.posY, input.width, input.height, Date.now()]
      );
      // Update dashboard updatedAt
      await rawExecuteScoped(`UPDATE custom_dashboards SET updatedAt = ? WHERE id = ?`, [Date.now(), input.dashboardId], ctx.user!.tenantId ?? 1);
      return { id };
    }),

  // Update widget position/size/config
  updateWidget: protectedProcedure
    .input(z.object({
      id: z.string(),
      title: z.string().optional(),
      config: z.string().optional(),
      posX: z.number().int().min(0).optional(),
      posY: z.number().int().min(0).optional(),
      width: z.number().int().min(1).max(12).optional(),
      height: z.number().int().min(1).max(6).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const sets: string[] = [];
      const vals: any[] = [];
      if (input.title !== undefined) { sets.push("title = ?"); vals.push(input.title); }
      if (input.config !== undefined) { sets.push("config = ?"); vals.push(input.config); }
      if (input.posX !== undefined) { sets.push("posX = ?"); vals.push(input.posX); }
      if (input.posY !== undefined) { sets.push("posY = ?"); vals.push(input.posY); }
      if (input.width !== undefined) { sets.push("width = ?"); vals.push(input.width); }
      if (input.height !== undefined) { sets.push("height = ?"); vals.push(input.height); }
      if (sets.length > 0) {
        vals.push(input.id);
        await rawExecuteScoped(`UPDATE custom_widgets SET ${sets.join(", ")} WHERE id = ?`, vals, ctx.user!.tenantId ?? 1);
      }
      return { ok: true };
    }),

  // Remove a widget
  removeWidget: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input, ctx }) => {
      await rawExecuteScoped(`DELETE FROM custom_widgets WHERE id = ?`, [input.id], ctx.user!.tenantId ?? 1);
      return { ok: true };
    }),

  // Save full widget layout (bulk update positions)
  saveLayout: protectedProcedure
    .input(z.object({
      dashboardId: z.string(),
      widgets: z.array(z.object({
        id: z.string(),
        posX: z.number().int(),
        posY: z.number().int(),
        width: z.number().int(),
        height: z.number().int(),
      })),
    }))
    .mutation(async ({ input, ctx }) => {
      const [dash] = await rawQuery<any>(
        `SELECT id FROM custom_dashboards WHERE id = ? AND userId = ?`,
        [input.dashboardId, ctx.user.openId]
      );
      if (!dash) throw new TRPCError({ code: "NOT_FOUND", message: "Dashboard not found" });
      for (const w of input.widgets) {
        await rawExecute(
          `UPDATE custom_widgets SET posX = ?, posY = ?, width = ?, height = ? WHERE id = ? AND dashboardId = ?`,
          [w.posX, w.posY, w.width, w.height, w.id, input.dashboardId]
        );
      }
      await rawExecuteScoped(`UPDATE custom_dashboards SET updatedAt = ? WHERE id = ?`, [Date.now(), input.dashboardId], ctx.user!.tenantId ?? 1);
      return { ok: true };
    }),
});
