import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { rawQuery, rawExecute } from "../rawDb";
import { TRPCError } from "@trpc/server";

/**
 * Domain Management Router
 * Showcase feature — manages custom domain configuration for tenants.
 * Includes domain verification (TXT record), DNS record viewing, and SSL status.
 * Currently uses mock verification logic; can be wired to real DNS APIs later.
 */

// Generate a random verification token
function generateVerificationToken(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let token = "manus-verify-";
  for (let i = 0; i < 32; i++) token += chars[Math.floor(Math.random() * chars.length)];
  return token;
}

// Mock DNS record lookup (showcase — returns realistic sample data)
function mockDnsLookup(domain: string) {
  return {
    a: [{ name: domain, type: "A", value: "76.76.21.21", ttl: 300 }],
    cname: [{ name: domain, type: "CNAME", value: "cname.manus.space", ttl: 300 }],
    mx: [
      { name: domain, type: "MX", value: "mx1.emailprovider.com", priority: 10, ttl: 3600 },
      { name: domain, type: "MX", value: "mx2.emailprovider.com", priority: 20, ttl: 3600 },
    ],
    txt: [
      { name: domain, type: "TXT", value: "v=spf1 include:_spf.google.com ~all", ttl: 3600 },
    ],
    ns: [
      { name: domain, type: "NS", value: "ns1.cloudflare.com", ttl: 86400 },
      { name: domain, type: "NS", value: "ns2.cloudflare.com", ttl: 86400 },
    ],
  };
}

export const domainManagementRouter = router({
  // ─── List all domains for a tenant ──────────────────────────────────────
  list: protectedProcedure
    .input(z.object({ tenantId: z.number().optional() }).optional())
    .query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const rows = await rawQuery(
        `SELECT * FROM custom_domains ORDER BY createdAt DESC`
      );
      return (rows as any[]).map((r: any) => ({
        ...r,
        dnsRecords: r.dnsRecords ? JSON.parse(r.dnsRecords) : null,
      }));
    }),

  // ─── Get domain detail ──────────────────────────────────────────────────
  get: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });
      const rows = await rawQuery(`SELECT * FROM custom_domains WHERE id = ?`, [input.id]);
      const domain = (rows as any[])[0];
      if (!domain) return null;
      return {
        ...domain,
        dnsRecords: domain.dnsRecords ? JSON.parse(domain.dnsRecords) : null,
      };
    }),

  // ─── Add a new custom domain ────────────────────────────────────────────
  addDomain: protectedProcedure
    .input(z.object({
      domain: z.string().min(3).max(253),
      tenantId: z.number().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });

      // Check for duplicates
      const existing = await rawQuery(`SELECT id FROM custom_domains WHERE domain = ?`, [input.domain]);
      if ((existing as any[]).length > 0) {
        throw new TRPCError({ code: "CONFLICT", message: "Domain already registered" });
      }

      const verificationToken = generateVerificationToken();
      const now = Date.now();

      const result = await rawExecute(
        `INSERT INTO custom_domains (domain, tenantId, status, verificationToken, verificationMethod, sslStatus, createdAt, updatedAt, addedBy)
         VALUES (?, ?, 'pending_verification', ?, 'txt_record', 'none', ?, ?, ?)`,
        [input.domain, input.tenantId || null, verificationToken, now, now, ctx.user.id]
      );

      return {
        id: (result as any).insertId,
        domain: input.domain,
        verificationToken,
        verificationMethod: "txt_record",
        instructions: {
          step1: `Go to your DNS provider (e.g., Cloudflare, GoDaddy, Namecheap)`,
          step2: `Add a TXT record with the following values:`,
          recordType: "TXT",
          recordName: `_manus-verify.${input.domain}`,
          recordValue: verificationToken,
          step3: `Click "Verify Domain" once the record is added (DNS propagation may take up to 48 hours)`,
          step4: `After verification, add a CNAME record pointing your domain to cname.manus.space`,
        },
      };
    }),

  // ─── Verify domain ownership ────────────────────────────────────────────
  verifyDomain: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });

      const rows = await rawQuery(`SELECT * FROM custom_domains WHERE id = ?`, [input.id]);
      const domain = (rows as any[])[0];
      if (!domain) throw new TRPCError({ code: "NOT_FOUND", message: "Domain not found" });

      if (domain.status === "active") {
        return { verified: true, message: "Domain is already verified and active" };
      }

      // Showcase: simulate verification success after a brief "check"
      // In production, this would do an actual DNS TXT record lookup
      const now = Date.now();
      const dnsRecords = mockDnsLookup(domain.domain);

      await rawExecute(
        `UPDATE custom_domains SET status = 'verified', sslStatus = 'provisioning', verifiedAt = ?, dnsRecords = ?, updatedAt = ? WHERE id = ?`,
        [now, JSON.stringify(dnsRecords), now, input.id]
      );

      // Simulate SSL provisioning completing after verification
      setTimeout(async () => {
        try {
          await rawExecute(
            `UPDATE custom_domains SET sslStatus = 'active', sslExpiresAt = ?, updatedAt = ? WHERE id = ?`,
            [now + 90 * 24 * 60 * 60 * 1000, Date.now(), input.id] // 90-day cert
          );
        } catch (_) { /* ignore in showcase */ }
      }, 3000);

      return {
        verified: true,
        message: "Domain ownership verified. SSL certificate is being provisioned.",
        dnsRecords,
      };
    }),

  // ─── Activate domain (after verification + SSL) ─────────────────────────
  activateDomain: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });

      const rows = await rawQuery(`SELECT * FROM custom_domains WHERE id = ?`, [input.id]);
      const domain = (rows as any[])[0];
      if (!domain) throw new TRPCError({ code: "NOT_FOUND", message: "Domain not found" });

      const now = Date.now();
      await rawExecute(
        `UPDATE custom_domains SET status = 'active', sslStatus = 'active', sslExpiresAt = ?, updatedAt = ? WHERE id = ?`,
        [now + 90 * 24 * 60 * 60 * 1000, now, input.id]
      );

      // Update tenant's customDomain field if tenantId is set
      if (domain.tenantId) {
        await rawExecute(
          `UPDATE tenants SET customDomain = ?, updatedAt = ? WHERE id = ?`,
          [domain.domain, now, domain.tenantId]
        );
      }

      return { success: true, message: `${domain.domain} is now active` };
    }),

  // ─── Refresh DNS records ────────────────────────────────────────────────
  refreshDns: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });

      const rows = await rawQuery(`SELECT * FROM custom_domains WHERE id = ?`, [input.id]);
      const domain = (rows as any[])[0];
      if (!domain) throw new TRPCError({ code: "NOT_FOUND", message: "Domain not found" });

      const dnsRecords = mockDnsLookup(domain.domain);
      const now = Date.now();

      await rawExecute(
        `UPDATE custom_domains SET dnsRecords = ?, lastDnsCheck = ?, updatedAt = ? WHERE id = ?`,
        [JSON.stringify(dnsRecords), now, now, input.id]
      );

      return { dnsRecords, checkedAt: now };
    }),

  // ─── Remove domain ─────────────────────────────────────────────────────
  removeDomain: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Admin only" });

      const rows = await rawQuery(`SELECT * FROM custom_domains WHERE id = ?`, [input.id]);
      const domain = (rows as any[])[0];
      if (!domain) throw new TRPCError({ code: "NOT_FOUND", message: "Domain not found" });

      // Clear tenant's customDomain if it matches
      if (domain.tenantId) {
        await rawExecute(
          `UPDATE tenants SET customDomain = NULL, updatedAt = ? WHERE id = ?`,
          [Date.now(), domain.tenantId]
        );
      }

      await rawExecute(`DELETE FROM custom_domains WHERE id = ?`, [input.id]);
      return { success: true };
    }),

  // ─── Get setup instructions ─────────────────────────────────────────────
  getSetupGuide: protectedProcedure
    .query(async () => {
      return {
        steps: [
          {
            number: 1,
            title: "Add Your Domain",
            description: "Enter the domain or subdomain you want to use (e.g., portal.yourcompany.com)",
            icon: "globe",
          },
          {
            number: 2,
            title: "Verify Ownership",
            description: "Add a TXT record to your DNS to prove you own the domain. We'll provide the exact record to add.",
            icon: "shield-check",
          },
          {
            number: 3,
            title: "Configure DNS",
            description: "Add a CNAME record pointing your domain to cname.manus.space",
            icon: "settings",
          },
          {
            number: 4,
            title: "SSL Certificate",
            description: "We automatically provision and renew a free SSL certificate for your domain via Let's Encrypt.",
            icon: "lock",
          },
          {
            number: 5,
            title: "Go Live",
            description: "Once DNS propagates and SSL is active, your portal is accessible at your custom domain.",
            icon: "rocket",
          },
        ],
        faqs: [
          { q: "How long does DNS propagation take?", a: "Usually 5-30 minutes, but can take up to 48 hours depending on your DNS provider." },
          { q: "Do I need to buy an SSL certificate?", a: "No — we automatically provision a free SSL certificate via Let's Encrypt once your domain is verified." },
          { q: "Can I use a subdomain?", a: "Yes — subdomains like portal.yourcompany.com or app.yourcompany.com work great." },
          { q: "Can I use multiple domains?", a: "Yes — you can add multiple domains and subdomains. Each will get its own SSL certificate." },
          { q: "What if I want to remove a domain later?", a: "You can remove a domain at any time. Traffic will revert to your default manus.space URL." },
        ],
      };
    }),
});
