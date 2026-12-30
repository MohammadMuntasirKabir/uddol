# 07 — Test architecture, coverage and how to run the suites

## Purpose

Map how Uddol is tested: the pytest harness and upstream isolation, what each backend module
covers, how Playwright intercepts the API and what each spec asserts, CI gates, and coverage or
reliability gaps. Static reading only — no test, build, server or install was run; counts come
from source.

## How it works (with evidence)

**Backend harness.** `backend/pyproject.toml:23-31` sets `pythonpath = ["."]`,
`testpaths = ["tests"]`, `addopts = "-q"` and `filterwarnings = ["error", …]` (one Starlette/httpx
ignore). Dev deps are pytest + ruff only (`:14-18`); Python is pinned to 3.14 (`.python-version`)
with `backend/uv.lock` present. There is no `conftest.py` or `tests/__init__.py`; tests use
`from helpers import …`, relying on pytest's default prepend import mode adding `tests/` to
`sys.path`. `backend/tests/helpers.py:40-43` builds `Settings(_env_file=None, …)` defaulting to
`flybooking_mode="mock"`, `environment="test"`, `rate_limit_enabled=False`; `mock_client()` wraps
`create_app(settings)` in `TestClient` (`:46-47`). `live_client(handler)` forces live mode, the
real API base and empty login path, injects `httpx.MockTransport(record)` and returns recorded
requests (`:50-66`). The seam is `create_app(settings, transport)` (`backend/app/main.py:247-249`),
passed to `FlyBookingClient` (`backend/app/upstream.py:55-65`), so live-mode tests run the real
client and envelope logic without sockets. Mock tests use the in-memory `MockProvider`.

**Backend modules.**

- `test_api.py` (53 functions, ~70 cases): (1) live contract — register/verify-otp exact URL,
  headers and JSON, mobile/email normalisation, timeout→504, connect→502, redirect→502 with
  `Location` stripped, HTML/malformed 200→502, error-with-`status:true`→502, envelope
  passthrough with `request_id` (`:24-171`, `:251-283`); (2) validation/envelopes — unknown
  fields, password/blank/control chars, zip/mobile/title, login 501 vs proxied, forgot-password
  501 (`:173-340`); (3) mock flow — register→wrong OTP 400→right OTP 200→duplicate 409→login
  401/200, no plaintext secrets stored, TTL and token/user caps (`:342-444`); (4) meta/health/
  cache headers, docs gating, request-ID echo/auto, 404/405 envelopes + CORS, unhandled-exception
  500 with log redaction, 413 >64 KiB, 415 content type, preflight (`:446-657`); (5) rate limits
  and OTP guard — 429 + `retry_after`, email quota after validation only, XFF ignored without
  trusted proxies, cumulative OTP attempts across resend, transport failure not consuming an
  attempt, single-flight coalescing two concurrent ASGI requests into one upstream call
  (`:659-839`); (6) catalog endpoints — airport search, airlines, deterministic sorted search,
  round-trip leg, 422 envelopes (`:841-964`).
- `test_catalog.py` (14 functions, 27 cases): pure `search_flights` with frozen `today=2027-01-10`
  — fare families/refundability, breakdown arithmetic, determinism, round-trip pairing,
  Dhaka-date rules and 330-day horizon, traveller bounds, code/cabin/trip-type validation, all 650
  airport pairs (unique flight numbers, UTC arrival>departure, duration = elapsed and ≥ distance
  lower bound, ≤1 stop and ≤1.35× detour), London DST via `zoneinfo`, HTTP 422 path.
- `test_config.py` (13 functions, 38 cases): default mock via `monkeypatch.delenv`, literal mode
  validation, numeric bounds, relative-path SSRF guards, https-only base, origins/trusted proxies,
  normalisation.
- `test_guard.py` (8): `AttemptGuard` keys, cumulative attempts, clear, TTL expiry,
  sweep/max-entries, lock cleanup; `SingleFlight` coalescing.
- `test_ratelimit.py` (12 functions, 19 cases): window/retry-after, recovery, sweep, `max_keys`,
  JSON content-type parsing, `rate_rules` for four auth routes, client-IP resolution (XFF only via
  trusted proxy, IPv4/IPv6 /64).
- `test_upstream.py` (8 functions, 19 cases): `normalise_response` matrix (2xx envelopes,
  non-envelope 2xx→502, redirects, 4xx/5xx passthrough, status/HTTP mismatch, non-JSON errors).

**E2E mechanics.** `playwright.config.ts:3-37`: `baseURL = E2E_BASE_URL ?? http://localhost:3200`,
one `chromium` project (`Desktop Chrome`, 1440×900), 45 s test timeout, 8 s expect, 10 s action,
20 s navigation, `fullyParallel`, 2 workers, CI-only retries=1/`forbidOnly`, `trace:
on-first-retry`, `screenshot: only-on-failure`; **no `webServer`** — servers must already run
(`make test-e2e`; dev script binds `127.0.0.1:3200`, `package.json:6`). `PLAYWRIGHT_CHROMIUM_PATH`
selects a system browser and adds `--no-sandbox` (`:30-35`).

`e2e/support/mock-api.ts` registers `page.route("**/api/**")` (`:311-438`): OPTIONS→204 with CORS,
`GET /api/meta`, `GET /api/catalog/airports?q=`, `GET /api/flights/search`, POST
`register|verify-otp|login|forgot-password`, unknown→404 envelope. `Reply` supports
status/json/body/contentType/headers/abort/delayMs (`:57-65`). Fixtures: 6 airports (`:93-100`),
4 outbound + 2 return flights encoding sort/filter expectations (`:132-234`), and `resultsFor(url)`
echoing the query with `sampleData: true` (`:267-295`). `SEARCH_PATH`/`ROUND_TRIP_PATH` hardcode
`depart=2027-03-10` (`:109-113`). `collectApiRequests` records browser request events only
(`:440-446`). Since `flights/search/page.tsx` is `force-dynamic` and server-fetches on first load
(`src/app/(site)/flights/search/page.tsx:15-29`), route mocks cannot answer SSR; `page-helpers.ts:
8-15` edits the date and resubmits so the refetch is client-side and interceptable.

**Specs.** auth (8): empty-submit client validation with zero POSTs; wrong→right OTP; signup
honesty when login unavailable; login/forgot disabled states; remember-me localStorage vs
sessionStorage, reload persistence, sign-out clearing; login 429 Retry-After with no session.
home-search (5): one-way via comboboxes + refine; round trip both legs; multi-city inline alert
stays on `/`; sort/filter URL round-trip across reload; 390 px overflow. booking (5): summary,
disabled payment, back link; four tampered `sessionStorage` payloads via `addInitScript` render
empty state with no `pageerror`. results-states (4): 500 retry recovery, aborted request friendly
copy without dev-host leakage, invalid params make no browser `/api/flights/search` call,
zero-results state. a11y-smoke (5): skip link first tab stop, combobox arrow-key selection, Escape
closes dialogs (desktop + mobile 390), mobile menu Escape, no horizontal overflow. meta (1):
`request` fixture checks robots/sitemap/manifest/OG content types and bodies; any 404 runtime-skips
the test (`meta.spec.ts:26-31`). Total = 28 tests.

**CI.** `.github/workflows/ci.yml` runs on push to `main`, PRs and dispatch with cancel-in-progress
concurrency. `backend` (≤10 min): uv 0.12.9, Python 3.14, `uv sync --frozen`, `ruff check`,
`ruff format --check`, `pytest` with `FLYBOOKING_MODE=mock`, `ENVIRONMENT=test`,
`RATE_LIMIT_ENABLED=false` (`:21-57`). `frontend` (≤15 min): Node 26 (`.nvmrc`), `npm ci`,
typecheck, lint, `next build` with `NEXT_PUBLIC_API_BASE_URL=""` and `NEXT_PUBLIC_SITE_URL` unset
so builds stay noindex (`:59-87`). `e2e` (≤20 min, needs both): starts uvicorn on `127.0.0.1:8000`
(mock mode) and `npm run dev`, installs Chromium `--with-deps`, waits up to 60×2 s on
`/api/health` and `/`, runs `npm run test:e2e` with both URLs on `127.0.0.1` (`:89-161`), uploading
only `playwright-report/` on failure.

## Key facts / invariants

- No suite can reach the live provider: mock is the default (`config.py:26`), tests set Settings
  explicitly, the only live path uses `MockTransport`, and E2E route-mocks all browser API traffic
  while SSR uses local mock-mode uvicorn (CI `:94-98`, `:129-153`).
- Production test seams: `create_app(settings, transport)` (`main.py:247-249`),
  `Settings(_env_file=None)`, `MockProvider(otp_ttl_s, token_ttl_s, max_tokens, max_users)`
  (`test_api.py:408,431`), guard/limiter/single-flight constructor bounds, `ENVIRONMENT=test` (only
  "not production"), `RATE_LIMIT_ENABLED=false`.
- Envelope invariants asserted throughout: `{status, status_code, message, request_id}`,
  `X-Request-Id` echo (`^[A-Za-z0-9-]{8,64}$`, `main.py:29,94-95`), no upstream `Location` leak,
  `Cache-Control: no-store` on errors/posts, `public, max-age=300` on GET catalogs.
- Mock in production is refused (`main.py:250-252`); docs 404 in production; mock `/api/meta` has
  `loginAvailable: true, resetAvailable: false` (`main.py:371-375`).
- Counts: 108 backend functions (≈180 parametrised cases) in six modules; 28 Playwright tests in
  six specs; no other test layers.
- Rate limiting defaults on (`config.py:42`); tests/CI disable it except when exercising 429s.
  Limiter/guard/mock state is per-process, fresh per `create_app()`.

## Gaps, risks, inconsistencies

- **CI has never run** (README.md:186-187; `git remote -v` empty). Every gate — `uv sync --frozen`,
  `npm ci`, readiness loop, browser install — is unverified.
- **Artifacts:** CI uploads only `playwright-report/` (`ci.yml:155-161`); traces/screenshots land
  in `test-results/` (`playwright.config.ts:9,20-22`), so `trace: on-first-retry` evidence is lost.
- **E2E runs `next dev`, not production build.** Prod CSP (no `'unsafe-eval'`/`ws:`),
  `next.config.ts:24,28`, HSTS, `next start` are untested. Dev cold compile races the 20 s
  navigation timeout; the probe only warms `/`, not `/flights/search`.
- **No `webServer`**: local `npm run test:e2e`/`make test-e2e` gives opaque connection errors
  unless both servers run; default `localhost` vs dev bind `127.0.0.1` can mismatch.
- **Date time-bomb:** fixed 2027-03-10/11 (`mock-api.ts:109-113`, `page-helpers.ts:8`,
  `booking.spec.ts:10`) become past dates after March 2027, failing search specs against
  server-side `dhaka_today()` validation.
- **Meta spec silently passes:** any 404 skips the whole test (`meta.spec.ts:26-31`), so partial
  or regressed metadata ships green; it also bypasses `mockApi`.
- **Mock drift:** hand-written DTO dupes (`mock-api.ts:10-55`) with 6 airports vs backend 20+
  (`test_api.py:855-865`), 4/2 flights vs 10/8 in mock mode, and `resetAvailable: true` vs backend
  `false` (`test_api.py:456-457`). No contract test, so backend shape changes break production
  while E2E stays green.
- **`collectApiRequests` sees browser requests only** (`mock-api.ts:440-446`); "no API request"
  assertions (`results-states.spec.ts:65-66`, `auth.spec.ts:87`) miss SSR fetches.
- **Backend coverage holes:** no HTTP-level login 429 (rule exists), no disallowed-Origin CORS
  assertion, no end-to-end trusted-proxy rate-limit case, no invalid `X-Request-Id` case, no
  413/415 on other routes, no coverage measurement or Python type-check.
- **E2E coverage holes:** Chromium desktop only plus 390 px in two describes; no Firefox/WebKit,
  no axe scan (a11y is keyboard-only), no signup 429, no loading/skeleton/timeout states, no
  account/offers/stays/holidays/visa flows.
- **Flakiness/parallelism:** TTL tests sleep 0.01–0.06 s (`test_guard.py:48,58`;
  `test_api.py:411,424`); single-flight timing is clock-based. E2E runs `fullyParallel`, 2 workers;
  auth is route-mocked, but any spec hitting the shared mock-mode backend would race process-global
  state. CI `retries: 1` can mask flakes. Local `make api-mock` leaves rate limiting on, unlike CI.
- **Harness coupling:** `from helpers import …` breaks if `tests/__init__.py` or a different
  `importmode` appears; `test_default_mode_is_mock` deletes only `FLYBOOKING_MODE`, leaving other
  ambient env vars readable.

## Open questions

- Are metadata routes implemented now? If so, the `meta.spec.ts` skip should become a hard fail.
- Should E2E run against `next build && next start` and upload `test-results/` with the report?
- Are fixed 2027-03 dates acceptable, or should fixtures derive from Dhaka "today"?
- Is a remote planned so CI runs before wave 3 closes?
- Should backend coverage/type-checking and a mock-vs-FastAPI contract test be added?
- Is 501 the intended only forgot-password outcome to test?

## Files read

- `backend/tests/helpers.py`, `test_api.py`, `test_catalog.py`, `test_config.py`, `test_guard.py`,
  `test_ratelimit.py`, `test_upstream.py`; `backend/pyproject.toml`, `backend/app/main.py`,
  `backend/app/config.py`, `backend/app/upstream.py`; `backend/uv.lock` (presence),
  `.python-version`, `.nvmrc`
- `e2e/support/mock-api.ts`, `e2e/support/page-helpers.ts`, `e2e/*.spec.ts`
- `playwright.config.ts`, `package.json`, `Makefile`, `.pre-commit-config.yaml`,
  `.github/workflows/ci.yml`, `README.md`, `next.config.ts`, `src/lib/api.ts`,
  `src/app/(site)/flights/search/page.tsx`
