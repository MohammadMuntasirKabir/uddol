# WS10 — devops-docs (CI, tooling, containers, docs)

Date: 2026-12-29 · Owner files only: `.github/workflows/ci.yml`, `Makefile`,
`.pre-commit-config.yaml`, `.nvmrc`, `.python-version`, `.editorconfig`,
`DEPLOYMENT.md`, `Dockerfile.api`, `Dockerfile.web`, `compose.yaml`,
`.dockerignore`, `THIRD_PARTY_NOTICES.md`, `docs/SECURITY.md`, `README.md`, plus
this note.

## Findings addressed

- **DVO-01** — added `.github/workflows/ci.yml`: backend job (Python 3.14, uv
  0.12.9, `uv sync --frozen`, `ruff check`, `ruff format --check`, `pytest` with
  mock env), frontend job (Node from `.nvmrc`, `npm ci`, `typecheck`, `lint`,
  `build` with `NEXT_PUBLIC_API_BASE_URL=""` and no `NEXT_PUBLIC_SITE_URL`),
  e2e job (installs Chromium, starts mock-mode API on `:8000` + `npm run dev`
  on `:3200`, runs `npm run test:e2e`, uploads report on failure). Read-only
  permissions, concurrency cancel-in-progress, job timeouts.
- **DVO-04** — added `DEPLOYMENT.md` (same-origin `/api/*` proxy topology, env
  contract incl. `NEXT_PUBLIC_SITE_URL`, `API_INTERNAL_URL`,
  `FLYBOOKING_MODE=live`, `FRONTEND_ORIGINS`, `ENVIRONMENT=production`, TLS/HSTS,
  health/logs/alerting, indexing gate, release checklist, rollback, build
  notes); `compose.yaml` + Dockerfiles implement it; README links it. (The
  `next.config.ts` header/guard changes are WS7's.)
- **DVO-06** — single uvicorn worker documented in `Dockerfile.api`,
  `DEPLOYMENT.md` §4, `README.md` and `docs/SECURITY.md`; Redis path noted.
  Proxy handling aligned with WS1's app-level `TRUSTED_PROXIES`: Dockerfile
  runs `--no-proxy-headers`, compose passes `TRUSTED_PROXIES` through.
- **DVO-09** — added `.pre-commit-config.yaml` (hygiene hooks, ruff check/format
  for `backend/`, local eslint hook for staged frontend files) and
  `.editorconfig`; README documents install.
- **DVO-10** — added `Makefile` with `install`, `api`, `api-mock`, `dev`,
  `lint`, `typecheck`, `test`, `test-e2e`, `build`, `check`, `clean`, `help`;
  added `.nvmrc` (26) and `.python-version` (3.14); README documents scripts and
  targets. (package.json scripts/engines belong to WS9.)
- **DVO-11** — README/DEPLOYMENT document the full Settings field set including
  `TRUSTED_PROXIES`, `LOG_LEVEL`, `OTP_GUARD_*`, `RL_FORGOT_*` (the env example
  and config changes themselves are WS1's).
- **DVO-12** — added `Dockerfile.api` (python:3.14-slim + uv, non-root,
  `--no-dev`, single worker, healthcheck), `Dockerfile.web` (multi-stage Node 26
  build + `next start` runtime, non-root, healthcheck), `compose.yaml` (api +
  web, private ports, Caddy/nginx instructions + example Caddyfile in
  DEPLOYMENT), `.dockerignore`.
- **DVO-13** — added `THIRD_PARTY_NOTICES.md` with copyright notices and the
  full SIL OFL 1.1 text for Instrument Serif, Manrope and the Noto Sans Bengali
  subset, plus principal runtime licences. No project `LICENSE` added (owner
  decision); README states the licence is undecided.
- **DVO-14** — rewrote `README.md`: prerequisites, mock-default quick start,
  how to go live, complete env tables, npm/Make tables, tests/E2E/CI,
  architecture, security summary, deployment link, content/brand swap guide,
  research + audit links, honest limitations, troubleshooting, licence note.
  No fabricated test counts or run results.
- **DVO-03 (docs)** — README quick start defaults to mock and explains live
  explicitly; DEPLOYMENT states production requires `FLYBOOKING_MODE=live`.
- **SEC-09 / SEC-10 / SEC-12 (deployment notes)** — `docs/SECURITY.md` covers
  controls, deployment baseline and accepted risks: browser-stored session until
  provider login, single-process OTP guard/limiter, provider credential-email
  caveat, pragmatic CSP, plus disclosure placeholder. README/SECURITY document
  dev loopback binding (code in WS9).
- **BE-14 (docs)** — provider/API notes in README checked against landed WS1
  behaviour (login `501` in live, mock default/refusal in production, health
  hides mode in production, `/api/meta` capability flags).
- Dependency hygiene (DVO-02/DVO-08/DVO-07) lands via WS1 `pyproject.toml` +
  `uv.lock` and WS9 `@playwright/test` + scripts; CI/Makefile/README written to
  match those landed files.

## What changed

- **CI**: three jobs (`backend`, `frontend`, `e2e`); e2e runs servers inside one
  step with a cleanup trap; no Caddy/containers in CI.
- **Makefile**: required targets plus `api-mock`, `check`, `clean`, `help`;
  commands use `uv run --frozen` and `npm run …`.
- **Docker**: `Dockerfile.api` uses `--no-proxy-headers --no-server-header`,
  env-only config, `/api/health` healthcheck. `Dockerfile.web` does not require
  `output: "standalone"` (copies prod deps + `.next` + `public` +
  `next.config.ts`/`tsconfig.json`, runs `next start`); `NEXT_PUBLIC_API_BASE_URL`
  and `NEXT_PUBLIC_SITE_URL` are build args. `compose.yaml` has `api` + `web`
  with private `expose`, healthchecks, `API_INTERNAL_URL=http://api:8000`, and a
  Caddy/nginx note (no Caddyfile file since it is outside the ownership list).
- **DEPLOYMENT.md**: topology, Caddy example, env matrix, TRUSTED_PROXIES
  model, single-worker + Redis note, health/logs/alerting, indexing gate
  (`IS_INDEXABLE`, `X-Robots-Tag`), security baseline, release/smoke/rollback
  checklist, build-font network note, versioning, open decisions.
- **docs/SECURITY.md**: threat table, controls map, accepted risks §4.1–4.5,
  deployment baseline, placeholder disclosure section (clearly marked
  unmonitored `.example` address).
- **README.md**: rewritten for final state, including `NEXT_PUBLIC_SITE_URL`,
  `API_INTERNAL_URL`, new backend settings, mock/live switch, content swap
  guide (`src/content/*`, fonts, OG), research/audit links, honest limitations.
- **THIRD_PARTY_NOTICES.md**: OFL 1.1 notices with upstream copyright lines
  fetched from google/fonts, full OFL text, runtime table, licence status.

## Files changed

Created: `.github/workflows/ci.yml`, `Makefile`, `.pre-commit-config.yaml`,
`.nvmrc`, `.python-version`, `.editorconfig`, `DEPLOYMENT.md`,
`Dockerfile.api`, `Dockerfile.web`, `compose.yaml`, `.dockerignore`,
`THIRD_PARTY_NOTICES.md`, `docs/SECURITY.md`,
`docs/audit/wave2/10-devops-docs.md`.
Rewritten: `README.md`.

## Checks run (exact results)

- `python3 docs/audit/scratch/10-devops/validate.py`
  → `YAML_OK .github/workflows/ci.yml dict`; `YAML_OK .pre-commit-config.yaml
  dict`; `YAML_OK compose.yaml dict`; `CI_JOBS ['backend', 'e2e', 'frontend']`;
  `COMPOSE_SERVICES ['api', 'web']`; MD link checks for README/DEPLOYMENT/
  docs/SECURITY/THIRD_PARTY_NOTICES → `missing=[]` for all.
- `python3 docs/audit/scratch/10-devops/coverage.py`
  → `FIELDS_COVERAGE README.md total= 21 missing= []`;
  `FIELDS_COVERAGE DEPLOYMENT.md total= 21 missing= []`; `MAKE_MISSING []`;
  `PKG_SCRIPTS True`; `README_SCRIPTS []`.
- `make help` → lists `help, install, api, api-mock, dev, lint, typecheck, test,
  test-e2e, build, check, clean`.
- `make -n install api api-mock dev lint typecheck test test-e2e build clean`
  → exit 0 (dry run only; nothing executed).
- `NEXT_PUBLIC_SITE_URL=https://uddol.example docker compose config` → exit 0.
- Read-through cross-checks against landed sibling code: `backend/app/config.py`
  (21 fields), `backend/app/main.py` (production+mock refusal, docs disabled,
  health data empty in production, logging), `backend/app/net.py`
  (`TRUSTED_PROXIES`), `src/lib/seo.ts` + `next.config.ts` (headers/HSTS/CSP/
  indexing gate), `src/lib/session.ts`, `playwright.config.ts` (no webServer;
  `E2E_BASE_URL`), `package.json` scripts, `backend/pyproject.toml`/`uv.lock`.

Not run (by rule / out of scope): `npm ci`, `npm run build`, `next build`,
`uv sync`/`pytest`/`ruff`, `pre-commit`, `docker build`, GitHub Actions runs.
No claim is made that CI, Docker builds or tests pass.

## Deviations / left for superbrain

- **Node pin**: `.nvmrc` is `26` and CI uses it (tested environment Node
  26.14.0; wave-1 artifact and PLAN's "Node 24/26"); the task text mentioned
  "Node 22/24". If 24 LTS is preferred, change `.nvmrc` and the `node:26-slim`
  image tags to 24; package.json has no engines field.
- **Caddy**: `compose.yaml` intentionally contains only `api` + `web` with
  instructions; no `Caddyfile` file (not in ownership list). DEPLOYMENT embeds
  a minimal Caddyfile.
- **Proxy trust**: Dockerfile/compose use WS1's `TRUSTED_PROXIES` +
  `--no-proxy-headers` rather than the wave-1 draft's
  `--proxy-headers`/`FORWARDED_ALLOW_IPS`. Operators must set
  `TRUSTED_PROXIES` to the proxy IP/CIDR; default empty means all clients share
  one bucket behind a proxy.
- **Dockerfile.web** uses `next start` with production deps in the runner
  (works with current `next.config.ts`; no `output: "standalone"`). If the
  superbrain later adds `output: "standalone"`, migrate the runner to
  `.next/standalone/server.js` to remove Next's warning.
- **CI e2e** assumes Playwright specs use route mocks and need a running web
  server + mock API (matches landed `playwright.config.ts`, which has no
  `webServer`); CI starts both. If WS9 later adds `webServer`, remove the
  in-step server startup.
- **Dependabot** (`.github/dependabot.yml`) was suggested by DVO-15/SEC-13 but
  is outside the file ownership list; not added.
- **HSTS** in `next.config.ts` (WS7) includes `preload`; DEPLOYMENT documents
  this and the preload caveat. Superbrain may prefer lowering it to 6 months
  before first deploy.
- **Placeholders for the client**: security disclosure contact in
  `docs/SECURITY.md` is explicitly unmonitored `.example`; project licence
  remains undecided; CHANGELOG/tag and GitHub remote are still absent.

## Risks

- CI and Dockerfiles are unexecuted here; first push/build may expose action
  version drift, Playwright timing or Docker layer issues.
- `npm ci --omit=dev` + `next start` runner was verified by reading Next's
  output requirements, not by building the image.
- README and SECURITY describe sibling workstream behaviour verified against
  current files; late changes in WS1/WS5/WS6/WS7/WS9 could make wording stale.
- `TRUSTED_PROXIES` misconfiguration is an operational foot-gun (shared bucket
  if empty; spoofable buckets if too broad) — called out in DEPLOYMENT/SECURITY.
- qemu-less local Docker build was not attempted (no installs/builds allowed).
