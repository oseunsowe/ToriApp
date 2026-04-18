#!/usr/bin/env bash
# =============================================================================
#  Toriapp — Metro / Expo Go launcher
#  Synlix Tech Hub, Abuja 🇳🇬
#
#  Usage:
#    bash test-expo-go.sh              # check services → tests → Metro QR
#    bash test-expo-go.sh --skip-tests # skip unit tests, go straight to Metro
#    bash test-expo-go.sh --reset      # clear Metro cache, then start
#    bash test-expo-go.sh --tunnel     # Expo tunnel mode (cross-network)
#    bash test-expo-go.sh --tests-only # run tests only, no Metro
#    bash test-expo-go.sh --clean      # kill stale node / Metro processes
# =============================================================================

set -euo pipefail

# ── Colours ───────────────────────────────────────────────────────────────────
R='\033[0;31m' G='\033[0;32m' Y='\033[1;33m'
C='\033[0;36m' B='\033[1m'    N='\033[0m'

ok()     { echo -e "${G}  ✓${N}  $*"; }
fail()   { echo -e "${R}  ✗${N}  $*"; }
info()   { echo -e "${C}  ›${N}  $*"; }
warn()   { echo -e "${Y}  ⚠${N}  $*"; }
step()   {
  echo ""
  echo -e "${B}${C}══════════════════════════════════════════════════${N}"
  echo -e "${B}  $*${N}"
  echo -e "${B}${C}══════════════════════════════════════════════════${N}"
}
die()    { fail "$*"; exit 1; }

# ── Paths ─────────────────────────────────────────────────────────────────────
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API="$ROOT/apps/api"
MOBILE="$ROOT/apps/mobile"
CRYPTO="$ROOT/packages/crypto"

# ── Flags ─────────────────────────────────────────────────────────────────────
SKIP_TESTS=false; RESET_CACHE=false; TUNNEL=false
TESTS_ONLY=false; CLEAN=false

for a in "$@"; do
  case $a in
    --skip-tests)  SKIP_TESTS=true  ;;
    --reset)       RESET_CACHE=true ;;
    --tunnel)      TUNNEL=true      ;;
    --tests-only)  TESTS_ONLY=true  ;;
    --clean)       CLEAN=true       ;;
  esac
done

# ── Banner ────────────────────────────────────────────────────────────────────
clear
echo -e "${B}${C}"
cat << 'EOF'
  ████████╗ ██████╗ ██████╗ ██╗ █████╗ ██████╗ ██████╗
     ██╔══╝██╔═══██╗██╔══██╗██║██╔══██╗██╔══██╗██╔══██╗
     ██║   ██║   ██║██████╔╝██║███████║██████╔╝██████╔╝
     ██║   ██║   ██║██╔══██╗██║██╔══██║██╔═══╝ ██╔═══╝
     ██║   ╚██████╔╝██║  ██║██║██║  ██║██║     ██║
     ╚═╝    ╚═════╝ ╚═╝  ╚═╝╚═╝╚═╝  ╚═╝╚═╝     ╚═╝
EOF
echo -e "${N}"
echo -e "  ${B}Metro / Expo Go Launcher${N} · Synlix Tech Hub, Abuja 🇳🇬"
echo ""

# ── Clean ─────────────────────────────────────────────────────────────────────
if $CLEAN; then
  step "Cleaning up stale processes"
  info "Killing processes on port 8081 (Metro)…"
  cmd.exe /c "for /f \"tokens=5\" %a in ('netstat -aon 2^>nul ^| find \":8081\" ^| find \"LISTENING\"') do taskkill /F /PID %a 2>nul" 2>/dev/null || true
  info "Clearing Metro cache…"
  rm -rf "$MOBILE/.expo" "$MOBILE/node_modules/.cache" 2>/dev/null || true
  ok "Done."
  exit 0
fi

# ── Helper: check if a TCP port is listening ──────────────────────────────────
port_up() { netstat -ano 2>/dev/null | grep ":$1 " | grep -q "LISTENING"; }

# ─────────────────────────────────────────────────────────────────────────────
# STEP 1 — Prerequisites
# ─────────────────────────────────────────────────────────────────────────────
step "1 / 4  Prerequisites"

# Node.js ≥ 20
command -v node &>/dev/null || die "node not found — install Node.js 20 LTS"
NODE_VER=$(node --version | sed 's/v//' | cut -d. -f1)
[[ $NODE_VER -ge 20 ]] || die "Node.js 20+ required (found v$NODE_VER)"
ok "Node.js $(node --version)"

command -v npx &>/dev/null || die "npx not found"
ok "npx $(npx --version)"

# Expo CLI
EXPO_VER=$(npx expo --version 2>/dev/null || echo "")
[[ -n "$EXPO_VER" ]] && ok "Expo CLI $EXPO_VER" || warn "Expo CLI not cached — will download on first run"

# .env
[[ -f "$API/.env" ]] && ok ".env present" || die "Missing apps/api/.env — copy from .env.example"

# node_modules
for dir in "$ROOT" "$API" "$MOBILE"; do
  label="${dir#$ROOT/}"
  [[ -z "$label" ]] && label="root"
  if [[ -d "$dir/node_modules" ]]; then
    ok "$label/node_modules ✓"
  else
    warn "$label/node_modules missing — installing…"
    (cd "$dir" && npm install --silent)
    ok "$label installed"
  fi
done

# ─────────────────────────────────────────────────────────────────────────────
# STEP 2 — Backend services
# ─────────────────────────────────────────────────────────────────────────────
step "2 / 4  Backend services"

# MySQL / MariaDB (3306)
if port_up 3306; then
  ok "MySQL/MariaDB   port 3306  ✓"
else
  warn "MySQL not running — attempting to start XAMPP MySQL…"
  MYSQL_EXE="C:/xampp/mysql/bin/mysqld.exe"
  if [[ -f "$MYSQL_EXE" ]]; then
    start "" "$MYSQL_EXE" --defaults-file="C:/xampp/mysql/bin/my.ini" &
    sleep 3
    port_up 3306 && ok "MySQL started" || die "MySQL failed to start — open XAMPP Control Panel"
  else
    echo -e "\n  ${Y}Open XAMPP Control Panel and start MySQL, then press ENTER…${N}"
    read -r
    port_up 3306 || die "MySQL still not running."
  fi
fi

# Redis (6379)
if port_up 6379; then
  ok "Redis           port 6379  ✓"
else
  warn "Redis not running — starting…"
  for EXE in \
    "C:/Program Files/Redis/redis-server.exe" \
    "C:/Redis/redis-server.exe"
  do
    if [[ -f "$EXE" ]]; then
      start "" "$EXE" &
      sleep 2
      break
    fi
  done
  port_up 6379 || die "Redis not found. Install: winget install Redis.Redis"
  ok "Redis started"
fi

# API (3001)
if port_up 3001; then
  ok "API             port 3001  ✓"
else
  info "Starting API server…"
  (cd "$API" && npm run dev >/tmp/toriapp-api.log 2>&1 &)
  printf "  ${C}›${N}  Waiting"
  for i in $(seq 1 20); do
    sleep 1; printf "."; port_up 3001 && break
  done
  echo ""
  port_up 3001 || { fail "API failed to start"; tail -20 /tmp/toriapp-api.log; exit 1; }
  ok "API started     port 3001  ✓"
fi

# Health check
HEALTH=$(curl -sf --max-time 5 "http://localhost:3001/health" 2>/dev/null || echo "ERR")
echo "$HEALTH" | grep -q '"status":"ok"' \
  && ok "API /health → ok" \
  || die "API health check failed: $HEALTH"

[[ "$TESTS_ONLY" == false ]] && info "Backend ready. Log: tail -f /tmp/toriapp-api.log"

# ─────────────────────────────────────────────────────────────────────────────
# STEP 3 — Unit tests
# ─────────────────────────────────────────────────────────────────────────────
step "3 / 4  Unit tests"

run_tests() {
  local label="$1" dir="$2"
  info "[$label] running vitest…"
  if (cd "$dir" && npx vitest run --reporter=verbose 2>&1); then
    ok "[$label] all tests passed"
  else
    fail "[$label] tests failed"
    [[ "$TESTS_ONLY" == true ]] && exit 1
    warn "Continuing despite failures (add --tests-only to exit on failure)"
  fi
}

if $SKIP_TESTS; then
  warn "Tests skipped (--skip-tests)"
else
  run_tests "API"    "$API"
  run_tests "Crypto" "$CRYPTO"

  info "TypeScript typecheck (API)…"
  (cd "$API" && npx tsc --noEmit 2>&1) \
    && ok "TypeScript clean" \
    || warn "TypeScript errors found — check above"
fi

$TESTS_ONLY && { step "Tests complete — Metro not started (--tests-only)"; exit 0; }

# ─────────────────────────────────────────────────────────────────────────────
# STEP 4 — Metro bundler + Expo Go
# ─────────────────────────────────────────────────────────────────────────────
step "4 / 4  Metro bundler → Expo Go"

# Detect local IP for LAN mode
LOCAL_IP=$(ipconfig 2>/dev/null \
  | grep "IPv4" \
  | grep -oP '(\d{1,3}\.){3}\d{1,3}' \
  | grep -v '^127\.' \
  | head -1)
[[ -z "$LOCAL_IP" ]] && LOCAL_IP="localhost"

echo ""
echo -e "  ${B}Connection info${N}"
echo -e "  ${C}API URL  :${N} http://$LOCAL_IP:3001"
echo -e "  ${C}Metro    :${N} http://$LOCAL_IP:8081"
echo -e "  ${C}Packages :${N} shared / ui / crypto (watched by Metro)"
echo ""
echo -e "  ${B}Expo Go controls${N}"
echo -e "  ${C}  a${N}  → open Android emulator"
echo -e "  ${C}  i${N}  → open iOS simulator"
echo -e "  ${C}  s${N}  → switch between Expo Go / Dev Build"
echo -e "  ${C}  r${N}  → reload app"
echo -e "  ${C}  j${N}  → open debugger"
echo -e "  ${C}  Ctrl+C${N} → stop Metro"
echo ""

if $TUNNEL; then
  echo -e "  ${Y}Tunnel mode:${N} works across different networks (slower startup)"
else
  echo -e "  ${Y}LAN mode:${N} phone must be on the same Wi-Fi as this PC ($LOCAL_IP)"
fi
echo ""
echo -e "${B}${C}══════════════════════════════════════════════════${N}"
echo ""

cd "$MOBILE"

# Build Metro start command
METRO_ARGS=()
$RESET_CACHE  && METRO_ARGS+=("--clear")
$TUNNEL       && METRO_ARGS+=("--tunnel") || METRO_ARGS+=("--lan")

# Environment variables:
#   EXPO_USE_METRO_WORKSPACE_ROOT — lets Metro resolve monorepo packages/
#   EXPO_PUBLIC_API_URL           — picked up by the mobile app at build time
export EXPO_USE_METRO_WORKSPACE_ROOT=1
export EXPO_PUBLIC_API_URL="http://$LOCAL_IP:3001"

exec npx expo start "${METRO_ARGS[@]}"
