# README additions (proposed sections for repo README.md)

## Prerequisites

| Tool | Version tested | Install |
|---|---|---|
| Node.js | 26.x (see `.nvmrc`) | https://nodejs.org or `nvm use` |
| npm | 11.x | ships with Node 26 |
| Python | 3.14.x (see `.python-version`) | managed by `uv` |
| uv | 0.12.x | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |

Ports used in development: **3200** (Next.js) and **8000** (FastAPI). Both bind
`127.0.0.1` only.

## Quick start (updated)

```bash
# 1. Backend
cd backend
uv sync --frozen                 # creates .venv from uv.lock (Python 3.14)
cp .env.example .env             # defaults to mock; set FLYBOOKING_MODE=live explicitly
uv run uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# 2. Frontend (new terminal, repo root)
cp .env.example .env.local       # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
npm ci
npm run dev                      # http://localhost:3200
```

Or `make setup`, then `make api-mock` and `make web` in two terminals.

> **Safety:** the example env defaults to `FLYBOOKING_MODE=mock` so nothing you
> type during development reaches the real flybookingbd API. Only set `live`
> when you intend to proxy a real registration/OTP request.

## Tests and checks

```bash
make check          # ruff + pytest + typecheck + eslint
make e2e            # Playwright smoke against a mock API (never live)
npm run build       # production build
```

CI (`.github/workflows/ci.yml`) runs the same commands on every pull request.

## Deployment

See [`docs/audit/wave1/10-devops/DEPLOYMENT.md`](docs/audit/wave1/10-devops/DEPLOYMENT.md)
(or the repo-level `docs/deployment.md` once promoted): same-origin Caddy reverse
proxy, environment variable matrix, health/logging/alerting, release checklist.
Key production rule: browser traffic calls `/api/*` on the same origin
(`NEXT_PUBLIC_API_BASE_URL=""`); port 8000 and 3000 are never exposed.

## Troubleshooting

- `EADDRINUSE` on 3200/8000 — another dev server is running; stop it (`ss -ltnp | grep -E ':(3200|8000)'`).
- `Could not reach the Uddol API` in the UI — check `curl http://127.0.0.1:8000/api/health`.
- Signup in the UI hits the real provider — your `.env` says `FLYBOOKING_MODE=live`; switch to `mock` unless intended.
- `next build` fails fetching Google fonts — build machine needs outbound HTTPS, or migrate fonts to `next/font/local` (see DEPLOYMENT.md).

## Licence

See `THIRD_PARTY_NOTICES.md`. Project licence: TBD by the client.

---

## Corrections to existing README text

- Line 23 `cp .env.example .env  # edit if needed (live is the default)` →
  change after the safe-default fix to `# defaults to mock; set FLYBOOKING_MODE=live to proxy the provider`.
- Lines 28 & 154 hard-code "29 tests"; say "run `make api-test`" instead so the
  number cannot drift.
- Backend env table (lines 46–56) should list all 18 `Settings` fields
  (`ENVIRONMENT`, `FLYBOOKING_CONNECT_TIMEOUT_S`, `OTP_MAX_ATTEMPTS`,
  `RATE_LIMIT_ENABLED`, six `RL_*` limits) — see DEPLOYMENT.md env matrix.
- Line 33 `npm install` → `npm ci` for reproducible installs from `package-lock.json`.
- Add Prerequisites (Node 26 / npm 11 / Python 3.14 / uv 0.12) above Quick start.
- Verification log (lines 161–178) describes a manual one-off session; keep it
  but mark it "manual verification, 2026-12-29" or replace with CI badge once CI exists.
