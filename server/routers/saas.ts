/**
 * SaaS Tenant Router
 * Covers: tenant CRUD, user membership, invite links, billing records, AI autonomy config
 *
 * Actual tenants table columns:
 *   id, name, slug, plan (trial|starter|professional|enterprise),
 *   status (active|suspended|cancelled), maxAnalysts, maxRequestsPerMonth,
 *   customDomain, logoUrl, primaryColor, contactEmail, billingEmail,
 *   stripeCustomerId, stripeSubscriptionId, trialEndsAt, createdAt, updatedAt
 */
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { rawQuery, rawExecute } from "../rawDb";
import { randomBytes } from "crypto";

function genSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}

export const saasRouter = router({

  // ─── List all tenants (admin only) ────────────────────────────────────────
  listTenants: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
    const rows = await rawQuery(
      `SELECT t.*,
        (SELECT COUNT(*) FROM tenant_users tu WHERE tu.tenantId = t.id AND tu.status='active') as userCount,
        (SELECT SUM(amount) FROM tenant_billing tb WHERE tb.tenantId = t.id AND tb.status='pending') as pendingBilling
       FROM tenants t ORDER BY t.createdAt DESC`
    );
    return rows;
  }),

  // ─── Get single tenant ────────────────────────────────────────────────────
  getTenant: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const tenants = await rawQuery(`SELECT * FROM tenants WHERE id = ?`, [input.id]);
      const tenant = tenants[0];
      if (!tenant) return null;

      const users = await rawQuery(
        `SELECT * FROM tenant_users WHERE tenantId = ? ORDER BY joinedAt DESC`, [input.id]
      );

      const invites = await rawQuery(
        `SELECT * FROM tenant_invites WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 20`, [input.id]
      );

      const billing = await rawQuery(
        `SELECT * FROM tenant_billing WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 50`, [input.id]
      );

      const aiConfigs = await rawQuery(`SELECT * FROM tenant_ai_config WHERE tenantId = ?`, [input.id]);
      const aiConfig = aiConfigs[0] ?? null;

      return { ...tenant, users, invites, billing, aiConfig };
    }),

  // ─── Create tenant ────────────────────────────────────────────────────────
  createTenant: protectedProcedure
    .input(z.object({
      name: z.string().min(2),
      plan: z.enum(["trial", "starter", "professional", "enterprise"]).default("trial"),
      maxAnalysts: z.number().min(1).default(5),
      maxRequestsPerMonth: z.number().min(1).default(50),
      contactEmail: z.string().email().optional(),
      billingEmail: z.string().email().optional(),
      customDomain: z.string().max(2048).optional(),
      primaryColor: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const slug = genSlug(input.name);
      const now = Date.now();
      const trialEndsAt = now + 30 * 24 * 60 * 60 * 1000; // 30-day trial

      const result = await rawExecute(
        `INSERT INTO tenants (name, slug, plan, maxAnalysts, maxRequestsPerMonth, contactEmail, billingEmail, customDomain, primaryColor, trialEndsAt, createdAt, updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          input.name, slug, input.plan, input.maxAnalysts, input.maxRequestsPerMonth,
          input.contactEmail || null, input.billingEmail || null,
          input.customDomain || null, input.primaryColor || "#1e90ff",
          trialEndsAt, now, now,
        ]
      );

      // Create default AI config for tenant
      await rawExecute(
        `INSERT INTO tenant_ai_config (tenantId) VALUES (?)`,
        [result.insertId]
      );

      return { id: result.insertId, slug };
    }),

  // ─── Update tenant ────────────────────────────────────────────────────────
  updateTenant: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().max(512).optional(),
      status: z.enum(["active", "suspended", "cancelled"]).optional(),
      plan: z.enum(["trial", "starter", "professional", "enterprise"]).optional(),
      maxAnalysts: z.number().optional(),
      maxRequestsPerMonth: z.number().optional(),
      contactEmail: z.string().max(320).optional(),
      billingEmail: z.string().max(320).optional(),
      customDomain: z.string().max(2048).optional(),
      primaryColor: z.string().max(1024).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const { id, ...fields } = input;
      const defined = Object.entries(fields).filter(([, v]) => v !== undefined);
      if (!defined.length) return { success: true };
      const sets = [...defined.map(([k]) => `${k}=?`), "updatedAt=?"].join(", ");
      const vals = [...defined.map(([, v]) => v), Date.now()];
      await rawExecute(`UPDATE tenants SET ${sets} WHERE id=?`, [...vals, id]);
      return { success: true };
    }),

  // ─── Create invite link ───────────────────────────────────────────────────
  createInvite: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      email: z.string().email().optional(),
      role: z.enum(["requester", "analyst", "manager", "admin"]).default("analyst"),
      expiryDays: z.number().min(1).max(30).default(7),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const token = randomBytes(32).toString("hex");
      const expiresAt = Date.now() + input.expiryDays * 24 * 60 * 60 * 1000;
      const now = Date.now();

      await rawExecute(
        `INSERT INTO tenant_invites (tenantId, email, role, token, expiresAt, createdBy, createdAt)
         VALUES (?,?,?,?,?,?,?)`,
        [input.tenantId, input.email || null, input.role, token, expiresAt, ctx.user.id, now]
      );

      return { token, expiresAt };
    }),

  // ─── Get invite (public — no login required) ──────────────────────────────
  getInvite: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .query(async ({ input, ctx }) => {
      const invites = await rawQuery(
        `SELECT ti.*, t.name as tenantName, t.slug as tenantSlug, t.logoUrl
         FROM tenant_invites ti
         JOIN tenants t ON t.id = ti.tenantId
         WHERE ti.token = ? AND ti.acceptedAt IS NULL AND ti.expiresAt > ?`,
        [input.token, Date.now()]
      );
      return invites[0] ?? null;
    }),

  // ─── Accept invite (after auth) ───────────────────────────────────────────
  acceptInvite: protectedProcedure
    .input(z.object({ token: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const invites = await rawQuery(
        `SELECT * FROM tenant_invites WHERE token=? AND acceptedAt IS NULL AND expiresAt > ?`,
        [input.token, Date.now()]
      );
      const invite = invites[0];
      if (!invite) throw new TRPCError({ code: "NOT_FOUND", message: "Invite not found or expired" });

      // Add user to tenant
      await rawExecute(
        `INSERT INTO tenant_users (tenantId, userId, userName, userEmail, role)
         VALUES (?,?,?,?,?)
         ON DUPLICATE KEY UPDATE role=VALUES(role), status='active'`,
        [invite.tenantId, ctx.user.id, ctx.user.name || "", ctx.user.email || "", invite.role]
      );

      // Mark invite accepted
      await rawExecute(
        `UPDATE tenant_invites SET acceptedAt=? WHERE id=?`,
        [Date.now(), invite.id]
      );

      return { tenantId: invite.tenantId, role: invite.role };
    }),

  // ─── Add billing record ───────────────────────────────────────────────────
  addBillingRecord: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      reportType: z.string().max(1024),
      reportRef: z.string().max(1024).optional(),
      amount: z.number().positive(),
      currency: z.string().default("GBP"),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      await rawExecute(
        `INSERT INTO tenant_billing (tenantId, reportType, reportRef, amount, currency, analystId, analystName, notes)
         VALUES (?,?,?,?,?,?,?,?)`,
        [input.tenantId, input.reportType, input.reportRef || null,
         input.amount, input.currency, ctx.user.id,
         ctx.user.name || ctx.user.email, input.notes || null]
      );
      return { success: true };
    }),

  // ─── Update billing status ────────────────────────────────────────────────
  updateBillingStatus: protectedProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["pending", "invoiced", "paid", "waived"]),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      await rawExecute(
        `UPDATE tenant_billing SET status=? WHERE id=?`,
        [input.status, input.id]
      );
      return { success: true };
    }),

  // ─── Update AI autonomy config ────────────────────────────────────────────
  updateAiConfig: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      l1AutoCloseFp: z.boolean().optional(),
      fpConfidenceThreshold: z.number().min(50).max(99).optional(),
      l1MaxSeverity: z.enum(["low", "medium", "high", "critical"]).optional(),
      l2AutoExecuteSoar: z.boolean().optional(),
      humanApprovalForCritical: z.boolean().optional(),
      aiAnalystsEnabled: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const { tenantId, ...fields } = input;
      const defined = Object.entries(fields).filter(([, v]) => v !== undefined);
      if (!defined.length) return { success: true };
      const cols = defined.map(([k]) => k);
      const vals = defined.map(([, v]) => typeof v === "boolean" ? (v ? 1 : 0) : v);
      const sets = cols.map(k => `${k}=?`).join(", ");
      await rawExecute(
        `INSERT INTO tenant_ai_config (tenantId, ${cols.join(", ")})
         VALUES (?, ${vals.map(() => "?").join(", ")})
         ON DUPLICATE KEY UPDATE ${sets}`,
        [tenantId, ...vals, ...vals]
      );
      return { success: true };
    }),

  // ─── Dashboard stats ──────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
    const statsRows = await rawQuery(
      `SELECT
        COUNT(*) as totalTenants,
        SUM(status='active') as activeTenants,
        SUM(plan='trial') as trialTenants,
        SUM(status='suspended') as suspendedTenants,
        SUM(maxAnalysts) as totalSeats
       FROM tenants`
    );
    const billingRows = await rawQuery(
      `SELECT
        COALESCE(SUM(CASE WHEN status='pending' THEN amount ELSE 0 END), 0) as pendingRevenue,
        COALESCE(SUM(CASE WHEN status='paid' THEN amount ELSE 0 END), 0) as paidRevenue,
        COUNT(CASE WHEN status='pending' THEN 1 END) as pendingInvoices
       FROM tenant_billing`
    );
    return { ...statsRows[0], ...billingRows[0] };
  }),
});
