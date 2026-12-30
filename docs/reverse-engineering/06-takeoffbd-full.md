# TakeoffBD (takeoffbd.com) — live functional reverse-engineering

Live pass: 2026-12-30, 22:15–22:40 +06. Re-verifies and extends `docs/research/06-takeoffbd/report.md` (2026-12-29); cross-site reference `docs/research/05-firsttrip/report.md`.

## Scope & method

- Anonymous only: no signup, login, OTP request, passenger data, booking, payment, or contact submission. One public UI search (DAC → CXB round trip, 1–4 Jan 2027, 1 adult, Economy, Regular Fare) plus two direct results loads; auth pages received only empty/invalid-string validation.
- Playwright (node, `playwright-core`, `/usr/sbin/chromium`, headless) at 1440×900 and 390×844; static pages via curl/urllib. ~14 browser page loads (budget 25).
- Artifacts: `docs/reverse-engineering/06-takeoffbd/{scripts,data,shots}` — 8 scripts, 13 JSON probes, 18 JPEGs. Prior-report facts are marked "prior".

## Functional spec (home, widget, results, booking entry, auth surfaces, static pages)

### Home (`/`, title "Takeoff | Flights")
Sticky navy header (Flight, Promotions, Business Class, Sign In, Sign Up), full-bleed hero with H1 "It's Time to Take Off" / "Explore The World", white search card, footer (MoCAT 0000972 · IATA 42310273 · DBID 476189542, contact, five policy links, pay badges, "© 2025"). Only one content section besides the widget: **"Save Big with Limited-Time Travel Offers"** — 8 image cards linking to `/blog/<slug>` (duplicated to 16 slides), tabs "All" + 10 carrier tabs (US Bangla, Air Astra, …, Cathay). Dashboard: `topAirlines[10]`, `hotDeals[8]`, `serviceList[4]` (Flight featured; Hotel, Holiday, Visa), one hero banner (29-Dec-2026); `holidayPackage`, `specialOffers`, `promotionalBanner` empty. No service tabs, popular routes, packages, or trust strip. Mobile: hamburger, Sign In/Up, hot-deals; hero headline hidden (prior) and no working bottom nav (prior).

### Search widget
| Part | Observed |
|---|---|
| Trip type | **One Way / Round Trip (default) / Multi City**. One Way replaces return with "Bigger savings on return flight". Multi City adds a second leg row ("From Cox's Bazar CXB … To … Departure Pick a date") + **Add City**; no leg validation seen. |
| Airports | From/To comboboxes prefilled **DAC / CXB** with city + airport + IATA; typing "DAC" offered Dhaka (Hazrat Shahjalal) and Dazhou (Dachuan, DAX). 8,515 airports fetched on load (865 KB); swap; empty From + Search → **"Field is required"**, no navigation. |
| Dates | "1 Jan, 2027 Friday" / "4 Jan, 2027 Monday" (today+2/+5); react-datepicker; BD holiday names from Google Calendar `en.BD` (prior). |
| Travellers & class | "1 Traveller, Economy" popover: Adult 12+, Children 2–<12, Infants <2; **Booking Class**: Economy/Premium Economy, Premium Economy, First/Business, Business, First Class. |
| Fare type | **Regular Fare / Student Fare**. Student rule on `/flight`: *"Only students above 12 years of age are eligible for special fares and/or additional baggage allowances. Carrying valid student ID cards and student visas (where applicable) is mandatory. else the passenger may be denied boarding or asked to pay for extra baggage."* Our label click did not visibly toggle state. |
| Search | Navigates to `/flights?type&departure_id&arrival_id&outbound_date&return_date&adults&travel_class&fare_type`; no child/infant counts in URL. |

### Results (`/flights`)
- Round-trip URL: `/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-01&return_date=2027-01-04&adults=1&travel_class=1&fare_type=1` (`type=1` round trip, `type=2` one-way per prior; `travel_class=1` Economy; `fare_type=1` Regular).
- Fresh run: **"Showing 200 Flights & 2 Airlines"**, 10 cards mounted, prev/next; airline strip **BS (100) ৳9,054 · 2A (100) ৳10,198**; sorts **Cheapest ৳9,054 · Fastest 1h 50m · Earliest 07:10 · More Sorts** (Early/Late Departure/Arrival, prior). Hold timer "Time Remaining 29:59" + progress bar; Modify Search; fare tabs.
- Left rail: departure/return date switchers; **Price Range ৳9,054–৳13,898**; Stops (Non-stop); Airlines with min price; Flight Schedules (Departure/Arrival × Dhaka/Cox's Bazar × 00:00–05:59/06:00–11:59/12:00–17:59/18:00–23:59); Baggage Policy 20 KG; Refundability "Partially Refundable"; Layover Time 0 hrs/15+ hrs; Aircraft ATR 72, ATR 72-600, Boeing 737-800.
- Ticket-stub cards: Partially Refundable, "9 seat(s) left", airline/logo, outbound 1 Jan 16:10 DAC → 17:15 CXB (1h 5m, Non-stop), return 4 Jan 10:35 CXB → 11:30 DAC (55m), coupon `TOTINTBS`, **BDT 9,054** with struck BDT 9,698, Economy, 1 Traveler, View Details / View Prices / Select. Card **Select** called `SetUrlData` but URL stayed.
- **View Prices** → loader → modal "More fare options available for your trip." Onward/Return tabs, "US Bangla Airlines · Fri, 01 Jan 27 · 16:10–17:15", **Economy Lite 4,849 (Selected), Economy Saver 6,349, Economy Value 9,000, Economy Flex 12,050**. All list identical 7 kg cabin + 20 kg check-in, "Refund/Reissue Allowed with Fee", "Get complementary meal", non-smoking, 0/50/75/100% Sky Star Miles (typos kept). Footer: Onward + Return 4,849 each, **Subtotal BDT 9,054 (struck 9,698)**, Continue.
- **Continue → new tab** `/flight-booking?flightId=B2C_Url_<uuid>&travel_class=1` (`SetUrlData` → `{key:"B2C_Url_…"}`); prior pass never reached this. Reliability: two direct results loads left Search at **401 only** and stuck on the filter skeleton >14 s; a later retry worked.

### Booking entry (without login)
- `/flight-booking` opens in a new tab with a centered **Sign In modal** (Email* "write your email", Sign In with Password, Send OTP, Google + Apple icons, Sign up, Back) over a blurred form. Behind it: **"1. Traveller Info · 2. Add-ons · 3. Payment Info · 4. Preview"**; Traveller 1 (Adult, Primary): Mr./Mrs./Ms., Given Name*, Surname*, Date of Birth*, Nationality* (~200 options), Postal Code*; contact +880 Mobile*, Email Address*; Frequent Flyer Program (Optional)/Number. Right rail: "Time Remaining 29:42", Fare Summary **US Bangla Airlines · DAC⇄CXB (Round Trip) · 1 Jan – 4 Jan · Air Fare BDT 9,698**, Save & Continue. Nothing submit-ready without sign-in.
- `/flight-booking?flightId=invalid&travel_class=Y` → `/alert?details=<gzip+base64>`: **"Something went wrong! Redis server down. Brace yourself…"** + Try Again.
- `/payment`, `/profile`, `/profile/my-bookings`, `/profile/support` → **307** `/signin?callbackUrl=…`. No public PNR lookup (`/manage-booking`, `/booking-lookup`, `/my-bookings` are footer-only shells).

### Auth surfaces
- **`/signin`**: navy illustration + white card; "Sign In / Sign in to your account"; two mode buttons **Email Address** (solid), **Mobile Number**; "Or Sign In with" **Google + Apple** (no Facebook visible); "Don't have an account? Sign up!". **No input until a mode is chosen.** Email mode: Email*, "Sign In with Password", "Send OTP", Back; empty Send OTP → **"Please enter a valid email address"**, zero requests. Prior client JS documents the `/web-auth/api/v1` flow (check-user, OTP send/verify, OTP login, password login, forgot/reset, register) and the password branch with "Keep me signed in" + Forgot Password.
- **`/signup`**: "Sign up / Create an account"; Email* + Mobile Number (+880 chip); Send OTP; no name/password/company fields; Google/Apple; terms line. `not-an-email` → **"Invalid email address"**, no request. Prior: OTP → Set Password (4-rule checklist) → success.
- **`/forget-password`** direct → **"Invalid Url"** + NextAuth `csrf`/`signout`/`purge-cookies`. `/forgot-password`, `/reset-password`, `/login`, `/register` → footer-only shells.

### Static pages
`/flight` (same hero/widget + student rule); `/business-class` (own "Search Flight" widget, benefits, 10 FAQs); `/faq` (13 collapsed Qs); `/about-us` (since 2013, contact form); `/takeoff-offers` (SSR "Promotions" only); `/apps`; `/terms-conditions` (~94k chars), `/privacy-policy`, `/refund-policy` (EN/BN), `/rescheduling-policy`, `/emi-policy`; `/blog/<slug>` (e.g. Ethiopian 140+ destinations); `/hotel` and `/holiday` render the flight hero+widget; `/visa` flight hero; `/umrah` → "Sorry! We did not find any suitable option for your search". Sitemap: 8 URLs (no `/flights`, `/signin`, `/profile`); robots keeps legacy disallows.

## Network/API observations

- Hosts: `b2c-api.takeoffbd.com/flight/api/v1`, `…/web-auth/api/v1`, `cdn.takeoffbd.com`, `livechat.takeoffbd.com`, NextAuth `/api/auth/*`, Google Calendar (`en.BD#holiday`, 71 KB), Sentry/Cloudflare RUM. Requests send `platformtypeid: 1`.
- **Handshake**: first anonymous call → `401 {"error_msg":"invalid attempt to access"}`; client retries with `sxsrf` (prior) and gets 200. Racy (see results failures); vendor-specific, do not copy.
- Calls: `GET /GeneralPurpose/AirportsLastUpdateDate` (2026-04-07); `GetCommonDashboardAPI?PlatformTypeId=1`; `GetAllAirportsForFrontEnd` (8,515 airports, 865,024 B); `POST /Search`; `POST /BrandedFare`; `GET /GeneralPurpose/SetUrlData?data=<gzip+base64>&uid&searchDate` → `{key:"B2C_Url_<uuid>"}`; `GET /GetUrlData?key`; `GET /api/auth/session`.
- `POST /Search` body (prior): `{tripTypeId:1|2, routes:[{origin,destination,departureDate}], adults, childs, infants, cabinClass:1, preferredCarriers:[], prohibitedCarriers:[], childrenAges:[], promoCode:"", fareType:1, isComboFare:false}`. Response is SSE text: today **2 `data:` events, 1,152,766 B** (one-way prior 86.7 KB) with `airSearchResponseWithFilters{airSearchResponses, airlineFilters, minMaxPrice, stops, totalFlights, currency, totalSuppliers}`; flights carry `uniqueTransID`, `itemCodeRef`, `searchDuration:1800.0`, coupon/total price, `bookable`, `refundable`, `isBrandedFareSearch`.
- `POST /BrandedFare` `{itemCodeRef, uniqueTransID, segmentCodeRefs[]}` → `brandedFareLevel:"DirectionWise"`, `tripWiseBrandedFare[]`.

## Uddol comparison (file refs)

| Capability | TakeoffBD (live) | FirstTrip (prior) | Uddol today |
|---|---|---|---|
| Home | Hero + widget + hot-deals + footer | Adds 5-service tabs, fare calendar, holiday packages, route/airline hubs, FT Club | `src/app/(site)/page.tsx`: hero+widget+trust strip+4 destination cards+sample offers+airline strip |
| Widget | Trip types incl. multi-city row, Regular/Student, 5 classes, holiday dates | Same + fare calendar, promo fares | `src/components/search/search-widget.tsx`, `src/lib/search-query.ts`: trip types (multi-city blocked), DAC→CXB, combobox, 330-day dates, pax popover; **no fare type/student rule** |
| Results | 200 flights/2 airlines; 11 filter groups incl. price slider, date switchers, baggage, layover, aircraft; 7 sorts; coupon/strike/seats-left/30-min hold; branded-fare modal (4 families) | 469/4 airlines; fare-date strip; Combo Flight sort; 3 fare families | `src/components/flights/flight-results.tsx` (Cheapest/Fastest/Best value), `filter-panel.tsx` (stops, departure window, airline, refundable), `flight-card.tsx`; `backend/app/catalog.py` sample 10+6/12+8 itineraries with 4 families Saver/Smart/Flex/Premium Flex; no coupon/hold/seats-left/modal |
| Booking | New-tab `/flight-booking`, sign-in modal gate, 4 steps (Traveller/Add-ons/Payment/Preview), passenger+contact+FFP, "Save & Continue" | New-tab gate, Traveller/Contact/Summary | `src/app/(site)/flights/book/page.tsx`, `src/components/flights/booking-view.tsx`: preview only, no auth gate, one lead passenger, payment disabled |
| Auth | OTP-first signup (email/phone) → password; email/phone + password or OTP; Google/Apple; forgot password | Same + Facebook | `src/components/auth/signup-form.tsx` agency-only 16 fields; 4-digit mock OTP; `login-form.tsx` email/password; `forgot-password-form.tsx` always 501 (`backend/app/routers/auth.py`); localStorage session (`src/lib/session.ts`) |
| Account | `/profile`, `/profile/my-bookings`, `/profile/support` gated by NextAuth | Same | `/account` local-session preview (`src/app/(site)/account/page.tsx`); no bookings |
| Static/SEO | FAQ 13, about, 5 policies, apps, offers shell, 8 blog posts, sitemap 8 URLs | 53 sitemap URLs, 24 route pages, 16 airline hubs, external blog | about/contact/faq/terms/privacy + `stays`/`holidays`/`visa` placeholders; no offers/blog/business-class/apps/refund/reschedule/EMI |
| API | SSE Search, BrandedFare, SetUrlData/GetUrlData, auth API, 8,515 airports | Same platform, 17 suppliers, 3.28 MB SSE | `backend/app/routers/catalog.py`+`auth.py`: register/verify proxied to `api.flybookingbd.com`; mock login; forgot 501; deterministic `/api/flights/search` (`sampleData:true`); 26 airports/20 airlines |

**Gaps in Uddol vs Takeoff:** student/regular fare; multi-city leg editor; holiday datepicker/fare calendar; price slider, arrival windows, baggage/layover/aircraft filters, date switchers, more sorts; coupon/strike, seats-left, 30-min hold; branded-fare modal; booking auth gate and passenger/add-ons/payment/preview steps; OTP-first signup/login, phone auth, social OAuth, forgot/reset; profile + bookings/support; promotions/blog/business-class/apps/policy content. **Takeoff lacks** route/airline hubs, fare calendar, date-pair fare strip, Combo Flight and loyalty (FirstTrip has them); its `/hotel`, `/holiday`, `/visa`, `/umrah`, `/offers` are dead ends Uddol should implement or keep honest.

## FastAPI implications

1. **Search + streaming**: replace deterministic JSON with supplier-backed `POST /api/flights/search` (multi-leg routes, pax, cabin, fare type, carrier prefs) returning airlines/min-max/total/stops/currency; Takeoff streams SSE batches (100 flights/event) so FastAPI needs `StreamingResponse`, cancellation, IP limits. Keep mock data explicitly flagged.
2. **Offer/session store**: `SetUrlData`/`GetUrlData` equivalent — Redis/DB (not in-memory) search state keyed by opaque ID with 1800 s TTL; booking deep links must return 404/410 with "search again", never "Redis server down". Hard dependency for any `/flight-booking` route.
3. **Fare families API**: `POST /api/flights/branded-fares` with direction-wise families (price, baggage, meal, refund/reissue, miles, selected family). Uddol's four families are hardcoded in `catalog.py`; the client needs an API to show the modal and lock a selection into the draft.
4. **Booking draft API**: `POST /api/bookings` (traveller title/given/family/DOB/nationality/postal code, +880 mobile, email, optional FFP, fare key) → `PATCH` add-ons → `POST /payment/initiate` → `GET /preview`; server validation, hold expiry, idempotency, auth required at entry (Takeoff gates `/flight-booking` and `/payment`).
5. **Auth surface**: OTP send/verify for email **and** mobile, password login, OTP login, Google/Apple OAuth, forgot/reset token, refresh, `/api/account/bookings` + support. Current `auth.py` only proxies register/verify; login is mock-only; forgot is 501; no reset page.
6. **Content/catalog + hardening**: dashboard endpoint (banners, top airlines, hot deals, services), offers/blog/FAQ/legal, searchable+paged airport catalog beyond 26 entries (avoid 865 KB per visitor), BD holiday table, airline logos; own BFF anti-forgery (never reimplement `sxsrf`), retries for 401 handshake races, SSE/timeout handling, durable holds, envelope errors (`{status,status_code,message}`), single-worker constraint until Redis, contract tests for state expiry/fare selection/gate redirect.
7. **URL contract**: Takeoff uses `type/departure_id/arrival_id/outbound_date/return_date/adults/travel_class/fare_type`; Uddol uses `from/to/depart/tripType/return/adults/children/infants/cabin`. If shareable parity matters, support both through one adapter; Takeoff drops child/infant counts from URL.

## Evidence, limits & open questions

- Artifacts: `data/*.json` (home, dashboard, widget, widget-details, results, results-ui, booking-gate, booking-gate-06, booking-invalid, auth, results-05), `shots/*.jpg` (18: home, mobile, results, fare-modal, booking gate/invalid, signin, signup, forget-password, student-fare, multi-city, widget-validation), `scripts/01_home.js`–`07_booking_gate.js`.
- Limits: anonymous only; no account/booking created; Add-ons, Payment and Preview screens are behind sign-in; no OTP triggered; no PNR lookup exists; Student Fare toggle and "More Sorts" items partly from prior; handshake race caused two empty results loads; inventory (200 flights, prices) is live/date-specific; a11y/performance not assessed.
- Open questions: why card Select sometimes only calls `SetUrlData`; whether Student Fare submits `fare_type=2`; what Add-ons (seat/baggage/meal/insurance) and payment rails (bKash/Nagad/card/EMI) appear at steps 2–3; whether holds survive countdown expiry; whether social OAuth is actually enabled (icons only, no redirect tested); whether 200-flight results are live supplier inventory or cached/synthetic.
