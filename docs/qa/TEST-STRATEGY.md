# Uddol — QA Test Strategy

> **Status:** audit snapshot 2026-12-31 (wave-2 parity implementation on top of `d031037`).
> **Owner:** QA. **Companions:** [`docs/REQUIREMENTS.md`](../REQUIREMENTS.md),
> [`docs/TRACEABILITY.md`](../TRACEABILITY.md), [`docs/TESTING.md`](../TESTING.md).
> A per-spec E2E coverage map is maintained separately by the E2E workstream (at
> `docs/qa/E2E-COVERAGE.md` when present) and is not duplicated here.
>
> **Scope:** the Uddol repository as it exists today: Next.js 16 web app + FastAPI gateway in
> **mock mode** (`FLYBOOKING_MODE=mock`, default), with partial live-provider auth proxying.
> This strategy does not claim a live booking service, final legal content or production
> load capacity.

## 1. Quality objectives

1. **Do not let sample data masquerade as live inventory.** Every flight/fare/booking/payment,
   vertical listing and offer must be labelled sample/demo, and live-mode gaps must answer
   `501 CAPABILITY_UNAVAILABLE` / `401` with honest `/api/meta` capabilities.
2. **Protect the auth boundary and user data.** Signup/login/OTP/reset, rate limits, OTP
   attempt caps, owner-scoped bookings/account and consent handling must resist abuse and
   never send real PII to the provider from tests.
3. **Keep the parity contract stable.** Envelopes, `error_code`s, request IDs, cache headers,
   TTLs and status codes are the contract the Next.js app and future live adapter rely on.
4. **Keep critical journeys working end-to-end in mock mode.** Search → results/fares/rules →
   auth gate → 4-step booking → confirmation → account, plus auth/account/vertical/content/
   legal/SEO/a11y surfaces.
5. **Fail safely in production.** Mock refused in production, docs disabled, legal gate
   default-off, single-worker limits documented, no secrets, no wildcard CORS.

## 2. Test pyramid (actual and target)

Uddol’s automated testing is **API/integration-heavy** on the backend, with a moderate
Chromium E2E layer and no separate frontend unit layer. The “unit” layer exists only as
focused engine/helper tests inside backend modules (e.g. criteria helpers, guard, limiter,
config).

| Layer | What it covers | Current assets | Runtime | Gate |
|---|---|---|---|---|
| **Static / contract lint** | Types, lint, style, production build | `tsc`/`next typegen`, ESLint, `next build`; `ruff check` + `ruff format --check` | seconds–tens of seconds | `make check`, CI backend/frontend |
| **Backend unit-ish helpers** | Config validation, OTP guard, rate limiter, upstream normaliser, sample engine helpers | Tests inside `test_config.py`, `test_guard.py`, `test_ratelimit.py`, `test_upstream.py`, `test_catalog.py`, `test_flights_sessions.py` | part of 4.4 s | pytest |
| **API / integration (largest)** | Every `/api/*` route family: auth/mock+live proxy, search sessions/calendar/fares/rules, bookings/payment/confirmation, account, catalog/content, verticals, errors, rate limits, PH-01 gate | **286 pytest cases** / 13 modules (`backend/tests/`) via `TestClient` + `httpx.MockTransport`; no network | **4.4 s** (audit) | pytest in CI |
| **E2E browser** | Real Next.js app in Chromium: home/search/results/fares/booking/auth/account/verticals/content/a11y/SEO; route-mocked browser calls + real local mock API for SSR | **45 Playwright tests** / 10 specs (`e2e/`), 2 workers | **~19 s** (recorded) | `npm run test:e2e` / CI `e2e` |
| **Exploratory / specialist QA** | Flight funnel, auth/account, verticals/mobile/a11y, crawl, security, SEO, dev performance; 64-URL crawl | Manual/browser reports `docs/reverse-engineering/21…28` + screenshots `qa-shots/` | hours (point-in-time) | Manual release review |
| **Live provider contract tests** | Provider wire shapes, adapter error map, token introspection, PSP/webhook flow | **None yet** | — | Future P0 (see §7) |

**Target direction:** keep the API suite as the fast contract backbone; add a thin frontend
unit/component layer for pure logic and complex forms; grow E2E only for cross-page journeys
and regressions; add live contract fixtures and load/visual/a11y automation. Do not replace
backend contract tests with slower E2E.

## 3. Environment matrix (mock vs live)

| Environment | API mode / config | Data | Auth | Provider | What runs | Notes |
|---|---|---|---|---|---|---|
| **Local dev (default)** | `FLYBOOKING_MODE=mock`, `ENVIRONMENT=development` | Deterministic sample inventory; 255-airport master; 14 stays/tours, 10 visa, 10 offers; `sampleData: true` | Mock accounts, bearer tokens; OTP `1234`; optional 2FA via `MOCK_LOGIN_OTP`; reset link shown | **No network** | Manual dev, pytest, Playwright | Rate limits on by default; docs/redoc/openapi available |
| **Backend test process** | `Settings(_env_file=None, environment="test", flybooking_mode="mock", rate_limit_enabled=False)`; live-mode tests use `live_client(handler)` with `httpx.MockTransport` | Test-built fixtures in `backend/tests/helpers.py` (`SAMPLE_REGISTER`, `future_day()`, etc.) | Mock tokens; live branch simulated by transport | **Recorder intercepts; never real HTTP** | `pytest` (286) | CI also exports `FLYBOOKING_MODE=mock`, `ENVIRONMENT=test`, `RATE_LIMIT_ENABLED=false` |
| **E2E local / CI** | Mock API (`FLYBOOKING_MODE=mock`, `ENVIRONMENT=test`, `RATE_LIMIT_ENABLED=false`) on `:8000`; Next dev on `:3200` | `e2e/support/parity-fixtures.ts` curated fixtures for route-mocked browser calls; real local mock API for SSR pages and `meta.spec.ts` | Mock capabilities all true (`twoFactor` false unless configured); OTP `1234`; mock reset token | **No network** (`page.route("**/api/**")` for browser flows) | 45 Playwright tests | Browser-side writes hit mocks; SSR reads hit mock API. No webServer block — servers must be up. |
| **CI frontend build** | Build-time env only: `NEXT_PUBLIC_API_BASE_URL=""`, `NEXT_PUBLIC_SITE_URL` unset | N/A | N/A | N/A | `typecheck`, `lint`, `build` | Same-origin API path; deliberately non-indexable build; no API |
| **Live/staging (future / partial)** | `FLYBOOKING_MODE=live`, `ENVIRONMENT=production` for real staging | Provider truth for register/verify; everything else sample or unavailable | Only register/verify proxied (legal-gated); optional login/forgot/reset paths; mock-only routes `501`; authenticated routes `401` until introspection | **Real flybookingbd only** | Manual smoke only (no automated suite yet) | Must not point tests or sample PII at it; `LEGAL_PAGES_FINAL=false` keeps agency signup paused |
| **Production** | `ENVIRONMENT=production`, `FLYBOOKING_MODE=live` required; docs disabled; HTTPS site URL gates indexing/HSTS | Real content/legal/ops supplied by client before launch | Provider tokens/session strategy still pending | Real | Read-only smoke/post-deploy checks | No test data, no mock, no debug artifacts |

**Rule:** automated tests never run against `FLYBOOKING_MODE=live` with a real transport and
never write to the live provider. `live_client()` exists solely to assert the proxy contract
with `httpx.MockTransport`.

## 4. Test data strategy

- **Synthetic only.** No real customer data, no real NID/passport/licence/payment data, no
  monitored contact details. Emails use `@example.com`; phones use reserved/test numbers
  (e.g. `1700000000`); names are `Tester`/`Qa`; passwords are fabricated (`Str0ng!Passw0rd`,
  `ExamplePass1!`).
- **Mock credentials and tokens.** OTP is `1234` for signup/resend (and 2FA when
  `MOCK_LOGIN_OTP=true`). E2E uses `test-token-123`; mock API issues `demo_…` tokens in-process.
  Tokens are not secrets and must never be reused outside mock.
- **Sample inventory flags.** Flights, fares, rules, bookings, payments, PNR/invoice,
  verticals (hotels/tours/umrah/visa), offers and content are repository-owned samples; all
  listings carry `sampleData: true` where the contract has the field, and the UI carries
  explicit sample/demo labels. `sampleData` must not be silently dropped when extending DTOs.
- **Deterministic generation.** Search results derive from a hash of
  origin/destination/date/cabin/salt; tests that need stability use the same criteria.
  Time-dependent tests use `future_day()`/`dhaka_today()` and `monkeypatch` rather than fixed
  dates where possible.
- **Fixed-date hazard.** Several E2E specs/fixtures use `2027-03-10/11/16` (and the local API
  dates are computed from today). These become past dates after March 2027 and will fail;
  migrate to relative dates before then. Do not “fix” by relaxing validation.
- **Fixtures stay small and curated.** `e2e/support/parity-fixtures.ts` is a small dataset
  (a handful of airports/cities/flights/stays/tours/visa) distinct from the backend’s
  255-airport/14-stay master; that is intentional for speed, but fixtures must be kept
  aligned with DTO changes (see `e2e/E2E_REPORT.md` notes on parity mocks and the audit
  note that fixtures can drift from backend DTOs).
- **No cleanup dependency.** Backend state is in-process and bounded; a restart clears
  accounts, bookings, sessions, tokens, travellers, OTP guard and rate limits. Tests create
  isolated clients; E2E uses per-page route mocks and, where the real mock API is used,
  unique synthetic identities per run/test.
- **Legal/consent data.** Consent fields (`termsAccepted`, `termsVersion`) are optional in
  schemas, logged only as a hashed email key + version + request id, and excluded from the
  provider payload. Never send the provider sample registration payload (or any real data)
  to a live endpoint.

## 5. Coverage map by risk area

Coverage means **test assets exist**, not line/branch coverage (no coverage tooling is
configured). Requirement IDs refer to [`docs/REQUIREMENTS.md`](../REQUIREMENTS.md).

| Risk area | Reqs | Automated coverage (representative) | Manual/QA evidence | Residual risk & priority |
|---|---|---|---|---|
| **Search widget, validation, sessions, calendar** | FR-001–007 | Strong backend: `test_flights_sessions.py` (14), `test_catalog.py` (date/traveller/code/HTTP validation), `test_content_catalog.py` (catalog/geo); E2E `home-search.spec.ts` (6), `results-states.spec.ts` (4) | `21-qa-flight-funnel.md`, `26-crawl-qa.md` | **Medium:** combobox geo data vs search rules fixed per IMPL §6, but no E2E for city-level picker/geo API wiring; `/flights` 390px overflow in QA reports; SSR/mock refinement coupling |
| **Results, fare families, rules, revalidation** | FR-010–018 | Strong backend: `test_catalog.py` (fare families, breakdown, pairing, determinism), `test_flights_sessions.py` (fares/rules/revalidate/facets/multi-city); E2E `flight-fares.spec.ts` (3), `booking.spec.ts` (3), `home-search.spec.ts` (filters/sorts) | `21-qa-flight-funnel.md` | **Medium:** QA found selected-fare card vs footer mismatch and filter/facet count issues; verify post-fix or add regressions. Multi-city results tested, booking blocked |
| **Booking lifecycle (draft → payment → PNR → cancel)** | FR-020–029 | Strong backend: `test_bookings.py` (13: auth, idempotency, passengers/add-ons, payment/confirmation, cancel/expiry, foreign 404, round-trip, multi-city rejection), `test_account.py` (bookings); E2E `booking.spec.ts` (3: one-way four-step + recovery) | `21-qa-flight-funnel.md` | **High (money-like even in mock):** no E2E for cancel/hold-expiry UI, round-trip booking, multi-city booking is **not started**; payment is mock-only (`{payment,booking}` shape, empty tickets) |
| **Auth, OTP, session, account** | FR-030–039 | Strong backend: `test_api.py` (live contract/validation/mock/login), `test_auth_ext.py` (15: individual, resend, 2FA, reset, session/refresh, social, live 501s, PH-01 gate, consent), `test_account.py` (8), `test_guard.py` (8), `test_ratelimit.py` (15); E2E `auth.spec.ts` (12), `account.spec.ts` (1) | `22-qa-auth-account.md`, `27-security-verification.md` | **High:** no E2E for 2FA, social demo, OTP resend, `registrationOpen=false` UI; in-process state + single worker; live login/token introspection absent |
| **Catalog, content, offers** | FR-040–044 | `test_content_catalog.py` (8), `test_api.py` (legacy catalog/search), `test_verticals.py`; E2E `content.spec.ts` (3), `home-search.spec.ts` home sections | `23-qa-verticals-a11y.md`, `28-seo-verification.md` | **Low–Medium:** geo API not wired to signup form; legacy endpoints lack pagination/version; no E2E for catalog snapshot/ETag |
| **Verticals (stays/holidays/umrah/visa)** | FR-045–049 | `test_verticals.py` (6: list/detail/404/filters/inquiry); E2E `verticals.spec.ts` (6: lists, filters, details, disabled actions, inquiry) | `23-qa-verticals-a11y.md`, `26-crawl-qa.md` | **Low:** sample-only; hotel booking/tour enquiry deliberately disabled; content/copy drift (QA-04) and soft-404 history fixed per IMPL §6 |
| **Legal, consent, honesty** | FR-050–053 | Backend: PH-01 gate + consent tests; no automated checks for draft banners or final legal copy; E2E only indirectly verifies honest states | `27-security-verification.md` (§1, legal drafts PASS), `26-crawl-qa.md` | **High for launch / blocked:** final Terms/Privacy/Cancellation, monitored contacts and licences are client deliverables; UI placeholder/static copy still needs reconciliation |
| **Accessibility (WCAG 2.2 AA)** | FR-054–056, NFR-007 | E2E `a11y-smoke.spec.ts` (5), `flight-fares.spec.ts` (drawer Escape); no axe automation; mobile overflow only on home | `23-qa-verticals-a11y.md`, `27-security-verification.md` | **Medium:** residual mobile filter-sheet semantics/focus, target-size and error-panel focus items; auth skip link untested; `/flights` overflow residual |
| **SEO & metadata** | FR-057–059 | E2E `meta.spec.ts` (2: metadata routes + mock capabilities); no JSON-LD/index-gate test | `28-seo-verification.md` | **Medium:** JSON-LD, `X-Robots-Tag` gate and production index flip verified manually only; sample detail pages noindex |
| **Security & abuse controls** | NFR-001–004, 011 | Strong backend: `test_ratelimit.py` (15), `test_guard.py` (8), `test_api.py` (CORS, body cap, content-type, request IDs, docs gate, proxy flags), `test_error_codes.py` (12), `test_upstream.py` (8), `test_config.py` (13) | `27-security-verification.md` | **High:** in-process limits (single worker), CSP allows `'unsafe-inline'`, no browser header assertion, no dependency audit, Actions pinned by tag; landmark fixes verified manually |
| **Reliability, performance, ops** | NFR-005, 006, 008, 010, 014 | Cache-header/ETag/TTL/cap tests; static gates + build; no load test, no coverage, no frontend unit tests | `25-performance-qa.md` (dev only), `26-crawl-qa.md` | **Medium–High for scale:** state lost on restart, no Redis/multi-worker, dev-only perf numbers, CI never executed here |
| **Live provider readiness** | NFR-012, NFR-013 | Only proxied auth routes tested via MockTransport; no recorded provider search/booking fixtures; live mode intentionally `501`/`401` | `IMPL §7`, `13-api-integration-gap-map.md` | **Critical for live launch:** whole adapter, token introspection, PSP/webhook, individual/2FA/social, error map, multi-city/Student/Umrah provider support blocked on client |

## 6. Current measured results (as of audit)

**Recorded snapshot 2026-12-31 (after parity implementation and E2E agent additions):**

| Gate | Command | Result | Evidence |
|---|---|---|---|
| Backend tests | `cd backend && uv run --frozen pytest` | **328 passed** in **4.84 s** — fresh final run; 42 tests added in `test_core_units.py` and `test_quality_guards.py` plus the live visa-inquiry gate test | this audit run; `docs/implementation/PARITY-IMPLEMENTATION.md` §6 (“286 passed” baseline before quality wave) |
| Backend lint/format | `ruff check .`; `ruff format --check .` | clean / 45 files formatted (recorded) | `docs/implementation/PARITY-IMPLEMENTATION.md` §6 |
| Frontend typecheck | `npm run typecheck` | passed (recorded) | `docs/implementation/PARITY-IMPLEMENTATION.md` §6 |
| Frontend lint | `npm run lint` | passed (recorded) | `docs/implementation/PARITY-IMPLEMENTATION.md` §6 |
| Frontend build | `npm run build` | succeeded (recorded) | `docs/implementation/PARITY-IMPLEMENTATION.md` §6 |
| E2E | `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium E2E_BASE_URL=http://127.0.0.1:3200 npx playwright test` | **57 passed, 0 failed** (~25.7 s, 2 workers, Chromium) — fresh final run across 14 specs | `e2e/E2E_REPORT.md`; `docs/qa/E2E-COVERAGE.md` |
| API surface | `curl /openapi.json` | 49 paths / 56 operations | `docs/implementation/PARITY-IMPLEMENTATION.md` §6 |
| Catalog | `curl /api/catalog/airports/snapshot` | 255 airports, version `2026-12-30.1`, ETag | `docs/implementation/PARITY-IMPLEMENTATION.md` §6 |
| Crawl | 64 unique internal URLs | 62×200, 2×404 deliberate, 0 console/page errors after fixes; link graph closed | `docs/reverse-engineering/26-crawl-qa.md` (defects D1/D2 fixed per IMPL §6; D3/D4 residual items) |
| Manual QA | funnel/auth/verticals/security/SEO/perf reports | Documented passes and defects; several defects fixed post-report per IMPL §6 | `docs/reverse-engineering/21…28` |

> **Count caveat:** other agents are adding tests concurrently with this audit; the 286 / 45
> figures are the audited snapshot, not a permanent ceiling. Re-run
> `uv run --frozen pytest --collect-only` and `npx playwright test --list` before quoting a
> number. No line/branch coverage percentage is measured because no coverage tool is
> configured.

**Quality signals from the audit trail:** the parity implementation closed the mock contract
surface and the E2E suite grew from 28 → 45 tests; the historical baseline was 180 backend /
28 E2E (`docs/reverse-engineering/20-verification.md`). The highest residual product risk is
not mock functionality but the **live-provider/legal boundary** (everything client-blocked)
and the **single-process state** constraint.

## 7. Gaps and future work

Prioritised backlog (P0 = before live provider launch; P1 = before calling test coverage
mature; P2 = ongoing quality):

### P0 — live provider contract tests (blocked on client contracts)

- Build `FlyBookingProvider` contract tests from recorded/sandbox fixtures for
  search/poll, calendar, fare families/rules, revalidate, booking create/passengers/add-ons,
  payment initiate/status/webhook HMAC, confirmation, cancel/refund, account/travellers,
  uploads, login/token refresh/introspection, 2FA, social exchange, individual registration,
  provider error-code → `error_code` map, timeouts/retries/redirect handling.
- Run with no network in CI; assert our envelope/normalisation and that no provider-specific
  wire shape (`search_id`, `sxsrf`, SSE) leaks to clients.
- Add a staging (live-sandbox, read-only/synthetic account) smoke checklist executed manually
  before switching `FLYBOOKING_MODE=live`.
- Complete live DTO normalisation for login (currently raw relay) and `verify-otp` `purpose`.
- Add PSP/webhook contract tests (signature verification, idempotency, replay).

### P0 — live-launch readiness gates

- Final legal copy + monitored contacts + `LEGAL_PAGES_FINAL=true` sign-off; legal gate E2E
  for `registrationOpen=false` UI.
- Provider token introspection/live session security; move sessions out of Web Storage to
  httpOnly cookies (see `docs/SECURITY.md` §4.1 review trigger) and add CSRF tests.
- Redis-backed state + multi-worker test (rate limits, OTP guard, sessions, bookings,
  idempotency across workers) and load/soak tests for search/booking/payment hot paths.
- Dependency audit (`npm audit`/`pip-audit`), pin GitHub Actions by SHA, actually execute CI
  on a remote and upload `test-results/` + traces on failure.

### P1 — test-layer gaps

- **Frontend unit/component tests** (Vitest + Testing Library) for pure logic
  (`search-query`, `selection`, `session`, `format`, `seo`), complex forms (signup steps,
  fare selector, payment methods) and route-state reducers; currently zero frontend unit
  coverage.
- **Coverage measurement** (`pytest-cov`, frontend coverage) with sensible thresholds for
  changed code; do not chase a vanity global number.
- **Cross-browser & responsive:** Playwright projects for Firefox and WebKit; viewport matrix
  360/390/430/768/1024/1440; fix and regression-test `/flights` overflow.
- **Visual regression:** screenshot/component snapshots for home, results card, fare ledger,
  booking folio, confirmation, vertical cards, auth errors; define mask/determinism policy.
- **Load/performance:** k6/Locust for search session create/poll, calendar, booking create,
  payment; measure against a production build; budgets for TTFB/LCP/CLS/TBT and API p95;
  memory/state-bound soak tests.
- **Accessibility automation:** axe-core in E2E for key routes/states, contrast and target
  size checks, keyboard journey tests (auth, booking, fare selector, mobile filter sheet);
  address residual QA items (error-panel focus, target size, mobile sheet semantics).
- **E2E backlog:** cancel/hold-expiry UI; round-trip booking both legs; 2FA and social demo;
  OTP resend; consent logging; `registrationOpen=false` UI; legal draft banners; JSON-LD
  parse check; indexability/`X-Robots-Tag` gate; auth skip link; security headers; saved
  traveller prefill. Replace fixed `2027-03-*` dates with relative dates; make
  `meta.spec.ts` fail (not skip) when metadata routes are missing; upload traces/results on
  CI failure; consider running E2E against `npm run build` + `npm run start` in a separate
  CI job.
- **Contract drift prevention:** generate/validate TypeScript types from the OpenAPI schema
  or add a contract test comparing `src/lib/types.ts` and backend DTOs; version
  `parity-fixtures.ts` with API DTO changes.

### P2 — process & observability

- Test-impact analysis / selective E2E on PRs; nightly full suite + cross-browser + load.
- Track defect-escape and flaky-test metrics; quarantine policy with owner/expiry (see
  `docs/TESTING.md` §11).
- Add CI artifacts (coverage summary, Playwright HTML + traces) and a status dashboard.
- Wire `docs/TRACEABILITY.md` updates into the PR checklist for any new FR/NFR.

## 8. Entry / exit criteria

**Mock-parity release gate (current scope)**

- [ ] All **Must** functional requirements in `docs/REQUIREMENTS.md` are implemented-mock or
      have an accepted, documented exception; live-mode gaps answer honest `501`/`401` and
      `/api/meta` reflects them.
- [ ] `pytest` (286+ at snapshot), `ruff check`/`format --check`, `typecheck`, `lint`, `build`,
      and Playwright (45+ at snapshot) pass on the release commit; CI green on a remote.
- [ ] No unaccepted P0/P1 audit finding; `docs/SECURITY.md` accepted risks unchanged or
      reviewed; legal drafts clearly labelled; no real PII/sample-data misrepresentation.
- [ ] `docs/TRACEABILITY.md` has no unexplained gaps for Must requirements; QA checklist in
      `docs/TESTING.md` executed on the release build.

**Live-provider launch gate (future)**

- [ ] P0 live contract tests green against recorded fixtures + sandbox smoke; PSP/webhook
      verified; provider error mapping complete.
- [ ] Legal sign-off and `LEGAL_PAGES_FINAL=true`; monitored privacy/support contacts live;
      final Terms/Privacy/Cancellation published; consent logging verified.
- [ ] Token introspection/live session (httpOnly cookie) + CSRF tests; Redis/multi-worker
      state verified; load test meets agreed latency/error budgets; dependency/security
      review; production build E2E/smoke and HSTS/indexing gates verified on the real domain.
- [ ] Rollback/runbook and on-call ownership agreed; no mock mode reachable in production.

## 9. Roles, ownership and maintenance

| Area | Owner | Responsibility |
|---|---|---|
| Requirements register | Product + QA | Keep `docs/REQUIREMENTS.md` IDs/statuses current; no requirement removed without a decision |
| Traceability matrix | Feature authors + QA | Update `docs/TRACEABILITY.md` in the same change as code/tests; highlight gaps |
| Backend tests/fixtures | Backend engineers | Contract, error, auth, state, provider MockTransport |
| E2E suite & per-spec coverage map | QA/frontend | `e2e/` specs, companion E2E coverage map (`docs/qa/E2E-COVERAGE.md`, separate owner), fixture parity |
| Test strategy & gates | QA | This document, `docs/TESTING.md`, exit criteria |
| Legal/provider/client blockers | Product/PM | Track §4 client-blocked list in `docs/REQUIREMENTS.md` |

Review this strategy whenever a provider contract lands, a new vertical/route is added, the
test stack changes (coverage, browsers, load tooling), or an audit reports new risk. Update
§6 measured results after any full gate run so the snapshot does not silently age.
