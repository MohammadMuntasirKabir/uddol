# Parity implementation report — mock mode

Implementation report for the FastAPI parity contract
[`docs/reverse-engineering/17-fastapi-parity-contract.md`](../reverse-engineering/17-fastapi-parity-contract.md)
against the running tree. Scope: what is implemented in **mock mode**
(`FLYBOOKING_MODE=mock`, the default), how to run and verify it, and what is
still blocked or deviates. Nothing here claims a live booking service.

## 1. Backend API

The running API exposes **49 OpenAPI paths / 56 operations** under `/api`
(`/openapi.json`, development only). All 51 operations in report 17 are
implemented in mock mode, plus 5 additive routes: `GET /api/bookings`,
`GET /api/hotels/{hotel_id}`, `GET /api/tours/{tour_id}`,
`GET /api/visa/{visa_id}` and `POST /api/visa/inquiries`.

| Area | Implemented operations |
|---|---|
| Meta/system (2) | `GET /api/health` (mode hidden in production), `GET /api/meta` with `capabilities{…}` and `fareTypes[]` |
| Catalog (8) | legacy `GET /api/catalog/airports` and `/airlines`; `GET /api/catalog/cities`, `/countries`, `/airports/{code}`, `/airports/snapshot` (ETag/304, `since`, gzip), `/geo/countries`, `/geo/cities` |
| Flights (8) | sync `GET /api/flights/search` (facade that also creates a search session); `POST/GET/DELETE /api/flights/search/sessions`, `…/itineraries/{id}/fares`, `…/fares/{id}/rules`, `POST …/fares/{id}/revalidate`, `GET /api/flights/calendar` |
| Bookings (11) | `POST/GET /api/bookings`; `GET/PATCH /api/bookings/{id}`; `POST …/passengers`; `GET/PUT …/add-ons`; `POST/GET …/payment`; `POST …/cancel`; `GET …/confirmation` |
| Auth (12) | agency `POST /api/auth/register`, `verify-otp`, `login`, `forgot-password`; `POST /api/auth/register/individual`, `otp/resend`, `login/verify-otp`, `social/{provider}` (google/facebook/apple), `reset-password`, `logout`, `refresh`; `GET /api/auth/session` |
| Account (6) | `GET/PATCH /api/account`; `GET /api/account/bookings`; `GET/POST /api/account/travellers`; `DELETE /api/account/travellers/{id}` |
| Content (2) | `GET /api/content/home`, `GET /api/content/offers` |
| Verticals (7) | `GET /api/hotels[/{id}]`, `GET /api/tours[/{id}]` (`category=holiday\|umrah`), `GET /api/visa[/{id}]`, `POST /api/visa/inquiries` |

**Contract foundations.** Envelope `{status, status_code, message, data?,
request_id?, error_code?}` with request-ID echo; stable error codes
(`VALIDATION_FAILED`, `AUTH_REQUIRED`, `NOT_FOUND`, `CONFLICT`, `SEARCH_EXPIRED`,
`HOLD_EXPIRED`, `RATE_LIMITED`, `CAPABILITY_UNAVAILABLE`, `PROVIDER_UNAVAILABLE`,
etc.). CORS allows `GET/POST/PUT/PATCH/DELETE/OPTIONS` and `Authorization` /
`Idempotency-Key`. Cache-Control: public 300 s + SWR 600 for `/api/meta`,
`/catalog/*`, `/content/*`; `no-store` for auth, account, bookings and search.
Rate limits cover auth plus the new budgets (search create 30/IP/10 min, session
poll 120, calendar 60, fares/rules/revalidate 120, booking create 20/IP/h,
booking mutate 120, payment 10, reset/forgot, social), with templated
`{searchId}` / `{bookingId}` matching.

**State and auth boundary.** In-memory, bounded, single-worker state on
`app.state`: search sessions (900 s TTL, 410 `SEARCH_EXPIRED` after expiry),
bookings (hold 1800 s, payment intent 900 s, 24 h retention), saved travellers
(process lifetime), OTP guard, rate limiter and MockProvider. Mock auth issues
1 h bearer access tokens and 30 d refresh tokens; `require_user` resolves
`Authorization: Bearer` only in mock mode and 401s otherwise; bookings are
owner-checked (foreign booking → 404). Auth extras are mock-only:
individual signup, OTP resend, 2FA challenge/login OTP, social demo, forgot/
reset (single-use 900 s token), session, logout, refresh. The two provider
proxy routes (`register`, `verify-otp`) remain wired for live mode, and live
agency registration is gated by `LEGAL_PAGES_FINAL` (503
`REGISTRATION_LEGAL_PENDING` until true).

## 2. Data expansion

- **Catalog master:** 255 airports, 236 city groups, 75 countries, 20 airlines,
  version `2026-12-30.1`. `GET /api/catalog/airports/snapshot` returns all 255
  with ETag/gzip; `/catalog/airports/{code}` is master detail; the city-grouped
  picker uses `GET /api/catalog/cities`.
- **Geo:** 75 geo countries; 72 Bangladesh entries = 8 divisions + 64 districts
  (`GET /api/catalog/geo/cities?countryCode=BD`).
- **Verticals:** 14 stays, 14 tours (4 Umrah: Economy, Family, Premium
  Haram-view, Ramadan Last Ten Nights), 10 visa products, each with list and
  detail payloads; `sampleData: true` throughout.
- **Content:** 10 offers (4 flight, 2 hotel, 1 tour, 1 visa, 2 bank), home
  merchandising (banners, destinations, top airlines, hot deals, trust).
- **Limitation:** the 255-airport master is reference data. Sample flight
  generation and validation still cover the original 26 flyable airports, and
  legacy `GET /api/catalog/airports` still returns those 26 rows.

## 3. Frontend features

- **Shell & a11y:** site and auth skip links, focus-managed errors/summaries,
  `SlipDrawer` dialog (Escape/focus return), `StepFolio` with
  `aria-current="step"`, honest `Sample`/`Demo` stamps, loading/error/not-found
  states, existing CSP/security headers and SEO plumbing.
- **Home & search widget:** round-trip default, one-way/round-trip/multi-city
  (2–3 legs), fare type (Regular/Student/Umrah), preferred airline, city-grouped
  airport combobox with city-level “all airports” options, native date inputs
  with a nearby-fare calendar strip (`/api/flights/calendar`) and URL-persisted
  query state.
- **Results, fares & rules:** filters (price, stops, departure/arrival windows,
  refundable, baggage, layover, aircraft), sorts cheapest/fastest/earliest/best,
  airline strip, fare-family ledger (Saver/Smart/Flex/Premium Flex) with
  baggage/change/refund comparison, rules slip (baggage, penalties, breakdown,
  mock-source note), revalidate-before-select, round-trip return list and
  multi-city leg views.
- **Booking:** auth gate, four-step flow (Travellers → Add-ons → Payment →
  Confirmation), passenger fieldsets + contact, saved-traveller reuse, add-on
  catalogue, six demo methods (card, bKash, Nagad, Rocket, bank, EMI), hold
  countdown, draft recovery, idempotency key and PNR/invoice confirmation.
- **Auth:** agency and individual signup, OTP verify/resend, login, 2FA step
  (`MOCK_LOGIN_OTP`), Google demo button, forgot-password (mock link shown),
  `/auth/reset-password` page, session/logout.
- **Account:** profile load/edit, session validation against `/api/auth/session`,
  my bookings, saved travellers add/delete, logout.
- **Verticals/content:** `/stays` + detail, `/holidays`, `/umrah`, `/visa` +
  detail with sample visa inquiry, `/offers` notice board with type filters,
  `/help` centre, `/faq`, `/contact`, draft `/terms`, `/privacy`,
  `/policies/cancellation`.

## 4. Environment variables

Backend (`backend/.env.example`): `FLYBOOKING_MODE=mock`; provider base/timeouts
and `FLYBOOKING_REGISTER_PATH`, `FLYBOOKING_VERIFY_OTP_PATH`; optional
`FLYBOOKING_LOGIN_PATH`, `FLYBOOKING_FORGOT_PATH`, `FLYBOOKING_RESET_PATH`
(empty ⇒ 501 in live); `MOCK_LOGIN_OTP=false`; **`LEGAL_PAGES_FINAL=false`**
(PH-01; live agency signup pauses until true; mock unaffected);
`ENVIRONMENT`, `FRONTEND_ORIGINS`, `TRUSTED_PROXIES`, OTP guard, rate-limit and
log settings. Frontend (`.env.example`, `.env.production.example`):
`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, `API_INTERNAL_URL`,
`NEXT_TELEMETRY_DISABLED=1`. All are documented in `README.md`.

## 5. How to run

```bash
cp backend/.env.example backend/.env
cp .env.example .env.local
make api-mock   # 127.0.0.1:8000, FLYBOOKING_MODE=mock
make dev        # 127.0.0.1:3200
```

Manual backend launch — keep the proxy-header flag:

```bash
cd backend
uv sync --frozen
uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 \
  --no-proxy-headers --no-server-header
```

Demo credentials: any valid signup; OTP `1234` (signup, resend, optional 2FA);
forgot-password shows the reset link in the page. `/docs` and `/openapi.json`
exist only outside production; `/api/meta` exposes capabilities.

## 6. Verification (2026-12-31, running mock API)

| Command | Result |
|---|---|
| `cd backend && uv run --frozen pytest -q` | **328 passed** (exit 0; 286 baseline + 42 quality-wave tests) |
| `npm run typecheck` (`next typegen && tsc --noEmit`) | passed |
| `npm run lint` (ESLint) | passed |
| `npm run build` (Next 16 production build) | succeeded |
| `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium E2E_BASE_URL=http://127.0.0.1:3200 npx playwright test` | **57 passed** (25.7 s) |
| `curl http://127.0.0.1:8000/openapi.json` | 49 paths / 56 operations |
| `curl http://127.0.0.1:8000/api/meta` | mock flags named above are true (`twoFactor` reflects `MOCK_LOGIN_OTP`); `fareTypes` = regular/student/umrah |
| `curl /api/catalog/airports/snapshot` | 255 airports, version `2026-12-30.1`, ETag present |
| `cd backend && uv run --frozen ruff check .` | clean |
| `uv run --frozen ruff format --check .` | 45 files already formatted |

Post-fix QA also verified: round-trip booking totals/confirmation include both legs;
any of the 255 master airports can be searched (DXB/DWC/BKK/DMK → 200); account
phone persists (masked) with `createdAt`; unknown stay/tour/visa detail IDs return
HTTP 404 with single chrome; `POST /api/bookings` accepts contract `legs` (1 leg).

## 7. Limitations and client-blocked items

- **Live provider contracts pending:** search/legs/polling, calendar, fare
  families/rules, check-price, booking create, add-ons, payment/PSP and callback,
  PNR/ticket/invoice, cancel/refund/reissue, account profile/bookings/invoices,
  document uploads, individual registration upstream, OTP TTL/width/resend,
  2FA/validate-login-OTP, social token exchange, provider error mapping, token
  introspection/expiry/refresh, multi-city and Student/Umrah support. Live mode
  answers `501 CAPABILITY_UNAVAILABLE` for mock-only routes and `401` on
  authenticated routes until token introspection exists; only register/verify
  proxy (plus login/forgot/reset only when paths are configured). Live login is
  relayed without report-17 DTO normalisation; `verify-otp` `purpose` is not
  forwarded.
- **Booking shape limits:** multi-city search supports 2–3 legs, but booking
  combines **one leg only** (`POST /api/bookings` rejects `legs` longer than 1).
  Round-trip booking is supported (outbound + return itineraries, summed price,
  both legs in confirmation). Payment endpoints return `{payment, booking}`
  rather than a bare `PaymentIntent`.
- **Payments are mock:** every method marks PAID instantly; no PSP, no webhook
  (contract-only), no card/wallet data collected; PNR/invoice are synthetic;
  confirmation `ticketNumbers` and `baggage` are empty.
- **Hotels/tours enquiry disabled:** stays detail shows rooms/policies with a
  disabled booking control; tour/Umrah detail has a disabled enquiry button;
  only visa inquiries are recorded (sample reference, no application/payment).
- **Legal & content:** Terms/Privacy/Cancellation are marked drafts; live
  agency signup gated by `LEGAL_PAGES_FINAL`; no licence numbers; placeholder
  contact/media. Privacy draft names controller/privacy contact as placeholders
  and is not legal advice.
- **Data/search:** all 255 master airports are accepted by search (legacy 26
  routes keep their original inventory; master-only pairs are deterministic
  sample inventory); legacy catalog list endpoints retain old shapes (no
  `total`/pagination/version/geo fields); 20 airlines only; no dedicated
  `/api/umrah` endpoint (Umrah is `fareType=umrah` and
  `GET /api/tours?category=umrah`).
- **State:** all sessions/bookings/tokens/travellers/rate limits live in one
  process; restart clears them; single uvicorn worker required until Redis.
  Browser storage holds the token; mock validation is not production identity.
- **Legacy endpoints not fully upgraded to report 17:** `GET /api/catalog/airports`
  and `/api/catalog/airlines` lack pagination/cursor/version/query extensions;
  `GET /api/health` has no `data.version`.

## 8. Honest checklist vs report 17

| Report-17 item | Status | Notes |
|---|---|---|
| Envelope, error codes, request IDs | Done | All failures carry `error_code`; request ID echoed |
| `/api/meta` capabilities + fareTypes | Done | `registrationOpen` extra; mock flags true |
| Search sessions + TTL/poll/delete | Done (mock) | 900 s; 410 after expiry; sync facade creates a session |
| Calendar | Done (mock) | ≤62-day window, one-way/round-trip/student |
| Branded fares, rules, revalidate | Done (mock) | 4 families; rules/penalties/breakdown; price-drift mock |
| Booking state machine + idempotency | Done (mock) | draft → passengers → add-ons → payment → CONFIRMED; one-way + round-trip; multi-leg booking still unsupported |
| Payment + confirmation | Partial | Mock only; `{payment, booking}` shape; empty ticket numbers/baggage |
| Auth extensions (individual, 2FA, social, reset/session/logout/refresh) | Done (mock) / partial live | 501 live except reset/forgot when path set; `twoFactor` reflects `MOCK_LOGIN_OTP`; session includes `issuedAt` |
| Account profile/bookings/travellers | Done (mock) | Live requires provider token introspection (401) |
| Content home/offers | Done | 10 offers; sampleData true |
| Catalog cities/countries/detail/snapshot/geo | Done | 255/236/75/72; legacy list shapes unchanged |
| Hotels/tours/visa listings/detail | Done | 14/14/10 sample; no booking; visa inquiry sample only |
| Verticals UI (stays/holidays/umrah/visa/offers) | Done | Labels clearly sample; hotel/tour enquiry disabled |
| Frontend search/fare/rules/booking/auth/account/help/legal/a11y | Done | E2E suite 57 passed; 64-URL crawl QA clean |
| Env flags + docs | Done | `LEGAL_PAGES_FINAL`, `MOCK_LOGIN_OTP`, paths, NEXT vars documented |
| Tests/lint/build | Done | 286 pytest pass; ruff clean; tsc/eslint/build pass; E2E 45 pass |
| Live provider, PSP, legal content, uploads | Blocked | Await client contracts, credentials and counsel review |

**Overall:** mock parity is implemented across the report-17 surface and
exercisable end-to-end in the browser, with the multi-leg booking limit, mock
payments and live-provider/legal blockers above called out rather than hidden.
