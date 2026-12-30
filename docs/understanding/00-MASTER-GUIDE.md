# Uddol — master codebase guide

> Synthesized 2026-12-30 from 20 parallel deep-read reports (`docs/understanding/01..20-*.md`, ~31,000 words) plus one executed verification run, at HEAD `d031037` (`Wave 2: harden backend, libs, a11y, SEO, search/results/auth, tests and docs`). No source files were changed or committed; only `docs/understanding/` was added (untracked, like `docs/audit/wave3/`).

## 1. What Uddol is

**Uddol** (উড়াল, working title) is an original Bangladesh-focused online travel agency web app. Its product scope and flows were derived by reverse-engineering five reference OTAs — GoZayaan, ShareTrip, FirstTrip, TakeoffBD and FlyGhuri — without copying their brand, copy, assets or code. The stack is a **Next.js 16.5.3 App Router** frontend (React 19.3.1, Tailwind v4, TypeScript) in `src/` and a **FastAPI** backend (Python 3.14, Pydantic v2, httpx) in `backend/` that acts as the only process allowed to talk to the client's provider API, `https://api.flybookingbd.com/v1`.

Current integration reality: the client has supplied only two public provider routes — `POST /v1/register` and `POST /v1/register/register_otp_verify` — and both are proxied. **Login, forgot/reset, real flight search, booking and payment are not connected.** Flight search returns deterministic sample inventory (explicitly flagged `sampleData: true`), `/flights/book` is a disabled preview, and placeholder content lives in `src/content/`.

## 2. System topology

```
Browser
  ├─ dev:  http://127.0.0.1:3200 (Next)  ──XHR/fetch──▶ http://127.0.0.1:8000 (FastAPI) ──HTTPS──▶ api.flybookingbd.com/v1
  └─ prod: https://<origin>/           ──/api/*──▶ reverse proxy (Caddy) ──▶ FastAPI :8000
                                        └─ everything else ──▶ Next :3000 (next start -p 3200 locally)
```

- **Dev ports:** Next `3200` (bound to 127.0.0.1 by `npm run dev`), API `8000` (uvicorn). Docker: web `.next start` on `3000`, API `8000`; `compose.yaml` publishes no host ports.
- **No Next rewrites.** The `/api/*` split is done by the external TLS proxy in production; in dev the browser calls FastAPI cross-origin, allowed by backend CORS.
- **SSR search** calls the backend through `API_INTERNAL_URL` (server side); the browser calls `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000`).
- **Modes:** `FLYBOOKING_MODE=mock` is the default and safe dev mode. `live` forwards register/verify to the provider; `ENVIRONMENT=production` refuses to start in mock mode and disables `/docs`, `/redoc`, `/openapi.json`.
- **Env contract:** backend `Settings` has 24 fields (`config.py:21-50`), 23 shown in `backend/.env.example` (`APP_NAME` missing); frontend examples define `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, `API_INTERNAL_URL` (`NEXT_TELEMETRY_DISABLED` is mentioned only in README). No secrets are stored in the repo.
- **Indexing/HSTS gates:** `NEXT_PUBLIC_SITE_URL` must be set **at build time**; otherwise `X-Robots-Tag: noindex, nofollow`, robots disallow and sitemap policy switch off. HSTS is emitted only for a production build with an `https://` site URL.
- **CSP/security headers** come from `next.config.ts` (no Next proxy/rewrites): `default-src 'self'`, `'unsafe-inline'` scripts/styles, dev-only `'unsafe-eval'`/`ws:`, `img-src 'self' data: blob:`, `frame-ancestors 'none'`, plus X-Frame-Options DENY, COOP, Referrer-Policy, Permissions-Policy, nosniff. No nonce yet.

## 3. Repository map

| Path | Contents |
|---|---|
| `src/app/` | App Router: `(site)` group (13 pages), `auth` group (3 pages), layouts, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `robots.ts`, `sitemap.ts`, `manifest.ts`, `icon.svg`, fonts, `globals.css` |
| `src/components/` | `search/` widget + combobox + travellers popover, `home/`, `flights/` results/filter/card/booking, `auth/` forms, `account-view`, `site-header/footer`, `wordmark`, `icons`, `json-ld`, `ui/styles`, `page-header`, `vertical-placeholder`, `legal-page` |
| `src/content/` | All swappable copy: `site.ts`, `home.ts`, `pages.ts`, `seo.ts` |
| `src/lib/` | `api.ts` (fetch client + SSR helper), `types.ts`, `search-query.ts` (shared validator/serializer), `selection.ts`, `session.ts`, `use-session.ts`, `format.ts`, `bd-geo.ts`, `schema.ts`, `seo.ts`, `use-today.ts` |
| `backend/app/` | `main.py` (app factory, middleware, error envelopes), `config.py`, `schemas.py`, `routers/auth.py`, `routers/catalog.py`, `upstream.py`, `mock_provider.py`, `catalog.py`, `guard.py`, `ratelimit.py`, `net.py`, `logging_config.py` |
| `backend/tests/` | 6 pytest modules + `helpers.py` |
| `e2e/` | 6 Playwright specs + `support/mock-api.ts` + `page-helpers.ts` |
| `docs/` | `api/` provider contract notes, `research/` 10 teardowns + SYNTHESIS, `audit/` 3-wave quality pass, `understanding/` this 20-report deep read |
| root | `README.md`, `DEPLOYMENT.md`, `PROJECT_BRIEF.md`, `AGENTS.md`, Dockerfiles, `compose.yaml`, `Makefile`, CI, pre-commit, env examples, `docs/SECURITY.md` |

## 4. Frontend

### 4.1 Routes (16 `page.tsx`: 13 site + 3 auth)

| Route | Rendering | State / data |
|---|---|---|
| `/` | static + client islands | home sections from `content/home.ts`; calls `/api/catalog/airlines` and `/api/catalog/airports` after hydration |
| `/flights/search` | **only `force-dynamic` page**; SSR fetch (6 s) + client refetch | calls `/api/flights/search`; sample data labelled |
| `/flights/book` | static shell; client-only | no API call; reads selection from `sessionStorage`; payment disabled preview |
| `/auth/signup` | static shell + client | live `/api/auth/register` + `/api/auth/verify-otp` (proxy or mock) |
| `/auth/login` | static shell + client | works in mock (`demo_` token); 501 in live unless `FLYBOOKING_LOGIN_PATH` is configured |
| `/auth/forgot-password` | static shell + client | permanently disabled (backend always 501) |
| `/account` | static shell + client | reads browser session only; signed-out / signed-in preview |
| `/offers` | static | sample/placeholder offers |
| `/stays`, `/holidays`, `/visa` | static | informational placeholders ("Soon" in nav), no booking flows |
| `/about`, `/contact`, `/faq`, `/terms`, `/privacy` | static | placeholder copy; legal pages marked draft; contact details are placeholder channels |
| 404, `error.tsx`, `global-error.tsx` | — | custom wordmark-only chrome; soft error returns HTTP 200 |

Additional route artifacts: `sitemap.xml` (10 URLs), `robots.txt`, `manifest.webmanifest`, `icon.svg`/`favicon.ico`, `public/og/uddol-og.png`. There is **no `middleware.ts`, no `loading.tsx`, no route handlers, no Next rewrites**. `content/seo.ts` has 17 metadata records; 7 are `noindex` (all auth, `/account`, both flight routes, `/404`); indexability is `NODE_ENV=production && NEXT_PUBLIC_SITE_URL`.

### 4.2 Shell, design system, SEO

- Root layout loads three fonts: **Instrument Serif** (display), **Manrope** (sans) via Google Fonts, and a 1,212-byte local Noto Sans Bengali woff2 subset used only for the wordmark. (`about` prints Bengali text without the font class — likely tofu.)
- `(site)/layout.tsx` has skip link + `main#main tabIndex=-1`; **auth layout has no skip link** (a wave-1 report claiming it was fixed is contradicted by source), error/404 pages drop site chrome.
- Header is a client island inside a static layout: 5 nav links, mobile disclosure menu, session greeting via `useSyncExternalStore`; footer is server-rendered. About/Contact/FAQ are reachable only from the footer (no `/flights` hub).
- Design tokens: "paper & ink" — paper `#F6F0E4`, ink `#142019`, marigold `#E8922E`, clay `#a64624` (research proposed `#B04E2A`; shipped value differs), 16 `@theme` colour vars, focus ring token, utilities `wrap`/`eyebrow`/`dashed-rule`/`ticket-edge`/`.rise` (last two unused). Reduced-motion rules exist in `globals.css`.
- SEO: `metadataFor(key)` is the single builder; root JSON-LD is only Organization + WebSite (no per-page JSON-LD, no SearchAction); OG image constant duplicated; no per-route OG images/hreflang; `sitemap.ts` derived from metadata registry; `SITE_URL` defaults to `http://localhost:3200` (dev metadata/canonical leak). Thin placeholder verticals are still indexable and in the sitemap.
- 21 client components (`use client`), mostly header, search, results/filters, booking, auth forms, account, json-ld? no — see report 16 for the full inventory.

### 4.3 Home & search widget (→ `/flights/search`)

- Home composes hero search, trust/proof strip, four destination cards, sample offers, airline strip, CTA. Airline strip falls back to 10 hard-coded real carrier names under a "Sample carrier list" caption.
- Widget defaults: one-way **DAC→CXB**, depart today+14, 1 adult, economy; round-trip return defaults depart+5; dates limited to a **330-day horizon**; it reads initial state once (stale if reused after Back/URL change).
- State: trip type tabs (one-way / round-trip / multi-city), airport combobox (code-valued, 160 ms debounced `/api/catalog/airports`, keyboard listbox/activedescendant, blur resolution, cache), date inputs, travellers popover (adults/children/infants + cabin), fare type select.
- **Multi-city is selectable but not connected**: no leg editor; inline explanation; submit is blocked server-side with "Multi-city search is not connected yet."
- URL serializer writes `from,to,depart,tripType,return(round-trip only),adults,children,infants,cabin` in that order, including defaults.
- Server validation (authoritative): known 3-letter codes and different; depart between today (Asia/Dhaka) and +330 days; round-trip `return >= depart`; infants ≤ adults; adults 1–9, children 0–8, infants 0–4, total ≤ 9; cabin one of `economy|premium_economy|business|first`; tripType one-way/round-trip/multi-city. Client checks are weaker (total travellers up to 21 allowed, infants > adults allowed, browser-local "today" frozen, return horizon checked only in widget, case-sensitive).
- Known breaks: **all four home destination cards link without `depart`, so they dead-end on "Pick a departure date."**; combobox flashes "No airports match" before load, blur races can drop selection, lookup failure silently clears; quick-route errors don't actually focus; client/server validation drift.

### 4.4 Results & booking

- `/flights/search?…` parses params → server fetch `/api/flights/search` (6 s timeout, `no-store`) → props to `FlightResults`. States: invalid/empty (no query), loading skeleton, error (retry text), success. A client refetch also exists; refreshed SSR props are ignored once the client owns state.
- Backend returns **12 outbound + 8 return international** or **10 + 6 domestic** itineraries; every set includes all four fare families (Saver/Smart/Flex/Premium Flex); refundable only Flex/Premium Flex; baggage kg domestic 20/25/25/30, international 30/35/35/40; `fareBreakdown` adult/child/infant buckets sum exactly to total (integer BDT, multiples of 10); no `seatsLeft`; `sampleData: true`.
- Client sorting: `cheapest` (adult price), `fastest` (duration), `best` (price + 55×duration + 1200×stops). Filters: stops (any/0/1), departure windows (early <06, morning 06–12, afternoon 12–18, evening 18+), airline (code regex, max 24), refundable. **Sort/filter clicks use `router.replace`, causing an SSR re-render and a fresh server search per click** (`router.replace` → RSC request); result list refreshes can double-fetch.
- Card shows fare name, baggage, stops/stop airports, refundability, overnight badge, price and sample labels. Fare selection is stored in sessionStorage key **`uddol.selection.v2`** with validation — a display snapshot only (no fare basis/token/expiry/sample flag). One-way selection navigates straight to `/flights/book`; round-trip collects outbound + return then goes.
- Booking (`/flights/book`) is a **preview**: client-only, no auth gate, one lead-passenger form (no validation, value prefill after hydration is ineffective), summary from sessionStorage (missing → "No flight selected yet"), price breakdown formatted in BDT even when totals use `formatMoney`, payment button permanently disabled with honest "not connected" copy. No booking/payment API exists.
- Notable bugs: round-trip Continue can proceed with a fare hidden by the active filters (selection keyed to query, not filter state); selection failures are silent; booking page no redirect when selection is missing; `router.replace`-driven re-search resets results; SSR timeout during `res.json()` is misclassified as non-retryable "unexpected response"; client (12 s) and SSR (6 s) transports differ and ignore `retry_after`.

### 4.5 Auth & session (frontend)

- **Signup is agency-only**, 3 sections (`01 Who you are` — title/name/email/mobile/password; `02 Your agency` — companyName/trade licenses; `03 Licence & address` — NID/passport/division→district→zone/address/zip + consent checkbox), 16 fields total. Email regex; mobile digits-only 10 (`/^\d{10}$/`, fixed `+880` prefix); password 5 rules (≥8, upper, lower, digit, symbol, any non-alphanumeric) + crypto auto-generate; zip 4 digits; NID numeric keyboard; passport uppercased.
- Submission maps 1:1 to `/api/auth/register` → upstream `/v1/register`; all 16 wire names match the contract, including `NID_Number`; backend `to_upstream()` dumps by alias. On success → OTP step: **4 code boxes** (client `/^\d{4}$/`; backend accepts 4–6), email carried from response/pending state; mock OTP is **`1234`** (revealed once in the UI with a "use 1234" hint); pending email stored in sessionStorage `uddol.signup.pending`; resend re-POSTs the full register payload. On verify → done card; message is neutral (provider message mentions "login information").
- **Login**: posts `{email, password, remember}`; gated on `/api/meta.loginAvailable`; mock mode accepts a mock-registered account and returns `access_token` (`demo_…`); live mode returns **501** unless `FLYBOOKING_LOGIN_PATH` is configured; accepts `data.access_token` or `data.token`. No Google OAuth button, no login-OTP/2FA, no `Authorization` header is ever attached. `meta` fetch failure fails open (form stays enabled).
- **Forgot password**: `/auth/forgot-password` always disabled because backend returns 501 in all modes; no reset-password page exists; `meta.resetAvailable` is hard-coded false.
- **Session**: key `uddol.session.v1`, `{token, user}` in `localStorage` when "remember me" is on (default), else `sessionStorage`; client-side shape validation/sanitization only (token ≤ 8192, email ≤ 254, names ≤ 200), no expiry, no signature, no server verification. Header greets first name/email; `/account` shows a signed-in preview plus explicit "not server-verified" notice; sign-out clears local storage only. A backend restart wipes mock users while browser sessions remain "signed in".
- Compared to **FlyGhuri auth** (reference): FlyGhuri has individual signup (6 fields) vs a 4-step business wizard (agency + user nested payload, pre-account NID/licence uploads, review), email OTP verify step, login → optional OTP/2FA modal, anti-enumeration forgot, reset via `?token=`, tokens in localStorage. Uddol implements only the agency path, simplified to one form + 4-digit OTP; no documents, review, individual signup, Google, login-OTP or reset page.

## 5. Backend

### 5.1 API surface (all under `/api`)

| Method & path | Purpose | Behaviour |
|---|---|---|
| `GET /api/health` | liveness | envelope; hides mode in production |
| `GET /api/meta` | capability flags | `data: {name, mode, loginAvailable, resetAvailable}`; public cache 300 s SWR 600 |
| `POST /api/auth/register` | proxy `/v1/register` | 64 KiB cap, JSON only, IP 5/h + email 3/h, single-flight; live forwards all 16 fields; mock creates pending user |
| `POST /api/auth/verify-otp` | proxy `/v1/register/register_otp_verify` | `{email, otp}`; IP 20/10 min + email 10/h + 5-attempt/900 s guard; success clears guard |
| `POST /api/auth/login` | mock or configured live login | body `{email, password}` (frontend `remember` dropped); live 501 without `FLYBOOKING_LOGIN_PATH`; mock returns `demo_` token |
| `POST /api/auth/forgot-password` | stub | always 501 (yet still consumes quota) |
| `GET /api/catalog/airports?q=` | airport search | catalog, cache 300 s SWR 600 |
| `GET /api/catalog/airlines` | airline list | catalog, cache 300 s SWR 600 |
| `GET /api/flights/search` | deterministic sample search | validated params; **no Cache-Control header** |

- **Middleware order (outer→inner):** `RequestContextMiddleware` → `CORSMiddleware` → FastAPI app. Request ID (accepts 8–64 safe chars or generates 32-hex; always in `X-Request-Id`), IP rate limits for POST paths, JSON content-type gate (415), 64 KiB body cap (413), response headers, exception handling. Email limits run inside routes after Pydantic validation.
- **Envelope:** `{status, status_code, message, request_id?}`; errors carry `request_id`, 429 adds `retry_after` + `Retry-After`. Validation errors show first error only → 422. `RequestContextMiddleware` catches unexpected exceptions before FastAPI's generic handler (that handler is effectively dead) and bypasses CORS middleware, so 429/413/415/500 responses lack CORS expose headers.
- **Rate limits** (in-memory, per process): register 5 IP/h + 3 email/h; verify 20 IP/10 min + 10 email/h + guard 5 attempts/900 s; login 10 IP/15 min + 10 email/15 min; forgot 5 IP/h + 3 email/h. State caps: limiter 5000 keys, guard 5000, single-flight 1024, mock 1000 entries; 60 s sweeper; **requires one uvicorn worker/replica until Redis is added**.
- **Upstream client:** httpx `AsyncClient`, base `https://api.flybookingbd.com/v1`; register/verify paths configurable and validated; login path optional; total 20 s / connect 5 s timeouts, no retries, no redirects, shared cookie jar, no response cap, no auth header. `normalise_response`: 2xx must be dict with boolean `status` (else 502); 3xx → 502; ≥400 `status:false` passes through at its HTTP status; 4xx with `status:true` → 502; non-envelope `{message}` wrapped; else 502. **Provider `200 {status:false,status_code:4}` passes through as HTTP 200** (app code preserved).
- **Auth proxy specifics:** register `note_otp_sent` only on HTTP 200 + `status:true` (e.g. 409/422 does not set it); verify uses per-email lock + single-flight keyed by OTP hash; failures consume an attempt except ≥500; no "OTP sent" precondition; provider error bodies are relayed verbatim (including raw dicts/messages).
- **Mock provider:** pending OTP `1234`, 300 s TTL; PBKDF2-HMAC-SHA256 60k iterations (runs on event loop; login hashes under lock); tokens `demo_…`, 3600 s TTL; caps 1000; retains only title/firstName/lastName/companyName; returns HTTP 400/401/404/409 (unlike live HTTP 200 + `status:false`); `validate_token` unused.

### 5.2 Sample catalog/search engine

- Inline data: 26 airports (8 BD domestic, 18 international, 15 countries), 20 airlines, 10 domestic + 18 international fixed route price bands. No cited data source; e2e fixtures duplicate a smaller curated set (6 airports, 4+2 flights) with different names.
- Seed = first 16 hex of `sha256(origin|destination|depart|cabin|salt)` (`salt` = outbound/return). Pax counts and return date **do not** affect offers; cabin does (schedules can change with cabin).
- Geography-aware stopovers (≤1.35× detour; 50%/18%), country/region carrier eligibility, 06:00–23:00 slots, `zoneinfo` conversions (departure at is origin-local, arrival destination-local, naive ISO strings; `utcOffsetMinutes` unused/stale). **Pax counts scale totals only.** Sort by adult unit price then departure.
- Bugs: return date not bounded by 330-day horizon; Gulf Air `GF` unreachable (no Bahrain airport); fare model has no taxes/fees; zero-count fare buckets carry non-zero units; itinerary IDs unique only within a result set; return flight numbers can repeat outbound; response not Pydantic-modelled.

### 5.3 Security posture (see `14-security-lens.md`)

Verified: 64 KiB caps, `extra="forbid"` schemas, post-validation email quotas, cumulative OTP guard + single-flight, CORS allow-list with `allow_credentials=False`, JSON-only POSTs, PII-light logs, docs disabled in production, prod+mock fails fast. Accepted risks documented: browser-stored session, single-worker in-memory state, CSP `'unsafe-inline'`, provider-emailed credentials.

Open gaps worth prioritising: `--no-proxy-headers` only in `Dockerfile.api` (README/Makefile/CI/live launch omit it, so loopback XFF can spoof client IP and bypass per-IP limits); full provider JSON/error messages relayed to browser; production CSP still whitelists `localhost:8000`/`127.0.0.1:8000` when `NEXT_PUBLIC_API_BASE_URL=""`; `compose.yaml` defaults `TRUSTED_PROXIES` empty behind a required proxy (one global IP bucket); `npm start` binds `*:3200`; CI actions pinned by tag, no dependency-audit job; unsalted truncated SHA-256 email fingerprint in logs; shared httpx cookie jar; verify guard can be pre-exhausted for an unregistered email; forgot-password consumes quota then 501.

## 6. Provided API contract vs implementation

The two client-provided routes fit the gateway design, with **four concrete mismatches** that will bite on first real signup:

1. **Mobile (P0 integration):** the contract's own sample mobile `7488130556` fails `^1[3-9]\d{8}$` (`schemas.py:29,54-62`) — the one and only failure when the exact sample payload is run through `RegisterRequest` offline. The frontend accepts any 10 digits and prefixes `+880`; the contract doc shows `7XXXXXXXXX`. Fix depends on the client's real rule (e.g. 10-digit local `1[3-9]\d{8}`, leading `0`, or `+880` variants — backend already accepts prefixes before normalising).
2. **Title / zone vocabularies:** the form offers `DR` (backend allows only `MR/MRS/MS` → 422); the contract sample zone `DHAKA` cannot be selected under district `DHAKA` because `bd-geo.ts` lists only thana names for 14 districts (fallback = district name).
3. **Error-status mapping:** provider application errors (`HTTP 200 {status:false,status_code:4}`) pass through as HTTP 200; the frontend cooldown triggers only on `httpStatus === 429`, so in-band provider throttling shows a message but no countdown. Either map app errors to real HTTP statuses (as research/PLAN intended) or base cooldown on envelope `status_code`.
4. **Policy drift:** frontend password policy is stricter than gateway (5 classes vs 8–128 non-blank); UI lacks max-length parity (company 160, text 80, address 240, password 128); OTP UI is 4 boxes vs backend 4–6; terms consent is required client-side but never sent (and `extra="forbid"` rejects it).

Everything else matches: all 16 field names (exact, including `NID_Number`), `{email, otp}` verify body, verify success message pass-through, URL/payload tests asserting exact upstream calls. The provided sample payload is valid on 15 of 16 fields; fixes above are required before pointing live traffic at `/api/auth/register`.

## 7. Tests, CI, deploy — verified this run

| Gate | Result at HEAD `d031037` |
|---|---|
| Backend pytest | **180 passed** (108 test functions, 6 modules), 1.34 s; `ruff check` + `ruff format --check` clean (21 files) |
| Frontend | `npm run typecheck` exit 0; `npm run lint` exit 0 (note: `eslint.config.mjs` ignores `e2e/**` and `docs/**`); `npm run build` exit 0, 4.93 s, **22/22 static pages**, 21 route entries (20 static + `/flights/search` dynamic) |
| E2E | 28 tests in 6 specs (a11y 5, auth 8, booking 5, home-search 5, results-states 4, meta 1). Default run: **27 failed / 1 passed** because Playwright 1.66.1 expects browser build `1260` while cache has `1259`. With `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium`: **28/28 passed** in 9.9 s. Mock uvicorn :8010 + Next dev :3201; API log: 20 search calls, 0 flybookingbd references. |
| CI | `.github/workflows/ci.yml` has 3 jobs (backend ruff+pytest, frontend typecheck/lint/build, e2e with mock API + next dev); **never executed** — repo has no git remote; e2e logs only upload `playwright-report/`, not traces/test-results |
| Docker | `Dockerfile.api`: Python 3.14-slim + uv 0.12.9, non-root uid 10001, single worker, `--no-proxy-headers`; `Dockerfile.web`: multi-stage Node 26, `NEXT_PUBLIC_*` build args, `next start :3000`; compose publishes no ports |

Backend tests isolate upstream via `Settings(_env_file=None, mode="mock", environment="test")` and inject `httpx.MockTransport` into `create_app(settings, transport)` — no network. E2E uses `page.route('**/api/**')` mocked fixtures; because `/flights/search` is SSR-first, `page-helpers.ts` edits the query to force a client-side fetch that Playwright can intercept.

Known test/CI risks: browser revision drift breaks `npx playwright test` locally; fixed dates `2027-03-10/11` in fixtures become past dates after March 2027; `meta.spec.ts` silently skips on any 404; fixtures drift from backend DTOs and `resetAvailable`; no frontend unit tests, no Python type-check, no coverage, Chromium only, no axe; E2E exercises `next dev` not the production build; CI has no remote.

## 8. Quality state (audit trail at HEAD)

- **Wave 1:** 150 findings — 2 P0, 53 P1, 82 P2, 13 P3 across 10 disciplines. **Wave 2:** one commit (`d031037`, 129 files, +12,561/−2,314) closed 1/2 P0 and 48/53 P1. **Wave 3 so far:** 64 findings across 7 of 8 reviewers — 1 P0, 9 P1, 30 P2, 24 P3 (labels 30 REMAINING / 33 NEW / 1 REGRESSION); `wave3/03-qa/` is **empty** and all wave-3 files are untracked.
- **Only open P0 (audit): `PH-01`** — live agency signup collects NID/passport/licences while `/terms`/`/privacy` are labelled drafts ("final text pending"); gate registration or publish a minimum privacy notice. This is a product/legal decision, not just code.
- **Nine open P1s:** `SEC3-01` proxy flag drift (XFF rate-limit bypass); `A11Y-01` residual contrast (footer `paper/45` 4.04:1; `marigold-deep` on ink 3.10–3.11:1; wordmark); `A11Y-05` signup error-summary links below 24 px target; `UIX-01` raw `mm/dd/yyyy` visible beside formatted dates; `UIX-02` edit-search form stays open above results; `UIX-03` marigold-deep contrast regression; `PH-02` home destination cards dead-end; `PH-03` placeholder support email presented as a channel; `CR-01` signup `DR`/mobile schema mismatch.
- **Code-review residuals (from the 20 reports):** `CR-02/03` SSR state + refetch bugs; `CR-04` stale widget initial state; `CR-05` browser-local "today"; `CR-10` SSR timeout misclassification; `DVO3-02` empty `NEXT_PUBLIC_API_BASE_URL` fallback bug (`??` on empty string); `DVO3-04` compose stop grace; `DVO3-05` misattributed headers in DEPLOYMENT; `SEP-*` auth-notice CLS (0.0875–0.0941), duplicate prefetch, italic font, empty SSR dates, 3 post-hydration catalog calls.
- **Resilience issues (`20-backend-resilience.md`):** per-process state → single worker; XFF uses only right-most hop; verify attempts cumulative (pre-exhaustion); PBKDF2 blocks event loop and serialises mock logins; httpx has no total deadline/pool-exhaustion 504/no retries; middleware 500 path missing CORS expose; mock provider state lost on restart.
- **Accessibility (`15-a11y-lens.md`):** skip links (site only), combobox/listbox ARIA, travellers dialog focus trap, results live regions and error summary all implemented; residual failures are the contrast cluster, target size, mobile filters sheet without dialog semantics/focus trap, focus loss on Edit search/retry, combobox Escape/Tab draft loss, auth/404/error no skip link, unlabelled asides, booking `<dl>` invalid, marquee pause missing.
- **Performance (`16-performance-lens.md`):** all routes static except `/flights/search`; no `loading.tsx` and Suspense never streams (data awaited); server fetch `no-store`; backend caches only `/api/meta` + `/api/catalog/*` (not search); header prefetches both desktop and hidden mobile nav (15 RSC requests/7 paths measured); italic font 15,984 B loaded everywhere; home SSR dates empty + 3 catalog calls after hydration; no `next/image` usage; deps are only next/react/react-dom (low bundle risk).

## 9. Reference/research context (why things look this way)

Ten teardown reports found the five reference sites are effectively one template in five hues; Uddol deliberately differentiates by genre ("paper & ink" editorial) rather than colour. Capability expectations: tabbed home with search, offers, top routes/airlines, trust/compliance footer; results with filters/sort/fare families; booking funnel through passenger details/payment. FlyGhuri auth is the UX model for `/auth/signup` + `/auth/login`. **Provider research found only the two register routes; login/search/booking/payment endpoints are undocumented 404s, and provider errors are HTTP 200 envelopes.** Hard rules from `PROJECT_BRIEF.md`: no copied logos/copy/assets/code, placeholders centralized in `src/content/`, never POST real personal data to the live provider.

## 10. Client dependencies & open questions

Ask the client (blocking for the next integration step):

1. **Mobile format** — is `7488130556` valid? Exact rule (10-digit `1[3-9]\d{8}`, leading `0`, `+880`)?
2. **OTP** — length (4 vs 6), TTL, resend semantics (re-posting `/register` safe? invalidates old OTP?), attempt caps, full `status_code` catalogue (duplicate email, wrong/expired OTP, throttling), whether failures ever use non-200 HTTP.
3. **Validation policy** — password rules; required vs optional company/licence fields (is `/v1/register` agency-only?); max lengths; allowed titles (`DR`?); whether division/district/zone are free text or a canonical list (is `DHAKA/DHAKA/DHAKA` valid?); zip/name/licence patterns; whether terms consent must be recorded server-side.
4. **Login** — endpoint, method, payload (accepts `remember`?), response shape (`data.access_token` vs `data.token`, expiry/refresh, user fields), auth scheme for future calls (Bearer/cookie), rate limits, sandbox agency.
5. **Forgot/reset** — endpoints, payloads, token delivery; no reset-password page exists yet.
6. **Product/legal decisions** — publish real Terms/Privacy (or gate live signup for PH-01); whether a staffed support channel exists; whether placeholder verticals should be indexed; home "from" prices policy.
7. **Ops** — confirm single-worker deployment until Redis; proxy trust configuration (`TRUSTED_PROXIES`, `--no-proxy-headers` everywhere).

## 11. Deep-read report index

| # | File | Focus |
|---|---|---|
| 01 | `01-architecture-build.md` | topology, env, Docker/CI, build config, docs drift |
| 02 | `02-app-shell-seo.md` | layouts, routes, metadata/JSON-LD/robots/sitemap, tokens |
| 03 | `03-home-search.md` | home sections, widget state/validation/URL contract, combobox |
| 04 | `04-results-booking.md` | SSR search, filters/sort, fare cards, selection, booking preview |
| 05 | `05-auth-frontend.md` | signup/OTP/login/forgot/account/session, FlyGhuri comparison |
| 06 | `06-backend-core.md` | middleware, endpoints, envelopes, proxy, mock, search engine |
| 07 | `07-tests-e2e.md` | pytest isolation, Playwright mocks/specs, CI gaps |
| 08 | `08-research-synthesis.md` | 10-site research distilled, requirements ledger, client-owed list |
| 09 | `09-audit-state.md` | wave 1/2/3 counts, closure, open P0/P1, definition of outstanding |
| 10 | `10-routes-content-matrix.md` | 16-route matrix, content modules, honest labels, link integrity (0 broken) |
| 11 | `11-verification-run.md` | **executed gates**: 180 pytest, typecheck/lint/build, E2E 28/28 workaround |
| 12 | `12-catalog-engine.md` | datasets, seed, timetable, fares, mock provider mechanics |
| 13 | `13-api-integration-gap-map.md` | register/verify contract matrix, sample payload failure, login needs |
| 14 | `14-security-lens.md` | threat model, controls, accepted risks, ranked gaps |
| 15 | `15-a11y-lens.md` | WCAG 2.2 AA reading, keyboard/focus walkthrough, 20 issues |
| 16 | `16-performance-lens.md` | render/cache map, 21 client islands, fonts/prefetch/CLS |
| 17 | `17-consistency-audit.md` | claim check against source; corrections and contradictions |
| 18 | `18-ux-journeys.md` | end-to-end journeys, dead ends, state loss |
| 19 | `19-frontend-code-quality.md` | state duplication, dead code, hotspots, TS/ESLint gaps |
| 20 | `20-backend-resilience.md` | concurrency, per-process state, timeout/exception analysis |
