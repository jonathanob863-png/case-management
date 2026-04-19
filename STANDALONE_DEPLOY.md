# TriveraCore — Standalone Deployment Guide

This guide covers deploying TriveraCore outside the Manus platform — on Railway, Docker, or any Node.js host. For Manus-hosted deployments, use the built-in Publish button instead.

---

## Architecture Overview

TriveraCore is a full-stack Node.js application with zero vendor lock-in. Every external service uses standard, swappable APIs:

| Service | Manus Mode | Standalone Mode |
|---|---|---|
| **Authentication** | Manus OAuth (auto-configured) | Email + password (built-in) |
| **Database** | Managed TiDB (auto-injected) | Any MySQL 8.0+ or TiDB instance |
| **LLM / AI** | Manus Forge API | Any OpenAI-compatible endpoint |
| **File Storage** | Manus S3 (auto-configured) | AWS S3, Cloudflare R2, MinIO |
| **Email** | Manus notifications | Any SMTP server |
| **Maps** | Manus proxy | Google Maps API key |
| **Cache** | In-process LRU | Redis (recommended for multi-instance) |
| **Payments** | Stripe (auto-configured) | Stripe (your own keys) |

The deploy mode is auto-detected at startup. If `BUILT_IN_FORGE_API_KEY` is present, the app runs in Manus mode. Otherwise, it runs in standalone mode. You can also force a mode with `DEPLOY_MODE=standalone`.

---

## Option 1: Railway

Railway is the fastest path to a standalone deployment. The repository includes a `railway.toml` that handles build and deploy configuration automatically.

### Steps

1. **Create a Railway project** at [railway.app](https://railway.app)

2. **Add a MySQL database** — click "New Service" → "Database" → "MySQL". Railway provisions it and injects `DATABASE_URL` automatically.

3. **Connect your GitHub repo** — click "New Service" → "GitHub Repo" → select the TriveraCore repository. Railway detects the `railway.toml` and `Dockerfile`.

4. **Set environment variables** in the Railway dashboard → Variables tab:

   ```env
   # Required
   JWT_SECRET=<generate with: openssl rand -hex 32>
   LOCAL_AUTH_ENABLED=true
   ALLOW_REGISTRATION=true

   # AI features (optional but recommended)
   OPENAI_API_KEY=sk-...

   # Email notifications (optional)
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=alerts@yourorg.com
   SMTP_PASS=your-app-password
   NOTIFY_EMAIL=admin@yourorg.com

   # File storage (optional — use Railway's S3-compatible storage or external)
   AWS_ACCESS_KEY_ID=...
   AWS_SECRET_ACCESS_KEY=...
   S3_BUCKET_NAME=triveracore-files
   AWS_REGION=us-east-1

   # Stripe (optional)
   STRIPE_SECRET_KEY=sk_test_...
   VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```

   > **Note:** `DATABASE_URL` is injected automatically by Railway's MySQL addon. Do not set it manually.

5. **Deploy** — Railway builds the Docker image and starts the container. The `startCommand` in `railway.toml` runs Drizzle migrations before starting the server.

6. **Register the first admin** — open your Railway URL and navigate to `/login`. The first user to register gets the `admin` role automatically.

### Custom Domain

In Railway dashboard → Settings → Networking → Custom Domain, add your domain and configure DNS as instructed.

---

## Option 2: Docker Compose (Self-Hosted)

The repository includes a `docker-compose.yml` that provisions MySQL, Redis, and MinIO (S3-compatible storage) alongside the TriveraCore application.

### Steps

1. **Clone the repository:**

   ```bash
   git clone https://github.com/jonathanob863-png/team-portal-showcase.git
   cd triveracore
   ```

2. **Create a `.env` file** from the template:

   ```bash
   # Copy the template
   cp ENV_VARS.md .env
   # Edit .env — remove markdown formatting, keep only KEY=value lines
   ```

   At minimum, set:

   ```env
   JWT_SECRET=<generate with: openssl rand -hex 32>
   LOCAL_AUTH_ENABLED=true
   ```

   The Docker Compose file auto-configures `DATABASE_URL`, Redis, and MinIO connections.

3. **Start all services:**

   ```bash
   docker compose up -d
   ```

   This starts MySQL, Redis, MinIO, and TriveraCore. The app container waits for MySQL to be healthy before starting, then runs Drizzle migrations automatically.

4. **Create the S3 bucket in MinIO** (first time only):

   Open `http://localhost:9001` (MinIO Console), log in with `minioadmin` / `minioadmin`, and create a bucket named `triveracore-files`.

5. **Register the first admin** at `http://localhost:3000/login`.

### Production Hardening

For production Docker Compose deployments:

- Change all default passwords in `.env` (`MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `MINIO_ROOT_PASSWORD`)
- Set `ALLOW_REGISTRATION=false` after the first admin registers
- Place behind a reverse proxy (nginx, Caddy, Traefik) with HTTPS
- Set `APP_BASE_URL=https://your-domain.com` for correct email links
- Mount persistent volumes on reliable storage

---

## Option 3: Bare Metal / VPS

### Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 22+ |
| pnpm | Latest (`npm install -g pnpm`) |
| MySQL | 8.0+ or TiDB |

### Steps

1. **Clone and install:**

   ```bash
   git clone https://github.com/jonathanob863-png/team-portal-showcase.git
   cd triveracore
   pnpm install
   ```

2. **Configure environment** — create `.env` at the project root (see [ENV_VARS.md](./ENV_VARS.md) for the full reference):

   ```env
   DATABASE_URL=mysql://user:password@localhost:3306/triveracore
   JWT_SECRET=<openssl rand -hex 32>
   LOCAL_AUTH_ENABLED=true
   ```

3. **Run database migrations:**

   ```bash
   pnpm db:push
   ```

4. **Build and start:**

   ```bash
   pnpm build
   NODE_ENV=production node dist/index.js
   ```

5. **Register the first admin** at `http://localhost:3000/login`.

### Process Management

Use PM2 or systemd to keep the server running:

```bash
# PM2
npm install -g pm2
pm2 start dist/index.js --name triveracore
pm2 save
pm2 startup

# systemd (create /etc/systemd/system/triveracore.service)
# [Unit]
# Description=TriveraCore
# After=network.target mysql.service
#
# [Service]
# Type=simple
# User=triveracore
# WorkingDirectory=/opt/triveracore
# EnvironmentFile=/opt/triveracore/.env
# ExecStart=/usr/bin/node dist/index.js
# Restart=on-failure
#
# [Install]
# WantedBy=multi-user.target
```

---

## Startup Validation

TriveraCore validates the environment at boot and prints a clear diagnostic:

```
╔══════════════════════════════════════════════════════════════╗
║  TriveraCore — Startup Validation                          ║
║  Deploy mode: standalone                                   ║
╚══════════════════════════════════════════════════════════════╝

⚠  3 warning(s):
   → OPENAI_API_KEY not set — AI features will be unavailable
   → SMTP not configured — email notifications will fall back to console logging
   → REDIS_URL not set — using in-process LRU cache

✔  Environment validated — all critical requirements met
```

If critical variables are missing (`DATABASE_URL`, `JWT_SECRET`, or authentication config), the server exits with a clear error message listing exactly what needs to be fixed.

---

## Feature Availability by Configuration

Not all features require all environment variables. The table below shows what works with minimal configuration:

| Feature | DATABASE_URL + JWT_SECRET | + OPENAI_API_KEY | + SMTP | + S3 | + Maps |
|---|---|---|---|---|---|
| Dashboard, task management | Yes | | | | |
| User auth (email/password) | Yes | | | | |
| Case management (CRUD) | Yes | | | | |
| RAZOR OSINT (manual) | Yes | | | | |
| Guardrails engine | Yes | | | | |
| Weekly recap (AI) | | Yes | | | |
| SAR draft generation | | Yes | | | |
| SOP Bot | | Yes | | | |
| Image generation | | Yes | | | |
| Voice transcription | | Yes | | | |
| Email notifications | | | Yes | | |
| Password reset emails | | | Yes | | |
| File uploads / attachments | | | | Yes | |
| PDF report exports | | | | Yes | |
| Geo Intel Map | | | | | Yes |
| Location monitoring | | | | | Yes |

---

## Migrating from Manus to Standalone

If you have an existing Manus-hosted TriveraCore instance and want to migrate:

1. **Export your database** — use `mysqldump` or the Manus Database panel to export all tables
2. **Export uploaded files** — download files from the Manus S3 bucket
3. **Set up standalone** — follow one of the deployment options above
4. **Import the database** — restore the dump into your new MySQL instance
5. **Upload files** — copy files to your new S3 bucket, preserving the key structure
6. **Update user auth** — existing OAuth users will need to register new email/password accounts (the `users` table retains their data, but OAuth tokens are not portable)

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| Server exits with "DATABASE_URL is required" | Set `DATABASE_URL` in your environment or `.env` file |
| Server exits with "No authentication configured" | Set `LOCAL_AUTH_ENABLED=true` or configure OAuth variables |
| Blank page after deploy | Ensure `pnpm build` ran successfully; check that `dist/` contains `index.js` and `client/` |
| "Table doesn't exist" errors | Run `pnpm db:push` or ensure the Railway `startCommand` includes migration |
| AI features return errors | Verify `OPENAI_API_KEY` is set and has credits |
| File uploads fail | Check S3 credentials and bucket name; for MinIO, ensure the bucket exists |
| Emails not sending | Test SMTP credentials; check firewall rules on port 587/465 |
| Maps not loading | Set `VITE_GOOGLE_MAPS_API_KEY` and enable Maps JavaScript API in Google Cloud Console |

---

## Environment Variable Quick Reference

See [ENV_VARS.md](./ENV_VARS.md) for the complete reference with descriptions.

**Minimum (app starts and works):**
```env
DATABASE_URL=mysql://...
JWT_SECRET=<64-char hex>
LOCAL_AUTH_ENABLED=true
```

**Recommended (most features work):**
```env
DATABASE_URL=mysql://...
JWT_SECRET=<64-char hex>
LOCAL_AUTH_ENABLED=true
OPENAI_API_KEY=sk-...
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASS=...
```

**Full (all features enabled):**
All variables from [ENV_VARS.md](./ENV_VARS.md).
