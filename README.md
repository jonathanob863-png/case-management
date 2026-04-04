# TriveraCore — Intelligence Operations Platform

TriveraCore is a unified, full-stack operations platform built for intelligence, investigations, executive protection, compliance, and case management teams. It consolidates over 90 operational tools — including case tracking, OSINT monitoring, regulatory compliance across 6 frameworks, financial crime analysis, identity governance, HR investigations, KYC/AML screening, and AI-powered reporting — into a single authenticated web application with 9 dedicated workspaces.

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
12. [Development Setup](#development-setup)
13. [Environment Variables](#environment-variables)
14. [Testing](#testing)
15. [Deployment](#deployment)
16. [Roadmap](#roadmap)

---

## Overview

TriveraCore is designed for operational teams that need a single pane of glass across:

- **Case management** — intake, triage, SLA tracking, analyst assignment, kanban workflow, and AI-powered weekly recap generation with Google Slides export
- **OSINT & intelligence** — RAZOR feed monitoring with 9 configurable monitors, geo-intel mapping, subject profiling, collection planning, and AI threat classification
- **Regulatory compliance** — ISO 27001, GDPR, NIST CSF, SOX, SOC 2, and ITIL audit tracking with MCA/RCSA attestation workflows
- **Financial crime** — PEP/sanctions screening, MLRO workflows, crypto investigation reporting, and SAR drafting
- **Executive protection** — executive intelligence monitoring, online risk profiling, PII exposure tracking, and digital footprint analysis
- **HR investigations** — workplace investigation case management with 5W methodology and evidence tracking
- **KYC/AML** — customer due diligence profiles, risk scoring, enhanced due diligence workflows, and compliance reporting
- **Identity & access** — role-based access control, JML lifecycle, access reviews, and SIEM event monitoring
- **Operational analytics** — team workload, hours capacity, scorecard KPIs, cost tracking, and automated report generation

All modules share a common authentication layer, notification system, activity audit log, and role-based access control. The platform includes 116 page components, 62 tRPC routers, and 32 standard operating procedures.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Tailwind CSS 4, shadcn/ui (Radix UI), Wouter routing, Chart.js, D3.js |
| **API layer** | tRPC 11 (end-to-end type safety, no REST boilerplate) |
| **Backend** | Node.js, Express 4, TypeScript |
| **Database** | MySQL / TiDB (Drizzle ORM for schema tables, raw mysql2 pool for legacy tables) |
| **Auth** | Email + Password (self-hosted) or OAuth 2.0 / SSO (JWT session cookies) |
| **File storage** | AWS S3 (or any S3-compatible store — Cloudflare R2, MinIO) |
| **AI/LLM** | OpenAI API or any OpenAI-compatible endpoint (Azure OpenAI, Ollama, LM Studio) |
| **Maps** | Google Maps JavaScript API (standard API key) |
| **Testing** | Vitest |
| **Build** | Vite (frontend), esbuild (server bundle) |

---

## Workspace Architecture

TriveraCore organises its 90+ modules into 9 dedicated workspaces, each with its own sidebar navigation. The workspace is automatically detected based on the current URL path.

| Workspace | Description | Key Modules |
|---|---|---|
| **Case Management** | Full case lifecycle management | Cases, Analyst Queue, Case Stream, Review Workflow, Service Requests |
| **RAZOR Intelligence** | OSINT monitoring and threat analysis | Central Command, 9 Monitors, Geo Map, Search Builder, RAZOR AI, Escalations, Shift Brief, Watchlist |
| **Executive Protection** | Executive risk and digital footprint | Online Risk Profile, Subject Monitoring, PII Removal, Exec Intel Dashboard |
| **Financial Intelligence** | Financial crime and sanctions | Financial Investigations, KYC/AML Hub, Sanctions Screening, PEP Matching, Crypto Reports |
| **Investigations** | Cross-functional investigation tools | HR Investigations, Supply Chain, Investigation Case Files, Entity Graph, Entity Register, Country Risk, Search Builder, Reports (IR, DDRS, RA) |
| **Compliance & Governance** | Multi-framework regulatory compliance | Compliance Hub, MCA/RCSA Attestation, AI Governance, ISO/ITIL/NIST/SOC 2/SOX Audits, GDPR Compliance, GDPR Breach Register, PII Removal |
| **Operations & Team** | Team management and reporting | T&D Dashboard, Team Workload, Hours Capacity, Schedule, Scorecard, Report Builder, Weekly/Monthly Reports, Cost Scorecard, Activity Log |
| **Knowledge Base** | Documentation and training | SOP Bot, Platform Docs, Help Centre, Training Portal, Training Centre, Videos, System Presentation |
| **Administration** | Platform configuration and governance | Admin Console, System Health, Security Log, Identity Governance, SaaS Clients, AI Analysts, API Keys, Deployment Settings, Team Analytics, Exec Summary |

---

## Module Reference

### Case Management

| Module | Path | Description |
|---|---|---|
| **Dashboard** | `/hub` | Unified KPI dashboard — open cases, SLA breaches, RAZOR alerts, ISO compliance, sanctions hits, PEP matches, MLRO queue. Manager portal with approval queue, team capacity, and live case stream. |
| **Case Management** | `/cms` | Full case lifecycle — create, assign, update status, SLA tracking, priority flags, @mention notifications, comment threads, AI weekly recap generation, and Google Slides export. Sub-portals: Admin, Analyst, Archive, PTO, Schedule, SOM, Team. |
| **Analyst Queue** | `/analyst-queue` | Personal analyst case queue with priority sorting, status filters, and workload indicators. |
| **Case Stream** | `/case-stream` | Kanban workflow board with 7 columns (Requested → Delivered), drag-and-drop case advancement, and service type filtering. |
| **Review Workflow** | `/review-workflow` | Manager review and approval queue for completed cases with status tracking and reviewer assignment. |
| **Service Requests** | `/service-requests` | Intake form for service requests with SLA tracking, GDPR confirmation, requester portal (`/request-status`), and approval workflow. |

### RAZOR Intelligence

| Module | Path | Description |
|---|---|---|
| **RAZOR Dashboard** | `/razor` | OSINT feed aggregator — RSS ingestion, AI-scored articles, escalation queue, keyword filtering, source management, and auto-refresh. Sub-views: Central Command, 9 Monitors, Geo Map, Search Builder, RAZOR AI (Sentinel), Escalations, Shift Brief, Watchlist, Feed Sources. |
| **Monitoring Searches** | `/monitoring-searches` | Saved search management, Person of Interest (POI) profiles, watchlist, and AI-suggested search term expansion. |
| **Monitoring Escalation** | `/monitoring-escalation` | Alert escalation management by category — create, update status, and track resolution across escalation tiers with owner notifications. |

### Executive Protection

| Module | Path | Description |
|---|---|---|
| **Online Risk Profile** | `/online-risk-profile` | Subject digital footprint profiling — generates targeted search URLs, tracks exposure findings, and exports to Google Docs. |
| **Subject Monitoring** | `/subject-monitoring` | Data subject request tracking — SARs, erasure requests, rectification, and response deadline management. |
| **PII Removal** | `/pii-removal` | PII exposure tracking — AI-powered analysis, per-platform removal requests, and status tracking. |
| **Exec Intel Dashboard** | `/exec-intel` | Executive intelligence monitoring — company and executive profiles, sentiment analysis, negative findings tracking, PII gap analysis, and approval workflows. |

### Financial Intelligence

| Module | Path | Description |
|---|---|---|
| **Financial Investigations** | `/financial-investigations` | Due diligence reports, PEP screening, sanctions checking, MLRO case management, regulatory frameworks, and audit trail. |
| **KYC/AML Hub** | `/kyc-aml` | Customer due diligence profiles with risk scoring, enhanced due diligence workflows, document verification, and compliance reporting. |
| **Financial Crime Report** | `/financial-crime-report` | AI-assisted financial crime investigation report generator with structured templates and export. |
| **Crypto Report** | `/crypto-report` | Cryptocurrency investigation report generator — wallet analysis, transaction tracing, and exchange identification. |

### Investigations

| Module | Path | Description |
|---|---|---|
| **HR Investigations** | `/hr-investigations` | Workplace investigation case management — 5W methodology (Who, What, When, Where, Why), evidence tracking, witness management, and outcome recording. |
| **Supply Chain Investigations** | `/supply-chain` | Supply chain risk investigation management with supplier profiling and risk assessment. |
| **Investigation Case Files** | `/investigation-case-files` | Cross-functional investigation case file management with document attachments and status tracking. |
| **Entity Graph** | `/entity-graph` | Visual entity relationship mapping — network analysis, connection discovery, and link charting. |
| **Entity Register** | `/entity-register` | Legal entity and third-party register with risk classification and review scheduling. |
| **Country Risk Register** | `/country-risk` | Country risk ratings database — 30+ countries with risk scoring, used by Globe Intel and Geo Intel Map. |
| **Investigation Report** | `/investigation-report` | AI-assisted investigation report generator with structured templates and Google Docs export. |
| **DDRS Report** | `/ddrs-report` | Due Diligence Research Summary report generator with automated research and Google Docs export. |
| **Risk Assessment** | `/risk-assessment` | Travel/Event/Geopolitical risk assessment report generator with Google Docs export. |

### Compliance & Governance

| Module | Path | Description |
|---|---|---|
| **Compliance Hub** | `/compliance` | Central compliance dashboard aggregating status across all frameworks (ISO, GDPR, NIST, SOX, SOC 2, ITIL). |
| **Compliance Workspace** | `/compliance-workspace` | Detailed compliance workspace with framework-specific views and action tracking. |
| **Document Vault** | `/compliance-vault` | Secure document repository for compliance evidence, policies, and audit documentation. |
| **Periodic Reviews** | `/periodic-reviews` | Scheduled review management — create, assign, track completion, and escalate overdue reviews. |
| **MCA/RCSA Attestation** | `/attestation` | Management Control Assessment / Risk and Control Self-Assessment — 12 controls across 8 categories with assessment cycles, risk scoring, and completion tracking. |
| **AI Governance** | `/ai-governance` | AI usage monitoring — model usage logs, estimated costs, response times, and governance policy compliance. |
| **ISO Audit** | `/iso-audit` | ISO 27001 audit management — control library, findings, corrective actions (with auto-overdue detection), and evidence tracking. |
| **ITIL Audit** | `/itil-audit` | ITIL framework audit management with service management controls and compliance tracking. |
| **NIST Audit** | `/nist-audit` | NIST Cybersecurity Framework audit management with control assessment and gap analysis. |
| **SOC 2 Audit** | `/soc2-audit` | SOC 2 Type II audit management with trust service criteria tracking and evidence collection. |
| **SOX Audit** | `/sox-audit` | Sarbanes-Oxley compliance audit management with financial control assessment. |
| **GDPR Compliance** | `/gdpr-compliance` | GDPR compliance dashboard — ROPA, lawful basis tracking, DPA register, and compliance scoring. |
| **GDPR Breach Register** | `/gdpr-breach` | Data breach incident register — log, classify, notify (owner auto-alerted), and track ICO reporting deadlines. |
| **GDPR Case Gating** | `/gdpr-case-gating` | GDPR compliance gating for case creation — ensures lawful basis is documented before case proceeds. |

### Operations & Team

| Module | Path | Description |
|---|---|---|
| **T&D Dashboard** | `/td-dashboard` | Task and development dashboard — task creation, assignment, status tracking, kanban view, and AI-powered weekly recap generation. |
| **Team Workload** | `/team-workload` | Analyst workload distribution — active cases, high priority counts, overdue tracking, hours logged, and workload history. |
| **Hours Capacity** | `/hours-capacity` | Weekly hours logging, capacity planning per analyst, bulk import from team data, and utilisation tracking. |
| **Schedule** | `/cms/schedule` | Team calendar with shift patterns (7am-5pm, 12pm-10pm), PTO, LOA, regional grouping (APAC, EMEA, MPK, SOMs), and month navigation. |
| **Analyst Schedules** | `/analyst-schedules` | Analyst schedule management with weekly coverage overview, minimum coverage thresholds, and bulk CSV import. |
| **Coverage Report** | `/analyst-coverage` | Weekly coverage analysis derived from analyst schedules — 7-day grid, shift window coverage, and CSV export. |
| **Bulk Team Upload** | `/bulk-team-upload` | Team member management with CSV bulk upload, individual add/edit, and role/region assignment. |
| **Report Builder** | `/automated-reports` | AI-generated report suite — Daily Brief, Weekly Ops, Monthly Summary, and QBR Pack. |
| **Report Templates** | `/report-templates` | 64 report templates linked to products with clone, edit, and delete capabilities. |
| **Weekly Report** | `/weekly-report` | Auto-generated weekly operational summary with regional breakdown, hours summary, staffing comparison, and PDF export. |
| **Monthly Report** | `/monthly-report` | Monthly operational summary with trend analysis and period-over-period comparison. |
| **Scorecard** | `/scorecard` | Team performance scorecard — 7 KPIs across 4 regions (Global, APAC, EMEA, AMER), trend charts, target tracking, AI narrative generation, anomaly detection, and CSV bulk import. |
| **Cost Scorecard** | `/cost-scorecard` | Cost tracking and analysis — average cost per product, analyst hourly rates, and cost efficiency metrics. |
| **Saved Snapshots** | `/saved-snapshots` | Dashboard snapshot history — save, label, set baseline, and compare KPI states over time. |
| **Team Updates Hub** | `/team-updates` | Internal communications hub — pinned updates, announcements, policy changes, and shift notes with category filtering. |
| **Product Catalogue** | `/product-catalogue` | Product and service catalogue management with categorisation and pricing. |
| **Activity Log** | `/activity-log` | Immutable audit trail of all user actions across the platform with search, filter (INFO/WARN/ERROR/SECURITY), and pagination. |

### Knowledge Base

| Module | Path | Description |
|---|---|---|
| **SOP Bot** | `/sop-bot` | RAG-powered chatbot that answers questions against the team's 32 Standard Operating Procedures. Includes Advanced AI Multi-Step Resolver and Gap Analyser. |
| **Platform Docs** | `/platform-docs` | Comprehensive platform documentation with 18 sections covering architecture, modules, and configuration. |
| **Help Centre** | `/help` | FAQ (22 entries across 7 categories), How-To Guides, Keyboard Shortcuts, and Knowledge Base CMS. |
| **Training Portal** | `/training-portal` | LMS-backed training portal with learning tracks and completion tracking. |
| **Training Centre** | `/training` | 23 training modules with 46 downloadable documents (SOPs and Working Instructions), 13-week onboarding curriculum, and team leaderboard. |
| **Videos** | `/videos` | Platform overview and dashboard walkthrough videos. |
| **System Presentation** | `/system-presentation` | Embedded platform overview presentation for onboarding and demos. |

### Administration

| Module | Path | Description |
|---|---|---|
| **My Dashboard** | `/my-dashboard` | Personalised analyst dashboard with custom widget configuration. |
| **Admin Console** | `/admin` | User management (role assignment: admin / user / requester), system configuration, tenant management, AI analyst configuration, demo lead tracking, certificates, report history, and system health. First-run setup checklist included. |
| **System Health** | `/system-health` | 8 automated health checks — cases, SLA breaches, RAZOR alerts, ISO compliance, escalations, country risk, and dashboard stats. Auto-refresh and self-diagnosis documentation. |
| **Security Log** | `/security-log` | SIEM event viewer — login/logout/failure tracking, sanctions refresh events, webhook management, anomaly detection, and CEF CSV export. |
| **Identity Governance** | `/identity-governance` | IAM role management — JML lifecycle (Joiner/Mover/Leaver), role catalogue, user-role assignments, and access reviews with expiry tracking. |
| **SaaS Clients** | `/saas-admin` | Multi-tenant SaaS administration — tenant management, billing records, AI configuration, and invite management. |
| **AI Analysts** | `/ai-analysts` | Virtual AI analyst configuration — persona, capability flags, and assignment to case queues. |
| **Workspace Sharing** | `/workspace-sharing` | Cross-workspace cloning and shareable link generation with expiry settings. |
| **Stakeholder Portals** | `/stakeholder-portals` | Configurable external-facing portals for stakeholders — admin management and read-only view. |
| **Notification Rules** | `/notification-rules` | Configurable rule engine — define triggers, conditions, and delivery channels. Activity log with CSV export. |
| **Integrations** | `/workspace-integrations` | Webhook-based integrations — Slack, Teams, email, and custom endpoints. Event log, test fire, and delivery receipts. |
| **Build Your Platform** | `/build-your-own` | Platform configurator for building custom TriveraCore deployments. |
| **API Keys** | `/api-keys` | API key management with REST API reference documentation. |
| **Deployment Settings** | `/deployment-settings` | Deployment configuration and environment settings management. |
| **AI Provider Settings** | `/ai-provider-settings` | AI provider configuration — model selection, endpoint configuration, and usage limits. |
| **Team Analytics** | `/team-analytics` | HR analytics — headcount by department/region, contract types, salary bands, attrition rates, demographics, and risk analysis. |
| **Exec Summary** | `/exec-summary` | Executive summary dashboard — 8 KPIs, 3 charts (weekly volume, by region, by priority), 60-second briefing, and cross-module links. |

---

## Architecture

```
client/                     ← React 19 SPA (Vite)
  src/
    pages/                  ← 116 page-level components
    components/             ← Shared UI (WorkspaceLayout, DashboardLayout, NotificationBell, Map, AIChatBox, etc.)
    contexts/               ← React contexts
    hooks/                  ← Custom hooks
    lib/trpc.ts             ← tRPC client binding

server/
  _core/                    ← Framework plumbing (OAuth, context, LLM, image gen, maps, notifications)
  routers/                  ← 62 tRPC feature routers
  routers.ts                ← Root router (merges all feature routers)
  db.ts                     ← Drizzle query helpers
  rawDb.ts                  ← mysql2 connection pool for non-Drizzle tables
  sop-docs/                 ← 32 Standard Operating Procedures (Markdown)
  notificationEvaluator.ts  ← Standalone notification rule evaluator

drizzle/
  schema.ts                 ← Drizzle ORM schema (users, notifications, help_centre_articles, etc.)
  migrations/               ← Auto-generated migration files

shared/
  const.ts                  ← Shared constants (error messages, timeouts)
  types.ts                  ← Shared TypeScript types
```

**Request flow:**

```
Browser → Vite dev proxy → Express → tRPC router → Drizzle/rawDb → MySQL/TiDB
                                   ↓
                              ctx.user (JWT session cookie)
```

All API calls go through `/api/trpc` as tRPC batch requests. Authentication context is injected per-request via `server/_core/context.ts`. Protected procedures reject unauthenticated requests with a typed error that the frontend intercepts to redirect to login.

---

## Database

The platform uses two database access patterns:

**Drizzle ORM** (for schema-managed tables in `drizzle/schema.ts`):
- `users` — platform users with role (`admin` | `user` | `requester`)
- `notifications` — in-app notification inbox
- `helpCentreArticles` — Knowledge Base CMS articles

**Raw mysql2 pool** (`server/rawDb.ts`) for all other tables:
- Tables are created with `CREATE TABLE IF NOT EXISTS` inside their respective router files
- Uses a 10-connection pool (`connectionLimit: 10`) for resilience against idle timeouts

To push Drizzle schema changes:

```bash
pnpm db:push
```

---

## Authentication

TriveraCore supports two authentication modes:

### Option A: Email + Password (self-hosted, recommended)

Set `LOCAL_AUTH_ENABLED=true` in your environment. Users register at `/login`. The **first user to register is automatically assigned the `admin` role** — all subsequent registrations default to `user`.

- `POST /api/auth/register` — create account (`name`, `email`, `password`)
- `POST /api/auth/login` — sign in, sets JWT session cookie
- `POST /api/auth/logout` — clears session cookie
- `GET /api/trpc/auth.me` — returns current user from session cookie
- `GET /api/trpc/auth.config` — returns `{ localAuthEnabled, oauthEnabled }` flags

Passwords are hashed with **bcryptjs** (12 rounds). Sessions are signed **JWT cookies** using `JWT_SECRET`. Brute-force protection is enforced via the SIEM event log (auto-blocks IPs after 5 failed attempts in 15 minutes).

### Option B: OAuth 2.0 / SSO

1. Frontend redirects to `getLoginUrl()` which encodes `window.location.origin` in the OAuth state parameter
2. After login, `/api/oauth/callback` sets a signed JWT session cookie
3. Every tRPC request rebuilds `ctx.user` from the cookie via `server/_core/context.ts`

This mode activates automatically when `VITE_APP_ID` and `OAUTH_SERVER_URL` are set.

**Role-based access:**
- `admin` — full access including Admin Console, user management, and system configuration
- `user` — standard analyst access to all operational modules
- `requester` — limited access to Service Requests and request status tracking only

To promote a user to admin, update the `role` field in the `users` table via the Admin Console or direct SQL.

---

## Scheduled Jobs

All scheduled jobs run inside `server/_core/index.ts` using `setInterval`:

| Job | Interval | Description |
|---|---|---|
| RSS Feed Poll | 15 minutes | Fetches configured RSS sources, deduplicates, and stores new RAZOR articles |
| PEP Rescreen | Daily 02:00 | Re-screens all active PEP entities against latest sanctions data |
| ISO Overdue Scan | Daily 08:00 | Marks corrective actions past their due date as Overdue and fires notification rules |
| Location Proximity Check | 15 minutes | Checks personnel itineraries against monitored location zones and creates alerts |
| SOP Seed | On startup | Upserts 32 default SOP documents into the knowledge base |
| Saved Search Execution | 15 minutes | Runs saved RAZOR searches and creates entries for matches |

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

LLM is used in: Weekly Recap generation, SAR draft generation, SOP Bot RAG answers, AI-suggested search terms, PII exposure analysis, Intel Report generation, AI Analyst personas, RAZOR threat classification, Scorecard narrative generation, anomaly detection, and report auto-population.

**Configuration:**
- Set `OPENAI_API_KEY` to use the OpenAI API with `gpt-4o`
- Set `OPENAI_API_URL` to override the base URL (Azure OpenAI, Ollama, LM Studio, or any OpenAI-compatible endpoint)
- If neither is set, LLM features degrade gracefully with an error response

Always call `invokeLLM` from server-side tRPC procedures — never from the frontend.

---

## Development Setup

See [SETUP.md](./SETUP.md) for the full quickstart guide.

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

# Start development server (frontend + backend on port 3000)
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

Tests use **Vitest** and are located in `server/*.test.ts`. The test suite covers:

- `server/auth.logout.test.ts` — logout flow and session cookie clearing
- `server/auth.localAuth.test.ts` — email+password register, login, and brute-force guard
- `server/notificationEvaluator.test.ts` — notification rule evaluation logic (6 tests covering all trigger types, condition matching, and no-match cases)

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

# 5. Build
pnpm build

# 6. Start production server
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

### In Progress
- MCP Security Controls — zero-trust access controls for AI connections to external enterprise data sources
- AI Red Teaming Module — adversarial testing section in AI Governance to run automated attacks against TriveraCore's own AI features
- Multi-Agent Orchestration Visibility — real-time dashboard showing AI agent actions with policy enforcement and cryptographic audit trails

### Planned
- Save AI output to case notes with "Save to Case" button
- @Mentions and notifications in case comments
- Shift Brief to Google Slides export
- ISO findings register per audit cycle
- Evidence file upload for findings and corrective actions
- Global search across cases, RAZOR entries, SOPs, and reports
- Report PDF export from Reports dashboard

---

## Contributing

Follow the four-touch-point build loop:

1. Update schema in `drizzle/schema.ts` → run `pnpm db:push`
2. Add query helpers in `server/db.ts`
3. Add/extend procedures in `server/routers/<feature>.ts`
4. Build UI in `client/src/pages/<Feature>.tsx` using `trpc.*.useQuery/useMutation`

Keep router files under ~150 lines — split into `server/routers/<feature>.ts` once they grow. Cover changes with Vitest specs before submitting.
