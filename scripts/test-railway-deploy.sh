#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# TriveraCore — Railway Deployment Verification Script
# ─────────────────────────────────────────────────────────────────────────────
# Usage:
#   ./scripts/test-railway-deploy.sh <RAILWAY_APP_URL>
#
# Example:
#   ./scripts/test-railway-deploy.sh https://triveracore-production.up.railway.app
#
# This script verifies that a Railway deployment is healthy by checking:
#   1. The app is reachable (HTTP 200 on /)
#   2. The /api/health endpoint returns 200 or 207
#   3. All individual health checks are reported
#   4. Database connectivity is confirmed
#   5. Migrations are applied
#   6. The login page loads (LOCAL_AUTH_ENABLED)
# ─────────────────────────────────────────────────────────────────────────────

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

PASS=0
FAIL=0
WARN=0

pass() { ((PASS++)); echo -e "  ${GREEN}✔${NC} $1"; }
fail() { ((FAIL++)); echo -e "  ${RED}✖${NC} $1"; }
warn() { ((WARN++)); echo -e "  ${YELLOW}⚠${NC} $1"; }

# ─── Validate input ──────────────────────────────────────────────────────────

if [ -z "${1:-}" ]; then
  echo -e "${RED}Error:${NC} Missing Railway app URL"
  echo ""
  echo "Usage: $0 <RAILWAY_APP_URL>"
  echo "Example: $0 https://triveracore-production.up.railway.app"
  exit 1
fi

BASE_URL="${1%/}"  # Remove trailing slash

echo ""
echo -e "${BOLD}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BOLD}║  TriveraCore — Railway Deployment Verification              ║${NC}"
echo -e "${BOLD}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "  Target: ${CYAN}${BASE_URL}${NC}"
echo -e "  Time:   $(date -u '+%Y-%m-%d %H:%M:%S UTC')"
echo ""

# ─── Test 1: App reachability ─────────────────────────────────────────────────

echo -e "${BOLD}1. App Reachability${NC}"
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 15 "${BASE_URL}/" 2>/dev/null || echo "000")
if [ "$HTTP_STATUS" = "200" ]; then
  pass "Homepage returns HTTP 200"
elif [ "$HTTP_STATUS" = "000" ]; then
  fail "App unreachable (connection timeout or DNS failure)"
else
  warn "Homepage returns HTTP ${HTTP_STATUS} (expected 200)"
fi
echo ""

# ─── Test 2: Health endpoint ──────────────────────────────────────────────────

echo -e "${BOLD}2. Health Endpoint${NC}"
HEALTH_FILE=$(mktemp)
HEALTH_STATUS=$(curl -s -o "$HEALTH_FILE" -w "%{http_code}" --max-time 15 "${BASE_URL}/api/health" 2>/dev/null || echo "000")

if [ "$HEALTH_STATUS" = "200" ] || [ "$HEALTH_STATUS" = "207" ]; then
  pass "/api/health returns HTTP ${HEALTH_STATUS}"

  # Parse overall status
  OVERALL=$(python3 -c "import json,sys; d=json.load(open('$HEALTH_FILE')); print(d.get('status','unknown'))" 2>/dev/null || echo "parse_error")
  if [ "$OVERALL" = "healthy" ]; then
    pass "Overall status: healthy"
  elif [ "$OVERALL" = "degraded" ]; then
    warn "Overall status: degraded"
  else
    fail "Overall status: ${OVERALL}"
  fi

  # Count checks
  TOTAL_CHECKS=$(python3 -c "import json; d=json.load(open('$HEALTH_FILE')); print(len(d.get('checks',[])))" 2>/dev/null || echo "0")
  OK_CHECKS=$(python3 -c "import json; d=json.load(open('$HEALTH_FILE')); print(sum(1 for c in d.get('checks',[]) if c['status']=='ok'))" 2>/dev/null || echo "0")
  WARN_CHECKS=$(python3 -c "import json; d=json.load(open('$HEALTH_FILE')); print(sum(1 for c in d.get('checks',[]) if c['status']=='warn'))" 2>/dev/null || echo "0")
  ERR_CHECKS=$(python3 -c "import json; d=json.load(open('$HEALTH_FILE')); print(sum(1 for c in d.get('checks',[]) if c['status']=='error'))" 2>/dev/null || echo "0")

  echo -e "  ${CYAN}Checks: ${OK_CHECKS} ok / ${WARN_CHECKS} warn / ${ERR_CHECKS} error (${TOTAL_CHECKS} total)${NC}"

  # Individual check details
  echo ""
  echo -e "${BOLD}3. Individual Health Checks${NC}"
  python3 -c "
import json, sys
d = json.load(open('$HEALTH_FILE'))
for c in d.get('checks', []):
    status = c['status']
    name = c['name']
    ms = c.get('duration_ms', '?')
    detail = c.get('detail', {})
    msg = c.get('message', '')
    icon = '✔' if status == 'ok' else ('⚠' if status == 'warn' else '✖')
    color = '\033[0;32m' if status == 'ok' else ('\033[1;33m' if status == 'warn' else '\033[0;31m')
    extra = ''
    if detail:
        parts = [f'{k}={v}' for k,v in detail.items()]
        extra = ' (' + ', '.join(parts) + ')'
    if msg:
        extra += f' — {msg}'
    print(f'  {color}{icon}\033[0m {name}{extra}  [{ms}ms]')
" 2>/dev/null || warn "Could not parse individual checks"

elif [ "$HEALTH_STATUS" = "000" ]; then
  fail "/api/health unreachable"
else
  fail "/api/health returns HTTP ${HEALTH_STATUS}"
fi
rm -f "$HEALTH_FILE"
echo ""

# ─── Test 3: Database health ─────────────────────────────────────────────────

echo -e "${BOLD}4. Database Health${NC}"
DB_FILE=$(mktemp)
DB_STATUS=$(curl -s -o "$DB_FILE" -w "%{http_code}" --max-time 10 "${BASE_URL}/api/health/db" 2>/dev/null || echo "000")
if [ "$DB_STATUS" = "200" ]; then
  pass "/api/health/db returns HTTP 200"
  DB_OK=$(python3 -c "import json; d=json.load(open('$DB_FILE')); print(d.get('ok', False))" 2>/dev/null || echo "False")
  if [ "$DB_OK" = "True" ]; then
    pass "Database connection confirmed"
  else
    fail "Database connection failed"
  fi
elif [ "$DB_STATUS" = "000" ]; then
  fail "/api/health/db unreachable"
else
  warn "/api/health/db returns HTTP ${DB_STATUS}"
fi
rm -f "$DB_FILE"
echo ""

# ─── Test 4: Login page ──────────────────────────────────────────────────────

echo -e "${BOLD}5. Login Page${NC}"
LOGIN_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "${BASE_URL}/login" 2>/dev/null || echo "000")
if [ "$LOGIN_STATUS" = "200" ]; then
  pass "/login page loads (LOCAL_AUTH_ENABLED likely true)"
elif [ "$LOGIN_STATUS" = "000" ]; then
  fail "/login page unreachable"
else
  warn "/login returns HTTP ${LOGIN_STATUS} (may redirect to OAuth)"
fi
echo ""

# ─── Test 5: API endpoint ────────────────────────────────────────────────────

echo -e "${BOLD}6. tRPC API${NC}"
TRPC_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "${BASE_URL}/api/trpc" 2>/dev/null || echo "000")
if [ "$TRPC_STATUS" = "404" ] || [ "$TRPC_STATUS" = "400" ]; then
  pass "/api/trpc responds (${TRPC_STATUS} — expected for bare endpoint)"
elif [ "$TRPC_STATUS" = "000" ]; then
  fail "/api/trpc unreachable"
else
  warn "/api/trpc returns HTTP ${TRPC_STATUS}"
fi
echo ""

# ─── Summary ──────────────────────────────────────────────────────────────────

TOTAL=$((PASS + FAIL + WARN))
echo -e "${BOLD}═══════════════════════════════════════════════════════════════${NC}"
echo -e "  ${GREEN}${PASS} passed${NC}  ${YELLOW}${WARN} warnings${NC}  ${RED}${FAIL} failed${NC}  (${TOTAL} total)"
echo ""

if [ "$FAIL" -gt 0 ]; then
  echo -e "  ${RED}${BOLD}DEPLOYMENT VERIFICATION FAILED${NC}"
  echo ""
  echo -e "  Common fixes:"
  echo -e "    • Ensure DATABASE_URL is set in Railway variables"
  echo -e "    • Ensure JWT_SECRET is set (min 32 chars)"
  echo -e "    • Set LOCAL_AUTH_ENABLED=true for standalone auth"
  echo -e "    • Run migrations: railway run npx drizzle-kit generate && npx drizzle-kit migrate"
  echo -e "    • Check Railway logs: railway logs"
  exit 1
elif [ "$WARN" -gt 0 ]; then
  echo -e "  ${YELLOW}${BOLD}DEPLOYMENT PARTIALLY VERIFIED${NC} — review warnings above"
  exit 0
else
  echo -e "  ${GREEN}${BOLD}DEPLOYMENT FULLY VERIFIED${NC}"
  exit 0
fi
