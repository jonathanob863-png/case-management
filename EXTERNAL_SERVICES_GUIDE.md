# External Services Configuration Guide

This document provides a step-by-step walkthrough for configuring all external services, APIs, and credentials required to run TriveraCore in production. Each section is ordered by priority — start from the top and work down.

All environment variables are set via **Settings > Secrets** in the Management UI (or via `webdev_request_secrets` during development).

---

## Table of Contents

1. [Database (Required)](#1-database)
2. [Authentication (Required)](#2-authentication)
3. [SMTP / Email (Required for Notifications)](#3-smtp--email)
4. [S3 File Storage (Required for Uploads)](#4-s3-file-storage)
5. [OpenAI / LLM (Required for AI Features)](#5-openai--llm)
6. [Stripe Payments (Required for Billing)](#6-stripe-payments)
7. [Google Maps (Optional)](#7-google-maps)
8. [PII Encryption (Recommended)](#8-pii-encryption)
9. [App Base URL (Required for Emails)](#9-app-base-url)
10. [Verification Checklist](#10-verification-checklist)

---

## 1. Database

**Status:** Auto-configured on Manus hosting. Manual setup required for self-hosted deployments.

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | MySQL/TiDB connection string | `mysql://user:pass@host:3306/dbname?ssl={"rejectUnauthorized":true}` |

**Steps:**
1. Create a MySQL 8.0+ or TiDB Serverless database.
2. Copy the connection string and set `DATABASE_URL`.
3. Run `pnpm db:push` to apply schema migrations.
4. Verify by checking the Dashboard > Database panel in the Management UI.

**Self-hosted tip:** Enable SSL in production. Append `?ssl={"rejectUnauthorized":true}` to the connection string.

---

## 2. Authentication

TriveraCore supports two authentication modes. Choose one (or both):

### Option A: Local Email + Password Auth (Recommended for Self-Hosted)

| Variable | Description | Default |
|----------|-------------|---------|
| `LOCAL_AUTH_ENABLED` | Enable email/password login | `false` |
| `ALLOW_REGISTRATION` | Allow new account sign-ups | `true` |
| `JWT_SECRET` | Secret key for signing session cookies | (auto-generated on Manus) |

**Steps:**
1. Set `LOCAL_AUTH_ENABLED` to `true`.
2. Set `JWT_SECRET` to a random 64-character hex string: `openssl rand -hex 32`
3. Set `ALLOW_REGISTRATION` to `true` initially, then `false` after creating your admin account.
4. Navigate to `/register` to create the first user, then promote them to admin via Database > users table (set `role` to `admin`).

### Option B: Manus OAuth / SSO (Managed Hosting)

| Variable | Description |
|----------|-------------|
| `VITE_APP_ID` | Manus OAuth application ID |
| `OAUTH_SERVER_URL` | Manus OAuth backend base URL |
| `VITE_OAUTH_PORTAL_URL` | Manus login portal URL (frontend) |
| `OWNER_OPEN_ID` | Owner's Manus OpenID |

These are **auto-configured** on Manus hosting. No action needed.

---

## 3. SMTP / Email

**Unlocks:** Password reset emails, delegation notifications, quiz completion alerts, review reminders, case alerts, weekly recaps, SLA breach warnings, and all 10+ email notification types.

| Variable | Description | Example |
|----------|-------------|---------|
| `SMTP_HOST` | SMTP server hostname | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP server port | `587` (TLS) or `465` (SSL) |
| `SMTP_USER` | SMTP username/email | `alerts@yourcompany.com` |
| `SMTP_PASS` | SMTP password or app password | `xxxx xxxx xxxx xxxx` |
| `SMTP_FROM` | "From" address on outgoing emails | `TriveraCore <alerts@yourcompany.com>` |
| `NOTIFY_EMAIL` | Admin notification recipient | `admin@yourcompany.com` |

**Steps:**

### Using Gmail:
1. Go to [Google Account Security](https://myaccount.google.com/security).
2. Enable 2-Step Verification if not already enabled.
3. Go to [App Passwords](https://myaccount.google.com/apppasswords) and generate a new app password for "Mail".
4. Set the variables:
   - `SMTP_HOST` = `smtp.gmail.com`
   - `SMTP_PORT` = `587`
   - `SMTP_USER` = `your.email@gmail.com`
   - `SMTP_PASS` = the 16-character app password (no spaces)
   - `SMTP_FROM` = `TriveraCore <your.email@gmail.com>`
   - `NOTIFY_EMAIL` = your admin email address

### Using Microsoft 365 / Outlook:
1. `SMTP_HOST` = `smtp.office365.com`
2. `SMTP_PORT` = `587`
3. `SMTP_USER` = your Microsoft 365 email
4. `SMTP_PASS` = your password (or app password if MFA enabled)

### Using Amazon SES:
1. Verify your sending domain in the SES console.
2. Create SMTP credentials in SES > SMTP Settings.
3. `SMTP_HOST` = `email-smtp.us-east-1.amazonaws.com` (use your region)
4. `SMTP_PORT` = `587`
5. `SMTP_USER` = SES SMTP username
6. `SMTP_PASS` = SES SMTP password

### Using SendGrid:
1. Create an API key at [SendGrid API Keys](https://app.sendgrid.com/settings/api_keys).
2. `SMTP_HOST` = `smtp.sendgrid.net`
3. `SMTP_PORT` = `587`
4. `SMTP_USER` = `apikey` (literal string)
5. `SMTP_PASS` = your SendGrid API key

**Verification:** After setting all SMTP variables, trigger a test by using the "Forgot Password" flow or delegating a review to yourself. Check the server logs for `[Email] Sent successfully` or error messages.

---

## 4. S3 File Storage

**Unlocks:** File uploads, quiz certificate PDFs, investigation report attachments, profile avatars, and all document storage.

| Variable | Description | Example |
|----------|-------------|---------|
| `AWS_ACCESS_KEY_ID` | S3 access key | `AKIAIOSFODNN7EXAMPLE` |
| `AWS_SECRET_ACCESS_KEY` | S3 secret key | `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY` |
| `S3_BUCKET_NAME` | Bucket name | `triveracore-files` |
| `AWS_REGION` | AWS region (default: `us-east-1`) | `eu-west-1` |
| `S3_ENDPOINT` | Custom endpoint (MinIO/R2) | `https://acct.r2.cloudflarestorage.com` |

**Steps:**

### Using AWS S3:
1. Create an S3 bucket in the AWS Console with "Block all public access" **disabled** (or configure a bucket policy for public read).
2. Create an IAM user with `AmazonS3FullAccess` policy (or a scoped policy for your bucket).
3. Generate access keys for the IAM user.
4. Set the four required variables above.

### Using Cloudflare R2 (cheaper, no egress fees):
1. Create an R2 bucket in the Cloudflare dashboard.
2. Go to R2 > Manage R2 API Tokens > Create API Token.
3. Set:
   - `S3_ENDPOINT` = `https://<account-id>.r2.cloudflarestorage.com`
   - `AWS_ACCESS_KEY_ID` = R2 access key
   - `AWS_SECRET_ACCESS_KEY` = R2 secret key
   - `S3_BUCKET_NAME` = your bucket name
   - `AWS_REGION` = `auto`

### Using MinIO (self-hosted):
1. Run MinIO: `docker run -p 9000:9000 minio/minio server /data`
2. Set:
   - `S3_ENDPOINT` = `http://localhost:9000`
   - `AWS_ACCESS_KEY_ID` = `minioadmin`
   - `AWS_SECRET_ACCESS_KEY` = `minioadmin`
   - `S3_BUCKET_NAME` = create a bucket via MinIO console
   - `AWS_REGION` = `us-east-1`

**Verification:** Upload a file through the app (e.g., an avatar or document). Check that the file URL is accessible.

---

## 5. OpenAI / LLM

**Unlocks:** AI-powered weekly recap generation, investigation report drafting, case summarization, agentic pipeline, voice transcription, image generation, and the floating AI assistant.

| Variable | Description | Example |
|----------|-------------|---------|
| `OPENAI_API_KEY` | OpenAI API key | `sk-proj-...` |
| `OPENAI_API_URL` | Custom endpoint (optional) | `https://your-azure-endpoint.openai.azure.com/openai` |

**Steps:**

### Using OpenAI directly:
1. Go to [OpenAI API Keys](https://platform.openai.com/api-keys).
2. Create a new API key.
3. Set `OPENAI_API_KEY` to the key value.
4. Leave `OPENAI_API_URL` unset (defaults to `https://api.openai.com/v1`).

### Using Azure OpenAI:
1. Deploy a model in Azure OpenAI Studio.
2. Set `OPENAI_API_KEY` to your Azure API key.
3. Set `OPENAI_API_URL` to `https://<resource-name>.openai.azure.com/openai`.

### Using local Ollama or other OpenAI-compatible endpoints:
1. Set `OPENAI_API_KEY` to any non-empty string (e.g., `ollama`).
2. Set `OPENAI_API_URL` to `http://localhost:11434/v1` (Ollama) or your endpoint.

**Note:** On Manus hosting, `BUILT_IN_FORGE_API_KEY` and `BUILT_IN_FORGE_API_URL` are auto-configured as fallbacks. Set `OPENAI_API_KEY` to override with your own key for higher rate limits or specific model access.

**Verification:** Navigate to any page with AI features (e.g., Weekly Recap > Generate, or the AI chat bot). Confirm the AI responds without errors.

---

## 6. Stripe Payments

**Unlocks:** Subscription billing, one-time payments, checkout sessions, payment history, and webhook-driven status updates.

| Variable | Description | Example |
|----------|-------------|---------|
| `STRIPE_SECRET_KEY` | Server-side Stripe secret key | `sk_test_...` or `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret | `whsec_...` |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Client-side publishable key | `pk_test_...` or `pk_live_...` |

**Steps:**

### Test Mode (Development):
1. Claim your Stripe test sandbox at: `https://dashboard.stripe.com/claim_sandbox/...` (link provided during setup).
2. The test keys are auto-configured on Manus hosting.
3. Use test card `4242 4242 4242 4242` with any future expiry and any CVC.

### Live Mode (Production):
1. Complete Stripe KYC verification at [Stripe Dashboard](https://dashboard.stripe.com).
2. Go to Developers > API Keys and copy your live keys.
3. Set `STRIPE_SECRET_KEY` to your live secret key (`sk_live_...`).
4. Set `VITE_STRIPE_PUBLISHABLE_KEY` to your live publishable key (`pk_live_...`).
5. Go to Developers > Webhooks > Add Endpoint:
   - URL: `https://your-domain.com/api/stripe/webhook`
   - Events: `checkout.session.completed`, `payment_intent.succeeded`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted`
6. Copy the webhook signing secret and set `STRIPE_WEBHOOK_SECRET`.

**On Manus hosting:** Set these in Settings > Payment, or Settings > Secrets.

**Verification:** Go to the Pricing page and attempt a test checkout. Verify the payment appears in the Stripe Dashboard.

---

## 7. Google Maps

**Unlocks:** Geo Intel Map, location-based case mapping, geocoding, and directions.

| Variable | Description | Scope |
|----------|-------------|-------|
| `GOOGLE_MAPS_API_KEY` | Server-side Maps API key | Server |
| `VITE_GOOGLE_MAPS_API_KEY` | Client-side Maps JS SDK key | Client |

**Steps:**
1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project (or use an existing one).
3. Enable these APIs: Maps JavaScript API, Geocoding API, Places API, Directions API.
4. Go to Credentials > Create Credentials > API Key.
5. Set both `GOOGLE_MAPS_API_KEY` and `VITE_GOOGLE_MAPS_API_KEY` to the same key.
6. (Recommended) Restrict the key: HTTP referrers for the client key, IP addresses for the server key.

**On Manus hosting:** The built-in Maps proxy handles authentication automatically. No API key needed unless you want to use your own quota.

**Verification:** Navigate to the Geo Intel Map page. The map should load with tiles and markers.

---

## 8. PII Encryption

**Unlocks:** At-rest encryption for personally identifiable information stored in the database (names, emails, phone numbers in sensitive contexts).

| Variable | Description | Example |
|----------|-------------|---------|
| `PII_ENCRYPTION_KEY` | 256-bit hex key for AES-256-GCM | `08483e8ae27ace3ee39b5f454f81d7...` |

**Steps:**
1. Generate a 256-bit key: `openssl rand -hex 32`
2. Set `PII_ENCRYPTION_KEY` to the 64-character hex string.
3. **CRITICAL:** Back up this key securely. If lost, encrypted PII data cannot be recovered.

**Verification:** Create a case with PII data, then check the database directly — the encrypted fields should show ciphertext, not plaintext.

---

## 9. App Base URL

**Unlocks:** Correct links in email notifications, password reset URLs, service request portal links, and all outgoing communications.

| Variable | Description | Example |
|----------|-------------|---------|
| `APP_BASE_URL` | Public URL of the application | `https://portal.yourcompany.com` |

**Steps:**
1. Set `APP_BASE_URL` to the full public URL of your deployment (no trailing slash).
2. This is used in all email templates for "View in App" buttons and links.

**On Manus hosting:** Defaults to your `*.manus.space` domain or custom domain.

---

## 10. Verification Checklist

After configuring all services, verify each integration:

| # | Service | Test Action | Expected Result |
|---|---------|-------------|-----------------|
| 1 | Database | Open Dashboard > Database | Tables visible, data queryable |
| 2 | Auth | Register + Login | Account created, session persists |
| 3 | SMTP | Trigger "Forgot Password" | Email received within 30 seconds |
| 4 | S3 Storage | Upload a file (avatar or document) | File accessible via returned URL |
| 5 | OpenAI/LLM | Generate a Weekly Recap | AI-generated summary appears |
| 6 | Stripe | Test checkout with `4242...` card | Payment success page, Stripe Dashboard shows charge |
| 7 | Google Maps | Open Geo Intel Map | Map loads with tiles |
| 8 | PII Encryption | Create case with PII, check DB | Encrypted ciphertext in DB columns |
| 9 | App Base URL | Trigger any email notification | Links in email point to correct domain |

---

## Quick Reference: All Environment Variables

### Required for Core Functionality

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Database connection |
| `JWT_SECRET` | Session cookie signing |
| `LOCAL_AUTH_ENABLED` | Enable email/password auth |
| `APP_BASE_URL` | Public app URL for emails |

### Required for Email Notifications

| Variable | Purpose |
|----------|---------|
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port (default: 587) |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password |
| `SMTP_FROM` | Sender address |
| `NOTIFY_EMAIL` | Admin notification recipient |

### Required for File Storage

| Variable | Purpose |
|----------|---------|
| `AWS_ACCESS_KEY_ID` | S3 access key |
| `AWS_SECRET_ACCESS_KEY` | S3 secret key |
| `S3_BUCKET_NAME` | S3 bucket name |
| `AWS_REGION` | AWS region (default: us-east-1) |
| `S3_ENDPOINT` | Custom S3 endpoint (MinIO/R2) |

### Required for AI Features

| Variable | Purpose |
|----------|---------|
| `OPENAI_API_KEY` | OpenAI API key |
| `OPENAI_API_URL` | Custom LLM endpoint (optional) |

### Required for Payments

| Variable | Purpose |
|----------|---------|
| `STRIPE_SECRET_KEY` | Stripe server key |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe client key |

### Optional

| Variable | Purpose |
|----------|---------|
| `GOOGLE_MAPS_API_KEY` | Server-side Maps API |
| `VITE_GOOGLE_MAPS_API_KEY` | Client-side Maps SDK |
| `PII_ENCRYPTION_KEY` | PII encryption at rest |
| `ALLOW_REGISTRATION` | Open/close registration |
