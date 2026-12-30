# Uddol E2E coverage

Playwright end-to-end suite for the Uddol OTA frontend (`src/`), run against a local dev
web server and the local mock API. Last verified: **57 passed, 0 failed, ~26s** (two
consecutive runs, 2 workers, Chromium).

## How to run

Prerequisites:

- Web server running at `http://127.0.0.1:3200` (`npm run dev` / `next dev`), dev mode.
- Mock API running at `http://127.0.0.1:8000` with rate limits disabled for the run.
- Chromium available at `/usr/sbin/chromium` (or omit `PLAYWRIGHT_CHROMIUM_PATH` to let
  Playwright resolve its bundled browser).

Command:

```bash
PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium \
E2E_BASE_URL=http://127.0.0.1:3200 \
npx playwright test
```

Environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `E2E_BASE_URL` | `http://localhost:3200` | Web app origin Playwright navigates to. |
| `PLAYWRIGHT_CHROMIUM_PATH` | (Playwright bundled) | Explicit Chromium executable; passed with `--no-sandbox --disable-dev-shm-usage`. |
| `E2E_API_URL` | `http://127.0.0.1:8000` | API origin used only by request-level meta/capability checks in `meta.spec.ts`. |

The suite never starts or stops servers and never commits state. Config: `playwright.config.ts`
(Chromium project, 1440×900 viewport, 45s test timeout, 8s expect timeout, 2 workers, retries
only in CI). Mobile checks override the viewport to 390×844 inside the specs.

## Suite structure

Specs live in `e2e/`; shared code lives in `e2e/support/`:

- `support/mock-api.ts` — installs `page.route("**/api/**")` for browser-side API calls and
  serves deterministic parity responses (plus CORS preflight). Export: `mockApi(page, config)`.
- `support/parity-fixtures.ts` — in-memory fixtures/store: airports, search inventory, fare
  families/rules, auth users/OTP/tokens, account, travellers, bookings/payment/confirmation,
  offers/stays/tours/visa content, plus `/api/meta` capabilities.
- `support/page-helpers.ts` — shared helpers: `refineSearchOnPage`, `selectButtons`,
  `waitForHomeSearchReady`, `expectNoHorizontalOverflow`, `seedSession`, key constants.

| Spec | Tests | Focus |
| --- | --- | --- |
| `a11y-smoke.spec.ts` | 7 | Skip link focus/jump across layouts, keyboard combobox, Escape-closes dialogs/sheets, 17-route landmark + h1 + console/page-error walk, mobile menu/travellers sheets. |
| `account.spec.ts` | 2 | Signed-in account loads profile/bookings/travellers, profile save, traveller add/remove, profile update + sign out clears session. |
| `api-errors.spec.ts` | 3 | Client-side 422 search envelope (non-retryable), 422 login envelope (no session), 500 account load envelope + Try again recovery. |
| `auth.spec.ts` | 12 | Signup validation + agency/individual OTP signup, capability/availability gates, forgot → reset → login, remember/unremember session storage, sign out, 429 retry-after cooldown. |
| `booking.spec.ts` | 3 | One-way auth gate + selection kept, full four-step booking → confirmation → account booking, invalid-selection recovery state. |
| `content.spec.ts` | 4 | Help centre search/topic filters, FAQ accordion, offers board + type filter, legal/policy/company page headings (`/terms`, `/privacy`, `/policies/cancellation`, `/about`, `/contact`). |
| `flight-fares.spec.ts` | 3 | Flight details drawer, fare families/rules/revalidation to booking gate, fare-change error handling. |
| `home-search.spec.ts` | 6 | Round-trip default submit, one-way + fare type, multi-city legs, sort/filter URL persistence + reload, airline strip, mobile 390 submit/refine overflow. |
| `meta.spec.ts` | 3 | `robots.txt` / `sitemap.xml` / manifest / OG image content, dev-mode indexing gate (disallow-all robots, empty sitemap, `noindex` headers/meta), `/api/meta` capabilities. |
| `not-found.spec.ts` | 2 | Detail soft-404 for stays/holidays/visa unknown ids (HTTP 404 + single header/main/footer), unknown top-level route 404 with recovery links/footer. |
| `responsive.spec.ts` | 1 | Mobile 390px no horizontal overflow on `/`, `/flights`, `/flights/search`, `/flights/book`, `/stays`, `/holidays`, `/visa`, `/offers`, `/auth/signup`, `/account`. |
| `results-states.spec.ts` | 4 | 500 search envelope + retry, aborted request network error, invalid search params rejected before fetch, zero-result empty state. |
| `round-trip.spec.ts` | 1 | Round-trip search → outbound/return fare selection → Continue → auth gate (selection persisted) → login → four-step booking → confirmation (both legs, round-trip total) → account booking. |
| `verticals.spec.ts` | 6 | Stays/holidays/umrah/visa explorers, filters and SSR detail pages, visa inquiry validation + mock receipt. |

Total: 14 spec files, 57 tests. Reports/artifacts: `test-results/` on failure; list reporter by
default (CI adds HTML report under `playwright-report/`).

## Coverage map

| Feature area | Covered by | What is asserted |
| --- | --- | --- |
| Flight search widget | `home-search`, `a11y-smoke` | Round-trip default, one-way/Umrah, multi-city two legs, airport combobox keyboard selection, travellers dialog Escape. |
| Search results & states | `home-search`, `results-states`, `flight-fares` | Sort/filter/carrier URL persistence and reload, zero results, 500 + retry, 422 non-retryable envelope, aborted-network copy without dev-host leaks, invalid URL params blocked before API call. |
| Fare selection & details | `flight-fares`, `round-trip`, `booking` | Fare families, rules, revalidation, fare-changed error, selection into auth gate, round-trip outbound + return selection. |
| Booking flow | `booking`, `round-trip` | Auth gate keeps selection and `next=/flights/book`; four-step flow (travellers prefilled, add-ons, demo payment, confirmation PNR/invoice); round-trip total and both legs; recovery states. |
| Authentication | `auth`, `account`, `api-errors` | Signup validation, agency & individual OTP (wrong code rejected, `1234` succeeds), login availability gates, forgot/reset password, remember vs sessionStorage, 429 cooldown, 422 login envelope, sign out clears token. |
| Account | `account`, `round-trip`, `api-errors` | Profile/booking/travellers load, profile edit persisted, traveller add/remove with confirm, sign out redirect + signed-out state, 500 load error + retry recovery, confirmed booking visible on account. |
| Verticals | `verticals` | Stays/holidays/umrah/visa list filters, SSR details, disabled booking/enquiry honesty copy, visa inquiry validation + submission. |
| Content & legal | `content` | Help search/topic filters, FAQ accordion, offers board/type filter, headings/draft notice on `/terms`, `/privacy`, `/policies/cancellation`, `/about`, `/contact`. |
| 404 handling | `not-found` | HTTP 404 for unknown stay/tour/visa ids and unknown top-level route; single banner/main/contentinfo; h1 and recovery/helpful links. |
| Mobile 390px | `responsive`, `home-search`, `a11y-smoke` | No horizontal overflow on the 10 required routes; mobile menu and travellers sheet Escape; search → results overflow. |
| Accessibility shell | `a11y-smoke` | Skip link is first tab stop + jumps to `#main` on content/auth/account/not-found layouts; one h1 per key route; single banner/main and expected footer landmark; no console/page errors across a 17-route walk. |
| SEO / metadata | `meta` | Metadata routes return real content with right content types; dev build gates indexing (disallow-all robots, no sitemap URLs, `X-Robots-Tag` and meta `noindex, nofollow`). |
| Error envelopes | `results-states`, `api-errors`, `auth` | 429/500/422 envelopes surface `message`, `request_id` reference, retry vs non-retry actions; malformed/aborted requests give friendly copy. |

## Fixture notes

- Browser-side `/api/**` requests are intercepted by `mockApi()`; CORS preflight is answered.
  SSR pages (initial `/flights/search`, verticals details, detail 404 lookups, meta routes)
  still call the real local mock API at `:8000`, so backend fixtures must match the sample
  inventory used in assertions.
- Test data is synthetic: `qa.tester@example.com`, OTP `1234`, token `test-token-123`,
  `Nadia Rahman` / `nadia@example.com` for visa inquiry. No real personal data or provider
  calls are made.
- Mock search inventory: 4 outbound flights (2A 512, BG 210, BG 480, BS 171) and 2 return
  flights (BG 211, BS 172); 4 fare families each (Saver/Smart/Flex/Premium Flex) selected by
  exact radio value (e.g. `mock-2a512-flex`, `mock-bg211-flex`).
- Round-trip mocks: serving `/api/flights/search` registers return itineraries/fares; booking
  creation accepts `returnItineraryId`/`returnFareId`, sums both legs in the price, and copies
  the return leg into the confirmation (outbound Flex 5,100 + return Flex 5,350 = 10,450).
- Account error injection uses the `account` override in `mockApi(page, { account })`; search
  and login overrides use `search` / `login`.
- `seedSession()` uses `addInitScript` (re-runs on every document load), so the sign-out test
  seeds via `localStorage` on the page origin instead to avoid re-seeding after logout.

## Known limits

- **Dev-mode assumptions:** the indexing gate test asserts the non-indexable build
  (`IS_INDEXABLE=false`). Pointing the suite at a production build with `NEXT_PUBLIC_SITE_URL`
  flips robots/sitemap/noindex; the dev-gating test skips itself in that case, and content
  assertions assume the local sample backend.
- **Chromium only:** no Firefox/WebKit projects; mobile coverage is a 390×844 viewport override
  in Chromium, not real devices.
- **Mocked vs real API:** client flows use parity mocks; SSR fetches hit the local mock API
  (not a live provider). No real payment, ticketing, email or OTP delivery occurs.
- **Soft-404 in dev:** `notFound()` on dynamic detail routes streams an error shell in dev;
  the browser recovers to the site not-found boundary, so assertions run after navigation and
  check the rendered DOM + HTTP status. A production build may render the 404 fully server-side.
- **No `/legal` route:** the app has no `/legal` path (it 404s); legal coverage targets the
  actual routes `/terms`, `/privacy`, `/policies/cancellation`.
- **Scope exclusions:** no visual regression screenshots, no load/performance testing, no
  real-provider or rate-limit-enabled runs, and no cross-browser keyboard/a11y matrix.
- **Runtime:** ~26s on 2 workers with the current 57 tests; adding many page.goto loops will
  push past the ~40s target.
