# Wave 1 — DevOps / CI / developer experience audit

Date: 2026-12-29 · Repo: `/home/rownak/Projects/uddol` @ `cbea8f8` (3 commits, clean)
Mode: read-only on source. Nothing outside `docs/audit/wave1/10-devops/` was modified; no installs, builds, commits or server restarts.

## 0. Executive summary

The application itself is healthy and well documented for a demo: 29 backend tests
pass in 0.68 s, `npm run lint` exits 0, both dev servers answer, the repo is clean,
dependencies are locked on the JS side (`package-lock.json` committed, `node_modules`,
`.next`, `.venv`, `.env*` correctly ignored), and the README quick start is accurate
for the commands that can be run read-only.

Delivery engineering is essentially absent, however. There is **no CI**, **no Python
lockfile/project file**, **no Python linter/formatter config**, **no pre-commit hooks**,
**no Makefile or unified task commands**, **no runtime version pins**, **no container
or deployment artifacts**, and **no production topology or operations runbook**. Three
issues go beyond "missing polish" into risk:

1. `FLYBOOKING_MODE` defaults to **live** in code and `.env.example` (DVO-03) — a new
   contributor following the README and clicking signup fires a real registration at
   `api.flybookingbd.com`.
2. `NEXT_PUBLIC_API_BASE_URL` silently falls back to `http://localhost:8000` in
   production builds (DVO-04) — a missed env var ships a broken browser bundle.
3. The backend has **zero logging** and swallows unhandled exceptions without logging
   them (DVO-05); rate limits/OTP state are in-process and keyed on `request.client.host`
   (DVO-06), so multi-worker or proxied deployments silently break the protections.

15 findings: 7 × P1, 7 × P2, 1 × P3, no P0. Everything needed to close them is provided
as copy-paste artifacts in `artifacts/` plus `DEPLOYMENT.md` (topology, env matrix,
health/logging/alerting, release checklist).

**Artifact index**

| File | Purpose |
|---|---|
| `artifacts/ci.yml` | GitHub Actions: backend (Python 3.14/uv, ruff, pytest), frontend (Node 26, typecheck/lint/build), optional Playwright E2E |
| `artifacts/backend-pyproject.toml` | Proposed `backend/pyproject.toml`: deps, dev group, pytest + ruff config |
| `artifacts/frontend-package-changes.md` | Scripts, engines, packageManager, @playwright/test, next.config guard + `poweredByHeader:false` |
| `artifacts/Makefile` | `setup`, `api`, `api-mock`, `web`, `check`, `e2e`, `clean` |
| `artifacts/pre-commit-config.yaml`, `dot-editorconfig`, `dot-gitignore-additions` | Hooks, formatting, ignore additions |
| `.nvmrc`, `.python-version` | Node 26 / Python 3.14 pins |
| `artifacts/Dockerfile.api`, `Dockerfile.web`, `compose.yaml`, `dockerignore`, `Caddyfile` | Optional container stack + same-origin TLS proxy |
| `artifacts/dependabot.yml` | Weekly npm/uv updates, monthly actions/docker |
| `artifacts/playwright.config.ts`, `e2e-smoke.spec.ts` | E2E harness that always starts its own mock API (never live) |
| `artifacts/THIRD_PARTY_NOTICES.md` | Font (OFL 1.1) + runtime licence notices |
| `artifacts/README-sections.md` | Prerequisites, tests, deployment, troubleshooting, README corrections |
| `DEPLOYMENT.md` | Topology, env matrix, HTTPS/HSTS, health/logging/alerting, release checklist, rollback |

## 1. What already works (evidence)

- **Clean git tree and sane ignore rules.** `git status --short` is empty. `git check-ignore -v`
  confirms `.next`, `node_modules`, `tsconfig.tsbuildinfo`, `next-env.d.ts`,
  `backend/.venv`, `backend/.env`, `.env.local` are ignored. `git ls-files` contains no
  `node_modules`, `.next`, `.venv`, screenshots, `.env` or secret-bearing filenames
  (`.env.example`, `backend/.env.example` only).
- **JS dependencies are locked and exact at the top level.** `package-lock.json`
  (lockfileVersion 3, 236 KB) is committed; `next` 16.5.3, `react`/`react-dom` 19.3.1 are
  pinned exactly; `npm run lint` → exit 0 (read-only run).
- **Backend tests are fast, offline and honest.** `cd backend && .venv/bin/python -m pytest -q`
  → `29 passed, 1 warning in 0.68s`. Tests construct `Settings(...)` explicitly with
  `FLYBOOKING_MODE=mock` or `live` + `httpx.MockTransport` (`backend/tests/test_api.py:37-60`),
  so they never touch the network.
- **README quick-start commands match the repo layout.** `backend/.env.example`,
  `backend/requirements-dev.txt`, root `.env.example` exist; `uv`, Python 3.14.10 venv,
  Node 26.14.0, npm 11.21.3 are all present; `http://localhost:8000/api/health`,
  `/api/meta` and `http://localhost:3200/` all return 200 (curl). README's "29 tests" is
  currently accurate (README.md:28,154).
- **Runtime knobs are centralised in one pydantic-settings model** (`backend/app/config.py`,
  18 fields) with sensible timeouts, rate-limit windows and an explicit mock/live switch;
  env var names are consistent (`FLYBOOKING_*`, `RL_*`).
- **Health endpoint exists** (`GET /api/health` → `{status:true, ... data:{mode}}`) and the
  API emits `X-Request-Id` on every response; CORS is an explicit allow-list with
  `allow_credentials=False` (not a wildcard).
- **Research evidence is separated from product code** (`docs/research/`), and scratch/
  screens are already gitignored — though 393 research files are tracked (DVO-15).

## 2. Findings

| ID | Sev | Title | Evidence | Fix (summary) | Effort |
|---|---|---|---|---|---|
| DVO-01 | P1 | Add a GitHub Actions CI pipeline | No `.github/` (`ls` fails); README.md:161-178 is a manual verification log; no other CI config | Adopt `artifacts/ci.yml`: backend (Python 3.14, `uv sync --frozen`, ruff, pytest), frontend (Node 26, `npm ci`, typecheck, lint, build), optional E2E; read-only perms, concurrency, timeouts, branch protection | M |
| DVO-02 | P1 | Pin backend dependencies with `pyproject.toml` + `uv.lock` | `backend/requirements.txt:1-5` only `>=`; no `pyproject.toml`/`uv.lock`; installed versions drift (fastapi 0.170.2, pytest 9.2.0) | Adopt `artifacts/backend-pyproject.toml`, `uv lock`, commit `uv.lock`, switch installs/CI to `uv sync --frozen`, drop requirements/pytest.ini | M |
| DVO-03 | P1 | Default to mock mode, not live | `config.py:14` `flybooking_mode="live"`; `backend/.env.example:3` `live`; README.md:23 "live is the default" → README signup hits real provider | Default `mock` in Settings + example; production sets `live` explicitly; log warning when live; update README | S |
| DVO-04 | P1 | Production topology & env contract undefined | `src/lib/api.ts:3-5` falls back to `http://localhost:8000`; only 1-var `.env.example`; no prod env/deploy docs; `X-Powered-By: Next.js` observed on :3200; no HSTS/security headers; version duplicated (`main.py:67`, package.json) | Adopt `DEPLOYMENT.md` + Caddy/compose artifacts (same-origin `/api/*`), build-time guard in `next.config.ts`, `poweredByHeader:false`, `.env.production.example`, CHANGELOG/tag | M |
| DVO-05 | P1 | Backend logging, error logging, alerting | `grep logging/logger` in `backend/app` → 0; `main.py:127-137` returns 500 without logging `exc`; no timings/metrics; `/api/health` only reports mode | Logging module + JSON request logs (request_id, status, duration, mode); `logger.exception` in handler; log upstream 502/504 without bodies; alert table in DEPLOYMENT.md | M |
| DVO-06 | P1 | Enforce single-worker API / proxy IP handling | `ratelimit.py:7-21` dict, `guard.py:12-51` in-memory locks, `main.py:81` `request.client.host`; README:54,81 only says "soft state" | Single uvicorn worker in Dockerfile/docs; `--proxy-headers` + `FORWARDED_ALLOW_IPS=<proxy>` (only `*` when 8000 unpublished); Redis before scaling out | S |
| DVO-07 | P1 | Automated Playwright E2E harness | `package.json:5-11` no test/E2E scripts; no `@playwright/test`; no config or `e2e/`; README:168-177 manual only | Add config + smoke spec from artifacts (always starts mock API, never reuses servers), `test:e2e` script, optional CI job, extend in wave 2 | M |
| DVO-08 | P2 | pytest/ruff config; fix `pytest -W error` crash | `pytest -W error` → INTERNALERROR `asyncio_default_fixture_loop_scope` unset (pytest_asyncio 1.5.0; 0 async tests); Starlette httpx warning; no ruff config | Move pytest config to pyproject with `filterwarnings`, drop pytest-asyncio; ruff py314 config; format once | S |
| DVO-09 | P2 | Pre-commit hooks + formatter gate | No `.pre-commit-config.yaml`, `.editorconfig`, format script | Adopt pre-commit config (ruff, eslint, typecheck pre-push, hygiene hooks) + editorconfig; document install | S |
| DVO-10 | P2 | Task runner and version pins | No Makefile; scripts lack api:*/test:e2e/check; no `.nvmrc`/`.python-version`/`engines`/`packageManager`; env Node 26.14/npm 11.21/Python 3.14.10/uv 0.12.9 | Add Makefile + package scripts; pin Node 26, npm 11.21.3, Python 3.14; update README quick start | S |
| DVO-11 | P2 | Complete `.env.example`; CWD-independent `.env` path | `config.py` 18 Settings fields vs 7 documented in `backend/.env.example`; `env_file=".env"` relative to CWD (`config.py:7`); no `.env` present so defaults silently drive servers | Document all fields with mock-safe defaults; absolute env path from `__file__`; add `.env.production.example` | S |
| DVO-12 | P2 | Container artifacts or explicit non-container path | No Dockerfile/compose/.dockerignore; `next.config.ts` no `output:"standalone"`; deployment implicit | Adopt `Dockerfile.api`, `Dockerfile.web`, `compose.yaml`, `.dockerignore` (Caddy edge); or document Vercel+API topology and skip compose | M |
| DVO-13 | P2 | Font/licence notices + build-time Google Fonts | `layout.tsx:2` `next/font/google` × 3 families (build needs network; fonts redistributed); no LICENSE/THIRD_PARTY_NOTICES/licenses/ | Add notices + OFL texts + project licence; decide `next/font/local` for hermetic builds; add README licence section | S |
| DVO-14 | P2 | README contributor/operator gaps | No prerequisites/versions; no E2E/deploy/CI/licence/troubleshooting; hard-coded "29 tests" (README:28,154); `npm install` not `npm ci` (:33); env table incomplete | Apply `artifacts/README-sections.md`; fix line 23 safety text; point to DEPLOYMENT.md; verified commands stay accurate | S |
| DVO-15 | P3 | Research snapshots + .gitignore gaps | 393/478 tracked files (5.6/6.3 MB) are docs/research incl. 18 third-party HTML/gz (`01-gozayaan-home/data/home.html`, `03-sharetrip-home/data/raw-login.html.gz`); .gitignore lacks `.ruff_cache`, coverage, playwright-report, test-results | Move raw captures out of git (or LFS), scan for PII/cookies, append ignore additions, add report dirs to eslint ignores | S |

## 3. Quick wins

1. **DVO-03** — flip `flybooking_mode` default and `.env.example` to `mock` (one-line
   change + README note). Removes the accidental-live-write hazard immediately.
2. **DVO-10 / DVO-09** — drop in `.nvmrc`, `.python-version`, `.editorconfig`,
   `.pre-commit-config.yaml`, Makefile; update `package.json` scripts/engines.
3. **DVO-11** — rewrite `backend/.env.example` with all settings and make `env_file` path
   absolute.
4. **DVO-08** — add `backend/pyproject.toml` (pytest+ruff) and remove `pytest-asyncio`;
   `pytest -W error` then starts working as a strict gate.
5. **DVO-15** — append `.gitignore` additions and eslint ignores (5 lines).
6. **DVO-04 (partial)** — `poweredByHeader: false` + production env guard in
   `next.config.ts`; add `.env.production.example`.
7. **DVO-13** — add `THIRD_PARTY_NOTICES.md` and licence section.

## 4. Verification steps for the fixes

Each command is to be run by the implementer after applying the fix (not during this
read-only audit). "Now" = observed state in this audit.

| Fix | Verification |
|---|---|
| DVO-01 CI | Push branch / open PR → all three jobs green. Locally reproduce: `cd backend && uv sync --frozen && uv run ruff check . && uv run ruff format --check . && uv run pytest`; root: `npm ci && npm run typecheck && npm run lint && npm run build`. Check `gh run view --log-failed` on a deliberately broken lint line then revert. |
| DVO-02 lock | `cd backend && uv lock && git status` shows new `uv.lock`; `rm -rf .venv && uv sync --frozen && uv run pytest` → 29 passed; delete `requirements*.txt pytest.ini` only after README is updated; `grep -r requirements README.md` must be empty. |
| DVO-03 mock default | Without any `.env`: `cd backend && uv run python -c "from app.config import Settings; print(Settings().mode)"` → `mock`. In UI, open `/auth/signup` with mock server and confirm demo OTP hint; with `FLYBOOKING_MODE=live` confirm live notice still appears and startup log warns. `pytest` still 29 passed (tests pass explicit modes). |
| DVO-04 deploy/env | `NEXT_PUBLIC_API_BASE_URL= npm run build` succeeds; `unset NEXT_PUBLIC_API_BASE_URL; NODE_ENV=production npm run build` fails with the guard message. `curl -sI http://127.0.0.1:3200/` no `X-Powered-By`. After compose up: `curl -sI https://$UDDOL_DOMAIN/` shows HSTS + nosniff; `/api/health` 200 via same origin; `curl -sI http://127.0.0.1:8000` unreachable from host. |
| DVO-05 logging | Trigger a handled error: `curl -s -X POST localhost:8000/api/auth/login -H 'content-type: application/json' -d '{"email":"x@example.invalid","password":"badpass12"}'` in live mode → 501 and one log line with request_id; force an unhandled error in a test → `Traceback` + request_id in logs; assert no request body/password appears in logs. |
| DVO-06 worker/proxy | `docker compose ps` shows api healthy with one uvicorn process (`docker compose exec api ps -ef | grep uvicorn`); from host, hit `/api/auth/login` 11 times via Caddy and confirm 429 with `Retry-After` and that `X-Forwarded-For` from a different client IP gives a distinct bucket (two machines/VPN). |
| DVO-07 E2E | `npm install -D @playwright/test && npx playwright install chromium && npm run test:e2e` → 4 passing against mock; stop existing :8000/:3200 servers first (config refuses reuse). `gh` CI e2e job green. |
| DVO-08 pytest/ruff | `cd backend && uv run pytest -W error` → passes (no pytest-asyncio INTERNALERROR); `uv run ruff check .` and `ruff format --check .` exit 0. |
| DVO-09 pre-commit | `pre-commit run --all-files` passes; stage a Python file with a lint error → hook fails; stage a TS file with unused var → eslint fails. |
| DVO-10 Makefile/pins | `make help` lists targets; `make check` runs ruff+pytest+typecheck+lint; `node -v` matches `.nvmrc`; `cat .python-version` 3.14; `npm pkg get engines packageManager`. |
| DVO-11 env example | Diff keys in `backend/.env.example` against `Settings.model_fields` → all 18 present; run uvicorn from repo root with a `backend/.env` containing a marker value and confirm it is read. |
| DVO-12 Docker | `docker compose build && docker compose up -d`; `docker compose ps` healthy; `curl localhost:8000` refused; `curl -k https://localhost/api/health` (or real domain) 200; `docker compose down`. |
| DVO-13 licences | `ls licenses/fonts/*/OFL.txt THIRD_PARTY_NOTICES.md LICENSE`; grep notices for the 3 fonts; CI build with network blocked fails on fonts (documents the dependency) unless migrated to local fonts; with local fonts `next build` succeeds offline. |
| DVO-14 README | Follow README quick start from a clean clone: `make setup && make api-mock` + `make web` in second terminal; `make check` green; no stale test counts; all env table rows match `config.py`. |
| DVO-15 hygiene | `git ls-files | wc -l` drops substantially; `git ls-files docs/research | grep -E '\.(html|gz)$'` empty; `git status` clean after running lint/pytest/Playwright (report dirs ignored). |

## 5. Open questions / risks

1. **Hosting target is unknown.** Compose + Caddy assumes a VPS with Docker and a
   domain; Vercel (web) + a managed Python host is a legitimate alternative that changes
   the env matrix (public API host, CORS allowed origins, preview deployments). Confirm
   with the client before wiring DNS/deploy.
2. **Single-worker constraint.** Rate limits and OTP attempt state are in-process
   (`ratelimit.py`, `guard.py`). Until they move to Redis, the API cannot scale
   horizontally and limits reset on every deploy/restart. Is that acceptable for launch
   traffic, or should Wave 2 plan Redis?
3. **`FLYBOOKING_MODE` default change (live → mock)** affects the currently running
   :8000 server only after restart; the superbrain should confirm the client still wants
   live registration in the demo environment (set `FLYBOOKING_MODE=live` explicitly in
   deploy env).
4. **`/docs` and `/openapi.json`** are enabled in all modes (FastAPI default). Public
   exposure is a security decision, not changed here.
5. **GitHub Actions runner versions** (`actions/checkout@v4`, `actions/setup-node@v4`,
   `astral-sh/setup-uv@v6`) and pre-commit/ruff hook revs could not be validated online
   from this read-only environment; run `pre-commit autoupdate` and check the Actions
   runs on first PR.
6. **CI cannot be executed here**: no GitHub remote is configured (`git remote -v` empty),
   so the workflow is verified syntactically (YAML parses) but not run. Docker builds,
   `next build`, and the new Playwright config were likewise not executed (read-only
   wave; builds/installs prohibited). Font fetch during `next build` was not measured.
7. **Research evidence location.** Moving `docs/research/**/data/*.html` out of git is a
   documentation/legal call; the research reports reference those files as evidence, so
   keeping the reports but archiving raw captures needs the superbrain's agreement.
8. **No remote / no license**: the repo has no git remote and no LICENSE; ownership,
   repository host and licence terms are client decisions that block DVO-13's LICENSE
   step.
