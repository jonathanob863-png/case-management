# Changelog

All notable changes to TriveraCore are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

---

## [2.4.0] — 2026-04-06

### Added
- **Agentic AI Investigation** — `server/routers/agenticInvestigation.ts` + `AgenticInvestigationPanel.tsx`: 6-step LLM chain (background research → risk assessment → evidence analysis → findings → recommendations → executive summary) with dependency graph, real-time progress, per-section regeneration, and copy-to-clipboard
- **Role-Based Dashboard Presets** — `server/routers/dashboardPresets.ts` + `DashboardPresets.tsx`: admins define default widget layouts per role (analyst/manager/admin), push presets to all users of a role, fallback chain (personal → role preset → built-in default)
- **Case Evidence Folder** — `server/routers/caseEvidence.ts` + `CaseEvidencePanel.tsx`: per-case S3-backed evidence locker with upload, metadata (category, classification, description), download, soft-delete, and audit trail; gated per tenant + case
- **`rawTransaction()` helper** — `server/rawDb.ts`: shared connection pool transaction wrapper with auto-commit/rollback, replacing 8 manual `pool.getConnection()` patterns
- **18 new SOP documents** — total SOP library: 85 (up from 67), covering GDPR compliance gate, domain management, global search, workflow stages, stream view, location monitor, subject monitoring, JML tracker, entity graph, custom dashboard, regulatory monitor, GDPR compliance, ISO 27009, MCP security, data classification, requester portal, tenant admin, case workflow
- **12 new video entries** — Videos page now covers 40 features across 6 sections (Case Evidence, AI Investigation, Due Diligence, Operations Metrics, Custom Dashboard, Compliance Workspace, AI Governance, Entity Graph, Detection Engine, Dashboard Presets, Domain Management)
- **Smart empty states** — contextual Getting Started cards on CMS Dashboard, T&D Tracker, and SOP Bot with feature discovery icons and direct CTA buttons

### Changed
- **DDRS → "Due Diligence Report"** — 121+ display text references renamed across 53 files; internal code identifiers (`ddrs`) preserved for stability
- **CMS Dashboard modernised** — expanded case detail restructured from 10+ vertically stacked sections into 4 tabs (Overview, Investigation, Activity, Actions); sticky filter bar; date range filter added
- **SOP page redesigned** — categories default to collapsed (accordion pattern), auto-expand on search/filter, sticky search bar, enhanced empty state
- **T&D Tracker upgraded** — area-of-focus filter, date quick-filter chips (All/Today/This Week/Overdue), "Done This Week" stat, sticky filter bar
- **MonthlyReport Chart.js upgrade** — replaced unicode sparklines with proper Chart.js trend visualisations for Products, Hi-Priority Cases, Total Hours, and Staffing metrics
- **Connection pool migration** — 8 routers (cms, customDashboard, entityGraph, jml, locationMonitor, periodicReviews, razor, subjectMonitoring) migrated from manual `pool.getConnection()` / `START TRANSACTION` to `rawTransaction()`
- **Workflow auto-advance** — cases auto-progress through stages on 4 trigger points: analyst assignment, report launch, submit for review, QC approval

### Fixed
- Eliminated connection leak risks across 8 routers by replacing manual connection management with shared pool transactions
- Removed unused `mysql2` import from `subjectMonitoring.ts`

---

## [Unreleased]

### Added
- `ENV_VARS.md` — complete environment variable reference with descriptions and defaults
- `SETUP.md` — 5-step self-hosting quickstart guide
- `server/cache.ts` — Redis/in-process LRU cache helper with automatic fallback
- `server/trpcErrors.test.ts` — enforces correct TRPCError code classification across all routers
- `server/hub.liveMetrics.test.ts` — 5 tests for hub.getLiveMetrics response shape and null handling
- `server/auth.register.test.ts` — ALLOW_REGISTRATION guard tests
- `server/auth.forgotPassword.test.ts` — forgot-password and reset-password flow tests
- `express-rate-limit` — rate limiting on `/api/trpc` (300 req/min) and auth endpoints (20 req/15 min)
- `ioredis` — optional Redis caching for high-frequency queries (`getLiveMetrics` cached 30s per tenant)
- `server/_core/types/oauthTypes.ts` — renamed from `manusTypes.ts` for clarity

### Changed
- **Multi-tenant row isolation** — `tenantId` column added to all 63 data tables; 204 query sites across 36 routers now filter by `ctx.user.tenantId`
- **TRPCError classification** — 168 raw `new Error()` throws converted to typed `TRPCError` with correct codes (`NOT_FOUND`, `FORBIDDEN`, `BAD_REQUEST`, `CONFLICT`, `INTERNAL_SERVER_ERROR`)
- **Zod input bounds** — 713 unbounded `z.string()` fields now have `.max()` limits to prevent oversized payloads
- **DB connection pool** — `rawDb.ts` pool raised from 10 → 50 connections with `keepAlive` enabled
- **N+1 fix** — `isoAudit.ts` overdue-action scanner now uses a single bulk `UPDATE ... WHERE id IN (...)` instead of per-row queries
- **`getLiveMetrics` caching** — wrapped with `cacheWrap(key, TTL.LIVE_METRICS)` keyed by `tenantId`; 30s TTL
- **DB indexes** — 17 indexes added: `tenantId` on all major tables, `status`/`createdAt`/`caseId` on high-query columns
- **`README.md`** — rewritten to remove all Manus platform references; reflects self-hosted-first architecture
- **`server/_core/env.ts`** — rewritten with accurate documentation; removed Manus-specific comments
- **`drizzle/schema.ts`** — removed "IIC" team-specific section labels; updated column comments

### Removed / Replaced
- **Manus Forge dependency** — all `BUILT_IN_FORGE_API_*` calls replaced with `OPENAI_API_KEY`/`OPENAI_API_URL`
- **`server/_core/types/manusTypes.ts`** — renamed to `oauthTypes.ts`
- **Hardcoded `jonathanob@meta.com`** placeholder — sidebar and onboarding forms updated to use `user.email` / `example.com`
- **"Sign in with Manus OAuth"** button text → "Sign in with SSO"
- **`PlatformDocs.tsx`** — 6 Manus-specific references updated in tech stack table and auth description
- **`DeploymentSettings.tsx`** — removed `manus-forge` provider label

---

## Phase History

| Phase | Description |
|---|---|
| Phase 8 | Manus Forge dependency removal — `llm.ts`, `voiceTranscription.ts`, `systemRouter.ts`, `imageGeneration.ts` |
| Phase 9 | Deep audit — `env.ts`, `sdk.ts`, `localAuth.ts`, `schema.ts`, `const.ts`, `LocalLogin.tsx`, `Onboarding.tsx`, `PlatformDocs.tsx` |
| Phase 10 | File rename (`manusTypes.ts` → `oauthTypes.ts`), `README.md` rewrite, `SETUP.md` creation |
| Phase 11 | Systematic debug pass — TRPCError classification, rate limiting, N+1 fix, new test coverage |
| Phase 12 | Multi-tenant implementation — schema migration, 204 tenantId query filters, Zod bounds, DB indexes, Redis caching |
