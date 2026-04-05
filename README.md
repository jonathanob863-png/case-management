# TriveraCore — Intelligence Operations Platform

TriveraCore is a unified, full-stack operations platform built for intelligence, investigations, executive protection, compliance, and case management teams. It consolidates over 120 operational modules — including case lifecycle management, OSINT monitoring, regulatory compliance across 6 frameworks, financial crime analysis, sanctions screening, identity governance, HR investigations, KYC/AML due diligence, automated training plans, project management, and AI-powered reporting — into a single authenticated web application with 9 dedicated workspaces.

The platform ships with 130 page components, 82 tRPC routers, 67 standard operating procedures, 75 reusable UI components, 267 automated tests across 21 test suites, and 11 scheduled background jobs. All modules share a common authentication layer, notification system, activity audit log, tenant isolation, and role-based access control.

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Workspace Architecture](#workspace-architecture)
4. [Module Reference](#module-reference)
5. [Architecture](#architecture)
6. [Database](#database)
7. [Authentication](#authentication)
8. [Scheduled Jobs](#scheduled-jobs)
9. [Notification Rules Engine](#notification-rules-engine)
10. [File Storage](#file-storage)
11. [LLM Integration](#llm-integration)
12. [Report System](#report-system)
13. [Template Manager](#template-manager)
14. [Training System](#training-system)
15. [Project Management](#project-management)
16. [Security Architecture](#security-architecture)
17. [Multi-Tenancy](#multi-tenancy)
18. [Development Setup](#development-setup)
19. [Environment Variables](#environment-variables)
20. [Testing](#testing)
21. [Deployment](#deployment)
22. [Roadmap](#roadmap)

---

## Overview

TriveraCore is designed for operational teams that need a single pane of glass across:

- **Case management** — intake via service request forms, triage, SLA tracking with breach escalation, analyst assignment with shift-aware scheduling, kanban workflow (Requested through Delivered), template-driven checklists, @mention notifications, AI-powered weekly recap generation, and Google Slides export
- **OSINT and intelligence** — RAZOR feed monitoring with 9 configurable monitors, RSS ingestion with AI threat classification, geo-intel mapping with country risk choropleth, subject profiling, intel collection planning, saved search scheduling, shift briefs, and watchlist management
- **Regulatory compliance** — ISO 27001, GDPR, NIST CSF, SOX, SOC 2, and ITIL audit tracking with findings registers, corrective action management, MCA/RCSA attestation workflows, document vault, and periodic review scheduling
- **Financial crime** — PEP/sanctions screening via OpenSanctions API, MLRO workflows, crypto investigation reporting with on-chain toolkit, SAR drafting, and transaction monitoring review
- **Executive protection** — executive intelligence monitoring, online risk profiling, PII exposure tracking with data broker removal, digital footprint scanning across 50+ platforms, sentiment analysis, and impersonation detection
- **Investigations** — HR workplace investigations with 5W methodology, supply chain risk assessment, background investigations (court, insurance, employment, asset trace, missing person), entity relationship graphing, and country risk profiling
- **KYC/AML** — customer due diligence profiles, risk scoring, enhanced due diligence workflows, corporate registry lookup via Companies House API, and compliance reporting
- **Identity and access** — role-based access control, JML lifecycle (Joiner/Mover/Leaver), access reviews with expiry tracking, and SIEM event monitoring
- **Operational analytics** — team workload distribution, hours capacity planning, scorecard KPIs with anomaly detection, cost-per-case analytics, automated report generation with approval pipeline, and project management with Kanban and Gantt views
- **Training** — automated training plan generation from SOPs, progressive lifecycle scheduling (Learn through Sign-off), day-by-day calendars with SOP links, and progress tracking

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Tailwind CSS 4, shadcn/ui (Radix UI), Wouter routing, Chart.js, D3.js, Sonner (toasts) |
| **API layer** | tRPC 11 (end-to-end type safety, no REST boilerplate) |
| **Backend** | Node.js 22, Express 4, TypeScript 5.9 |
| **Database** | MySQL / TiDB (Drizzle ORM for schema tables, raw mysql2 pool for legacy tables) |
| **Auth** | Email + Password (bcryptjs, self-hosted) or OAuth 2.0 / SSO (JWT session cookies) |
| **File storage** | AWS S3 (or any S3-compatible store — Cloudflare R2, MinIO) |
| **AI/LLM** | OpenAI API or any OpenAI-compatible endpoint (Azure OpenAI, Ollama, LM Studio) |
| **Maps** | Google Maps JavaScript API with geocoding, directions, and choropleth overlays |
| **Email** | SMTP (nodemailer) with HTML templates for notifications, escalations, and reports |
| **Testing** | Vitest — 267 tests across 21 test suites |
| **Build** | Vite (frontend), esbuild (server bundle) |
| **Typography** | Playfair Display (headings), Inter (body), JetBrains Mono (code) via Google Fonts |

---

## Workspace Architecture

TriveraCore organises its 120+ modules into 9 dedicated workspaces, each with its own sidebar navigation. The workspace is automatically detected based on the current URL path.

| Workspace | Description | Key Modules |
|---|---|---|
| **Case Management** | Full case lifecycle management | Cases, Analyst Queue, Case Stream, Review Workflow, Service Requests, Requester Portal |
| **RAZOR Intelligence** | OSINT monitoring and threat analysis | Central Command, 9 Monitors, Geo Map, Search Builder, RAZOR AI (Sentinel), Escalations, Shift Brief, Watchlist, Feed Sources, Intel Collection Plan |
| **Executive Protection** | Executive risk and digital footprint | Online Risk Profile, Subject Monitoring, PII Removal, Exec Intel Dashboard, Digital Footprint Scanner, Location Monitor |
| **Financial Intelligence** | Financial crime and sanctions | Financial Investigations, KYC/AML Hub, Sanctions Screening, Corporate Registry, Crypto Reports, Financial Crime Reports |
| **Investigations** | Cross-functional investigation tools | HR Investigations, Background Investigations, Supply Chain, Investigation Case Files, Entity Graph, Entity Register, Country Risk, Search Builder, Reports (IR, DDRS x4, RA, ORP) |
| **Compliance & Governance** | Multi-framework regulatory compliance | Compliance Hub, MCA/RCSA Attestation, AI Governance, ISO/ITIL/NIST/SOC 2/SOX Audits, GDPR Compliance, GDPR Breach Register, GDPR Case Gating, Document Vault, Periodic Reviews, PII Removal |
| **Operations & Team** | Team management, reporting, and projects | T&D Dashboard, Project Dashboard, Team Workload, Hours Capacity, Schedule, Scorecard, Report Builder, Weekly/Monthly Reports, Cost Scorecard, Activity Log, Training Centre, Training Plans |
| **Knowledge Base** | Documentation and training | SOP Bot (67 SOPs), Platform Docs, Help Centre, Training Portal, Training Centre, Videos, System Presentation |
| **Administration** | Platform configuration and governance | Admin Console, System Health, Security Log, Identity Governance, SaaS Clients, AI Analysts, Template Manager, Notification Rules, Integrations, API Keys, Deployment Settings, Team Analytics, Exec Summary |

---

## Module Reference

### Case Management

| Module | Path | Description |
|---|---|---|
| **Dashboard (Hub)** | `/hub` | Unified KPI dashboard — open cases, SLA breaches, RAZOR alerts, ISO compliance, sanctions hits, PEP matches, MLRO queue. Manager portal with approval queue, team capacity, and live case stream. |
| **Case Management** | `/cms` | Full case lifecycle — create from 139 templates, assign with shift-aware scheduling, SLA tracking with breach escalation (1st-tier notification + 2nd-tier SOM escalation at 24h), priority flags, @mention notifications, comment threads, AI weekly recap generation, and Google Slides export. Sub-portals: Admin, Analyst, Archive, PTO, Schedule, SOM, Team. |
| **Analyst Queue** | `/analyst-queue` | Personal analyst case queue with priority sorting, status filters, workload indicators, and report type picker (IR/DDRS/ORP/RA/FinCrime/Crypto). |
| **Case Stream** | `/case-stream` | Kanban workflow board with 7 columns (Requested through Delivered), drag-and-drop case advancement, and service type filtering. |
| **Review Workflow** | `/review-workflow` | Manager review and approval queue for completed cases with status tracking and reviewer assignment. |
| **Service Requests** | `/service-requests` | Intake form for service requests with SLA tracking, GDPR confirmation, template auto-population, approval workflow, and auto-case creation on approval. |
| **Requester Portal** | `/request-status` | External-facing request tracking dashboard with status timeline, request details, and delivery preferences. |

### RAZOR Intelligence

| Module | Path | Description |
|---|---|---|
| **RAZOR Dashboard** | `/razor` | OSINT feed aggregator — RSS ingestion, AI-scored articles, escalation queue, keyword filtering, source management, and auto-refresh. Sub-views: Central Command, 9 Monitors, Geo Map, Search Builder, RAZOR AI (Sentinel), Escalations, Shift Brief, Watchlist, Feed Sources. |
| **Geo Intel Map** | `/geo-intel` | Google Maps integration with RAZOR entry plotting, country risk choropleth overlay, geospatial filtering (region, threat type, date range, severity), and click-to-drill-down country risk profiles. |
| **Monitoring Searches** | `/monitoring-searches` | Saved search management with cadence scheduling (manual/hourly/daily/weekly), Person of Interest profiles, watchlist, and AI-suggested search term expansion. |
| **Monitoring Escalation** | `/monitoring-escalation` | Alert escalation management by category — create, update status, and track resolution across escalation tiers with owner notifications and Slack/Teams webhooks. |
| **Intel Collection Plan** | `/intel-collection-plan` | Structured intelligence collection planning with requirements, sources, and tasking. |

### Executive Protection

| Module | Path | Description |
|---|---|---|
| **Online Risk Profile** | `/online-risk-profile` | Subject digital footprint profiling — generates targeted search URLs, tracks exposure findings, and exports to Google Docs. AI-assisted per-section drafting. |
| **Subject Monitoring** | `/subject-monitoring` | Data subject request tracking — SARs, erasure requests, rectification, and response deadline management. |
| **PII Removal** | `/pii-removal` | PII exposure tracking — AI-powered analysis, per-platform removal requests, data broker source identification, and status tracking. |
| **Exec Intel Dashboard** | `/exec-intel` | Executive intelligence monitoring — company and executive profiles (AES-256 encrypted PII), sentiment analysis with trend charts, negative findings tracking, PII gap analysis, cadence configuration, automated search scheduling, approval workflows, and daily/weekly/monthly/quarterly sentiment reports with email delivery. |
| **Digital Footprint Scanner** | `/digital-footprint` | Username-based scanning across 50+ platforms to identify online presence, feed results into ORP reports, and flag impersonation accounts. |
| **Location Monitor** | `/location-monitor` | Geofencing, travel alerts, proximity monitoring, and personnel itinerary tracking. |

### Financial Intelligence

| Module | Path | Description |
|---|---|---|
| **Financial Investigations** | `/financial-investigations` | Due diligence reports, PEP screening, sanctions checking, MLRO case management, regulatory frameworks, and audit trail. |
| **KYC/AML Hub** | `/kyc-aml` | Customer due diligence profiles with risk scoring, enhanced due diligence workflows, document verification, and compliance reporting. |
| **Sanctions Screening** | `/sanctions-screening` | OpenSanctions API integration — search, match scoring, cache results. Auto-screen new case subjects on creation. GDPR compliance toggle for data retention. |
| **Corporate Registry** | `/corporate-registry` | Companies House API integration — company search, officer network visualisation, director connections, high-risk signal flagging (dissolved, overdue filings), and auto-populate DDRS report sections. |
| **Financial Crime Report** | `/financial-crime-report` | AI-assisted financial crime investigation report generator with structured templates, per-section AI drafting, and PDF export. |
| **Crypto Report** | `/crypto-report` | Cryptocurrency investigation report generator — wallet analysis, transaction tracing, exchange identification, and on-chain toolkit with links to Etherscan, Blockchain.com, Arkham, and Breadcrumbs. |

### Investigations

| Module | Path | Description |
|---|---|---|
| **HR Investigations** | `/hr-investigations` | Workplace investigation case management — 5W methodology (Who, What, When, Where, Why), evidence tracking, witness management, and outcome recording. |
| **Background Investigations** | `/background-investigations` | PI/court/insurance case management — templates for Court Investigation, Insurance Fraud, Employment Background, Asset Trace, and Missing Person. PI-specific search launcher (court records, company registries, social media, property records, vehicle registrations). |
| **Supply Chain Investigations** | `/supply-chain` | Supply chain risk investigation management with supplier profiling and risk assessment. |
| **Investigation Case Files** | `/investigation-case-files` | Cross-functional investigation case file management with document attachments and status tracking. |
| **Entity Graph** | `/entity-graph` | Visual entity relationship mapping — network analysis, connection discovery, and link charting with evidence attachments. |
| **Entity Register** | `/entity-register` | Legal entity and third-party register with risk classification and review scheduling. |
| **Country Risk Register** | `/country-risk` | Country risk ratings database — 30+ countries with composite risk scoring across 6 categories, used by Globe Intel and Geo Intel Map choropleth. |
| **Investigation Report** | `/investigation-report` | AI-assisted investigation report generator with structured templates, per-section AI drafting, auto-population from case data, and PDF export. |
| **DDRS Report** | `/ddrs-report` | Due Diligence Research Summary — 4 separate report types (Individual, Entity, Affiliations, Human Rights), each with type-specific sections, AI-assisted per-section drafting, auto-population from case data, and PDF export. |
| **Risk Assessment** | `/risk-assessment` | Travel/Event/Geopolitical risk assessment report generator with AI-assisted drafting and PDF export. |

### Compliance & Governance

| Module | Path | Description |
|---|---|---|
| **Compliance Hub** | `/compliance` | Central compliance dashboard aggregating status across all 6 frameworks (ISO, GDPR, NIST, SOX, SOC 2, ITIL). |
| **Compliance Workspace** | `/compliance-workspace` | Detailed compliance workspace with framework-specific views and action tracking. |
| **Document Vault** | `/compliance-vault` | Secure document repository for compliance evidence, policies, and audit documentation with S3 storage. |
| **Periodic Reviews** | `/periodic-reviews` | Scheduled review management — create, assign, track completion, and escalate overdue reviews. |
| **MCA/RCSA Attestation** | `/attestation` | Management Control Assessment / Risk and Control Self-Assessment — 12 controls across 8 categories with assessment cycles, risk scoring, and completion tracking. |
| **AI Governance** | `/ai-governance` | AI usage monitoring — model usage logs, estimated costs, response times, governance policy compliance, AI Red Teaming with 8 adversarial test scenarios, and multi-agent orchestration visibility. |
| **ISO Audit** | `/iso-audit` | ISO 27001 audit management — control library, findings register with evidence upload, corrective actions with auto-overdue flagging, audit calendar (month and year views), and compliance scoring. |
| **NIST Audit** | `/nist-audit` | NIST Cybersecurity Framework audit management with control assessment and gap analysis. |
| **SOC 2 Audit** | `/soc2-audit` | SOC 2 Type II audit management with trust service criteria tracking and evidence collection. |
| **SOX Audit** | `/sox-audit` | Sarbanes-Oxley compliance audit management with financial control assessment. |
| **ITIL Audit** | `/itil-audit` | ITIL service management audit tracking. |
| **GDPR Compliance** | `/gdpr-compliance` | GDPR compliance dashboard — ROPA, lawful basis tracking, DPA register, and compliance scoring. |
| **GDPR Breach Register** | `/gdpr-breach` | Data breach incident register — log, classify, notify (owner auto-alerted), and track ICO reporting deadlines. |
| **GDPR Case Gating** | `/gdpr-case-gating` | GDPR compliance gating — approved analyst/region registry, manager-level legal approval workflow, self-reporting tool for potential GDPR incidents. 5-tab layout: Dashboard, Self-Reports, Approved Analysts, Case Approvals, Restricted Cases. |

### Operations & Team

| Module | Path | Description |
|---|---|---|
| **T&D Dashboard** | `/td-dashboard` | Task and development dashboard — task creation, assignment, status tracking, kanban view, and AI-powered weekly recap generation. |
| **Project Dashboard** | `/projects` | Operational project management — Kanban board, Gantt/timeline view with dependencies, 7 operational categories (T&D, Audits, Reviews, SOPs, Process Improvements, Compliance, Training), pre-built templates, task checklists, and project summary report export. CMS integration: auto-creates project when "Project" type case is created. |
| **Team Workload** | `/team-workload` | Analyst workload distribution — active cases, high priority counts, overdue tracking, hours logged, and workload history. |
| **Hours Capacity** | `/hours-capacity` | Weekly hours logging, capacity planning per analyst, bulk import from team data, and utilisation tracking. |
| **Schedule** | `/cms/schedule` | Team calendar with shift patterns (7am-5pm, 12pm-10pm), PTO, LOA, regional grouping, and month navigation. |
| **Analyst Schedules** | `/analyst-schedules` | Analyst schedule management with weekly coverage overview, minimum coverage thresholds, and bulk CSV import. |
| **Coverage Report** | `/analyst-coverage` | Weekly coverage analysis derived from analyst schedules — 7-day grid, shift window coverage, and CSV export. |
| **Bulk Team Upload** | `/bulk-team-upload` | Team member management with CSV bulk upload, individual add/edit, and role/region assignment. |
| **Report Builder** | `/automated-reports` | AI-generated report suite — Daily Brief, Weekly Ops, Monthly Summary, and QBR Pack. Full approval pipeline (draft, approved, sent) with approve/reject/send workflow, email delivery on approval, and regeneration of rejected drafts. |
| **Report Templates** | `/report-templates` | 64 report templates linked to products with clone, edit, and delete capabilities. |
| **Weekly Report** | `/weekly-report` | Auto-generated weekly operational summary with regional breakdown, hours summary, staffing comparison, project data, and PDF export. |
| **Monthly Report** | `/monthly-report` | Monthly operational summary with trend analysis and period-over-period comparison. |
| **Weekly Recap** | `/weekly-recap` | DST-aware automated weekly recap — per-region schedule configuration, unified report covering T&D tasks, projects, and case operations. Standalone section printing and consolidated generation. |
| **Scorecard** | `/scorecard` | Team performance scorecard — 7 KPIs across dynamic regions, trend charts, target tracking, AI narrative generation, anomaly detection, and CSV bulk import. |
| **Cost Scorecard** | `/cost-scorecard` | Cost tracking and analysis — average cost per product, analyst hourly rates (hourlyRate x AHC), and cost efficiency metrics. |
| **Saved Snapshots** | `/saved-snapshots` | Dashboard snapshot history — save, label, set baseline, and compare KPI states over time. |
| **Team Updates Hub** | `/team-updates` | Internal communications hub — pinned updates, announcements, policy changes, and shift notes with category filtering. |
| **Product Catalogue** | `/product-catalogue` | Product and service catalogue management with categorisation and pricing. |
| **Activity Log** | `/activity-log` | Immutable audit trail of all user actions across the platform with search, filter (INFO/WARN/ERROR/SECURITY), and pagination. |

### Knowledge Base

| Module | Path | Description |
|---|---|---|
| **SOP Bot** | `/sop-bot` | RAG-powered chatbot that answers questions against 67 Standard Operating Procedures. Categorised card layout with collapsible sections, search filtering, and category filter buttons. Includes Advanced AI Multi-Step Resolver and Gap Analyser. |
| **Platform Docs** | `/platform-docs` | Comprehensive platform documentation with 18 sections covering architecture, modules, and configuration. |
| **Help Centre** | `/help` | FAQ (22 entries across 7 categories), How-To Guides, Keyboard Shortcuts, and Knowledge Base CMS with article authoring. |
| **Training Portal** | `/training-portal` | LMS-backed training portal with learning tracks and completion tracking. |
| **Training Centre** | `/training` | Training modules with downloadable SOPs and Working Instructions, onboarding curriculum, and team leaderboard. |
| **Training Plans** | `/training-plans` | Automated training plan generator — input trainee/mentor/duration (4/8/12 weeks), auto-generates Mon-Fri 8hr day schedules with SOP-based learning material, progress tracking, and day-by-day calendar view. |
| **Training Quizzes** | `/training-quizzes` | Quiz builder and assessment engine — create quizzes with multiple choice, true/false, and short answer questions. Timed assessments, auto-scoring, pass/fail thresholds, retake policies, attempt history, and per-quiz analytics (attempts, pass rate, avg score). |
| **Videos** | `/videos` | Platform overview and workspace walkthrough videos with workspace-specific thumbnails. |
| **System Presentation** | `/system-presentation` | Embedded platform overview presentation for onboarding and demos. |

### Administration

| Module | Path | Description |
|---|---|---|
| **My Dashboard** | `/my-dashboard` | Personalised analyst dashboard with custom widget configuration. |
| **Admin Console** | `/admin` | User management (role assignment: admin / user / requester), system configuration, tenant management, AI analyst configuration, demo lead tracking, certificates, report history, stage analytics, cadence schedules, and system health. First-run setup checklist included. |
| **Template Manager** | `/template-manager` | Copy-on-write template system — browse, edit, duplicate, and create templates across 5 categories (Case Templates, Report Templates, IR Playbooks, SOP Templates, Search Configs). Team edits never impact system defaults. |
| **System Health** | `/system-health` | 8 automated health checks — cases, SLA breaches, RAZOR alerts, ISO compliance, escalations, country risk, and dashboard stats. Auto-refresh, self-diagnosis, and auto-alerting on repeated failure. |
| **Security Log** | `/security-log` | SIEM event viewer — login/logout/failure tracking, sanctions refresh events, webhook management, anomaly detection, and CEF CSV export. |
| **Identity Governance** | `/identity-governance` | IAM role management — JML lifecycle (Joiner/Mover/Leaver), role catalogue, user-role assignments, and access reviews with expiry tracking. |
| **SaaS Clients** | `/saas-admin` | Multi-tenant SaaS administration — tenant management, billing records, AI configuration, and invite management. |
| **AI Analysts** | `/ai-analysts` | Virtual AI analyst configuration — persona, capability flags, and assignment to case queues. |
| **Detection Engine** | `/detection-engine` | 211 fraud detection rules, 81 threat paths, 7 AML detection rules. Rule management with enable/disable, severity, and category filtering. |
| **Threat Intel Feed** | `/threat-intel` | Threat intelligence feed with indicators of compromise, threat actor profiles, and MITRE ATT&CK mapping. |
| **OSINT Search** | `/osint-search` | OSINT search automation with multi-source deep research workflow, entity relationship mapping, person database, and account discovery templates. |
| **Workspace Sharing** | `/workspace-sharing` | Cross-workspace cloning and shareable link generation with expiry settings. |
| **Stakeholder Portals** | `/stakeholder-portals` | Configurable external-facing portals for stakeholders — admin management and read-only view with feedback submission. |
| **Notification Rules** | `/notification-rules` | Configurable rule engine — define triggers, conditions, and delivery channels. Activity log with CSV export. |
| **Integrations** | `/workspace-integrations` | Webhook-based integrations — Slack, Teams, email, and custom endpoints. Event log, test fire, and delivery receipts. |
| **Build Your Platform** | `/build-your-own` | Platform configurator for building custom TriveraCore deployments. |
| **API Keys** | `/api-keys` | API key management with REST API reference documentation. |
| **Deployment Settings** | `/deployment-settings` | Deployment configuration and environment settings management. |
| **Domain Management** | `/admin/domains` | Custom domain management showcase — add domains, generate TXT verification records, verify ownership, activate with SSL provisioning, DNS record viewer, and step-by-step setup wizard with FAQ. |
| **AI Provider Settings** | `/ai-provider-settings` | AI provider configuration — model selection, endpoint configuration, and usage limits. |
| **Team Analytics** | `/team-analytics` | HR analytics — headcount by department/region, contract types, salary bands, attrition rates, demographics, and risk analysis. |
| **Exec Summary** | `/exec-summary` | Executive summary dashboard — 8 KPIs, 3 charts (weekly volume, by region, by priority), 60-second briefing, and cross-module links. |

### Additional Pages

| Page | Path | Description |
|---|---|---|
| **Landing Page** | `/` | Public-facing landing page with hero section, 9 expandable workspace cards with embedded videos, 3-layer architecture diagram (Collect/Investigate/Govern), platform capabilities, and contact/inquiry form. |
| **Demo Mode** | `/demo` | Read-only walkthrough covering all 9 workspaces with screenshots, workflow steps, and feature highlights. |
| **Platform Flow** | `/how-it-works` | Interactive mind map showing how all modules connect across the platform. |
| **Pricing** | `/pricing` | Service pricing tiers and feature comparison. |
| **Login** | `/login` | Email + password authentication with registration, forgot password, and reset password flows. |
| **Onboarding** | `/onboarding` | First-time user onboarding wizard. |
| **Verify Certificate** | `/verify-certificate` | Public certificate verification page. |

---

## Architecture

```
client/                     ← React 19 SPA (Vite)
  src/
    pages/                  ← 130 page-level components
    components/             ← 75 shared UI components (WorkspaceLayout, DashboardLayout, GlobalSearch, Map, AIChatBox, etc.)
    contexts/               ← React contexts
    hooks/                  ← 9 custom hooks (useAuth, useRegions, useReportExport, useDebounce, etc.)
    lib/trpc.ts             ← tRPC client binding

server/
  _core/                    ← Framework plumbing (OAuth, context, LLM, image gen, maps, notifications, voice transcription)
  routers/                  ← 82 tRPC feature routers
  routers.ts                ← Root router (merges all feature routers)
  db.ts                     ← Drizzle query helpers
  rawDb.ts                  ← mysql2 connection pool for non-Drizzle tables (tenant-scoped helpers included)
  sop-docs/                 ← 67 Standard Operating Procedures (Markdown)
  encryption.ts             ← AES-256-GCM field-level encryption for executive PII
  emailNotifications.ts     ← SMTP email delivery with HTML templates
  notificationEvaluator.ts  ← Standalone notification rule evaluator

drizzle/
  schema.ts                 ← Drizzle ORM schema (87 table definitions)
  migrations/               ← Auto-generated migration files

shared/
  const.ts                  ← Shared constants (error messages, timeouts)
  types.ts                  ← Shared TypeScript types

scripts/
  seed-demo.mjs             ← Demo data seeding script (pnpm seed:demo)
```

**Request flow:**

```
Browser → Vite dev proxy → Express → tRPC router → Drizzle/rawDb → MySQL/TiDB
                                   ↓
                              ctx.user (JWT session cookie)
                              ctx.tenantId (automatic tenant isolation)
```

All API calls go through `/api/trpc` as tRPC batch requests. Authentication context is injected per-request via `server/_core/context.ts`. Protected procedures reject unauthenticated requests with a typed error that the frontend intercepts to redirect to login. Tenant isolation is enforced via `tenantProcedure` middleware and `rawQueryScoped` helpers.

---

## Database

The platform uses two database access patterns:

**Drizzle ORM** (for schema-managed tables in `drizzle/schema.ts`):

89 table definitions including `users`, `notifications`, `helpCentreArticles`, `cases`, `team_members`, `projects`, `project_tasks`, `training_plans`, `training_plan_days`, `platform_templates`, `tenant_templates`, `sla_notifications_sent`, `case_stage_transitions`, `case_schedules`, and more.

**Raw mysql2 pool** (`server/rawDb.ts`) for additional tables:

Tables are created with `CREATE TABLE IF NOT EXISTS` inside their respective router files. Uses a 20-connection pool with automatic retry logic (up to 5 attempts), health checks, and graceful shutdown. Tenant-scoped query helpers (`rawQueryScoped`, `rawExecuteScoped`) automatically inject `AND tenantId = ?` into queries.

**Database indexes:** 106+ non-primary-key indexes across all tables on frequently queried columns (status, analyst, region, createdAt, tenantId, caseRef, severity, category).

**Transaction wrapping:** Critical multi-table operations (case creation + audit log, entity graph deletion, financial investigation deletion, etc.) are wrapped in database transactions.

To push Drizzle schema changes:

```bash
pnpm db:push
```

---

## Authentication

TriveraCore supports two authentication modes:

### Option A: Email + Password (self-hosted, recommended)

Set `LOCAL_AUTH_ENABLED=true` in your environment. Users register at `/login`. The **first user to register is automatically assigned the `admin` role** — all subsequent registrations default to `user`. Includes forgot password and reset password flows.

- `POST /api/auth/register` — create account (`name`, `email`, `password`)
- `POST /api/auth/login` — sign in, sets JWT session cookie
- `POST /api/auth/logout` — clears session cookie
- `GET /api/trpc/auth.me` — returns current user from session cookie
- `GET /api/trpc/auth.config` — returns `{ localAuthEnabled, oauthEnabled }` flags

Passwords are hashed with **bcryptjs** (12 rounds). Sessions are signed **JWT cookies** using `JWT_SECRET`. Rate limiting is enforced: 300 req/min general API, 20 req/15min auth endpoints, 10 req/5min public mutations.

### Option B: OAuth 2.0 / SSO

1. Frontend redirects to `getLoginUrl()` which encodes `window.location.origin` in the OAuth state parameter
2. After login, `/api/oauth/callback` sets a signed JWT session cookie
3. Every tRPC request rebuilds `ctx.user` from the cookie via `server/_core/context.ts`

This mode activates automatically when `VITE_APP_ID` and `OAUTH_SERVER_URL` are set.

**Role-based access:**

| Role | Access Level |
|---|---|
| `admin` | Full access including Admin Console, user management, template management, and system configuration |
| `user` | Standard analyst access to all operational modules |
| `requester` | Limited access to Service Requests and request status tracking only |

To promote a user to admin, update the `role` field in the `users` table via the Admin Console or direct SQL.

---

## Scheduled Jobs

All scheduled jobs run inside `server/_core/index.ts` using `setInterval`:

| Job | Interval | Description |
|---|---|---|
| RSS Feed Poll | 15 minutes | Fetches configured RSS sources, deduplicates, and stores new RAZOR articles with AI threat classification |
| Regulatory Change Monitor | 6 hours | Monitors regulatory changes and updates compliance status |
| Due Diligence Review Reminder | 6 hours | Sends reminders for upcoming due diligence reviews |
| Sanctions List Auto-Refresh | Daily 02:00 | Re-screens all active entities against latest sanctions data |
| PEP Re-screen Scheduler | Tiered (30/60/90 days) | Re-screens PEP entities based on tier classification |
| RAZOR Saved Search Execution | 15 minutes | Runs saved RAZOR searches and creates entries for matches |
| ISO Overdue Corrective Actions | Daily 08:00 | Flags overdue corrective actions and fires notification rules |
| DST-aware Weekly Recap | 15 minutes | Checks per-region schedules and generates weekly recap reports |
| Monthly Compliance Report | 1st of month 08:00 | Sends compliance summary email to all admin users |
| Weekly SOP Expiry Digest | Monday 08:00 | Sends digest of SOPs expiring within 30 days |
| Performance Report Scheduler | Weekly Mon / Monthly 1st | Generates and sends weekly PDF and monthly PDF reports |
| Nightly Soft-Delete Purge | Daily 02:30 | Hard-deletes records where `deletedAt` is older than 90 days |
| SLA Breach Notification | 15 minutes | Notifies owner when cases enter red zone (<1 day or overdue) |
| 2nd-Tier SLA Escalation | 30 minutes | Escalates cases overdue 24h+ to regional SOMs via email (24h dedup) |
| Cadence Case Auto-Creation | 10 minutes | Auto-creates cases from cadence schedule templates |
| Location Proximity Check | 15 minutes | Checks personnel itineraries against monitored location zones |
| SOP Seed | On startup | Upserts 67 default SOP documents into the knowledge base |

---

## Notification Rules Engine

The notification rules engine (`server/notificationEvaluator.ts`) is a standalone evaluator that can be called from any router without circular imports.

**Supported triggers:**

| Trigger Key | Fired When |
|---|---|
| `new_case_high_priority` | A new case is created with `high` priority |
| `case_status_change` | A case status is updated |
| `country_risk_change` | A country risk rating changes (old vs new value compared) |
| `iso_overdue_action` | A corrective action passes its due date |
| `new_service_request` | A new service request is submitted |
| `sla_breach` | A case or SR breaches its SLA deadline |

Rules are configured per-trigger in the Notification Rules page with conditions (field comparisons) and delivery channels (email, Slack, in-app). The Activity Log tab exports to CSV for compliance audit trails.

---

## File Storage

All file uploads use AWS S3 (or any S3-compatible store) via `server/storage.ts`:

```typescript
import { storagePut } from "./server/storage";

const { url } = await storagePut(
  `${userId}-files/${fileName}-${randomSuffix()}.pdf`,
  fileBuffer,
  "application/pdf"
);
```

File metadata (path, URL, ACL, owner, MIME type, size) is stored in the database; S3 stores the actual file bytes. Evidence uploads for ISO findings, compliance documents, and entity graph attachments all use this pattern.

Configure storage with `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, and `S3_BUCKET_NAME`. For Cloudflare R2 or MinIO, also set `S3_ENDPOINT`.

---

## LLM Integration

AI features use the `invokeLLM` helper from `server/_core/llm.ts`:

```typescript
import { invokeLLM } from "./_core/llm";

const response = await invokeLLM({
  messages: [
    { role: "system", content: "You are an intelligence analyst." },
    { role: "user", content: prompt },
  ],
});
```

**AI-powered features across the platform:**

| Feature | Module | Description |
|---|---|---|
| Weekly Recap Generation | CMS | AI-generated weekly operational summary from case data |
| SAR Draft Generation | Financial Crime | Suspicious Activity Report narrative drafting |
| SOP Bot RAG | Knowledge Base | Question answering against 67 SOPs |
| Search Term Expansion | RAZOR | AI-suggested search term variations |
| PII Exposure Analysis | Executive Protection | Automated PII gap identification |
| Report Auto-Population | All Report Types | AI pre-drafts all empty sections from case data |
| Per-Section AI Assist | IR, DDRS, ORP, RA | Section-level AI drafting for report content |
| AI Writing Assistant | All Reports | Grammar, spelling, section drafting, improvement, and summarisation |
| Threat Classification | RAZOR | AI-scored threat level for OSINT articles |
| Scorecard Narrative | Scorecard | AI-generated performance narrative with anomaly detection |
| Shift Brief Generation | RAZOR | AI-generated shift handover brief from recent activity |
| AI Investigation Agent | Platform Assistant | Multi-step research plan, parallel search, and draft report generation |
| AI Red Teaming | AI Governance | 8 adversarial test scenarios against TriveraCore's AI features |
| Platform Assistant | Global | Floating AI help bot for SOP questions, navigation, and bug reporting |

Always call `invokeLLM` from server-side tRPC procedures — never from the frontend.

---

## Report System

TriveraCore includes 6 standalone report types, each with its own database table, tRPC router, and frontend editor:

| Report Type | Sub-Types | Key Features |
|---|---|---|
| **Investigation Report (IR)** | Single | Structured sections, AI per-section assist, auto-populate from case, PDF export |
| **DDRS Report** | Individual, Entity, Affiliations, Human Rights | 4 separate templates with type-specific sections, AI assist, auto-populate, PDF export |
| **Online Risk Profile (ORP)** | Single | Digital footprint sections, AI assist, auto-populate, PDF export |
| **Risk Assessment (RA)** | TRA, ERA (planned) | Travel/event/geopolitical sections, AI assist, auto-populate, PDF export |
| **Financial Crime Report** | Single | AML/sanctions/KYC sections, AI assist, PDF export |
| **Crypto Investigation Report** | Single | Wallet analysis, transaction tracing, PDF export |

**CMS-to-Report Bridge:** When an analyst picks up a case, the system detects the case template's `serviceType` and offers the matching report type. The `createFromCase` mutation auto-populates subject, reference, investigator, dates, region, and category from the case record. The "AI Pre-Draft All Sections" button runs AI on all empty sections using case data.

**Report Lifecycle:** Reports support edit, delete, undo, and archive operations. Reports are automatically archived when their linked case is closed. Data retention is automatically flagged per GDPR retention rules.

**Automated Reports:** The Report Builder generates Daily Brief, Weekly Ops, Monthly Summary, and QBR Pack reports with a full approval pipeline (draft, approved, sent, archived). Rejected drafts can be regenerated. Approved reports are delivered via email.

---

## Template Manager

The Template Manager implements a **copy-on-write** system for team-editable templates:

- **System templates** (`platform_templates` table) are read-only defaults shipped with the platform
- **Tenant templates** (`tenant_templates` table) are team-editable copies created on first edit
- Template resolution follows: tenant template > system template fallback
- Teams can create brand new templates from scratch
- Tenant edits never impact system defaults or other tenants

Supported template categories: Case Templates (139 templates across all products), Report Templates, IR Playbooks (10 pre-built: data breach, insider threat, executive threat, fraud, sanctions hit, cyber incident, DDoS, account compromise, supply chain, physical security), SOP Templates, and Search Configs.

---

## Training System

The Training Centre provides automated training plan generation powered by the platform's 67 SOPs:

1. **Plan Creation** — input trainee name, mentor, and duration (4, 8, or 12 weeks)
2. **Auto-Generation** — the system pulls relevant SOPs by `toolKey`, schedules them across Mon-Fri 8hr days (9am-5pm) with a 1hr lunch break
3. **Day-by-Day View** — calendar showing SOP links as learning material for each day
4. **Progress Tracking** — trainees mark SOPs as read/completed, supervisors monitor progress
5. **Dual-Purpose SOPs** — each SOP serves as both operational reference and training curriculum

SOPs are tagged with `toolKey` (e.g., `ddrs_entity`, `ir`, `orp`, `monitoring`) to map them to the correct training modules.

---

## Project Management

The Project Dashboard provides operational project management with:

- **Kanban Board** — project cards by status (Not Started, In Progress, On Hold, Completed, Archived)
- **Gantt/Timeline View** — task dependencies and milestones visualisation
- **7 Operational Categories** — T&D, Audits, Reviews, SOPs, Process Improvements, Compliance, Training
- **Pre-built Templates** — each category has auto-populated task checklists
- **CMS Integration** — when a "Project" type case is created, a project is auto-created in the Project Dashboard with tasks mapped from the case subcategory
- **Report Integration** — project data feeds into the unified weekly recap

---

## Security Architecture

TriveraCore implements defence-in-depth across multiple layers:

| Layer | Implementation |
|---|---|
| **Authentication** | bcryptjs (12 rounds), JWT session cookies, brute-force protection (5 attempts/15min) |
| **Authorisation** | Role-based access (admin/user/requester), `protectedProcedure`, `adminProcedure`, route-level guards |
| **Input Validation** | Zod validation on all tRPC procedure inputs |
| **Rate Limiting** | express-rate-limit: 300/min API, 20/15min auth, 10/5min public mutations |
| **Tenant Isolation** | `tenantProcedure` middleware, `rawQueryScoped` helpers, tenantId on all data tables |
| **Encryption** | AES-256-GCM field-level encryption for executive PII (email, LinkedIn, Twitter, notes) |
| **XSS Prevention** | React auto-escaping, DOMPurify for user HTML, Helmet CSP headers |
| **CSRF Protection** | httpOnly, secure, sameSite cookie settings |
| **Soft Delete** | 90-day retention with nightly hard-delete purge |
| **Audit Trail** | Immutable activity log across all modules |

---

## Multi-Tenancy

TriveraCore supports multi-tenant deployments:

- `tenantId` column on all data tables for automatic data isolation
- `tenantProcedure` middleware injects `ctx.tenantId` into all queries
- `rawQueryScoped` and `rawExecuteScoped` helpers automatically append `AND tenantId = ?`
- 6 tenant management tables for SaaS administration
- Tenant onboarding flow with invite management
- Template system ensures tenant edits never impact other tenants

---

## Development Setup

### Prerequisites

- Node.js 22+
- pnpm
- MySQL 8+ or TiDB (connection string in `DATABASE_URL`)

### Install and run

```bash
# Install dependencies
pnpm install

# Push database schema
pnpm db:push

# Seed demo data (optional)
pnpm seed:demo

# Start development server (frontend + backend)
pnpm dev
```

The Vite dev server proxies `/api/*` to the Express backend. Both run in the same process via `server/_core/vite.ts`.

### Build for production

```bash
pnpm build
```

Outputs:
- `dist/` — server bundle (esbuild, ESM)
- `dist/client/` — frontend bundle (Vite)

---

## Environment Variables

Create a `.env` file in the project root with the variables below. See `server/_core/env.ts` for the full validated schema.

### Required

| Variable | Description |
|---|---|
| `DATABASE_URL` | MySQL/TiDB connection string, e.g. `mysql://user:pass@host:3306/db` |
| `JWT_SECRET` | Random secret for signing JWT session cookies (min 32 chars) |

### Authentication — choose one

| Variable | Description |
|---|---|
| `LOCAL_AUTH_ENABLED=true` | Enable email + password auth (self-hosted, recommended) |
| `VITE_APP_ID` | OAuth app ID (for OAuth 2.0 / SSO mode) |
| `OAUTH_SERVER_URL` | OAuth backend URL (for OAuth 2.0 / SSO mode) |
| `VITE_OAUTH_PORTAL_URL` | OAuth login portal URL shown to the browser (for OAuth 2.0 / SSO mode) |

### LLM / AI (optional)

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | OpenAI API key |
| `OPENAI_API_URL` | Override API base URL — Azure OpenAI, Ollama, LM Studio, etc. (optional) |

### File Storage (optional)

| Variable | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS / Cloudflare R2 / MinIO access key |
| `AWS_SECRET_ACCESS_KEY` | AWS / Cloudflare R2 / MinIO secret key |
| `AWS_REGION` | S3 region (e.g. `us-east-1`) |
| `S3_BUCKET_NAME` | Target S3 bucket name |
| `S3_ENDPOINT` | Custom endpoint URL for MinIO or Cloudflare R2 (optional) |

### Email Notifications (optional)

| Variable | Description |
|---|---|
| `SMTP_HOST` | SMTP server hostname (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | SMTP port — `587` (TLS) or `465` (SSL) |
| `SMTP_USER` | SMTP username / sender address |
| `SMTP_PASS` | SMTP password or app password |
| `SMTP_FROM` | Sender display name and address (optional, defaults to `SMTP_USER`) |
| `NOTIFY_EMAIL` | Recipient email for owner/admin notifications |

### Maps (optional)

| Variable | Description |
|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps JavaScript API key |
| `GOOGLE_MAPS_API_KEY` | Google Maps server-side API key (for geocoding/directions in tRPC procedures) |

### Owner Info (optional)

| Variable | Description |
|---|---|
| `OWNER_NAME` | Platform owner display name (used in notification emails) |
| `OWNER_OPEN_ID` | Platform owner user ID (used to target owner notifications) |

---

## Testing

```bash
pnpm test
```

Tests use **Vitest** and are located in `server/*.test.ts`. The test suite includes **244 tests across 19 test files**:

| Test File | Coverage |
|---|---|
| `auth.logout.test.ts` | Logout flow and session cookie clearing |
| `auth.registration.test.ts` | Email + password registration flow |
| `auth.verifySession.test.ts` | Session verification and JWT validation |
| `automatedReports.test.ts` | Report generation, approval pipeline (approve/reject/send), and email delivery |
| `caseToReport.test.ts` | CMS-to-report bridge (auto-populate from case data) |
| `demo.submitLead.test.ts` | Demo lead submission and tracking |
| `encryption.test.ts` | AES-256-GCM encryption/decryption for executive PII |
| `enhancements.test.ts` | Cross-module enhancement tests |
| `globalSearch.test.ts` | Unified search across 10 data sources |
| `hub.liveMetrics.test.ts` | Dashboard live metrics and KPI calculations |
| `newModules.security.test.ts` | Security audit for new module backends |
| `notificationEvaluator.test.ts` | Notification rule evaluation (all trigger types, condition matching) |
| `projects.test.ts` | Project CRUD, task management, and CMS integration |
| `serviceRequests.test.ts` | Service request submission, approval, and case creation |
| `sopExpiryDigest.test.ts` | SOP expiry digest generation and delivery |
| `templateManager.test.ts` | Copy-on-write template system |
| `trpcErrors.test.ts` | TRPCError compliance across all routers |
| `weeklyRecap.test.ts` | DST-aware weekly recap generation |
| `analystSchedule.test.ts` | Analyst schedule management and coverage |
| `trainingQuiz.test.ts` | Training quiz CRUD, scoring, retake policies, and statistics |
| `domainManagement.test.ts` | Domain management CRUD, verification, activation, and setup guide |

All tests mock the database layer and run without a live DB connection.

---

## Deployment

### Self-Hosted (Docker / VPS / Railway / Render)

```bash
# 1. Clone the repository
git clone https://github.com/your-org/triveracore.git
cd triveracore

# 2. Install dependencies
pnpm install

# 3. Configure environment
cp .env.example .env
# Edit .env — at minimum set: DATABASE_URL, JWT_SECRET, LOCAL_AUTH_ENABLED=true

# 4. Push database schema
pnpm db:push

# 5. Seed demo data (optional)
pnpm seed:demo

# 6. Build
pnpm build

# 7. Start production server
node dist/index.js
```

The server listens on `PORT` (default `3000`). Serve behind a reverse proxy (nginx, Caddy) with HTTPS for production use.

**Docker example:**

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm install -g pnpm && pnpm install && pnpm build
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

---

## Roadmap

### Planned

- ~~RA Sub-Types (TRA / ERA)~~ — **Done.** Travel and Event risk assessment with type-specific sections
- ~~Training Plan Enhancements~~ — **Done.** Progressive lifecycle, 4/8/12-week templates, assessment blocks, sign-off workflow
- ~~AI Bots Powered by SOPs~~ — **Done.** SOP Bot RAG and Platform Assistant both use real SOP content
- ~~Background Investigations~~ — **Done.** 5 case templates (Court, Insurance, Employment, Asset Trace, Missing Person)
- ~~Training Quizzes~~ — **Done.** Quiz builder, auto-scoring, attempt tracking, analytics
- ~~Domain Management~~ — **Done.** Showcase UI with verification, SSL, DNS records, and setup wizard
- ~~Email Confirmation on Service Requests~~ — **Done.** Requester receives confirmation email on submission
- **Chart.js Visualisations in Reports** — WoW trend charts in weekly and monthly reports
- **MCP Security Controls** — zero-trust access controls for AI connections to external enterprise data sources

---

## Contributing

Follow the four-touch-point build loop:

1. Update schema in `drizzle/schema.ts` → run `pnpm db:push`
2. Add query helpers in `server/db.ts`
3. Add/extend procedures in `server/routers/<feature>.ts`
4. Build UI in `client/src/pages/<Feature>.tsx` using `trpc.*.useQuery/useMutation`

Keep router files under ~150 lines — split into `server/routers/<feature>.ts` once they grow. Cover changes with Vitest specs before submitting.
