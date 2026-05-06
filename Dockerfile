# ─── TriveraCore — Production Dockerfile ─────────────────────────────────────
# Multi-stage build for minimal production image (~200 MB)
#
# Build:  docker build -t triveracore .
# Run:    docker run -p 3000:3000 --env-file .env triveracore
# ──────────────────────────────────────────────────────────────────────────────

# ── Stage 1: Install dependencies ────────────────────────────────────────────
FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate
COPY package.json pnpm-lock.yaml ./
COPY patches ./patches/
RUN pnpm install --frozen-lockfile

# ── Stage 2: Build the application ───────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@latest --activate
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build frontend (Vite) and backend (esbuild)
RUN pnpm build

# ── Stage 3: Production image ────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app

# Security: run as non-root
RUN addgroup --system --gid 1001 triveracore && \
    adduser --system --uid 1001 triveracore

# Copy only what's needed for production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/drizzle ./drizzle

# Drizzle CLI is needed for db:push at runtime
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml

# Health check — verifies the server responds on /api/health
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-3000}/api/health || exit 1

USER triveracore

# The server reads PORT from the environment (default: 3000)
EXPOSE 3000

# Start the production server
CMD ["node", "dist/index.js"]
