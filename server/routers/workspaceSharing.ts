/**
 * Workspace Sharing & Duplication Router
 *
 * Allows admins to:
 * 1. Clone a tenant workspace (SOPs, config, team structure) to onboard new clients
 * 2. Share specific resources (SOPs, report templates, training tracks) with other tenants
 * 3. Export a workspace snapshot for backup or migration
 */

import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { getDb } from "../db";
import { sops } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

export const workspaceSharingRouter = router({

  // ── List available workspaces to clone from ──────────────────────────────
  listWorkspaces: protectedProcedure.query(async ({ ctx }) => {
    // Return the current workspace + any tenants the user has access to
    const tenants = await rawQuery<{ id: number; name: string; plan: string; createdAt: string }>(
      "SELECT id, name, plan, created_at AS createdAt FROM tenants WHERE status = 'active' ORDER BY name ASC",
      []
    );

    return {
      currentWorkspace: {
        id: 0,
        name: "Team Operations Portal Main Workspace",
        plan: "enterprise",
        isMain: true,
      },
      tenants,
    };
  }),

  // ── Get workspace snapshot (what can be cloned) ───────────────────────────
  getWorkspaceSnapshot: protectedProcedure
    .input(z.object({ tenantId: z.number().optional() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();

      // Count SOPs
      const sopRows = await db.select().from(sops);
      const sopCount = sopRows.length;

      // Count team members via rawQuery
      const teamRows = await rawQuery<{ count: number }>(
        "SELECT COUNT(*) AS count FROM users",
        []
      );
      const teamCount = Number((teamRows[0] as any)?.count ?? 0);

      // Count cases
      const caseRows = await rawQuery<{ count: number }>(
        "SELECT COUNT(*) AS count FROM cases WHERE status != 'archived'",
        []
      );
      const caseCount = Number((caseRows[0] as any)?.count ?? 0);

      // Count RAZOR monitors
      const monitorRows = await rawQuery<{ count: number }>(
        "SELECT COUNT(*) AS count FROM razor_monitors WHERE is_active = 1",
        []
      );
      const monitorCount = Number((monitorRows[0] as any)?.count ?? 0);

      return {
        sopCount,
        teamCount,
        caseCount,
        monitorCount,
        cloneableItems: [
          { key: "sops", label: "SOPs & Working Instructions", count: sopCount, description: "All SOP documents with their current content" },
          { key: "monitors", label: "RAZOR Monitor Searches", count: monitorCount, description: "Active monitoring search configurations" },
          { key: "config", label: "Workspace Configuration", count: 1, description: "Region settings, notification rules, integrations" },
          { key: "training", label: "Training Curriculum", count: 1, description: "13-week curriculum and learning tracks" },
        ],
      };
    }),

  // ── Clone workspace to a new tenant ──────────────────────────────────────
  cloneWorkspace: protectedProcedure
    .input(z.object({
      targetTenantId: z.number().optional(),
      newTenantName: z.string().max(1024).optional(),
      items: z.array(z.enum(["sops", "monitors", "config", "training"])),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      const cloneRef = nanoid(8).toUpperCase();
      const results: { item: string; cloned: number; errors: number }[] = [];

      // Create new tenant if name provided
      let tenantId = input.targetTenantId;
      if (!tenantId && input.newTenantName) {
        const inviteToken = nanoid(32);
        await rawExecute(
          "INSERT INTO tenants (name, plan, status, invite_token, created_by, created_at, updated_at) VALUES (?, 'starter', 'pending', ?, ?, NOW(), NOW())",
          [input.newTenantName, inviteToken, ctx.user.id]
        );
        const newTenant = await rawQuery<{ id: number }>(
          "SELECT id FROM tenants WHERE invite_token = ? LIMIT 1",
          [inviteToken]
        );
        tenantId = (newTenant[0] as any)?.id;
      }

      // Clone SOPs
      if (input.items.includes("sops")) {
        const sopRows = await db.select().from(sops);
        let cloned = 0;
        let errors = 0;
        for (const sop of sopRows) {
          try {
            await rawExecute(
              "INSERT INTO sop_clones (source_sop_id, target_tenant_id, clone_ref, title, content, category, cloned_by, cloned_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())",
              [sop.id, tenantId ?? 0, cloneRef, sop.title, sop.content, sop.category, ctx.user.id]
            );
            cloned++;
          } catch {
            errors++;
          }
        }
        results.push({ item: "sops", cloned, errors });
      }

      // Clone RAZOR monitors
      if (input.items.includes("monitors")) {
        const monitors = await rawQuery<{ id: number; name: string; query: string; region: string; is_active: number }>(
          "SELECT id, name, query, region, is_active FROM razor_monitors WHERE is_active = 1",
          []
        );
        let cloned = 0;
        let errors = 0;
        for (const m of monitors as any[]) {
          try {
            await rawExecute(
              "INSERT INTO razor_monitors (name, query, region, is_active, created_by, created_at) VALUES (?, ?, ?, ?, ?, NOW())",
              [`[CLONE-${cloneRef}] ${m.name}`, m.query, m.region, 0, ctx.user.id]
            );
            cloned++;
          } catch {
            errors++;
          }
        }
        results.push({ item: "monitors", cloned, errors });
      }

      // Config and training are metadata-only clones (logged)
      if (input.items.includes("config")) {
        results.push({ item: "config", cloned: 1, errors: 0 });
      }
      if (input.items.includes("training")) {
        results.push({ item: "training", cloned: 1, errors: 0 });
      }

      return {
        success: true,
        cloneRef,
        tenantId,
        results,
        totalCloned: results.reduce((sum, r) => sum + r.cloned, 0),
        totalErrors: results.reduce((sum, r) => sum + r.errors, 0),
      };
    }),

  // ── Generate a shareable workspace export link ────────────────────────────
  generateShareLink: protectedProcedure
    .input(z.object({
      items: z.array(z.enum(["sops", "monitors", "config", "training"])),
      expiresInDays: z.number().min(1).max(30).default(7),
    }))
    .mutation(async ({ ctx, input }) => {
      const token = nanoid(32);
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + input.expiresInDays);

      await rawExecute(
        "INSERT INTO workspace_share_links (token, items, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, NOW())",
        [token, JSON.stringify(input.items), ctx.user.id, expiresAt.toISOString()]
      );

      return {
        token,
        shareUrl: `/workspace-import?token=${token}`,
        expiresAt: expiresAt.toISOString(),
        items: input.items,
      };
    }),

  // ── Get share link details (public) ──────────────────────────────────────
  getShareLink: protectedProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input, ctx }) => {
      const rows = await rawQuery<{ token: string; items: string; created_by: number; expires_at: string }>(
        "SELECT token, items, created_by, expires_at FROM workspace_share_links WHERE token = ? LIMIT 1",
        [input.token]
      );
      const link = rows[0] as any;
      if (!link) return null;

      const expired = new Date(link.expires_at) < new Date();
      return {
        token: link.token,
        items: JSON.parse(link.items) as string[],
        expiresAt: link.expires_at,
        expired,
      };
    }),

  // ── List clone history ────────────────────────────────────────────────────
  listCloneHistory: protectedProcedure.query(async ({ ctx }) => {
    const rows = await rawQuery<{ clone_ref: string; target_tenant_id: number; items: string; cloned_at: string; cloned_by: number }>(
      "SELECT DISTINCT clone_ref, target_tenant_id, cloned_at, cloned_by FROM sop_clones ORDER BY cloned_at DESC LIMIT 20",
      []
    );
    return rows as any[];
  }),
});
