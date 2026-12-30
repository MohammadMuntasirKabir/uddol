#!/usr/bin/env bash
# Uddol local quality gate. Mirrors the CI backend + frontend jobs and can
# optionally run the Playwright E2E suite against already-running servers.
#
# Usage: scripts/verify.sh [--e2e] [--skip-build] [--help]
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

RUN_E2E=0
SKIP_BUILD=0

usage() {
  cat <<'EOF'
Usage: scripts/verify.sh [options]

Runs the local quality gate from the repository root:
  1. Backend  - ruff check, ruff format --check, pytest (mock env)
  2. Frontend - typecheck (next typegen + tsc), eslint, production build
  3. Optional - Playwright E2E against a running mock API + web server

Options:
  --e2e         Also run Playwright E2E. Expects a mock-mode API on
                127.0.0.1:8000 (`make api-mock`) and the web app on
                E2E_BASE_URL (default http://localhost:3200; `make dev`).
                When :3200 is already served, the production build is
                skipped automatically so .next is not shared with it.
  --skip-build  Skip `npm run build` (safe while `next dev` owns .next).
  -h, --help    Show this help.
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --e2e) RUN_E2E=1 ;;
    --skip-build) SKIP_BUILD=1 ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf 'error: unknown option: %s\n\n' "$1" >&2
      usage >&2
      exit 2
      ;;
  esac
  shift
done

if [[ -t 1 ]]; then
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
else
  BOLD=""
  RESET=""
fi

step() {
  printf '\n%s==> %s%s\n' "${BOLD}" "$*" "${RESET}"
}

fail() {
  printf 'error: %s\n' "$*" >&2
  exit 1
}

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    fail "$1 not found. Install the prerequisites from README.md (or run 'make install')."
  fi
}

port_in_use() {
  local port="$1"
  if (exec 3<>"/dev/tcp/127.0.0.1/${port}") 2>/dev/null; then
    return 0
  fi
  return 1
}

resolve_playwright_chromium() {
  if [[ -n "${PLAYWRIGHT_CHROMIUM_PATH:-}" ]]; then
    if [[ ! -x "${PLAYWRIGHT_CHROMIUM_PATH}" ]]; then
      fail "PLAYWRIGHT_CHROMIUM_PATH=${PLAYWRIGHT_CHROMIUM_PATH} is not an executable file."
    fi
    printf '  Chromium: %s (PLAYWRIGHT_CHROMIUM_PATH)\n' "${PLAYWRIGHT_CHROMIUM_PATH}"
    return 0
  fi

  local cache_root="${XDG_CACHE_HOME:-${HOME}/.cache}"
  local browsers_dir="${PLAYWRIGHT_BROWSERS_PATH:-${cache_root}/ms-playwright}"
  local revision=""
  if [[ -f node_modules/playwright-core/browsers.json ]]; then
    revision="$(node -p "const b = JSON.parse(require('fs').readFileSync('node_modules/playwright-core/browsers.json', 'utf8')).browsers; (b.find((x) => x.name === 'chromium') || {}).revision || ''" 2>/dev/null || true)"
  fi

  local found=""
  if [[ -n "${revision}" ]]; then
    found="$(find "${browsers_dir}" -maxdepth 4 -type f \
      \( -name chrome -o -name headless_shell -o -name chrome-headless-shell \) \
      -perm -u+x -path "*${revision}*" -print -quit 2>/dev/null || true)"
  fi
  if [[ -n "${found}" ]]; then
    printf '  Chromium: Playwright build (revision %s) in %s\n' "${revision}" "${browsers_dir}"
    return 0
  fi

  local candidate
  for candidate in \
    "${browsers_dir}"/chromium-*/chrome-linux*/chrome \
    "${browsers_dir}"/chromium_headless_shell-*/chrome-headless-shell-linux*/chrome-headless-shell \
    /usr/sbin/chromium \
    /usr/bin/chromium \
    /usr/bin/chromium-browser \
    /usr/bin/google-chrome \
    /usr/bin/google-chrome-stable; do
    if [[ -x "${candidate}" ]]; then
      export PLAYWRIGHT_CHROMIUM_PATH="${candidate}"
      printf '  Chromium: %s (fallback via PLAYWRIGHT_CHROMIUM_PATH)\n' "${candidate}"
      return 0
    fi
  done

  fail "no Chromium found for Playwright. Run 'npx playwright install chromium' or set PLAYWRIGHT_CHROMIUM_PATH=/path/to/chromium."
}

require_cmd uv
require_cmd npm
[[ -d backend ]] || fail "backend/ not found; run this from the Uddol repository."
[[ -d node_modules ]] || fail "node_modules/ not found; run 'npm ci' (or 'make install') first."

if [[ "${RUN_E2E}" -eq 1 ]]; then
  require_cmd curl
  base_url="${E2E_BASE_URL:-http://localhost:3200}"
  api_base="${E2E_API_URL:-http://127.0.0.1:8000}"
  export E2E_BASE_URL="${base_url}"

  step "E2E preflight (mock API + web server)"
  health="$(curl -fsS --max-time 5 "${api_base}/api/health" 2>/dev/null || true)"
  if [[ -z "${health}" ]]; then
    fail "mock API is not reachable at ${api_base}/api/health; start it with 'make api-mock'."
  fi
  if ! grep -Eq '"mode"[[:space:]]*:[[:space:]]*"mock"' <<<"${health}"; then
    fail "E2E must run against a mock-mode API; ${api_base}/api/health reported: ${health}. Stop the live server and run 'make api-mock'."
  fi
  printf '  API: %s (mock)\n' "${api_base}"

  if ! curl -fsS --max-time 30 "${base_url}/" >/dev/null 2>&1; then
    fail "web app is not reachable at ${base_url}/; start it with 'make dev' (or 'npm run start' after a build)."
  fi
  printf '  Web: %s\n' "${base_url}"
  resolve_playwright_chromium
fi

step "Backend: ruff check"
(cd backend && uv run --frozen ruff check .)

step "Backend: ruff format --check"
(cd backend && uv run --frozen ruff format --check .)

step "Backend: pytest"
(
  cd backend
  FLYBOOKING_MODE=mock ENVIRONMENT=test RATE_LIMIT_ENABLED=false uv run --frozen pytest
)

step "Frontend: typecheck"
npm run typecheck

step "Frontend: lint"
npm run lint

if [[ "${SKIP_BUILD}" -eq 0 ]] && port_in_use 3200; then
  if [[ "${RUN_E2E}" -eq 1 ]]; then
    SKIP_BUILD=1
    printf '\nnote: a server is already listening on 127.0.0.1:3200; skipping the production build so it does not share .next with that server.\n'
  else
    printf 'error: a server is already listening on 127.0.0.1:3200 (Next dev?).\n' >&2
    printf '       "npm run build" would share .next with it. Stop the server, or re-run with --skip-build.\n' >&2
    exit 1
  fi
fi

if [[ "${SKIP_BUILD}" -eq 0 ]]; then
  step "Frontend: production build (CI-parity env)"
  NEXT_PUBLIC_API_BASE_URL="" NEXT_PUBLIC_SITE_URL="" npm run build
else
  step "Frontend: production build (skipped)"
fi

if [[ "${RUN_E2E}" -eq 1 ]]; then
  step "E2E: Playwright"
  npm run test:e2e
fi

printf '\n%sAll requested checks passed.%s\n' "${BOLD}" "${RESET}"
