# Contributing to Uddol

Uddol (উড়াল) is a Bangladesh-focused travel platform: a **Next.js 16** web app
with a **FastAPI** gateway for flight search and agency accounts. This guide
covers local setup, the quality gates, tests, and pull-request conventions.
For product context, environment variables and deployment, start with
[`README.md`](README.md).

> **Honesty rules apply to contributions.** Mock mode is the default and all
> flight, fare, booking and payment data comes from this repository's sample
> inventory (`sampleData: true`). Keep sample data visibly labelled, keep
> unconnected actions disabled with a reason, and do not add fake reviews,
> licence numbers, provider names or live-service claims. Live provider
> coverage is partial — see
> [`docs/implementation/PARITY-IMPLEMENTATION.md`](docs/implementation/PARITY-IMPLEMENTATION.md).

---

## 1. Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 26.x | pinned in `.nvmrc`; `nvm use` if you use nvm |
| npm | 11.x | ships with Node 26 |
| Python | 3.14.x | pinned in `.python-version`, managed by `uv` |
| uv | 0.12.x | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| GNU make | any | optional wrapper for common commands |
| Chromium | current Playwright build | only for E2E: `npx playwright install chromium` |

Dev ports are **3200** (Next.js) and **8000** (FastAPI); both bind `127.0.0.1`.

## 2. Setup

```bash
make install                            # uv sync --frozen (backend) + npm ci
cp backend/.env.example backend/.env    # mock mode by default
cp .env.example .env.local              # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

- `backend/.env` is read by the API; `backend/.env.example` documents every
  setting in `backend/app/config.py`.
- `.env.local` is read by Next.js; `.env.example` documents the frontend
  variables. `NEXT_PUBLIC_API_BASE_URL` is inlined at build time.
- **Never commit `.env` files, real provider credentials, tokens or personal
  data.** The example templates (`.env.example`, `.env.production.example`,
  `backend/.env.example`) are the only env files tracked by git.
- If you add a setting to `backend/app/config.py`, add it to
  `backend/.env.example`, and to the deployment contract in
  [`DEPLOYMENT.md`](DEPLOYMENT.md) / `compose.yaml` where relevant.
- Optional pre-commit hooks: `uv tool install pre-commit && pre-commit install`
  (hygiene hooks, Ruff and ESLint on staged files; slow gates stay in CI and
  `make verify`).

## 3. Running the servers

Mock mode is the default and makes no provider calls:

```bash
# terminal 1 — API on 127.0.0.1:8000
make api-mock

# terminal 2 — Next.js on 127.0.0.1:3200
make dev
```

Open http://localhost:3200. In mock mode the OTP code is `1234`; the demo
booking flow, sample PNR and demo payment never move real money.

Manual equivalent without make:

```bash
# terminal 1 — backend
cd backend
uv sync --frozen
cp .env.example .env
uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 \
  --no-proxy-headers --no-server-header

# terminal 2 — repo root
npm ci
cp .env.example .env.local
npm run dev
```

**Always pass `--no-proxy-headers --no-server-header` to uvicorn** (Makefile,
Dockerfile, README and CI all do). This stops uvicorn from rewriting the client
peer from `X-Forwarded-For` and from advertising `Server`; client IPs are
resolved only by `backend/app/net.py` through the `TRUSTED_PROXIES` allow-list.
See [`docs/SECURITY.md`](docs/SECURITY.md).

Useful local endpoints:

- Web app: http://localhost:3200
- Health: `curl http://127.0.0.1:8000/api/health`
- Capabilities: `curl http://127.0.0.1:8000/api/meta`
- API docs (development only, disabled in production): http://localhost:8000/docs

### Live mode (use with care)

Live mode is off by default. It proxies real agency registration + OTP
verification only when explicitly enabled (`FLYBOOKING_MODE=live` in
`backend/.env`); most other surfaces still return `501` until provider
contracts and credentials are supplied. Live agency registration is paused with
`503 REGISTRATION_LEGAL_PENDING` until `LEGAL_PAGES_FINAL=true` (PH-01 — keep
it `false` until Terms/Privacy are signed off). `ENVIRONMENT=production`
refuses mock mode. Keep one uvicorn worker: OTP guard, rate limits, search
sessions and mock stores are in-process state.

## 4. Code layout

| Path | What lives there |
|---|---|
| `src/app/` | Next.js App Router: site pages, auth pages, route handlers/metadata, icons, fonts |
| `src/components/` | UI components grouped by area (home, flights, auth, booking, verticals, search, ui, json-ld) |
| `src/content/` | All swappable copy and SEO metadata (`site.ts`, `home.ts`, `pages.ts`, `seo.ts`) |
| `src/lib/` | API client, types, formatting, search query/selection/session helpers, SEO, server API |
| `backend/app/` | FastAPI app: config, schemas, provider gateway, mock provider, OTP guard, rate limiter, flight engine, stores, routers, data |
| `backend/tests/` | Pytest suite (mock mode or `httpx.MockTransport` only — never live provider) |
| `e2e/` | Playwright specs and shared helpers/fixtures |
| `scripts/` | `verify.sh` (local quality gate), `repo-hygiene.sh` (tracked-file checks) |
| `.github/` | CI workflow, Dependabot config, PR and issue templates |
| `docs/` | Research, reverse-engineering contracts, audits, security notes, parity implementation report |
| `public/` | Static assets (OG image, etc.) |

- Put user-facing copy in `src/content/`, not hard-coded in components.
- Keep `src/lib/types.ts` and the FastAPI response shapes in sync; the API uses
  a single envelope (`{ status, status_code, message, ... }`) with
  `X-Request-Id` and error `request_id`/`error_code`.
- Components under `src/app/` cover routes described in
  [`README.md`](README.md) and `docs/understanding/10-routes-content-matrix.md`.

## 5. Quality gates

Run things with `make` or directly; see `make help` for all targets.

| Command | What it checks |
|---|---|
| `make lint` | Ruff check + format check (backend) and ESLint (frontend) |
| `make format` | Auto-fix backend lint/format (ruff) and frontend lint (`eslint --fix`) |
| `make typecheck` | Frontend typecheck (`next typegen` + `tsc --noEmit`) |
| `make test` | Backend pytest suite |
| `make build` | Frontend production build |
| `make check` | `lint` + `typecheck` + `test` (fast pre-push gate) |
| `make verify` | Full local gate via `scripts/verify.sh`: Ruff, pytest, typecheck, ESLint, build |
| `make verify-e2e` | Backend/frontend gate + Playwright E2E against running mock API + web server (build skipped while `:3200` is served) |
| `make test-e2e` | Playwright only (servers must already be running) |
| `make clean` | Remove `.next`, test/lint caches (keeps `node_modules`, `backend/.venv`) |

### `scripts/verify.sh`

`scripts/verify.sh` mirrors CI's backend and frontend jobs and works from any
directory (it locates the repo root itself):

```bash
scripts/verify.sh                 # everything incl. production build
scripts/verify.sh --skip-build    # skip build while `make dev` owns .next
scripts/verify.sh --e2e           # full gate + Playwright (servers must be running)
scripts/verify.sh --help
```

- **Build guard:** a Next production build shares `.next` with `next dev`.
  The script refuses to build while something listens on `127.0.0.1:3200`
  (pass `--skip-build`, or stop the dev server first). With `--e2e` it detects
  the running server and skips the build automatically.
- **E2E preflight:** `--e2e` verifies that `127.0.0.1:8000/api/health` reports
  mock mode and that the web app at `E2E_BASE_URL` (default
  `http://localhost:3200`) is reachable. It refuses to run against a live-mode
  API so tests can never touch the real provider.
- **Chromium:** uses `PLAYWRIGHT_CHROMIUM_PATH` if set, otherwise Playwright's
  downloaded browser, otherwise falls back to a system Chromium and exports
  `PLAYWRIGHT_CHROMIUM_PATH` for the run.
- The build step sets `NEXT_PUBLIC_API_BASE_URL=""` and
  `NEXT_PUBLIC_SITE_URL=""` to match CI (same-origin build, indexing off).

`make verify` runs the script without arguments → includes the build, and needs
port 3200 free. `make verify-e2e` runs `scripts/verify.sh --e2e` → expects
`make api-mock` + `make dev` in other terminals and skips the build. To test
the production build with E2E locally, stop `make dev`, run
`NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000 npm run build`,
start `npm run start -- -H 127.0.0.1` instead of `make dev`, then run
`make verify-e2e`.

### CI workflow

`.github/workflows/ci.yml` runs on push to `main`, pull requests and manual
dispatch:

1. **hygiene** — `bash -n scripts/*.sh` and `scripts/repo-hygiene.sh` (no
   network, no build, no secrets);
2. **backend** — Python 3.14 via `uv`, `uv sync --frozen`, Ruff check, Ruff
   format check, pytest with mock env;
3. **frontend** — Node from `.nvmrc`, `npm ci`, typecheck, ESLint, production
   build with `NEXT_PUBLIC_API_BASE_URL=""` (indexing off);
4. **e2e** — installs Chromium, builds the app, starts a mock-mode API and the
   built app with `next start`, waits for both, and runs `npm run test:e2e`,
   cleaning both processes up via a trap.

Workflow hardening: top-level `permissions: contents: read`, checkouts use
`persist-credentials: false`, uv and npm caches are enabled plus a Next.js
cache, no repository secrets are required, and no artifacts are uploaded (the
Playwright `list` reporter is the failure record). It is a good idea to keep
this file dependency-free and cheap; heavyweight checks belong in a dedicated
job.

### Repository hygiene script

`scripts/repo-hygiene.sh` checks tracked files for:

- merge conflict markers, private keys and common credential patterns;
- tracked `.env` files (except the example templates), key/certificate files,
  and generated directories (`.next`, `node_modules`, `qa-shots`, reports,
  coverage, caches);
- files above 1 MiB, invalid JSON/TOML, and stray CRLF line endings outside
  `docs/` captures;
- executable bits on `scripts/*.sh`.

Run it locally before pushing changes to scripts, CI, or repository config.

## 6. Testing

### Backend

```bash
make test
# equivalent:
cd backend && FLYBOOKING_MODE=mock ENVIRONMENT=test RATE_LIMIT_ENABLED=false uv run --frozen pytest
```

Tests construct `Settings` explicitly (mock mode or `httpx.MockTransport`), so
they never call the live provider. When adding a feature:

- add or extend tests under `backend/tests/` for success paths, validation
  errors (`422`), envelope error codes and rate-limit/OTP guard behaviour where
  relevant;
- keep a single-process assumption in mind (in-memory state resets between
  tests unless shared via the app fixture);
- never depend on real credentials, the network, or the real provider.

### Frontend

There is no frontend unit-test runner configured; frontend confidence comes
from TypeScript (`npm run typecheck`), ESLint, the production build, and the
Playwright suite. `next build` needs network access for Google Fonts
(Instrument Serif, Manrope), except where local fonts are used.

### E2E (Playwright)

Specs live in `e2e/` (`npm run test:e2e`, `make test-e2e`). They target
`E2E_BASE_URL` (default `http://localhost:3200`): SSR pages exercise the local
mock API, while browser-side flows are intercepted with `page.route` parity
mocks. Mock-mode flows never hit the live provider.

```bash
make api-mock        # terminal 1
make dev             # terminal 2
npx playwright install chromium   # once, or set PLAYWRIGHT_CHROMIUM_PATH
make test-e2e        # or: make verify-e2e (runs gates first)
```

`PLAYWRIGHT_CHROMIUM_PATH` overrides the browser binary (see
`playwright.config.ts`); `scripts/verify.sh --e2e` also falls back to a system
Chromium when no Playwright browser is installed. Recent suite results and
known app limitations are recorded in `e2e/E2E_REPORT.md`. CI runs the same
suite against a production build served by `next start`; local runs commonly
use `make dev`. Treat an E2E failure as a real signal — check the route, the
mock API state, and whether `make dev` picked up your change.

### Pre-commit (optional)

`.pre-commit-config.yaml` runs trailing whitespace, EOF, YAML/JSON checks,
merge-conflict detection, large-file checks, private-key detection, Ruff and
ESLint on staged files. `make verify` / CI remain the authoritative gates.

## 7. Repository conventions

### Formatting and line endings

- `.editorconfig`: UTF-8, LF, 2-space indent (4 for Python, tabs for
  `Makefile`), trailing newline, trim trailing whitespace (Markdown keeps
  trailing line breaks).
- `.gitattributes`: `* text=auto eol=lf`, explicit text types including
  Markdown/shell/YAML, binary handling for images/fonts/archives.
- Run `make format` before committing backend/frontend changes; keep diffs
  focused (no drive-by reformatting of untouched files).
- `make clean` removes build/test caches; generated artifacts and large
  captures must stay out of git. QA screenshots belong under local `qa-shots/`
  or `docs/**/qa-shots/`, which are gitignored; research/reverse-engineering
  captures are ignored by pattern in `.gitignore` as documented in
  `README.md`.

### Commits and pull requests

- Use focused commits with imperative subjects, e.g.
  `feat: add fare rules drawer`, `fix: keep date filter across refine`,
  `test: cover OTP resend cooldown`, `docs: ...`, `ci: ...`, `chore: ...`.
  Conventional-style prefixes are preferred but not enforced.
- One logical change per PR. Describe routes/screens/endpoints affected, how
  you verified it, and any env/deployment impact. UI changes: include
  screenshots or a short recording.
- Fill in `.github/pull_request_template.md`; link the issue (`Closes #...`).
- Use the issue templates (`.github/ISSUE_TEMPLATE/`) for bugs and feature
  requests — both ask for affected routes so reports are reproducible.
- Never commit secrets, real credentials, personal data, `.env` files or
  captured production data. Security issues: follow
  [`docs/SECURITY.md`](docs/SECURITY.md) rather than opening a public issue.
- Update docs when you change behaviour, commands, env vars or architecture:
  `README.md` for user/operator-facing material, `CONTRIBUTING.md` for
  contributor workflow, `DEPLOYMENT.md` for topology/release steps, and the
  relevant `docs/` report for research/implementation notes.
- Preserve the honesty rules (sample inventory labelled, no fake claims) and
  accessibility basics (labels, keyboard flow, error summaries).
- Do not edit `README.md`/`docs` claims to overstate live capability; update
  the honesty stamps and `docs/implementation/PARITY-IMPLEMENTATION.md` when
  capability genuinely changes.

### Dependabot

`.github/dependabot.yml` checks for updates weekly (Monday 06:00 Asia/Dhaka)
for:

- **npm** at `/` (`package.json` + `package-lock.json`);
- **uv** at `/backend` (`backend/pyproject.toml` + `backend/uv.lock`);
- **GitHub Actions** at `/` (`.github/workflows/`).

Minor and patch updates are grouped; major updates arrive separately and need
a human look at the changelog — especially for Next.js (read the bundled docs
in `node_modules/next/dist/docs/` per [`AGENTS.md`](AGENTS.md)) and FastAPI /
Pydantic. Let CI run and update the lockfile in the Dependabot PR rather than
hand-editing it.

### CI and branch hygiene

- Keep the workflow runnable with no repository secrets. Do not add steps that
  require credentials, external services, or network-only assumptions for the
  hygiene job.
- Keep caches keyed on lockfiles; do not upload artifacts unless a failure is
  otherwise impossible to diagnose.
- `make verify` (or `scripts/verify.sh --skip-build` while a dev server is
  running) is the minimum before opening a PR; run `make verify-e2e` for
  changes touching UI flows, auth, booking, search or API contracts.

## 8. Architecture and further reading

- [`README.md`](README.md) — project overview, env contract, scripts, security
  highlights, honest limitations.
- [`AGENTS.md`](AGENTS.md) — agent/assistant rules for this repository (Next.js
  version caveats and upgrade reminders).
- [`DEPLOYMENT.md`](DEPLOYMENT.md) — production topology, containers, reverse
  proxy, health checks, release checklist.
- [`docs/SECURITY.md`](docs/SECURITY.md) — threat summary, controls, accepted
  risks, disclosure guidance.
- [`docs/implementation/PARITY-IMPLEMENTATION.md`](docs/implementation/PARITY-IMPLEMENTATION.md) —
  what is implemented in mock/live mode, endpoint status, data counts, gaps.
- [`docs/reverse-engineering/17-fastapi-parity-contract.md`](docs/reverse-engineering/17-fastapi-parity-contract.md) —
  the parity contract the API and UI implement.
- [`docs/research/SYNTHESIS.md`](docs/research/SYNTHESIS.md) — cross-site
  reference research and design decisions.
- [`docs/audit/README.md`](docs/audit/README.md) — audit protocol, wave-1
  findings, wave-2 implementation notes.
- [`docs/understanding/00-MASTER-GUIDE.md`](docs/understanding/00-MASTER-GUIDE.md) —
  guided tour of the architecture, routes, tests and security/UX lenses.
- [`e2e/E2E_REPORT.md`](e2e/E2E_REPORT.md) — E2E suite coverage and known gaps.
- [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) — fonts and runtime
  licence notices (no project-wide licence has been chosen yet).

## 9. Getting help

- Check the troubleshooting section of [`README.md`](README.md) for port
  conflicts, `uv`/Node version issues, Playwright browser paths and build
  network requirements.
- Search existing issues and pull requests before filing a new one; include the
  affected routes and the output of `make verify` (or the failing command).
- For vulnerabilities, follow [`docs/SECURITY.md`](docs/SECURITY.md) (§6).
