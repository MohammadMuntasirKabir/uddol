# ShareTrip — homepage, site shell & auth screens (03-sharetrip-home)

Read-only reverse-engineering of **https://sharetrip.net/**. No account, booking, payment or OTP action was taken; no PII was entered. Every non-GET request made during auth recon was aborted at the browser (`data/auth-blocked-posts.json`, analytics beacons only — no auth POST was ever sent). Page text and images are treated as data.

## 1. Snapshot

| | |
|---|---|
| Site | ShareTrip Limited (Bangladesh OTA; Singapore entity BRN/UEN 202226735E) — https://sharetrip.net/ |
| Captured | 2026-12-29, 14:15–14:55 UTC (local 20:15–20:55 +06) |
| Stack | **Next.js App Router** (RSC flight payload in `self.__next_f.push`, `x-powered-by: Next.js`), **React + MUI** (MuiButton/MuiTabs/MuiAutocomplete/MuiDialog/MuiPopover class names), **Emotion** CSS-in-JS, Redux Toolkit, self-hosted **Murecho** font. `x-powered-by` exposed. |
| Frontend asset hosts | `cdn.sharetrip.net` (`/sharetrip_net/production/_next/static/…`), `assets.sharetrip.net` (images, `/b2c-web-public/public/images/…`), `cdn-tbbd-flight.sharetrip.net` + `tbbd-flight.s3.ap-southeast-1.amazonaws.com` (promo & airline images) |
| API base (observed) | `https://api.sharetrip.net/api/{v1,v2}/…` (JSON, anonymous GET works) |
| Browser | Playwright `playwright-core` + `/usr/sbin/chromium`, headless, `--no-sandbox --disable-gpu --disable-dev-shm-usage`; 1440×900 desktop and 390×844 iPhone UA mobile |
| URLs visited | `/` (desktop+mobile), `/login`, `/signup`, `/forgot-password`; tab clicks that navigate away: `/hotel`, `/holiday`, `/umrah`, `/lounge`, `/visa`, `/esim`, `/shop`, `/airport-transfer`, `/medical-tourism`, `/recharge`, `/paybill` (top-level only, immediately returned). `/register` returns HTTP 200 with the **homepage** (soft 404). |
| Load budget | ≈46 browser page loads incl. tab navigation/returns (≤60); 239 API paths were read from public JS bundles instead of probing the API |
| Methods | `curl` for SSR HTML + JS/CSS chunks (42 chunks, 9.2 MB pulled once); Playwright for render, clicks, screenshots, DOM/network capture; all POSTs blocked on auth pages; no CAPTCHA encountered, none attempted |
| Artifacts | `report.md`, `data/*.json`, `data/*.txt`, `data/raw-*.html.gz`, `screens/` (16 curated viewport shots), `scripts/` (10 runnable Playwright/Python scripts) |

Screenshot set (`screens/`): `01-home-desktop-1440.png`, `10-home-fullpage.jpg`, `04-traveller-popover.png`, `05-datepicker.png`, `14-airlines-desktop.png`, `19c-routes-intl.png`, `22-footer-bottom.png`, `30-home-mobile-390.png`, `31-home-mobile-fullpage.jpg`, `32-mobile-menu.png`, `38-mobile-airport-dialog.png`, `40-login-desktop.png`, `41-login-validation.png`, `42-signup-desktop.png`, `45-login-mobile.png`, `48-forgot-password.png`.

## 2. Visual identity

**Recognition in one line:** white MUI OTA chrome, ocean-wave hero photo, white rounded search card with 12 icon tabs, bright azure `#1882FF` + orange `#F27D00` accents, wires daily bank/bKash promo banners and a dense footer of licence numbers and payment logos.

**Palette** (from CSS-in-JS token dump in `data/home-styles-desktop.json` + bundle frequency):

| Role | Hex |
|---|---|
| Primary / brand blue | `#1882FF` (hover/pressed `#126FDE`, tints `#E8F3FF`, `#EDF5FF`, `#5CA7FF`) |
| Accent / search CTA | `#F27D00` (dark `#D66F00`; tints `#FFE1C2`, `#FFEEDB`) |
| Ink / heading | `#1A2B3D` |
| Body slate | `#3E4957` |
| Secondary text | `#5A6573`, muted `#77818C`, placeholder `#9BA6B2` |
| Borders / dividers | `#BECAD6`, `#D8E1EB`, `#CFD8E3` |
| Surfaces | `#FFFFFF`, page tints `#F5F7FA`, `#FAFBFC`, `#EBF0F5` |
| Error / success | `#EF5550` / `#03A629` (also `#22C55E` for "New" badges) |
| Gold accent ("D3 Trophy") | `#B88700` |

**Typography:** **Murecho** everywhere (preloaded self-hosted woff2 from cdn.sharetrip.net, weights 400–700), fallback `-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Poppins, Helvetica Neue, Arial, sans-serif`. Measured: hero H1 **40 px / 400** white, section H2 **32 px / 600** ink, card H3 **24 px / 600**, body 16 px, labels/buttons 14 px / 500–600. `Dancing Script` appears in bundle tokens for script accent lettering (promo/CTA art), `Roboto` inside the Google sign-in iframe. Type is humanist geometric sans with a slightly condensed feel; no serif anywhere.

**Logo:** blue circle with white italic "ST" + blue brush-script "ShareTrip®" wordmark (inline SVG in header; favicon `assets.sharetrip.net/b2c-web-public/public/images/favicon.svg`). Do not reproduce.

**Layout signatures (desktop 1440):**
- White sticky header **68 px** tall; content column **1112 px** centred (x = 164 → 1275), leaving 164 px gutters.
- Hero = full-bleed aerial ocean photo (`https://assets.sharetrip.net/hero-bg-cover.jpg`) with teal→navy gradient, ~280 px tall; left-aligned white H1 "Welcome to ShareTrip!" + 16 px subline. No hero CTA.
- White search card (radius ~16 px, soft shadow) straddles hero bottom; 12-tab bar inside with icon+label tabs, active tab = dark label + **orange underline + orange icon**, inactive = slate; a right-chevron scroll affordance. "New" green badges on Umrah and Lounge.
- Flight form: segmented radio pills (One Way / Round Trip / Multi City; selected = solid blue pill, white text); right side two pale-blue pill triggers ("1 Traveller", "Economy"); route fields are **boarding-pass blocks** — large IATA code (bold, ~24 px) | vertical divider | city (bold) + "Country, Airport (IATA)" in muted 12 px; circular swap button overlapping the From/To seam; date blocks repeat the pattern (big day number / month / weekday, year); desktop search CTA is a 56 px **orange rounded-square with a white magnifier icon only**.
- Section rhythm: `Hot Deals`-style carousels are left-aligned headings on `#FAFBFC`; `Search Top Airlines` / destinations / routes are **centred** headings with 4-col grids and a one-sentence grey subline. Cards 8–12 px radius, borders `#D8E1EB`, little shadow.
- Radii scale in use: 4 / 6 / 8 / 12 / 16 px, pills 32–50 px, circles for icon buttons. Buttons: primary contained blue 8 px radius 48 px tall; header Login is a 32 px pill (80×42).
- Header nav (no active state, no underline): 14 px slate 500; "D3 Trophy" in gold; "Visa" and "Others" are buttons with chevrons (menus, not links).
- Auth pages: same header, page field `#EAF0F5`-ish pale blue with a **faint line-art travel skyline** (clouds, observation tower, skyscrapers, sun, pagoda, sail building) low-contrast behind a centred 420 px white card with 12–16 px radius and soft shadow; card heading 24 px/600; no eye-toggle on password.
- Footer: pure white, 4 tiers separated by 1 px rules, 4-column top tier, tiny 12 px grey text, monochrome grey social icons, blue text links.

**Overall feel:** competent, high-density South-Asian OTA "blue/white + orange" house style (very close to GoZayaan/FirstTrip family); visual differentiation comes only from the script logo, the ocean hero, the many Bengali promo creatives and the trust-badge footer. It is *not* an editorial/premium look — placeholder-heavy, ad-saturated, mixed English/Bengali.

## 3. Information architecture

**Header (desktop)**
- Logo → `/`
- `Flight` `/flight` · `Hotel` `/hotel` · `Shop` `/shop` · `Holiday` `/holiday` · `Gift Card` `/gift-card`
- `Visa` ▾ → Visa Application `/visa` · Visa Guide `/visa-guide` · Transit Visa `/transit-visa` · On Arrival `/on-arrival-visa`
- `Others` ▾ →
  - *Company*: About `/about`, Why ShareTrip? `/why-sharetrip`, News `https://news.sharetrip.net/`, FAQ & Support `/faq`
  - *Travel Services*: Business Class `/business-class`, Promotions `/promotions`, Travel Guide `/travel-guide`
  - *Transport*: Bus / Train / Ferries → `https://sharetrip.12go.asia/en` (external 12Go white-label)
  - *Explore*: SkyTrip `/skytrip-card`, Stellar Card `/stellar-card`, ST Pay `https://stpay.net/`, ST-Ads `/st-ads`, CSR `/csr`
- `D3 Trophy` → `https://d3trophy.com/` (gold, external)
- Currency selector: **only two options** — Bangladesh `BDT`, Singapore `SGD` (flag `flagcdn.com/bd.svg`)
- `Login` pill → `/login`. **No Sign-up link in the header.**

**Mobile header:** hamburger (24 px) → left drawer (80 % width) with the same 7 primary items, Visa/Others as accordions and a fixed **orange Login** button at the bottom; centred logo; flag + `BDT` at right. No bottom tab bar.

**Search widget tabs (12, horizontally scrollable; only Flight stays on the homepage — every other tab is a route):**
`Flight` (in-place) · `Hotel` → `/hotel` · `Holiday` → `/holiday` · `Umrah` (New) → `/umrah` · `Lounge` (New) → `/lounge` · `Visa` → `/visa` · `eSIM` → `/esim` · `Shop` → `/shop` · `Airport Transfer` → `/airport-transfer` · `Medical` → `/medical-tourism` · `Recharge` → `/recharge` · `Pay Bill` → `/paybill`.

**Homepage section order (single page, ~7 200 px tall):**
1. Hero + flight search widget
2. **Exclusive Offers** — 3-up carousel, 3.5 cards visible, 4 dots (11 promos in payload, 3–4 visible per page)
3. **D3 Trophy ad strip** (labelled `AD`, 2220×280 dark navy banner)
4. **Hot Deals** — 3-up carousel, 2 dots (6 promos)
5. **Best Hotels for Your Next Trip** — 4-column grid (9 hotels; name + orange star + rating + "(N reviews)")
6. **Search Top Airlines** — centred H2 + subline, 4-col × 5-row text tiles (20 airlines; logo + name + grey chevron; no CTA text)
7. **Most Popular Destinations** — 5-col carousel, 5 dots (9 cities, "N Hotels Available")
8. **Explore Bangladesh** — centred H2 + subline, 6 destination cards (counts)
9. **Our Tour Packages for You** — 5-col carousel, 9 packages (city, star rating, "(N reviews)")
10. **Grow Your Business with ShareTrip Shop** — full-width light-blue→peach gradient banner + orange pill "Become a Partner" → `https://partner.sharetrip.net/`
11. **Top Domestic & International Routes** — centred heading + Domestic/International toggle (blue active pill); 2×3 / 3×4 cards, origin = Dhaka always, small blue plane badge between; **no prices**
12. **Your all-in-one Travel App** — copy + app-screen image `assets.sharetrip.net/…/sample-images/app-screen.png` + App Store / Play Store SVG badges (`https://apple.co/2Y0DdLx`, `https://tinyurl.com/y62lftzl`)
13. **Footer**

**Footer (visible desktop, 4 tiers):**
- Tier 1 — col 1 logo + `MoCAT Certificate No.: 0012432`, `IATA Certificate No.: 42340012`, `DBID License No.: 402489389`; col 2 **Explore**: About Us `/about`, Terms & Conditions `/terms`, FAQ `/faq`, Hotel Sitemap `/hotel-sitemap`; col 3 **Services**: Flight, Hotel, Shop, Holiday, Visa, Gift Card; col 4 **We accept** (12 payment marks).
- Tier 2 — **Contact Us** (ask@sharetrip.net, Hotline 13701, WhatsApp "Message us", social icons FB/Messenger/X/Instagram/YouTube/LinkedIn), **ShareTrip Lounge (Dhaka)** 3rd Floor, House 1, Road 17, Block C, Banani, Dhaka 1213, **Chattogram Office** BM Height 5th Floor, 318 Sheikh Mujib Road, Chattogram 4100 (both with "View Map" links).
- Tier 3 — Accreditation strip, 7 groups: Accredited Member (BASIS, e-CAB, PATA) · Verified by (Comodo) · Our Partners (Google) · Authorised by (IATA) · Registered at (Dun & Bradstreet) · Certified By (ISO 9001, PCI DSS) · Awarded by (Superbrand).
- Tier 4 — `Copyright © 2026. ShareTrip. All rights reserved.`
- Server HTML additionally contains a hidden **"Useful Links"** block (Travel Guide, Travel Advisory, Visa Guide, Visa Application, ST Pay, Promotions, News, VAS) that is not in the hydrated visible footer (SEO/link block).

**URL map (observed + from bundles):** `/` `/flight` `/hotel` `/shop` `/holiday` `/gift-card` `/visa` `/visa-guide` `/transit-visa` `/on-arrival-visa` `/umrah` `/lounge` `/esim` `/airport-transfer` `/medical-tourism` `/recharge` `/paybill` `/about` `/why-sharetrip` `/faq` `/terms` `/privacy` `/payment-security` `/hotel-sitemap` `/travel-guide` `/travel-guide/post/:slug` `/promotions` `/promotions/:slugUrl` `/business-class` `/skytrip-card` `/stellar-card` `/st-ads` `/csr` `/hotel-deals/:name/:code` `/package-search` `/hotel-search` `/flight-search` `/airline/:slug` `/flight-routes/:slug` `/login` `/signup` `/forgot-password` `/flight-booking` `/booking-success` `/booking-failed` + externals (`news.`, `partner.`, `stpay.net`, `d3trophy.com`, `sharetrip.12go.asia`).
Soft-404 behaviour: unknown paths (tested `/register`) answer **HTTP 200** with the homepage content and title.

## 4. Feature inventory

| Feature | Where | Behaviour | Notes |
|---|---|---|---|
| Sticky header + 2 dropdowns | all pages | Visa/Others open MUI popover menus on hover/click | no active state |
| Currency selector | header right | popover with 2 rows: Bangladesh BDT / Singapore SGD | stored preference not verified |
| Login pill | header right | → `/login` | no Sign-up CTA anywhere in shell |
| Hero | home | static ocean photo + H1/subline | no slider, no CTA |
| Service tab bar | search card | Flight is in-place; other 11 tabs `router.push` to service routes | horizontal scroll w/ chevron; "New" badges |
| Trip type radios | flight widget | One Way / Round Trip (default) / Multi City | One Way hides the return-date block; Multi City appends a second leg (defaults CXB→JFK), "Add More Flight", "Search" button label |
| From / To fields | flight widget | desktop: MUI Autocomplete, editable input (`placeholder "Flying from Airport/City"` **on both fields**), type-to-search hits `GET v1/flight/search/airport?name=` | **In headless desktop the popper never opened** (`aria-expanded=false`, no listbox even with results); see §9 |
| Swap button | between From/To | circular icon button | |
| Date fields | flight widget | click opens MUI Dialog dual-month calendar; past dates disabled; selected dates blue circles/range; footer **Apply** button; no fare hints | defaults: depart = tomorrow (30 Dec 2026), return = depart+2 (1 Jan 2027) |
| Traveller popover | flight widget | Adults (12+), Children (5–<12), Kids (2–<5), Infants (<2), each with − / count / +, then **Done**; 1 Adult default; adults capped at 7 in test | distinct "Kids" band is unusual |
| Cabin menu | flight widget | Economy (default) / Premium Economy / Business / First Class | separate menu from travellers |
| Fare-type radios | under flight form | Regular Fare (default) / Student Fare / Umrah Fare | product lines, not cabin |
| Search CTA | flight widget | desktop: orange square icon button; mobile: full-width orange "Search Flight" | target route `/flight-search` (bundle) |
| Mobile From/To picker | mobile widget | tapping a route block opens a **full-screen blue dialog**: title "Dhaka - Cox's Bazar", "Round Trip", search input, "7 Suggestions", rows = IATA | code | city | country, airport | screenshot `38-mobile-airport-dialog.png` |
| Exclusive Offers | home | 3-up carousel, 4 dots; each card is a full-bleed bank/bKash/airline creative → `/promotions/:slug` | 11 promos in payload, order differs per load (observed two different first-rows) |
| D3 Trophy ad | home | static 2220×280 banner marked `AD` | third-party ad slot |
| Hot Deals | home | 3-up carousel, 2 dots; image top ~60 % + white caption area | 6 promos |
| Hotel deals | home | 4-col cards (photo, name, star, rating, review count) → `/hotel-deals/:name/:code?request-origin=home_page` | 9 hotels |
| Top airlines | home | 20 linked tiles → `/airline/:slug`; logo + name + chevron | SEO loop; logos from `tbbd-flight.s3…/airlines-logo/{IATA}.{png,jpg,jpeg}` |
| Destination / Explore BD / packages | home | carousels → `/hotel-search?...&regionId=…`, `/package-search?cityCodes=[…]` | counts and min price (BDT) in payload |
| Shop partner banner | home | "Become a Partner" → `partner.sharetrip.net` | gradient banner |
| Routes block | home | Domestic (6) / International (15) toggle; cards link to `/flight-routes/dhaka-to-{city}-air-ticket-price` | SEO pages; no fares; odd entry "Neryungri" |
| App promo | home | App Store / Play Store badges + app screenshot | short links (apple.co, tinyurl) |
| Floating WhatsApp | bottom-right/home | `api.whatsapp.com/send/?phone=8801958391164` | only floating widget observed |
| Google One Tap | home/login/signup | `accounts.google.com/gsi/client` loaded; a Google One Tap prompt ("… এর মাধ্যমে sharetrip…") was observed overlaying the mobile home widget during recon | client id redacted in notes; console: "Provider's accounts list is empty" |
| Footer trust/footer links | all pages | licences, accreditations, payment marks, offices, contacts | see §8 |
| Soft 404 | any unknown path | HTTP 200 + homepage | tested `/register` |

## 5. Auth & account flows

URLs: **`/login`** (title "Sign in"), **`/signup`** (title "Sign Up"), **`/forgot-password`** (title falls back to homepage title — meta bug). All three keep the desktop header/footer and the pale illustrated background; cards are ~420 px wide, radius 12–16 px, white, soft shadow.

**Login (`/login`)**
- Headline **"Please Sign in"**, subline **"You need to Sign in first to continue"** (shown even on direct visit — reads like a redirect message), no other context.
- Social row: two equal 48 px, radius-8, `#F5F7FA` buttons — **Google** (multicolour G) and **Facebook** (blue f). Divider text: **"Or Sign In with"**.
- Fields: **Email** (placeholder `example@email.com`), **Password** (placeholder `Your password`). Both filled `#F5F7FA`, no visible eye/reveal toggle. `autocomplete="new-password"` on both (likely to stop password managers).
- Links/actions: right-aligned **Forgot Password?** → `/forgot-password`; full-width blue **Sign In** (48 px, `#1882FF`, radius 8); **"Don't have an account ?"** + blue **Sign Up** → `/signup`.
- Validation on empty submit: **"Email is required"**, **"Password is required"** (red, inline under field). Blur with `not-an-email`: **"Invalid email"**. No CAPTCHA, no OTP, no phone login.
- No auth POST was sent (aborted); local-only validation confirmed.

**Sign up (`/signup`)**
- Headline **"Let's Get Started"**, subline **"Create an account and get the Deals & Promotions news"**.
- Same Google / Facebook buttons; divider **"Or Sign Up with"**.
- Fields (4): **Email** (`example@email.com`); **Mobile Number** — country selector (flag + `+880` + chevron; **243 countries** with dial codes, default Bangladesh) + number input (placeholder `01812-345678`); **Password** (`Your password`). No name, no confirm-password, no referral field.
- Password block, shown on focus (verbatim, including the site typo):
  `PASSWORD REQUERMENTS:` · Must contain 1 uppercase letter · Must contain 1 lowercase letter · Must contain 1 number · Must have at least 8 characters. (No special-character rule; no strength meter.)
- Footer strip inside the card: "By Signing up you agree to the **Terms and Conditions**" → `/terms`. No explicit consent checkbox.
- Validation: empty submit → **"Email is required"**, **"Password is required"** (mobile message not shown until field touched); mobile `123` + blur → **"Phone number is not valid"**. No CAPTCHA observed.
- Button **Sign Up** (blue 48 px, full width). **"Already have an account?"** + **Sign In** → `/login`.
- After signup the bundle implies an OTP/email verification step (`/v1/otp-verify`, `/v1/auth/verify-email-address`) — **inferred from bundle, not exercised**.

**Forgot password (`/forgot-password`)**
- "Forgot Password" / "No problem. Just enter your email address below — we'll send you a link to reset it." / **Email** field / **Send Mail** button / "Remembered your password? **Sign In**".
- Endpoint in bundle: `/v1/user/forgot-password` (also `/v1/user/reset-password`, `/v1/user/change-password`).

**Social / other auth endpoints in bundle (not called):** `/v1/auth/login`, `/v1/auth/signup`, `/v1/auth/google`, `/v1/auth/facebook`, `/v1/auth/neon`, `/v1/auth/verify-email-address`, `/v1/otp-verify`.
**Mobile:** login/signup render as single-column card under the 54 px header (`screens/45-login-mobile.png`); no bottom sheet.

**Inference (clearly marked):** the login subline "You need to Sign in first to continue" suggests the booking/checkout step is the auth gate and that search/results are open to guests. Not verified here (see 04-sharetrip-search).

## 6. Search → results → booking funnel (homepage side only)

- **Default state:** Round Trip, From **DAC Dhaka** (Hazrat Shahjalal Intl), To **CXB Cox's Bazar**, depart **30 Dec 2026** (tomorrow), return **01 Jan 2027** (+2 days), 1 Traveller, Economy, Regular Fare.
- **Fields:** trip type (3 radios) · traveller popover (4 age bands, Done) · cabin (4 classes) · From/To (autocomplete + swap) · depart/return (dual-month dialog with Apply) · fare type (Regular/Student/Umrah) · submit.
- **Airport search API & data shape:** `GET https://api.sharetrip.net/api/v1/flight/search/airport?name={q}` →
  `{"code":"SUCCESS","message":"Airport found","response":[{"city":"Dhaka","iata":"DAC","name":"Bangladesh, Hazrat Shahjalal International Airport (DAC)"}],"traceId":""}`. Rows render as *IATA | city | country, airport (IATA)*. No logos, no country field separate from the display string.
- **Homepage calls `GET /api/v2/flight/advance-search?origin=DAC&destination=CXB&depart=2026-12-30` on load** (cheapest-fare teaser / "advance search"); returned empty fare list for defaults on this date.
- **Hand-off:** search CTA routes to `/flight-search` (bundle constant). Booking routes seen in bundles: `/flight-booking`, `/booking-success`, `/booking-failed`; hotel equivalents `/hotel-search`, `/hotel-booking-details`. Full results/fare funnel is out of scope (04-sharetrip-search).
- **Logged-out reach:** every homepage API call is anonymous; browse, offers, routes, airport search all work without auth. Login required at booking is strongly implied but unverified.
- **Mobile specifics:** route fields stack vertically, date blocks side-by-side, a full-width "01 Traveller / 1 Adult / Economy" row, orange "Search Flight" button; tapping a route block opens the full-screen airport dialog (blue title bar, input, "7 Suggestions").
- **Desktop autocomplete limitation (evidence):** typing into the From input fired `v1/flight/search/airport?name=…` and updated the value, but `aria-expanded` stayed `false`, no `[role=listbox]`/popper ever appeared (`data/autocomplete-probe*.json`). Could be a current build bug or a headless-only quirk; cannot be resolved without a real interactive browser session. Mobile dialog works.

## 7. API / network observations

**First-load network (desktop home, 204 requests):** 41 script chunks + 12 CSS from `cdn.sharetrip.net`, 98 `<img>` (25 `assets.sharetrip.net`, 47 `tbbd-flight.s3…`, 18 `cdn-tbbd-flight…`), 8 XHR to `api.sharetrip.net`, plus analytics. Full host/path log: `data/home-network-desktop.json`; summary `data/network-summary.json`.

**Hosts seen:** `sharetrip.net`, `www.sharetrip.net` (CSP frame-ancestors allows only self + www), `cdn.sharetrip.net`, `assets.sharetrip.net`, `api.sharetrip.net`, **`st.sharetrip.net`** (server-side GTM, `/_/set_cookie`), `cdn-tbbd-flight.sharetrip.net`, `tbbd-flight.s3.ap-southeast-1.amazonaws.com`, `sharetrip-hotel.s3.ap-southeast-1.amazonaws.com`, `st-lifestyle-panel.s3…`, `flagcdn.com`, `cdn.jsdelivr.net` (my1health affiliate search widget `my1health.com/dist/widgets/search/affiliates/my1health-search.iife.js`), `accounts.google.com` (GSI/One Tap), `connect.facebook.net`, `www.facebook.com`, `www.googletagmanager.com`, `www.google.com` / `google.com.bd` (GA4 `G-9098T6H32G`, Ads `AW-818907222`, remarketing), `googleads.g.doubleclick.net`, `ad.doubleclick.net`, `analytics.google.com`, `stats.g.doubleclick.net`, `scripts.clarity.ms` / `r.clarity.ms` / `c.clarity.ms` (Microsoft Clarity), `c.bing.com`. `fb:app_id` meta = `575994546140179`; Google OAuth client id present in GSI call — redacted here, present in raw log. No cookies/tokens/PII captured.

**Anonymous API calls on home (GET, no auth header):**
`/api/v1/global-currency-config` · `/api/v1/ads` · `/api/v1/lifestyle/shop/{top-selling-brands,global-categories,items/top-selling-products}` · `/api/v2/hotel/place-autocomplete?keyword=` · `/api/v1/esim/country/list` · `/api/v1/transfer/places/find-all?term=` · `/api/v1/package/featured-destination` · `/api/v1/lifestyle/top-up/{operators,promotional-coupons}` · `/api/v1/lifestyle/utility-payment/{fetch-biller-types,show-billers}` · `/api/v1/flight/search/airport?name=` · `/api/v2/flight/advance-search?origin=&destination=&depart=`. On auth pages additionally `/api/v1/country` (dial codes).

**Envelope** (different from the flybookingbd API): `{"code":"SUCCESS","message":"…","response":…,"traceId":""}`; HTTP 201 used for successful `flight/search/airport` responses. Errors not probed.

**Endpoint inventory from public JS bundles:** **239 paths** in `data/sharetrip-api-endpoints.txt` (extracted, not called). Highlights: `v1/auth/{login,signup,google,facebook,neon,verify-email-address}`, `v1/otp-verify`, `v1/user/{forgot-password,reset-password,change-password,update-profile}`, `v1/flight/search`, `v2/flight/search`, `v2/flight/search/{brand-fares,details,fare-rules}`, `v1/flight/{top-airlines,airlines-country,business-class-request,cheapest-flight-v2}`, `v2/flight/{booking,addons,reissue/*}`, `v2/hotel/{available-hotel/search,hotel-details,loader-banner,image-url}`, `v1/package/*`, `v1/visa/*`, `v1/esim/*`, `v1/transfer/*`, `v1/lounge/*`, `v1/gift-card/*`, `v1/lifestyle/shop/*`, `v1/lifestyle/utility-payment/*`, `v1/promotion/category`, `v1/extract-passport-info`, `v1/upload-file`.
Other hosts referenced in bundles: `umrah.sharetrip.net`, `news.sharetrip.net`, `partner.sharetrip.net`, `sharetrip.12go.asia`, `stpay.net`, `d3trophy.com`, `app.tripadd.com` (+`assets.tripadd.com`), `sharetrip-96054.firebaseio.com` (legacy RTDB).

## 8. Content inventory

**Airlines — 20 in "Search Top Airlines"** (`data/airlines.json`: name, legal name, IATA, slug, logo, page):
BG Biman Bangladesh Airlines · BS US-Bangla Airlines · VQ NOVOAIR · 2A Air Astra · EK Emirates · SQ Singapore Airlines · MH Malaysia Airlines · QR Qatar Airways · SV Saudia Airlines · AI Air India · GF Gulf Air · TK Turkish Airlines · TG Thai Airways International · CX Cathay Pacific Airways · CZ China Southern Airlines · UL SriLankan Airlines · AK AirAsia · EY Etihad Airways · 6E IndiGo · G9 Air Arabia.
Logos: `https://tbbd-flight.s3.ap-southeast-1.amazonaws.com/airlines-logo/{IATA}.png` (AI `.jpeg`, GF `.jpg`); boost/finance logos are 128×128 (some 60×60).

**Routes** (`data/routes.json`):
- Domestic block (6): Dhaka→Cox's Bazar CXB, Jashore JSR, Chattogram CGP, Sylhet ZYL, Barisal BZL, Saidpur SPD.
- International block (15): Dhaka→Agartala IXA, Hyderabad HYD, Madinah MED, Colombo CMB, Neryungri CNN, Bangkok BKK, Delhi DEL, Chennai MAA, Kuala Lumpur KUL, London LHR, Kathmandu KTM, Kolkata CCU, Melbourne MEL, Bangalore BLR, Washington IAD.
- `cheapest_flights` (21, from RSC, with BDT prices) e.g. Kolkata 7,901 · Delhi 12,444 · Hyderabad 16,854 · Cox's Bazar 4,348 · Jashore 2,709 · Sylhet 2,881 · Bangkok 25,400 · London 46,015 · Melbourne 58,522 · Washington 95,047 (full list in file).
- `popular_destinations` (10): Manila 41,749 · Jeddah 36,756 · Bangkok 25,397 · Cox's Bazar 4,348 · Jessore 2,668 · Chittagong 2,836 · Sylhet 3,172 · Kuala Lumpur 35,716 · London 46,015 · New York 90,266.

**Offers** (`data/offers.json`, 17): 11 `exclusive_offer` (Stellar Card, bKash hotels BKASHSTAY, Southeast Bank year-end, Super Deal Saturday 8 %, CBC Visa, Saint Martin, bKash 300 cashback, SCB×Singapore Airlines 10 kg, IPDC Ucchash, Nagad domestic `NAGADDOM26`, bKash domestic `BKASHDOM`) + 6 `hot_deal` (GPStar, Domestic hotels/resorts, Flight bookings, TripAdd flight add-ons, Meghna Bank 0 % EMI 6 months, Student fare deals). Each with summary, image/thumbnail/homepageThumbnail URLs, `/promotions/{slug}` link.

**Section content** (`data/home-sections.json`): 9 hotel deals (Sea Pearl, Bhawal Resort, Grand Sylhet, Sayeman, Seagull, Best Western Heritage, Grand Sultan, Ocean Paradise, Dream Square), 9 tour packages (Bangkok from 2,750 · Kuala Lumpur 3,146 · Singapore 5,099 · Kathmandu 4,510; Maafushi/Kolkata/Dubai/Riyadh/Toronto minPrice 0), 9 popular destinations (Kolkata 1,319 · Chennai 1,497 · Kathmandu 1,152 · Bangkok 4,351 · Singapore 813 · Kuala Lumpur 2,464 · Maafushi 36 · Thimphu 7 · Colombo 63 hotels), 6 Explore Bangladesh (Cox's Bazar 97 · Sylhet 44 · Dhaka 43 · Chittagong 36 · Gazipur 12 · Sreemangal 6).

**Trust / compliance:** MoCAT Certificate No. **0012432**; IATA Certificate No. **42340012**; DBID License No. **402489389**. Badges: Accredited Member — BASIS, e-CAB, PATA; Verified by — Comodo; Our Partners — Google (links to Google Partners agency id 9312910745); Authorised by — IATA; Registered at — Dun & Bradstreet (profile link); Certified By — ISO 9001 + PCI DSS; Awarded by — Superbrand. Schema.org `Organization` JSON-LD in `data/schema-org.json` (telephone 13701, areaServed BD, Banani address, social sameAs).

**Payment methods (footer "We accept"):** stPay, Amex, Visa, Mastercard, bKash, DBBL, Nagad, Upay, Tap, OK Wallet, Diners Club, UnionPay (+ PCI DSS badge). Order per DOM: stPay, amexCard, visaCard, masterCard, bkash, dbbl, nagad, upay, tap, okWallet, dinners-club, union-pay.

**Contacts & offices:** ask@sharetrip.net · Hotline **13701** · WhatsApp `+880 1958 391164` ("Message us" + floating button) · Facebook/Messenger (`m.me/sharetrip.net`), X `@ShareTripLtd`, Instagram `sharetripapp`, YouTube, LinkedIn `company/sharetrip`. Addresses as in §3. Singapore: BRN/UEN **202226735E**, 68 Circular Road, #02-01 Singapore 049422. App: iOS App Store id **1469335892**, deeplink `net.sharetrip.sharetrip://shop`, links `apple.co/2Y0DdLx` + `tinyurl.com/y62lftzl`.

## 9. Borrow-worthy patterns / weaknesses to beat

**Borrow (patterns, not pixels):**
1. **Boarding-pass route blocks** — big IATA code | rule | city + "Country, Airport (IATA)"; instantly scannable, and better than a plain text combo. Pair with a proper search dialog on mobile.
2. **Age-banded traveller popover** (Adults 12+, Children 5–<12, Kids 2–<5, Infants <2) with per-row steppers and a single Done — clearer than generic "children".
3. **Fare-type as a first-class selector** (Regular / Student / Umrah) under the form; reflects real BD demand (student fares, Umrah/Hajj).
4. **Traveller/class split**: class in its own menu (Economy, Premium Economy, Business, First) keeps the traveller popover short.
5. **Trust block in the footer** — licence numbers, accreditation logos, landline hotline + WhatsApp + physical offices; high trust signal in this market, cheap to replicate honestly with Uddol's own registrations.
6. **Routes SEO block with Domestic/International toggle** and airline tile grid → internal linking to `/flight-routes/...` and `/airline/...`; no prices, just discovery.
7. **"New" badges** on nascent verticals; service tabs as a horizontal shelf with a chevron rather than a grid.
8. **Compact currency scope** (BDT + SGD only when relevant) and clear "Hotline 13701" short code.
9. Mobile: left drawer with sticky orange **Login**; full-screen airport dialog with a suggestion count and IATA-first rows.

**Weaknesses to beat (all evidenced above):**
1. **Airport search is weak:** `name=dha` returns only Dhahran (DHA) — Dhaka (DAC) is not surfaced; `bangkok` returns a single pseudo-code `BANGKOK` (7 letters) with a `\r\n` inside the name; `united` returns 10 US airports because matching hits the country string; duplicates (`ZVJ` twice); no ranking, no city grouping, no "popular" list. Uddol should rank city → IATA → airport → country, alias Dhaka/DAC and "Dha" correctly, and dedupe.
2. **Desktop From/To autocomplete did not open** in headless Chromium (API fired, `aria-expanded=false`); the working picker exists only in the mobile dialog. Inconsistent between breakpoints — and both fields show the placeholder "Flying from Airport/City".
3. **Auth UX:** heading "Please Sign in / You need to Sign in first to continue" even on direct navigation; `PASSWORD REQUERMENTS:` typo; only 4 rules and no reveal-password eye; `autocomplete="new-password"` on email/password blocks password managers; no sign-up link in header; no consent checkbox (terms only via footer strip); no CAPTCHA/rate-limit cue.
4. **Soft 404:** unknown URLs answer 200 with the homepage (`/register`), wasting crawl budget and confusing users.
5. **Homepage weight & noise:** 204 requests on first load, 98 images, 42 JS chunks (9.2 MB raw), 3 promo carousels + ad strip + Google One Tap overlay on mobile, mixed English/Bengali creatives from many bank partners. Cognitively heavy above and below the fold.
6. **Offers churn:** 11 "exclusive" promos rotating in a 3-up carousel with no "view all" affordance; card order changes between loads (observed different first rows) — jarring, hard to find an offer again.
7. **Route list oddities:** "Neryungri" (Russia) in the international SEO block, 15 international vs 6 domestic, no fares/dates on cards.
8. **Date picker has no price hints** (no cheapest-day shading), unlike modern OTAs; manual Apply button adds a click.
9. **App links via shorteners** (`apple.co`, `tinyurl`) instead of direct store URLs; deeplink scheme declared only in meta.
10. **Accessibility/meta:** `viewport` has `maximum-scale=1, user-scalable=no` (blocks pinch zoom); `x-powered-by` exposed; `/forgot-password` inherits the homepage `<title>`; icon-only desktop search button has no visible label; contrast of 12 px muted text on `#F5F7FA` is marginal.

## 10. Do-not-copy list + evidence index

**Do not copy (from this site):**
- The "ST" roundel, the brush-script "ShareTrip®" wordmark, the blue/orange brand palette as a system, favicon and any logo lock-up.
- Copy strings: "Welcome to ShareTrip!", "Find Flights, Hotels, Visa & Holidays", "Please Sign in / You need to Sign in first to continue", "Let's Get Started", "PASSWORD REQUERMENTS", "Your all-in-one Travel App", "Grow Your Business with ShareTrip Shop", section blurbs, "Become a Partner".
- Any promo/bank/airline creative (bKash, Nagad, Visa, EBL Stellar, Southeast Bank, IPCB Ucchash, Singapore Airlines, etc.), airline logos, hotel photography, destination photos, app screenshots.
- The line-art travel-skyline auth illustration, the ocean hero photo, icons, the trust-badge SVGs (BASIS/e-CAB/PATA/Comodo/IATA/D&B/ISO/PCI/Superbrand).
- Brand/product names: ShareTrip, Stellar Card, SkyTrip, ST Pay, ST-Ads, D3 Trophy, TripAdd, "My1Health" widget.
- Layout quirks that are bugs (see §9) — don't reproduce the placeholder mismatch, typo, soft 404, viewport lock.

**Evidence index (all under `docs/research/03-sharetrip-home/`):**
- `report.md` — this file
- `scripts/01_home_desktop.js` — home render, text, links, styles, network, images (1440)
- `scripts/02_widget_tabs.js`, `02b_dump_widget_html.js` — tab enumeration, flight widget DOM
- `scripts/03_widget_deep.js` — all 12 tabs (navigation discovered), autocomplete probes, traveller/date/multicity/oneway
- `scripts/03b–03f_*_probe.js` — autocomplete debugging (5 small probes; consolidated results in `data/autocomplete-probe*.json`)
- `scripts/04_home_sections.js` — section shots, nav menus, footer, mobile home + mobile drawer/sections
- `scripts/05_auth.js`, `05b_auth_rules.js`, `05c_auth_rules.js` — login/signup/forgot fields, validation, password rules, country list (POSTs aborted)
- `scripts/06_shell_probe.js` — routes International, footer columns, mobile header/dialog probes
- `scripts/07_routes_probe.js` — International route cards (15 links) + app badges + 20 airline tiles
- `scripts/08_widget_probe.js` — cabin menu, traveller cap
- `scripts/extract_home_data.py` — parses `data/rsc-home-raw.txt` → `airlines.json`, `offers.json`, `routes.json`, `home-sections.json`, `schema-org.json`
- `data/airlines.json` (20) · `data/routes.json` (6+15 links, 21 cheapest, 10 popular) · `data/offers.json` (11+6) · `data/home-sections.json` (hotels, packages, destinations)
- `data/home-text-desktop.txt`, `data/home-links.json`, `data/home-images.json`, `data/home-styles-desktop.json`, `data/home-network-desktop.json`, `data/network-summary.json`, `data/home-widget-deep.json`, `data/home-widget-tabs-explore.json`, `data/flight-widget.html`, `data/autocomplete-probe*.json`, `data/home-sections-nav.json`, `data/shell-probe.json`, `data/routes-probe.json`, `data/mobile-shell-probe.json`, `data/widget-probe.json`
- `data/auth-explore.json`, `data/auth-validation.json`, `data/auth-validation2.json`, `data/auth-blocked-posts.json`, `data/auth-api-requests.json`
- `data/sharetrip-api-endpoints.txt` (239 bundle paths), `data/rsc-home-raw.txt` (RSC payload), `data/raw-home.html.gz`, `data/raw-login.html.gz`, `data/raw-signup.html.gz`, `data/raw-forgot-password.html.gz`
- `screens/` — 16 curated shots (list in §1)

**Blockers / limits:** (1) Desktop From/To autocomplete popper could not be opened in headless (documented, not a blocker to the findings). (2) Post-signup OTP/verification flow and login redirect behaviour were not exercised (no-submit rule) — inferred from bundle only. (3) Search results/booking funnel intentionally left to `04-sharetrip-search`. (4) `/register` is not a signup page (soft 404); real signup is `/signup`. (5) Authenticated pages were not inspected.
