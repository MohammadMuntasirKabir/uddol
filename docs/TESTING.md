# Uddol — Testing Guide

> How to run and extend the automated gates and manual checks for this repository.
> Companion documents: [`docs/REQUIREMENTS.md`](REQUIREMENTS.md),
> [`docs/TRACEABILITY.md`](TRACEABILITY.md), [`docs/qa/TEST-STRATEGY.md`](qa/TEST-STRATEGY.md).
>
> **Snapshot (2026-12-31):** backend `pytest` **328 passed**; Playwright **57 tests across 14
> specs** (fresh final run; `e2e/E2E_REPORT.md` and
> `docs/implementation/PARITY-IMPLEMENTATION.md` §6). Other agents may be adding tests
> concurrently — always trust a fresh collection/run over this number.

## 1. Prerequisites

| Tool | Version | Source |
|---|---|---|
| Node.js | 26.x | `.nvmrc` (`nvm use`) |
| npm | 11.x | ships with Node 26 |
| Python | 3.14.x | `.python-version`, managed by `uv` |
| uv | 0.12.x (CI pins 0.12.9) | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| GNU make | optional | wraps common commands |
| Chromium | Playwright build, or system Chromium via `PLAYWRIGHT_CHROMIUM_PATH` | E2E only |

Dev ports: Next.js **3200**, FastAPI **8000**, both loopback in development. The build needs
outbound HTTPS to Google Fonts (Instrument Serif, Manrope); offline builds fail unless those
fonts are migrated to `next/font/local`.

## 2. Install and configure

```bash
make install                              # cd backend && uv sync --frozen ; npm ci
cp backend/.env.example backend/.env      # FLYBOOKING_MODE=mock default
cp .env.example .env.local                # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

Mock mode is the default. `FLYBOOKING_MODE=live` must be set explicitly and never used for
tests. `ENVIRONMENT=production` refuses mock mode by design.

## 3. Current test inventory

| Layer | Location | Count / content | Runtime (audit) |
|---|---|---|---|
| Backend tests (pytest) | `backend/tests/` (13 modules + `helpers.py`) | 191 test functions → **286 cases** with parametrisation | ~4.4 s |
| Frontend static gates | `npm run typecheck`, `npm run lint`, `npm run build` | No unit-test runner; TypeScript + ESLint + production build | build ~5 s locally (network needed) |
| E2E browser tests | `e2e/` (10 specs + `support/`) | **45 tests** | ~19 s with 2 workers |
| Manual/exploratory QA | `docs/reverse-engineering/21…28`, `qa-shots/` | Browser QA, crawl, security, SEO, performance reports | point-in-time |

Backend modules and focus:

| File | Tests | Focus |
|---|---|---|
| `backend/tests/test_api.py` | 57 | Live auth proxy contract (MockTransport), validation, mock auth, meta/health, cache headers, docs gating, envelopes/request IDs, body cap/content type/CORS, rate limits/OTP guard, single-flight, legacy catalog/search |
| `backend/tests/test_flights_sessions.py` | 14 | Search sessions, filters/sorts/paging, expiry/caps, multi-city, fares/rules/revalidate, calendar, legacy facade, facets |
| `backend/tests/test_catalog.py` | 14 | Deterministic sample engine, fare families, price breakdown, geography/DST, dates/horizon, HTTP search validation |
| `backend/tests/test_bookings.py` | 13 | Auth gate, draft pricing/idempotency, passengers/add-ons, payment/confirmation, cancel/expiry, round-trip, multi-city rejection |
| `backend/tests/test_auth_ext.py` | 15 | Individual signup, OTP resend, 2FA, forgot/reset, session/logout/refresh, social demo, live capability 501s, PH-01 legal gate, consent exclusion |
| `backend/tests/test_account.py` | 8 | Profile get/patch, phone persistence, account bookings, travellers isolation/bounds |
| `backend/tests/test_content_catalog.py` | 8 | Home/offers, cities/countries/detail/snapshot/geo, data integrity |
| `backend/tests/test_verticals.py` | 6 | Hotels/tours/visa listings, filters, detail 404s, visa inquiry |
| `backend/tests/test_error_codes.py` | 12 | Stable `error_code` mapping across statuses, CORS preflight, snapshot 304 |
| `backend/tests/test_config.py` | 13 | Settings defaults/validation (mode, paths, URL, origins, proxies, log level) |
| `backend/tests/test_ratelimit.py` | 15 | Limiter windows/recovery/sweeps/caps, content-type, route rules, client IP/trusted proxies |
| `backend/tests/test_guard.py` | 8 | OTP attempt guard TTL/cumulative/sweep/locks/single-flight |
| `backend/tests/test_upstream.py` | 8 | Provider response normalisation, redirects, non-JSON, error envelopes |

E2E specs:

| Spec | Tests | Focus |
|---|---|---|
| `e2e/home-search.spec.ts` | 6 | Round-trip default, one-way/fare type, multi-city, URL sort/filter persistence, airline strip, mobile overflow |
| `e2e/results-states.spec.ts` | 4 | 500/retry, aborted network, invalid params, zero results |
| `e2e/flight-fares.spec.ts` | 3 | Details drawer, fare families/rules/revalidate → booking gate, revalidation failure |
| `e2e/booking.spec.ts` | 3 | Auth gate redirect, fare → login → 4-step booking → confirmation → account, recovery state |
| `e2e/auth.spec.ts` | 12 | Signup validation/OTP, capability gating, individual signup, forgot→reset→login, remember/sign-out, login 429 |
| `e2e/account.spec.ts` | 1 | Profile edit, add/remove traveller (with confirm), bookings |
| `e2e/verticals.spec.ts` | 6 | Stays/holidays/umrah/visa lists, filters, details, disabled actions, visa inquiry |
| `e2e/content.spec.ts` | 3 | Help search/topics, FAQ accordion, offers board/type filter |
| `e2e/meta.spec.ts` | 2 | SEO metadata routes + real `/api/meta` capability/fareTypes contract |
| `e2e/a11y-smoke.spec.ts` | 5 | Skip link, combobox keyboard, travellers dialog Escape, mobile menu/sheet |

## 4. Running backend tests

```bash
cd backend
uv sync --frozen
uv run --frozen pytest                         # full suite, env from backend/.env (safe mock default)
uv run --frozen pytest tests/test_bookings.py  # one module
uv run --frozen pytest -k "payment or cancel"  # subset by keyword
uv run --frozen pytest -x -vv                  # stop on first failure, verbose
uv run --frozen pytest --collect-only          # list cases (286 at snapshot)
```

Notes:

- `backend/pyproject.toml` sets `addopts = "-q"` and `filterwarnings = ["error", …]`.
  Adding another CLI `-q` suppresses the summary line; run plain `pytest` or
  `uv run --frozen pytest -o addopts="" -q` when you need the “N passed” count.
- **No test calls the real provider.** Tests construct `Settings(_env_file=None, …)` through
  `backend/tests/helpers.py`: `make_settings()` defaults to `flybooking_mode="mock"`,
  `environment="test"`, `rate_limit_enabled=False`; `live_client(handler)` injects
  `httpx.MockTransport(handler)` via `create_app(settings, transport=…)` and records upstream
  requests for assertions. The live `flybooking_api_base` is still the real host string, but
  the transport intercepts it.
- CI additionally exports `FLYBOOKING_MODE=mock`, `ENVIRONMENT=test`,
  `RATE_LIMIT_ENABLED=false` as belt-and-braces; tests override settings explicitly.
- Do **not** set `FLYBOOKING_MODE=live` in a shell before pytest without the MockTransport
  fixture; no test should make a network call.
- Time-sensitive behaviour: tests use `future_day()` derived from `dhaka_today()` and
  `monkeypatch` for expiry/TTL; add new time tests the same way (do not hard-code dates).

### Lint and format

```bash
cd backend
uv run --frozen ruff check .
uv run --frozen ruff format --check .
uv run --frozen ruff format .          # only when intentionally reformatting
```

Ruff config: Python 3.14 target, line length 100, rules `E,F,I,B,UP,SIM` (`E501` ignored,
`B008` ignored in routers, `B011` ignored in tests).

## 5. Running frontend gates

```bash
npm ci
npm run typecheck     # next typegen && tsc --noEmit
npm run lint          # ESLint (ignores e2e/**, docs/**, test-results/**, playwright-report/**)
npm run build         # Next 16 production build (requires Google Fonts network)
```

CI builds with `NEXT_PUBLIC_API_BASE_URL=""` (same-origin `/api/*`) and deliberately leaves
`NEXT_PUBLIC_SITE_URL` unset so the build is non-indexable. Set
`NEXT_PUBLIC_SITE_URL=https://<domain>` only for a real deployment build. There is no
frontend unit-test framework (no Jest/Vitest); frontend logic is covered by E2E plus manual
QA.

Useful named checks (local or CI):

```bash
make check            # backend lint + frontend lint + typecheck + pytest
make lint             # ruff check + format check + eslint
make typecheck
make test
make build
```

## 6. Playwright E2E setup and commands

### 6.1 Server prerequisites

E2E tests are **not** self-starting; `playwright.config.ts` has no `webServer` block. Start
both servers first (or let CI do it):

```bash
cp backend/.env.example backend/.env   # once — mock defaults
cp .env.example .env.local             # once — API base http://localhost:8000
make api-mock   # terminal 1: FastAPI 127.0.0.1:8000, FLYBOOKING_MODE=mock
make dev        # terminal 2: Next.js 127.0.0.1:3200
```

Manual equivalent:

```bash
cd backend && FLYBOOKING_MODE=mock ENVIRONMENT=test RATE_LIMIT_ENABLED=false \
  uv run --frozen uvicorn app.main:app --host 127.0.0.1 --port 8000 \
  --no-proxy-headers --no-server-header
# terminal 2, repo root:
npm run dev
```

Why both are needed even though most browser calls are mocked: `/flights/search` renders its
first result on the server, and SSR pages (stays/holidays/visa details, offers initial load,
`meta.spec.ts` API checks) call the real local mock API. The E2E specs use
`e2e/support/mock-api.ts` (`page.route("**/api/**")`) for deterministic browser-side flows;
`refineSearchOnPage()` in `e2e/support/page-helpers.ts` changes the query via Edit search so
the refetch happens in the browser where the route mock can answer it.

Health checks before running:

```bash
curl -fsS http://127.0.0.1:8000/api/health
curl -fsS http://127.0.0.1:3200/
```

For E2E, prefer `RATE_LIMIT_ENABLED=false` in the API environment (CI does this) so login /
signup flows in parallel tests do not hit 429; the 429 path itself is mocked in
`e2e/auth.spec.ts`.

### 6.2 Browser install and fallback

```bash
npx playwright install chromium          # once (CI uses --with-deps chromium)
PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium npx playwright test   # fallback host Chromium
```

`playwright.config.ts` reads `PLAYWRIGHT_CHROMIUM_PATH` and passes it as
`launchOptions.executablePath` with `--no-sandbox --disable-dev-shm-usage`. Use this when the
cached Playwright browser revision differs from the installed `@playwright/test` version
(observed: Playwright 1.66.1 expected build 1260 while cache had 1259) or in sandboxed
environments.

### 6.3 Run commands

```bash
PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium E2E_BASE_URL=http://127.0.0.1:3200 \
  npx playwright test
npm run test:e2e                          # uses defaults / env
npm run test:e2e:headed                   # visible browser
npx playwright test e2e/booking.spec.ts   # one spec
npx playwright test -g "four-step booking"  # by title
npx playwright test --project=chromium --workers=1
npx playwright test --reporter=list
```

Configuration (`playwright.config.ts`):

- `testDir: ./e2e`, `outputDir: ./test-results`, single `chromium` project (Desktop Chrome,
  1440×900).
- `timeout: 45 s`, `expect.timeout: 8 s`, `actionTimeout: 10 s`, `navigationTimeout: 20 s`,
  `fullyParallel: true`, `workers: 2`.
- `retries: CI ? 1 : 0`; `forbidOnly` in CI; `trace: on-first-retry`, screenshot
  `only-on-failure`; reporters: `list` locally, `list` + HTML (`playwright-report/`,
  `open: never`) in CI.

Environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `E2E_BASE_URL` | `http://localhost:3200` | Base URL for `page.goto` and `request` fixtures |
| `PLAYWRIGHT_CHROMIUM_PATH` | unset (bundled browser) | Path to a system Chromium binary |
| `E2E_API_URL` | `http://127.0.0.1:8000` | API base used directly by `meta.spec.ts` |
| `CI` | unset | Enables retries, HTML report, `forbidOnly` |

### 6.4 What is mocked vs real

- Browser-side `/api/**` calls are intercepted by `mockApi(page)` using fixtures/builders in
  `e2e/support/parity-fixtures.ts` (airports, cities, countries, sessions, fares, rules,
  bookings, payments, account, hotels/tours/visa, offers, capabilities; `MOCK_OTP="1234"`,
  mock tokens, CORS `OPTIONS` handling).
- First SSR load of `/flights/search`, vertical detail pages, offers initial page and the
  `meta.spec.ts` metadata/API checks hit the **real local mock API**. If the API is down or
  in live mode, those tests fail or show unavailable capabilities.
- Mock-mode flows never contact flybookingbd. Keep it that way: never point E2E at a live
  API, and never send real personal data.

## 7. Test layout and naming conventions

```
backend/tests/
  helpers.py                    # Settings/client factories, SAMPLE_REGISTER, future_day, auth/search helpers
  test_<area>.py                # one module per API/domain area
    def test_<behaviour>(): ... # snake_case, describes observable behaviour
e2e/
  <flow>.spec.ts                # one spec per user flow/risk area
  support/
    mock-api.ts                 # page.route("**/api/**") harness + ok/fail/collectApiRequests/searchReply
    parity-fixtures.ts          # typed fixture builders and sample data
    page-helpers.ts             # refineSearchOnPage, selectButtons, waitForHomeSearchReady, overflow helper
```

- Backend test names read as sentences (`test_live_agency_register_paused_until_legal_pages_final`);
  parametrised cases cover status/input matrices.
- E2E test titles describe user outcome; prefer role/label queries and copy-tolerant regexes;
  avoid brittle CSS selectors and exact marketing copy.
- New tests should be added to the module/spec for their area rather than a catch-all file;
  update `docs/TRACEABILITY.md` (and, if scope/risk changes, `docs/qa/TEST-STRATEGY.md`).

## 8. Fixtures and mocks

### Backend (`backend/tests/helpers.py`)

- `make_settings(**overrides)` → `Settings(_env_file=None, …)` with
  `flybooking_mode="mock"`, `environment="test"`, `rate_limit_enabled=False`.
- `mock_client(**overrides)` → `TestClient(create_app(make_settings(...)))`.
- `live_client(handler, **overrides)` → `(TestClient, seen_requests)` using
  `httpx.MockTransport`; defaults `flybooking_mode="live"`, `legal_pages_final=True`,
  `flybooking_login_path=""`; override per test.
- `SAMPLE_REGISTER`, `OK_ENVELOPE`, `VERIFY_OK` — synthetic provider contract fixtures
  (`agency@example.com`, mobile `1700000000`, title `MR`). The documented provider sample
  mobile/title are covered separately in `test_api.py`.
- `future_day(days)` — Asia/Dhaka-relative date; use for all search/booking dates.
- `register_agency`, `login`, `auth_headers`, `create_search_session`, `session_itineraries`,
  `passenger` — flow helpers.
- Expiry tests use `monkeypatch` (e.g. `test_booking_hold_expiry_via_monkeypatch`) or
  provider TTL config; avoid `sleep` in tests.

### E2E (`e2e/support/`)

- `mockApi(page, overrides?)` installs route handling for all `/api/**` requests, including
  CORS preflight; override `search`, `meta`, etc. per spec. `ok(data)`, `fail(status, message,
  extra)`, `collectApiRequests(page)`, `searchReply(url)`, `resultsFor(url)` are exported.
- `parity-fixtures.ts` holds builders (`buildSessionData`, `buildFareFamilies`,
  `buildFareRules`, `buildFacets`, `buildBookingPrice`, `buildConfirmation`,
  `buildCalendar`, `MOCK_CAPABILITIES`, `MOCK_OTP`, etc.) and small curated fixtures.
- `page-helpers.ts`: `refineSearchOnPage(page, nextDepart, nextReturn)` (client-side refetch
  through Edit search), `selectButtons(page)`, `waitForHomeSearchReady(page)`,
  `expectNoHorizontalOverflow(page)`.
- Don’t hard-code result counts where the local mock API inventory can vary; derive from the
  rendered chip/list where practical (see `e2e/E2E_REPORT.md` notes). The route-mocked specs
  use a curated 4-outbound/2-return fixture set.

## 9. Writing new tests

### Backend

1. Pick the module (`test_<area>.py`) or add one; import helpers from `helpers`.
2. Build the app with `mock_client()` or `live_client(handler)` — never real HTTP.
3. Assert the envelope contract (`status`, `status_code`, `message`, `data`, `request_id`,
   `error_code` on failure), HTTP status, and upstream payload for proxy routes.
4. Add a case for error paths, auth boundaries (401/404 foreign), rate-limit/OTP guard where
   relevant, and mode gating (`501 CAPABILITY_UNAVAILABLE` in live) if you add an endpoint.
5. If you add a settings field, add it to `backend/app/config.py`,
   `backend/.env.example`, `README.md`, and tests in `test_config.py`.
6. Keep tests deterministic and independent; no sleep; use `future_day()` and monkeypatch.

### E2E

1. Create `e2e/<flow>.spec.ts` or extend an existing spec.
2. Call `await mockApi(page)` before `page.goto`; override handlers for special states.
3. Navigate and assert with `getByRole`/`getByLabel`; use web-first `expect(...)`.
4. For results after a search, remember SSR first load is real API; use
   `refineSearchOnPage()` when you need mocked client results.
5. Use synthetic identities only (`qa.*@example.com`, `Str0ng!Passw0rd`, OTP `1234`,
   `test-token-123`); clear/seed storage keys explicitly (`uddol.session.v1`,
   `uddol.selection.v3`) when a test depends on them.
6. Keep tests parallel-safe: no shared backend mutation without unique emails/timestamps;
   route mocks are per-page. Check for `pageerror`/console errors in new flows where useful.
7. Prefer relative dates or clearly bounded `2027-03-…` fixtures; if you add fixed dates,
   note the expiry hazard (see §11).
8. Run `npm run typecheck` (covers `e2e/**` types) and the new spec before finishing.

### Adding an API capability/route (checklist)

- Schema in `backend/app/schemas.py`; router in `backend/app/routers/`; include router in
  `backend/app/main.py`; add to `_cache_control`/rate rules/CORS if needed.
- Add `capabilities` entry in `/api/meta` and gate the UI with `useMeta`.
- Add live-mode `501` behaviour and tests if the feature is mock-only.
- Update `docs/REQUIREMENTS.md`/`docs/TRACEABILITY.md` and E2E fixtures, if applicable.

## 10. Debugging failures

### Backend

- Run one test verbosely: `uv run --frozen pytest tests/test_x.py::test_y -x -vv --tb=short`.
- `TestClient` returns the full response; print/inspect `res.status_code`, `res.text`,
  `res.json()` in a temporary assertion or `-s`.
- Use `--lf` / `--sw` to rerun last-failed/last-failed-first; `--pdb` for a post-mortem prompt.
- Unexpected 415/422: check content-type enforcement and `extra="forbid"` schemas; settings
  are explicit in tests, not read from `.env`.
- Rate-limit surprises: tests disable limits by default via `make_settings`; middleware tests
  enable them explicitly with low budgets.
- `filterwarnings = error` turns warnings into failures; fix or add a targeted ignore in
  `pyproject.toml` only for third-party deprecations.
- Running servers: `curl http://127.0.0.1:8000/api/health`,
  `/api/meta`, `/openapi.json` (dev only). Uvicorn logs go to stdout.

### Frontend / E2E

- Run headed: `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium npx playwright test --headed`.
- Interactive debug: `npx playwright test e2e/foo.spec.ts --debug` or `PWDEBUG=1`; use
  `--trace on` / `npx playwright show-trace test-results/<test>/trace.zip`.
- Failure artifacts: `test-results/` contains screenshot `test-failed-1.png` and trace on
  first retry; HTML report (`playwright-report/`) only in CI/with reporter configuration.
- Browser missing/revision mismatch: set `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium` or run
  `npx playwright install chromium`.
- UI can’t reach API: `curl http://127.0.0.1:8000/api/health`, confirm `.env.local`
  `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` (or matching `API_INTERNAL_URL`).
- Search tests unexpectedly show real data/empty: SSR first load bypasses `page.route`; use
  `refineSearchOnPage()` so the refetch happens in the browser. Also confirm `FlightResults`
  stayed mounted across Edit search (the helper depends on it).
- Login/signup tests hit 429: start the test API with `RATE_LIMIT_ENABLED=false`; use unique
  emails per test if sharing an API process.
- Port already in use: `ss -ltnp | grep -E ':(3200|8000)'`; do not kill shared servers unless
  you own them.
- Fixed dates fail after the date passes: update the 2027-03 fixtures or use relative dates.
- `npm run build` fails fetching fonts: needs outbound HTTPS to Google Fonts.

## 11. Flaky-test policy

1. **No sleep-based waits.** Use Playwright web-first assertions (`expect(...).toBeVisible()`)
   and the page helpers; for backend async use injected transports/clocks, not sleeps.
2. **Isolation is mandatory.** Each test creates its own client/page; E2E uses per-page
   `route` mocks and unique synthetic accounts/emails when touching the real mock API. Tests
   must pass with `--workers=2` and in any order.
3. **Retries are a diagnostic, not a fix.** Local `retries=0`; CI `retries=1` only to absorb
   browser/network jitter while surfacing trace/screenshot. A test that needs retries to pass
   must be investigated and fixed; do not raise retry counts to mask it.
4. **Known time bombs.** Several E2E fixtures use fixed `2027-03-10/11/16` dates. After those
   dates pass, tests will fail; treat as a P1 test-debt item and migrate to relative dates
   before March 2027. Do not “fix” by loosening the assertion.
5. **Skip is debt.** `e2e/meta.spec.ts` historically called `test.skip` when metadata routes
   returned 404 (kept for late integration). Those routes exist now; a skip on that spec is a
   regression signal and should fail review. Any new `test.skip`/`test.fixme` needs a linked
   issue and an owner, with a target date.
6. **SSR/mock coupling.** `refineSearchOnPage()` relies on `FlightResults` staying mounted
   across an Edit-search navigation. If that refactor changes, update the helper/specs rather
   than making the tests depend on a live API database.
7. **Parallel real-API writes.** `meta.spec.ts` reads the real mock API; other specs mostly
   route-mock. If adding tests that sign up against the real mock API, use unique emails and
   expect in-memory state to reset on API restart.
8. **Quarantine process.** Mark flaky tests with an issue reference and skip only with
   approval; run them in a dedicated nightly job until fixed; never leave a silent skip.
9. **Artifacts on failure.** Capture screenshot (configured) and trace on first retry; in CI,
   upload `test-results/` in addition to `playwright-report/` when investigating (current CI
   uploads only `playwright-report/`).

## 12. CI

`.github/workflows/ci.yml` (push to `main`, PRs, manual dispatch) has three jobs:

1. **backend** — Python 3.14 via uv 0.12.9, `uv sync --frozen`, `ruff check`,
   `ruff format --check`, `pytest` with `FLYBOOKING_MODE=mock`, `ENVIRONMENT=test`,
   `RATE_LIMIT_ENABLED=false`.
2. **frontend** — Node from `.nvmrc`, `npm ci`, `typecheck`, `lint`, `build` with
   `NEXT_PUBLIC_API_BASE_URL=""` and no `NEXT_PUBLIC_SITE_URL`.
3. **e2e** — needs backend + frontend; installs Python/uv/Node deps, `npx playwright install
   --with-deps chromium`, starts mock API + `npm run dev` in the step with a cleanup trap,
   waits for health, runs `npm run test:e2e`, uploads `playwright-report/` on failure.

**Reality check:** the workflow has not been executed from this environment (no GitHub remote
is configured locally); treat the first push as its first real run. Actions are pinned by
major tag, not SHA; there is no coverage upload or dependency-audit job.

## 13. Manual QA checklist

Use a mock-mode stack (`make api-mock`, `make dev`) and synthetic data only. Do not enter real
personal data. Screenshots/reports can live under the gitignored `qa-shots/` (or the
`docs/reverse-engineering/qa-shots/` convention).

**Smoke / honesty**
- [ ] `/` loads with no console/page errors; sample labels visible on offers/destinations.
- [ ] `/api/health` 200; `/api/meta` capabilities all true in mock (`twoFactor` false unless
      `MOCK_LOGIN_OTP=true`); `/openapi.json` available outside production.
- [ ] Every unconnected action (hotel booking, tour enquiry, payment notice) is disabled with
      an explicit reason; no fake checkout or fake licence claims.

**Search & results**
- [ ] Home defaults to Round trip, DAC→CXB, departure +14; swap and nearby-fares date click
      update the form.
- [ ] One-way and round-trip search render results; multi-city 2–3 legs renders per-leg
      sections and warns booking is not connected.
- [ ] Fare type Regular/Student/Umrah works; Student + child/infant is blocked; preferred
      airline filters.
- [ ] Filters/sorts change URL, survive reload, and facet counts match; airline strip toggles.
- [ ] Flight details drawer opens/closes with Escape; 500/empty/invalid states render with
      retry/reference id and no host details.

**Fares & booking**
- [ ] Fare families show 4 options, rules slip loads (baggage/penalties/breakdown, sample
      label), revalidate succeeds and failure pauses selection.
- [ ] Round-trip select shows combined total and booking charges/confirms both legs.
- [ ] Signed-out Continue → login with `next` → back to booking → draft auto-created.
- [ ] Step 1 validation focuses summary; saved traveller reuse; Step 2 add-ons update total;
      Step 3 six demo methods + fare recheck; Step 4 PNR/invoice/status/sample note.
- [ ] Account shows booking; cancel/hold-expiry behaviour via API or short TTL (manual).

**Auth & account**
- [ ] Agency signup 16 fields, geo cascades, consent required, OTP wrong then `1234`, login.
- [ ] Individual signup → OTP → login; capability-off state explains/ disables.
- [ ] Login remember vs not (localStorage vs sessionStorage), logout clears, reload persists
      per choice; 429 shows cooldown; expired token clears session.
- [ ] Forgot → mock reset link → reset page → new password login; missing/bad token explained.
- [ ] Account profile edit persists (including phone), travellers add/delete with confirm,
      bookings list.

**Content, verticals, legal**
- [ ] Stays/holidays/umrah/visa list/filter/search/detail; unknown ids return 404 single
      chrome; disabled booking/enquiry copy; visa inquiry submits sample reference.
- [ ] Offers type filters, help search/topics, FAQ accordion, about/contact/FAQ pages load.
- [ ] Terms/privacy/cancellation show draft banners; contact placeholders marked unmonitored.

**Accessibility, mobile, SEO**
- [ ] Tab from top: skip link on site and auth layouts; visible focus; combobox keyboard
      select; travellers sheet/drawer Escape; mobile menu Escape.
- [ ] 390px and 360px: no horizontal overflow on `/`, `/flights`, `/flights/search`,
      `/flights/book`, `/auth/*`, `/account`, `/stays`, `/holidays`, `/umrah`, `/visa`,
      `/offers`; tap targets adequate.
- [ ] `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/og/uddol-og.png` 200 correct
      content types; dev pages `noindex`; title/description unique; JSON-LD parses.

**Security / ops**
- [ ] Response headers: CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`,
      `Referrer-Policy`, COOP, Permissions-Policy; no `X-Powered-By`/`Server`; HSTS only for
      production HTTPS `NEXT_PUBLIC_SITE_URL`.
- [ ] CORS preflight allows configured origin + Authorization/Idempotency-Key; other origins
      rejected; no wildcard/credentials.
- [ ] Live-mode spot check with isolated `TestClient`/curl: mock-only routes `501
      CAPABILITY_UNAVAILABLE`, `registrationOpen=false` + `503 REGISTRATION_LEGAL_PENDING`
      when `LEGAL_PAGES_FINAL=false`, authenticated routes `401` (no provider call).
- [ ] Docs: update `docs/SECURITY.md` / `DEPLOYMENT.md` if env/headers/ops changed.

## 14. Known tooling limitations

- No coverage tooling configured (`pytest-cov` not installed; no coverage threshold; cover
  reports only if added deliberately).
- No frontend unit/component tests (no Vitest/Jest/RTL).
- Playwright runs against `next dev`, not the production build; CI e2e also uses `npm run dev`.
- Only Chromium is configured; no Firefox/WebKit projects.
- No automated accessibility (axe), visual regression, or load tests.
- `meta.spec.ts` calls the real local API and assumes mock mode; in live mode its capability
  assertions will fail by design (they encode mock truth) — keep it pointed at mock.
- `npm run build` requires network for Google Fonts.
- Backend has no mypy/pyright gate.
