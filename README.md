# TriveraCore — Team Operations Portal

TriveraCore is a unified, full-stack operations platform built for intelligence, compliance, and case management teams. It consolidates case tracking, OSINT monitoring, regulatory compliance, financial crime analysis, identity governance, and operational reporting into a single authenticated web application.

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Module Reference](#module-reference)
   - [Core](#core)
   - [Intelligence](#intelligence)
   - [Operations](#operations)
   - [Compliance](#compliance)
   - [Platform](#platform)
   - [Admin](#admin)
   - [Support](#support)
4. [Architecture](#architecture)
5. [Database](#database)
6. [Authentication](#authentication)
7. [Scheduled Jobs](#scheduled-jobs)
8. [Notification Rules Engine](#notification-rules-engine)
9. [File Storage](#file-storage)
10. [LLM Integration](#llm-integration)
11. [Development Setup](#development-setup)
12. [Environment Variables](#environment-variables)
13. [Testing](#testing)
14. [Deployment](#deployment)

---

## Overview

TriveraCore is designed for operational teams that need a single pane of glass across:

- **Case management** — intake, triage, SLA tracking, analyst assignment, and weekly recap generation
- **OSINT & intelligence** — RAZOR feed monitoring, geo-intel mapping, subject profiling, and collection planning
- **Regulatory compliance** — ISO 27001, GDPR, NIST CSF, SOX, and ITIL audit tracking
- **Financial crime** — PEP/sanctions screening, MLRO workflows, crypto reporting, and SAR drafting
- **Identity & access** — role-based access control, JML lifecycle, access reviews, and SIEM event monitoring
- **Operational analytics** — team workload, hours capacity, scorecard KPIs, and automated report generation

All modules share a common authentication layer, notification system, activity audit log, and role-based access control.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Tailwind CSS 4, shadcn/ui (Radix UI), Wouter routing |
| **API layer** | tRPC 11 (end-to-end type safety, no REST boilerplate) |
| **Backend** | Node.js, Express 4, TypeScript |
| **Database** | MySQL / TiDB (Drizzle ORM for schema tables, raw mysql2 pool for legacy tables) |
| **Auth** | Manus OAuth 2.0 (JWT session cookies) |
| **File storage** | AWS S3 (via `storagePut` / `storageGet` helpers) |
| **AI/LLM** | Manus built-in LLM API (`invokeLLM`) |
| **Maps** | Google Maps JavaScript API (via Manus proxy — no API key required) |
| **Charts** | Chart.js, D3.js |
| **Testing** | Vitest |
| **Build** | Vite (frontend), esbuild (server bundle) |

---

## Module Reference

### Core

| Module | Path | Description |
|---|---|---|
| **Dashboard** | `/hub` | Unified KPI dashboard — SR pending, SLA breaches, open cases, RAZOR alerts, ISO compliance, overdue CAs, PEP matches, sanctions hits, MLRO queue. Includes manager portal, team capacity bar, approval queue, and live case stream. |
| **Case Management** | `/cms` | Full case lifecycle — create, assign, update status, SLA tracking, priority flags, @mention notifications, comment threads, weekly recap AI generation, and Google Slides export. Sub-portals: Admin, Analyst, Archive, PTO, Schedule, SOM, Team views. |
| **Service Requests** | `/service-requests` | Intake form for service requests with SLA tracking, requester portal (`/request-status`), and approval workflow. |
| **RAZOR Intelligence** | `/razor` | OSINT feed aggregator — RSS ingestion, AI-scored articles, escalation queue, keyword filtering, and source management. |
| **SOP Bot** | `/sop-bot` | RAG-powered chatbot that answers questions against the team's Standard Operating Procedures library. |
| **Training** | `/training` | LMS-backed training portal with video modules, quizzes, completion tracking, and onboarding flows. |
| **Activity Log** | `/activity-log` | Immutable audit trail of all user actions across the platform with search and filter. |
| **Case Stream** | `/case-stream` | Real-time feed of case updates, comments, and status changes across all open cases. |

---

### Intelligence

| Module | Path | Description |
|---|---|---|
| **Intel Registers** | `/intel-registers` | Structured intelligence register for logging, categorising, and tracking intelligence items and sources. |
| **Location Monitor** | `/location-monitor` | Personnel itinerary tracking with proximity alerts — monitors when tracked individuals enter defined radius zones. Auto-creates DB tables on startup. |
| **Geo Intel Map** | `/geo-intel-map` | Google Maps overlay combining RAZOR feed pins, country risk choropleth, and custom intel markers. |
| **Globe Intel** | `/globe-intel` | D3-powered 3D globe visualisation of country risk ratings from the Country Risk Register. |
| **Intel Reports** | `/intel-report` | AI-assisted intelligence report generator with structured templates and export. |
| **Collection Planning** | `/intel-collection-plan` | Intelligence collection plan builder — requirements, sources, tasking, and review cycles. |
| **Country Risk Assessment** | `/country-risk-assessment` | Per-country risk assessment workflow with scoring matrix and analyst sign-off. |
| **Monitoring Searches** | `/monitoring-searches` | Saved search management, Person of Interest (POI) profiles, watchlist, and AI-suggested search term expansion. |
| **Monitoring Escalation** | `/monitoring-escalation` | Alert escalation management by category — create, update status, and track resolution across escalation tiers. |
| **Online Risk Profile** | `/online-risk-profile` | Subject digital footprint profiling — generates targeted search URLs, tracks exposure findings, and exports to Google Docs. |
| **Financial Intelligence** | `/financial-intelligence` | Sanctions quick-search and AI-assisted SAR draft generation for financial intelligence workflows. |

---

### Operations

| Module | Path | Description |
|---|---|---|
| **T&D Dashboard** | `/td-dashboard` | Training and development KPI dashboard — completion rates, overdue training, team progress. |
| **Team Workload** | `/team-workload` | Analyst workload distribution — task counts, capacity bars, reassignment logging, and workload history. |
| **Reports Dashboard** | `/reports` | Aggregated reporting hub linking to all report types across the platform. |
| **Schedule** | `/cms/schedule` | Team calendar with PTO, public holidays (EMEA/APAC/custom regions), and task scheduling. |
| **Hours Capacity** | `/hours-capacity` | Weekly hours logging, capacity planning per analyst, bulk import from team data, and utilisation tracking. |
| **Report Builder** | `/automated-reports` | AI-generated report suite — Daily Brief, Weekly Ops, Monthly Summary, and QBR Pack. One-click generation and distribution. |
| **Scorecard** | `/scorecard` | Team performance scorecard with configurable KPIs, trend charts, and period-over-period comparison. |
| **Saved Snapshots** | `/saved-snapshots` | Dashboard snapshot history — save, label, set baseline, and compare KPI states over time. |

---

### Compliance

| Module | Path | Description |
|---|---|---|
| **Compliance Hub** | `/compliance` | Central compliance dashboard aggregating status across all frameworks (ISO, GDPR, NIST, SOX, ITIL). |
| **Periodic Reviews** | `/periodic-reviews` | Scheduled review management — create, assign, track completion, and escalate overdue reviews. |
| **Financial Investigations** | `/financial-investigations` | PEP screening, sanctions checking, MLRO case management, and financial crime workflow tracking. |
| **ISO Audit** | `/iso-audit` | ISO 27001 audit management — control library, findings, corrective actions (with auto-overdue detection), and evidence tracking. |
| **GDPR Compliance** | `/gdpr-compliance` | GDPR compliance dashboard — ROPA, lawful basis tracking, DPA register, and compliance scoring. |
| **GDPR Breach Register** | `/gdpr-breach` | Data breach incident register — log, classify, notify (owner auto-alerted on new breach), and track ICO reporting deadlines. |
| **Subject Monitoring** | `/subject-monitoring` | Data subject request tracking — SARs, erasure requests, rectification, and response deadline management. |
| **Entity Register** | `/entity-register` | Legal entity and third-party register with risk classification and review scheduling. |
| **Country Risk Register** | `/country-risk` | Country risk ratings database — seed 30+ countries with one click, used by Globe Intel and Geo Intel Map. |
| **PII Removal** | `/pii-removal` | PII exposure tracking — AI-powered analysis, per-platform removal requests, and status tracking. |

---

### Platform

| Module | Path | Description |
|---|---|---|
| **Stakeholder Portals** | `/stakeholder-portals` | Configurable external-facing portals for stakeholders — admin management and read-only view. |
| **Notification Rules** | `/notification-rules` | Configurable rule engine — define triggers (case priority, country risk change, ISO overdue, etc.), conditions, and delivery channels. Activity log with CSV export. |
| **Integrations** | `/workspace-integrations` | Webhook-based integrations — Slack, Teams, email, and custom endpoints. Event log, test fire, and delivery receipts. |

---

### Admin

| Module | Path | Description |
|---|---|---|
| **Admin Console** | `/admin` | User management (role assignment: admin / user / requester), system configuration, and platform settings. |
| **System Health** | `/system-health` | Live service health checks, scheduler status, DB connectivity, and dependency versions. |
| **Security Log** | `/security-log` | SIEM event viewer — filter by severity/type, webhook management, blocked IP list, and anomaly statistics. |
| **Identity Governance** | `/identity-governance` | IAM role management, user-role assignments, access reviews, and JML (Joiner/Mover/Leaver) lifecycle tracking. |
| **SaaS Clients** | `/saas-admin` | Multi-tenant SaaS administration — tenant management, billing records, AI configuration, and invite management. |
| **AI Analysts** | `/ai-analysts` | Virtual AI analyst configuration — persona, capability flags, and assignment to case queues. |
| **Workspace Sharing** | `/workspace-sharing` | Cross-workspace data sharing configuration and access grants. |

---

### Support

| Module | Path | Description |
|---|---|---|
| **Help Centre** | `/help` | FAQ, quick reference guides, keyboard shortcuts, and a Knowledge Base CMS (admin article editor with markdown, tags, publish/draft, and seed defaults). |
| **System Presentation** | `/system-presentation` | Embedded platform overview presentation for onboarding and demos. |

---

## Architecture

```
client/                     ← React 19 SPA (Vite)
  src/
    pages/                  ← 76 page-level components
    components/             ← Shared UI (DashboardLayout, NotificationBell, Map, AIChatBox, etc.)
    contexts/               ← React contexts
    hooks/                  ← Custom hooks (useAuth)
    lib/trpc.ts             ← tRPC client binding

server/
  _core/                    ← Framework plumbing (OAuth, context, LLM, image gen, maps, notifications)
  routers/                  ← 37 tRPC feature routers
  routers.ts                ← Root router (merges all feature routers)
  db.ts                     ← Drizzle query helpers
  rawDb.ts                  ← mysql2 connection pool for non-Drizzle tables
  notificationEvaluator.ts  ← Standalone notification rule evaluator
  notificationEvaluator.test.ts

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

TriveraCore uses **Manus OAuth 2.0**:

1. Frontend redirects to `getLoginUrl()` (from `client/src/const.ts`) which encodes `window.location.origin` in the OAuth state parameter
2. After login, the OAuth callback at `/api/oauth/callback` sets a signed JWT session cookie
3. Every tRPC request rebuilds `ctx.user` from the cookie via `server/_core/context.ts`
4. `protectedProcedure` throws `UNAUTHORIZED` if no valid session exists
5. The frontend's `QueryClient` intercepts this error and redirects to login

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
| SOP Seed | On startup | Upserts 25 default SOP documents into the knowledge base |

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

All file uploads use AWS S3 via `server/storage.ts`:

```typescript
import { storagePut } from "./server/storage";

const { url } = await storagePut(
  `${userId}-files/${fileName}-${randomSuffix()}.pdf`,
  fileBuffer,
  "application/pdf"
);
```

Static assets (images, icons) used in the frontend are uploaded via `manus-upload-file --webdev` and referenced by CDN URL. **Do not store binary assets in `client/public/` or `client/src/assets/`** — this causes deployment timeouts.

---

## LLM Integration

AI features use the built-in `invokeLLM` helper from `server/_core/llm.ts`:

```typescript
import { invokeLLM } from "./_core/llm";

const response = await invokeLLM({
  messages: [
    { role: "system", content: "You are an intelligence analyst." },
    { role: "user", content: prompt },
  ],
});
```

LLM is used in: Weekly Recap generation, SAR draft generation, SOP Bot RAG answers, AI-suggested search terms, PII exposure analysis, Intel Report generation, and AI Analyst personas.

Always call `invokeLLM` from server-side tRPC procedures — never from the frontend.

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

All environment variables are injected by the Manus platform. Do not commit `.env` files.

| Variable | Used By | Description |
|---|---|---|
| `DATABASE_URL` | Server | MySQL/TiDB connection string |
| `JWT_SECRET` | Server | Session cookie signing secret |
| `VITE_APP_ID` | Frontend | Manus OAuth application ID |
| `OAUTH_SERVER_URL` | Server | Manus OAuth backend base URL |
| `VITE_OAUTH_PORTAL_URL` | Frontend | Manus login portal URL |
| `BUILT_IN_FORGE_API_URL` | Server | Manus built-in APIs base URL (LLM, storage, notifications) |
| `BUILT_IN_FORGE_API_KEY` | Server | Bearer token for built-in APIs (server-side) |
| `VITE_FRONTEND_FORGE_API_KEY` | Frontend | Bearer token for built-in APIs (frontend) |
| `VITE_FRONTEND_FORGE_API_URL` | Frontend | Built-in APIs URL for frontend |
| `OWNER_OPEN_ID` | Server | Platform owner's OAuth ID (for `notifyOwner`) |
| `OWNER_NAME` | Server | Platform owner's display name |

See `server/_core/env.ts` for the full validated environment schema.

---

## Testing

```bash
pnpm test
```

Tests use **Vitest** and are located in `server/*.test.ts`. The test suite covers:

- `server/auth.logout.test.ts` — OAuth logout flow
- `server/notificationEvaluator.test.ts` — Notification rule evaluation logic (6 tests covering all trigger types, condition matching, and no-match cases)

All tests mock the database layer and run without a live DB connection.

---

## Deployment

TriveraCore is deployed via the **Manus platform**:

1. Save a checkpoint (creates a git commit)
2. Click **Publish** in the Management UI header
3. The platform builds and deploys to `https://<project>.manus.space`

Custom domains can be configured in **Settings → Domains** in the Management UI.

> **Note:** Do not attempt manual deployment to external providers (Railway, Vercel, Render) — the platform uses Manus-specific environment injection and OAuth that requires the Manus hosting environment.

---

## Contributing

Follow the four-touch-point build loop:

1. Update schema in `drizzle/schema.ts` → run `pnpm db:push`
2. Add query helpers in `server/db.ts`
3. Add/extend procedures in `server/routers/<feature>.ts`
4. Build UI in `client/src/pages/<Feature>.tsx` using `trpc.*.useQuery/useMutation`

Keep router files under ~150 lines — split into `server/routers/<feature>.ts` once they grow. Cover changes with Vitest specs before submitting.
