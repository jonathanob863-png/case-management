/**
 * Stakeholder Portal Router
 * Token-based read-only portal for external stakeholders to view curated intelligence.
 * Admin operations are tenant-scoped; public reads inherit tenant scope from the portal record.
 */
import { z } from "zod";
import { router, protectedProcedure, publicProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import crypto from "crypto";
import { rawQuery, rawExecute } from "../rawDb";

function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export const stakeholderPortalRouter = router({
  // ─── Admin: manage portals (tenant-scoped) ──────────────────────────────

  listPortals: protectedProcedure.query(async ({ ctx }) => {
    const tenantId = ctx.user.tenantId ?? 1;
    const rows = await rawQuery(
      "SELECT * FROM stakeholder_portals WHERE tenantId = ? ORDER BY created_at DESC",
      [tenantId]
    ) as any[];
    return rows as any[];
  }),

  createPortal: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      recipientName: z.string().max(1024).optional(),
      recipientOrg: z.string().max(1024).optional(),
      recipientEmail: z.string().max(320).optional(),
      // What content to expose
      exposeRazor: z.boolean().default(false),
      exposeCountryRisk: z.boolean().default(false),
      exposePeriodicReviews: z.boolean().default(false),
      // Filters
      razorMinSeverity: z.enum(["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
      allowedCountries: z.string().max(1024).optional(), // comma-separated
      allowedReviewIds: z.string().max(1024).optional(), // comma-separated IDs
      // Expiry
      expiresAt: z.string().max(1024).optional(),
      notes: z.string().max(100000).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId ?? 1;
      const token = generateToken();
      await rawExecute(
        `INSERT INTO stakeholder_portals
           (name, recipient_name, recipient_org, recipient_email, token, expose_razor, expose_country_risk, expose_periodic_reviews, razor_min_severity, allowed_countries, allowed_review_ids, expires_at, notes, created_by, tenantId, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [
          input.name,
          input.recipientName ?? null,
          input.recipientOrg ?? null,
          input.recipientEmail ?? null,
          token,
          input.exposeRazor ? 1 : 0,
          input.exposeCountryRisk ? 1 : 0,
          input.exposePeriodicReviews ? 1 : 0,
          input.razorMinSeverity ?? "MEDIUM",
          input.allowedCountries ?? null,
          input.allowedReviewIds ?? null,
          input.expiresAt ?? null,
          input.notes ?? null,
          ctx.user.id,
          tenantId,
        ]
      );
      return { success: true, token, portalUrl: `/stakeholder/${token}` };
    }),

  revokePortal: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const tenantId = ctx.user.tenantId ?? 1;
      await rawExecute(
        "UPDATE stakeholder_portals SET is_active = 0, updated_at = NOW() WHERE id = ? AND tenantId = ?",
        [input.id, tenantId]
      );
      return { success: true };
    }),

  // ─── Public: token-based access (inherits tenant scope from portal record) ──

  getPortalByToken: publicProcedure
    .input(z.object({ token: z.string() }))
    .query(async ({ input }) => {
      const rows = await rawQuery(
        "SELECT * FROM stakeholder_portals WHERE token = ? AND is_active = 1 LIMIT 1",
        [input.token]
      ) as any[];
      if (!rows[0]) return null;
      const portal = rows[0] as any;

      // Check expiry
      if (portal.expires_at && new Date(portal.expires_at) < new Date()) {
        return { expired: true };
      }

      // Log access
      await rawExecute(
        "UPDATE stakeholder_portals SET last_accessed_at = NOW(), access_count = COALESCE(access_count, 0) + 1 WHERE id = ?",
        [portal.id]
      );

      // Use the portal's tenantId for downstream data queries (tenant-scoped reads)
      const portalTenantId = portal.tenantId ?? 1;

      // Build response with allowed content
      const result: any = {
        name: portal.name,
        recipientName: portal.recipient_name,
        recipientOrg: portal.recipient_org,
        exposeRazor: !!portal.expose_razor,
        exposeCountryRisk: !!portal.expose_country_risk,
        exposePeriodicReviews: !!portal.expose_periodic_reviews,
        razorEntries: [],
        countryRisks: [],
        periodicReviews: [],
      };

      const SEV_ORDER = ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"];
      const minSevIdx = SEV_ORDER.indexOf(portal.razor_min_severity ?? "MEDIUM");

      // Fetch RAZOR entries (tenant-scoped)
      if (portal.expose_razor) {
        const allowedSeverities = SEV_ORDER.slice(minSevIdx);
        const placeholders = allowedSeverities.map(() => "?").join(",");
        const razorRows = await rawQuery(
          `SELECT id, title, summary, severity, category, location, region AS country, created_at
           FROM razor_osint_entries
           WHERE severity IN (${placeholders}) AND dismissed = 0 AND tenantId = ?
           ORDER BY created_at DESC LIMIT 50`,
          [...allowedSeverities, portalTenantId]
        ) as any[];
        result.razorEntries = razorRows;
      }

      // Fetch country risks (tenant-scoped)
      if (portal.expose_country_risk) {
        let sql = "SELECT id, country_name, risk_rating, threat_summary, last_reviewed_at FROM country_risk_register WHERE tenantId = ?";
        const params: any[] = [portalTenantId];
        if (portal.allowed_countries) {
          const countries = portal.allowed_countries.split(",").map((c: string) => c.trim());
          const placeholders = countries.map(() => "?").join(",");
          sql += ` AND country_name IN (${placeholders})`;
          params.push(...countries);
        }
        sql += " ORDER BY risk_rating DESC LIMIT 50";
        const crRows = await rawQuery(sql, params) as any[];
        result.countryRisks = crRows;
      }

      // Fetch periodic reviews (tenant-scoped)
      if (portal.expose_periodic_reviews) {
        let sql = "SELECT id, review_ref, title, subject, review_type, status, sections_json, updated_at FROM periodic_reviews WHERE status = 'published' AND tenantId = ?";
        const params: any[] = [portalTenantId];
        if (portal.allowed_review_ids) {
          const ids = portal.allowed_review_ids.split(",").map((id: string) => parseInt(id.trim())).filter(Boolean);
          if (ids.length > 0) {
            const placeholders = ids.map(() => "?").join(",");
            sql += ` AND id IN (${placeholders})`;
            params.push(...ids);
          }
        }
        sql += " ORDER BY updated_at DESC LIMIT 20";
        const revRows = await rawQuery(sql, params) as any[];
        result.periodicReviews = revRows;
      }

      return result;
    }),
});
