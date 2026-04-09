# TriveraCore — Architecture Overview

**Version:** 2.0 | **Date:** 9 April 2026 | **Classification:** Internal

---

## System Architecture

TriveraCore follows a **monolithic full-stack architecture** with clear separation between the frontend client, backend server, and data layer. All communication between the client and server uses **tRPC** (type-safe remote procedure calls), eliminating the need for REST API contracts or manual type definitions.

![Platform Architecture](architecture.png)

---

## Technology Stack

### Frontend

The frontend is built with **React 19** and **TypeScript**, styled with **Tailwind CSS 4** and **shadcn/ui** components. Routing uses **Wouter** (a lightweight alternative to React Router). Data fetching is handled entirely through **tRPC client hooks** backed by **TanStack React Query** for caching, optimistic updates, and background refetching.

The frontend includes **157 page-level components**, **80+ shared UI components**, and **10 custom hooks**. Internationalisation is provided by **i18next** with support for 7 languages and an AI-powered auto-translate feature.

### Backend

The backend runs on **Express 4** with **tRPC 11** as the RPC layer. **Superjson** is used as the transformer, allowing Drizzle ORM rows (including `Date` objects) to be returned directly from procedures without manual serialisation.

The server includes **91 tRPC routers** organised into feature-specific files under `server/routers/`. Authentication uses **JWT cookies** with an OAuth 2.0 flow. Protected procedures inject `ctx.user` automatically.

### Database

The primary database is **MySQL 8+ / TiDB** accessed through two patterns:

The **Drizzle ORM** pattern manages schema-defined tables in `drizzle/schema.ts` with **100+ table definitions**. Migrations are handled via `drizzle-kit generate` and `drizzle-kit migrate`.

The **raw mysql2 pool** pattern (`server/rawDb.ts`) handles dynamically created tables using `CREATE TABLE IF NOT EXISTS`. This pool maintains **20 connections** with automatic retry logic (up to 5 attempts), health checks, and graceful shutdown. Tenant-scoped query helpers (`rawQueryScoped`, `rawExecuteScoped`) automatically inject `AND tenantId = ?` into queries.

### AI Engine

All AI capabilities are centralised through the `invokeLLM` helper function, which provides a unified interface to OpenAI-compatible language models. The platform uses AI for **20+ features** including case triage, threat assessment, report generation, regulatory analysis, content translation, and investigation assistance.

### File Storage

File storage uses **S3-compatible object storage** (AWS S3, Cloudflare R2, or MinIO) via the `storagePut` and `storageGet` helpers. File metadata (path, URL, MIME type, owner) is stored in the database while file bytes reside in S3.

---

## Data Flow

![Data Flow Diagram](data-flow.png)

The platform processes data through four layers:

**Ingestion** receives data from RSS feeds (303 sources polled every 4 hours), STIX/TAXII feeds, manual entry, OPML imports, and external APIs (VirusTotal, abuse.ch, ip-api.com, Google DNS, blocklist.de).

**Processing** handles deduplication, AI triage and classification, threat enrichment from multiple APIs, and quality scoring (frequency, freshness, reliability).

**Storage** persists all data in MySQL (100+ tables) with S3 for file storage and an in-memory translation cache for the i18n system.

**Presentation** surfaces data through the RAZOR Central Command dashboard, IoC Lookup tool, Threat Reports, Investigation Timeline, MITRE ATT&CK Matrix, and Feed Alert pages.

---

## Security Architecture

### Authentication

Authentication supports two modes: **local authentication** (bcryptjs password hashing + JWT session cookies) and **OAuth 2.0** (external identity provider). The JWT secret is stored as an environment variable and never committed to source control.

### Authorisation

Role-based access control uses two roles: `admin` and `user`. Protected procedures use `protectedProcedure` which injects `ctx.user`. Admin-only operations use an additional middleware check on `ctx.user.role`.

### Multi-Tenancy

All tenant-scoped data includes a `tenantId` column. The `rawQueryScoped` and `rawExecuteScoped` helpers automatically inject tenant filtering into all queries. Workspace sharing allows controlled cross-tenant access.

### Data Protection

Personally identifiable information is encrypted at rest using the `PII_ENCRYPTION_KEY` environment variable. The platform supports GDPR data subject access requests and right-to-erasure workflows.

---

## Investigation Workflow

![Investigation Workflow](investigation-workflow.png)

The investigation workflow begins when an alert or indicator is received from one of four sources: RSS feeds, STIX/TAXII feeds, manual entry, or detection rules. The indicator passes through AI triage and live threat intel enrichment (querying 6+ public APIs in parallel). Based on severity, the indicator is either escalated to RAZOR, queued for investigation, or logged for feed quality monitoring.

Escalated indicators follow one of 7 investigation playbooks, each with step-by-step KQL query templates and MITRE ATT&CK technique IDs. The investigation culminates in a threat report (executive, technical, or IoC list format) and is recorded on the investigation timeline.

---

## Feed Intelligence Pipeline

![Feed Intelligence Workflow](feed-intelligence-workflow.png)

The feed intelligence pipeline manages 303 curated RSS feeds from 20 countries, with support for OPML import/export and STIX/TAXII ingestion. Feeds are polled every 4 hours, deduplicated, and classified by AI into RAZOR monitor categories.

Each feed receives a composite quality score (0–100) based on frequency (40 points), freshness (30 points), and reliability (30 points). Feeds scoring below configurable thresholds trigger health alerts with email notifications to the platform owner.

The feed coverage heatmap on RAZOR Central Command provides a live monitor-vs-region grid showing article volume intensity in the last 24 hours.

---

## Scheduled Jobs

The platform runs 12 background jobs:

| Job | Interval | Description |
|---|---|---|
| RSS Feed Polling | 4 hours | Polls 303 RSS feed sources for new articles |
| Feed Health Scan | 6 hours | Checks for stale feeds and triggers alerts |
| SOP Expiry Digest | Daily | Sends digest of SOPs approaching expiry |
| Notification Cleanup | Daily | Removes read notifications older than 30 days |
| Session Cleanup | Daily | Removes expired JWT sessions |
| Report Scheduling | Weekly | Generates scheduled weekly recap reports |
| Compliance Review | Weekly | Checks for overdue compliance assessments |
| Detection Rule Scan | 4 hours | Executes automated detection rules |
| Threat Feed Polling | 4 hours | Polls external threat intelligence APIs |
| STIX Feed Ingestion | Configurable | Polls TAXII 2.1 feeds for new IoCs |
| Translation Cache Cleanup | Daily | Removes stale translation cache entries |
| Audit Log Archival | Monthly | Archives old audit log entries |

---

## Deployment Architecture

The platform is deployed as a single Node.js process serving both the Express API server and the Vite-built static frontend. The build process uses **Vite** for the frontend and **esbuild** for the server bundle.

```
Build: vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist
Start: node dist/index.js
```

Environment variables are injected at runtime. The platform requires a MySQL/TiDB database, S3-compatible storage, and optionally a Stripe account for payment processing.

---

*Report generated by TriveraCore Documentation System — 9 April 2026*
