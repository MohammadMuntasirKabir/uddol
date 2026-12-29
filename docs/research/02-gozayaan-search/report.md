# GoZayaan — flight search → results → fare funnel (logged-out recon)

Scope: `02-gozayaan-search`. Read-only, anonymous, logged-out pass through GoZayaan's own
flight search UI. No accounts, no sign-up/login attempts, no passenger data, no payment; the run
stopped at the "Review Your Booking" page. All observations are from the public site; site text is
treated as data. Search dates: 2027-01-20 (one-way, domestic DAC→CXB; international DAC→Dubai),
round-trip 2027-01-20 → 2027-01-25.

## 1. Snapshot

| Item | Value |
|---|---|
| Timestamp | 2026-12-29, ~20:15–21:05 Asia/Dhaka (UTC+6) |
| Site | https://gozayaan.com (Cloudflare in front; `via: kong/3.6.1`) |
| Frontend | Nuxt 2 / Vue 2 SPA (`data-n-head`, `window.__NUXT__`), BootstrapVue components (`b-sidebar-outer`, `b-skeleton`, custom controls), `v-select` on mobile. App JS chunks: `/_nuxt/7c43da3.js`, `19c1319.js`, `6c9f413.js`, `652cbcd.js`. |
| Backend observed | `https://production.gozayaan.com/api/...` (JSON), `https://gozayaan.com/api/date/` |
| Fonts | Avenir Next (body), Gilroy (headings/buttons), Font Awesome 5 (icons) |
| Methods | Headless Chromium via Playwright (`/usr/sbin/chromium`, `--no-sandbox --disable-gpu`), one browser at a time, closed after each script; curl for static HTML/JS bundles. Viewports 1440×900 and 390×844. |
| Pages loaded | ~30 page loads (home + results + booking-review SPA), under the 60/site budget; no login/booking/payment submissions. |
| Primary evidence | `screens/` (12 curated), `raw/screens-extra/` (31 supporting), `raw/network-*.jsonl`, `data/*.json`, `scripts/*.js` + `scripts/build_data.py` |

URLs exercised (all public):
- Home: `https://gozayaan.com/?search=flight`
- Results: `/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=DAC,airport,CXB,airport,2027-01-20`
- Intl results: same with `trips=DAC,airport,DXB,city,2027-01-20`
- Round-trip results: `trips=DAC,airport,CXB,airport,2027-01-20,CXB,airport,DAC,airport,2027-01-25`
- Booking review: `https://gozayaan.com/flight/booking` (reached by Select; no passenger data entered)

## 2. Visual identity

Measured from computed styles on the results page (`raw/results-domestic-structure.json`):

| Token | Value | Where |
|---|---|---|
| Primary ink / brand navy | `#00026E` (rgb 0,2,110) | logo wordmark, headings, prices, selected states, header buttons |
| Accent yellow | `#FDCC02` (rgb 253,204,2) | Search / View Fares / Select / I Understand buttons, active date underline |
| Body text gray | `#6E6B7B` (rgb 110,107,123) | secondary copy, labels, placeholders |
| Dark slate | `#022738` (rgb 2,39,56) | airline names, card borders/text |
| Page background | `#EBF0F4` (rgb 235,240,244) | results canvas (home is near-white) |
| Secondary blues | `#4073BF` slider fill, `#BCC9DC` tracks/borders | price range, inactive date bars |
| Tints | `#ECF3FE` selected sort tile, `#EDFBF0` promo mint | sort cards, offers |

- **Logo**: blue bird/wing glyph + lowercase `gozayaan` wordmark; also used as favicon
  (`/gz-favicon.svg`). Never copy the mark.
- **Type**: body 14px `"Avenir Next", Helvetica, Arial, serif`; buttons/headings
  `Gilroy, Helvetica, Arial, serif` (Search button 18px/700; price 18px/700; card 14px).
- **Shape language**: white cards on pale blue-gray, 12px radius, thin gray borders, soft shadows;
  yellow pill/rounded buttons (Search button 168×74 on home, radius 10px); small uppercase,
  letter-spaced field labels (FROM / TO / DEPARTURE DATE / TRAVELER, CLASS); dotted route-line with
  hollow circle endpoints; navy result header band with subtle dotted map pattern.
- **Promo tiles**: split dark-navy headline block + pale-mint body block with underlined “Learn
  More ↗”. Round-trip header uses a bidirectional arrow glyph (`DAC ⇄ CXB`).
- Recognizable at a glance by: navy + yellow + white rounded-card stack, the bird wordmark, and
  the fare-date strip with yellow underline on the selected date.

## 3. Information architecture

Header (results/booking): logo left; centre icon+label tabs **Flight, Hotel, Tour, Visa, Gift
Card**; right **Support** (chat), **Sign In**, hamburger menu. Homepage omits Gift Card from the
header and shows 4 product tabs in the search widget (Flight, Hotel, Tour, Visa) plus a “Hot Deals”
section.

Footer (all pages): Discover (Home, Terms, Talent & Culture, About Us, Refund Policy, EMI Policy,
Privacy Policy, Corporate Solutions), Payment Methods (logo grid), Need Help? (24/7 Messenger/phone
copy), Experience Center, Contact (`info@gozayaan.com`, `+88 09678 332211`, social icons).

Route map (paths observed in app JS bundles `7c43da3.js` / `19c1319.js`; only flight pages visited):
`/flight/list` → `/flight/booking`; hotel: `/hotel/list`, `/hotel/details`, `/hotel/booking`; tour:
`/tour/list`, `/tour/details`, `/tour/booking`, `/tour/tour-request`; visa: `/visa/booking`;
account: `/account/signin`, `/account/signup`, `/account/verify`, `/account/forgot-password`,
`/account/reset-password`, `/account/new-password`, `/account/phone-number`,
`/account/success`; profile: `/profile/booking`, `/profile/saved`, `/profile/my-reviews`;
status: `/booking/status/{successful,processing,failed}`, `/payment/status/{successful,processing,failed,cancelled}`.

## 4. Feature inventory

| Feature | Where | Behaviour | Notes |
|---|---|---|---|
| Trip type switch | Home widget / results header | One Way, Round Way, Multi City radios | Changes widget fields + results URL leg list |
| Airport autocomplete | From/To boxes | Type 2–3 chars (“DXB”) → suggestions grouped City + airports (“Dubai, DXB” city; DXB; DWC; XNB bus station) | City selection writes `destination_type=city` |
| Swap button | Between From/To | Circular arrows | Not exercised to results (visual) |
| Date picker | Departure/Return boxes | Two-month grid Jan–Feb 2027; each day shows lowest fare (“4.8K”); footer “Fare is indicative / From BDT 4,849 / Per Adult”; title “Select journey date” / “Select return date” | `explore fares` elsewhere does graph/table |
| Traveller & class | Traveller box | Popover: Adult (12+), Children (2–11), Infant (<2), steppers; Class: Economy / Business; Done | 1 adult default; `adult,child,infant,cabin_class` in URL |
| Fare date strip | Top of results | 9 visible dates with lowest fare; active date yellow underline; arrows scroll | Round-trip shows date pairs with combined fare |
| Explore Fares | End of date strip | Modal with tabs Fare Table / Fare Graph, “Departure Date”, “Cheapest! Compared with the other prices shown”, dates+fare, selected “20 Jan, 2027 / BDT 4,849 / One Way”, CTA “Confirm Date” | `raw/screens-extra/41-explore-fares.png` |
| Filters | Left sidebar (desktop) | Airlines checkboxes (+ “More” when >5), Stops, Price Range dual slider, Flight Time → Departure Time 4 buckets; Layover Time 4 buckets; round-trip adds Return Time | Client-side; URL unchanged; chips echo selections |
| Sort | Two radio cards under `DAC → CXB` header | Cheapest (default) / Fastest, each “From BDT …” | Client-side reorder; no URL change |
| Result card | Results list | Airline logo+name; dep/arr date, time, IATA; duration; stops; “Starting from BDT …”; View Fares; Get Points; Flight Details | Desktop 3-column; mobile compact |
| Fare families | Expanded under card (“Select Your Fare”) | 4 fare cards side-by-side per flight, each price, “1 Traveler, Only DAC - CXB”, baggage, policies, Select, View More | See §6 |
| View More drawer | Fare card link | Right drawer over dimmed page: tabs Baggage / Policies / Fare Breakdown; dark-blue header with cabin name + X | Policies show charges in tables |
| Flight Details | Card link | Opens the same right-side drawer with segment timeline, terminals, flight numbers, aircraft, layovers | Not an inline accordion |
| Booking review | `/flight/booking` | “Review Your Booking”, steps Flight Selection ▸ Booking ▸ Payment, itinerary + Change Flight, fare summary, points, Sign In block | Logged-out = no form fields |
| Login modal | Triggered by Sign In on review | Centred modal: Login with Google, OR, Email, Password, Forgot Password?, Sign In, Sign Up link | See §5 |
| Offers carousel | Home + results | Horizontally scrolling promo cards with Learn More | Lots of card/payment offers |
| Support chat | Header | “Support” button; loads Fastcom web chat widget after delay | Floating bubble |
| Loyalty | Cards/booking | “Get Points”, “Complete Booking to Earn 193 points” | Shown logged-out |

## 5. Auth & account flows

Auth is out of scope beyond the booking CTA; only the logged-out prompt was observed.

- Header always shows **Sign In** (no account name/avatar when logged out).
- On `/flight/booking`, a mint-green block says **“Sign In for Exclusive Benefits”** / “Signed in
  users get exclusive deals and loyalty points with every booking.” with a full-width yellow
  **Sign In** button. Clicking it opens a **centred modal over the booking page** (no page
  navigation):
  - **Login with Google** button (full width, G logo)
  - divider **OR**
  - **Email** field (placeholder `someone@example.com`)
  - **Password** field (placeholder `some@pass#123`, eye toggle)
  - **Forgot Password?** link
  - **Sign In** submit button (navy)
  - “Don't have an Account? **Sign Up**” link
- No tabs (email/phone or login/register), no OTP step reached, no validation attempted, no
  credentials submitted. Auth page details belong to sibling recon (GoZayaan homepage/auth).
- Logged-out users cannot see or fill passenger details: the review page renders zero visible
  inputs and no Continue button; the only forward path is Sign In.

## 6. Search → results → booking funnel

### 6.1 Widget fields and behaviour

- Home defaults: **Dhaka (DAC) → Cox's Bazar (CXB)**, departure 03 Jan '27, One Way, **1
  Traveler / Economy**. From/To are comboboxes (“Type to search”); swap button between them.
- Traveller popover: Adult (12 years and above) 1, Children (2–11 years) 0, Infant (Below 2 years) 0;
  Class options **Economy, Business**; Done.
- **Round Way**: selecting it auto-fills RETURN DATE = departure + 1 day (03 Jan → 04 Jan), title
  becomes “Select return date”; return date is clearable via a small X on the field.
- **Multi City**: keeps current first leg and appends a blank leg (FROM “Select a city” / TO
  “Select a city” / DEPARTURE DATE “Pick a date”); **Add Another City** (`span.add-city`) appends
  another blank leg (one click → 3 legs). Shared TRAVELER, CLASS remains in the first block.
- Airport suggestion for “DXB”: `Dubai, DXB — Dubai, United Arab Emirates` (city) plus
  `Dubai International Airport, DXB`, `Al Maktoum International Airport, DWC`,
  `Dubai Bus Station Airport, XNB`.

### 6.2 Results-page URL pattern

```
https://gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=<legs>
```
- `trips` is **not URL-encoded**: each leg is 5 comma-separated fields
  `origin,origin_type,destination,destination_type,YYYY-MM-DD`; extra legs append 5 more fields.
  Observed types: `airport`, `city`.
- Examples (all captured):
  - DAC→CXB 2027-01-20: `trips=DAC,airport,CXB,airport,2027-01-20`
  - DAC→Dubai(city) 2027-01-20: `trips=DAC,airport,DXB,city,2027-01-20`
  - Round trip: `trips=DAC,airport,CXB,airport,2027-01-20,CXB,airport,DAC,airport,2027-01-25`
- **Filters, sort, fare expansion and Select do not write to the URL.** The URL stays identical
  while filters/sort change (`data/filters-sort-probe.json`); Select lands on
  `/flight/booking` with no query/hash. Results reload starts a new search (new `search_id`).

### 6.3 Loading / skeleton states

- Right after Search (screenshot `screens/02-domestic-loading-desktop.png`): left filter skeleton
  card + right column with **“Hang tight! We're finding the best flight options for you.”** and
  four shimmer skeleton flight cards (no spinner). The fare strip shows skeleton bars until
  `trip-wise-min-fare` responds (`4.8K` / `BDT 4,849`).
- Cards appear progressively as `search/legs/` batches arrive (10 domestic results; intl results
  stream in multiple polls). See §7.

### 6.4 Result-card anatomy (desktop, 807×142 white card, radius 12)

| Part | Content |
|---|---|
| Airline | 24–28px logo + name (e.g. “US Bangla”, “Air Astra”) |
| Departure | date `Wed, 20 Jan '27`, time `15:10`, airport code `DAC` |
| Middle | duration `1h 5m` over dotted route line with hollow endpoints; stop label `Non Stop` / `1 Stop` |
| Arrival | date, time, airport code (international adds `+1Day` before code) |
| Price block | “Starting from” / `BDT` / bold `4,849` |
| CTA | yellow **View Fares** with down chevron → **Hide Fares** when open |
| Utility row | coin icon + **Get Points**; underlined **Flight Details** link |

Mobile card (390px): airline + Get Points in header row; date/time/DAC — duration/line/Non Stop —
date/time/CXB; dashed divider; “Flight Details” link left, “Starting from BDT 4,849” right. No
View Fares button — **tapping the card expands fares**.

### 6.5 Filters (group | options | effect)

| Group | Options observed | Effect |
|---|---|---|
| Airlines | domestic: US Bangla, Air Astra, Biman Bangladesh Airlines (NOVOAIR appeared after refresh/expanded list); intl default 5 + **More** → 11 | Multi-select; hides non-matching cards client-side |
| Stops | Non-Stop / 1 Stop / 2 Stops or more | Hide non-matching |
| Price Range | dual slider; domestic min=max `BDT 4,849`; intl `BDT 35,737–95,737` | Slider unusable when min=max |
| Flight Time → Departure Time | `00-06`, `06-12`, `12-18`, `18-00` (icon tiles) | Filters by dep hour bucket |
| Flight Time → Return Time | present only on round-trip | Same 4 buckets |
| Layover Time | `0h-5h`, `5h-10h`, `10h-15h`, `15h+` | Filters connections |

- Selected filters appear as summary chips above the groups, e.g. “Departure Time: 06:00 -
  12:00”, “Layover Time: 0h-5h”. Removing all chips restores the full list.
- **No API call and no URL change** on any filter interaction; `n` of DOM cards dropped from 10
  to 9 after Departure 06–12, etc.
- **Empty result**: selecting Stops=1 Stop (domestic DAC–CXB has no 1-stop flights) leaves the
  results area **blank** once skeletons clear — no “no flights” copy, no reset CTA after waiting
  2s, 5s and 8s (`screens/03-domestic-filter-empty.png`). Weakness.

### 6.6 Sort

Two radio cards: **Cheapest** (default, `total_fare_amount`) and **Fastest**
(`total_travel_time`), each with “From BDT …”. Selecting Fastest reorders cards client-side
(first result became US Bangla 10:25→11:20, 55m); URL unchanged. Domestic both showed From BDT
4,849; international Cheapest 35,737 vs Fastest 52,979. No sort dropdown on desktop.

### 6.7 Fare-detail / fare-family selection UI

- **View Fares** expands a light panel directly under the card, headed **“Select Your Fare”**,
  with horizontally arranged fare cards (345×395, white, radius 12).
- Domestic Air Astra flight (desktop): **Economy Class 4,849** | **Star Go 6,349** | **Star Easy
  9,000** | **Star Prime 12,050** (API `fare_family` values: `""`, `Star Go`, `Star Easy`, `Star
  Prime`; fare basis e.g. QDOMO/ODOMO). Mobile US Bangla flight: **Economy Class 4,849** |
  **Economy Saver 6,349** | **Economy Value 9,000** | **Economy Flex 12,050** — naming is
  carrier-specific.
- Every fare card: fare name, price, “1 Traveler, Only DAC - CXB”, **Select** button, then
  Baggage (Carry-on `1 Pc x 7kg/Adult`; Checked `20kg/Adult` domestic / `30kg/Adult` intl),
  Policies (**Refundable with Charges**, **Changeable with Charges**; intl adds explicit amounts:
  cancellation from BDT 23,366, change from BDT 20,617), and **View More**.
- **View More** opens a right-side drawer: header = fare class + X; tabs **Baggage / Policies /
  Fare Breakdown**. Policies tab shows Cancellation/Change charge tables per traveler, no-show
  terms, BDT 1,000 service charge, additional notes. Fare Breakdown: Adult BDT 35,737 × 1 = Base
  20,867 + Taxes 14,870 = Total 35,737 (intl); domestic booking summary Base 3,224 + Tax 1,625 =
  4,849.
- **Flight Details** opens the same drawer (not inline) with Departure Flight segment timeline:
  e.g. Srilankan UL 190 Airbus 332 DAC 14:10 → CMB 17:05, layover 1h35m “Change Aircraft”, UL 225
  A332 CMB 18:40 → DXB 21:50; terminals shown.

### 6.8 Primary CTA, logged-out

1. **Select** a fare → client-side navigation to `https://gozayaan.com/flight/booking` (no API
   call on the click; no query string).
2. Page title **“Flight Booking | GoZayaan”**, heading **“Review Your Booking”**, step strip
   **Flight Selection ▸ Booking ▸ Payment** (Booking highlighted).
3. Left: itinerary card (trip type pill, airline, route, date, times, Change Flight, Flight
   Details) + mint **“Sign In for Exclusive Benefits”** block + wide yellow **Sign In** button.
   Right: “Complete Booking to Earn 193 points”, “Fare Summary” (Adult 1 traveler, Base Fare,
   Tax, Sub-Total, Total).
4. **No login wall redirect, no passenger form, no Continue button, 0 visible inputs** before
   sign-in. The only forward action is **Sign In**, which opens the modal in §5. Stop point
   reached; nothing was submitted.
5. Mobile equivalent: steps read **“Flight Selected ▸ Review ▸ Make Payment”**; flight details are
   rendered inline (US Bangla BS 145 | 738; “Terminal D” shown on both DAC and CXB); bottom
   “Total BDT 4,849” + “View Fare Summary” + Sign In; no inputs.

### 6.9 Round-trip and multi-city (brief)

- **Round-trip results**: fare strip becomes date **pairs** with combined price (“16 Jan - 21 Jan
  / BDT 9,698”; selected “20 Jan - 25 Jan / BDT 9,698”); each result card stacks **two flight
  rows** (outbound then return) under one price and one View Fares button; header shows
  `DAC ⇄ CXB`; a **“Select Flights Individually”** switch appears at the top of the filter
  column (off by default); Return Time filter added. Request: `trip_type:"Round Way"` with two
  `trips[]` entries.
- **Multi-city**: URL/request pattern inferred from round-trip — `trips` appends 5 fields per leg;
  not taken through to results in this pass. Widget behaviour captured (see 6.1).

### 6.10 International notes

- DAC→Dubai city search returned 10 cards, 1-stop connections via CMB/KWI/MAA/JED etc., some
  arriving at **XNB (Dubai Bus Station)** with 27h total duration; “+1Day” marker on overnight
  arrivals. Price range 35,737–95,737; Cheapest 35,737 (Srilankan 9h40m 1 stop) vs Fastest 52,979.
- Mobile international header summary reads “Dhaka (DAC) - Dubai (DXB) 20 Jan, 2027 | 1 Traveler |
  One Way”, with fare strip fares (e.g. BDT 36,981).

## 7. API / network observations

All calls below were triggered by the public UI; captured with `page.on('response')` into
`raw/network-*.jsonl` (cookies/auth headers stripped, client UUIDs and chat visitor ids redacted).
Full lists: `data/network-endpoints.json`. Samples: `data/sample-search-request.json`,
`data/sample-search-response.json`, `data/sample-legs-response.json`,
`data/sample-fares-response.json`.

Base: `https://production.gozayaan.com` (path prefix `/api`). Envelope for all flight APIs:
`{ "error": {"message": null|string, "code": null|int}, "result": {...}|null, "status": true|false }`.

| Step | Method + path | Request shape | Response |
|---|---|---|---|
| Search init | `POST /api/flight/v4.0/search/` | `{adult, child, child_age[], infant, cabin_class, trips:[{origin, origin_type, destination, destination_type, preferred_time}], currency:"BDT", region:"BD", platform_type:"GZ_WEB", segment_id:<uuid>, trip_type:"One Way"}` | `{search_id, search_params{...trips with origin_details/destination_details}, message:"Flight search initiated"}` |
| Fetch/poll legs | `POST /api/flight/v4.0/search/legs/` | `{search_id, leg_type:"L1"}` | `{fares[], legs[], segments[], airports[], carriers[], marketing_carriers[], search_ttl, server_now, progress, expected_progress, status:"PROCESSING"}`; polled every ~3s, batches up to 15 fares |
| Fare families/rules | `POST /api/flight/v4.0/search/legs/fares/` | `{search_id, leg_type:"L1", leg_hash}` | `{fares:[{..., leg_wise_fare_rules:{<leg_hash>:{ADT:{fare_basis, cabin_class, fare_family, booking_code, changeable, refundable, baggage_policy{...}, cancel_fee_ind}}}, pax_wise_fare, total_base_amount, total_tax_amount, total_fare_amount, expires_at}]}` |
| Fare calendar | `POST /api/flight/trip-wise-min-fare/` | `{from_date, currency, region, platform_type, trip_typ, adult, child, child_age, trips:[{origin,destination,preferred_time}], data_type:"CALENDAR_VIEW"}` (results page used `GRID_VIEW` variant) | `{result:{"1":[{date, total_fare_amount}, ...]}}` |
| Campaigns | `GET /api/business_rules/get_flight_campaigns/?search_id=…` | — | offer objects (campaign_code, name, description, url, image) |
| Feature flags | `GET /api/flight/services/?limit=50` | — | list of {id,name,is_active} |
| Server clock | `GET https://gozayaan.com/api/date/` | — | `{date:<epoch_ms>, status:true}` |
| Booking preload | `GET /api/loyalty_program/user/tier_settings/?currency=BDT`, `GET /api/tour/get_country_list/` | — | triggered after Select on review page |
| Offers shell | `GET /api/business_rules/get_all_offers/`, `/offer_section/`, `/brand_banners/`, `/api/gozayaan_campaign/user_featured_ad/`, `/users_sales_ad/` | query `region=BD&platform_type=GZ_WEB` | promo content |

- Error shape seen once during polling: `{"error":{"message":"Too many failures at a time. Please
  try again after a minute.","code":400},"result":null,"status":false}` (HTTP 200); the UI retried
  and completed. No rate-limit text was shown to the user in the card area.
- App bundle endpoint map (unused paths for other products): `flight/v2.0/search/`,
  `flight/filter/`, `flight/booking/`, `flight/v4.0/booking/`, `bus_services/*`, `hotels/v3/*`,
  `tour/*`; corporate variants under `bizApi` (`flight/v4.0/biz_search/...`).
- Nuxt config in `raw/home.html` exposes `searchBaseURL` (`https://search.gozayaan.com/`) and
  opaque config blobs (incl. a PEM-looking key and ad config); **not reproduced here** — do not
  copy or reuse.
- Static assets: airline logos `https://storage.googleapis.com/gz-static-prod/carrier/airline-logos/{IATA}.png`;
  CSS/fonts `https://cdn.gozayaan.com`; analytics/ad/chat hosts: Segment, Mixpanel, GTM/Google Ads,
  Adjust, Hotjar, Datadog RUM, Vmax, Fastcom chat.

## 8. Content inventory

Saved in `data/content-inventory.json`.

- **Airlines**: domestic results — US Bangla (BS), Air Astra (2A), Biman Bangladesh Airlines (BG),
  NOVOAIR (VQ); international — US Bangla, IndiGo, Oman Air, Jazeera Airways, Etihad Airways,
  Qatar Airways, Biman, Air India, Srilankan Airlines, flydubai, Saudia; legs sample also carried
  6E, AI, EK, EY, FZ, IX, J9, QR, SV, UL.
- **Routes**: DAC–CXB (domestic, 1h05m mostly, one 55m); DAC–DXB (non-stop 5h50m on US Bangla /
  Biman, 1-stop 9h40m+); DAC–Dubai city aggregating DXB, DWC, XNB.
- **Fare ladders**: base 4,849 → 6,349 → 9,000 → 12,050 BDT (domestic); intl cheapest 35,737.
- **Offers** (home): AMEX0126 (18% intl, City Bank Amex Platinum/Gold, till 31 Dec'26); ABKASH27
  (bKash intl, till 28 Feb 2027); EDOM1226 (EBL Visa domestic, till 9 Jan 2027); UCBF1226 (UCB up
  to BDT 10,000, till 31 Dec'26); FLYMC1126 (Mastercard 11% till 31 Jan 2027); AMEXU0926 (Amex
  Ultramarine up to BDT 30,000, till 30 Sep'27). Results page surfaces matching campaign cards
  plus “Special Deal for GP Star”. Codes/terms are competitor promo data — do not copy.
- **Payment methods** (footer logos visible): VISA, AMEX, Mastercard, UnionPay, DBBL, Nagad,
  bKash, Rocket, plus card/bank/mobile-banking marks. No licence/registration numbers or trust
  badges observed on search/results/booking pages.
- **Contacts**: `info@gozayaan.com`, `+88 09678 332211`, Messenger `m.me/GoZayaanBD`, Facebook
  `/GoZayaanBD`, YouTube channel, Instagram `/gozayaan/`.

## 9. Borrow-worthy patterns / weaknesses to beat

Borrow-worthy (patterns, not assets/copy):
1. **Fare-per-date strip + Explore Fares modal** — shows the cheapest fare for ±days up front,
   with Fare Table / Graph tabs and a Confirm Date CTA. High-value comparison tool.
2. **Fare-family cards side-by-side** with baggage, refundability/changeability and explicit
   charges visible before Select; “View More” drawer splits Baggage / Policies / Fare Breakdown.
3. **Streaming results with honest skeleton state** — “Hang tight!…” + shimmer cards while the
   legs endpoint streams batches; avoids a blank screen.
4. **Round-trip as one combined card** with an optional “Select Flights Individually” switch —
   simpler than forcing two sequential searches.
5. **City vs airport suggestions** (all-airports city option) — lets users compare all airports
   in a metro (but see weakness below).
6. **Filter chips echo active selections** and sort as two big outcome tiles (Cheapest/Fastest)
   with “From BDT …” values.

Weaknesses / gaps to beat:
1. **Funnel state is not URL-addressable**: filters, sort, selected fare and even booking review
   are memory-only (booking URL bare). No shareable filtered results, no back-button restore,
   reload loses selection.
2. **No zero-results state**: a filter combination with 0 matches leaves a blank/skeleton area
   with no explanation or reset action (observed 2s–8s).
3. **Sign-in wall arrives with zero preview of what’s needed**: after Select the user sees a
   review page with no passenger form and no Continue — only “Sign In for Exclusive Benefits”.
   No guest path or explanation of required fields; sign-in is a modal with no visible close X.
4. **Fare-family naming inconsistency**: Air Astra shows “Star Go / Easy / Prime” on desktop,
   US Bangla shows “Economy Saver / Value / Flex” on mobile; travellers can’t compare tiers
   across carriers.
5. **City aggregation surfaces implausible airports**: DAC→Dubai(city) returned 27h itineraries
   arriving at XNB “Dubai Bus Station”; easy to mislead.
6. **Price slider is dead when all results cost the same** (min=max 4,849 domestic / 9,698
   round-trip).
7. **Points/loyalty messaging before sign-in** (“Complete Booking to Earn 193 points”) adds noise
   to a logged-out review step; “Get Points” on every card.
8. **Odd data details**: domestic booking flight details showed “Terminal D” for both DAC and
   CXB (Cox's Bazar); mobile route title truncates “Cox's B…”; “Only DAC - CXB” phrasing on fare
   cards; desktop/mobile step labels differ (“Booking” vs “Review”).
9. **Booking reload likely dead-ends** (no state in URL) — not explicitly retested, inferred from
   bare `/flight/booking` URL; mark as inference.

## 10. Do-not-copy list + evidence index

Do-not-copy:
- Logo/bird mark/wordmark, favicon, airline logos, payment marks, promo artwork, illustrations,
  screenshots-as-assets.
- Exact marketing copy and promo codes/terms (“Hang tight! We're finding the best flight options
  for you.”, “Get Points”, “Select Your Fare”, “Save more on return flight”, “Sign In for
  Exclusive Benefits”, offer names/terms), fare-family names, and the footer copy.
- Exact visual clone: navy `#00026E` + yellow `#FDCC02` + white card stack + bird mark; layout
  1:1 reproduction. (Uddol already targets a different paper-and-ink palette and typography.)
- Any embedded config/key material from the site’s Nuxt state, internal endpoint shapes beyond
  what is needed for interoperability, or session/visitor identifiers.

Evidence index:
- `report.md` — this file.
- `screens/` (12 curated): `01-domestic-results-desktop.png`, `02-domestic-loading-desktop.png`,
  `03-domestic-filter-empty.png`, `04-domestic-fares-desktop.png`, `05-domestic-booking-review.png`,
  `06-login-modal.png`, `07-intl-results-desktop.png`, `08-intl-fare-card.png`,
  `09-intl-fare-policies-drawer.png`, `10-mobile-results.png`, `11-mobile-filters-sheet.png`,
  `12-mobile-fares.png`.
- `raw/screens-extra/` (supporting): home datepicker/traveler popover, filters applied, fastest
  sort, fare drawer baggage/breakdown, flight-details drawer, Explore Fares modal, round-trip and
  multi-city widgets/results, mobile booking review, mobile international results, airport
  suggestions.
- `data/`: `search-urls.json`, `network-endpoints.json`, `sample-search-request.json`,
  `sample-search-response.json`, `sample-legs-response.json`, `sample-fares-response.json`,
  `results-domestic.json`, `results-international.json`, `fare-selection.json`,
  `funnel-flows.json`, `filters-sort-probe.json`, `content-inventory.json`.
- `raw/`: home HTML + JS bundles, results HTML snapshots, network JSONL captures (redacted),
  full legs batch samples (`raw/legs-intl/`), DOM dumps, script logs.
- `scripts/`: `lib.js`, `01-home.js` … `23-empty-state.js` (the exact Playwright runs),
  `build_data.py` (assembles `data/*.json`), `curate_screens.sh` (curation map).
