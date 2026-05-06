# Vercel Deployment Guide

This guide walks through deploying TriveraCore to Vercel.

## Quick Start

### 1. Push to GitHub
```bash
git push origin main
```

### 2. Connect to Vercel
1. Go to [vercel.com](https://vercel.com)
2. Sign in with GitHub
3. Click **Add New... → Project**
4. Select `jonathanob863-png/case-management`
5. Click **Import**

### 3. Configure Environment Variables

In the Vercel dashboard, add these environment variables under **Settings → Environment Variables**:

#### Required
- `DATABASE_URL` — MySQL/TiDB connection string (e.g., `mysql://user:pass@host:3306/db`)
- `JWT_SECRET` — Min 32-character random secret for session signing

#### Authentication
- `LOCAL_AUTH_ENABLED=true` — Enable email/password login
- `ALLOW_REGISTRATION=true` — Allow new user signups (optional)

#### Optional (AI Features)
- `OPENAI_API_KEY` — For AI-powered features
- `OPENAI_API_URL` — Custom LLM endpoint (Azure, Ollama, etc.)

#### Optional (File Storage)
- `AWS_ACCESS_KEY_ID` — S3/R2/MinIO access key
- `AWS_SECRET_ACCESS_KEY` — S3/R2/MinIO secret key
- `AWS_REGION` — S3 region (e.g., `us-east-1`)
- `S3_BUCKET_NAME` — Target bucket name
- `S3_ENDPOINT` — Custom S3 endpoint (for R2 or MinIO)

#### Optional (Email)
- `SMTP_HOST` — SMTP server hostname
- `SMTP_PORT` — SMTP port (587 or 465)
- `SMTP_USER` — SMTP username
- `SMTP_PASS` — SMTP password/app password
- `SMTP_FROM` — Sender name and address
- `NOTIFY_EMAIL` — Owner email for health alerts

#### Optional (Maps & APIs)
- `VITE_GOOGLE_MAPS_API_KEY` — Google Maps JavaScript API key
- `GOOGLE_MAPS_API_KEY` — Google Maps server-side API key
- `VIRUSTOTAL_API_KEY` — VirusTotal API key

### 4. Deploy

Click **Deploy** and wait for the build to complete. Vercel will:
- Run `pnpm install --frozen-lockfile`
- Execute `pnpm build`
- Bundle frontend (Vite) and backend (esbuild)
- Output artifacts to `dist/`

### 5. First Login

Once deployed:
1. Visit your Vercel domain (e.g., `https://case-management.vercel.app`)
2. Go to `/login`
3. Create your first account
4. The user will automatically be granted `admin` role (no other users exist yet)

## Database Setup

Before deployment, ensure your MySQL database exists and is accessible. If using **Planet Scale**, **Railway**, or **Render**:

1. Create a MySQL 8+ instance
2. Get the connection string
3. Add it to Vercel environment variables as `DATABASE_URL`
4. After first deployment, run database migrations via the `/api/admin/setup` endpoint

## Architecture

TriveraCore runs on Vercel using:
- **Frontend**: Vite (static bundle served from `dist/client/`)
- **Backend**: Express server (Node.js 22.x, 3GB memory, 60s timeout)
- **Database**: Remote MySQL 8+ / TiDB

The `vercel.json` config ensures the server function gets sufficient memory (3008 MB) and timeout (60s) for data-heavy operations.

## Monitoring & Logs

1. Go to **Deployments → Logs** in Vercel dashboard
2. View real-time build and runtime logs
3. Check **Settings → Git** to enable auto-deploy on push

## Scaling

By default, Vercel auto-scales based on traffic. Adjust per the dashboard:
- **Concurrency**: Up to ~10 concurrent requests per function instance
- **Memory**: 3008 MB per function (configured in `vercel.json`)
- **Timeout**: 60 seconds per request (production limit)

For heavy batch workloads, consider:
1. Splitting long-running operations into scheduled jobs (via `/api/scheduled/*`)
2. Using external job queue (Bull, Bee-Queue) with separate worker dyno
3. Pre-computing reports and caching results

## Troubleshooting

### Build Fails
- Check **Logs** tab for errors
- Verify `package.json` scripts: `build`, `start`
- Ensure `tsconfig.json` and `vite.config.ts` are valid

### Runtime Errors
- Check **Logs → Runtime** for stack traces
- Verify environment variables are set (case-sensitive)
- Ensure `DATABASE_URL` is correct and database is reachable

### Slow Response Times
- Check **Ops Health Dashboard** at `/ops-health`
- Review slow queries in database logs
- Consider adding database indexes via the Index Suggestions tab

### Session/Auth Issues
- Verify `JWT_SECRET` is min 32 characters
- Check that cookies are working (browser DevTools → Application)
- Ensure domain matches between frontend and backend

## Rollback

To revert to a previous deployment:
1. Go to **Deployments** in Vercel dashboard
2. Find the working deployment
3. Click the three-dot menu → **Redeploy**

## Custom Domain

1. In Vercel dashboard, go to **Settings → Domains**
2. Click **Add Domain**
3. Point your DNS records to Vercel (CNAME or A record)
4. Vercel auto-generates SSL certificate

---

For production deployments, also see [STANDALONE_DEPLOY.md](./STANDALONE_DEPLOY.md) for Railway, Docker Compose, and bare metal options.
