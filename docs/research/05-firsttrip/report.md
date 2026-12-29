# Firsttrip (firsttrip.com) — full public-surface reverse-engineering

Recon agent 05 · Uddol research · 2026-12-29 (Asia/Dhaka, UTC+06:00)

---

## 1. Snapshot

| Item | Value |
|---|---|
| Site | https://firsttrip.com/ — Bangladesh OTA, **"a sister concern of US-Bangla Airlines"** (stated in logo lockup and footer legal line) |
| Stack | **Next.js App Router** (`x-powered-by: Next.js`, `RSC` vary header, `/_next/static/chunks/app/...`), React server components, Tailwind v4-style CSS custom properties (`--color-*`), `next/font` local **Switzer** + Poppins + Share Tech Mono, react-datepicker (customised), embla-style carousels, next-auth (`/api/auth/session`, `__Host-next-auth.csrf-token`) |
| Edge | Cloudflare (`server: cloudflare`, `cf-ray`), `x-nextjs-cache: HIT`, `s-maxage=10` |
| API | `https://b2c-api.firsttrip.com` (public BFF, called from the browser), media on `cdn.firsttrip.com` |
| Analytics | GTM-WMF8WGBR, GA4 G-XJN6N88TWH, Google Ads AW-11019464214, Meta pixel 908470054484322, MS Clarity qi05gcs9xh, Firebase `firsttrip-8a6cf`, `web.routing.firsttrip.com` SDK |
| Pages viewed (loads ≈ 24, ≤60 budget) | `/` (desktop 1440×900 + 390×844 mobile, twice), `/flights?...` results (4 sessions), `/flight-booking?...` (new-tab gate, read-only), `/signin`, `/signup`, plus static curl: `/flight`, `/about-us`, `/faq`, `/firsttrip-offers`, `/ft-club`, `/apps`, `/business-class`, `/emi-policy`, `/terms-conditions`, `/flight-routes/dhaka-to-coxs-bazar-air-ticket-price`, `/robots.txt`, `/sitemap.xml`, 4 CSS bundles, `logo-v2.svg`, `payment-methods.svg` |
| Method | Playwright (playwright-core + `/usr/sbin/chromium`, headless) for JS pages, screenshots and network capture; `curl` for static HTML/CSS/JSON; `tesseract` + vision for screenshot reading |
| Anonymous search executed | **DAC → CXB round trip, 20 Jan 2027 – 24 Jan 2027, 1 adult, Economy, Regular Fare** (public search UI, `plugins`/`Select` flow stopped at the sign-in gate) |
| Not done | No signup, no login, no OTP request, no passenger data, no payment, no POST to write endpoints. No fuzzing/CAPTCHA solving. One public `POST /Search` (the site's own search call) was recorded via the browser; nothing replayed against write paths. |
| Evidence | `data/*.json`, `screens/*.png` (12), `scripts/*.js` (16, reproducible), `raw/*` (HTML/CSS/API dumps, redacted) |

---

## 2. Visual identity

**Palette (exact, from CSS custom properties in `/_next/static/css/69eb2d0464bdd3bf.css`; see `data/design.json`)**

| Token | Hex | Use |
|---|---|---|
| `--color-brand-primary` | **#D93C29** (vermilion / airline-red) | CTAs, active tabs, prices, badges, focus states |
| `--color-brand-primary-hover` | #BF3322 | hover |
| `--color-brand-soft` | **#F9EFF0** (blush) | badge/tooltip/selected-tile fills |
| `--color-brand-gradient-muted` | #F8D9D4 | date-range in-range fills |
| `--color-ink-primary` | #333333 | body text |
| `--color-ink-strong` / `--color-ink-deep` | #101828 / #263340 | headings |
| `--color-ink-secondary` / muted | #767676 / #667085 | labels, helper text |
| `--color-surface-muted` | **#F6FAFE** | results/light-blue sections |
| body background | **#EBEFF4** | page canvas behind cards |
| `--color-line-muted` | #DEDEDE | input borders / dividers |
| state | success #079455, danger #B2192C, warning #FFBB33 | alerts |
| feature | loyalty gold **#FE9900**, premium accent **#B6943E**, promotion surface #FFF3EA | FT Club, Business Class, promo pills |

**Typography** — `Switzer` (variable, local woff2) is the only global family: H1 hero 48px/72px 700 white over the video; section H2 30–32px 600–700; card H3 22px 600; body 14–16px. `Poppins` is loaded but used in only one component; `Share Tech Mono` is used for ticket/fare codes (the "FTEBLDOM12"-style mono). No serif, no all-caps display, no letter-spaced eyebrows. Copy is sentence case with a marketing Title-Case hero line.

**Logo** — `/brand/firsttrip/logo-v2.svg`: dark-navy wordmark "Firsttrip.com" with a vermilion ribbon/loop mark over the letters, plus a small red tagline **"A Concern of US-Bangla Airlines"** permanently under it (header, sign-in/sign-up, footer uses `/brand/firsttrip/footer-logo.svg`). This airline-parent lockup is the single strongest brand/trust device on the site.

**Layout signatures**
- White 76px header: logo lockup left, icon+label nav (Flight · Hotel · Holiday · Visa · Umrah · Promotions · Business Class · FT Club), pill **Sign In** (solid red) + **Sign Up** (white, red outline) right. Active nav item gets a red underline; Business Class reads teal, FT Club carries a gold medallion.
- Homepage hero: **full-bleed video** (`/brand/firsttrip/home-hero.mp4`, poster `home-hero-poster.webp`) with a white 48px headline over it, and a **floating white search card** (tab strip above: Flight/Hotel/Holiday/Visa/Umrah; trip radios; 5 stacked fields; tall red rounded-lg search button). A red circular **headset FAB** floats bottom-right on every page.
- Ticket-stub motif: flight cards are coupons with a **vertical dashed perforation**, **semicircular notches** cut into the card edge, a price "stub" on the right, and promo-code pill above the fare. Route visuals are dotted lines with a tiny blue aircraft.
- Pill-everything else (9999px badges, filter chips, sort cards), 16px card radius, 24px modals, soft shadows.
- Mobile: hamburger opens a full-screen menu sheet; 4-icon bottom tab bar (Search, Booking, Profile, Support); results collapse filters behind a "Filters" bar.

**What makes it recognisable** — vermilion-on-blush + light blue-grey canvas; US-Bangla lockup; ticket-stub coupons; the branded-fare "Economy Lite/Saver/Value" modal; fare-date strip; the 30-minute "We are holding your fare" timer.

---

## 3. Information architecture

**Header nav (all icon + label):** `/flight`, `/hotel`, `/holiday`, `/visa`, `/umrah`, `/firsttrip-offers` ("Promotions"), `/business-class`, `/ft-club`. Header DOM also contains `/profile/my-bookings`, `/profile`, `/profile/support` (profile menu) and `/signin`, `/signup` (testids `home-signin-button`, `home-signup-button`).

**Footer** — 4 columns + legal band:
- *Explore*: Flight, Hotel, Holiday, Visa, Umrah, Promotions, Business Class, FT Club
- *Travel Guide*: `https://blog.firsttrip.com/` (external WordPress blog)
- *Useful Links*: About Us `/about-us`, Contact Us `/about-us?id=contact_us`, Terms & Conditions `/terms-conditions`, Privacy Policy `/privacy-policy`, Media Center `/media-center`
- *Contact Us*: 3rd floor, Sharif Plaza, 39 Kemal Ataturk Avenue, Banani, Dhaka-1213 · ask@firsttrip.com · 09613131415 · "View Map"
- Trust band: **MoCAT Certificate No: 0013925 · IATA Certificate No: 42343383 · DBID License No: 815634356**; badges *Authorized by* IATA, *Verified by* Basis, plus ECAB, DBID, PCI; "Payment Method" logo strip (Mastercard, DBBL, Visa, Nagad, উপায়/Upay, Amex, bKash)
- Social: Facebook, X, Instagram, LinkedIn, YouTube, TikTok
- Legal: "© 2026 Firsttrip Limited, a sister concern of US-Bangla Airlines. All rights reserved." + EMI Policy `/emi-policy`, FAQ `/faq`

**URL map (`/sitemap.xml`, 53 URLs, plus discovered routes):**

| Area | URLs |
|---|---|
| Top | `/`, `/flight`, `/hotel`, `/holiday`, `/visa`, `/umrah`, `/business-class`, `/apps`, `/firsttrip-offers`, `/ft-club`, `/about-us`, `/faq`, `/media-center`, `/emi-policy`, `/terms-conditions`, `/privacy-policy` |
| Search | `/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1` (results); `/flight-booking?flightId=B2C_Url_<uuid>&travel_class=1` (booking, auth-gated) |
| Auth | `/signin`, `/signup` (unknown paths like `/login`, `/register`, `/auth/login` all fall through — see §5/§9) |
| Airline hubs | `/airline` index + 16 `/airline/<name>-<code>` (e.g. `/airline/us-bangla-airlines-bs`) |
| Route landing pages | `/flight-routes` index + 24 `/flight-routes/dhaka-to-<dest>-air-ticket-price` |
| Account | `/profile`, `/profile/my-bookings` (307 → `/signin?callbackUrl=`), `/profile/support` |
| Blog | `https://blog.firsttrip.com/`; homepage hot-deal cards link to **internal** `/blog/<slug>` |

**Unknown-route behaviour:** `/login`, `/register`, `/auth/login`, `/flight/search`, `/nonexistent-xyz-12345` all return **HTTP 200 with the homepage shell** (soft 404, no `/404` page). See §9.

---

## 4. Feature inventory

| Feature | Where | Behaviour | Notes |
|---|---|---|---|
| 5-service mega-tabs | home hero + header | Flight/Hotel/Holiday/Visa/Umrah each swap the search card | tab testids `search-form-tab-*` |
| Trip type | search card | One Way / Round Trip / Multi City radios; Round Trip default, opens return-date second picker | testids `One-Way-input` etc. |
| Airport autocomplete | From/To | typing filters a list with city, code, airport name; swap button between them; defaults prefill **Dhaka (DAC) → Cox's Bazar (CXB)** client-side | server HTML ships empty fields |
| Fare calendar | Departure picker | 2-month range picker (react-datepicker, `calendar-fare-picker`) with per-day fare zone (`calendar-fare-day-price`), disabled past days "Not available", "Fare subject to change" microcopy, calls `CalendarFare/search` for a 3-month window | prices were empty for DAC–CXB in our session; classes confirm the feature |
| Fare type popover | under search card | **Regular Fare** (default) / **Student Fare** with tooltip — exact rules text in `data/offers.json`; tooltip hidden on mobile | no tooltip on Regular Fare |
| Traveller/Class | search card | "1 Traveller / Economy" opens cabin + pax stepper (`select-traveller-input`) | not expanded in this pass |
| Search | red button | navigates to `/flights?...`, fires `POST /Search` (SSE) | URL pattern §6 |
| Results header | results | compact "Modify" search bar (same fields, red **Modify Search**), fare-date strip (7 `date–date / BDT` tiles), **Time Remaining 29:51** hold timer | mobile: "We are holding your fare for 29:50" |
| Filters | left rail | Price Range slider; Stops; Airlines with cheapest fare; Flight Schedules (dep/arr per airport × 4 time buckets); Baggage Policy (20 KG per direction); Refundability; Layover Time (0 hrs / 15+ hrs); Aircraft (ATR 72, ATR 72-600, ATR725, Boeing 737-800, DH8) | collapses to `mobile-filter-button` on mobile |
| Sorts | top strip | Cheapest (default) · Combo Flight · Fastest · Earliest, each showing its value | testids `CHEAPEST-sort`, `COMBO_FARE-sort`, `FASTEST-sort`, `EARLIEST-sort` |
| Airline quick strip | above results | 4 pills with logo, aircraft count and cheapest fare | `top-airlines-filter` |
| Flight card | results | ticket-stub card; badges Partially Refundable / 9 seats left; per-leg airline+date+times+duration+Non-stop; labels Recommended / Combo Flight / Separate Tickets; price stub with coupon pill, red price + struck price, Economy, 1 Traveler; **View Details**, **View Prices**, **Select** | §6 anatomy |
| Fare-family modal | "View Prices" | Onward/Return tabs; 3 airline branded fares (Economy Lite/Saver/Value) with baggage, refund/reissue, meals, miles accrual; per-direction subtotal; **Continue** | opens new tab to `/flight-booking` |
| Fare selection → booking | "Continue" | new tab `/flight-booking?flightId=B2C_Url_<uuid>&travel_class=1`; anonymous → **Sign In modal** over a blurred booking page (Flight details / Traveler 1 / Contact Info / Flight Summary) | the hard gate |
| Auth | `/signin`, `/signup` | see §5 | email or mobile + password or OTP; Google/Facebook/Apple |
| Hot deals carousel | home | "Save Big with Limited-Time Travel Offers" tabs All/Flight/Hotel, 12 bank/telco/EMI campaign cards | links to `/blog/<slug>` |
| Holiday packages | home | "Popular Holiday Packages" 4 destinations with "Starts from BDT" | from `tour-web/.../popular-destinations` |
| Airline partners | home | 16 partner logos, each linking to `/airline/<slug>` | `data/airlines.json` |
| App promo | home + `/apps` | headline, mockup, "Download app", *T&C Apply; iOS 6462388200, Android `com.firsttrip.user`, scheme `firsttrip://` | App Store/Play badges |
| Route landing pages | 24 pages | SEO template: blurb, embedded search, cheapest per airline, schedule table with weekly day letters, baggage table, monthly price comparison, real-time price table, weather widget, flight facts, airport blurb | §8 |
| FT Club | `/ft-club` | loyalty: earn FTP on base fare, **1 FTP = BDT 1**, tiers Silver/Gold/Platinum/Legendary, partner flash deals, priority support | 4 tiers |
| Business Class | `/business-class` | editorial landing + business-class search card + 9 carrier list + "Book a Flight" CTAs | |
| EMI | `/emi-policy` | 17 bank EMI tables 3/6/9/12/18/24/30/36 months, worked example, T&Cs | §8 |
| Promotions | `/firsttrip-offers` | "Promotions" page | content rendered client-side |
| Support | floating FAB / `/profile/support` | headset chat widget | |
| FAQ | `/faq` | accordion grouped Flight / Payment / Baggage / Refund / Re-issue / Transit (32 questions) | answers load client-side |

---

## 5. Auth & account flows

Routes: **`/signin`** and **`/signup`** (underscore-free). `/profile/my-bookings` → 307 `/signin?callbackUrl=%2Fprofile%2Fmy-bookings` (next-auth pattern). Booking gate is a modal on `/flight-booking`.

### `/signin` — "Sign In | Firsttrip Account Login & Booking Access"
- Layout: full-bleed flat-vector travel illustration (car with roof luggage, two tourists with map, airport terminal, palm leaves, coral/teal/yellow) with a **centered white card**; standard white header (logo + Sign In/Sign Up pills).
- Card: **"Sign In" / "Sign in to your account"**, then two **method pills** — **Email Address** (solid red, default, envelope icon) and **Mobile Number** (white, outline) — then "Or Sign In with" **Google · Facebook · Apple**, then "Don't have an account? **Sign up!**".
- **Quirk:** on first paint the standalone page renders **no input at all**. Only after clicking the "Email Address" pill (a `<div>`, not a button) does an `input[type=email]`, name `email`, placeholder **"write your email"**, label `Email*` appear with **"Sign In with Password"** (primary) and **"Send OTP"** (secondary) + a "Back" link. Password input only appears in the password branch (not opened).
- Mobile Number branch not rendered; same card layout at 390×844.

### `/signup` — "Sign Up | Firsttrip Account Registration"
- Card: **"Sign up" / "Create an account"**, no tabs. Fields: **Email\*** (placeholder `youremail@email.com`) and **Mobile Number** with a `+880` country selector (BD flag, chevron) and placeholder `xxxx-xxxxxxx` (input `type=number`, name `phoneNo`).
- Primary CTA: **Send OTP**. Social: "Or Sign up with" Google · Facebook · Apple. Legal: "By signing up you agree to our **Terms & Conditions** and **Privacy Policy**." Link: "Already have an account? **Sign in**".
- **OTP-first registration**: no password field, no company/trade-licence fields, no name field. Inputs carry no `required`/`minlength` attributes; no inline validation text at rest.
- Fires `appleid.auth.js`, Facebook JS SDK (`client_id` 531637636349965), Google Identity; network calls `GET /api/auth/session`.

### Booking-gate variant (new tab `/flight-booking?flightId=B2C_Url_<uuid>&travel_class=1`)
A centered **Sign In modal** over a dimmed/blurred booking page: email + mobile inputs **side by side**, "Sign In with Password" (red, lock icon), "Send OTP" (outline), "Or Sign In with" Google/Facebook/Apple, "Don't have an account? Sign up!", "< Back". Behind it the booking page shows a step tab bar (Flight details active), **Traveler 1** (given name, DOB, passport no.), **Contact Info** (mobile, email) and a right-hand **Flight Summary** card.

### Forgot password
No "Forgot password" link found on `/signin`; recovery is presumably the **Send OTP** path. (Password branch not opened; marked as inference.)

---

## 6. Search → results → booking funnel

**Query used:** Dhaka (DAC) → Cox's Bazar (CXB), 20 Jan 2027 out / 24 Jan 2027 back, 1 adult, Economy, Regular Fare.
**Results URL:**
```
https://firsttrip.com/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1
```
(`type=1` even for round trip; `travel_class=1`=Economy; `fare_type=1`=Regular — 2 is presumably Student, untested.)

**Results page blocks (desktop, top→bottom):** compact Modify bar → fare-date strip (`17 Jan–21 Jan … 23 Jan–27 Jan`, each `BDT 9,698`, selected tile blush-filled with red rule; "Pricing Table" button) → left rail (**Time Remaining 29:51** countdown + hold progress bar, Departure/Return steppers, filter card) → "**Showing 469 Flights & 4 Airlines** (a later load showed 444 / 3 — live inventory)" + 4 sort cards → airline quick strip (`BS (320) ৳8,731`, `2A (320) ৳8,731`, `VQ (25) ৳10,698`, `BG (24) ৳11,084`) → flight cards.

**Card anatomy:** ticket-stub coupon — left: pill badges (`Partially Refundable`, `9 seat(s) left`), airline logo + name, date, dep time + `DAC`, dotted route with plane + `55m` / `1h 5m` + `Non-stop`, arr time + `CXB`; return leg below a hairline; footer `Recommended` (thumbs-up) + red `View Details ˅`; right stub separated by a **dashed perforation with notches**: coupon-code pill (`FTEBLDOM12`), **BDT 8,731** in red, struck `BDT 9,698`, `Economy`, `1 Traveler`, buttons **View Prices** (outline) and **Select** (solid). Variants: `Combo Flight` / `Separate Tickets` pill for mixed-carrier round trips; "Cheapest/Fastest/Earliest" context badges.

**Fare pricing mechanic (from the API payload):** base fare 6,448 + tax 3,250 = **9,698** (`totalPrice`); an automatic coupon `FTEBLDOM12` (−15 %, cap 3,000 → 967) reduces to **8,731** (`finalTotalPriceWithCoupon`). A second, dynamic discount `FT2ADOM` (−14.5 %, "Fly high within your homeland") also exists in the payload. So the struck price is pre-coupon and the big red price is post-coupon — a "discount theatre" pattern.

**Fare selection (branded fares):** `View Prices` → modal "**More fare options available for your trip.**" with **Onward / Return** tabs, header `Dhaka → Cox's Bazar · US-Bangla Airlines · Wed, 20 Jan 27 · Departure at 10:25 - Arrival at 11:20`, and three airline fare families (each "*fare offered by airline*"):

| Family | Price (per direction) | Baggage | Extra |
|---|---|---|---|
| Economy Lite | BDT 4,849 | 7.0 kg cabin + 20 kg check-in /adult | refund & reissue allowed with fee, complimentary meal, cabin non-smoking, **25 %** Sky Star Miles |
| Economy Saver | BDT 6,349 | same | **50 %** Sky Star Miles |
| Economy Value | BDT 9,000 | same | **75 %** Sky Star Miles |

Footer: per-direction Subtotal, combined **BDT 8,731** (struck 9,698), primary **Continue**.

**Logged-out reach / gate:** everything above is open to anonymous users (search, filters, sorts, fare families, prices). `Continue` opens a **new tab** `https://firsttrip.com/flight-booking?flightId=B2C_Url_<uuid>&travel_class=1`; anonymous users get the **Sign In modal** over the blurred booking page. We stopped there. (The card's `Select` did not navigate in our run unless a fare was chosen through the modal — the reliable anonymous path is View Prices → Continue.)

**Mobile results:** header collapses to logo + Sign Up; route summary chip `DAC ⇄ CXB · 1 · Economy`; "We are holding your fare for 28:xx"; count line; 4 sort pills; card shows `View Prices`; filters behind a bar.

---

## 7. API / network observations (redacted)

Host **`https://b2c-api.firsttrip.com`** — public BFF, `access-control-allow-origin: *`, called **directly from the browser** (no Next proxy for flight search). All calls carry header **`platformtypeid: 1`**.

**Bot/anti-scrape handshake:** the first call in a session returns **401** `text/plain` `{"error_msg":"invalid attempt to access"}` together with response header **`cf-ray-status-id-tn`** (truncated base64 `eyJzaW...`); the web client retries the same request with an added **`sxsrf: <long base64 token>`** header and receives **200**. Raw `curl` cannot reproduce it (42-byte body). Conclusion for Uddol: **do not build on scraping this API** — it is Cloudflare-gated and would violate our provider plan anyway; use the flybookingbd/FarhanTrip API.

**Endpoints observed (see `data/api-endpoints.json` for bodies):**

| Method | Path | Purpose |
|---|---|---|
| GET | `/flight/api/v1/GeneralPurpose/GetCommonDashboardAPI?PlatformTypeId=1` | homepage config (partners, routes, offers) |
| GET | `/flight/api/v1/GeneralPurpose/GetAllActiveAdvertisements` | banner/hot-deal slots |
| GET | `/flight/api/v1/GeneralPurpose/GetAllAirportsForFrontEnd` | airport list (869 KB) |
| GET | `/flight/api/v1/GeneralPurpose/AirportsLastUpdateDate` | cache buster |
| GET | `/flight/api/v1/GeneralPurpose/SetUrlData` / `GetUrlData?key=B2C_Url_<uuid>` | encrypted search-state store (powers `flightId`) |
| POST | `/flight/api/v1/CalendarFare/search` | per-day lowest fares `{origin,destination,tripType,departureDate,startDate,endDate}` |
| POST | `/flight/api/v1/Search` | flight search, **SSE** (`accept: text/event-stream`) |
| POST | `/flight/api/v1/TravelAlert` | route alert banner |
| POST | `/flight/api/v1/BrandedFare` · `/BrandedFare/ComboBrandedFare` | fare-family detail (`itemCodeRef`, `uniqueTransID`, `segmentCodeRefs`) |
| GET | `/tour-web/api/v1/tour-home-page/popular-destinations` | holiday packages |
| GET | `/tour-web/api/v1/location/country/search`, `/visa-web/api/v1/visa-country/search` | country lists for Holiday/Visa |
| GET/POST | `/hotel-web/api/v1/config/property_search`, `/hotel-search` | hotel search (Meilisearch-style `{q,limit,attributesToSearchOn,matchingStrategy}`) |
| POST | `https://firsttrip.com/api/crypto` | `{operation:"encrypt", value:<gzip+base64>}` → used to build `SetUrlData` |
| GET | `https://firsttrip.com/api/auth/session` | next-auth session probe |

**`POST /flight/api/v1/Search` request:**
```json
{"tripTypeId":2,"routes":[{"origin":"DAC","destination":"CXB","departureDate":"2027-01-20"},
 {"origin":"CXB","destination":"DAC","departureDate":"2027-01-24"}],
 "adults":1,"childs":0,"infants":0,"cabinClass":1,
 "preferredCarriers":[],"prohibitedCarriers":[],"childrenAges":[],
 "promoCode":"","fareType":1,"specialFareType":null,"isComboFare":true}
```

**Response (SSE):** 6 `data:` events, ~3.28 MB total, each `{"statusCode":200,"message":null,"data":{...}}`; final event:
```
data.airSearchResponseWithFilters = {
  airSearchResponses: [ …100 per event… ],
  airlineFilters: [{marketingCarrierCode:"BS",marketingCarrierName:"US-Bangla Airlines",totalFlights:340,minPrice:8731.0,isComboFirstLeg:false}, …],
  minMaxPrice: {minPrice:8731.0, maxPrice:21598.0},
  stops: [], totalFlights: 720, currency: null, totalSuppliers: 17
}
data.log = ["Request Start: …","GDS Response(Sabre): …","GDS Response(TravelportSOAP): …",
            "GDS Response(TravelportREST): …","GDS Response(USBangla): …","GDS Response(AirAstra): …",
            "GDS Response(NovoAir): …", …]
```
Flight object keys (60+) include `uniqueTransID`, `itemCodeRef`, `supplierId`, `supplierType` (`NDC`), `couponCode/couponDiscountRate/totalCouponAmount`, `dynamicDiscount*`, `totalPrice/basePrice/taxes`, `finalTotalPriceWithCoupon`, `marketingCarrier*`, `refundable`, `directions[][ { originAirportCode, stops, availableSeats, totalFlightDuration, segments[] } ]`, `passengerFares.{adt,chd,cnn,inf}`, `bookable`, `isBrandedFareSearch`, `avlSrc` (`#ecf000` color code), `isComboFare`, `validatingCarrierCode`. Segment keys include `segmentCodeRef`, `departureTime`, `arrivalTime`, `operatingCarrier*`, `cabinClass`, `rbd`, `aircraftModel`, `flightNumber`, `fareBasisCode`, `passengerBaggages`, `brandedFareCategory`. GDS/supplier sources seen: **Sabre, Travelport SOAP, Travelport REST, US-Bangla, Air Astra, NovoAir** (17 suppliers total). Full dump: `raw/search-response-sse.txt` (3.3 MB), parsed shape: `data/api-endpoints.json`.

**Third-party telemetry:** GTM, GA4, Google Ads, Meta pixel, Clarity, Firebase Remote Config/FIS, Google Calendar holidays (date-picker holidays), `web.routing.firsttrip.com/sdk/.../events.js`. Meta events `ViewContent`, `PageView`, `SubscribedButtonClick`.

---

## 8. Content inventory (`data/*.json`)

- **`data/airlines.json`** — 16 homepage partner airlines with IATA codes and `/airline/...` slugs (US-Bangla BS, Air Astra 2A, Novo Air VQ, Biman BG, Qatar QR, Emirates EK, Singapore SQ, Malaysia MH, Turkish TK, Air India AI, Cathay CX, IndiGo 6E, Air Arabia G9, SriLankan UL, China Southern CZ, Etihad EY); 4 carriers seen in DAC–CXB results with per-carrier flight counts and min fares; 9 business-class carriers.
- **`data/routes.json`** — 7 domestic + 9 international routes featured on home, 7 more only in the sitemap (24 total), the URL pattern, the full route-page section list, and the DAC–CXB stats (cheapest one-way ৳6,149; round trip ৳12,298; 310 km; 1 h 5 m; peak December, off-season June).
- **`data/offers.json`** — 12 hot-deal campaign cards (EBL × Firsttrip International, EBL Super Saver, Citytouch, GP Star, Banglalink Orange Club, Elite Benefits, 70 % off domestic hotels, Online EMI, international student fares, Balaka Executive Lounge, EBL SkyLounge, Refund Protection), 3 tabs, 4 holiday packages with from-prices (Male 13,500 / Kuala Lumpur 11,999 / Bangkok 9,000 / Singapore 18,900), ad slots, app promo copy, hero copy, and the **exact Student Fare rules text**.
- **`data/auth.json`** — both auth pages' fields, labels, placeholders, buttons, social providers, links, validation attributes and quirks.
- **`data/design.json`** — full token palette, typography, radii, logo assets, motifs.
- **`data/search-results.json`** — URL pattern, defaults, fare strip, timer, count, sorts, filters, card anatomy, fare-family modal, gate.
- **`data/api-endpoints.json`** — hosts, handshake, every endpoint with bodies, response shape, pricing mechanics, third parties.

**Trust / licence content (verbatim):** MoCAT Certificate No: **0013925**; IATA Certificate No: **42343383**; DBID License No: **815634356**; badges IATA ("Authorized by"), Basis ("Verified by"), ECAB, DBID, PCI; "© 2026 Firsttrip Limited, a sister concern of US-Bangla Airlines"; tagline **"A Concern of US-Bangla Airlines"** under the logo; About page: *"one of the fastest-growing Online Travel Agencies (OTAs) in Bangladesh and a proud sister concern of US-Bangla Airlines … tagline 'Seamless Travelling' … since our rapid growth began in 2022"*; contact ask@firsttrip.com / 09613131415; Banani address.

**Payments:** card networks Mastercard/Visa/Amex, bank DBBL, MFS bKash/Nagad/Upay; policy text: "cash, cheque, card, and mobile finance"; EMI with 17 banks (AB Bank, Bank Asia, Brac, City, DBBL, EBL, Islami, Lanka Bangla, Meghna, MTB, NRB, One, Prime, SCB, SEBL, UCB, +) at 3–36 month tenures (e.g. EBL 12 M 6.50 %), gateway charge ~1.5 % — worked example in `/emi-policy`.

**App:** "Your Ultimate Travel App" — iOS App Store ID 6462388200, Android `com.firsttrip.user`, deep-link scheme `firsttrip://`, "Download app", "*T&C Apply".

---

## 9. Borrow-worthy patterns / weaknesses to beat

**Borrow-worthy (re-implement, don't copy):**
1. **Fare calendar inside the date picker** (per-day lowest fare + disabled past days) and the results **date-pair fare strip** ("17–21 Jan BDT 9,698") — low-cost rebooking alternatives, high conversion value.
2. **Fare-hold timer** ("We are holding your fare for 29:50") with a progress bar — creates urgency honestly if it's real.
3. **Branded-fare comparison modal** with Onward/Return tabs, per-direction subtotal, baggage/refund/miles matrix — clear airline fare-family ladder (Lite/Saver/Value). Ours could show the same data with a calmer layout.
4. **Route landing-page template** (destination blurb, per-airline cheapest, weekly schedule table with day letters, baggage table, monthly price comparison, weather widget, "about the airport") — a strong SEO/answer-engine asset that most BD OTAs do poorly. Uddol could make it editorial and sourced.
5. **Transparent trust band**: licence numbers as text (MoCAT/IATA/DBID) plus badge marks — copyable pattern (with our own numbers when we have them).
6. **Sister-airline lockup** ("A Concern of US-Bangla Airlines") — the parent relationship is legible in 1 second.
7. Coupon pill printed on the card + struck price (see caveat below).
8. 5-in-1 search tabs and the compact "Modify" bar on results.

**Weaknesses / gaps to beat:**
- **Soft-404 everywhere**: unknown URLs (`/login`, `/nonsense`) return 200 with the homepage; `/login`, `/register`, `/auth/login` are not real routes (auth is `/signin`, `/signup`). Bad for SEO and confusing.
- **Sign-in first paint is empty**: the email input only appears after clicking an un-semantic `<div>` pill; no labels (`Email*` only appears after), no forgot-password, no visible validation.
- **Signup has no `required`/`minlength` attributes**, and asks for mobile without saying it's mandatory; OTP-first with no password explanation; no password manager hints (`autocomplete` unset).
- **Discount theatre**: strike-through price is the pre-coupon total and the "real" price depends on an auto-applied 15 % coupon with a cap; two overlapping discounts (static + dynamic) in the payload. Confusing and trust-eroding.
- **Hold timer is applied to a search page** (starts before any fare is chosen), which reads as manufactured scarcity.
- Frustrating microcopy: no tooltip on "Regular Fare", Student Fare tooltip hidden on mobile, typo ("else the passenger…" lowercase), "complementary" for "complimentary", "Accural" for "Accrual", "1 Traveler" vs "Traveller", "Signin" in the gate.
- **Broken state**: `Select` on a card does nothing until a fare has been picked via the modal; the modal's CTA opens an unexpected **new tab**.
- Dense results page: 8 filter groups (incl. per-airport time buckets and per-direction baggage), 4 sorts, 4 airline pills, and a 469-flight scroll — no "best value" explanation.
- Mobile: filter drawer, no Student Fare tooltip, article-style hero video heavy on mobile.
- Content is campaign-driven (bank/telco offers) rather than user-benefit-driven; ads (Walton Lift, Foodi) appear in the hot-deals carousel.
- No visible "forgot password", no social-account linking info, no price-per-passenger type breakdown (child/infant) in the UI despite API support.

---

## 10. Do-not-copy list + evidence index

**Do not copy:** the Firsttrip name, "Firsttrip.com" wordmark and red ribbon loop, the "A Concern of US-Bangla Airlines" lockup, the US-Bangla name/identity, the exact palette pairing (#D93C29 on #F9EFF0), the ticket-stub notch/perforation card component, the hero video and its "Create A New Story With Every Trip" line, the illustration set on auth pages, "Seamless Travelling", the Student Fare rules sentence, the "We are holding your fare" copy, "More fare options available for your trip", the button/icon SVG paths, the blog campaign copy, bank campaign names (EBL Super Saver, Citytouch / EBL SkyLounge, GP Star, Banglalink Orange Club), and any screenshot or image asset. Also do not copy the fake-discount pricing structure.

**Evidence index**

| Path | Contents |
|---|---|
| `screens/01-home-desktop-1440.png` | homepage, 1440×900 |
| `screens/02-home-student-fare-tooltip-1440.png` | Student Fare tooltip open |
| `screens/03-home-mobile-390.png` | homepage mobile |
| `screens/04-search-fare-calendar-1440.png` | date picker with Jan–Feb 2027, "Fare subject to change" |
| `screens/05-results-desktop-1440.png` | results, DAC–CXB, 20 Jan 2027 |
| `screens/06-results-fare-modal-1440.png` | Economy Lite/Saver/Value modal |
| `screens/07-booking-signin-gate-1440.png` | `/flight-booking` new tab + Sign In modal over blurred booking page |
| `screens/08-signin-desktop-1440.png`, `09-signup-desktop-1440.png` | auth pages desktop (illustration + card) |
| `screens/10-results-mobile-390.png` | results mobile |
| `screens/11-signup-mobile-390.png` | signup mobile |
| `screens/12-home-mobile-menu-390.png` | mobile menu sheet |
| `data/design.json` | palette, typography, radii, logo, motifs |
| `data/airlines.json`, `data/routes.json`, `data/offers.json`, `data/auth.json` | structured inventories |
| `data/search-results.json`, `data/api-endpoints.json` | funnel + API shapes (redacted) |
| `raw/home.html`, `raw/*.css` | static HTML and 4 CSS bundles (tokens) |
| `raw/home-probe.json`, `raw/home-sections.json`, `raw/results-probe.json`, `raw/fare-modal-structure.json`, `raw/auth-pages.json`, `raw/search-attempts.json` | DOM probes |
| `raw/search-response-sse.txt` (3.3 MB), `raw/search-response-parsed.json` | full `POST /Search` SSE response (public data, no PII) |
| `raw/net-*.json` | network logs (redacted, no tokens) |
| `scripts/01_home.js` … `16_save_search_response.js` | Playwright scripts used (reproducible) |
