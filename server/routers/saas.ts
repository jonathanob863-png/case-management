/**
 * SaaS Tenant Router
 * Covers: tenant CRUD, user membership, invite links, billing records, AI autonomy config
 */
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { z } from "zod";
import { getDb } from "../db";
import { randomBytes } from "crypto";

function genTenantRef() {
  return `TEN-${Date.now().toString(36).toUpperCase()}`;
}

function genSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}

export const saasRouter = router({

  // ─── List all tenants (admin only) ────────────────────────────────────────
  listTenants: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new Error("Admin only");
    const db = getDb();
    const [rows] = await (db as any).execute(
      `SELECT t.*,
        (SELECT COUNT(*) FROM tenant_users tu WHERE tu.tenantId = t.id AND tu.status='active') as userCount,
        (SELECT SUM(amount) FROM tenant_billing tb WHERE tb.tenantId = t.id AND tb.status='pending') as pendingBilling
       FROM tenants t ORDER BY t.createdAt DESC`
    ) as [any[], any];
    return rows;
  }),

  // ─── Get single tenant ────────────────────────────────────────────────────
  getTenant: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new Error("Admin only");
      const db = getDb();
      const [[tenant]] = await (db as any).execute(
        `SELECT * FROM tenants WHERE id = ?`, [input.id]
      ) as [any[], any];
      if (!tenant) return null;

      const [users] = await (db as any).execute(
        `SELECT * FROM tenant_users WHERE tenantId = ? ORDER BY joinedAt DESC`, [input.id]
      ) as [any[], any];

      const [invites] = await (db as any).execute(
        `SELECT * FROM tenant_invites WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 20`, [input.id]
      ) as [any[], any];

      const [billing] = await (db as any).execute(
        `SELECT * FROM tenant_billing WHERE tenantId = ? ORDER BY createdAt DESC LIMIT 50`, [input.id]
      ) as [any[], any];

      const [[aiConfig]] = await (db as any).execute(
        `SELECT * FROM tenant_ai_config WHERE tenantId = ?`, [input.id]
      ) as [any[], any];

      return { ...tenant, users, invites, billing, aiConfig };
    }),

  // ─── Create tenant ────────────────────────────────────────────────────────
  createTenant: protectedProcedure
    .input(z.object({
      name: z.string().min(2),
      industry: z.string().optional(),
      region: z.string().optional(),
      planTier: z.enum(["starter", "professional", "enterprise"]).default("starter"),
      seatCount: z.number().min(1).default(5),
      billingEmail: z.string().email().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new Error("Admin only");
      const db = getDb();
      const ref = genTenantRef();
      const slug = genSlug(input.name);
      const trialEndsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30-day trial

      const [result] = await (db as any).execute(
        `INSERT INTO tenants (tenantRef, name, slug, industry, region, planTier, seatCount, billingEmail, notes, trialEndsAt)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [ref, input.name, slug, input.industry || null, input.region || null,
         input.planTier, input.seatCount, input.billingEmail || null, input.notes || null, trialEndsAt]
      ) as [any, any];

      // Create default AI config for tenant
      await (db as any).execute(
        `INSERT INTO tenant_ai_config (tenantId) VALUES (?)`,
        [result.insertId]
      );

      return { id: result.insertId, ref, slug };
    }),

  // ─── Update tenant ────────────────────────────────────────────────────────
  updateTenant: protectedProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      status: z.enum(["trial", "active", "suspended", "cancelled"]).optional(),
      planTier: z.enum(["starter", "professional", "enterprise"]).optional(),
      seatCount: z.number().optional(),
      billingEmail: z.string().optional(),
      notes: z.string().optional(),
      industry: z.string().optional(),
      region: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new Error("Admin only");
      const db = getDb();
      const { id, ...fields } = input;
      const sets = Object.entries(fields)
        .filter(([, v]) => v !== undefined)
        .map(([k]) => `${k}=?`).join(", ");
      const vals = Object.entries(fields)
        .filter(([, v]) => v !== undefined)
        .map(([, v]) => v);
      if (!sets) return { success: true };
      await (db as any).execute(`UPDATE tenants SET ${sets} WHERE id=?`, [...vals, id]);
      return { success: true };
    }),

  // ─── Create invite link ───────────────────────────────────────────────────
  createInvite: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      email: z.string().email().optional(),
      role: z.enum(["owner", "admin", "analyst", "viewer"]).default("analyst"),
      expiryDays: z.number().min(1).max(30).default(7),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new Error("Admin only");
      const db = getDb();
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + input.expiryDays * 24 * 60 * 60 * 1000);

      await (db as any).execute(
        `INSERT INTO tenant_invites (tenantId, inviteToken, email, role, invitedBy, expiresAt)
         VALUES (?,?,?,?,?,?)`,
        [input.tenantId, token, input.email || null, input.role,
         ctx.user.name || ctx.user.email, expiresAt]
      );

      return { token, expiresAt };
    }),

  // ─── Accept invite (public — no login required at first) ──────────────────
  getInvite: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .query(async ({ input }) => {
      const db = getDb();
      const [[invite]] = await (db as any).execute(
        `SELECT ti.*, t.name as tenantName, t.slug as tenantSlug, t.logoUrl, t.industry
         FROM tenant_invites ti
         JOIN tenants t ON t.id = ti.tenantId
         WHERE ti.inviteToken = ? AND ti.status = 'pending' AND ti.expiresAt > NOW()`,
        [input.token]
      ) as [any[], any];
      return invite ?? null;
    }),

  // ─── Accept invite (after auth) ───────────────────────────────────────────
  acceptInvite: protectedProcedure
    .input(z.object({ token: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [[invite]] = await (db as any).execute(
        `SELECT * FROM tenant_invites WHERE inviteToken=? AND status='pending' AND expiresAt > NOW()`,
        [input.token]
      ) as [any[], any];
      if (!invite) throw new Error("Invite not found or expired");

      // Add user to tenant
      await (db as any).execute(
        `INSERT INTO tenant_users (tenantId, userId, userName, userEmail, role)
         VALUES (?,?,?,?,?)
         ON DUPLICATE KEY UPDATE role=VALUES(role), status='active'`,
        [invite.tenantId, ctx.user.id, ctx.user.name || "", ctx.user.email || "", invite.role]
      );

      // Mark invite accepted
      await (db as any).execute(
        `UPDATE tenant_invites SET status='accepted', acceptedAt=NOW() WHERE id=?`,
        [invite.id]
      );

      return { tenantId: invite.tenantId, role: invite.role };
    }),

  // ─── Add billing record ───────────────────────────────────────────────────
  addBillingRecord: protectedProcedure
    .input(z.object({
      tenantId: z.number(),
      reportType: z.string(),
      reportRef: z.string().optional(),
      amount: z.number().positive(),
      currency: z.string().default("GBP"),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new Error("Admin only");
      const db = getDb();
      await (db as any).execute(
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
      if (ctx.user.role !== "admin") throw new Error("Admin only");
      const db = getDb();
      await (db as any).execute(
        `UPDATE tenant_billing SET status=?, billedAt=IF(?='invoiced' OR ?='paid', NOW(), billedAt) WHERE id=?`,
        [input.status, input.status, input.status, input.id]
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
      if (ctx.user.role !== "admin") throw new Error("Admin only");
      const db = getDb();
      const { tenantId, ...fields } = input;
      const sets = Object.entries(fields)
        .filter(([, v]) => v !== undefined)
        .map(([k]) => `${k}=?`).join(", ");
      const vals = Object.entries(fields)
        .filter(([, v]) => v !== undefined)
        .map(([, v]) => typeof v === "boolean" ? (v ? 1 : 0) : v);
      if (!sets) return { success: true };
      await (db as any).execute(
        `INSERT INTO tenant_ai_config (tenantId, ${Object.keys(fields).filter(k => fields[k as keyof typeof fields] !== undefined).join(", ")})
         VALUES (?, ${vals.map(() => "?").join(", ")})
         ON DUPLICATE KEY UPDATE ${sets}`,
        [tenantId, ...vals, ...vals]
      );
      return { success: true };
    }),

  // ─── Dashboard stats ──────────────────────────────────────────────────────
  getStats: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user.role !== "admin") throw new Error("Admin only");
    const db = getDb();
    const [[stats]] = await (db as any).execute(
      `SELECT
        COUNT(*) as totalTenants,
        SUM(status='active') as activeTenants,
        SUM(status='trial') as trialTenants,
        SUM(status='suspended') as suspendedTenants,
        SUM(seatCount) as totalSeats
       FROM tenants`
    ) as [any[], any];
    const [[billing]] = await (db as any).execute(
      `SELECT
        SUM(CASE WHEN status='pending' THEN amount ELSE 0 END) as pendingRevenue,
        SUM(CASE WHEN status='paid' THEN amount ELSE 0 END) as paidRevenue,
        COUNT(CASE WHEN status='pending' THEN 1 END) as pendingInvoices
       FROM tenant_billing`
    ) as [any[], any];
    return { ...stats, ...billing };
  }),
});
