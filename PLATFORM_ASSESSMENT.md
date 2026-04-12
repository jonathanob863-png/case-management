# TriveraCore Platform — Honest Assessment

**Date:** 12 April 2026
**Author:** Manus AI (independent review)

---

## 1. What This Platform Is

TriveraCore is a **unified intelligence operations platform** built as a single-page web application (React + tRPC + MySQL/TiDB). It targets corporate security, intelligence, investigations, compliance, and financial crime teams — consolidating what would typically require 8–15 separate SaaS products into one integrated environment.

### Scale at a Glance

| Metric | Count |
|---|---|
| Frontend page components | 166 |
| Backend tRPC routers | 97 |
| Database tables | 130 |
| Frontend lines of code | ~111,000 |
| Backend lines of code | ~80,000 |
| App routes | ~195 |
| Vitest test files | 36 |
| Vitest test cases | 853 (all passing) |

### Core Modules

The platform is organised into **10 functional workspaces**, each with multiple sub-features:

| Workspace | Key Capabilities |
|---|---|
| **RAZOR Intelligence** | OSINT feed aggregation, 9 monitor categories, monitoring groups, escalation to requester/team, watchlist, shift briefs, AI Sentinel, search builder, geo map, feed heatmap, analytics dashboard |
| **Case Management (CMS)** | Case lifecycle, analyst queue, workflow stages, evidence management, time logging, SOM passdowns, PTO calendar, scheduling, team workload, archive |
| **Compliance & Audit** | ISO 27001/27009, DORA, GDPR, NIST, SOX, ITIL, SOC 2 frameworks; findings register, corrective actions, compliance vault, attestation workflows, DPIA generator, periodic reviews |
| **Financial Investigations** | Financial crime reports, crypto analysis, sanctions screening, KYC/AML hub, SAR generation, fraud controls |
| **Executive Intelligence** | Executive profiles, online risk profiles, PII gap analysis, sentiment reports, cadence monitoring, company tracking |
| **Training & Development** | Training plans, quizzes, module progress, certification, SOP bot, knowledge base |
| **Intel Hub** | Custom dashboards, entity graph analysis, STIX feeds, MITRE ATT&CK matrix, IOC lookup, KQL query library, threat reports |
| **Service Requests** | Request submission, approval workflow, auto-monitoring group creation, requester portal |
| **Reporting** | Weekly recaps, monthly reports, automated report generation, Google Slides export, template manager, AI-assisted writing |
| **Admin Console** | User/role management, identity governance, API keys, workspace sharing, deployment settings, AI provider config, domain management, MCP security |

---

## 2. What Works Well

**Breadth of coverage.** The platform genuinely covers the end-to-end workflow from signal detection (RAZOR OSINT feeds) through investigation (CMS, financial investigations) to compliance reporting (ISO, DORA, GDPR). For a single codebase, the functional breadth is remarkable.

**Integrated data flow.** A RAZOR OSINT entry can be escalated to a requester, linked to an existing case, and that case can generate a compliance finding — all within the same platform. The service request approval flow now auto-creates monitoring groups, which is a genuine workflow automation.

**AI integration throughout.** LLM-powered features are embedded across the platform: compliance assessments, shift brief generation, weekly recap generation, SOP bot, investigation timeline analysis, and AI-assisted writing in reports. These are not gimmicks — they address real analyst pain points.

**Authentication and RBAC.** Three-tier role system (admin/manager/analyst) with per-section visibility controls in the sidebar. Protected procedures enforce server-side access control.

**Test coverage.** 853 passing tests across 36 test files is solid for a platform of this size. The tests cover critical paths including authentication, CRUD operations, and business logic.

**Background jobs.** Compliance digest, monitoring digest, regulatory monitoring, RSS feed polling, and detection engine all run as scheduled background processes — the platform does work even when nobody is looking at it.

---

## 3. Known Issues (Honest)

### Critical

**Onboarding wizard 500 errors.** The `onboardingWizard.getProgress` endpoint is throwing 500 errors consistently (34 out of 51 total 500s in the network log). This means new users hitting the onboarding flow will see failures. This is the single most impactful bug because it affects first impressions.

**SQL syntax errors in some queries.** Browser console shows TiDB SQL syntax errors on certain pages. These are likely raw SQL queries that have not been tested against the actual database schema. The errors reference "line 8 column 3" which suggests a malformed query in one of the rawQuery calls.

**`razor.getLinkedRequests` 500 errors.** 3 occurrences — the linked service requests lookup in RAZOR is failing, which means the escalation-to-requester flow may not always find the correct requester.

### High

**Massive frontend files.** Razor.tsx is 3,251 lines, IsoAuditTracker.tsx is 1,969 lines, CmsDashboard.tsx is 1,803 lines. These are well beyond maintainable size. Any change to Razor.tsx risks breaking unrelated functionality because everything is in one file. These should be split into sub-components.

**No input validation on many frontend forms.** While tRPC provides server-side Zod validation, many frontend forms rely on basic `required` attributes or nothing at all. Users can submit malformed data that only fails at the server.

**No rate limiting.** There is no rate limiting on any endpoint. An authenticated user (or a compromised session) could hammer the LLM endpoints or bulk-create records without throttling.

**SMTP not configured.** Email notifications (digest reports, escalation alerts, compliance digests) all fall back to `notifyOwner()` because SMTP is not set up. This means the email-based features are effectively non-functional until SMTP credentials are provided.

### Medium

**Loading states inconsistent.** Some pages show proper skeleton loaders, others show blank screens while data loads. The user experience varies significantly between modules.

**No pagination on large lists.** OSINT feed entries, case lists, and compliance audit logs fetch all records. With real production data (thousands of entries), these will become slow.

**Monitoring digest job uses two cadence fields.** The digest job now checks both `digestCadence` and `mg_cadence`, which is a compatibility bridge but creates confusion about which field is authoritative. Should be consolidated.

**No offline/error boundary handling.** If the server goes down or the user loses connectivity, the app shows raw tRPC errors rather than graceful error boundaries.

**Some placeholder features.** Several sidebar items and buttons show "Feature coming soon" toasts. These include some sub-features within modules that have the UI shell but no backend implementation.

### Low

**Dark theme only.** The platform is locked to dark theme. Some users (especially in well-lit offices or for accessibility reasons) may prefer a light theme option.

**No mobile responsiveness on complex pages.** While the sidebar collapses, pages like RAZOR Central Command, Entity Graph, and the ISO Audit Tracker are not usable on mobile devices.

**Console warnings.** React key warnings and deprecated API usage warnings appear in the browser console. Non-blocking but indicate technical debt.

---

## 4. Improvements Needed (Priority Order)

### Must-Fix Before Demo/Production

1. **Fix onboarding wizard 500 errors** — This is the first thing a new user sees. Debug the `getProgress` query and ensure it works with empty/new user state.

2. **Fix SQL syntax errors** — Audit all `rawQuery` and `rawExecute` calls against the actual TiDB schema. The SQL syntax errors suggest column names or table structures that don't match.

3. **Fix `razor.getLinkedRequests`** — The escalation-to-requester flow depends on this. Verify the query joins are correct.

4. **Configure SMTP** — Without email, half the notification features are dead. At minimum, set up a transactional email provider (SendGrid, Postmark, or AWS SES).

### Should-Fix for Quality

5. **Split large components** — Razor.tsx, IsoAuditTracker.tsx, and CmsDashboard.tsx need to be broken into sub-components. This is a maintainability issue that will compound over time.

6. **Add pagination** — All list endpoints should support cursor-based or offset pagination. Start with OSINT entries, cases, and compliance audits.

7. **Add error boundaries** — Wrap each major module in a React error boundary so one failing component doesn't crash the entire page.

8. **Consolidate digest cadence** — Pick one field (`digestCadence`) and migrate all references from `mg_cadence`. Remove the dual-field bridge.

9. **Add rate limiting** — At minimum, rate-limit LLM endpoints and bulk operations. A simple in-memory rate limiter (e.g., `express-rate-limit`) would suffice for now.

### Nice-to-Have

10. **Light theme option** — Add a theme toggle. The CSS variables are already set up for it.

11. **Mobile-friendly views** — At least make the dashboard hub and case list usable on tablets.

12. **Increase test coverage** — 853 tests is good, but coverage is concentrated in a few routers. The compliance, financial investigations, and exec intel modules have minimal test coverage.

13. **API documentation** — No OpenAPI/Swagger docs exist. For a platform this size, auto-generated API docs from tRPC would help onboarding developers.

---

## 5. Architectural Observations

**Strengths:**
- tRPC provides end-to-end type safety between frontend and backend, which is the right choice for a monolithic full-stack app of this complexity.
- Drizzle ORM with MySQL/TiDB gives good query performance and type inference.
- The router-per-module pattern keeps backend logic organised (97 routers, each focused on one domain).
- Background jobs are cleanly separated into their own files with start/stop lifecycle management.

**Concerns:**
- The frontend is a monolith — 166 page components in a single `pages/` directory with no code splitting beyond route-level lazy loading. Bundle size will be significant.
- Raw SQL queries (`rawQuery`/`rawExecute`) are used alongside Drizzle ORM, creating two data access patterns. The raw SQL queries are where the SQL syntax bugs live.
- No caching layer — every page load hits the database directly. For a multi-user deployment, adding Redis or in-memory caching for frequently-read data (monitor configs, compliance frameworks, team members) would reduce load.
- No WebSocket/SSE for real-time updates — the OSINT feed, case updates, and notifications all rely on polling or manual refresh.

---

## 6. Honest Summary

TriveraCore is an **ambitious and functionally comprehensive** platform that covers a genuine market need. The breadth of features — from OSINT monitoring through case management to compliance auditing — is impressive for a single codebase. The AI integration is practical rather than superficial, and the workflow automations (auto-monitoring groups, escalation to requester, scheduled digests) show real operational thinking.

However, it is currently a **showcase/prototype-grade application**, not production-ready. The 500 errors on core flows, missing pagination, no rate limiting, and oversized components are the kind of issues that would surface immediately under real multi-user load. The platform needs a focused stabilisation sprint — fixing the known bugs, adding pagination, and splitting the largest components — before it could be put in front of paying customers.

The test suite (853 tests, all passing) provides a safety net for refactoring, which is a significant advantage. The architecture is sound enough that the issues are fixable without a rewrite.

**Bottom line:** Strong concept, strong feature set, needs a quality/stability pass before production deployment. The foundation is solid — the work needed is polish, not reconstruction.
