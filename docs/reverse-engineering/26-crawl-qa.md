# 26 — Site-wide crawl & runtime health QA

Crawled 2026-12-31 (UTC+06) against the already-running dev stack: Next.js 16.5.3 (dev) on
`http://127.0.0.1:3200` and the mock FastAPI on `http://127.0.0.1:8000`. Read-only exercise:
no source files were edited and no server was started, stopped or restarted. The browser was
local `playwright-core` with `/usr/sbin/chromium` (1440×900 desktop, 390×844 mobile); HTTP
status/redirect chains were taken separately with a request context (`maxRedirects: 0`).

## Headline

| Check | Result |
|---|---|
| Unique internal URLs crawled | **64** (cap ~80 not reached). BFS from `/`, `/flights`, `/help`, `/account`; sitemap, SEO registry, API sample ids and error probes added explicitly |
| Link-graph closure | 64 internal targets found, 64 crawled — 0 linked-but-unvisited, 0 visited-but-unlinked |
| HTTP statuses | 62 × `200`; 2 × `404` (deliberate: `/404` and an unknown path) |
| Document 404 | works: unknown paths → `404` + custom "This page never made it to the gate." page, title "Page not found · Uddol", noindex |
| Console errors | 2, both the browser logging the 404 document itself (noise) |
| `pageerror` / failed requests / 4xx–5xx subresources | 0 / 0 / 0 |
| Broken images | 0 — the site ships **no `<img>` elements at all** (SVG/CSS art); only raster asset is the OG image |
| `sitemap.xml` / `robots.txt` | 200, both intentionally inert in dev (see below) |
| manifest / icon / favicon / OG image | all 200 |
| Header/footer/nav links | 0 broken; every hash target (`#search-ticket`, `#main`, FAQ/terms/privacy anchors) exists |
| Mobile menu (390px) | opens (9 links), Escape closes and restores focus, navigation closes it |
| Mobile horizontal overflow | 1 page: `/flights` (474px document vs 390px viewport) |
| SPA back/forward | no dead ends across home → stays → stay detail → back → forward → back → holidays → back |

Verdict: the crawl is healthy — every linked route loads, the link graph is closed, no console
or page errors, no request failures, all metadata routes resolve. Three real defects were found
(soft-404 for unknown detail ids, duplicated layout chrome on those same pages, and mobile
overflow on `/flights`) plus one low-severity input-handling nit.

## Defects

| # | URL | Issue | Severity | Evidence |
|---|---|---|---|---|
| D1 | `/stays/does-not-exist-qa`, `/holidays/does-not-exist-qa`, `/visa/does-not-exist-qa` | Unknown stay/tour/visa ids render the not-found UI but return **HTTP 200** (soft 404) instead of 404. | Medium | `curl -o /dev/null -w '%{http_code}'` → `200` for all three; root-level misses (`/this-route-does-not-exist-qa`, `/flights/nope`, `/stays/a/b`, `/auth/nope`, `/INDEX`) correctly return `404`. Soft-404 responses are `Transfer-Encoding: chunked`; likely `(site)/loading.tsx` streaming the shell before `notFound()` resolves. Mitigated by `noindex` meta. Artifacts: `qa-shots/crawl/nf-*.png`, `interactions.json`. |
| D2 | same three URLs | The root not-found document is rendered *inside* the `(site)` layout, so its own header/main/footer/skip-link are emitted inside the site chrome: **2 `<header>`, 2 `<main>`, 2 `<footer>`, 2 skip links, duplicate `id="main"`**. Visually the brand lockup appears twice in two stacked header rows. | Medium | DOM counts on all three: header=2, main=2, footer=2, skip=2, `#main`×2, `nav[aria-label=Primary]`=1; standalone `/404` and unknown paths are 1/1/1/1. `nf-stay_missing.png` shows the duplicated "uddol. উড়াল / Search flights" row. Duplicate landmark + duplicate id = a11y and visual defect. |
| D3 | `/flights` @ 390px | **Horizontal page overflow**: document `scrollWidth` 474 vs `clientWidth` 390. The "Preferred airline (optional)" label is `whitespace-nowrap` inside a flex child (`min-w-0 flex-1 basis-[188px]`) that shrinks to 36px, so the label overflows its box; the Fare type / Preferred airline fields are clipped at the right edge. | Medium | `mobile-overflow.json`: `/flights` → `{vw:390, sw:474}`, widest offender `span "(optional)"` right=474. Chain: `airline-preference.tsx:50-55` ← `search-widget.tsx:564`. The 19 other routes measured at 390px are all 390/390. Screenshot `overflow-_flights.png`. |
| D4 | `/stays?checkIn=notadate&checkOut=2027-01-05&guests=99` | Invalid `checkIn` is silently replaced by tomorrow and `guests` clamped to 8; the page then reports "0 sample stays · 4 nights · 8 guests" with no hint the input was rejected. | Low | Empty-state copy "Nothing in the sample set matches this search for 4 nights with 8 guests." Parsing in `stay-query.ts` (`parseStaySearchParams`). Contrast `/stays?city=Nowhereville` which correctly reports "0 sample stays · 1 night · 2 guests". `edge-cases.json`. |

## Error / validation states

| Scenario | Trigger | What renders | Verdict |
|---|---|---|---|
| Invalid search syntax | `/flights/search?from=XXX&to=YYY&depart=notadate` | inline `role=alert`: "Let's fix that search. / Pick a departure date."; no search request fired; inputs retained | pass |
| Same origin/destination | `from=DAC&to=DAC&depart=2027-01-30` | "Departure and destination need to be different airports." | pass |
| Past / impossible / missing return date | `depart=2020-01-01`, `depart=2027-13-45`, `return=nope&tripType=round_trip` | "Pick a departure date from today onwards." / "Pick a departure date." / "Pick a return date." | pass |
| Bad pax / trip type / multi-city | `adults=99`, `infants=5`, `tripType=spacecruise`, one-leg `multi_city` | "Adults must be between 1 and 9." / "Infants must be between 0 and 4." / "Choose a trip type." / "Add at least two legs for a multi-city search." | pass |
| Unknown but well-formed airport codes | `/flights/search?from=ZZZ&to=QQQ&depart=2027-01-30` | h1 "ZZZ → QQQ" + `role=alert` "Check the search details. / Unknown airport code. Pick an origin and destination from the list. / Reference: bf6c91c9…" with "Edit search" / "Start over" | pass |
| Valid search | `/flights/search?from=DAC&to=DXB&depart=2027-01-30` | results render (Dhaka → Dubai, carriers 6E from ৳ 66,670, quote/validity line), 200, no console errors | pass |
| Unknown stay / tour / visa id | `/stays/does-not-exist-qa`, `/holidays/does-not-exist-qa`, `/visa/does-not-exist-qa` | not-found UI (titles "Stay not found" / "Package unavailable" / "Visa service unavailable") | **D1 + D2** |
| Encoded / traversal id | `/stays/%3Cscript%3E`, `/holidays/..%2F..%2Fetc` | not-found UI, no crash | pass (same D1/D2 status issue) |
| API 500 envelope | intercepted `**/api/hotels**`, `**/api/tours**`, `**/api/visa**` → 500 | `role=alert` "COULDN'T LOAD STAYS/PACKAGES/VISA SERVICES …" with server message + "Try again"; page chrome intact; no `pageerror` | pass |
| API 422 envelope | intercepted `**/api/hotels**` → 422 with `errors[]` | "COULDN'T LOAD STAYS … Validation failed. Try again" | pass |
| API unreachable | intercepted `**/api/hotels**` → network abort | "COULDN'T LOAD STAYS … We couldn't reach the server. Check your connection and try again. Try again" | pass |
| Empty result set | `/stays?city=Nowhereville` | "NO STAYS FOUND / Nothing in the sample set matches this search. / Try another destination, dates or guest count. / Clear search" | pass |
| Visa inquiry form | empty submit; then bad email | empty: 4 `aria-invalid` fields + "Check the highlighted fields …"; bad email: "Enter an email address like name@example.com."; no POST fired either time | pass |

## Metadata, sitemap, robots, assets

- **robots.txt** — 200 `text/plain`: `User-Agent: *` / `Disallow: /`. Every response also carries
  `X-Robots-Tag: noindex, nofollow`; all 64 crawled pages carry meta `noindex` (60 × `noindex, nofollow`;
  `/404`, the unknown path and the stays/visa not-found pages emit `noindex` only while the holidays
  not-found emits `noindex, nofollow` — cosmetic inconsistency). This is **expected in dev**:
  `IS_INDEXABLE = NODE_ENV==="production" && NEXT_PUBLIC_SITE_URL` (`src/lib/seo.ts`), documented in
  `DEPLOYMENT.md` §SEO and `.env.example`.
- **sitemap.xml** — 200 `application/xml`, empty `<urlset/>` for the same reason, so there are no
  sitemap URLs to resolve in this environment. When indexable it emits the 12 non-noindex entries in
  `src/content/seo.ts` (`/`, `/offers`, `/about`, `/contact`, `/faq`, `/help`, `/flights`, `/holidays`,
  `/visa`, `/terms`, `/privacy`, `/policies/cancellation`) — all 12 return 200 in this crawl. `/stays`
  and `/umrah` are deliberately `noindex` today (comment in `seo.ts`), so they would be absent from the
  production sitemap until that is lifted.
- **manifest** — `/manifest.webmanifest` 200 `application/manifest+json`: name Uddol, `start_url: /`,
  icon `/icon.svg`. `/icon.svg` 200 `image/svg+xml` (315 B), `/favicon.ico` 200 `image/x-icon`;
  the versioned icon/favicon URLs in the HTML load without error.
- **OG image** — `/og/uddol-og.png` 200 `image/png` 82,552 B, referenced by `og:image` and
  `twitter:image` on every page. Canonicals/OG URLs use the dev fallback `http://localhost:3200`
  (home canonical `http://localhost:3200`); production needs `NEXT_PUBLIC_SITE_URL`.
- **Fonts** — 4 woff2 preloads (incl. Noto Sans Bengali subset), no failed loads.
- **Assets in aggregate** — 64 page loads: 0 failed requests, 0 4xx/5xx subresources, 0 `<img>` tags.
- **Redirects** — trailing slash → 308 to the canonical path (`/stays/`, `/flights/`, `/holidays/`);
  `/INDEX` → 404; no other redirects in the crawl.
- **Security headers** on documents: CSP (dev adds `'unsafe-eval'` + `ws:`), `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP.

## Header / footer / nav link verification

All 16 unique href targets in the header, footer and nav were crawled and return 200:
`/`, `/stays`, `/holidays`, `/visa`, `/umrah`, `/offers`, `/help`, `/faq`, `/contact`, `/about`,
`/terms`, `/privacy`, `/policies/cancellation`, `/auth/login`, `/auth/signup` and `/#search-ticket`
(anchor present on `/` and `/flights`); the `#main` skip target exists on every page. All hash
targets (FAQ/terms/privacy/cancellation section anchors, `#inquiry`, `#main`, `#search-ticket`) were
checked against each destination's id set — 0 broken. No external links exist on the site (0 http(s)
external anchors, no `mailto:`/`tel:` hrefs in source), so external-link status checking was vacuous.
Hash navigation from `/stays` header "Flights" lands on `/#search-ticket` (scrollY 414, anchor at
112px); the first Tab stop is "Skip to main content" and Enter moves focus to `<main>`.

## Mobile (390×844)

Mobile menu button: `aria-label="Open menu"`, `aria-expanded="false"` → click → `"Close menu"`,
`aria-expanded="true"`, `#mobile-menu` visible with 9 links (7 nav + Sign in + Agency sign-up) and
both CTAs. Escape closes it and returns focus to the toggle. Tapping "Stays" navigates to `/stays`
and the menu closes (`aria-expanded="false"`, label back to "Open menu"). It is an inline expanding
panel (pushes content down, no backdrop/scroll lock needed). One layout defect: D3 on `/flights`
(474px vs 390px); the other 19 checked routes are 390/390.

## SPA navigation and history

home → header Stays (`/stays`, h1 "Places to sleep, plainly described.") → first stay card
(`/stays/hotel-nilgiri-cloud-lodge?checkIn=…&checkOut=…&guests=2`, h1 "Nilgiri Cloud Lodge") →
Back (`/stays`, 28 hotel links restored) → Forward (detail) → Back → footer "Holidays"
(`/holidays`) → Back (`/stays`). No dead ends, no lost state, 0 page errors.

## Dev-server noise (not defects)

- Console error on `/404` and the unknown path — "Failed to load resource: the server responded with
  a status of 404 (Not Found)" is the browser logging the document response itself; `badResponses`
  lists only that document URL.
- `nextjs-portal` (Next dev tools) exists in the DOM on every page; not an error.
- CSP `'unsafe-eval'`/`ws:`, localhost API origins, `noindex`, `Disallow: /`, empty sitemap and
  `localhost:3200` canonical/OG URLs are all dev-only gates in `next.config.ts` / `src/lib/seo.ts`.

## Not covered / gaps

- **Production mode not exercised** (servers untouched): sitemap entries, robots `Allow`, absolute
  canonical/OG URLs, HSTS and whether D1's 200 soft-404 persists under `next start` all need a
  prod-build check with `NEXT_PUBLIC_SITE_URL` set.
- Logged-in flows (login/OTP/signup, booking steps, account, payment) were not exercised — no
  credentials used; `/flights/book` and `/account` were only checked in their signed-out states.
- Chromium only; no Firefox/WebKit. No axe/AT sweep beyond landmark, duplicate-id and h1 checks.
- Detail-page interactive tabs (tour tabs, stay room pickers) were rendered but not clicked through.

## Artifacts

- `qa-shots/crawl/` — 43 PNGs + 5 JSON (`crawl-results.json` all 64 URLs with status/title/H1/links/
  anchors/meta/console capture; `interactions.json`; `edge-cases.json`; `api-errors.json`;
  `mobile-overflow.json`). Directory is excluded from git via `/qa-shots/` in `.git/info/exclude`
  (the repo `.gitignore` had no rule; no tracked file was modified).
- Probe scripts live outside the repo in `~/.hermes/cache/scratch/qa/` (`crawl.mjs`, `interactions.mjs`,
  `edge.mjs`, `api-errors.mjs`, `overflow.mjs`, `dupes.mjs`, `hashnav.mjs`).

## Appendix A — every crawled URL

| URL | HTTP | Title | H1 | Notes |
|---|---|---|---|---|
| `/help` | 200 | Help centre — booking, payments, baggage and visas · Uddol | Answers before you ask. | noindex |
| `/flights` | 200 | Flights from Bangladesh — search sample fares · Uddol | Flights, with the fine print up front. | noindex |
| `/` | 200 | Uddol — flights, stays and visas from Bangladesh | A little lift for every journey. | noindex |
| `/account` | 200 | Your account · Uddol | You're not signed in. | noindex |
| `/stays` | 200 | Stays in Bangladesh — sample hotels and resorts · Uddol | Places to sleep, plainly described. | noindex |
| `/holidays` | 200 | Small-group holidays from Bangladesh · Uddol | Small-group trips, planned properly. | noindex |
| `/visa` | 200 | Visa support and document checklists · Uddol | Paperwork, without the headache. | noindex |
| `/offers` | 200 | Launch offers & rewards (sample) · Uddol | Small things that add up. | noindex |
| `/umrah` | 200 | Umrah packages from Bangladesh (sample) · Uddol | Umrah, with the details looked after. | noindex |
| `/about` | 200 | About Uddol — a calmer way to travel · Uddol | We are building a calmer way to travel. | noindex |
| `/faq` | 200 | Flight, booking and account FAQs · Uddol | Good questions, plain answers. | noindex |
| `/contact` | 200 | Contact Uddol — talk to the team · Uddol | The inbox is being set up. | noindex |
| `/terms` | 200 | Terms & conditions · Uddol | Terms & conditions | noindex |
| `/privacy` | 200 | Privacy policy · Uddol | Privacy policy | noindex |
| `/policies/cancellation` | 200 | Cancellation, refund and rescheduling policy (draft) · Uddol | Cancellation, refund & rescheduling policy | noindex |
| `/auth/login` | 200 | Sign in · Uddol | Sign in to Uddol. | noindex |
| `/auth/signup` | 200 | Create an agency account · Uddol | Open your Uddol desk. | noindex |
| `/auth/forgot-password` | 200 | Forgot password · Uddol | Forgot your password? | noindex |
| `/flights/search` | 200 | Flight search · Uddol | Start a flight search | noindex |
| `/auth/reset-password` | 200 | Reset password · Uddol | This reset link is incomplete. | noindex |
| `/flights/book` | 200 | Passenger details · Uddol | Sign in to continue your booking. | noindex |
| `/404` | 404 | Page not found · Uddol | This page never made it to the gate. | console: 1, noindex |
| `/this-route-does-not-exist-qa` | 404 | Page not found · Uddol | This page never made it to the gate. | console: 1, noindex |
| `/stays/hotel-nilgiri-cloud-lodge` | 200 | Nilgiri Cloud Lodge — Bandarban · Uddol | Nilgiri Cloud Lodge | noindex |
| `/stays/hotel-sagar-nirmal-bay` | 200 | Sagar Nirmal Bay Resort — Cox's Bazar · Uddol | Sagar Nirmal Bay Resort | noindex |
| `/stays/hotel-sreemangal-canopy` | 200 | Sreemangal Canopy Eco Resort — Sreemangal · Uddol | Sreemangal Canopy Eco Resort | noindex |
| `/stays/hotel-banani-skyline` | 200 | Banani Skyline Suites — Dhaka · Uddol | Banani Skyline Suites | noindex |
| `/stays/hotel-kolatoli-seabreeze` | 200 | Kolatoli Seabreeze Suites — Cox's Bazar · Uddol | Kolatoli Seabreeze Suites | noindex |
| `/stays/hotel-tea-valley-grand` | 200 | Tea Valley Grand Sylhet — Sylhet · Uddol | Tea Valley Grand Sylhet | noindex |
| `/stays/hotel-inani-palm-grove` | 200 | Inani Palm Grove Cottages — Cox's Bazar · Uddol | Inani Palm Grove Cottages | noindex |
| `/stays/hotel-batali-hill-heritage` | 200 | Batali Hill Heritage Hotel — Chattogram · Uddol | Batali Hill Heritage Hotel | noindex |
| `/stays/hotel-kuakata-sunrise` | 200 | Kuakata Sunrise Beach House — Kuakata · Uddol | Kuakata Sunrise Beach House | noindex |
| `/stays/hotel-dhanmondi-courtyard` | 200 | Dhanmondi Courtyard Residency — Dhaka · Uddol | Dhanmondi Courtyard Residency | noindex |
| `/stays/hotel-himchhari-hillside` | 200 | Himchhari Hillside Retreat — Cox's Bazar · Uddol | Himchhari Hillside Retreat | noindex |
| `/stays/hotel-uttara-orchid` | 200 | Uttara Orchid Business Hotel — Dhaka · Uddol | Uttara Orchid Business Hotel | noindex |
| `/stays/hotel-patenga-coastal` | 200 | Patenga Coastal Inn — Chattogram · Uddol | Patenga Coastal Inn | noindex |
| `/stays/hotel-ratargul-waterfront` | 200 | Ratargul Waterfront Lodge — Sylhet · Uddol | Ratargul Waterfront Lodge | noindex |
| `/holidays/tour-sajek-valley-cloud` | 200 | Sajek Valley: Cloud Trail Weekend · sample holiday · Uddol | Sajek Valley: Cloud Trail Weekend | noindex |
| `/holidays/tour-saint-martin-coral` | 200 | Saint Martin: Coral Island Getaway · sample holiday · Uddol | Saint Martin: Coral Island Getaway | noindex |
| `/holidays/tour-sundarbans-mangrove` | 200 | Sundarbans: Mangrove River Expedition · sample holiday · Uddol | Sundarbans: Mangrove River Expedition | noindex |
| `/holidays/tour-malaysia-kuala-lumpur` | 200 | Malaysia: Kuala Lumpur & Genting Highlands · sample holiday · Uddol | Malaysia: Kuala Lumpur & Genting Highlands | noindex |
| `/holidays/tour-thailand-bangkok-pattaya` | 200 | Thailand: Bangkok & Pattaya Highlights · sample holiday · Uddol | Thailand: Bangkok & Pattaya Highlights | noindex |
| `/holidays/tour-nepal-kathmandu-pokhara` | 200 | Nepal: Kathmandu & Pokhara Valley · sample holiday · Uddol | Nepal: Kathmandu & Pokhara Valley | noindex |
| `/holidays/tour-sri-lanka-colombo-kandy` | 200 | Sri Lanka: Colombo, Kandy & Ella · sample holiday · Uddol | Sri Lanka: Colombo, Kandy & Ella | noindex |
| `/holidays/tour-maldives-maafushi` | 200 | Maldives: Maafushi Island Escape · sample holiday · Uddol | Maldives: Maafushi Island Escape | noindex |
| `/holidays/tour-bhutan-paro-thimphu` | 200 | Bhutan: Paro, Thimphu & Punakha · sample holiday · Uddol | Bhutan: Paro, Thimphu & Punakha | noindex |
| `/holidays/umrah-economy-9n` | 200 | Umrah Economy: Makkah & Madinah · sample Umrah · Uddol | Umrah Economy: Makkah & Madinah | noindex |
| `/holidays/tour-turkey-istanbul-cappadocia` | 200 | Turkey: Istanbul & Cappadocia Trail · sample holiday · Uddol | Turkey: Istanbul & Cappadocia Trail | noindex |
| `/holidays/umrah-family-7n` | 200 | Umrah Family: Together in the Haramayn · sample Umrah · Uddol | Umrah Family: Together in the Haramayn | noindex |
| `/holidays/umrah-premium-6n` | 200 | Umrah Premium: Haram-View Stay · sample Umrah · Uddol | Umrah Premium: Haram-View Stay | noindex |
| `/holidays/umrah-ramadan-10n` | 200 | Ramadan Umrah: Last Ten Nights · sample Umrah · Uddol | Ramadan Umrah: Last Ten Nights | noindex |
| `/visa/visa-sri-lanka-eta` | 200 | Sri Lanka Tourist ETA · sample visa checklist · Uddol | Sri Lanka Tourist ETA | noindex |
| `/visa/visa-malaysia-tourist` | 200 | Malaysia Tourist eVisa · sample visa checklist · Uddol | Malaysia Tourist eVisa | noindex |
| `/visa/visa-india-tourist` | 200 | India Tourist e-Visa · sample visa checklist · Uddol | India Tourist e-Visa | noindex |
| `/visa/visa-thailand-tourist` | 200 | Thailand Tourist e-Visa · sample visa checklist · Uddol | Thailand Tourist e-Visa | noindex |
| `/visa/visa-malaysia-business` | 200 | Malaysia Business eVisa · sample visa checklist · Uddol | Malaysia Business eVisa | noindex |
| `/visa/visa-singapore-tourist` | 200 | Singapore Tourist e-Visa · sample visa checklist · Uddol | Singapore Tourist e-Visa | noindex |
| `/visa/visa-uae-tourist` | 200 | UAE Tourist Visa (30 Days) · sample visa checklist · Uddol | UAE Tourist Visa (30 Days) | noindex |
| `/visa/visa-thailand-business` | 200 | Thailand Business Non-Immigrant Visa · sample visa checklist · Uddol | Thailand Business Non-Immigrant Visa | noindex |
| `/visa/visa-saudi-umrah-tourist` | 200 | Saudi Arabia Umrah & Tourist eVisa · sample visa checklist · Uddol | Saudi Arabia Umrah & Tourist eVisa | noindex |
| `/visa/visa-turkey-tourist` | 200 | Turkey Tourist e-Visa · sample visa checklist · Uddol | Turkey Tourist e-Visa | noindex |
| `/stays/does-not-exist-qa` | 200 | Stay not found · Uddol | This page never made it to the gate. | noindex (D1/D2) |
| `/holidays/does-not-exist-qa` | 200 | Package unavailable · Uddol | This page never made it to the gate. | noindex (D1/D2) |
| `/visa/does-not-exist-qa` | 200 | Visa service unavailable · Uddol | This page never made it to the gate. | noindex (D1/D2) |
