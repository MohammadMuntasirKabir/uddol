# Frontend architecture — Uddol web app

Source-verified 2026-12-31 against `src/`, `package.json`, `next.config.ts`, `Makefile`, `eslint.config.mjs`, `tsconfig.json`, `playwright.config.ts`, and `e2e/`. No backend code was changed or relied on for claims about UI behaviour. Companion design docs: `docs/design/DESIGN-SYSTEM.md`, `docs/design/COMPONENT-CATALOG.md`, `docs/design/ACCESSIBILITY.md`.

## 1. Stack at a glance

| Area | Choice | Evidence |
|---|---|---|
| Framework | Next.js `16.5.3` App Router | `package.json` |
| UI runtime | React `19.3.1`, React DOM `19.3.1` | `package.json` |
| Language | TypeScript `^5`, `strict: true`, `@/*` → `src/*` | `tsconfig.json` |
| Styling | Tailwind CSS `4.3.3` via `@tailwindcss/turbopack`, single `globals.css` with `@theme inline` tokens | `package.json`, `next.config.ts`, `src/app/globals.css` |
| Fonts | `next/font/google` Manrope + Instrument Serif; `next/font/local` Noto Sans Bengali subset | `src/app/layout.tsx`, `src/app/fonts/` |
| Runtime deps | No state, data, form or UI libraries; only Next/React | `package.json` |
| Lint | ESLint `^10` with `eslint-config-next` core-web-vitals + TypeScript | `eslint.config.mjs` |
| Tests | Playwright E2E only; no unit/component runner | `package.json`, `playwright.config.ts` |
| Node / Python toolchain | Node 26 (`.nvmrc`), Python 3.14 (`.python-version`, backend only) | repo root |
| Dev servers | Next dev `127.0.0.1:3200`; FastAPI `127.0.0.1:8000` | `package.json`, `Makefile` |

There are no Next route handlers under `src/app/api`; every data call goes to the separate FastAPI service. Browser calls use `NEXT_PUBLIC_API_BASE_URL` (or same-origin `/api/*` when it is empty in production); server-rendered pages use `API_INTERNAL_URL` / an absolute `NEXT_PUBLIC_API_BASE_URL`.

## 2. Repository shape

```
src/
  app/                       App Router routes, layouts, boundaries, metadata routes
    (site)/                  Public site route group (shared header/footer shell)
    auth/                    Auth route group (split-panel shell; no site header/footer)
    layout.tsx               Root HTML, fonts, metadata, viewport, JSON-LD
    globals.css              Tailwind import, tokens, base rules, utilities, motion
    error.tsx / global-error.tsx / not-found.tsx
    robots.ts / sitemap.ts / manifest.ts
  components/
    account-view.tsx         Account dashboard (client, one file)
    auth/                    Auth forms, OTP, password, error summary, meta/cooldown helpers
    booking/                 Booking steps, sidebar, ledger, draft storage, hold timer
    content/                 Accordion, help centre, offers board, honesty stamp
    flights/                 Search results, cards, filters, fare selector, drawers
    home/                    Airline marquee strip
    search/                  Search widget and its combobox/popover/calendar parts
    ui/styles.ts             Shared Tailwind class-string primitives
    verticals/stays|trips/   Stays, holidays, Umrah, visa explorers and detail views
  content/                   Copy and SEO registry (site, home, pages, seo)
  lib/                       API transport, query parsing, storage, formatting, SEO, schema, types
public/                      og/uddol-og.png, final-gate.html
```

## 3. Rendering model

### 3.1 Layout hierarchy

1. **Root layout** (`src/app/layout.tsx`, server component)
   - Loads Google fonts as CSS variables (`--font-instrument`, `--font-manrope`) and local Bengali (`--font-noto-bengali`) with `display: "swap"`.
   - Sets `metadataBase`, title template `%s · Uddol`, default description, Open Graph/Twitter defaults, manifest, Apple web-app metadata and viewport (`themeColor: #f6f0e4`, `colorScheme: light`).
   - Renders `<JsonLd data={siteGraph()} />` (Organization + WebSite schema) once per page.
   - Applies font variables to `<html>` and `flex min-h-full flex-col` to `<body>`.

2. **Site layout** (`src/app/(site)/layout.tsx`, server component)
   - First DOM child is the skip link `<a href="#main">` using `skipLinkClass`.
   - `SiteHeader` is a client island; `main#main` has `tabIndex={-1}` and `scroll-mt-[70px]`; `SiteFooter` is a server component.
   - Wraps all public marketing, vertical, flight, account, legal and content routes.

3. **Auth layout** (`src/app/auth/layout.tsx`, server component)
   - Its own skip link, labelled `aside` ("About Uddol accounts"), mobile wordmark/Home header, desktop "Back to home", and `main#main` with `tabIndex={-1}`.
   - No site header/footer, no JSON-LD beyond the root layout.

4. **Boundaries**
   - `src/app/error.tsx` (client) replaces a crashed route inside the root layout; focuses its `<h1>` on mount; exposes `reset`.
   - `src/app/global-error.tsx` (client) replaces the root layout on fatal errors; owns `<html>`/`<head>`/`<body>`, inline CSS (no Tailwind), viewport meta, skip link, and `reset`.
   - `src/app/not-found.tsx` is the unmatched-URL 404 (root chrome, skip link, full header/footer).
   - `src/app/(site)/not-found.tsx` is the `notFound()` boundary for site routes; it renders content only because `(site)/layout` already supplies landmarks.
   - `src/app/(site)/offers/loading.tsx` is the only route-level `loading.tsx`; all other async surfaces use in-component skeletons/status text.

### 3.2 Server vs client components

- **Client files:** 47 files start with `"use client"` (search, flights, booking, auth, account, vertical explorers, header, accordion/help/offers, error boundaries).
- **Server files:** route pages and shells, plus `site-footer`, `page-header`, `legal-page`, `wordmark`, `json-ld`, `vertical-placeholder`, `icons`, and all of `src/lib`/`src/content`.
- Interactive islands are deliberately narrow: home and `/flights` stay server-rendered while `SearchWidget` (and `AirlineStrip` on home) hydrate; `/help`, `/faq`, and `/offers` render their copy server-side and hydrate one interactive board each.
- `src/components/flights/flight-results.tsx` receives an SSR snapshot (`initialQuery`, `initialData`, `initialError`, `initialToday`, optional search metadata) and can refetch client-side when the URL query changes. `src/app/(site)/flights/search/page.tsx` wraps it in `<Suspense fallback={<ResultsLoading />}>` because it reads `useSearchParams`.
- `src/app/auth/reset-password/page.tsx` wraps `ResetPasswordForm` (which reads `useSearchParams`) in `<Suspense>` with a skeleton fallback.
- Route pages use Next 16 async `params`/`searchParams` promises (`Promise<...>`), and `LayoutProps<"/">` / generated route types from `next typegen`.
- Several modules carry `"use client"` although they only run inside client trees (`filter-panel.tsx`, `flight-card.tsx`, `availability-notice.tsx`); harmless, but it enlarges the client boundary.

### 3.3 Explicit dynamic rendering

Seven routes declare `export const dynamic = "force-dynamic"`:

| Route | Why (data read per request) |
|---|---|
| `/` | `SearchWidget` reads today's Dhaka date for default dates; page itself computes `dhakaTodayIso()` and destination search links |
| `/flights/search` | `searchParams` → validation + SSR search fetch |
| `/offers` | `searchParams` filter + SSR offers fetch |
| `/stays` | `searchParams` parsed into stay query and passed to client explorer |
| `/stays/[id]` | detail fetch per request |
| `/holidays/[id]` | detail fetch per request (also serves Umrah packages) |
| `/visa/[id]` | detail fetch per request |

Routes without a directive are static or request-rendered as Next decides. Notably `/auth/login`, `/auth/signup`, `/auth/forgot-password` are static shells that `await searchParams` (so Next renders them per request), while `/auth/reset-password` is a static shell whose token is read client-side via `useSearchParams`. `/flights/book`, `/account` and all explorers are static/document shells whose real state is client-only (session storage, `useSession`, client fetch).

### 3.4 Route map

| Route | File | Rendering / boundary | Data and interactive surface | Metadata key | Notes |
|---|---|---|---|---|---|
| `/` | `(site)/page.tsx` | Server, `force-dynamic` | Content from `content/home.ts`, `content/site.ts`; `SearchWidget`, `AirlineStrip` client islands | `home` (absolute title) | Hero, trust strip, destination cards, offers band, carriers, CTA |
| `/flights` | `(site)/flights/page.tsx` | Server (static shell) | `SearchWidget`; server copy from `content/pages.ts` | `flights` | Hub page; sample fares stamp; route cards link to `/flights/search?...` |
| `/flights/search` | `(site)/flights/search/page.tsx` | Server, `force-dynamic`, `Suspense` | `searchParams` → `parseSearchQuery`/`validateSearchQuery` → raw SSR fetch `/api/flights/search` (6 s, `no-store`); passes snapshot to `FlightResults` | `flightsSearch` (noindex) | Empty query, validation errors, and API errors render distinct states without throwing |
| `/flights/book` | `(site)/flights/book/page.tsx` | Server page wrapping client view | `BookingView` bootstraps `/api/bookings` from `uddol.selection.v3`; steps, auth gate, booking draft | `flightsBook` (noindex) | No SSR data fetch; requires session + selection |
| `/stays` | `(site)/stays/page.tsx` | Server, `force-dynamic` | `searchParams` → `parseStaySearchParams`; client `StaysExplorer` fetches `/api/hotels` | `stays` | Sample inventory; filters in URL written with `history.replaceState` |
| `/stays/[id]` | `(site)/stays/[id]/page.tsx` | Server, `force-dynamic`; `generateMetadata`; `notFound()` on 404 | `loadStay(id)` raw SSR fetch `/api/hotels/:id` (6 s, `no-store`, `cache()`); client `StayDetailView`; breadcrumb JSON-LD | Dynamic, `noindex`, 404 uses notFound metadata | Load error renders a retry screen |
| `/holidays` | `(site)/holidays/page.tsx` | Server (static shell) | `TourExplorer category="holiday"` fetches `/api/tours`; `TripTabs` | `holidays` | Sample catalogue |
| `/umrah` | `(site)/umrah/page.tsx` | Server (static shell) | `TourExplorer category="umrah"`; `TripTabs` | `umrah` | Same detail route `/holidays/[id]` serves Umrah packages |
| `/holidays/[id]` | `(site)/holidays/[id]/page.tsx` | Server, `force-dynamic`; `generateMetadata`; `notFound()` | `getTour(id)` → `apiFetch('/api/tours/:id', timeout 8000)` wrapped in `cache()`; breadcrumb JSON-LD | Dynamic, `noindex` | Back link goes to `/umrah` when `category === "umrah"`, else `/holidays`; disabled enquiry CTA |
| `/visa` | `(site)/visa/page.tsx` | Server (static shell) | `VisaExplorer` fetches `/api/visa` | `visa` | Sample catalogue |
| `/visa/[id]` | `(site)/visa/[id]/page.tsx` | Server, `force-dynamic`; `generateMetadata`; `notFound()` | `getVisa(id)` → `apiFetch('/api/visa/:id', timeout 8000)`; `VisaInquiryForm` posts `/api/visa/inquiries`; breadcrumb JSON-LD | Dynamic, `noindex` | Inquiry only; no filing/payment |
| `/offers` | `(site)/offers/page.tsx` | Server, `force-dynamic`; `loading.tsx` present | `searchParams.type` → raw SSR fetch `/api/content/offers?page=1&limit=50` (6 s, `no-store`); client `OffersBoard` refetches on tab change | `offers` | Board labelled sample / not redeemable; filter written to URL |
| `/help` | `(site)/help/page.tsx` | Server (static shell) | `HelpCentre` client search/filter over `faqs`; FAQ JSON-LD for all `faqs` | `help` | Includes support-being-connected notice |
| `/faq` | `(site)/faq/page.tsx` | Server (static shell) | `Accordion` client; FAQ JSON-LD | `faq` | Grouped FAQ |
| `/about` | `(site)/about/page.tsx` | Server (static) | Content from `content/pages.ts` | `about` | Has an unlabelled `<aside>` (see a11y doc) |
| `/contact` | `(site)/contact/page.tsx` | Server (static) | Content; honesty stamp "not-connected" | `contact` | Placeholder contact details explicitly labelled |
| `/terms` | `(site)/terms/page.tsx` | Server (static) | `LegalPage` with sections and TOC | `terms` | Draft notice; TOC visible `lg+` only |
| `/privacy` | `(site)/privacy/page.tsx` | Server (static) | `LegalPage` | `privacy` | Draft notice |
| `/policies/cancellation` | `(site)/policies/cancellation/page.tsx` | Server (static) | `LegalPage` | `cancellation` | Draft notice |
| `/account` | `(site)/account/page.tsx` | Server page + `<noscript>` fallback + client `AccountView` | Session check then `Promise.all` of `/api/account`, `/api/account/bookings`, `/api/account/travellers`; profile/bookings/travellers forms | `account` (noindex) | One page with anchor nav (Profile, Bookings, Travellers); no sub-routes |
| `/auth/login` | `auth/login/page.tsx` | Server shell; no directive; `searchParams` (`next`, `email`) | `LoginForm`: `/api/meta`, password login, OTP challenge, Google demo, remember-me | `login` (noindex) | Split auth layout |
| `/auth/signup` | `auth/signup/page.tsx` | Server shell; `next` param | `SignupForm`: agency/individual tabs, registration, OTP, resend, password rules | `signup` (noindex) | Pending email stored in session storage |
| `/auth/forgot-password` | `auth/forgot-password/page.tsx` | Server shell; `email` param | `ForgotPasswordForm`: `/api/meta`, `/api/auth/forgot-password`, optional demo reset token | `forgotPassword` (noindex) | Availability notice when capability off |
| `/auth/reset-password` | `auth/reset-password/page.tsx` | Static shell + `Suspense`; token read client-side | `ResetPasswordForm`: `/api/auth/reset-password`; password checklist | `resetPassword` (noindex) | Missing token renders invalid state |
| `/sitemap.xml` | `sitemap.ts` | `force-static` metadata route | Registry entries without `noindex`, only when `IS_INDEXABLE` | — | Empty array when not indexable |
| `/robots.txt` | `robots.ts` | `force-static` | Disallow all when not indexable; allow + sitemap/host when indexable | — | — |
| `/manifest.webmanifest` | `manifest.ts` | `force-static` | Uddol manifest, theme `#f6f0e4`, icon `/icon.svg` | — | — |
| unmatched | `not-found.tsx` | Root 404 | `NotFoundActions`, `HelpfulLinks`, own header/footer | `notFound` with robots/openGraph.url stripped | Next injects 404 noindex itself |
| site 404 | `(site)/not-found.tsx` | Boundary inside site layout | Content-only 404 | same stripped metadata | No duplicate landmarks |
| route error | `error.tsx` | Client error boundary | `reset`, `HelpfulLinks` | — | Focuses h1, includes skip link |
| root error | `global-error.tsx` | Client root boundary | Inline CSS/HTML, hard `<a>` links, `reset` | — | Purpose-built standalone page |

No `template.tsx`, `default.tsx`, or nested `error.tsx` files exist.

## 4. Data fetching

### 4.1 Base URL resolution

**Browser (`src/lib/api.ts`)**

```
API_BASE =
  normalize(NEXT_PUBLIC_API_BASE_URL) ||
  (NODE_ENV === "production" ? "" : "http://localhost:8000")
```

The empty production value intentionally means same-origin `/api/...` behind the reverse proxy (CSP only allows `'self'`). Non-empty values are trimmed and stripped of trailing slashes.

**Server (`src/lib/server-api.ts`, `resolveServerApiBase()`)**

1. `API_INTERNAL_URL` if it parses as absolute `http:`/`https:`.
2. `NEXT_PUBLIC_API_BASE_URL` only if absolute `http:`/`https:`.
3. Development fallback `http://127.0.0.1:8000`.
4. Production returns `null` rather than guessing an origin.

`apiFetch` uses `resolveServerApiBase() ?? API_BASE` when `window` is undefined, so server callers with a relative production base fail as a network error unless an internal origin is configured. Pages that own SSR fetches (`flights/search`, `offers`, `stays`) call `resolveServerApiBase()` explicitly and surface a "server API is not configured" message instead.

### 4.2 `apiFetch` contract (`src/lib/api.ts`)

- Signature: `apiFetch<T>(path, init & { timeoutMs? }) → Promise<ApiResult<T>>`; helpers `postJson`, `putJson`, `patchJson`, `deleteJson`.
- Default timeout `25_000 ms`; combines a caller `signal` with its own `AbortController`; cleans up on `finally`.
- Headers: `Accept: application/json`; `Content-Type: application/json` when a body exists; adds `Authorization: Bearer <token>` from `getStoredToken()` unless caller supplied `authorization`.
- `GET` requests keep default Next/browser caching; non-`GET` requests force `cache: "no-store"`.
- Response handling:
  - Parses JSON; accepts an "envelope" only if `status` is boolean and `message` is a string.
  - Copies `status_code` (falling back to HTTP status), adds `httpStatus` and `networkError: false`.
  - Reads retry delay from body `retry_after` or `Retry-After` header (seconds or HTTP date), exposed as `retryAfter`.
  - Non-envelope bodies become `{ status: false, status_code: httpStatus, message: "The server sent an unexpected response. Please try again.", httpStatus, networkError: false }`.
  - On HTTP 401 **and** a token existed, clears the session and dispatches `uddol:session-expired`.
  - Network failure → `status: false`, `status_code: 0`, `message: "We couldn't reach the server..."`, `networkError: true`.
  - Timeout → `status_code: 504`, `message: "The server took too long to respond..."`, `networkError: true`.
  - Caller abort → `status: false`, `status_code: 0`, `message: "The request was cancelled."`.
- `apiFetch` does not throw for HTTP/network failures; callers must inspect `status`/`data`. Type `data` is not runtime-validated at the transport edge.

### 4.3 SSR fetch paths

| Surface | Pattern | Timeout / cache | Validation / failure |
|---|---|---|---|
| `/flights/search` | Direct `fetch(`${apiBase}/api/flights/search?...`)` in `page.tsx` | 6 s, `no-store` | `isEnvelope` + `isResultsData` (array check + `query` object); maps non-retryable/retryable errors, attaches `request_id`/`x-request-id`; timeout message; `loadResults` returns `{data,error}` |
| `/offers` | Direct `fetch(`${apiBase}/api/content/offers?...`)` | 6 s, `no-store` | Envelope check + `normalizeOffersPayload`; empty/error/ready props into `OffersBoard` |
| `/stays` | No SSR list fetch; passes parsed query + today to `StaysExplorer` | — | `parseStaySearchParams` clamps/validates |
| `/stays/[id]` | `loadStay` (`components/verticals/stays/server.ts`) wrapped in React `cache()` | 6 s, `no-store` | Envelope + deep `isStayDetail`; 404 → `notFound()`, other errors → error screen with retry link |
| `/holidays/[id]`, `/visa/[id]` | `getTour`/`getVisa` wrapped in `cache()`, calling `apiFetch` server-side | 8 s, `no-store` | `apiFetch` envelope; `generateMetadata` and page share the cached result; 404 → `notFound()`, failure → `LoadError` |
| `/`, `/flights`, `/help`, `/faq`, content/legal pages | No SSR fetch | — | Copy imported from `src/content` |

Metadata and page for detail routes both fetch via the same `cache()` wrapper, so a request performs the detail fetch once.

### 4.4 Client fetch map

| Component | Endpoint(s) | Trigger / notes |
|---|---|---|
| `SiteHeader` | `POST /api/auth/logout` | Sign-out; local session cleared in `finally` |
| `SearchWidget` → `AirportCombobox` | `GET /api/catalog/cities?q=...` | Debounced inside open listbox; city grouping; retry on failure; module-level `labelCache` |
| `SearchWidget` → `AirlinePreference` | `GET /api/catalog/airlines` | On mount; unknown current code preserved as an option |
| `SearchWidget` → `NearbyFares` | `GET /api/flights/calendar?...` | 180 ms debounce when route/date/pax/cabin/fare valid; 7-day window (`±3`), abortable |
| `AirlineStrip` | `GET /api/catalog/airlines` | On mount; falls back to a hard-coded sample carrier list after failure |
| `FlightResults` | `GET /api/flights/search?<apiQuery>` | Client refetch when URL query differs from the SSR entry; 12 s timeout, abortable |
| `FlightResults` → `FareSelectorDrawer` | `GET .../sessions/:searchId/fares/:fareId/rules`; `POST .../revalidate` | Rules on disclosure; revalidate on confirm (10 s each); reports price changes before selection |
| `FlightResults` → `FlightCard` | none (pure) | — |
| `OffersBoard` | `GET /api/content/offers?page=1&limit=50&type=...` | On tab change; aborts previous request |
| `TourExplorer` | `GET /api/tours?category=...&limit=50` (+ facets `limit=100`) | On filter apply and reload |
| `VisaExplorer` | `GET /api/visa?...` | On filter apply and reload |
| `StaysExplorer` | `GET /api/hotels?...`; `GET /api/hotels?limit=100&page=1` for cities | List fetch; facet bootstrap |
| `StayDetailView` | none (props) | Room selection is local state |
| `VisaInquiryForm` | `POST /api/visa/inquiries` | Sample inquiry receipt |
| `BookingView` | `GET /api/bookings/:id`, `POST /api/bookings` | Boot/resume/create with idempotency key |
| `StepTravellers` | `POST /api/bookings/:id/passengers`, `PATCH /api/bookings/:id` | Save passengers, then contact details |
| `StepAddOns` | `GET /api/bookings/:id/add-ons`, `PUT /api/bookings/:id/add-ons` | Catalog + save selection |
| `StepPayment` | `POST .../sessions/:searchId/fares/:fareId/revalidate`; `POST /api/bookings/:id/payment`; `GET /api/bookings/:id` (conflict follow-up) | Fare check before pay; demo payment |
| `StepConfirmation` | `GET /api/bookings/:id/confirmation` | If confirmation not already supplied |
| `LoginForm` | `GET /api/meta`, `POST /api/auth/login`, `POST /api/auth/login/verify-otp`, `POST /api/auth/social/google` | Demo social endpoint; OTP step |
| `SignupForm` | `GET /api/meta`, `POST /api/auth/register` or `/register/individual`, `POST /api/auth/verify-otp`, `POST /api/auth/otp/resend` | Agency vs individual |
| `ForgotPasswordForm` | `GET /api/meta`, `POST /api/auth/forgot-password` | — |
| `ResetPasswordForm` | `POST /api/auth/reset-password` | Token from URL |
| `AccountView` | `GET /api/auth/session`, `/api/account`, `/api/account/bookings`, `/api/account/travellers`; `PATCH /api/account`; `POST/PATCH/DELETE /api/account/travellers[...]`; `POST /api/auth/logout` | Session re-check then `Promise.all`; profile/traveller saves; sign-out |

### 4.5 Storage, URLs and events

| Key / mechanism | Storage | Shape / validation | Writer(s) | Reader(s) | Events |
|---|---|---|---|---|---|
| `uddol.session.v1` | `localStorage` by default (Remember me), `sessionStorage` when not persisted | `{ token, user, expiresAt?, refreshToken? }`; strict `sanitizeSession` (token ≤8192, email ≤254, bounded names, expiry parsing) | `setSession` in `login-form` | `getSession` (cached + storage-backed), `useSession`, `apiFetch` | `uddol:session` on set/clear; `storage` cross-tab |
| `uddol.session` (legacy) | either | read/removed only | removal on writes/clear | migration fallback read | — |
| `uddol.session.ended` | `sessionStorage` | `"1"` flag | `markSessionEnded` on expiry/401 | `hasEndedSession` (account page explanation) | `uddol:session-ended` |
| `uddol.selection.v3` | `sessionStorage` | `Selection`: validated `SearchQuery`, outbound/returning `Itinerary`, ids, expiry, price snapshot; deep validator; corrupt entries removed | `saveSelection` (flight results) | `readSelection` (booking view, results restore) | none (same-tab read) |
| `uddol.selection.v2` (legacy) | `sessionStorage` | read fallback + removed on save | — | `readSelection` | — |
| `uddol.booking.draft` | `sessionStorage` | `bookingId`, `searchId`, `itineraryId`, optional fare/return ids, owner email, step 1–4, timestamp; validated/cleared | `BookingView` | `BookingView` on boot | none |
| `uddol.signup.pending` | `sessionStorage` | `{ email, accountType? }` | `writePendingEmail` | `usePendingSignup`/`readPending*` | in-module listeners + `storage` event |
| `uddol:session-expired` | window event | dispatched by `apiFetch` after 401 + clear | `api.ts` | `session.ts` listener sets ended flag | — |
| Search URL params | query string | `from`, `to`, `depart`, `return`, `tripType`, `adults`, `children`, `infants`, `cabin`, `fareType`, `preferredAirline`/`airline`, repeated `leg` | `buildSearchParams` | `parseSearchQuery` (SSR + client) | — |
| Result view params | query string | `sort` + filter params (`stops`, `departWindow`, `arrivalWindow`, `priceMin`, `priceMax`, `airlines`, `refundable`, `baggageMin`, `layover`, `aircraft`) | `writeFiltersToParams` + `history.replaceState` | `parseFilters`/`parseSort` | — |
| Offers filter | query string | `type` | `OffersBoard` `history.replaceState` | SSR `parseFilter` | — |
| Stays query | query string | city, checkIn, checkOut, guests | `StaysExplorer` `history.replaceState` | `parseStaySearchParams` | — |
| Airport label cache | module `Map` (memory) | code → label | `AirportCombobox` | `AirportCombobox` | — |

`useSession` uses `useSyncExternalStore(subscribeSession, getSession, serverSnapshot=null)` plus a separate `ready` flag (`false` on server, `true` after mount) so signed-in chrome does not flash. `getSession` also subscribes to `storage`, so cross-tab sign-in/out updates headers.

`Selection` is validated against the same query/date bounds as the search form; invalid or expired session data does not throw, it is cleared. Booking draft resume requires matching search/itinerary/fare/return IDs and owner email; otherwise it is cleared.

### 4.6 State ownership

There is no global client store. State is split into four places:

1. **URL** — canonical search, result filters/sort, offers filter, stays query.
2. **Browser storage** — session, selection, booking draft, pending signup (table above).
3. **Component state** — form fields, open drawers/popovers, fetch state, selection within results, account forms.
4. **React `cache()`** — per-request dedupe of detail fetches (`loadStay`, `getTour`, `getVisa`).

Known consequence: `SearchWidget` copies its `initial` prop into `useState` once and never resyncs. When the results page mounts a new editor with a new `parsed` query, React may reuse the same component instance if the element position is unchanged; in practice the editor is conditionally mounted so it remounts on open, but navigating Back/Forward while the editor is open can leave stale field values. `FlightResults` uses a `localView` keyed by the URL string and writes filter/sort changes with `history.replaceState` specifically to avoid a new server search; it refetches only when `apiQuery` (the search-shaping params) changes.

## 5. Component layering

```
app/(site) pages ──► route views (server) ──► client islands
                                      ├── search/       SearchWidget, AirportCombobox, TravellersPopover, ...
                                      ├── flights/      FlightResults → FlightCard, FilterPanel, FareSelectorDrawer, FlightDetailsDrawer, SlipDrawer
                                      ├── booking/      BookingView → StepFolio, StepTravellers, StepAddOns, StepPayment, StepConfirmation, BookingSidebar
                                      ├── auth/         Login/Signup/Forgot/Reset forms → PasswordField, OtpField, ErrorSummary
                                      ├── verticals/    StaysExplorer/StayDetailView, TourExplorer, VisaExplorer, VisaInquiryForm
                                      └── content/      HelpCentre → Accordion, OffersBoard

shared primitives: components/ui/styles.ts (class strings), components/icons.tsx, components/content/honesty-stamp.tsx,
                   components/flights/slip-drawer.tsx, components/json-ld.tsx
shared data/logic: lib/api.ts, lib/search-query.ts, lib/selection.ts, lib/session.ts, lib/format.ts, lib/seo.ts, lib/schema.ts
copy:              content/{site,home,pages,seo}.ts
```

Layering rules visible in the code:

- `lib/*` never imports from `components/*`; components import from `lib` and `content`.
- `content/*` is plain data/registry, no React.
- Server pages import `metadataFor` and content; they only pass serialisable props to client islands.
- Client components call `apiFetch`/helpers directly; no server actions, route handlers, or server-side session.
- The drawer primitive (`SlipDrawer`) owns dialog semantics; `FareSelectorDrawer` and `FlightDetailsDrawer` compose content, and `FlightResults` reuses it for the mobile filter sheet.
- `FlightCard` exports `airlineBadgeColors`, which `ItineraryCard`, `FareSelectorDrawer`, and `FlightDetailsDrawer` reuse for carrier badges.
- `booking/ui.tsx` is a second small primitive set (`HonestyStamp`, `Notice`, `FieldShell`, `BookingSkeleton`) scoped to booking.

## 6. Error, loading and empty states

| Surface | Loading | Error | Empty / recovery |
|---|---|---|---|
| `/flights/search` | `Suspense` fallback `ResultsLoading` (status + `aria-busy` + skeletons); client refetch shows "Searching flights…" status + `FlightCardSkeleton`s | `role="alert"` panel with message, optional request reference, `Try again` when retryable, `Edit search`, `Start over` | No query → heading + inline `SearchWidget`; invalid params → alert list + prefilled widget; no results / filtered-empty → `LegSection` empty state with `Clear filters` / `Edit search`; round-trip missing return → alert |
| `/offers` | Route `loading.tsx` skeleton + `aria-busy`; board tab switch shows six skeletons and `Loading sample offers…` status | `role="alert"` panel focused on error, `Try again` | Empty board/empty category with `Show all offers` + flight search |
| `/stays` | `StaysExplorer` loading status/aria-busy, skeleton cards | `role="alert"` with retry | Zero matches empty state with reset |
| `/holidays`/`/umrah`/`/visa` | Explorer status + skeleton cards | `role="alert"` focused, retry | Empty state with reset filters |
| Details (`stays`, `holidays`, `visa`) | Server-rendered; no `loading.tsx` | Inline `LoadError` screen with `Try again` (reload URL) | `notFound()` for 404; missing arrays render explicit "not published" copy |
| `/flights/book` | `BookingSkeleton` while session/selection/booking boot | `RecoveryScreen` with retry or search CTA; step-level errors use alert + focus | No selection / missing search id / expired hold / invalid booking screens |
| `/account` | `AccountLoading` skeleton (`role=status`, `aria-busy`) | load error screen with retry (retry focuses status); form-level errors summaries | Signed-out state, expired-session notice, empty bookings/travellers copy |
| Auth forms | Button busy text + `aria-busy`, some sr-only status text | `ErrorSummary` + inline errors; form-level `role=alert` | Availability notices when capabilities off; OTP/done states |
| Global | — | `error.tsx` (route) / `global-error.tsx` (root) with `reset` | Root/site `not-found` pages |

Skeletons: `.skeleton` utility (shimmer disabled by reduced-motion) and `animate-pulse` blocks with `motion-reduce:animate-none`. `ResultsLoading` renders ten `FlightCardSkeleton`s inside `aria-busy="true"`; skeleton cards are `aria-hidden`.

## 7. SEO and metadata pipeline

- **Registry:** `src/content/seo.ts` holds one `SeoRoute` per key: `path`, `title`, `description`, optional `absoluteTitle`, optional `noindex`. Keys: `home`, `offers`, `about`, `contact`, `faq`, `help`, `flights`, `stays`, `holidays`, `visa`, `umrah`, `terms`, `privacy`, `cancellation`, `flightsSearch`, `flightsBook`, `account`, `signup`, `login`, `forgotPassword`, `resetPassword`, `notFound`.
- **`metadataFor(key)` (`src/lib/seo.ts`)** returns title (absolute or normal, letting the root template append `· Uddol`), description, canonical (`alternates.canonical = entry.path`) only for indexable entries, robots (`index/follow` gated by `IS_INDEXABLE`, or `noindex/nofollow` for `noindex` entries), Open Graph (`en_BD`, site name, path, title, description, `og/uddol-og.png` 1200×630), Twitter summary-large-image.
- **Indexability gate:** `IS_INDEXABLE = NODE_ENV === "production" && Boolean(NEXT_PUBLIC_SITE_URL)`. `SITE_URL` defaults to `http://localhost:3200`. When not indexable: robots disallow `/`, sitemap returns `[]`, `X-Robots-Tag: noindex, nofollow` is added in `next.config.ts`, and metadata robots say noindex.
- **Root metadata:** title default `seo.home.title`, template `%s · Uddol`, description, application name, manifest, Apple web-app, Open Graph/Twitter defaults, `metadataBase` from `SITE_URL` (falls back to localhost).
- **Per-route metadata:** static exports call `metadataFor(...)`; all three detail routes (`/stays/[id]`, `/holidays/[id]`, `/visa/[id]`) use `generateMetadata` with the fetched entity, always `noindex`, and title/description derived from data. On 404 they reuse `metadataFor("notFound")` but strip `robots` and `openGraph.url` to avoid duplicate/noindex conflicts.
- **404 metadata:** root and `(site)` not-found strip the registry `robots` and `openGraph.url`; comment notes Next injects the 404 noindex tag itself.
- **JSON-LD:**
  - Root layout: `siteGraph()` — `Organization` (`@id ${SITE_URL}/#organization`, name, Bengali alternateName, URL, logo `/icon.svg`, areaServed Bangladesh) + `WebSite` (`inLanguage: en-BD`, publisher).
  - `/faq` and `/help`: `faqPageJsonLd(faqs)` with all Q&A entries.
  - `/stays/[id]`, `/holidays/[id]`, `/visa/[id]`: `breadcrumbJsonLd` (Home → section → item).
  - `JsonLd` escapes `<`, U+2028/U+2029 before `dangerouslySetInnerHTML`.
- **Metadata routes:** `sitemap.ts` emits one URL per non-noindex registry entry only when indexable; `robots.ts` switches allow/disallow + sitemap/host; `manifest.ts` sets `theme_color/background_color #f6f0e4`, `lang en-BD`, `display standalone`, icon `/icon.svg`.
- **Head/security headers (`next.config.ts`):** CSP `default-src 'self'`, `script-src 'self' 'unsafe-inline'` (+ `'unsafe-eval'` dev only), `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:`, `font-src 'self' data:`, `connect-src 'self' <api origin(s)>` (+ ws dev), `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, `object-src 'none'`, optional `upgrade-insecure-requests`; plus `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `COOP: same-origin`, `Permissions-Policy`, HSTS when prod+https, `X-Robots-Tag` when not indexable. `poweredByHeader` off.

## 8. Styling architecture

- **Tailwind v4 CSS-first.** `src/app/globals.css` starts with `@import "tailwindcss";`. Tokens live in `@theme inline`, which generates utilities such as `bg-paper`, `text-ink-soft`, `border-line`, `text-marigold`, `font-display`, `font-bengali`, `outline-focus`.
- **Source scanning.** `@source not "../../docs";` keeps Tailwind's scanner out of reference/research HTML under `docs/` (those captures contain third-party class strings). Tailwind is wired through Turbopack in `next.config.ts` (`turbopack.rules["*.css"].loaders = ["@tailwindcss/turbopack"]`); there is no `tailwind.config.*` or PostCSS file.
- **Base layer.** `html { color-scheme: light; -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }`, `body` paper/ink + Manrope, `::selection` marigold/ink, `:focus-visible` 2 px `marigold-deep` outline with 2 px offset, native date-picker indicator stretched invisibly over the input.
- **Custom utilities:** `.wrap` (max 78 rem, 1.25 rem padding, 2 rem at ≥48 rem), `.eyebrow` (11 px/700/0.18em uppercase), `.ghost-404` (SVG data-URI background, decorative), `.ticket-edge` (1 px ink border + 6 px hard ink shadow; used only by the stays search bar), `.dashed-rule` (12 px repeating dash line).
- **Class-string primitives** in `src/components/ui/styles.ts`: `inputClass`, `selectClass`, `labelClass`, `errorTextClass`, `primaryButtonClass`, `secondaryButtonClass`, `textLinkClass`, `cardClass`, `focusRingClass`, `focusRingOnInkClass`, `skipLinkClass`, plus approved text-pair aliases (`mutedTextClass`, `subtleTextClass`, `successTextClass`, `dangerTextClass`, `onInkMutedTextClass`, `eyebrowOnPaperClass`, `eyebrowOnInkClass`).
- **Composition reality:** most layout/size styling is inline Tailwind in components. There is a long tail of arbitrary literals (`text-[13px]`, `text-[12.5px]`, `rounded-[28px]`, one-off shadows) rather than a fixed type scale. Design rules and the actual scale are documented in `docs/design/DESIGN-SYSTEM.md`.
- **CSS variables used in inline styles:** `var(--color-ink)` for hard shadows, `outline-focus` etc. `next.config.ts` sets `optimizeFonts` implicitly via `next/font`.

## 9. Configuration and environment

| Variable | Used by | Behaviour |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | browser + server resolver + CSP | Browser base; server only if absolute; empty production = same-origin `/api` |
| `API_INTERNAL_URL` | server resolver | Preferred SSR origin (e.g. `http://api:8000`) |
| `NEXT_PUBLIC_SITE_URL` | `lib/seo.ts`, `next.config.ts` | Canonical origin and indexability gate; no trailing slash |
| `NODE_ENV` | `api.ts`, `server-api.ts`, `next.config.ts`, `lib/seo.ts` | Dev fallbacks, indexability, CSP strictness |
| `NEXT_TELEMETRY_DISABLED` | Next | example only |

`next.config.ts` `allowedDevOrigins` allows `127.0.0.1`/`localhost`; `devIndicators` disabled; `poweredByHeader` off.

## 10. Build, lint, test commands

From `package.json`:

| Command | Purpose |
|---|---|
| `npm run dev` | `next dev -H 127.0.0.1 -p 3200` |
| `npm run build` | `next build` |
| `npm run start` | `next start -p 3200` |
| `npm run lint` | `eslint` (Next core-web-vitals + TS; `docs/**`, `backend/**`, `e2e/**`, build output ignored) |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm run test:e2e` | `playwright test` |
| `npm run test:e2e:headed` | `playwright test --headed` |

From `Makefile`: `make install` (backend `uv sync --frozen` + `npm ci`), `make api` / `make api-mock` (FastAPI on 127.0.0.1:8000), `make dev`, `make lint`, `make format`, `make typecheck`, `make test` (pytest), `make test-e2e`, `make build`, `make verify` (`./scripts/verify.sh`: ruff/format/pytest + typecheck + eslint + build), `make verify-e2e` (same plus Playwright; skips build when :3200 is served), `make check` (lint + typecheck + test), `make clean`.

Playwright config: testDir `e2e`, Chromium only, 1440×900 viewport, fully parallel, 2 workers, 45 s test budget, 8 s expect, traces on first retry, screenshots on failure, base URL `E2E_BASE_URL ?? http://localhost:3200`, optional `PLAYWRIGHT_CHROMIUM_PATH`. Specs: `a11y-smoke`, `account`, `auth`, `booking`, `content`, `flight-fares`, `home-search`, `meta`, `results-states`, `verticals`; they use `e2e/support/mock-api.ts` request interception and expect running mock API/Next dev (per Makefile/README). No Vitest/Jest/Testing Library; pure logic (`search-query`, `selection`, `format`) has no direct unit tests.

## 11. Extension guide

### Add a new page

1. Decide the shell: public route under `src/app/(site)/<route>/page.tsx` (gets skip link/header/footer) or auth under `src/app/auth/...` (split layout). New top-level route segments outside `(site)` lose site chrome.
2. Add a `SeoRoute` entry in `src/content/seo.ts` (path, title, description, `noindex` when the page is transactional/sample). Call `metadataFor("<key>")` in the page. If the route is programmatic, add it to sitemap logic only via the registry; do not hand-edit `sitemap.ts`.
3. Use server component by default. Read `params`/`searchParams` as awaited promises. Put only interactive pieces behind `"use client"` in a leaf component.
4. If data is needed at render time, choose an explicit SSR pattern: `resolveServerApiBase()` + `fetch` with `AbortSignal.timeout(6000)` and envelope/type validation (copy the `/offers` or `loadStay` shape), or `apiFetch` wrapped in React `cache()` for detail routes (like `/holidays/[id]`). Never assume `NEXT_PUBLIC_API_BASE_URL` is absolute on the server.
5. If the page reads `useSearchParams`, wrap the client component in `<Suspense>` with a status skeleton to avoid a build error.
6. Add navigation only when the destination is real: `src/content/site.ts` `nav`/footer. Then look at `SiteHeader` `isActive`/`isCurrentPage` semantics — `/#search-ticket` is treated as active on `/` and `/flights`.
7. For structured data, use `JsonLd` + `faqPageJsonLd`/`breadcrumbJsonLd`; only claim FAQ entries that are visibly rendered.
8. Verify: `npm run typecheck`, `npm run lint`, `npm run build`; add/extend a Playwright spec if the page has a flow.

### Add a new search parameter

1. Add to `SEARCH_KEYS` in **both** `src/app/(site)/flights/search/page.tsx` and `src/components/flights/flight-results.tsx` (the duplication is manual).
2. Extend `SearchQuery` in `src/lib/types.ts`, `parseSearchQuery`, `buildSearchParams`, `validateSearchQuery` in `src/lib/search-query.ts`.
3. If it must survive refresh/reload, extend `Selection` validation in `src/lib/selection.ts` (strict bounds; reject unknown/bad values).
4. Pass it through `FlightResults` props/SSR `loadResults` and `toApiQuery`; keep default omission (`fareType=regular` and empty `preferredAirline` are omitted to keep URLs clean).
5. Update `SearchWidget` state/controls and `NearbyFares`/calendar request if relevant.
6. Add e2e coverage in `e2e/home-search.spec.ts` / `results-states.spec.ts`.

### Add a client-fetched feature list

1. Create a client component under the relevant `components/<domain>/` folder; fetch with `apiFetch` and pass an `AbortController` signal, handle `res.status`, `res.data`, `res.message`, `res.retryAfter`, cancellation, and `res.networkError`.
2. Validate `res.data` shape before `setState` (envelope `data` is untyped at transport).
3. Render loading (`role=status`, `aria-busy`), error (`role=alert`, focus it, retry), empty, and filtered-empty with a reset. Look at `TourExplorer`/`OffersBoard` for the pattern.
4. Keep filter/search state in URL only when the page benefits from shareable state; otherwise local state is acceptable (tour/visa explorers keep filters local). If writing URL, use `history.replaceState` for view-only state to avoid a server round-trip.
5. Add `aria-pressed`/`aria-selected`/labels and 44 px minimum targets.

### Add storage

1. Pick the narrowest lifetime: `sessionStorage` for per-tab flow data (`selection`, booking draft, pending signup), `localStorage` only for opted-in session persistence.
2. Version the key (`uddol.<name>.vN`), validate on read, delete corrupt entries, and keep writes inside `try/catch` for private-mode/quota failures.
3. Emit a window event on writes if the header or other islands must react; follow `session.ts` (`uddol:session`) or `pending-email.ts` (`useSyncExternalStore`) patterns. Do not add a third subscription style casually — note the existing inconsistency.
4. Never store card data, passwords or OTPs. Session tokens currently live in web storage; treat that as a known tradeoff, not a pattern to extend.

### Add a design token or component pattern

1. Add the colour to `@theme inline` in `globals.css` (not a hex literal in a component).
2. Add a class-string primitive in `components/ui/styles.ts` only if it is reused; otherwise compose Tailwind.
3. Verify contrast against paper/paper-soft/ink/paper-deep and document the approved pairs in `docs/design/DESIGN-SYSTEM.md`. Do not introduce a token that only works on one surface without a pairing note.
4. Use the shared `SlipDrawer` for any overlay rather than a new fixed panel; it already provides dialog semantics, trap, Escape, scroll lock and focus return.

### Add a new vertical

1. Add the route under `(site)/<vertical>/` with `PageHeader`; when inventory is sample-only, show a sample stamp and honest lead copy.
2. Use a client explorer + detail SSR pattern like `/stays` (if detail pages need SSR metadata) or `/holidays`/`/visa` (client explorer, server detail). Add `generateMetadata` with `noindex` for sample inventory.
3. Add `SeoRoute`, nav/footer only if real, and JSON-LD breadcrumb on detail pages.
4. If a placeholder is genuinely needed, `VerticalPlaceholder` exists but is currently unused; prefer real sample catalogue UI (the current stays/holidays/visa/umrah pages all render explorers).

## 12. Known tradeoffs and risks

- **Two SSR fetch implementations plus `apiFetch`.** `/flights/search`, `/offers`, and `/stays/[id]` each hand-roll fetch/timeout/envelope handling (6 s) while detail routes use `apiFetch` (8 s) and client pages use `apiFetch` (12 s search / 25 s default). Error strings and retry classification can drift; `isResultsData` is shallow (arrays + `query` object).
- **SSR snapshot vs client refetch.** `FlightResults` renders SSR data once, then refetches client-side whenever `apiQuery` changes. New server props for the same key are not adopted; filter/sort changes bypass SSR on purpose (`history.replaceState`). Search page duplicates `SEARCH_KEYS` and envelope guards.
- **Search widget state is not URL-synced.** `SearchWidget` initialises from `initial` once; URL edits/Back-Forward while an editor stays mounted can leave stale field values. `useToday` uses the browser's local date while SSR validation uses `Asia/Dhaka`; near midnight a date can pass one and fail the other.
- **Validation is duplicated.** `search-widget.tsx` has its own `departIssue`/`returnIssue`/`paxIssue` in addition to `validateSearchQuery`; `travellers-popover` enforces pax caps itself. They have converged in the checked source but remain separate code paths; `selection.ts` repeats query/itinerary validation again for storage.
- **Client-only flows for most catalogue data.** Stays/holidays/visa/offers lists and all account/booking/auth data are fetched in the browser; only search results and detail metadata/content are SSR. Initial HTML for explorers/offers board is a shell + loading state.
- **Offers filter refetches client-side after SSR** and rewrites `type` with `history.replaceState`; the server-rendered `initialOffers` are replaced on first tab change. Back/Forward to a filtered URL re-renders the server page (because `force-dynamic`) but `OffersBoard` state is initialised once.
- **No shared validation/type layer between API and UI.** `apiFetch<data>` trusts caller generics; deep checks exist only for selection, stays detail, and search results (shallow). Auth forms probe different success shapes (`access_token`/`token`, `status`/`message`) in separate code.
- **Storage is web-storage based.** Session token in `localStorage` (when Remember me is on) is readable by any successful XSS; CSP mitigates but allows `'unsafe-inline'` scripts for Next. Selection/draft in `sessionStorage` are per-tab; opening booking in a new tab without a selection shows recovery. `apiFetch` attaches the token on the server too if `getStoredToken()` returns a session (server `window` is undefined, so it returns `null`).
- **Account is one large client component** (`account-view.tsx`, ~1.6k lines) doing session check, load, profile, bookings, travellers CRUD, and sign-out; no sub-route for bookings/travellers, so deep links rely on hash anchors. `AccountView` fetches session first, then three endpoints in parallel; sequential latency for the session check.
- **Large client components:** `flight-results.tsx` (~1.27k lines), `signup-form.tsx` (~1.35k), `search-widget.tsx` (~880), `visa-inquiry-form.tsx` (~500). No unit tests for the pure logic they rely on.
- **Dead/duplicated code:** `VerticalPlaceholder` is unused; `verticalNotes` content remains; `.ticket-edge` is used once; `.rise` has no class usage; `cardClass`/`selectClass` are used inconsistently; `HonestyStamp` exists in two unrelated implementations (`content/honesty-stamp.tsx`, `booking/ui.tsx`) plus `SampleStamp` in both `verticals/stays/stamps.tsx` and `verticals/trips/stamps.tsx`; `use-session.ts`/`use-today.ts` live in `lib/`, while `use-cooldown.ts`/`pending-email.ts` live in `components/auth/`; `pending-email.ts` uses its own listener store rather than the `session.ts` event pattern.
- **`"use client"` on pure modules** (`filter-panel.tsx`, `flight-card.tsx`, `availability-notice.tsx`) is redundant and can pull helpers into the client graph unnecessarily (they are already imported from client trees).
- **Styling drift:** ~255 arbitrary `text-[Npx]` literals across components and many one-off shadows/radii mean the visual scale is conventional rather than enforced; token colours are consistent but alpha/spacing decisions are not centralised. `globals.css` utilities encode layout conventions not exposed as components.
- **No Content-Security-Policy nonces/hashes.** `script-src`/`style-src` require `'unsafe-inline'`; HSTS only when `NEXT_PUBLIC_SITE_URL` is https and production.
- **Error boundary coverage:** only root error and global error; no segment-level error boundaries under `(site)` or route groups, so one route crash bubbles to the root boundary. `error.tsx` is client and renders standalone chrome (not the site header/footer), and `global-error.tsx` uses inline CSS rather than Tailwind.
- **Only `/offers` has route-level `loading.tsx`.** Other server pages block until their data resolves; client views cover loading themselves. `/flights/search` mitigates with `Suspense` around `FlightResults` but the server page still awaits its fetch before the fallback can render for that segment (streaming depends on where the await sits; the search page awaits `loadResults` before returning JSX, so the Suspense fallback covers the client hook boundary, not the SSR fetch).
- **Booking is mock/demo-oriented by current backend contract:** payment methods are demo, no card fields are collected, payment confirms instantly; the UI clearly stamps this. Live payment integration will change `StepPayment`, `PaymentMethod` union, and draft resume.
- **`next/font` + local Bengali subset:** Bengali coverage is limited to the provided subset file; new Bengali copy outside its glyph set needs a new subset/font.
- **ESLint ignores `e2e/**`** and has no import-boundary rules; typecheck/build are separate gates. `noUncheckedIndexedAccess` is not enabled; `allowJs`/`skipLibCheck` present.
- **Playwright tests depend on running servers and mock API interception**; there is no unit suite, so pure validators/storage are only covered indirectly through e2e.
- **Search page SSR timeout is 6 s while client refetch uses 12 s**; a slow API can fail SSR but succeed on retry in the browser — or the inverse for error shape.

## 13. Key file index

| Concern | Files |
|---|---|
| Shells/layouts | `src/app/layout.tsx`, `(site)/layout.tsx`, `auth/layout.tsx` |
| Boundaries | `error.tsx`, `global-error.tsx`, `not-found.tsx`, `(site)/not-found.tsx`, `(site)/offers/loading.tsx` |
| SEO | `content/seo.ts`, `lib/seo.ts`, `lib/schema.ts`, `components/json-ld.tsx`, `sitemap.ts`, `robots.ts`, `manifest.ts`, `next.config.ts` |
| Search | `lib/search-query.ts`, `components/search/*`, `(site)/flights/search/page.tsx`, `components/flights/flight-results.tsx` |
| Booking | `components/flights/booking-view.tsx`, `components/booking/*`, `lib/selection.ts`, `lib/session.ts`, `lib/use-session.ts` |
| Auth | `components/auth/*`, `app/auth/*`, `lib/session.ts` |
| Account | `components/account-view.tsx`, `(site)/account/page.tsx` |
| Verticals | `components/verticals/stays/*`, `components/verticals/trips/*`, `(site)/{stays,holidays,umrah,visa}/**` |
| Styling | `src/app/globals.css`, `components/ui/styles.ts`, `next.config.ts` |
| Copy/content | `src/content/{site,home,pages}.ts` |
| Transport | `lib/api.ts`, `lib/server-api.ts`, `lib/types.ts` |
| Formatting/dates | `lib/format.ts`, `lib/bd-geo.ts`, `components/booking/dhaka-date.ts` |
| Tests | `e2e/*.spec.ts`, `e2e/support/**`, `playwright.config.ts` |
