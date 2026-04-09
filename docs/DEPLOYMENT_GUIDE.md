# TriveraCore — Deployment Guide

**Version:** 2.0 | **Date:** 9 April 2026 | **Classification:** Internal

---

## Prerequisites

Before deploying TriveraCore, ensure the following services are available:

| Service | Requirement | Notes |
|---|---|---|
| **Node.js** | v22.x or later | Required for server runtime |
| **MySQL / TiDB** | v8.0+ | Primary database; TiDB for horizontal scaling |
| **S3-Compatible Storage** | AWS S3, Cloudflare R2, or MinIO | File storage for reports, uploads, and exports |
| **SMTP Server** | Any SMTP provider | Email notifications and drip sequences |
| **Stripe Account** | Test or live mode | Payment processing (optional) |
| **VirusTotal API Key** | Free or premium tier | IoC enrichment (optional) |

---

## Environment Variables

### Required

| Variable | Description |
|---|---|
| `DATABASE_URL` | MySQL/TiDB connection string (e.g., `mysql://user:pass@host:3306/db?ssl={"rejectUnauthorized":true}`) |
| `JWT_SECRET` | Secret key for signing JWT session cookies (minimum 32 characters) |
| `VITE_APP_ID` | OAuth application ID |
| `OAUTH_SERVER_URL` | OAuth backend base URL |
| `VITE_OAUTH_PORTAL_URL` | OAuth login portal URL (frontend) |
| `BUILT_IN_FORGE_API_URL` | AI/LLM API endpoint |
| `BUILT_IN_FORGE_API_KEY` | AI/LLM API bearer token (server-side) |

### Optional

| Variable | Description |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe secret key for payment processing |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key (frontend) |
| `VIRUSTOTAL_API_KEY` | VirusTotal API key for IoC enrichment |
| `OWNER_NAME` | Platform owner display name |
| `OWNER_OPEN_ID` | Platform owner OAuth ID |
| `PII_ENCRYPTION_KEY` | Encryption key for personally identifiable information |
| `ALLOW_REGISTRATION` | Enable/disable new user registration |
| `LOCAL_AUTH_ENABLED` | Enable/disable local authentication (bcrypt + JWT) |

---

## Build Process

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Push Database Schema

```bash
pnpm db:push
```

This runs `drizzle-kit generate` followed by `drizzle-kit migrate` to create all 100+ tables. Additional tables created via `CREATE TABLE IF NOT EXISTS` in router files will be auto-created on first server start.

### 3. Build for Production

```bash
pnpm build
```

This runs two build steps:
- **Frontend:** `vite build` compiles React/TypeScript to static assets in `dist/client/`
- **Server:** `esbuild` bundles the server entry point to `dist/index.js`

### 4. Start the Server

```bash
node dist/index.js
```

The server binds to the port specified by the `PORT` environment variable (or a default). It serves both the API (`/api/trpc`) and the static frontend assets.

---

## Database Setup

### Initial Schema

The Drizzle ORM schema in `drizzle/schema.ts` defines 100+ tables. Run `pnpm db:push` to create them.

### Dynamic Tables

Additional tables are created at runtime by individual routers using `CREATE TABLE IF NOT EXISTS`. These include:

- RAZOR monitor tables (per-monitor data storage)
- Detection engine alert tables
- Feed health alert history
- IoC lookup history
- Investigation timeline events
- STIX/TAXII feed configuration
- Threat report storage
- Translation cache

### Indexes

The platform creates 120+ non-primary-key indexes on frequently queried columns (status, analyst, region, createdAt, tenantId, caseRef, severity, category). These are created automatically during schema push and table initialisation.

### Backup Recommendations

| Component | Frequency | Method |
|---|---|---|
| MySQL Database | Daily | `mysqldump` or managed backup |
| S3 Storage | Weekly | Cross-region replication or `aws s3 sync` |
| Environment Variables | On change | Secure vault (e.g., AWS Secrets Manager, HashiCorp Vault) |

---

## Running Tests

```bash
pnpm test
```

All 355 tests across 27 suites run without a live database connection (all DB calls are mocked). Tests verify:

- Authentication flows (login, logout, session verification)
- Case lifecycle CRUD operations
- Compliance framework controls
- Detection engine rule execution
- Financial investigation workflows
- HR investigation workflows
- Notification rule engine
- Report generation (weekly, monthly)
- Sanctions screening
- Security investigator modules (KQL, MITRE, IoC, playbooks)
- Feed intelligence features (quality scoring, OPML, deduplication)
- Translation and auto-translate
- Multi-tenant data isolation
- Error handling compliance across all routers

---

## Health Checks

### Server Health

The dev server logs startup information to `.manus-logs/devserver.log`. Key indicators:

- `[OAuth] Initialized with baseURL` — OAuth configured correctly
- `[RSS] Initial poll` — RSS feed polling engine started
- `Server running on port` — Server bound successfully

### Database Health

The raw mysql2 pool includes built-in health checks:
- Connection pool maintains 20 connections
- Automatic retry logic (up to 5 attempts) for transient failures
- Graceful shutdown on process exit

### Feed Health

The feed health alerting system monitors all 303 RSS feeds:
- Configurable stale threshold (default: 48 hours)
- Email notifications to platform owner on threshold breach
- Alert history with acknowledge/resolve workflow

---

## Scaling Considerations

| Component | Scaling Strategy |
|---|---|
| **Application Server** | Horizontal scaling behind a load balancer (stateless JWT auth) |
| **Database** | TiDB for horizontal scaling; read replicas for query-heavy workloads |
| **S3 Storage** | Inherently scalable; use CDN for frequently accessed assets |
| **RSS Polling** | Distribute feeds across multiple worker processes |
| **AI/LLM Calls** | Rate limiting built into `invokeLLM`; queue for burst traffic |
| **Background Jobs** | Move to dedicated worker process for high-volume deployments |

---

## Security Checklist

- [ ] Set `JWT_SECRET` to a cryptographically random string (minimum 32 characters)
- [ ] Set `PII_ENCRYPTION_KEY` for data-at-rest encryption
- [ ] Enable SSL/TLS for database connections (`?ssl={"rejectUnauthorized":true}`)
- [ ] Configure CORS headers for production domain
- [ ] Set `ALLOW_REGISTRATION=false` for private deployments
- [ ] Review and configure notification rules for security events
- [ ] Enable Stripe webhook signature verification in production
- [ ] Rotate API keys (VirusTotal, Stripe, LLM) on a regular schedule
- [ ] Configure database backup schedule
- [ ] Review multi-tenant isolation settings

---

## Troubleshooting

| Issue | Resolution |
|---|---|
| `ECONNREFUSED` on database | Verify `DATABASE_URL` and ensure MySQL is running with SSL enabled |
| JWT verification fails | Ensure `JWT_SECRET` matches between server restarts |
| RSS feeds not polling | Check server logs for `[RSS]` entries; verify network access to feed URLs |
| Stripe webhooks failing | Verify `STRIPE_WEBHOOK_SECRET` matches the Stripe dashboard configuration |
| VirusTotal returning 403 | Check API key validity and rate limits (free tier: 4 req/min) |
| Translation not working | Verify `BUILT_IN_FORGE_API_KEY` is set and the LLM endpoint is reachable |
| Feed alerts not sending | Verify `OWNER_NAME` and `OWNER_OPEN_ID` are configured for notifications |

---

*Report generated by TriveraCore Documentation System — 9 April 2026*
