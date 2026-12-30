# 10 — Routes, features, states and content matrix

## Purpose

Map every App Router entry under `src/app/`, the four `src/content/*.ts` modules, and the
honest-state labelling each route renders — then check internal `href` resolution. Read-only:
no build, server or commit. Evidence is file:line; complements `08-research-synthesis.md`.

## How it works (with evidence)

**Route tree.** 16 `page.tsx` (13 under `(site)`, 3 under `auth/`), three layouts, `not-found.tsx`,
`error.tsx`, `global-error.tsx`, and the `sitemap.ts`/`robots.ts`/`manifest.ts` metadata routes. No
`loading.tsx`, `template.tsx`, `route.ts` or `middleware.ts`; `next.config.ts` sets headers only
(no redirects/rewrites).

### Route matrix

| Route | File | Mode | Data source | State | Notable components |
|---|---|---|---|---|---|
| `/` | `src/app/(site)/page.tsx` | static (client islands) | `content/home.ts` hero/trustPoints/destinations/offers; `content/site.ts` `proofs` (empty) | sample (labelled) | `SearchWidget`, `AirlineStrip` (`GET /api/catalog/airlines`, hard-coded fallback list), `metadataFor("home")` |
| `/about` | `(site)/about/page.tsx` | static | `content/pages.ts` `about` | live informational | `PageHeader`, aside "At a glance" with roadmap semantics |
| `/offers` | `(site)/offers/page.tsx` | static | `content/home.ts` `offers` | sample ("Sample offer", "not redeemable") | `PageHeader`, 3 offer cards, CTA `/#search-ticket` |
| `/contact` | `(site)/contact/page.tsx` | static | `content/pages.ts` `contact` + `content/site.ts` `site.contact` | placeholder (labelled) | local `Channel` (renders `<div>` when no `emailHref`/`phoneHref`), `MailIcon`/`PhoneIcon`/`MapPinIcon` |
| `/faq` | `(site)/faq/page.tsx` | static | `content/pages.ts` `faqs` (5) | live informational | `PageHeader`; each item gets `id` anchor |
| `/terms` | `(site)/terms/page.tsx` | static | `content/pages.ts` `terms` (4 sections) | placeholder legal | `LegalPage`; ids `about`,`bookings`,`refunds`,`accounts` |
| `/privacy` | `(site)/privacy/page.tsx` | static | `content/pages.ts` `privacy` (3 sections) | placeholder legal | `LegalPage`; ids `collect`,`use`,`rights` |
| `/account` | `(site)/account/page.tsx` | static shell + client | browser storage via `lib/session.ts` (`uddol.session.v1`) + `useSession` | preview (browser-local) | `AccountView`: skeleton / signed-out / signed-in; "Preview session … not verified with a server" |
| `/stays` | `(site)/stays/page.tsx` | static | `content/pages.ts` `verticals.stays` | placeholder | `VerticalPlaceholder` (eyebrow `${title} · coming soon`) |
| `/holidays` | `(site)/holidays/page.tsx` | static | `verticals.holidays` | placeholder | `VerticalPlaceholder` |
| `/visa` | `(site)/visa/page.tsx` | static | `verticals.visa` | placeholder | `VerticalPlaceholder` |
| `/flights/search` | `(site)/flights/search/page.tsx` | `force-dynamic` | server fetch `${API_INTERNAL_URL\|NEXT_PUBLIC_API_BASE_URL}/api/flights/search`, `no-store`, 6 s timeout; client refetch via `apiFetch` | sample inventory (`sampleData`) | `FlightResults` + `ResultsLoading` in `Suspense`; `parseSearchQuery`/`validateSearchQuery`; `noindex` |
| `/flights/book` | `(site)/flights/book/page.tsx` | static shell + client | `readSelection()` from `sessionStorage` (`uddol.selection.v2`) | disabled/preview (submit `disabled`, line 304) | `BookingView` via `useSyncExternalStore`; "not a ticket and not charged" |
| `/auth/signup` | `auth/signup/page.tsx` | static shell + client | `GET /api/meta`; `POST /api/auth/register`, `/api/auth/verify-otp` | live (registration + OTP) | `SignupForm` (~1.6k LOC), `AvailabilityNotice`, `useCooldown`; `noindex` |
| `/auth/login` | `auth/login/page.tsx` | static shell + client | `GET /api/meta`; `POST /api/auth/login`; `setSession` | live in mock ("Demo mode is on…"), disabled + notice when `loginAvailable !== true` | `LoginForm`, `PasswordField`, `ErrorSummary`; `noindex` |
| `/auth/forgot-password` | `auth/forgot-password/page.tsx` | static shell + client | `GET /api/meta` (`resetAvailable: false`); `POST /api/auth/forgot-password` → 501 | disabled (notice, button disabled) | `ForgotPasswordForm`; `noindex` |
| 404 | `src/app/not-found.tsx` | static | `metadataFor("notFound")` | live | `Wordmark`, links `/` and `/#search-ticket`; **renders outside `(site)` layout** (no header/footer) |
| error / global-error | `src/app/error.tsx`, `global-error.tsx` | client | props `error`/`reset` | live | `reset()` button; global boundary is inline-styled, no fonts/Tailwind assumption |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest` | `src/app/sitemap.ts`, `robots.ts`, `manifest.ts` | `force-static` | `content/seo.ts`, `IS_INDEXABLE`, `SITE_URL` | gated | sitemap returns `[]` and robots `disallow: /` unless production + `NEXT_PUBLIC_SITE_URL` |

### Content module inventory

| Module | Exports (count) | Purpose |
|---|---|---|
| `content/site.ts` | `NavItem`, `Proof`, `proofs` (0), `site` | Nav (5 items, 3 `soon: true`), footer columns (3 columns, 11 links), `contact` (`hello@uddol.example`, `+880 1XXX-XXXXXX`, no `emailHref`/`phoneHref` by design, comment line 13–14), `payments` (4 planned labels) |
| `content/home.ts` | `hero`, `trustPoints` (3), `DestinationTone`, `destinations` (4: CXB/ZYL/BKK/DXB with `from` prices), `offers` (3, `valid: "Sample — not redeemable"`) | Homepage copy; offers reused by `/offers` |
| `content/pages.ts` | `about`, `contact`, `faqs` (5), `terms` (4), `privacy` (3), `verticals` (3), `verticalNotes` (3) | Long-form pages, legal drafts, FAQ, vertical placeholder copy |
| `content/seo.ts` | `SeoRoute`, `SeoKey`, `seo` (17 entries, 7 `noindex: true`) | One metadata record per route; consumed by `lib/seo.ts#metadataFor` |

`lib/seo.ts` maps each entry to Next `Metadata`: absolute title for home, `alternates.canonical` only
when indexable, `robots.index/follow = IS_INDEXABLE`, OG/Twitter reusing the same copy — so all 10
indexable routes share one OG card (`/og/uddol-og.png`).

### Honest-label audit by route

- **Labelled sample:** `/` (`hero.sampleChip` "Sample fares", `asideNote`, per-destination `sample from`, "Sample offer"), `/offers` (page lead + per-card), `/flights/search` (banner at `flight-results.tsx:553–560`, per-card `sample` chip `flight-card.tsx:151`, search header line 234 "Sample inventory"), `/flights/book` (banner + disabled CTA + "Sample fare … not charged").
- **Labelled placeholder/coming-soon:** `/stays`, `/holidays`, `/visa` (eyebrow + body copy), `/contact` (placeholder note + masked phone + `emailNote`), `/terms` + `/privacy` (`updated: "Placeholder draft · final legal text pending"` plus `LegalPage` footer "This is placeholder legal text"), `site.ts` `footer.contactNote`.
- **Labelled unconnected/disabled:** `/auth/forgot-password` (`resetAvailable` notice), `/auth/login` (notice only when provider mode has no login path), `/account` "Preview session", `signup-form.tsx:625–633` branch on `loginAvailable`.
- **Silent about its own status (by design, live):** `/about`, `/faq` — they *assert* the limits of the rest of the site instead of flagging themselves.
- **Grep:** zero `TODO`/`FIXME`/`XXX`/`HACK` in `src/` (only hits are the masked phone `+880 1XXX-XXXXXX`, `content/site.ts:17`, and form placeholders). Every disabled control carries a reason string or an `AvailabilityNotice`.

### Internal link integrity

Every literal `href`, `` `/${vertical}` `` and `router.push` target, checked against the route tree:

| Target(s) | Where | Resolves |
|---|---|---|
| `/`, `/#search-ticket` | header, footer, `Wordmark`, home, `not-found`, `VerticalPlaceholder`, `AccountView`, `SiteHeader.isActive` | ✅ `#search-ticket` is `(site)/page.tsx:84` |
| `/stays`, `/holidays`, `/visa` | `site.nav`, footer, `SearchWidget` `VerticalPanel` (`/${vertical}`) | ✅ 3 routes |
| `/offers`, `/about`, `/contact`, `/faq` | nav/footer/pages | ✅ |
| `/terms`, `/terms#refunds`, `/privacy` | footer (Legal), `login-form.tsx:263/267`, `signup-form.tsx:1093/1097` | ✅ `refunds` is `terms.sections[2].id` (`content/pages.ts:66`) |
| `/auth/signup`, `/auth/login`, `/auth/forgot-password`, `/account` | header, `AccountView`, signup success card, `LoginForm` | ✅ |
| `/flights/search?from=DAC&to=…`, `/flights/search?${buildSearchParams(...)}` | destination cards, `SearchWidget` submit | ✅ route + `search-keys` whitelist |
| `/flights/book` | `flight-results.tsx:423,436` `router.push` | ✅ |

**Broken: 0.** Two caveats: `seo.notFound.path` (`/404`) is a metadata-only entry with no route, never
emitted because the sitemap filters `noindex`; and a missing selection at `/flights/book` falls back
to an in-page empty state rather than a redirect (`selection.ts`).

## Key facts / invariants

- **17 SEO records / 16 pages / 1 non-route (`/404`).** `sitemap.ts` emits exactly the 10 non-noindex
  paths; `noindex` covers `/flights/search`, `/flights/book`, `/account`, all three `auth` pages, `/404`.
- **Two fetch paths for one endpoint.** `flights/search/page.tsx` calls the API server-side with
  `API_INTERNAL_URL` and a 6 s abort; `FlightResults` can refetch `/api/flights/search` from the
  browser via `apiFetch` (25 s default, `lib/api.ts`, base `NEXT_PUBLIC_API_BASE_URL`, default
  `http://localhost:8000`) — server and client origins can diverge.
- **No route is auth-gated.** `/account` is a static page that reads `localStorage`/`sessionStorage`;
  the session is browser-local, unverified, and `clearSession()` + `router.push("/")` is the whole
  "sign out". This matches README "Session is browser-local".
- **Login state is server-declared, not hard-coded.** `loginAvailable` comes from `/api/meta`
  (`backend/app/main.py:371` = `mode == "mock" or bool(flybooking_login_path)`); `resetAvailable` is
  hard-coded `False`. That is the mechanism that makes login "live in demo, disabled live".
- **`proofs` is intentionally empty** (`content/site.ts:32`), so the home trust-proof `<dl>`
  (`(site)/page.tsx:124`) never renders — no licence/registration claim can leak in without data.
- **Contact details are plain text, not links**, until `emailHref`/`phoneHref` are added; both
  `ContactPage` (`Channel`) and `SiteFooter` branch on presence.
- **All copy flows through `content/`**, as the README swap guide states; components hold structure.

## Gaps, risks, inconsistencies

1. **Copy drift: FAQ and SEO say sign-in is not connected, but `/auth/login` is live in the default
   (mock) mode.** `content/pages.ts:27` ("sign-in … not connected yet"), `content/seo.ts:104`
   ("Login opens once the sign-in service is connected"), `content/home.ts:14` ("sign-in … open as the
   booking partner is connected") — while `login-form.tsx:117` prints "Demo mode is on — sign in with
   an account you verified in this session." README's "Live `/api/auth/login` … answer 501" holds only
   in provider mode; the FAQ is wrong in the default dev experience.
2. **`site.contact.email` is `hello@uddol.example` with a masked phone**, and the footer prints both
   as if real; only `site.footer.contactNote` flags it. The per-item placeholder note exists on
   `/contact`, not in the footer.
3. **`AirlineStrip` hard-codes ten real carrier names** as fallback data (`airline-strip.tsx:8–19`),
   with the section captioned "Sample carrier list". Naming real airlines is factual, but it sits
   close to the README rule against provider/partner names; the caption is the only thing keeping it
   honest.
4. **`/account` has no no-JS guard**: `AccountView` returns a pulse skeleton until `ready`, so without
   JS the page is a permanent skeleton and its sign-in CTA is client-only.
5. **`not-found.tsx` bypasses `(site)` chrome** (no header/footer/nav) and puts `metadataFor("notFound")`
   on a special file — the one place the pattern is used outside a page.
6. **`SITE_URL` defaults to `http://localhost:3200`** and feeds `metadataBase`; non-indexable dev builds
   still emit absolute localhost URLs in canonical/OG tags, relying on `X-Robots-Tag` alone.
7. **`sitemap.ts` lists no `flights` entry** (all flight routes are noindex): a crawler sees 10
   marketing pages and zero product surface, so the sitemap cannot verify route coverage.
8. **`/flights/search` without query params is an empty page rendered from a dynamic route**;
   `metadataFor("flightsSearch")` is shared by empty, validation-error and results states, so error
   states carry the generic title.
9. **`SearchWidget` calls `verticals[vertical]` on a type-narrowed key** (`vertical` excludes
   `"flight"`); safe today because `TABS` and `verticals` hold the same three values, but nothing
   enforces the match at compile time.

## Open questions

- Should FAQ answer `what-works` and `seo.login` be generated from `/api/meta` (as the login/signup
  notices already are) so they stop contradicting demo-mode behaviour?
- Is `proofs` meant to stay empty through launch, or is a client-supplied registration number pending?
  No data shape is documented beyond `{label, value, issuer, url}`.
- Should `/flights/book` redirect to `/#search-ticket` without a selection (it currently renders a
  silent empty state)? Nothing in `content/` owns that message.

## Files read

All 16 `page.tsx` + 3 layouts + `not-found`/`error`/`global-error` + `sitemap`/`robots`/`manifest` under
`src/app/`; `src/content/*.ts`; `src/components/{vertical-placeholder,legal-page,page-header,account-view,site-header,site-footer,wordmark,icons}.tsx`;
`src/components/home/airline-strip.tsx`; `src/components/flights/*.tsx`; `src/components/search/*.tsx`;
`src/components/auth/{login-form,forgot-password-form,signup-form,availability-notice,error-summary}.tsx`;
`src/lib/{seo,session,selection,api,schema,types,search-query}.ts`; `next.config.ts`;
`README.md` (Architecture, Content & brand swap, Honest limitations);
`backend/app/main.py` (350–390), `backend/app/routers/auth.py` (login/forgot).
