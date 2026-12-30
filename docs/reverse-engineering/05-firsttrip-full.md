# Firsttrip — live end-to-end functional review (2026-12-30)

## Scope & method

Anonymous, read-only re-run of `https://firsttrip.com/` on 2026-12-30 (Asia/Dhaka) to verify `docs/research/05-firsttrip/report.md`. Playwright (`playwright-core` + `/usr/sbin/chromium`, headless) at 1440×900 plus one 390×844 pass; no login, signup, OTP request, personal data, payment or contact submit. About 24 page loads. `curl` only for status probes. Prior findings still hold (stack, endpoints, gate, auth quirks, 8 filter groups, coupon display, soft 404s); live changes are marked **[changed]**, additions **[new]**.

## Functional spec (home, widget, results, booking entry, auth surfaces, static pages)

### Home

- Hero video, "Create A New Story With Every Trip" / "Flight, Hotel, Holiday, Visa & Umrah at your fingertips". The five service tabs are navigation, not in-place swaps: they load `/hotel`, `/holiday`, `/visa`, `/umrah`; `/flight` renders the same page as `/`. **[changed]**
- Flight card: One Way / Round Trip (default) / Multi City; From "Dhaka DAC, Hazrat Shahjalal International Airport" → To "Cox's Bazar CXB"; Departure **1 Jan 2027**, Return **4 Jan 2027** **[changed: today+2 / +5]**; swap; "Traveller, Class / 1 Traveller / Economy" popover; "Regular Fare" (selected) / "Student Fare" with the long student-rule tooltip (typo "else the passenger…" still there); red Search.
- **[new]** Multi City is visible but inert: clicking left the round-trip Return field, added no leg editor, and Search submitted `type=1` anyway, with no message. Submitting with the origin emptied shows "Field is required" and stays put; clearing the visible input while state keeps DAC still submits, so validation reads state.
- Sections: hidden "Internet disconnected" fallback; hot deals (All/Flight/Hotel, 12 cards → `/blog/<slug>`); four holiday packages (Male 13,500; KL 11,999; Bangkok 9,000; Singapore 18,900); 16 airline partners; app promo; 7 domestic + 9 international top routes; CTA; licence band (MoCAT 0013925, IATA 42343383, DBID 815634356), Banani contact, payment logos, social links.
- **[changed]** Vertical pages have widgets: `/hotel` (Destination "City, Destination, Hotel"; Check-in 31 Dec, "1 Night"; Check-out 1 Jan; "1 Room, 2 Adults, 0 Child"); `/holiday` ("Pick a Country", 9; "Need a customised holiday? Request Now"); `/visa` ("Pick a Country", 30); `/umrah` (Package Duration, With/Without Flight and Tags filters; one "Umrah Package", Mecca, 7N/8D, BDT 90,000).
- Mobile home: hamburger, logo lockup, Sign In/Sign Up, full card, headset FAB. **[changed]** No fixed four-icon bottom tab bar in this pass; menu sheet still opens.

### Search → results

- Submitted URL: `/flights?type=1&departure_id=DAC&arrival_id=CXB&outbound_date=2027-01-20&return_date=2027-01-24&adults=1&travel_class=1&fare_type=1`. One way = `type=2` with empty `return_date`.
- Header: compact widget with "Modify Search", 7 date-pair tiles, "Pricing Table", count, timer. For 20–24 Jan the tiles are 17–21 Jan … 23–27 Jan, all BDT 9,698 except 21–25 Jan BDT 10,198; for 1–4 Jan the two earliest pairs show "View Prices" instead of a fare. Count "Showing 469 Flights & 4 Airlines" (452 on 1 Jan); "Time Remaining 29:43"; mobile "We are holding your fare for 29:47".
- Filters (8 groups, live values): Price Range ৳8,731–৳21,598; Stops (Non-stop, 1 Stop); Airlines (US-Bangla ৳8,731, Air Astra ৳8,731, Novo Air ৳10,207, Biman ৳11,084); Flight Schedules for Departure Dhaka **and** Departure Cox's Bazar with Anytime + four buckets (00–06, 06–12, 12–18, 18–24); Baggage Policy DAC–CXB and CXB–DAC, 20 KG; Refundability; Layover Time (0 hrs, 15+ hrs); Aircraft (ATR 72, ATR 72 - 600, ATR725, Boeing 737-800, DH8). **[new]** Rows are non-native divs (no checkbox inputs); a scripted click on "Non-stop" left the count at 469, so filter efficacy is unverified.
- Sorts: Cheapest ৳8,731 · Combo Flight · Fastest 1h 50m · Earliest 07:10. Fastest reordered (08:50/55m first), Combo showed US-Bangla combos, **Earliest did not move the 07:10 card to first**; URL/count never change (client-side). 10 cards rendered; airline strip BS (320), 2A (320), VQ (25), BG (24).
- Card: "Partially Refundable", "9 seat(s) left", US-Bangla, 20 Jan, 08:50 DAC → 55m Non-stop → 09:45 CXB, return leg 10:35–11:30, "Recommended"; stub FTEBLDOM12, BDT 8,731 struck 9,698, Economy, 1 Traveler, View Details / View Prices / Select. Combo variant "Combo Flight / Separate Tickets", FTDOMCOMBO 8,925 struck 9,698.
- View Prices opens a 1,140×792 overlay (no `role=dialog`): "More fare options available for your trip.", Onward/Return tabs, US-Bangla, "Wed, 20 Jan 27", 08:50–09:45. **[changed]** Four families now: Economy Lite 4,849, Saver 6,349, Value 9,000, **Economy Flex 12,050**. Each: 7.0 kg cabin + 20 kg check-in, refund/reissue with fee, "complementary meal", non-smoking, Sky Star Miles 25/50/75/100%. Footer per-direction summaries; Subtotal 8,731 struck 9,698; Continue.
- Continue opens a **new tab** `/flight-booking?flightId=B2C_Url_<uuid>&travel_class=1`; anonymous sees a sign-in panel over the booking page. **[changed]** The page behind is a 4-step stepper — **1. Traveller Info · 2. Add-ons · 3. Payment Info · 4. Preview** — with "Traveller 1 / Adult / Primary Traveller", "Add traveler details faster — Upload Passport … Or enter traveler details manually", and Personal Info (Mr./Mrs./Ms., Given Name*, Surname*, DOB*, nationality select). Gate: Email* and Mobile Number (+880 phone) side by side, "Sign In with Password", "Send OTP", "Or Sign In with" (icon buttons), "Don't have an account? Sign up!", Back.

### Auth surfaces

- `/signin`: still no inputs on first paint. "Email Address" / "Mobile Number" pills; social icon buttons (Google, Facebook, Apple), no text labels.
- Email pill → `auth_email-input` (ph "write your email"; no autocomplete/required). Empty Send OTP or "Sign In with Password" → "Please enter a valid email address", `aria-invalid=true`, no network, no password field. The password view behind a valid email was not opened.
- **[changed]** Mobile pill now renders: `+880` chip + `phoneNo` (type=number, ph `xxxx-xxxxxxx`, `auth_phone-input`); empty Send OTP → "Please enter a phone number".
- **[new]** No "Forgot password" in either branch; `/forgot-password`, `/reset-password`, `/forgot` return the homepage (soft 404).
- `/signup`: Email* (`youremail@email.com`) + Mobile Number `+880` `phoneNo`, Send OTP, social icons, "Already have an account? Sign in", legal line with Terms & Privacy links. No password, name, company or terms checkbox. Empty Send OTP flags only email: "The field cannot be empty"; no API call.
- Account: `/profile`, `/profile/my-bookings`, `/profile/support` all 307 → `/signin?callbackUrl=…`.

### Static pages

- `/faq`: FAQ, groups Flight, Payment query, Baggage, Refund, Re-issue, Transit; 11 accordions, answers not expanded.
- `/firsttrip-offers`: "Promotions", tabs All Offers/Flight/Hotel, 12 cards, "Details" → `/blog/<slug>`.
- `/flight-routes`: 23 route links (`/flight-routes/dhaka-to-<dest>-air-ticket-price`, incl. Bali, Sri Lanka, China, Nepal, Maldives, Thailand slugs).
- Route page (Dhaka–Cox's Bazar): title "Dhaka to Cox's Bazar Flight Price from ৳6,049"; embedded search; "starts at ৳6,049" (Biman 6,049; the other three 6,149); schedule table with weekly day letters and Search buttons; baggage table; monthly price table; real-time table; weather widget; FAQ accordion; other routes.
- `/about-us`, `/apps`, `/business-class`, `/ft-club`, `/media-center` render with unique titles; `/terms-conditions`, `/privacy-policy`, `/emi-policy` return 200 but keep the generic homepage `<title>`. `/login`, `/register`, unknown paths → 200 homepage.

## Network/API observations

- Browser calls `https://b2c-api.firsttrip.com` directly (CORS `*`) and `https://firsttrip.com/api/auth/session` (200 JSON).
- **[unchanged]** First request to an endpoint returns 401 `text/plain {"error_msg":"invalid attempt to access"}` with `cf-ray-status-id-tn`, then the client retries and gets 200. Seen on GeneralPurpose, tour-web, visa-web and hotel-web calls; plain HTTP clients cannot reproduce → no scraping.
- Home calls: `GetAllActiveAdvertisements`, `GetCommonDashboardAPI?PlatformTypeId=1`, `AirportsLastUpdateDate`, `GetAllAirportsForFrontEnd`, `tour-home-page/popular-destinations`, `location/country/search`, `visa-country/search`, `config/property_search`, and `POST hotel-search` (Meilisearch-style body).
- Search: `POST /flight/api/v1/Search` → 200 `text/event-stream; ver=1`, body `{"tripTypeId":2,"routes":[{"origin":"DAC","destination":"CXB","departureDate":"2027-01-01"},{"origin":"CXB","destination":"DAC","departureDate":"2027-01-04"}],"adults":1,"childs":0,"infants":0,"cabinClass":1,"preferredCarriers":[],"prohibitedCarriers":[],"childrenAges":[],"promoCode":"","fareType":1,"specialFareType":null,"isComboFare":true}`. **[new]** Called twice per results load. Student uses `fareType:2`.
- `TravelAlert` → 202; `GetUrlData` once with `data=undefined&uid=undefined&searchDate=…` **[new, apparent client bug]**, later with gzip+base64 data to mint `flightId`; `CalendarFare/search` → 200 (DAC–CXB, tripType 2, departureDate 2027-01-01, startDate 2027-01-01, endDate 2027-03-31); `BrandedFare` → 200 when the overlay opens.
- **[new]** Student fare for DAC–CXB: "Student Fare is not allowed in Domestic Flights", no cards or count.
- Sort/filter state is not in the URL; only search inputs are.

## Uddol comparison (file refs)

| Firsttrip live | Uddol today | Gap |
|---|---|---|
| Tabs → real `/hotel`, `/holiday`, `/visa`, `/umrah` pages with widgets and a package list | 5 nav links; `/stays`, `/holidays`, `/visa` are `vertical-placeholder.tsx` ("Soon") | Vertical search/listing UI and data |
| Multi City visible, silently submits round trip | Multi city blocked with "coming soon" (`search-widget.tsx:160-164`) | Uddol's explicit block is better than a silent no-op |
| 4 sorts incl. Combo; fare calendar + 7 date-pair tiles; 8 filter groups (price range, per-airport time buckets, per-direction baggage, layover, aircraft); seats-left, coupon/strike, hold timer | 3 sorts (`flight-results.tsx:53-58`); filters Stops/Departure time/Airlines/Refundable (`filter-panel.tsx:118-182`); sample banner, no calendar/seats/coupon/timer | Filter/sort facets, calendar-fare endpoint, timer policy, coupon model |
| Branded fares: 4 families per direction (baggage, refund/reissue, meal, miles), separate `BrandedFare` call | one `fareName`/`baggageKg`/`refundable` per itinerary (`backend/app/catalog.py:625-636`) | Family ladder in response or branded-fare endpoint |
| Booking gate + 4-step stepper, passport upload, titles, nationality | preview only: one passenger + disabled "Continue to payment" (`booking-view.tsx:223-312`) | Stepper, passenger/contact schemas, add-ons, payment, auth gate |
| `/signin` email **and** mobile, password/OTP choice, social icons | mock login, no social, no phone | OTP login, mobile identity, optional social |
| `/signup` OTP-first: email + mobile only | agency/individual, name, email, mobile, password+confirm, OTP, company/licence/NID/passport/address (`signup-form.tsx:711-1061`) | Different model; Uddol's KYC richer. Add consumer OTP path only if wanted |
| `/profile/*` 307 → signin; no forgot-password route | `/account` session-only; disabled forgot-password page exists | Bookings lookup API + guard; keep forgot page |
| 23 route pages, 12 offers → blog, FAQ 6 groups, business-class, ft-club, apps, media-center, EMI tables | placeholder `/offers`, `/faq`, `/about`, `/contact`, `/terms`, `/privacy`; no route pages/blog | Route templates, offer detail, loyalty, EMI, FAQ depth |
| Licence trust band, 17-bank EMI, real support contact | placeholder legal/contact (PH-01, PH-03 open) | Real copy before live signup |

Firsttrip header has 8 items (adds Promotions, Business Class, FT Club) vs Uddol's 5.

## FastAPI implications

1. **Search request**: add `fareType` (`regular|student`), `specialFareType`, `promoCode`, `preferredCarriers[]`, `prohibitedCarriers[]`, `childrenAges[]` and a `routes[]`/legs list for future multi-city. Current `flight_search` accepts only from/to/depart/return/tripType/adults/children/infants/cabin (`backend/app/routers/catalog.py:35-45`); keep `tripType=2` one-way with empty return.
2. **Search response**: per-itinerary fare families (name, price, cabin/check-in baggage, refund/reissue flags and fees, meal, miles), `seatsLeft`, `bookable`, coupon codes and struck price, `uniqueTransId`/segment refs; plus filter facets (airlines with counts and min fare, stops, min/max price, aircraft, baggage, layover) so the client does not derive 8 groups itself. The mock stores one fare per itinerary (`catalog.py:625-636`); extend to four families with per-direction subtotal and `fareBreakdown`.
3. **New endpoints**: `POST /api/flights/calendar-fare` (origin, destination, tripType, startDate, endDate, departureDate → per-day minimum), `POST /api/flights/branded-fare` (itinerary token + segment refs), `POST /api/flights/travel-alert`, and an opaque search/quote token endpoint with TTL (replacing `SetUrlData`; Uddol keeps selection only in `sessionStorage`, no token or expiry). Return a real `expiresAt` for the hold timer.
4. **Catalog data**: extend 26 airports / 20 airlines (`/api/catalog/airports`, `/airlines`) for quick strips and aircraft/airline filters; add destination-country lookup for route pages.
5. **Booking**: schemas for travellers (title incl. `MR|MRS|MS`, given/surname, DOB, nationality ISO list, passport + expiry, frequent-flyer), contact (email, phone +880 normalisation), add-ons, preview and payment-init; server-owned booking token/session; idempotent create + retrieve (`booking-view.tsx` is preview only).
6. **Auth**: Firsttrip is OTP-first passwordless (email or mobile) for signup, OTP-or-password for signin. Add `POST /api/auth/otp/request` (email/phone), verify, `GET /api/auth/me`, `GET /api/bookings` and `/api/bookings/{id}`. Uddol has register/verify-otp and mock login; add OTP login, mobile channel, booking lookup; keep password/forgot as an advantage.
7. **Student-fare rule**: reject or message `fareType=student` on domestic routes ("Student Fare is not allowed in Domestic Flights"); no such concept exists today.
8. **Coupons**: auto-discounts (`FTEBLDOM12` 15% capped, `FT2ADOM`) and struck prices are Firsttrip-specific; add validation/cap/expiry only if Uddol adopts promo codes.
9. **Mock/tests**: mirror new DTOs in `mock_provider.py`/`catalog.py`, add fixtures for calendar/branded-fare/booking, update backend tests and `e2e/support/mock-api.ts` (currently from/to/return/cabin only).

## Evidence, limits & open questions

**Limits.** No login, signup, OTP send, personal data, payment or contact submit. Booking behind the modal read only at the top (4-step labels, Traveller 1, nationality select) — Add-ons, Payment and Preview unseen. "Pricing Table" unopened; FAQ answers collapsed; terms/privacy/EMI text unread. One filter click and one Earliest run are inconclusive (div controls, no URL state). Social OAuth not exercised; mobile checked on home/results only.

**Open questions.** (a) Is Multi City deliberately disabled or broken? (b) Is Earliest a no-op, or asc/desc toggle? (c) Are filters client-side only or re-posted to `/Search`? (d) Is the 29:5x timer a real server hold? (e) Does Student Fare return results internationally? (f) Do email and mobile sign-in share one account? (g) Is Economy Flex seasonal or permanent?

**Evidence map.** `raw/`: 11 JSON probes (`home`, `widget`, `verticals`, `results`×3, `auth`×2, `static-pages`, `widget-validation`, `student-mobile`). `shots/`: 19 JPEGs (`01-home-1440`, `02-tab-*`, `02-travellers-popover`, `02-home-multicity`, `03-*`, `04-results-1440`, `05-fare-modal`, `06-booking-gate`, `07-signin`, `07-signup`, `07-signup-empty-submit`, `09-route-page`, `09-offers`, `11-multicity`, `12-student`, `12-mobile-home`, `12-mobile-results`). `scripts/` `01_home`…`12_student_mobile` match the raws.
