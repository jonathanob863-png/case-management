# TriveraCore SaaS Groundwork

**Status:** Foundation laid — multi-tenancy schema created, ready for productisation  
**Last Updated:** April 2026

---

## 1. What Has Been Built

The SaaS groundwork establishes the foundational architecture required to transform TriveraCore from a single-organisation internal tool into a multi-tenant SaaS platform. The following components are now in place:

### 1.1 Multi-Tenancy Schema

Two new database tables have been created:

#### `tenants` Table
Stores client organisation records with the following fields:
- `id` — unique tenant identifier
- `name` — client organisation name (e.g. "Acme Corp Intelligence Team")
- `slug` — URL-safe identifier (e.g. "acme-corp")
- `plan` — subscription tier: `trial`, `starter`, `professional`, `enterprise`
- `status` — account status: `active`, `suspended`, `cancelled`
- `maxAnalysts` — per-plan analyst seat limit
- `maxRequestsPerMonth` — per-plan service request quota
- `customDomain` — optional custom domain (e.g. intel.acme.com)
- `logoUrl` — tenant-specific branding logo
- `primaryColor` — tenant-specific brand colour
- `contactEmail`, `billingEmail` — tenant admin contacts
- `stripeCustomerId`, `stripeSubscriptionId` — Stripe billing integration hooks
- `trialEndsAt` — trial expiry timestamp
- `createdAt`, `updatedAt` — audit timestamps

#### `tenant_invites` Table
Stores pending user invitations per tenant:
- `id` — invite identifier
- `tenantId` — which tenant the invite belongs to
- `email` — invitee email address
- `role` — role to be assigned on acceptance (`requester`, `analyst`, `manager`, `admin`)
- `token` — unique invite token for the acceptance URL
- `expiresAt` — invite expiry timestamp
- `acceptedAt` — acceptance timestamp (null if pending)
- `createdBy` — user ID of the inviter
- `createdAt` — invite creation timestamp

#### `users` Table Extension
The existing `users` table now includes:
- `tenantId` — foreign key linking each user to their tenant

**Default Tenant Created:**  
A "TriveraCore Default" tenant (slug: `default`) has been created with `enterprise` plan and unlimited quotas. All existing users have been assigned to this tenant, preserving the current single-organisation deployment.

---

## 2. What This Enables

With the multi-tenancy schema in place, TriveraCore can now support:

### 2.1 Tenant Isolation
- Every database query can be scoped by `tenantId` to ensure clients never see each other's data
- Cases, service requests, RAZOR entries, monitoring searches, GDPR records, and all other data can be filtered by tenant
- File storage (S3) can be organised by tenant prefix (e.g. `tenant-{id}/...`)

### 2.2 Per-Tenant Branding
- Each client can have their own logo, primary colour, and custom domain
- The TriveraCore landing page and Requester Portal can be white-labelled per tenant

### 2.3 Subscription Plans & Billing
- Stripe integration hooks (`stripeCustomerId`, `stripeSubscriptionId`) are ready to connect
- Plans can enforce limits: `maxAnalysts` (seat count), `maxRequestsPerMonth` (usage quota)
- Trial accounts can be time-limited via `trialEndsAt`

### 2.4 User Invitations
- Tenant admins can invite new users via the `tenant_invites` table
- Invites can pre-assign roles (`requester`, `analyst`, `manager`, `admin`)
- Invite tokens can be sent via email with an acceptance URL (e.g. `/accept-invite?token=...`)

---

## 3. What Still Needs to Be Built

To fully productise TriveraCore as a SaaS platform, the following work remains:

### 3.1 Tenant-Scoped Data Access
**Effort:** High  
**Impact:** Critical

Every tRPC procedure that queries or mutates data must be updated to include `tenantId` filtering. This applies to:
- All `cases`, `service_requests`, `razor_entries`, `monitoring_searches`, `gdpr_compliance`, `location_monitor`, `subject_monitoring`, `rss_feeds`, `notifications`, `analyst_capacity`, `case_time_logs`, `automated_reports`, `workspace_integrations`, and all other data tables

**Implementation pattern:**
```ts
// Before (single-tenant)
const cases = await db.select().from(casesTable).where(eq(casesTable.status, "active"));

// After (multi-tenant)
const cases = await db.select().from(casesTable)
  .where(and(
    eq(casesTable.tenantId, ctx.user.tenantId),
    eq(casesTable.status, "active")
  ));
```

**Risk:** Missing a single `tenantId` filter creates a data leak. This requires a full audit of every database query in the codebase.

---

### 3.2 Self-Service Registration
**Effort:** Medium  
**Impact:** High

Build a public sign-up flow:
1. `/signup` page — collect organisation name, admin email, password
2. Create a new tenant record with `plan: "trial"`, `status: "active"`, `trialEndsAt: Date.now() + 14 days`
3. Create the first user account with `role: "admin"`, `tenantId: newTenant.id`
4. Send a welcome email with onboarding steps
5. Redirect to the TriveraCore Analyst portal

**Optional:** Add email verification before activating the tenant.

---

### 3.3 Billing Integration (Stripe)
**Effort:** High  
**Impact:** Critical for revenue

Integrate Stripe for subscription billing:
1. Use `webdev_add_feature` with `feature="stripe"` to scaffold Stripe integration
2. Create Stripe products for each plan: Trial (free), Starter ($X/mo), Professional ($Y/mo), Enterprise (custom)
3. On sign-up, create a Stripe customer and store `stripeCustomerId` on the tenant
4. On plan upgrade, create a Stripe subscription and store `stripeSubscriptionId`
5. Handle Stripe webhooks for subscription events: `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted`
6. On payment failure or cancellation, update `tenants.status` to `suspended` or `cancelled`
7. Enforce plan limits: block new service requests if `maxRequestsPerMonth` is exceeded, block new analyst invites if `maxAnalysts` is exceeded

---

### 3.4 Tenant Admin Console
**Effort:** Medium  
**Impact:** High

Build a tenant admin dashboard accessible to users with `role: "admin"`:
- **Team Management** — invite users, assign roles, remove users
- **Billing** — view current plan, usage stats, upgrade/downgrade, payment method, invoices
- **Branding** — upload logo, set primary colour, configure custom domain
- **Settings** — organisation name, contact email, billing email
- **Usage Dashboard** — current month request count, analyst seat count, storage used

---

### 3.5 Tenant Invite Acceptance Flow
**Effort:** Low  
**Impact:** Medium

Build the invite acceptance flow:
1. `/accept-invite?token=...` page — validate token, show tenant name and role
2. If user is not logged in, prompt to sign in or create an account
3. On acceptance, update `tenant_invites.acceptedAt`, create or link the user account with `tenantId` and `role`
4. Redirect to the appropriate portal (Requester, Analyst, or Command)

---

### 3.6 Plan Enforcement & Usage Metering
**Effort:** Medium  
**Impact:** High

Enforce subscription plan limits:
- **Analyst seat limit** — block new analyst invites if `tenants.maxAnalysts` is reached
- **Request quota** — block new service requests if `tenants.maxRequestsPerMonth` is exceeded for the current month
- **Feature gating** — hide or disable features based on plan (e.g. Workspace Integrations only on Professional+, Custom Domain only on Enterprise)
- **Usage dashboard** — show current usage vs. limits in the Tenant Admin Console

---

### 3.7 Custom Domain Support
**Effort:** High  
**Impact:** Medium (nice-to-have for Enterprise clients)

Allow Enterprise clients to use their own domain (e.g. `intel.acme.com`):
1. Tenant admin enters custom domain in Tenant Admin Console
2. System generates DNS instructions (CNAME record pointing to TriveraCore)
3. Verify DNS propagation
4. Issue SSL certificate (Let's Encrypt or Cloudflare)
5. Route requests from custom domain to the correct tenant based on `tenants.customDomain`

---

### 3.8 SOC 2 / ISO 27001 Compliance
**Effort:** Very High  
**Impact:** Critical for Enterprise sales

Pursue security certifications:
- **SOC 2 Type II** — audit of security controls, typically 6-12 months
- **ISO 27001** — information security management system certification
- **GDPR compliance** — already partially built (GDPR Compliance module), needs formal DPO review
- **Penetration testing** — third-party security audit
- **Data residency** — offer EU/US/APAC data centre options for Enterprise clients

---

### 3.9 Client Onboarding & Documentation
**Effort:** Medium  
**Impact:** High

Build self-service onboarding:
- **Onboarding wizard** — step-by-step setup after sign-up (invite team, configure branding, submit first request)
- **Help centre** — public documentation site (how to use TriveraCore, FAQs, API docs)
- **In-app tooltips** — contextual help for first-time users
- **Sample data** — pre-populate trial accounts with example cases, reports, and monitoring searches

---

### 3.10 API for Programmatic Access
**Effort:** High  
**Impact:** Medium (valuable for Enterprise clients)

Expose a REST or GraphQL API for clients to:
- Submit service requests programmatically
- Query case status and retrieve completed reports
- Configure monitoring searches and retrieve alerts
- Integrate TriveraCore into their own internal tools

---

## 4. Deployment Considerations

### 4.1 Database Migration Strategy
When deploying tenant isolation:
- **Backward compatibility** — the `tenantId` column on `users` and all data tables must be nullable initially
- **Migration script** — assign all existing data to the "default" tenant
- **Gradual rollout** — enable tenant filtering per-module (e.g. Cases first, then RAZOR, then Monitoring)

### 4.2 Infrastructure Scaling
- **Database** — TiDB (current) is already horizontally scalable
- **File storage** — S3 is already in use, add tenant prefix to all file keys
- **Session management** — current cookie-based auth works, consider JWT for API access
- **Rate limiting** — add per-tenant rate limiting to prevent abuse

### 4.3 Monitoring & Observability
- **Per-tenant metrics** — track request volume, error rate, response time per tenant
- **Billing alerts** — notify when a tenant approaches their plan limits
- **Security alerts** — detect anomalous behaviour (e.g. sudden spike in requests, failed login attempts)

---

## 5. Recommended Roadmap

### Phase 1 — MVP SaaS (3-4 months)
1. Tenant-scoped data access (audit all queries, add `tenantId` filtering)
2. Self-service registration flow
3. Tenant invite acceptance flow
4. Stripe billing integration (Trial, Starter, Professional plans)
5. Plan enforcement (analyst seat limit, request quota)
6. Tenant Admin Console (team management, billing, branding)

### Phase 2 — Enterprise Features (2-3 months)
7. Custom domain support
8. API for programmatic access
9. Advanced usage dashboard (per-analyst metrics, cost allocation)
10. White-label branding (full UI customisation)

### Phase 3 — Compliance & Scale (6-12 months)
11. SOC 2 Type II certification
12. ISO 27001 certification
13. Data residency options (EU, US, APAC)
14. Penetration testing and security hardening
15. Help centre and self-service onboarding wizard

---

## 6. Current State Summary

| Component | Status | Notes |
|---|---|---|
| Multi-tenancy schema | ✅ Complete | `tenants`, `tenant_invites`, `users.tenantId` |
| Default tenant created | ✅ Complete | All existing users assigned to "default" tenant |
| Tenant-scoped queries | ❌ Not started | Requires full codebase audit |
| Self-service registration | ❌ Not started | `/signup` flow needed |
| Billing integration | ❌ Not started | Stripe scaffolding available via `webdev_add_feature` |
| Tenant Admin Console | ❌ Not started | New page required |
| Invite acceptance flow | ❌ Not started | `/accept-invite` page needed |
| Plan enforcement | ❌ Not started | Middleware + usage metering required |
| Custom domain support | ❌ Not started | DNS + SSL automation required |
| SOC 2 / ISO 27001 | ❌ Not started | 6-12 month effort |

---

## 7. Next Steps

To continue the SaaS transformation:
1. **Audit all tRPC procedures** — identify every database query that needs `tenantId` filtering
2. **Build self-service registration** — `/signup` page and tenant creation flow
3. **Integrate Stripe** — use `webdev_add_feature` with `feature="stripe"` to scaffold billing
4. **Build Tenant Admin Console** — team management, billing, branding
5. **Test multi-tenancy** — create a second test tenant and verify full data isolation

---

**End of SaaS Groundwork Documentation**
