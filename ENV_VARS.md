# Environment Variables Reference

Copy the block below into a `.env` file at the project root and fill in the values.

```bash
# ─── Database (required) ──────────────────────────────────────────────────────
DATABASE_URL=mysql://user:password@host:3306/triveracore

# ─── Authentication (required) ────────────────────────────────────────────────
# Generate with: openssl rand -hex 32
JWT_SECRET=change-me-to-a-random-64-char-hex-string
LOCAL_AUTH_ENABLED=true
ALLOW_REGISTRATION=true

# ─── OAuth / SSO (optional) ───────────────────────────────────────────────────
VITE_APP_ID=
OAUTH_SERVER_URL=
VITE_OAUTH_PORTAL_URL=

# ─── AI / LLM (required for AI features) ─────────────────────────────────────
OPENAI_API_KEY=sk-...
OPENAI_API_URL=https://api.openai.com/v1

# ─── Email / SMTP (optional) ──────────────────────────────────────────────────
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASS=your-smtp-password
SMTP_FROM=TriveraCore <noreply@example.com>

# ─── File Storage / S3 (optional) ─────────────────────────────────────────────
S3_BUCKET=your-bucket-name
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
S3_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
S3_ENDPOINT=

# ─── Redis Cache (optional) ───────────────────────────────────────────────────
# Falls back to in-process LRU cache if not set (suitable for single-instance)
REDIS_URL=redis://localhost:6379

# ─── Google Maps (optional) ───────────────────────────────────────────────────
GOOGLE_MAPS_API_KEY=

# ─── Application ──────────────────────────────────────────────────────────────
VITE_APP_TITLE=TriveraCore
NODE_ENV=development
```

## Variable Reference

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | MySQL/TiDB connection string |
| `JWT_SECRET` | Yes | 32-byte hex secret for session cookies. Generate: `openssl rand -hex 32` |
| `LOCAL_AUTH_ENABLED` | No | `true` to enable email+password login (default: `true`) |
| `ALLOW_REGISTRATION` | No | `true` to allow self-registration; `false` for invite-only (default: `true`) |
| `VITE_APP_ID` | No | OAuth application ID for SSO |
| `OAUTH_SERVER_URL` | No | OAuth provider backend URL |
| `VITE_OAUTH_PORTAL_URL` | No | OAuth login portal URL (frontend) |
| `OPENAI_API_KEY` | No | OpenAI-compatible API key for AI features |
| `OPENAI_API_URL` | No | API base URL (default: `https://api.openai.com/v1`) |
| `SMTP_HOST` | No | SMTP server hostname for email notifications |
| `SMTP_PORT` | No | SMTP port (default: `587`) |
| `SMTP_USER` | No | SMTP username |
| `SMTP_PASS` | No | SMTP password |
| `SMTP_FROM` | No | From address for outgoing emails |
| `S3_BUCKET` | No | S3 bucket name for file storage |
| `S3_REGION` | No | AWS region (default: `us-east-1`) |
| `S3_ACCESS_KEY_ID` | No | AWS access key ID |
| `S3_SECRET_ACCESS_KEY` | No | AWS secret access key |
| `S3_ENDPOINT` | No | Custom S3-compatible endpoint (e.g. MinIO) |
| `REDIS_URL` | No | Redis connection URL. Falls back to in-process LRU if not set |
| `GOOGLE_MAPS_API_KEY` | No | Google Maps API key for Geo Intel Map |
| `VITE_APP_TITLE` | No | App display name (default: `TriveraCore`) |
| `NODE_ENV` | No | `development` or `production` |
