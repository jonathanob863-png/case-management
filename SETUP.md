# TriveraCore — Self-Hosting Quickstart

This guide gets a production-ready TriveraCore instance running in five steps. For the full environment variable reference, see [README.md](./README.md#environment-variables).

---

## Prerequisites

| Requirement | Version / Notes |
|---|---|
| **Node.js** | 22 or later |
| **pnpm** | `npm install -g pnpm` |
| **MySQL** | 8.0+ or TiDB (any MySQL-compatible host) |
| **Git** | To clone the repository |

---

## Step 1 — Clone and install

```bash
git clone https://github.com/jonathanob863-png/team-portal-showcase.git
cd triveracore
pnpm install
```

---

## Step 2 — Configure environment

Copy the variable template from `ENV_VARS.md` and fill in the required values:

```bash
# Create your .env from the template in ENV_VARS.md
cp ENV_VARS.md .env   # then edit .env — remove the markdown, keep only KEY=value lines
```

**Minimum required variables** (the app will not start without these):

```env
# Database
DATABASE_URL=mysql://user:password@localhost:3306/triveracore

# Session signing key — generate with: openssl rand -hex 32
JWT_SECRET=your-random-secret-here

# Enable email + password login
LOCAL_AUTH_ENABLED=true
```

**Recommended additions:**

```env
# AI features (weekly recap, SAR drafts, SOP Bot, etc.)
OPENAI_API_KEY=sk-...
# Optional: override to use Azure OpenAI, Ollama, or any OpenAI-compatible endpoint
# OPENAI_API_URL=https://your-azure-endpoint.openai.azure.com/

# Email notifications
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=alerts@yourorg.com
SMTP_PASS=your-app-password
NOTIFY_EMAIL=admin@yourorg.com

# File uploads (case attachments, report exports)
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
S3_BUCKET_NAME=triveracore-files
# For Cloudflare R2 or MinIO, also set:
# S3_ENDPOINT=https://your-account.r2.cloudflarestorage.com

# Maps (Geo Intel Map, Location Monitor)
VITE_GOOGLE_MAPS_API_KEY=AIza...

# Redis cache (optional — falls back to in-process LRU if not set)
# Recommended for multi-instance / production deployments
REDIS_URL=redis://localhost:6379
```

> **Tip:** If you skip optional variables, the features that depend on them degrade gracefully — the app still starts and all other modules work normally.

---

## Step 3 — Push the database schema

```bash
pnpm db:push
```

This runs Drizzle migrations to create the `users`, `notifications`, and `helpCentreArticles` tables. All other tables are created automatically on first use by their respective routers.

---

## Step 4 — Start the server

**Development (hot-reload):**

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The Vite dev server and Express backend run in the same process.

**Production:**

```bash
pnpm build
node dist/index.js
```

The server listens on `PORT` (default `3000`). Place it behind a reverse proxy (nginx, Caddy) with HTTPS for production use.

---

## Step 5 — Register the first admin

Navigate to [http://localhost:3000/login](http://localhost:3000/login) and register an account. **The first user to register is automatically assigned the `admin` role.** All subsequent registrations default to `user`.

Once logged in as admin:

1. Go to **Admin Console** (`/admin`) to manage users and roles
2. Go to **Deployment Settings** (`/deployment-settings`) to verify all services are configured
3. Go to **Country Risk Register** (`/country-risk`) and click **Seed Defaults** to populate 30+ country risk ratings
4. Go to **Help Centre** (`/help`) and click **Seed Defaults** to populate the SOP knowledge base

---

## Docker

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm install -g pnpm && pnpm install && pnpm build
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

```bash
docker build -t triveracore .
docker run -p 3000:3000 --env-file .env triveracore
```

---

## OAuth 2.0 / SSO (optional)

To use SSO instead of (or alongside) email+password, configure your OAuth provider and set:

```env
VITE_APP_ID=your-oauth-app-id
OAUTH_SERVER_URL=https://your-oauth-server.com
VITE_OAUTH_PORTAL_URL=https://your-oauth-login-portal.com
```

The callback URL to register with your OAuth provider is:

```
https://your-domain.com/api/oauth/callback
```

See `server/_core/oauth.ts` and `server/_core/sdk.ts` for the full OAuth implementation.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `DATABASE_URL` connection error | Check MySQL is running and the connection string is correct; ensure the database exists |
| Blank page / 404 on `/` | Run `pnpm build` before `node dist/index.js` in production |
| AI features return errors | Verify `OPENAI_API_KEY` is set and has credits; check `OPENAI_API_URL` if using a custom endpoint |
| Maps not loading | Ensure `VITE_GOOGLE_MAPS_API_KEY` is set and the Maps JavaScript API is enabled in Google Cloud Console |
| Emails not sending | Test SMTP credentials with a tool like [smtp4dev](https://github.com/rnwood/smtp4dev); check firewall rules on port 587/465 |
| First user not getting admin | Confirm `LOCAL_AUTH_ENABLED=true` is set; check the `users` table — the `role` column should be `admin` for the first row |

---

For the full environment variable reference, see [ENV_VARS.md](./ENV_VARS.md).
For the full module reference, architecture overview, and contributing guide, see [README.md](./README.md).
