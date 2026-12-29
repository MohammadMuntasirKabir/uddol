# Wave 2 — implementation plan (from wave-1 audits)

Source: 10 audit reports in `docs/audit/wave1/*/report.md` + `findings.json` (~151 findings).
Rule of thumb: all **P0/P1** get fixed now; the high-value **P2** items listed per workstream get
fixed now; everything else stays in the backlog at the bottom. When a finding's wording here is
terse, read its entry in the owning report's `findings.json` (it has evidence + fix detail).

## Shared contracts (agreed before implementation)

These names/signatures are frozen so parallel workstreams compose. Do not rename them.

### Backend wire contract (owner: WS1)

- `GET /api/meta` → `data: { name, mode, loginAvailable, resetAvailable }` (`resetAvailable: false` for now).
- `Itinerary` (in `data.itineraries` / `data.return_itineraries`):
  - **remove** `seatsLeft`.
  - **add** `fareBreakdown: { adults:{count,unit,subtotal}, children:{...}, infants:{...} }` — `unit`/`subtotal`
    are integer BDT; `subtotal` sums exactly to `totalPrice.amount`.
  - `fareName` ∈ `Saver | Smart | Flex | Premium Flex` (all reachable); `refundable = true` for Flex / Premium Flex.
  - `departure.at` = Dhaka local ISO; `arrival.at` = destination local ISO; absolute arrival must always be
    after absolute departure; flight numbers unique within a result set; stops realistic for the regions.
- `GET /api/flights/search` validation (422 envelope + `request_id`, message user-readable):
  from/to known 3-letter codes & different; `depart` ≥ today (Asia/Dhaka) and ≤ today+330d;
  `tripType` ∈ one_way/round_trip/multi_city (multi_city → "Multi-city search is not connected yet.");
  `round_trip` requires `return` ≥ depart; infants ≤ adults; adults 1–9, children 0–8, infants 0–4, total ≤ 9;
  `cabin` ∈ economy/premium_economy/business/first.
- Envelopes everywhere incl. 404/405/413/429/500; every error envelope carries `request_id`.
- Body-size cap 64 KiB for JSON POSTs → 413 envelope. Rate limits: IP limits in middleware; email limits inside
  routes **after** validation (so malformed bodies cannot burn someone else's email quota); Content-Type checked
  case-insensitively. Cache headers: `Cache-Control: public, max-age=300, stale-while-revalidate=600` on
  `/api/catalog/*` + `/api/meta`; `no-store` on POST and `/api/health`.
- `FLYBOOKING_MODE: Literal["live","mock"] = "mock"` (safe default); `.env.example` keeps `mock` for dev with a
  comment showing `live` for production. The running :8000 server is still live-mode and old code until the
  superbrain restarts it — frontend agents must treat the new fields as optional.

### Frontend lib contract (owner: WS2)

```ts
// src/lib/api.ts
export const API_BASE: string;
export type ApiResult<T = unknown> = Envelope<T> & { httpStatus: number; networkError: boolean; retryAfter?: number };
export function apiFetch<T = unknown>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<ApiResult<T>>;
export function postJson<T = unknown>(path: string, payload: unknown): Promise<ApiResult<T>>;
```
- default timeout 25 000 ms; honours a caller-supplied `init.signal`; timeout → `status_code 504`; network failure →
  `status_code 0` with the message `"We couldn't reach the server. Check your connection and try again."` (no host/port).
- Only an object with `typeof status === "boolean"` and `typeof message === "string"` counts as an envelope;
  anything else (HTML 200, list, empty 204) → `status:false`, `status_code: httpStatus`, message
  `"The server sent an unexpected response. Please try again."` — never a success.
- `retryAfter` read from body `retry_after` or `Retry-After` header. GET requests use default HTTP caching; POST → `no-store`.

```ts
// src/lib/types.ts
export type FareBucket = { count: number; unit: number; subtotal: number };
export type FareBreakdown = { adults: FareBucket; children: FareBucket; infants: FareBucket };
// Itinerary: no seatsLeft; fareBreakdown?: FareBreakdown (optional until live backend restart)
// Envelope: retry_after?: number;  MetaData: { name; mode: "live"|"mock"; loginAvailable: boolean; resetAvailable: boolean }

// src/lib/session.ts
export function getSession(): Session | null;                 // validates shape; reads local then session storage
export function setSession(session: Session, opts?: { persist?: boolean }): void; // true → localStorage, false → sessionStorage
export function clearSession(): void;
export function subscribeSession(cb: () => void): () => void;
export function isValidSession(value: unknown): value is Session;

// src/lib/selection.ts
export function saveSelection(s: Selection): void;
export function readSelection(): Selection | null;           // deep shape validation; never throws; corrupt → null

// src/lib/format.ts
export function isStrictIsoDate(value: string): boolean;     // real calendar date; formatters return "—" on bad input
// src/lib/search-query.ts
export function validateSearchQuery(q: SearchQuery, todayIso: string): string[]; // [] = ok; user-facing messages
```

### Design tokens (owner: WS8 — everyone else consumes, never edits globals.css / ui/styles.ts)

- Keep every existing token/utility name (`wrap`, `eyebrow`, `ticket-edge`, `dashed-rule`, `font-display`, `font-bengali`).
- New/changed: `--color-ink-mute` and `--color-clay` darkened to ≥ 4.5:1 on paper & paper-soft; new
  `--color-marigold-deep` (≥ 4.5:1 on paper; use for **accent text** like `text-marigold-deep`, numerals, eyebrow,
  links) and `--color-focus = var(--color-marigold-deep)` for focus outlines; `--color-line-strong` (≥ 3:1 on
  paper-soft, for control borders); `.skeleton` utility (visible on paper-soft, static under reduced motion).
- `inputClass` uses `border-line-strong`, focus ring in `marigold-deep`, placeholder text ≥ 4.5:1.
- `globals.css`: global `:focus-visible` fallback outline in `--color-focus`; `@media (prefers-reduced-motion: reduce)`
  also disables `.animate-pulse`, `.rise`, `.drift`.
- New file `src/app/fonts/noto-sans-bengali-subset.woff2` (Google Fonts `text=উড়াল` subset, weight 500). WS7 imports it
  with `localFont({ src: "./fonts/noto-sans-bengali-subset.woff2", weight: "500", variable: "--font-noto-bengali", display: "swap" })`
  and drops the `Noto_Sans_Bengali` Google import.

### SEO contract (owner: WS7 — superbrain adds per-page exports at integration)

```ts
// src/lib/seo.ts
export const SITE_URL: string;   // NEXT_PUBLIC_SITE_URL || "http://localhost:3200"
export const IS_INDEXABLE: boolean; // NODE_ENV === "production" && Boolean(process.env.NEXT_PUBLIC_SITE_URL)
export type SeoKey = "home"|"offers"|"about"|"contact"|"faq"|"stays"|"holidays"|"visa"|"terms"|"privacy"
  |"flightsSearch"|"flightsBook"|"account"|"signup"|"login"|"forgotPassword"|"notFound";
export function metadataFor(key: SeoKey): Metadata; // unique title/description; canonical when indexable; robots noindex,nofollow for utility/auth keys
```
- WS7 owns: `src/lib/seo.ts`, `src/lib/schema.ts`, `src/content/seo.ts`, `src/components/json-ld.tsx`,
  `src/app/layout.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/manifest.ts`, root `.env.example`,
  `.env.production.example`, `next.config.ts`, `public/og/uddol-og.png`.
- WS7 must **not** edit route `page.tsx` files (superbrain adds `export const metadata = metadataFor("...")` later).
- `next.config.ts` also gets: `allowedDevOrigins: ["127.0.0.1", "localhost"]`, `poweredByHeader: false`, security headers
  (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy`, COOP, HSTS in
  production, a pragmatic CSP allowing `'self' 'unsafe-inline'` scripts/styles, `data:` fonts/images, and `connect-src`
  to `NEXT_PUBLIC_API_BASE_URL` origin + `ws:` in dev only).
- WS7 does not own `package.json`, `eslint.config.mjs`, or `backend/**`.

## Workstreams (one owner per file set — never edit outside it)

### WS1 `backend` — backend/** (app, tests, pyproject, uv.lock, backend/.env.example)

Findings: BE-01…BE-15, SEC-01/02/03/05/07/08/09/11/13/14, DVO-02/03/05/06/08, PROD-07/08/12/13 (data side),
QA-04/06/14 (API side). Implement the backend wire contract above plus:
- config validation (`Literal["live","mock"]`, URL/path/bounds, cached settings); default mode `mock`.
- upstream normalise rewrite + tests (2xx non-envelope, 3xx, 4xx envelope/non, 5xx, timeouts).
- logging module (stdlib, request_id context, startup/upstream/auth/rate-limit/unhandled exception logs; never bodies).
- middleware order & exception handling so 500/404/405 responses still carry `X-Request-Id` + CORS headers.
- OTP guard: cumulative attempts (not reset by resend), counts verify attempts even without pending record,
  TTL + max entries; transport failures (502/504) don't consume attempts; success clears. Bounded limiter/guard/mock
  structures; mock stores no plaintext password, tokens expire.
- catalog: fare families all reachable + refundable flags + `fareBreakdown`; no `seatsLeft`; geography-aware stopovers,
  unique flight numbers, absolute arrival-after-departure; date/traveller/horizon validation; Asia/Dhaka "today".
- `/api/meta` gains `resetAvailable: false`; docs disabled when `ENVIRONMENT=production`.
- pyproject.toml (deps + dev pytest/ruff, ruff config, pytest config with `pythonpath=["."]`), delete requirements*.txt &
  pytest.ini, run `uv lock`; run `.venv/bin/python -m pytest -q` (≥45 tests) and `uvx ruff check backend` clean.
- Tests: every fix above has a test (config validation, CT case, body cap 413, caching headers, 404/405 envelopes,
  fare breakdown sums, fare family coverage, refundable, no seatsLeft, date rules, geography sanity, mock no plaintext).

### WS2 `core-lib` — src/lib/{api,types,format,search-query,session,selection,use-session,use-today}.ts

Findings: FE-03/05/07/08/09/15, QA-02/03/06/08/12, UI-02, PERF-08/12, SEC-06/14. Implement the lib contract above;
no React component edits. Keep every existing export working for current callers (compile must stay green once other
workstreams land). Session storage versioned; remember-me = `{persist:false}` → sessionStorage; corrupted entries are
ignored & cleared. `readSelection` validates deep shape (itinerary id/airline/departure.arrival/price numbers) so
`/flights/book` can never crash on tampered storage. `validateSearchQuery` covers: missing/invalid codes, same airports,
invalid date, past depart, >330d horizon, round-trip missing/earlier return, traveller bounds.

### WS3 `shell-content` — header, footer, wordmark, (site) layout + home + static pages + content/* + error boundaries

Files: `src/app/(site)/layout.tsx`, `src/app/(site)/page.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx` (new),
`src/app/global-error.tsx` (new), `src/components/{site-header,site-footer,wordmark,page-header,legal-page,vertical-placeholder}.tsx`,
`src/components/home/airline-strip.tsx`, `src/app/(site)/{offers,about,contact,faq,terms,privacy,stays,holidays,visa}/page.tsx`,
`src/content/{home,site,pages}.ts`.
Findings: PROD-01/03/05/06/11/14/15, A11Y-06/07(site)/10/13, FE-01/10/11, UI-07/12(offers), PERF-05/09/13(part),
SEO-14/15, QA-15.
- Remove every unverifiable claim ("Licensed & accountable", "accredited airlines", "people who pick up the phone",
  the dead `tel:` link). Replace with honest, specific placeholder copy (e.g. trust 03: "Straight about what's live —
  sample fares are labelled, unconnected steps say so").
- Position Uddol honestly: agency accounts open (header CTA "Agency sign-up"), traveller features rolling out; say so
  where relevant. No internal notes / provider names in user-facing copy.
- Sample-fare labelling: visible "Sample fares" chip/badge near results triggers and pricing; destination cards say
  "sample from"; offers marked "Sample — not redeemable" and no fake "Use it" coupon action.
- Navigation: show desktop nav ≥ lg, hamburger < lg (768–1023 currently dead); mobile menu Escape + aria-controls;
  skip link + `<main id="main">`; Bengali text `lang="bn"`; remove the `rise` opacity animation from hero (LCP);
  footer/wordmark links `prefetch={false}`; pause airline marquee when reduced-motion/offscreen (CSS ok).
- Static pages: consistent headings/widths, FAQ questions as headings, 404 metadata placeholder; error boundaries with
  a calm retry UI.

### WS4 `search-widget` — src/components/search/** only

Findings: UI-03/05/11/12, A11Y-01(search)/08/09/11, FE-04/05, QA-05, PROD-05(widget)/13(widget), UI-07(widget).
- Travellers popover: mobile bottom-sheet (fixed, backdrop, Done, focus trap-lite, return focus), desktop anchored
  popover that flips above when short on space; `role="dialog"` + label; ≥44px touch targets; Escape/outside click.
- Dates: label stays "Departure"/"Return"; add a caption under each date field with `formatDateWithWeekday(...)`
  (resolves the conflicting nested format); strict date validation (past/horizon/return<depart) on change+submit;
  `min`/`max` attributes (today .. today+330).
- Combobox: correct ARIA lifecycle (aria-controls only when open or hidden listbox, activedescendant reset, live
  status "N airports"), exact 3-letter code resolves even on fast blur (async lookup before reverting), clear errors.
- Drop `role="tablist"` misuse → buttons with `aria-pressed` + labelled panel; Multi city gets a visible "soon" tag and
  keeps its validation message; search error uses `role="alert"` linked via `aria-describedby`; focus ring tokens from WS8.
- Include "Sample inventory" in the widget helper line. Do not edit home page or lib files.

### WS5 `results-funnel` — flights pages + src/components/flights/**

Files: `src/app/(site)/flights/search/page.tsx`, `src/app/(site)/flights/book/page.tsx`,
`src/components/flights/{flight-results,flight-card,filter-panel,booking-view}.tsx`.
Findings: PERF-02/03, UI-02(ui)/04/06(part)/09/10/11/13, A11Y-02/03/12/14, FE-06, QA-02(ui)/04/05/06/09/10/14, PROD-07/08(ui)/
12(ui)/13(ui)/10, SEO-08, PROD-05(results).
- **SSR results**: make `/flights/search` a server component that reads `await searchParams`, validates via
  `parseSearchQuery`+`validateSearchQuery`, fetches the API server-side (`process.env.API_INTERNAL_URL ?? NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"`,
  6s timeout) and passes `initialQuery/initialData/initialError` into the client `FlightResults`; client skips its first
  fetch when initial data exists and refetches on later query changes (keep Suspense + loading fallback). Route becomes dynamic — fine.
- Clear states: invalid/empty query ("Start a flight search" + widget), backend 422 message, network error (friendly copy
  from lib) with retry only when retryable, round-trip with zero return legs = explicit error (never silent one-way),
  empty filter state, loading skeleton matching real card geometry with visible contrast + `aria-busy` + `role="status"` text.
- URL-serialise filters & sort (shareable/back-safe): e.g. `sort=cheapest`, `stops=0`, `airlines=BG,BS`, `window=morning`,
  `refundable=1`; default states omitted; use `router.replace(..., {scroll:false})`.
- A11y: results live region ("10 flights found"), filter/sort announcements, flight-specific button names
  ("Select BG 210, 23:00–00:07, ৳ 4,690"), remove invalid loader aria-label, `scroll-mb` so the sticky bar never covers
  the focused Select, reduced-motion skeletons, filter controls ≥44px touch targets, mobile filter panel with active
  count + "Show N flights" close, sticky sort row on mobile, single H1, one Filters heading.
- Cards: remove `seatsLeft`; show `fareBreakdown` on booking (adults/children/infants with graceful fallback if absent);
  refundable chips reflect data; harmonise selected/primary states with WS8 tokens.
- Booking: `readSelection()` null-safe empty state; Back link = `Link` to `/flights/search?<query>`; reserved min-height
  so the sessionStorage skeleton swap has ~zero CLS; autocomplete/name attributes; honest unconnected copy (no "Almost
  ready for take-off" promise unless accurate — keep it calm).

### WS6 `auth-account` — auth pages + src/components/auth/** + account

Files: `src/app/auth/**`, `src/components/auth/**`, `src/components/account-view.tsx`, `src/app/(site)/account/page.tsx`.
Findings: PROD-02(consent)/04/15, UI-01/06(part)/13/14/15, QA-01/08(part), FE-07/09/12/13(optional)/15(part),
A11Y-01/05/07/09/15, SEC-06(ui)/15(ui)/16.
- Availability gates: fetch `/api/meta`; when `loginAvailable === false` disable login submit + clear notice; same for
  forgot-password using `resetAvailable === false`; signup success step links to sign-in only when available, otherwise
  explains login opens when the provider endpoint is connected (and that login details arrive by email). Show the notice
  before submit, not after.
- Signup: explicit consent line (draft Terms/Privacy + details shared with the booking provider for verification);
  OTP step survives reload/Back via sessionStorage `{email}` (resume verification; resend only when form payload is in
  memory, otherwise prompt to re-enter details); errors bound with `aria-invalid` + `aria-describedby` + error summary
  with links + focus to summary/first invalid; password checklist textual state (Met/Not met) + polite live summary;
  auto-generate via `crypto.getRandomValues`; auth tabs `aria-pressed` buttons (or full tab semantics); left panel
  sticky/own scroll (no 1534px stretch); `<main>`+single H1; `lang="bn"` on Bengali text; calm honest copy, no
  provider names/internal notes; placeholders use example.com; 429 → retry-after cooldown messaging.
- Login: Remember me → `setSession(..., {persist: remember})`; require a token string from the envelope (no fabricated
  token); no fake signed-in session on unexpected responses.
- Account: explain browser-local session honestly; noindex handled later.

### WS7 `seo-infra` — SEO libs/pages, root layout, next.config, root env files, OG image

Files: `src/app/layout.tsx`, `src/lib/seo.ts`, `src/lib/schema.ts`, `src/content/seo.ts`, `src/components/json-ld.tsx`,
`src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/manifest.ts`, `public/og/uddol-og.png`, `next.config.ts`,
`.env.example`, `.env.production.example`. Findings: SEO-01…07/10(keys)/11/12(keys), SEC-04, FE-02, PERF-10, DVO-04(next config part).
Follow the SEO contract above; implement metadataFor for all 17 keys with unique, honest titles/descriptions (no
"Placeholder copy — final content pending" in meta descriptions; keep utility/auth pages noindex; static pages
indexable only when IS_INDEXABLE). JSON-LD: Organization + WebSite only (no fake ratings/addresses). OG image: build a
branded 1200×630 HTML and screenshot it with Chromium into `public/og/uddol-og.png`. Security headers + CSP per contract
(verify pages still load on :3200 in dev after the change — HMR websocket must work).

### WS8 `design-system` — a11y tokens, shared styles, icons, Bengali font subset

Files: `src/app/globals.css`, `src/components/ui/styles.ts`, `src/components/icons.tsx`, `src/app/fonts/noto-sans-bengali-subset.woff2`.
Findings: A11Y-04/12, UI-04(css `.skeleton`)/06/08(tokens/minimal utilities)/09, UI-11(shared classes), PERF-01(part),
PERF-06, PERF-13(css part), SEC(focus). Implement the token contract above with **measured** contrast ratios (compute
WCAG ratios and state them in your notes); don't change existing class names; keep utility classes' semantics stable.
`--color-ink-mute`, `--color-clay`, new `--color-marigold-deep`, `--color-focus`, `--color-line-strong`.
`inputClass`/`secondaryButtonClass`/`primaryButtonClass`/`textLinkClass` updated for AA borders, ring, focus, and ≥44px
touch heights where reasonable. Add `.skeleton` and reduced-motion rules. Download the Google Fonts `text=` subset of
"উড়াল" (weight 500) into `src/app/fonts/noto-sans-bengali-subset.woff2` (verify it is a valid woff2 and small; note byte size).

### WS9 `qa-tests` — Playwright E2E harness + package.json scripts/deps

Files: `package.json`, `package-lock.json`, `playwright.config.ts`, `e2e/**`, `eslint.config.mjs`.
Findings: QA-13, DVO-07/10(scripts), SEC-10 (`dev` binds 127.0.0.1), QA-11(doc).
- `npm i -D @playwright/test`; config: testDir `e2e`, baseURL `http://localhost:3200` (env `E2E_BASE_URL`), chromium project,
  `launchOptions.executablePath` from `PLAYWRIGHT_CHROMIUM_PATH` env, trace on first retry, reporter list+html (gitignored).
- Scripts: `dev` (`next dev -H 127.0.0.1 -p 3200`), `build`, `start`, `lint`, `typecheck`, `test:e2e` (`playwright test`),
  `test:e2e:headed` optional.
- Specs (intercept `/api/**` with `page.route` where auth/sample data is needed, so tests need no backend):
  `home-search.spec.ts` (search widget → results via mocked envelope; one-way + round-trip; sort/filter URL sync),
  `results-states.spec.ts` (500 envelope, aborted network via route, invalid params, zero results),
  `booking.spec.ts` (select → book summary with mocked fareBreakdown; back link; tampered sessionStorage → graceful empty),
  `auth.spec.ts` (signup validation, OTP step via mocked register/verify, wrong OTP, done → sign-in state, login
  unavailable notice/disabled in live-like meta, forgot-password notice, mock-mode login + remember-me + sign out,
  429 retry-after message), `a11y-smoke.spec.ts` (keyboard: skip link, combobox select, travellers Escape, mobile menu
  Escape; no axe dependency), `meta.spec.ts` (robots/sitemap/manifest/OG respond as expected once WS7 lands; tolerate
  404 notes if WS7 not merged yet). Keep specs resilient to copy tweaks (role/label based).
- Run what you can at the end (`PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium npx playwright test`) and report pass/fail
  honestly — other workstreams are editing concurrently, expect transient failures; record them in your notes.

### WS10 `devops-docs` — CI, tooling, deployment docs, README, notices

Files: `.github/workflows/ci.yml`, `Makefile`, `.pre-commit-config.yaml`, `.nvmrc`, `.python-version`, `.editorconfig`,
`DEPLOYMENT.md`, `Dockerfile.api`, `Dockerfile.web`, `compose.yaml`, `.dockerignore`, `THIRD_PARTY_NOTICES.md`,
`docs/SECURITY.md`, `README.md`. Findings: DVO-01/04/06/09/10/11/12/13/14, SEC-09/10/12(deployment notes), BE-14(docs).
- CI: backend job (Python 3.14, uv sync --frozen, ruff check, pytest), frontend job (Node 24/26, npm ci, typecheck, lint,
  build), e2e job (optional, `npx playwright install --with-deps chromium`, route-mocked specs need only web + mock API
  env; document assumptions). Keep YAML realistic and self-consistent with the scripts WS9 adds and pyproject WS1 adds.
- Makefile targets (`install`, `dev`, `api`, `lint`, `typecheck`, `test`, `test-e2e`, `build`), `.editorconfig`, pre-commit
  (ruff + eslint + basic hooks), `.nvmrc`/`.python-version` pinning, Dockerfile.api (python 3.14-slim, uv, single worker
  uvicorn, non-root), Dockerfile.web (multi-stage next build/start), compose with same-origin reverse proxy note (Caddy
  optional), `.dockerignore`.
- `DEPLOYMENT.md`: topology (Next + FastAPI + Caddy TLS, same-origin `/api` proxy recommended), env contract incl.
  `NEXT_PUBLIC_SITE_URL`, `API_INTERNAL_URL`, `FLYBOOKING_MODE=live`, `FRONTEND_ORIGINS`, `ENVIRONMENT=production`,
  single-worker constraint for in-memory limits/OTP guard (Redis note for multi-worker), health checks, logging,
  indexing gate, release checklist. `docs/SECURITY.md`: threat summary, controls, accept-risks (localStorage session until
  provider login lands, single-process OTP guard), responsible disclosure placeholder.
- README: rewrite to final state (what it is, quick start mock default + how to switch live, env tables, scripts/make,
  tests, E2E, CI, architecture, security, deployment link, content swap guide, research/audit links, accurate
  verification log — no invented results). Font OFL notice in `THIRD_PARTY_NOTICES.md` (Instrument Serif, Manrope, Noto
  Sans Bengali subset; Google Fonts OFL). Do not add a project LICENSE (owner decision).

## Accepted for now (do not implement in wave 2)

- Real provider login/search/booking/payment, individual signup endpoint, password reset endpoint.
- Full fare-family selector UI / fare-per-date calendar strip (keep fare-family naming honest in sample data instead).
- Multi-worker/shared OTP + rate-limit state (document single-worker constraint; Redis later).
- Bangla locale / hreflang (note as open question; only `lang="bn"` on Bengali words).
- Nonce-based CSP (documented pragmatic CSP with `'unsafe-inline'`; tighten later).
- Server-side "today" emission for the widget dates (static build constraint; keep client `useToday`).
- Splitting `signup-form.tsx` into many files (optional only if low-risk).

## Wave-2 working rules

- Only edit files in your ownership list + `docs/audit/wave2/<NN>-<slug>.md`. Other agents edit concurrently; if a
  check fails because of a file you don't own, wait, retry once, note it, move on.
- No `next build`, no stopping/restarting :3200 or :8000, no `git commit`. Backend owner may run a throwaway uvicorn on
  :8021 and must kill it. Only WS9 installs npm packages; only WS1 runs uv/uvx/pytest.
- Write `docs/audit/wave2/<NN>-<slug>.md`: findings addressed (IDs), files changed, checks run + exact results,
  deviations from plan, anything left for the superbrain (e.g. metadata exports). Final answer ≤ 200 words: notes path,
  files changed count, checks status, top risk.
- Visual identity: paper & ink; no new colour families; keep it calm and editorial. No reference copying. Honesty rules
  from `docs/audit/README.md` still apply.
