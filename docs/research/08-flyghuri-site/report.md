# 08 — FlyGhuri public site beyond auth (flyghuri.com)

Read-only anonymous recon of FlyGhuri's public pages, search widget and logged-out flight search.
No signup, login, booking, payment, OTP, or personal data submitted. Nothing was fuzzed or bypassed.

## 1. Snapshot

| | |
|---|---|
| Target | `https://flyghuri.com` (consumer site) |
| Date / time | 2026-12-29, 20:15–20:45 +06 (14:15–14:45 UTC) |
| Method | `curl` for static HTML/CSS/JS + JSON GETs; Playwright (Chromium `/usr/sbin/chromium`, headless, 1440×900 and 390×844) for rendered pages, widget interaction and screenshots |
| Volume | ~47 HTTP page loads on `flyghuri.com` (29 curl probes + 18 Playwright page loads, ≤1 req/s), 3 public API GETs on `api.flyghuri.com`; 26 screenshots |
| Stack observed | Next.js App Router (RSC payloads, `?_rsc=` prefetch, `x-nextjs-cache: HIT`, `X-Powered-By: Next.js`) behind `nginx/1.24.0 (Ubuntu)`; React + Redux Toolkit + RTK Query (providers `ReduxProvider`, `ToastProvider`, `SidebarProvider`); Tailwind-style utility CSS; `lucide` icons; Inter via `next/font/google`; Google Identity Services loaded on auth surfaces |
| Public API | `https://api.flyghuri.com/api/v1` (envelope `{status, message, code, data, metaData, links}`) |
| Auth boundary | Only entry points seen: `/auth/login`, `/auth/signup` (header buttons); auth deep dive is `07-flyghuri-auth` |
| Not available | No captcha, no login wall on search/results, no country selector/currency switcher |

Pages loaded and kept: `/`, `/about-us`, `/careers`, `/press-media`, `/partners`, `/faq`,
`/privacy-policy`, `/terms-and-conditions` (all 19 accordion sections expanded), `/cancellation-reissue-policy`,
`/hotel`, `/booking` (empty state), and `/search-results?...` after one live search.
`robots.txt` and `sitemap.xml` do **not** exist — both return the HTML not-found page (HTTP 200).
Unknown paths return HTTP 404 with the same generic not-found shell (full probe list in `data/routes-probe.json`).

## 2. Visual identity

**Palette (exact, from CSS `:root`)**

| Token | RGB | Hex |
|---|---|---|
| primary-50 | 242 238 249 | `#F2EEF9` |
| primary-100 | 226 219 242 | `#E2DBF2` |
| primary-200 | 201 187 231 | `#C9BBE7` |
| primary-300 | 171 149 218 | `#AB95DA` |
| primary-400 | 134 102 201 | `#8666C9` |
| primary-500 | 107 68 189 | `#6B44BD` |
| primary-600 | 87 43 180 | `#572BB4` |
| primary-700 | 71 35 148 | `#472394` |
| primary-800 | 54 27 112 | `#361B70` |
| primary-900 | 37 18 76 | `#25124C` |
| primary-950 | 22 11 45 | `#160B2D` |

- Accent orange is Tailwind's orange scale: `#F97316` (orange-500), `#EA580C` (orange-600), `#FB923C` (orange-400) — used for the "fly" part of the logo, strikethrough old prices, ad eyebrows.
- Page canvas: home `body` is `bg-gray-100` (`rgb(243,244,246)`); inner pages use a near-white cool gray with white `rounded-2xl` cards and very light borders/shadows. Header on inner pages/results is solid primary-600 `#572BB4`; on home it is transparent over the hero.
- Theme is runtime-swappable: inline script reads `localStorage.primary_theme_vars` / `primary_theme_tone` and sets CSS vars on `<html>` — i.e. white-label theming support.

**Type** — Inter (variable, `--font-inter`), no serif. Heavy `font-black` headings on home; `font-semibold` labels; small body text. Home H1 `text-xl sm:text-2xl md:text-3xl font-black text-primary-800`.

**Logo** — `/assets/fg-logo.png` (1200×349), lowercase wordmark **flyghuri**: "fly" orange, "ghuri" deep purple, orange dot over the "i". A white "ghuri" variant sits on purple header/hero artwork.

**Layout motif / what makes it recognizable**
- Home: full-bleed illustrated hero (`/assets/bg/bg-brand.jpg`, peach→lavender gradient, orange/purple ribbons, dotted world map with flight arcs, city skyline) with a large white rounded search card floating on top; Flight/Hotel pill tabs overlap the card's top edge.
- Pill chips for fare types, 2xl radii everywhere, purple gradient primary buttons (`from-primary-600 to-primary-700`, `hover:scale-105`).
- Promo cards are promotional poster art (ChatGPT-style images on `ghuri.s3.amazonaws.com`) with oversized display headlines (Senior Citizen Fare, "THAILAND IS CALLING", SalamAir Now Live).
- Results page: solid purple header, white search-summary bar, left filter rail of stacked cards, result cards with a dotted purple flight-path + airplane icon.
- Persistent floating purple right-edge **Age Calculator** tab (all pages) and a purple floating quick-action square bottom-right.
- Inner pages: white card stack on gray, purple line icons in pale-lavender circles, uppercase section eyebrows (OUR STORY, WHAT WE OFFER, WHY CHOOSE FLYGHURI) — no photos.

Screens: `screens/home-desktop.png`, `home-mobile.png`, `home-mobile-menu.png`, `home-footer-desktop.png`, `page-about-us-desktop.png` (+ mobile), `page-*`, `results-desktop.png`, `results-mobile.png`.

## 3. Information architecture — nav, footer, URL map

**Header** (fixed, 64px): logo → `/` · Sign In → `/auth/login` · Sign Up → `/auth/signup`. **No link navigation on desktop at all.** On mobile a hamburger opens a 240px drawer with only **Flights** (`/`) and **About Us** (`/about-us`).

**Footer** (four columns, pale lavender gradient):
- Brand: logo, tagline, social icons (Facebook + LinkedIn real; Twitter/X and Instagram are `#` placeholders).
- Quick Links: About Us `/about-us` · Careers `/careers` · Press & Media `/press-media` · Partners `/partners`.
- Policies: FAQ `/faq` · Privacy Policy `/privacy-policy` · Terms & Conditions `/terms-and-conditions` · Cancellation & Reissue Policy `/cancellation-reissue-policy`.
- Contact: `support@flyghuri.com`; "Upcoming App" Google Play + App Store badges (images, no links; URLs are Wikimedia badge SVGs).
- Bottom strip: `APPROVED BY` IATA (`/assets/partners/iata.png`) · `REGISTERED AT` D&B (`/assets/partners/dnb.webp`, links to D&B company profile) · `WE ACCEPT` bKash, Nagad, Visa, Mastercard, Amex · © 2026 FlyGhuri · flyghuri.com.

**Route map**

| Route | Status | Notes |
|---|---|---|
| `/` | 200 | Home: hero search, promos, ad banner, deals, destinations, airlines |
| `/search-results?tripType=…` | 200 | Flight results (URL built from widget) |
| `/hotel` | 200 | Placeholder: "Hotel Bookings / Feature Under Development" |
| `/booking` | 200 | Requires `searchId` + `sequenceCode`; empty state "Missing search ID or sequence code" |
| `/about-us` | 200 | Story, mission/values/commitment, 6 services, why-choose, contact |
| `/careers` | 200 | 3 "why join" cards; "No open positions at the moment"; CTA `mailto:support@flyghuri.com` |
| `/press-media` | 200 | "Coming Soon" |
| `/partners` | 200 | 8 partner cards; CTA `mailto:info@flyghuri.com` |
| `/faq` | 200 | "Coming Soon" |
| `/privacy-policy` | 200 | 7 sections |
| `/terms-and-conditions` | 200 | 19 accordion sections (all expanded for capture) |
| `/cancellation-reissue-policy` | 200 | General policy, 48-hour rule, refund/EMI details |
| `/auth/login`, `/auth/signup` | — | Auth pages, out of scope here |
| `/visa`, `/offers`, `/deals`, `/promotions`, `/contact`, `/blog`, `/flights` | 404 | Probed; no dedicated pages |
| Bundle-only (not visited) | — | Agency/admin portal routes exist in the shared layout bundle: `/terminal`, `/reservations`, `/reservations/details/{id}`, `/reissue/search`, `/reissue/review`, `/wallet`, `/top-up`, `/ledger`, `/pnr-import`, `/support-ticket`, `/notifications`, `/agency/*` — not linked from the public UI |

No sitemap.xml or robots.txt. No breadcrumbs. Footer is the de-facto site nav.

## 4. Feature inventory

| Feature | Where | Behaviour | Notes |
|---|---|---|---|
| Hero flight search widget | `/` | Tabs Flight / Hotel; trip type radio One Way / Round Trip / Multi City; cabin dropdown; origin/dest pickers with swap; dates; travellers; fare type; preferred airline; SEARCH | No `<form>` element; buttons only. Hotel tab navigates to `/hotel` placeholder |
| Origin/destination pickers | Home widget | Show city + "IATA, airport name"; swap button between them | Defaults DAC → CXB (Dhaka → Cox's Bazar) |
| Custom date picker | Home widget | Popover calendar, month header with prev/next chevrons, 7-col grid, day buttons | Defaults today → today+2; departure hint "Select Date to save extra" |
| Fare type chips | Home widget | Regular (default) / Student / Senior / Umrah | Sent as `fareType=Regular` |
| Cabin class | Home widget | Economy / Premium Economy / Business / First Class | Sent as `class=Economy` |
| Travellers | Home widget | "1 Traveler / 1 Adult" trigger | Query carries `adult,child,kid,infant` |
| Preferred airline | Home widget | Searchable select, placeholder "Select..." | Optional; not used in test search |
| Search submit | Home widget | Navigates to `/search-results?...` | 8 query params |
| Breaking-news ticker data | `/api/v1/home` | `breaking_news[]` with date window & active flag | 5 active items (issuance warnings, Bengali+English); not visible on captured home viewport/DOM (used elsewhere) |
| Promotions carousel | Home | 3 image cards from `/home` API | Titles: Senior Citizen Fare live, Thai visa ৳5,600, SalamAir live |
| Ad banners | Home | Image cards labelled "AD"; prev/next arrows + dots; no link URLs set | Visa; Standard Chartered cards |
| Best Flight Deals | Home | 4 white cards: airline, route, date(s), net fare, One Way/Round Trip | From `lowest_fare`; incl. MNL→DXB, DAC→KUL, MRU→JNB, DAC→LHR |
| Most Popular Places | Home | 5 photo cards (Dubai, Tokyo, Bangkok, Paris, Sydney) with "From $x", tagline, badge HOT/POPULAR/NEW | Not links; USD prices as static marketing copy; images from Unsplash |
| Top Airlines | Home | 24 airline logo cards in 6×4 grid | Logos `api.flyghuri.com/media/logo/airlines/square/{IATA}.png` |
| Age calculator drawer | All pages, right-edge tab | DOB + optional departure date → years/months/days, total days, infant (<2) warning | Pure client-side tool ("Age Calculator") |
| Results page | `/search-results` | Summary bar, countdown, filters, sorts, per-airline cheap fares, prev/next day, cards with details/select | See §6 |
| Hotel bookings | `/hotel` | "Feature Under Development — coming soon" | Hotel tab destination |
| About/Careers/Press/Partners | Footer | Static content cards; two mailto CTAs | Press & FAQ are "Coming Soon" |
| FAQ | `/faq` | Placeholder only | No accordion/content yet |
| Legal pages | Footer | Privacy (7 sections), T&C (19-section accordion, default open #1), Cancellation policy | Accordion hides content from plain HTML scrape; all text captured in `data/terms-sections.json` |
| Auth entry | Header | Sign In/Sign Up buttons | Deep dive in `07` |
| Booking | `/booking` | Requires `searchId`+`sequenceCode`; bundles include passenger/SSR/price/payment steps (`/payment?token=`) | Not exercised |

## 5. Auth & account flows (public-site view only)

- Header exposes two CTAs on every page: `Sign In` → `/auth/login` (outline) and `Sign Up` → `/auth/signup` (solid). Mobile collapses them to icon-only buttons.
- `/auth/login` and `/auth/signup` RSC payloads are prefetched on home load; both return 200.
- Google Identity Services (`accounts.google.com/gsi/client`) is loaded by the shared layout chunk with a Google OAuth client id — Google sign-in is wired into auth.
- `localStorage.persist:auth` (redux-persist) is created by the store; no auth state for anonymous visitors.
- Authenticated shell (in bundle) adds notifications bell, chat (WebSocket `/ws/chat/inbox/?token=`), wallet/credit balances, admin quick-access (`/terminal`, PNR import, top-up, ledger), agency/admin menus.
- No password reset / social-only / OTP observations made in this pass; see `07-flyghuri-auth` for field-level detail.

## 6. Search → results → booking funnel

**Fields (home widget)**: Flight/Hotel tab · trip type (One Way / Round Trip / Multi City; Round Trip default) · cabin (Economy default) · origin (default Dhaka/DAC) · swap · destination (default Cox's Bazar/CXB) · departure date (default 29 Dec 2026, hint "Select Date to save extra") · return date (default 31 Dec 2026, clearable) · travellers (default 1 Adult) · Fare Type chips (Regular default, Student, Senior, Umrah) · Preferred Airline select · SEARCH. Each field is a custom popover, not a native input.

**Executed search (anonymous, through the widget)**: One Way, DAC → CXB, 2027-01-20, 1 Adult, Economy, Regular.
Resulting URL:
`https://flyghuri.com/search-results?tripType=OneWay&adult=1&child=0&kid=0&infant=0&class=Economy&fareType=Regular&origin=DAC&destination=CXB&departureDate=2027-01-20`

**Results page anatomy (desktop)**
- Purple header (logo, Sign In, Sign Up) → summary bar: back arrow, **DAC - CXB**, **Jan 20, 2027**, **1 Passenger**, **Modify Search** dropdown.
- Left rail (cards): **Time Remaining** countdown (20-minute search TTL; observed 19:49); **Price Range** slider showing "Starts from BDT 4,590.00 - BDT 8,654.00 against your search. Price is subject to change."; **Search Flight Number** input (placeholder "e.g. XX 238, XX 2355", "Separate multiple flights with commas"); **Transit Hours** dual slider (0h–1h); **Flight Schedules** Departure/Arrival toggle with 4 six-hour buckets and "Departure: Anytime"; **Baggage Allowance** checkbox "1 Pc - 20 kg (28)"; per-airline cheapest-fare chips (BS BDT 4,590 · 2A BDT 4,638 · BG BDT 5,663).
- Right column: sort/filter toolbar — **Cheapest** (default), **All Airlines**, **Stopover**, **All Fare**; then **Prev Day / Next Day**; then result cards.
- Card anatomy: airline + flight no. (e.g. US-Bangla BS 147) · dep time / DAC / Wed, Jan 20 · "Direct" + dotted path + airplane + duration (0h 55m–1h 15m) · arr time / CXB / Wed, Jan 20 · price + orange strikethrough original · badges `R` (shown in red), "9 seats", "20 KG", "RBD Q" · actions **View Detail**, **Change Class** (where fare classes differ), **Select** (or **View Fares** for multi-fare cards, e.g. BS 149).
- 28 results, BDT 4,590–8,654, all direct; carriers **US-Bangla Airlines (BS)**, **Air Astra (2A)**, **Biman Bangladesh Airlines (BG)**. Cheapest: BS 147 10:25→11:20 at BDT 4,590 (gross 4,849). Highest: BG 591 11:00→13:55 (2h 55m, oddly labelled Direct) at BDT 8,654. Duplicate cards appear for the same flight with different fare classes (e.g. BG 433 S at 7,503 listed twice). Results were live on 2026-12-29.

**Mobile results** — same page at 390×844: purple header with hamburger + logo + icon-only account buttons; summary card with back arrow, DAC - CXB, Jan 20 2027, "1 Pass", purple "Modify" button; horizontally scrollable airline price strip (BS 4,590 · 2A 4,638 · BG 5,663 ›); horizontal pill row `$ Cheapest`, `All Airlines`, `Stopove…`; `Prev Day / Next Day` bar; full flight card above the fold with purple price, orange strikethrough, `R` / `9 seats` / `20 KG` / `RBD Q` badges and `View Detail` / `Change Class` / `Select >` actions; floating purple filter and plane buttons bottom corners plus right-edge calculator tab. Filters live in the same sidebar but are not visible above the fold on mobile (`screens/results-mobile.png`).

**How far logged-out reaches** — anonymous search and full results are open. "View Detail"/"Change Class" are on-page fare panels. Clicking **Select** was deliberately not done; the booking bundle reads `searchId`/`sequenceCode` from the URL (`/booking?...`), calls `/flight/price/{searchId}/{sequenceCode}`, and can route to `/payment?token=…`. `/booking` without params returns "Missing search ID or sequence code". Login requirement at booking was not tested.

## 7. API / network observations

- **API host:** `https://api.flyghuri.com`, REST base `/api/v1`. Media under `/media/logo/...`; promos on `https://ghuri.s3.amazonaws.com/uploads/files/...`.
- **Envelope:** `{ "status": "success", "message": "...", "code": 200, "data": …, "metaData": { "info": { "timestamp": "...", "apiVersion": "v1", "responseTime": "43.03ms" } }, "links": { "documentation": "https://docs.flyghuri.com/api" } }`. Errors not probed (read-only).
- **Observed endpoints (anonymous):**
  - `GET /api/v1/home` → `breaking_news[5]`, `top_airlines[24]`, `promotions[3]`, `ad_banners[2]`, `lowest_fare[4]`.
  - `GET /api/v1/airline?page=1&limit=100` → page of airline directory; pagination `total: 817, numPage: 9`.
  - `GET /api/v1/flight/search?tripType=OneWay&adult=1&child=0&kid=0&infant=0&class=Economy&fareType=Regular&origin=DAC&destination=CXB&departureDate=2027-01-20` → `data.searchId` (UUID) + `data.currency {code: BDT, conversion_rate: 1.0}`.
  - `GET /api/v1/flight/search/{searchId}` → full results (162 KB): `data.matchedFlights[28]`, `data.searchId`, `data.params` (16 keys), `data.expire_at` (20 min after search). Flight object: `providerCode`, `type` ("GDS"), `sequenceCode`, `departureDateTime {date,time,localTime}`, `totalDuration` (min), `isRefundable`, `currency`, `displayPrice {perAdultBreakdown,… , totalFare {base_fare, tax_fare, ait, gross_fare, net_fare, commission_amount, yr_taxes[], plb_discount_amount, …}}`, `legs[]` (`airlines`, `marketingAirline`, `operatingAirline`, `marketingAirlineDetail`, `operatingAirlineDetail`, `aircraft`, `flightNumber`, `origin/destination {code, airport, city, country}`, `departureDateTime`, `arrivalDateTime`, duration, …), `taxes`, `brandedFare`, `domestic`, `showFareOption`, `remarks`.
- **Endpoints read from the minified RTK Query chunk (not called):** `/flight/price/{searchId}/{sequenceCode}`, `/flight/fare-rules/{searchId}/{sequenceCode}?fareCode=`, `/flight/available-class/{searchId}/{sequenceCode}`, `/flight/get-ssr/{searchId}/{sequenceCode}`.
- **Auth/portal endpoints seen in JS:** `/v1/agency/register`, `/v1/agency/list`, `/v1/agency/{id}`, `/v1/agency/{id}/api-access`, `/v1/agency/api-keys`, `/v1/notifications`, `/v1/chat`, `/v1/support-ticket`; WebSocket `wss://api.flyghuri.com/ws/chat/inbox/?token=` (chat only, authenticated).
- **Documentation link is dead:** `https://docs.flyghuri.com/api` does not resolve (DNS failure, 2026-12-29).
- **Results fetch path (inference):** no browser XHR to `/flight/search/{id}` was observed while the results rendered, although the endpoint returns exactly the 28 flights displayed. Likely a Next.js server/RSC-side fetch using the `searchId`; recorded as inference. The direct GET is anonymous and works.
- In the captured fetch/XHR/document traffic on public pages, no payment-gateway or analytics calls appeared (only `api.flyghuri.com` REST calls); script-level requests were not audited. No cookie-consent banner exists on any page.
- Search IDs are session-scoped and expire; example ID truncated in notes.

## 8. Content inventory (`data/*.json`)

- **Airlines**: 24 "Top Airlines" on home (Biman BG, US-Bangla BS, Qatar QR, IndiGo 6E, Air Arabia G9, Saudia SV, Emirates EK, Air Astra 2A, Gulf Air GF, Batik Air OD, Oman Air WY, Air India AI, Kuwait Airways KU, China Southern CZ, Thai TG, Singapore SQ, SriLankan UL, Etihad EY, Ethiopian ET, Turkish TK, Salam Air OV, flydubai FZ, Hahn Air X1, Air Arabia Abu Dhabi 3L). API directory has **817 airlines over 9 pages** (`data/airlines.json` holds page 1, 100 entries).
- **Deals (home API)**: MNL→DXB GF 31 Dec 2026 BDT 52,699; DAC→KUL 6E 30 Dec–5 Jan BDT 96,110 RT; MRU→JNB SA 31 Dec BDT 52,870; DAC→LHR EK 6 Jan 2027 BDT 92,894.
- **Destinations (static marketing)**: Dubai from $450 (HOT), Tokyo from $620, Bangkok from $320 (POPULAR), Paris from $540 (NEW), Sydney from $780.
- **Promotions**: Senior Citizen Fare launch (WhatsApp +880 1304-006655), Thai visa ৳5,600 (+880 1304 006655), SalamAir now live (01304006655); ad banners: Visa, Standard Chartered cards. No offers/visa/hotel pages exist.
- **Trust / compliance**: footer `APPROVED BY` IATA badge, `REGISTERED AT` Dun & Bradstreet badge (links to D&B profile for "flyghuri aviation"); About claims "one of Bangladesh's most trusted travel platforms"; Partners lists Sabre, Galileo (Travelport), TPConnects, Air Arabia, AirAstra, Emirates, Oman Air, Ethiopian. No licence numbers, IATA/TAT number, or trade licence published on public pages. T&C: 18+, Bangladesh law, Dhaka courts. Contact data below.
- **Payments**: footer logos bKash, Nagad, Visa, Mastercard, Amex. T&C/cancellation mention card, mobile banking, EMI (EMI charge deducted from refund), bank transfer, convenience charge on additional reissue payments.
- **Contacts**: support@flyghuri.com; info@flyghuri.com; 09609-006288 (tel:09609006288); +880 1977 799 922 and +880 1304-006655 (promos); address 02 Naya Paltan, Rupayan FPAB Tower, Level-8, Suite-C8, Dhaka-1000 (About: "2 Naya Paltan, … Dhaka, Bangladesh").
- **Fee schedule (T&C §16)**: domestic refund BDT 300 / reissue 200 / void 300; international refund 1,500 / reissue 500 / void 1,000 (adult/child). Refunds take minimum 10–12 bank working weeks after deductions; service charges non-refundable.
- **Policy rules**: cancellation/reissue must be requested ≥48h before departure (else no-show charges), explicit user confirmation required, refunds to original payment method; bank transfer available 10:00–23:59, transfer within 20 min, verify in 1–2 business hours, booking ID in remarks; account deletion via Profile > Manage Data > Delete Account, effective in 72h.
- **Privacy**: collects name, email, phone, passport, payment info, travel preferences, IP, device/browser, booking history; shares with airlines/hotels/payment gateways; states no sale of data; cookie categories Essential/Analytics/Preference/Marketing; contact info@flyghuri.com / 09609-006288.
- **Careers**: "No open positions at the moment", "Send us your CV" → mailto:support@flyghuri.com; values: Work You Love, Fast-Paced Growth, Collaborative Culture.
- **Press & FAQ**: both "Coming Soon" placeholders.

## 9. Borrow-worthy patterns / weaknesses to beat

**Worth borrowing (patterns, not design)**
1. Search state encoded entirely in the URL (`/search-results?tripType=…&origin=…&departureDate=…`) — shareable/back-button-safe; duplicate per-day "Prev Day / Next Day" navigation.
2. 20-minute search TTL countdown shown next to results — creates honest urgency and matches API `expire_at`.
3. Per-airline cheapest-fare chips at the top of results (BS 4,590 / 2A 4,638 / BG 5,663) — instantly answers "who is cheapest".
4. Fare-type segmentation chips (Regular / Student / Senior / Umrah) — distinctive for the Bangladesh market and low-effort to surface.
5. Transparent fee schedule by service × domestic/international in T&C; 48-hour rule and "explicit confirmation required" set clear expectations.
6. Age-calculator drawer (useful for child/infant/senior fare eligibility) as a lightweight helper.
7. Airline/airport logos served from a predictable media path (`/media/logo/airlines/square/{IATA}.png`).

**Weaknesses to beat**
1. **No real navigation** — header has only auth; mobile drawer has 2 links; no offers/visa/hotel/contact pages. Hotel tab leads to "under development".
2. **Placeholder content** — FAQ, Press, Careers (no jobs), 2 social links are `#`, app badges are images with no store links, promo cards / ad banners have no outbound links (`link_url` null), "Most Popular Places" aren't links and use USD "$" while the site sells in BDT.
3. **Policy content locked in accordions** (T&C default-open only section 1; FAQ empty) and same `<title>`/meta description on every page → weak SEO/AEO; no sitemap/robots.
4. **Confusing date defaults**: Round Trip preselected with today → today+2; testimonial/"Why choose" absent from home despite About having a "Why Choose Flyghuri" block.
5. **Spelling/typos** ("Thail visa", "AirAstra", "seamless"/"flyghuri" inconsistent casing, "SalamAir" vs "Salam Air", "Heathrow" naming) and mismatched contact numbers across pages (3 different phone numbers, 2 emails, 2 address variants).
6. **Trust signals are badge-only** (IATA/D&B images, no licence numbers or verifiable links besides D&B); API docs link is dead; agents' internal portal shares the same public domain.
7. **Results oddities**: same flight repeated across fare classes without collapsing, "Direct" tag on a 2h 55m BG 591, no fare-family comparison, all price breakdowns incl. commission/net fare returned to anonymous clients (over-sharing).
8. **No currency/country selector** and prices hardcoded in USD for destination teasers; no filters for refundability (only an `R` badge) or stops count beyond "Direct" label.
9. Homepage "breaking news" API data unused visually; no cookie banner/consent despite cookie categories in policy.
10. Accessibility/visual: AI-generated promo posters with baked-in text, low-contrast footer text, no alt text on many icons; orange/purple + card-heavy look is interchangeable with other OTAs rather than distinctive.

## 10. Do-not-copy list + evidence index

**Do not copy:** FlyGhuri name, "flyghuri" wordmark/`fg-logo.png`, orange/purple brand palette combination and gradient hero, `/assets/bg/bg-brand.jpg` illustration (world map, ribbons, skyline), AI-generated promo posters, "Find Your Perfect Flight" headline and all marketing/policy copy, airline and payment logos, IATA/D&B badges, Unsplash destination photos as used, icon set choices, exact layout (overlapping Flight/Hotel tabs, promo carousel) and any code/chunk content.

**Evidence index (all relative to `docs/research/08-flyghuri-site/`):**

| Path | Contents |
|---|---|
| `data/nav-footer-url-map.json` | Header/footer links, mobile drawer, badges, route map, 404 probe list |
| `data/content-outline.json` | Per-page H1/headings/char counts and home copy themes |
| `data/trust-compliance.json` | Certifications, contacts, payments, fee table, policy rules, privacy summary |
| `data/visual-identity.json` | Exact palette, typography, logo, motifs |
| `data/home-content.json` | Breaking news, promotions (text stripped), ad banners, lowest fares, top airlines, destination cards |
| `data/airlines.json` | Airline directory page 1 (100 of 817) |
| `data/search-flow.json` | Widget fields/defaults, executed search URL, filters/sorts, card anatomy, fare envelope |
| `data/search-results.json` | Full rendered results capture + network log |
| `data/page-*.json` | Per-page text, headings, links, images, computed header/section styles, net log |
| `data/terms-sections.json` | All 19 expanded T&C sections |
| `data/home.json`, `data/routes-probe.json`, `data/api-observations.json` | Home DOM dump, route probes, API/stack summary |
| `raw/` | `home.html`, probe HTMLs, CSS/JS chunks (`layout-*.js`, `2038-*.js`, `3083-*.js`, `chunk-*.js`), `api-home.json`, `api-airlines-p1.json`, `api-flight-results.json`, `search-results.html`, widget DOM dump |
| `screens/` | 26 viewport shots: home (desktop/mobile/menu/footer), results (desktop/mobile), each content page (desktop + mobile) |
| `scripts/` | `lib.js`, `01-home.js`, `02-pages.js`, `03-terms.js`, `04-widget-probe.js`, `04b-widget-dom.js`, `05-datepicker-probe.js`, `06-search.js`, `07-nav-footer.js`, `08-build-inventories.py` |

**Blockers / limits:** none material. `docs.flyghuri.com` is unreachable (dead documentation link). Booking/payment steps not traversed by design; login requirement at booking unverified. Vision captions were used only to describe screenshots; all facts above are backed by captured DOM/JSON/API data. Raw captures in `raw/` are kept for reproducibility; the `searchId`/session identifiers in `data/search-results.json` are expired test-session values (no PII).
