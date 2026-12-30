# Uddol

Uddol (উড়াল) is a Bangladesh-focused travel platform: a **Next.js 16** web app
with a **FastAPI** gateway for flight search and agency accounts. The design
direction is "paper & ink" — a cream canvas, deep pine ink, a marigold accent
and editorial serif headings — developed from a study of regional travel sites
but with its own identity and copy. The brand name is a working title.

> **Current state.** Flight search and booking previews run on clearly labelled
> **sample inventory** from this repository's own API. The provider integration
> covers agency registration + OTP verification only (enabled explicitly with
> `FLYBOOKING_MODE=live`; default is `mock`, which never calls a provider).
> Provider login, real flight search, booking and payment are not connected yet.
> Copy, media and legal text are placeholders in `src/content/`.

---

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 26.x (`.nvmrc`) | `nvm use` if you use nvm |
| npm | 11.x | ships with Node 26 |
| Python | 3.14.x (`.python-version`) | managed by `uv` |
| uv | 0.12.x | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| GNU make | any | optional, wraps the common commands |

Development ports: **3200** (Next.js) and **8000** (FastAPI). Both bind
`127.0.0.1` only.

## Quick start (mock mode by default)

```bash
make install                       # uv sync --frozen + npm ci
cp backend/.env.example backend/.env   # defaults to FLYBOOKING_MODE=mock
cp .env.example .env.local             # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
make api-mock                      # terminal 1 — FastAPI on 127.0.0.1:8000
make dev                           # terminal 2 — Next.js on 127.0.0.1:3200
```

Open http://localhost:3200. In mock mode the signup OTP code is `1234`; any
valid agency form creates an in-memory account, and you can sign in afterwards
with the same email and password. Sessions are browser-local (see
[Security](#security)).

Manual equivalent without make:

```bash
# terminal 1 — backend
cd backend
uv sync --frozen
cp .env.example .env
uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# terminal 2 — repo root
npm ci
cp .env.example .env.local
npm run dev
```

- API docs (development only): http://localhost:8000/docs
- Health: `GET /api/health` · capabilities: `GET /api/meta`

### Going live (provider mode)

Live mode is **off by default** so local development never writes to the real
provider. To proxy the real registration + OTP endpoints, set it explicitly in
`backend/.env` (or the deployment environment) and restart the API:

```bash
# backend/.env
FLYBOOKING_MODE=live
```

In live mode only `POST /api/auth/register` and `POST /api/auth/verify-otp` are
proxied to the provider. `POST /api/auth/login` returns `501` until the
provider supplies a login endpoint (`FLYBOOKING_LOGIN_PATH`), and the UI reads
`/api/meta` to show login / password-reset as unavailable. `FLYBOOKING_MODE=mock`
is refused when `ENVIRONMENT=production`. Only submit registration details you
intend to send to the provider. Production requirements are in
[DEPLOYMENT.md](DEPLOYMENT.md).

---

## Configuration

### Frontend (`.env.local` in development, build args in production)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` | Browser-facing API base. Inlined at build time. Set `""` in production to call `/api/*` on the same origin behind the reverse proxy. |
| `NEXT_PUBLIC_SITE_URL` | falls back to `http://localhost:3200` | Public origin used for canonical URLs, sitemap, JSON-LD and OG metadata. Also the indexing gate: pages are indexable only when this is set on a production build. Leave unset for staging/previews. |
| `API_INTERNAL_URL` | falls back to `NEXT_PUBLIC_API_BASE_URL`, then `http://localhost:8000` | Server-side API base for SSR fetches (e.g. `/flights/search`). In containers: `http://api:8000`. Never exposed to the browser. |
| `NEXT_TELEMETRY_DISABLED` | unset | Set to `1` in CI/Docker to disable Next.js telemetry. |

### Backend (`backend/.env`, process environment in production)

`backend/.env.example` is the authoritative list with mock-safe defaults.
Principal settings:

| Variable | Default | Purpose |
|---|---|---|
| `ENVIRONMENT` | `development` | Set `production` on deployments: disables `/docs`, `/redoc` and `/openapi.json`, and refuses mock mode. |
| `FLYBOOKING_MODE` | `mock` | `mock` = in-memory demo provider (no network); `live` = proxy the real provider for register + verify-otp. |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | Provider base URL. Server-side only. |
| `FLYBOOKING_TIMEOUT_S` / `FLYBOOKING_CONNECT_TIMEOUT_S` | `20` / `5` | Upstream read and connect timeouts (seconds). |
| `FLYBOOKING_REGISTER_PATH` | `/register` | → `POST /api/auth/register`. |
| `FLYBOOKING_VERIFY_OTP_PATH` | `/register/register_otp_verify` | → `POST /api/auth/verify-otp`. |
| `FLYBOOKING_LOGIN_PATH` | *(empty)* | Empty ⇒ `/api/auth/login` answers `501` in live mode. |
| `FRONTEND_ORIGINS` | `http://localhost:3200,http://127.0.0.1:3200` | Exact comma-separated CORS allow-list (no wildcard, credentials disabled). Production: the public origin. |
| `OTP_MAX_ATTEMPTS` | `5` | Cumulative per-email wrong-code cap (in-process state). |
| `RATE_LIMIT_ENABLED` | `true` | Per-IP / per-email sliding-window limits on auth routes. Never disable in production. |
| `RL_REGISTER_IP_PER_HOUR` | `5` | Registration attempts per client IP per hour. |
| `RL_REGISTER_EMAIL_PER_HOUR` | `3` | Registration attempts per email per hour (counted after validation). |
| `RL_VERIFY_EMAIL_PER_HOUR` | `10` | OTP verification attempts per email per hour. |
| `RL_VERIFY_IP_PER_10MIN` | `20` | OTP verification attempts per IP per 10 minutes. |
| `RL_LOGIN_IP_PER_15MIN` | `10` | Login attempts per IP per 15 minutes. |
| `RL_LOGIN_EMAIL_PER_15MIN` | `10` | Login attempts per email per 15 minutes. |
| `RL_FORGOT_IP_PER_HOUR` | `5` | Forgot-password attempts per client IP per hour. |
| `RL_FORGOT_EMAIL_PER_HOUR` | `3` | Forgot-password attempts per email per hour (counted after validation). |
| `OTP_GUARD_TTL_S` | `900` | Lifetime of an in-process OTP attempt record (seconds). |
| `OTP_GUARD_MAX_ENTRIES` | `5000` | Maximum OTP attempt records kept in memory (oldest/expired entries are swept). |
| `LOG_LEVEL` | `INFO` | `DEBUG` / `INFO` / `WARNING` / `ERROR` / `CRITICAL`; API logs go to stdout. |
| `TRUSTED_PROXIES` | *(empty)* | Comma-separated proxy IPs/CIDRs trusted for `X-Forwarded-For` client-IP resolution (set to the reverse proxy in production). |
| `APP_NAME` | `Uddol API` | Display name in API metadata. |

`backend/.env.example` is the authoritative list with mock-safe defaults; if
`backend/app/config.py` adds a setting, set it there and in the deployment
environment too. There are no secrets in the repository; future provider
credentials must come from the environment or a secret store.

---

## Scripts & Make targets

| npm script | What it does |
|---|---|
| `npm run dev` | Next.js dev server on `127.0.0.1:3200` |
| `npm run build` | Production build |
| `npm run start` | Serve the production build on `:3200` |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm run test:e2e` | Playwright E2E suite (`playwright.config.ts`) |
| `npm run test:e2e:headed` | Same suite with a visible browser |

| Make target | What it does |
|---|---|
| `make install` | `uv sync --frozen` in `backend/` and `npm ci` |
| `make api` | FastAPI dev server on `127.0.0.1:8000` (uses `backend/.env`, default mock) |
| `make api-mock` | FastAPI dev server forced to mock mode (no provider calls) |
| `make dev` | Next.js dev server on `127.0.0.1:3200` |
| `make lint` | Ruff check + format check (backend) and ESLint (frontend) |
| `make typecheck` | Frontend typecheck |
| `make test` | Backend pytest suite |
| `make test-e2e` | Playwright E2E suite |
| `make build` | Frontend production build |
| `make check` | `lint` + `typecheck` + `test` |
| `make clean` | Remove `.next` and test/lint caches (keeps `node_modules`, `.venv`) |

`make help` lists the targets.

---

## Tests, E2E & CI

- **Backend**: `make test` runs pytest. Tests construct `Settings` explicitly
  with mock mode or `httpx.MockTransport`, so they never call the live provider.
- **Frontend**: `make lint` (ESLint), `make typecheck` (`next typegen` + `tsc`),
  `make build` (production build).
- **E2E**: Playwright specs live in `e2e/` and are run with `make test-e2e`
  (`npm run test:e2e`). The config targets `E2E_BASE_URL` (default
  `http://localhost:3200`): start a mock-mode API (`make api-mock`) and the dev
  server (`make dev`) first, or let CI's e2e job start both. Network-dependent
  states are intercepted with `page.route`; mock-mode flows never hit the live
  provider. Install Chromium once with `npx playwright install chromium` (or
  point `PLAYWRIGHT_CHROMIUM_PATH` at an existing Chromium binary).
- **CI**: `.github/workflows/ci.yml` runs three jobs on push to `main` and pull
  requests:
  1. **backend** — Python 3.14 via `uv`, `uv sync --frozen`, `ruff check`,
     `ruff format --check`, `pytest` (mock env);
  2. **frontend** — Node from `.nvmrc`, `npm ci`, `typecheck`, `lint`,
     `build` with `NEXT_PUBLIC_API_BASE_URL=""`;
  3. **e2e** — installs Chromium and runs `npm run test:e2e` against a
     mock-mode API + Next server.

  CI has not been executed from this environment (no GitHub remote is
  configured); treat the first push as the first real run.
- **Pre-commit** (optional locally): `uv tool install pre-commit &&
  pre-commit install` runs hygiene hooks, Ruff and ESLint on staged files. Slow
  gates live in CI and `make check`.

---

## Architecture

```
Browser ──HTTPS──▶ reverse proxy (production; /api/* → API, rest → web)
   │
   ├── Next.js 16 (App Router, React 19, Tailwind v4, TypeScript)
   │     src/app        routes: (site) pages, auth pages, API-backed search
   │     src/components header/footer, search widget, flight results/cards,
   │                    booking view, auth forms, account, JSON-LD
   │     src/content    all swappable copy and metadata
   │     src/lib        api client, types, format, search-query, session,
   │                    selection, SEO helpers, bangladesh geo sample data
   │
   └── FastAPI (Python 3.14, uvicorn)
         backend/app    config (pydantic-settings), schemas, upstream client,
                        mock provider, OTP guard, rate limiter, logging,
                        routers/auth.py, routers/catalog.py, main.py
```

- In development the browser calls FastAPI directly on `:8000`
  (`NEXT_PUBLIC_API_BASE_URL`). In production the recommended topology is
  same-origin: the browser calls `/api/*` on the public origin, and the proxy
  routes `/api/*` to FastAPI. Server-side rendering of `/flights/search` calls
  the API through `API_INTERNAL_URL`.
- **Provider boundary**: only the FastAPI process talks to the booking provider;
  browser headers/cookies are never forwarded. Responses use a single envelope
  (`{ status, status_code, message, ... }`) with `X-Request-Id` and error
  `request_id`.
- **Mock mode** replaces the provider with an in-memory store so the full signup,
  OTP and login UI can be exercised offline.

### Project layout

```
uddol/
├── src/
│   ├── app/                  Next.js App Router (site pages, auth, icons, fonts)
│   ├── components/           UI components (home, flights, auth, ui, json-ld)
│   ├── content/              site.ts, home.ts, pages.ts, seo.ts — swappable copy
│   └── lib/                  api, types, format, search-query, session, selection, seo
├── backend/
│   ├── app/                  FastAPI app, routers, config, provider gateway
│   ├── tests/                pytest suite (mock / MockTransport only)
│   └── pyproject.toml, uv.lock   locked Python 3.14 environment
├── e2e/                      Playwright specs
├── .github/workflows/ci.yml  CI (backend, frontend, e2e)
├── Dockerfile.api · Dockerfile.web · compose.yaml
├── Makefile · .pre-commit-config.yaml · .nvmrc · .python-version · .editorconfig
├── DEPLOYMENT.md             production topology, env contract, release checklist
├── THIRD_PARTY_NOTICES.md    font (OFL 1.1) and runtime licence notices
├── docs/
│   ├── SECURITY.md           controls, accepted risks, disclosure placeholder
│   ├── api/                  captured provider contract notes
│   ├── research/             10 reverse-engineering reports + SYNTHESIS.md
│   └── audit/                quality-pass protocol, wave-1 reports, wave-2 notes
└── PROJECT_BRIEF.md
```

---

## Security

See [`docs/SECURITY.md`](docs/SECURITY.md) for the full threat summary, controls
and accepted risks. Current highlights, stated plainly:

- **Headers / CSP**: `next.config.ts` disables `X-Powered-By`, sends
  `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options: DENY`, COOP and Permissions-Policy, and HSTS when
  `NEXT_PUBLIC_SITE_URL` is HTTPS.
  The CSP is deliberately pragmatic (`'unsafe-inline'` for Next.js scripts/styles,
  no nonce yet).
- **Input handling**: JSON body cap (64 KiB → `413` envelope), case-insensitive
  Content-Type checks, Pydantic validation (`extra="forbid"` on registration)
  and stable error envelopes with `request_id`.
- **Auth abuse controls**: per-IP and per-email rate limits (email limits applied
  after validation), cumulative OTP attempt guard, and single-flight per email.
  These counters live **in the API process**: run one uvicorn worker and one API
  replica. Restarting clears them. Redis is the documented next step before
  scaling out.
- **Sessions**: until the provider login endpoint is supplied, the signed-in
  session is stored in the browser (`sessionStorage` unless "remember me" uses
  `localStorage`) and is display-only. It is not server-authorised — see the
  accepted-risk note in `docs/SECURITY.md`.
- **Provider emails credentials**: the provider's verification message points
  users to their inbox for login information; Uddol's copy stays neutral and
  does not build flows around emailed credentials (open item with the provider).
- **Dev exposure**: dev servers bind `127.0.0.1`; `/docs` is disabled when
  `ENVIRONMENT=production`; mock mode is refused in production.
- **Supply chain**: `package-lock.json` + `backend/uv.lock`, locked installs in
  CI, ruff/eslint gates. No secrets are stored in the repository.

---

## Deployment

Production topology, environment contract, reverse-proxy (Caddy) example, TLS,
health checks, logging/alerting, indexing gate and release checklist are in
[`DEPLOYMENT.md`](DEPLOYMENT.md). Short version: one public HTTPS origin behind
a reverse proxy, `/api/*` routed to FastAPI and everything else to Next.js,
private ports 8000/3000, single API worker, `FLYBOOKING_MODE=live`,
`ENVIRONMENT=production`, `NEXT_PUBLIC_SITE_URL=https://<domain>`,
`NEXT_PUBLIC_API_BASE_URL=""`, `API_INTERNAL_URL=http://api:8000`,
`FRONTEND_ORIGINS=https://<domain>`.

---

## Content & brand swap guide

All user-facing copy is centralised so final content can replace placeholders
without touching components:

| File | Contains |
|---|---|
| `src/content/site.ts` | Brand name and Bengali wordmark, tagline, navigation, footer columns, contact details, payment labels. |
| `src/content/home.ts` | Homepage hero copy, trust points, destination cards, sample offers. |
| `src/content/pages.ts` | About, contact, FAQ, terms, privacy and the Stays / Holidays / Visa placeholder copy. |
| `src/content/seo.ts` | Per-route titles, descriptions and noindex flags. |
| `src/app/icon.svg`, `src/app/favicon.ico`, `public/og/uddol-og.png` | Icons and Open Graph card. |
| `src/app/fonts/noto-sans-bengali-subset.woff2` | Bengali wordmark glyph subset. |

Swap checklist:

- Keep the honesty rules: sample fares stay visibly labelled; unconnected
  actions stay disabled with the reason; no unverifiable claims, fake reviews,
  licence numbers or provider names in user-facing copy.
- The working brand name "Uddol" appears in `site.ts`, metadata (`src/content/seo.ts`),
  the wordmark/Bengali subset font and email/contact placeholders; update all of
  them together.
- Contact placeholders use the reserved `.example` domain and a masked phone
  number — replace with the client's monitored channels before launch.
- Legal pages are drafts; have the client's counsel review terms/privacy before
  launch. Adding new copy belongs in `src/content/`, not hard-coded in components.

---

## Honest limitations

- **Not a live booking service.** Flight search returns deterministic sample
  inventory (labelled in the UI and flagged `sampleData: true`); `/flights/book`
  is a preview and booking/payment are disabled.
- **Provider coverage is partial.** Only registration + OTP verification are
  wired. Login, forgot-password, individual signup, real flight search, booking
  and payment await provider endpoints and credentials. Live `/api/auth/login`
  and `/api/auth/forgot-password` answer `501`.
- **Session is browser-local** (see Security): it is not proof of identity and
  no API route authorises requests from it yet.
- **In-memory security state.** OTP guard and rate limits are per-process and
  reset on restart/deploy; the API must run as a single worker/replica until a
  shared store (Redis) is added.
- **Placeholder content & media.** Copy, legal text, contact details, offers
  and imagery are placeholders; the brand name is a working title.
- **CSP is pragmatic**, with `'unsafe-inline'` for Next.js inline scripts/styles.
- **No project licence yet** — third-party font and dependency notices are in
  `THIRD_PARTY_NOTICES.md`; a project `LICENSE` is a client decision.
- **Build needs network** for Instrument Serif and Manrope via Google Fonts
  (Noto Sans Bengali is local). Offline builds require migrating those two to
  `next/font/local`.
- **Stays, Holidays and Visa** are informational placeholders; no booking flows
  exist for them. Multi-city search is not connected.

---

## Research & audit trail

- [`docs/research/SYNTHESIS.md`](docs/research/SYNTHESIS.md) — cross-site
  synthesis and the patterns Uddol chose to adopt or reject, plus the ten
  reference reports under `docs/research/`.
- [`docs/api/flybookingbd-auth.md`](docs/api/flybookingbd-auth.md) — captured
  provider auth contract (the basis for the gateway).
- [`docs/audit/README.md`](docs/audit/README.md) — the quality-pass protocol
  (10 audit roles, wave 1 findings, wave 2 implementation, wave 3 review).
- `docs/audit/wave1/*/report.md` + `findings.json` — audit reports (product,
  UI/UX, accessibility, frontend, backend, security, QA, SEO, performance,
  DevOps).
- `docs/audit/wave2/*.md` — implementation notes per workstream (what changed,
  checks run, deviations, remaining risks).

---

## Troubleshooting

- **`EADDRINUSE` on 3200 / 8000** — another server is already running; stop it
  (`ss -ltnp | grep -E ':(3200|8000)'`).
- **"Couldn't reach the server" in the UI** — check the backend:
  `curl http://127.0.0.1:8000/api/health` and that `.env.local` points
  `NEXT_PUBLIC_API_BASE_URL` at it.
- **Signup reaches the real provider unexpectedly** — `backend/.env` has
  `FLYBOOKING_MODE=live`; remove it or run `make api-mock`.
- **`uv: command not found` / wrong Python** — install uv and run
  `cd backend && uv sync --frozen`; `.python-version` selects 3.14.
- **Node version mismatch** — `nvm use` picks the version in `.nvmrc` (26).
- **Playwright browser missing** — `npx playwright install chromium` or set
  `PLAYWRIGHT_CHROMIUM_PATH=/path/to/chromium`.
- **`next build` fails fetching fonts** — the build host needs outbound HTTPS
  to Google Fonts, or migrate Instrument Serif / Manrope to `next/font/local`.

## Licence

No project-wide licence has been chosen yet. Third-party components and fonts
are listed in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
