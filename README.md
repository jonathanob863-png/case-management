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
| **Auth** | Email + Password (self-hosted) or Manus OAuth 2.0 (JWT session cookies) |
| **File storage** | AWS S3 (via `storagePut` / `storageGet` helpers) |
| **AI/LLM** | OpenAI API (self-hosted) or Manus built-in LLM API (auto-detected) |
| **Maps** | Google Maps JavaScript API (standard API key or Manus proxy) |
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

TriveraCore supports two authentication modes:

### Option A: Email + Password (self-hosted, recommended)

Set `LOCAL_AUTH_ENABLED=true` in your environment. Users register at `/login` (the built-in login/register page). The **first user to register is automatically assigned the `admin` role** — all subsequent registrations default to `user`.

- `POST /api/auth/register` — create account (`name`, `email`, `password`)
- `POST /api/auth/login` — sign in, sets JWT session cookie
- `POST /api/auth/logout` — clears session cookie
- `GET /api/trpc/auth.me` — returns current user from session cookie
- `GET /api/trpc/auth.config` — returns `{ localAuthEnabled, oauthEnabled }` flags

Passwords are hashed with **bcryptjs** (12 rounds). Sessions are signed **JWT cookies** using `JWT_SECRET`. Brute-force protection is enforced via the SIEM event log (auto-blocks IPs after 5 failed attempts in 15 minutes).

### Option B: Manus OAuth 2.0 (Manus platform only)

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

The helper **auto-detects the runtime environment**:
- **Self-hosted**: set `OPENAI_API_KEY` → uses `api.openai.com` with `gpt-4o`
- **Custom endpoint**: set `OPENAI_API_URL` to override (Azure OpenAI, Ollama, LM Studio, etc.)
- **Manus platform**: `BUILT_IN_FORGE_API_KEY` / `BUILT_IN_FORGE_API_URL` are auto-injected → uses Gemini 2.5 Flash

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

For self-hosted deployments, create a `.env` file in the project root. On the Manus platform, all required variables are injected automatically.

### Required (all deployments)

| Variable | Description |
|---|---|
| `DATABASE_URL` | MySQL/TiDB connection string, e.g. `mysql://user:pass@host:3306/db` |
| `JWT_SECRET` | Random secret for signing JWT session cookies (min 32 chars) |

### Authentication — choose one

| Variable | Description |
|---|---|
| `LOCAL_AUTH_ENABLED=true` | Enable email+password auth (self-hosted) |
| `VITE_APP_ID` | Manus OAuth app ID (Manus platform only) |
| `OAUTH_SERVER_URL` | Manus OAuth backend URL (Manus platform only) |
| `VITE_OAUTH_PORTAL_URL` | Manus login portal URL (Manus platform only) |

### LLM / AI — choose one

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | OpenAI API key (self-hosted) |
| `OPENAI_API_URL` | Override API base URL (Azure OpenAI, Ollama, etc.) — optional |
| `BUILT_IN_FORGE_API_KEY` | Manus Forge API key (auto-injected on Manus platform) |
| `BUILT_IN_FORGE_API_URL` | Manus Forge API URL (auto-injected on Manus platform) |

### File Storage — choose one

| Variable | Description |
|---|---|
| `AWS_ACCESS_KEY_ID` | AWS / Cloudflare R2 / MinIO access key |
| `AWS_SECRET_ACCESS_KEY` | AWS / Cloudflare R2 / MinIO secret key |
| `AWS_REGION` | S3 region (e.g. `us-east-1`) |
| `S3_BUCKET_NAME` | Target S3 bucket name |
| `S3_ENDPOINT` | Custom endpoint URL for MinIO or Cloudflare R2 (optional) |

### Notifications — choose one

| Variable | Description |
|---|---|
| `SMTP_HOST` | SMTP server hostname (e.g. `smtp.gmail.com`) |
| `SMTP_PORT` | SMTP port — `587` (TLS) or `465` (SSL) |
| `SMTP_USER` | SMTP username / sender address |
| `SMTP_PASS` | SMTP password or app password |
| `SMTP_FROM` | Sender display name and address (optional, defaults to `SMTP_USER`) |
| `NOTIFY_EMAIL` | Recipient email for owner notifications |

### Maps

| Variable | Description |
|---|---|
| `VITE_GOOGLE_MAPS_API_KEY` | Standard Google Maps API key (self-hosted) |
| `VITE_FRONTEND_FORGE_API_KEY` | Manus Forge frontend key — provides Maps proxy (auto-injected on Manus) |
| `VITE_FRONTEND_FORGE_API_URL` | Manus Forge frontend URL (auto-injected on Manus) |

### Owner Info

| Variable | Description |
|---|---|
| `OWNER_NAME` | Platform owner display name |
| `OWNER_OPEN_ID` | Platform owner unique ID |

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

### On the Manus Platform (recommended)

1. Save a checkpoint (creates a git commit)
2. Click **Publish** in the Management UI header
3. The platform builds and deploys to `https://<project>.manus.space`

Custom domains can be configured in **Settings → Domains** in the Management UI.

### Self-Hosted (Docker / VPS / Railway / Render)

```bash
# 1. Clone the repository
git clone https://github.com/your-org/triveracore.git
cd triveracore

# 2. Install dependencies
pnpm install

# 3. Configure environment
# Create a .env file with the variables listed above
# At minimum: DATABASE_URL, JWT_SECRET, LOCAL_AUTH_ENABLED=true
# Add OPENAI_API_KEY for AI features
# Add SMTP_* vars for email notifications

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

## Contributing

Follow the four-touch-point build loop:

1. Update schema in `drizzle/schema.ts` → run `pnpm db:push`
2. Add query helpers in `server/db.ts`
3. Add/extend procedures in `server/routers/<feature>.ts`
4. Build UI in `client/src/pages/<Feature>.tsx` using `trpc.*.useQuery/useMutation`

Keep router files under ~150 lines — split into `server/routers/<feature>.ts` once they grow. Cover changes with Vitest specs before submitting.
