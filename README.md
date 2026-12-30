# Uddol

Uddol (উড়াল) is a Bangladesh-focused travel platform: a **Next.js 16** App
Router frontend in front of a **FastAPI** gateway for flight search, agency and
individual accounts, and sample Stays, Holidays, Umrah and Visa inventory. The
visual direction is "paper & ink" — cream paper, deep pine ink, a marigold
accent and editorial serif headings — developed from a study of regional travel
sites but with its own identity, copy and code.

> **Current state — read this first.** The default mode (`FLYBOOKING_MODE=mock`)
> is a complete, clickable demo built on Uddol-owned sample data. Search, fares,
> the four-step booking flow, payment, PNR, accounts and travellers all work
> against in-process stores; **no real money moves and no real ticket is
> issued**. Live mode proxies only the provider's agency registration + OTP
> verification (plus optional login/forgot/reset when upstream paths are
> configured); every other live surface answers `501 CAPABILITY_UNAVAILABLE` or
> `401`, and live agency registration stays paused until the legal pages are
> finalised (`LEGAL_PAGES_FINAL`, PH-01). Copy, legal text, offers and imagery
> are drafts/placeholders and the brand name is a working title.

---

## What is in the box

| Area | What it does today |
|---|---|
| Flight search | One-way, round-trip and 2–3-leg multi-city over 255 airports, 330-day horizon, seeded deterministic inventory, facets, filters, sorting, pagination, fare calendar |
| Fares | Four branded families per itinerary (Saver/Smart/Flex/Premium Flex), rules, baggage, penalties, revalidation, student/Umrah fare types |
| Booking | Auth-gated four-step flow: travellers → add-ons → demo payment → confirmation with sample PNR and invoice; 30-minute hold |
| Accounts | Agency registration + OTP, individual signup, login (optional login OTP), social demo, forgot/reset password, session/logout/refresh, profile, bookings, saved travellers |
| Verticals | Stays (14), Holidays (10) + Umrah (4), Visa (10) with listing, filters and detail pages; visa inquiry form |
| Content | Home hero/widget, Offers board, Help centre, About, Contact, FAQ, Terms, Privacy, Cancellation |
| Platform | JSON envelope + error codes, request IDs, rate limits, OTP attempt guard, cache headers, CSP/security headers, CORS, key=value request logs with correlation IDs |

Architecture and decisions: [`docs/architecture/OVERVIEW.md`](docs/architecture/OVERVIEW.md)
· [`BACKEND.md`](docs/architecture/BACKEND.md) · [`DATA-MODEL.md`](docs/architecture/DATA-MODEL.md)
· [`FRONTEND.md`](docs/architecture/FRONTEND.md) · [ADRs](docs/architecture/adr/).

---

## Feature status matrix (mock vs live)

"Live" means `FLYBOOKING_MODE=live` — the provider gateway, not a claim that
real inventory exists. `GET /api/meta` advertises the capability set; the auth
screens read it to decide whether registration and login are open. The table
describes what the API actually does.

| Capability | Mock (`FLYBOOKING_MODE=mock`, default) | Live (`FLYBOOKING_MODE=live`) | Notes |
|---|---|---|---|
| Flight search, results, filters, sort, pagination | Works on seeded sample inventory | Same local sample engine; **not** provider search | `/api/meta` `search: true`; `sampleSearch` true only in mock |
| Multi-city search | Works (2–3 legs) | Same sample engine; `multiCity: false` in meta | Booking supports one leg only |
| Fare calendar | Works (sample, ≤ 62 days) | Local endpoint still answers sample data; `calendar: false` in meta | |
| Fare families, rules, revalidate | Works | Local sample engine; `fareRules: false` in meta | `source: "mock"` |
| Booking draft → passengers → add-ons → payment → PNR | Works, in memory, 30-min hold, demo payment | `401 AUTH_REQUIRED` | No provider booking/payment adapter |
| Accounts: agency register + OTP | Works; OTP `1234` | Proxied to provider; gated by PH-01 (`503 REGISTRATION_LEGAL_PENDING` until `LEGAL_PAGES_FINAL=true`) | The only live write path |
| Accounts: login | Works; optional 2FA (`MOCK_LOGIN_OTP=true`) | Proxied **only** if `FLYBOOKING_LOGIN_PATH` is set, else `501`; provider payload not normalised | |
| Accounts: forgot / reset password | Works; reset link shown in page | Proxied if `FLYBOOKING_FORGOT_PATH` / `FLYBOOKING_RESET_PATH` set, else `501` | |
| Accounts: individual signup, OTP resend, login OTP, social, refresh | Works (demo) | `501 CAPABILITY_UNAVAILABLE` | `individualSignup`, `twoFactor`, `social` false in meta |
| Session, logout, account profile/bookings/travellers | Works; mock bearer validated server-side | `401 AUTH_REQUIRED` — provider token introspection is not implemented | |
| Stays / Tours / Umrah / Visa listings + details | Sample inventory | Same sample inventory | Not bookable; hotel/tour CTAs disabled |
| Visa inquiry | Sample receipt, stored in memory (cap 500) | Same | No submission to any embassy/partner |
| Offers, Help, About, Contact, FAQ, legal pages | Static content | Same | Copy and legal text are drafts |
| Catalog master (airports, cities, countries, geo, snapshot) | 255 airports, 236 cities, 75 countries, 72 BD geo entries | Same | Reference data; prices are not real |
| Health, meta | `200` | `200`; mock mode refused when `ENVIRONMENT=production` | `/docs` disabled in production |

---

## Quick start

Requirements: **Node 26** (`.nvmrc`), **npm 11**, **Python 3.14**
(`.python-version`), **uv 0.12.x**, GNU make (optional, wraps the commands).
Development ports: Next.js on `127.0.0.1:3200`, FastAPI on `127.0.0.1:8000`.

```bash
make install                              # uv sync --frozen + npm ci
cp backend/.env.example backend/.env      # FLYBOOKING_MODE=mock by default
cp .env.example .env.local                # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
make api-mock                             # terminal 1 — FastAPI :8000
make dev                                  # terminal 2 — Next.js :3200
```

Open <http://localhost:3200>. In mock mode the OTP is `1234` (signup, resend,
and the optional login step); any valid agency or individual form creates an
in-memory account you can sign in with afterwards. The forgot-password flow
shows its reset link on the page.

Manual equivalent:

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

- API docs (development only): <http://localhost:8000/docs> · health:
  `GET /api/health` · capabilities: `GET /api/meta`
- `make help` lists every target.

### Going live (provider mode)

Live mode is off by default so local work never touches the provider. Set
`FLYBOOKING_MODE=live` in `backend/.env` (or the deployment environment) and
restart. Only `POST /api/auth/register` and `POST /api/auth/verify-otp` are
proxied by default; `login`, `forgot-password` and `reset-password` proxy only
when their `FLYBOOKING_*_PATH` values are supplied and otherwise answer `501`.
The remaining surfaces are mock-only. `FLYBOOKING_MODE=mock` is refused when
`ENVIRONMENT=production`. Production topology, env contract and a Caddy
example are in [`DEPLOYMENT.md`](DEPLOYMENT.md).

---

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>React client components"] -->|"/api/*"| P["Caddy (prod)<br/>TLS · /api/* → api:8000<br/>else → web:3000"]
  P --> API["FastAPI gateway<br/>single uvicorn worker :8000"]
  P --> WEB["Next.js 16 :3000<br/>RSC + client components"]
  WEB -->|"SSR fetch · API_INTERNAL_URL"| API
  API -->|"live"| FB["flybookingbd / FarhanTrip API"]
  API -->|"mock (default)"| MOCK["in-process MockProvider<br/>+ sample engine + stores"]
```

- **Dev:** the browser calls FastAPI directly on `:8000`; Next dev runs on
  `:3200`.
- **Production:** one public HTTPS origin behind Caddy; `/api/*` → FastAPI,
  everything else → Next.js; private ports; SSR fetches go over the compose
  network via `API_INTERNAL_URL=http://api:8000`.
- **One gateway:** only FastAPI talks to the provider; the browser never sees
  provider URLs or credentials.
- **One envelope:** every Uddol response is `{status, status_code, message,
  data?, error_code?, request_id?, retry_after?}`; failures carry a stable
  code and a correlation ID.
- **One worker:** search sessions, bookings, accounts, tokens, OTP caps and
  rate limits are in process memory. Do not add `--workers` or replicas before
  moving that state to Redis/Postgres — see
  [`docs/architecture/OVERVIEW.md`](docs/architecture/OVERVIEW.md) §8.

Full detail: [OVERVIEW](docs/architecture/OVERVIEW.md) (context, flows, module
map, config matrix, deployment, scaling) · [BACKEND](docs/architecture/BACKEND.md)
(layering, endpoints, errors, limits, stores, testing) ·
[DATA-MODEL](docs/architecture/DATA-MODEL.md) (entities, booking state machine,
storage keys) · [FRONTEND](docs/architecture/FRONTEND.md) (route map, client
state, components) · [ADRs 0001–0006](docs/architecture/adr/).

---

## Repository layout

```text
uddol/
├── src/
│   ├── app/                    Next.js App Router: (site) pages, auth pages,
│   │                           error/not-found, sitemap/robots/manifest
│   ├── components/             home, search, flights, booking, auth, account,
│   │                           content, verticals, shared chrome
│   ├── content/                site.ts, home.ts, pages.ts, seo.ts — swappable copy
│   └── lib/                    api, server-api, types, search-query, selection,
│                               session, format, seo, schema, bd-geo
├── backend/
│   ├── app/                    config, main, routers/, flights_engine,
│   │                           catalog(+_data), vertical/content data,
│   │                           booking/account stores, mock provider, guard,
│   │                           ratelimit, upstream, deps, responses, schemas, net
│   ├── tests/                  pytest suite (327 tests on the last run)
│   ├── pyproject.toml, uv.lock locked Python 3.14 environment
│   └── .env.example
├── e2e/                        Playwright specs + support mocks, E2E_REPORT.md
├── docs/                       architecture, api, design, implementation,
│                               requirements, security, qa, testing, audits
├── scripts/                    verify.sh (local gate), repo-hygiene.sh
├── .github/workflows/ci.yml    hygiene, backend, frontend, e2e jobs
├── Dockerfile.api · Dockerfile.web · compose.yaml
├── Makefile · playwright.config.ts · next.config.ts · eslint.config.mjs
├── DEPLOYMENT.md · PROJECT_BRIEF.md · THIRD_PARTY_NOTICES.md
└── Makefile targets: install api api-mock dev lint format typecheck test
    test-e2e build verify verify-e2e check clean
```

---

## Documentation index

| Document | What it covers |
|---|---|
| [docs/architecture/OVERVIEW.md](docs/architecture/OVERVIEW.md) | System context, components, request/data flows, route and module map, configuration matrix, deployment topology, scaling limits, PH-01 |
| [docs/architecture/BACKEND.md](docs/architecture/BACKEND.md) | FastAPI layering, endpoint groups, envelope and error codes, auth dependency, rate limits, cache headers, stores and sweepers, mock vs live, testing |
| [docs/architecture/DATA-MODEL.md](docs/architecture/DATA-MODEL.md) | Entities and relationships, search/fare/booking models, booking state machine, browser storage keys, invariants, sample-data honesty |
| [docs/architecture/FRONTEND.md](docs/architecture/FRONTEND.md) | Frontend stack, route map, RSC/client boundaries, state and storage, component inventory |
| [docs/architecture/adr/](docs/architecture/adr/) | Six ADRs: Next.js App Router, gateway + dual mode, envelope/error contract, in-memory stores, design system, PH-01 |
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | Requirements register, separated by mock vs live delivery |
| [docs/TRACEABILITY.md](docs/TRACEABILITY.md) | Requirement → implementation → test → evidence matrix |
| [docs/implementation/PARITY-IMPLEMENTATION.md](docs/implementation/PARITY-IMPLEMENTATION.md) | Parity report: 49 paths / 56 operations, data counts, environment flags, verification, honest gaps |
| [docs/api/README.md](docs/api/README.md) | API developer reference (index of endpoints, examples, auth notes) |
| [docs/api/endpoints.md](docs/api/endpoints.md) · [examples.md](docs/api/examples.md) · [openapi.json](docs/api/openapi.json) | Endpoint reference, curl walkthroughs, committed OpenAPI snapshot |
| [docs/api/flybookingbd-auth.md](docs/api/flybookingbd-auth.md) | Captured provider auth contract behind the gateway |
| [docs/design/DESIGN-SYSTEM.md](docs/design/DESIGN-SYSTEM.md) | Paper & ink tokens, type, components, honesty labels, accessibility |
| [docs/SECURITY.md](docs/SECURITY.md) · [docs/security/](docs/security/README.md) | Controls and accepted risks; threat model, OWASP checklist, dependency and secret reviews |
| [docs/TESTING.md](docs/TESTING.md) · [docs/qa/TEST-STRATEGY.md](docs/qa/TEST-STRATEGY.md) | How to run and extend the automated gates; QA strategy and coverage |
| [e2e/E2E_REPORT.md](e2e/E2E_REPORT.md) | Playwright run record, spec map, app bug found during E2E |
| [docs/reverse-engineering/17-fastapi-parity-contract.md](docs/reverse-engineering/17-fastapi-parity-contract.md) | The contract the mock implementation follows; `00-PARITY-MATRIX.md` is its parent synthesis |
| [docs/research/SYNTHESIS.md](docs/research/SYNTHESIS.md) | Cross-site research synthesis and patterns adopted/rejected |
| [docs/audit/README.md](docs/audit/README.md) | Quality-pass protocol and audit wave reports |
| [docs/understanding/00-MASTER-GUIDE.md](docs/understanding/00-MASTER-GUIDE.md) | Onboarding guide to the codebase and earlier audits |
| [DEPLOYMENT.md](DEPLOYMENT.md) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) · [PROJECT_BRIEF.md](PROJECT_BRIEF.md) | Production topology and release checklist; font/runtime licences; original brief |

---

## Configuration

### Frontend (`.env.local`; build args in production)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | dev `http://localhost:8000`; prod build `""` | Browser API base, inlined at build time. Empty in production means same-origin `/api/*` behind the proxy. Also widens CSP `connect-src` when absolute. |
| `NEXT_PUBLIC_SITE_URL` | unset | Public origin for canonical/OG/sitemap and the indexing gate. Indexable only on a production build with an `https://` value; otherwise `noindex` + `X-Robots-Tag` and no sitemap entries. HSTS is only emitted when `https://`. |
| `API_INTERNAL_URL` | absolute `NEXT_PUBLIC_API_BASE_URL`, then dev `http://127.0.0.1:8000` | Server-side origin for SSR fetches (compose: `http://api:8000`). Never exposed to the browser. In production with neither set, SSR pages show a clear configuration error. |
| `NEXT_TELEMETRY_DISABLED` | unset | `1` in CI/Docker. |

### Backend (`backend/.env`; process environment in production)

Defaults live in `backend/app/config.py`; `backend/.env.example` mirrors them.
The full matrix is in [OVERVIEW §6](docs/architecture/OVERVIEW.md#6-configuration-matrix).

| Variable | Default | Purpose |
|---|---|---|
| `ENVIRONMENT` | `development` | `production`/`prod` disables `/docs`, `/redoc`, `/openapi.json`, hides mode from `/api/health`, and refuses mock mode. |
| `FLYBOOKING_MODE` | `mock` | `mock` = in-process provider; `live` = proxy configured provider paths. |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | Provider base (HTTPS, server-side only). |
| `FLYBOOKING_TIMEOUT_S` / `FLYBOOKING_CONNECT_TIMEOUT_S` | `20` / `5` | httpx read and connect timeouts. |
| `FLYBOOKING_REGISTER_PATH` / `FLYBOOKING_VERIFY_OTP_PATH` | `/register` / `/register/register_otp_verify` | Upstream paths for the two wired auth calls. |
| `FLYBOOKING_LOGIN_PATH` / `_FORGOT_PATH` / `_RESET_PATH` | empty | Empty ⇒ the corresponding live route answers `501 CAPABILITY_UNAVAILABLE`. |
| `MOCK_LOGIN_OTP` | `false` | Adds the login-OTP (2FA) step in mock mode; code `1234`. |
| `LEGAL_PAGES_FINAL` | `false` | PH-01: live agency registration returns `503 REGISTRATION_LEGAL_PENDING` until `true`; mock is unaffected. |
| `FRONTEND_ORIGINS` | `http://localhost:3200,http://127.0.0.1:3200` | Exact CORS allow-list (no wildcards; credentials disabled). Production: the public origin. |
| `TRUSTED_PROXIES` | empty | Comma-separated proxy IPs/CIDRs allowed to supply `X-Forwarded-For` (right-most entry is used). |
| `RATE_LIMIT_ENABLED` | `true` | Master switch for sliding-window limits. |
| `RL_*` (8 variables) | see `config.py` / `.env.example` | Per-IP and per-email budgets: register 5 IP/3 email per hour, verify 20 IP/10 min + 10 email/h, login 10/15 min, forgot 5 IP/3 email per hour. Non-auth budgets (search, calendar, fares, bookings, payment, visa inquiry) are fixed in `ratelimit.py`. |
| `OTP_MAX_ATTEMPTS` / `OTP_GUARD_TTL_S` / `OTP_GUARD_MAX_ENTRIES` | `5` / `900` / `5000` | Cumulative wrong-OTP cap per email (in-process). |
| `LOG_LEVEL` / `APP_NAME` | `INFO` / `Uddol API` | Logging and display name. |

---

## Testing and verification

```bash
make test            # backend pytest
make lint            # ruff check + format check, eslint
make typecheck       # next typegen + tsc --noEmit
make build           # Next production build
make test-e2e        # Playwright (needs mock API :8000 + web :3200)
make check           # lint + typecheck + test
make verify          # scripts/verify.sh: ruff + pytest + typecheck + eslint + build
make verify-e2e      # verify + Playwright (build auto-skipped while :3200 is served)
```

**Last verified results (2026-12-31, this tree, mock mode):**

| Check | Result |
|---|---|
| `cd backend && uv run --frozen pytest` | **328 passed** (fresh run after the final test additions; 4.8 s) |
| `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium E2E_BASE_URL=http://127.0.0.1:3200 npx playwright test` | **57 passed** (25.7 s, fresh run) across 14 specs |
| `npm run typecheck` (`next typegen && tsc --noEmit`) | passed |
| `npm run lint` (ESLint) | passed |
| `npm run build` (Next.js 16 production build) | succeeded (build artefact present; verified in the parity report) |
| `uv run --frozen ruff check .` / `ruff format --check .` | clean; 47 files formatted |
| `GET /openapi.json` | 49 paths / 56 operations |

Tests never call the provider: `backend/tests/helpers.py` builds explicit
`Settings` and uses `httpx.MockTransport` for live-branch tests. Playwright
specs run against the local mock API and intercept network-dependent states
with `page.route`; see [`e2e/E2E_REPORT.md`](e2e/E2E_REPORT.md) and
[`docs/TESTING.md`](docs/TESTING.md). CI (`.github/workflows/ci.yml`) runs
hygiene, backend, frontend and e2e jobs — it has not been executed from this
environment (no GitHub remote is configured).

---

## Legal, ethical and security notes

- **PH-01 legal gate.** Live agency registration collects NID/passport data.
  It is paused by default with `503 REGISTRATION_LEGAL_PENDING` until the
  Terms, Privacy and Cancellation pages have had legal review and
  `LEGAL_PAGES_FINAL=true` is set in the API environment. Mock mode is
  unaffected. `/api/meta` reports `registrationOpen`. See
  [ADR 0006](docs/architecture/adr/0006-legal-registration-gate-ph01.md).
- **No fake claims.** Sample fares, prices, ratings, reviews, licences, offers
  and contact details are labelled; unconnected actions are disabled with a
  reason; `proofs` in the site content stays empty until verifiable licences
  exist. Do not add fabricated testimonials, licence numbers or provider
  partnerships to the copy.
- **Do not enter real identity data into the demo.** The mock signup form keeps
  the NID/passport fields for shape parity; values are held in memory only,
  but use invented details. The visa inquiry form stores name/email/mobile in
  an in-memory map (cap 500) and is not a real application.
- **Sessions.** The bearer token and display profile live in browser storage
  (`localStorage` for "remember me", `sessionStorage` otherwise). Mock tokens
  are validated server-side; live provider token introspection is not
  implemented, so authenticated routes return `401` in live mode. This is an
  accepted risk for the demo, not a production session design — see
  [docs/SECURITY.md](docs/SECURITY.md).
- **Abuse controls are in-process.** Rate limits and OTP attempt caps reset on
  restart and are per worker; run one API worker.
- **Security headers.** `next.config.ts` sets CSP (pragmatic `'unsafe-inline'`
  for Next.js, no nonce), `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options: DENY`, COOP, Permissions-Policy and conditional HSTS. The
  reverse proxy should add HSTS for `/api/*` and strip `Server`/`X-Powered-By`.
  Uvicorn is always launched with `--no-proxy-headers --no-server-header`.
- **Legal pages are drafts.** Have the client's counsel review Terms, Privacy
  and Cancellation before enabling the gate or launch.
- **No project licence yet.** Third-party font and dependency notices are in
  [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md); a project `LICENSE` is a
  client decision.

---

## What this build does not do

- **Not a live booking service.** Search, fares, calendar, bookings, payments
  and PNRs are generated sample data (`sampleData: true`); no PSP, airline or
  ticketing system is called. `ticketNumbers` and `baggage` in a confirmation
  are empty arrays.
- **Not all of the provider contract.** Live mode covers registration + OTP
  verification (and optional login/forgot/reset proxies). Real inventory,
  calendar, fare rules, booking, payment, provider account, token
  introspection, individual signup, 2FA/social exchange and uploads await
  provider contracts and credentials.
- **Booking shape limits.** Multi-city search works, but `POST /api/bookings`
  accepts one leg and rejects more; a round trip is booked as outbound plus an
  optional `returnItineraryId`; the payment response is `{payment, booking}`;
  booking states `AWAITING_PAYMENT` and `FAILED` are reserved but unreachable.
- **Verticals are previews.** Hotels, tours/Umrah and visa products are sample
  inventory; hotel and tour enquiry are disabled and a visa inquiry returns a
  sample reference only. There is no `/api/umrah` route — Umrah is a flight
  fare type and `GET /api/tours?category=umrah`.
- **State is process-local.** Restarting the API clears sessions, accounts,
  bookings, holds, OTP caps and rate limits. One uvicorn worker, one API
  replica; the migration path to Redis/Postgres is in
  [OVERVIEW §8](docs/architecture/OVERVIEW.md#8-known-scaling-limits-and-migration-path).
- **Placeholder content and media.** Copy, legal text, contact details,
  offers, imagery and the brand name are placeholders — keep honesty stamps
  accurate as copy is refreshed. The build downloads Instrument Serif and
  Manrope from Google Fonts (Noto Sans Bengali is local), so offline builds
  need those two moved to `next/font/local`.
- **No production load claims.** Nothing here has been load-tested; the
  in-memory design and single worker are the first constraints.

---

## Troubleshooting

- **`EADDRINUSE` on 3200 / 8000** — a server is already running; check with
  `ss -ltnp | grep -E ':(3200|8000)'`.
- **"Couldn't reach the server"** — verify `curl http://127.0.0.1:8000/api/health`
  and that `.env.local` points `NEXT_PUBLIC_API_BASE_URL` at it.
- **Signup reached the real provider** — `backend/.env` has
  `FLYBOOKING_MODE=live`; remove it or use `make api-mock`.
- **Live signup returns `503 REGISTRATION_LEGAL_PENDING`** — expected while
  `LEGAL_PAGES_FINAL=false`; set it only after legal review.
- **Login asks for a code** — `MOCK_LOGIN_OTP=true`; the demo code is `1234`.
- **SSR pages show a configuration error** — production needs
  `API_INTERNAL_URL` (and `NEXT_PUBLIC_SITE_URL` for indexing); see
  [DEPLOYMENT.md](DEPLOYMENT.md).
- **Playwright cannot find a browser** — `npx playwright install chromium` or
  set `PLAYWRIGHT_CHROMIUM_PATH`.
- **`next build` fails fetching fonts** — the build host needs outbound HTTPS
  to Google Fonts, or migrate the two Google fonts to `next/font/local`.
- **Tailwind scanning research captures** — `docs/` holds large third-party
  HTML/JS captures; `src/app/globals.css` excludes it with
  `@source not "../../docs";`. Keep new capture directories out of the scan and
  gitignored.

## Licence

No project-wide licence has been chosen yet. Third-party components and fonts
are listed in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
