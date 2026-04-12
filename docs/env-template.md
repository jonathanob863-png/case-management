# TriveraCore — Environment Variable Reference

Copy the variables below into a `.env` file in the project root. See `README.md` for full documentation.

## Required

```bash
DATABASE_URL=mysql://user:password@localhost:3306/triveracore
JWT_SECRET=                     # Min 32 characters
```

## Authentication — Choose One

```bash
# Option A: Local email + password (recommended for self-hosted)
LOCAL_AUTH_ENABLED=true
ALLOW_REGISTRATION=true         # Set "false" to lock registration

# Option B: OAuth 2.0 / SSO
VITE_APP_ID=
OAUTH_SERVER_URL=
VITE_OAUTH_PORTAL_URL=
```

## App Base URL

```bash
APP_BASE_URL=https://portal.example.com   # No trailing slash
```

## LLM / AI (Optional)

```bash
OPENAI_API_KEY=sk-...
OPENAI_API_URL=                 # Override for Azure, Ollama, LM Studio
```

## Stripe Payments (Optional)

```bash
STRIPE_SECRET_KEY=sk_test_...
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

## File Storage — S3-Compatible (Optional)

```bash
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=us-east-1
S3_BUCKET_NAME=
S3_ENDPOINT=                    # Custom endpoint for MinIO or R2
```

## Email / SMTP (Optional)

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587                   # 587 TLS, 465 SSL
SMTP_USER=
SMTP_PASS=
SMTP_FROM=                      # Defaults to SMTP_USER
NOTIFY_EMAIL=                   # Owner notification recipient
```

## Google Maps (Optional)

```bash
VITE_GOOGLE_MAPS_API_KEY=       # Client-side Maps JS SDK
GOOGLE_MAPS_API_KEY=            # Server-side geocoding, directions
```

## Threat Intelligence (Optional)

```bash
VIRUSTOTAL_API_KEY=             # Free tier: 4 req/min, 500 req/day
```

## Owner Info (Optional)

```bash
OWNER_NAME=                     # Platform owner display name
OWNER_OPEN_ID=                  # Owner user ID for notifications
```
