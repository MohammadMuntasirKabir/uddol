# ShareTrip — results, booking funnel & auth surfaces (logged-out live pass)

## Scope & method

Live pass against `https://sharetrip.net` on **2026-12-30, 22:20–22:45 (+06)**, logged out. Goal: verify the earlier results/funnel report (`docs/research/04-sharetrip-search/report.md`), close its branded-fare/auth gaps, and compare with Uddol. Anonymous only: no account, PII, passenger data, booking/payment/contact/auth submission; no CAPTCHA attempted. On auth pages non-GET API calls were aborted (0 fired — client validation stopped empty/invalid submits).

Playwright (`playwright-core`) + `/usr/sbin/chromium`, headless, 1440×900, one browser; ~25 page loads. The 45 JS chunks linked from `/login`, `/signup` and `/flight-booking` were downloaded to read paths unreachable logged out; **bundle-only** means read in JS, not rendered.

Searches: DAC→CXB one-way **2027-02-10**; DAC→CXB→DAC **2027-02-10 → 2027-02-14**; DAC→DXB one-way **2027-02-10** and **2027-01-20**; DAC→CXB with `occupation=STUDENT`. Counts are time-stamped snapshots, not inventory.

## Functional spec (results, filters, sort, fare types, booking steps, auth surfaces)

### Search URL and results shell

URL shape: `/flight-search?adult=1&…&class=Economy&depart=2027-02-10&destination=CXB&destinationAirport=…&destinationCity=Cox%27s%20Bazar&infant=0&occupation=NOT_SELECTED&origin=DAC&originAirport=…&originCity=Dhaka&tripType=OneWay`; round trip repeats `depart` and sets `tripType=Return`. Changing only `occupation` produces a new inventory.

Loading shows skeletons, a promo carousel and a `Remaining` countdown (~29:45–29:50). Summary bar: route · trip type · date(s) · traveller · cabin · `Modify`. Results header: `N Available Flights`, `*Price Includes VAT & Tax`, airline price strip, sort tabs. Counts moved: domestic **13 → 17**; round trip **54**; DAC→DXB **121 → 251** and **226** on another date.

### Result card anatomy

Desktop card: `Best Deal`/`Preferred Deal` ribbon; route; airline; duration; departure/arrival times, dates and airports (`+1` overnight); `Non-Stop` + arrival code (or `1 Stop` + hub + layover time); partner tag (`FLYINSIDE` / `CBCINT1226`); struck price vs price; `Select`; footer chips (`Partially Refundable`, coin+points, `Pay Later`) and `View Detail`. Deal cards can sit above the true cheapest: DAC→DXB Cheapest read 34,172 while cards 1–2 were Emirates 47,408 and Qatar 40,367.

`View Detail` expands inline (no navigation or API call observed). Domestic: terminal D, `Flight no : BS143`, `Class : Q-Q (Q)`, baggage `DAC-CXB / DEPARTURE / Checked Baggage / Max. weight: 20 KG`; international QR showed checked 25 kg. Tabs are `Baggage` and `Policy`; **bundle-only**, Policy calls `GET /api/v2/flight/search/fare-rules?searchId=…&sequenceCode=…`.

Round-trip cards are pre-combined: two leg rows (`DAC - CXB`, `CXB - DAC`) with their own airline/times/stops, one combined price (৳9,118 from ৳9,698), one `Select`, doubled points (6). No separate return-selection step.

### Filters and sort

Sort has three tabs: **Cheapest**, **Earliest**, **Fastest**, each labelled with its best value. Clicking re-POSTs `available-flights` with `sortBy`.

Filters are server-backed: every change re-POSTs `available-flights` with the accumulated body (`{"sortBy":"EARLIEST","page":1,"limit":10}` → `+ "airlines":["BS"]` → `+ "isRefundable":true`). Groups:

| Group | Domestic one-way | Round trip | International |
|---|---|---|---|
| Price Range | dual slider + min/max text (`BDT 4,559 – BDT 8,574`) | same | same (`34,515 – 763,935`) |
| Flight Schedules | Departure/Arrival tabs, four 6-hour windows | **two** sections: Departure Dhaka + Departure Cox's Bazar | Departure/Arrival + windows |
| Airlines | checkbox + minimum fare | same | 21 carriers, `Show 16 More` |
| Refundability | Non Refundable / Refundable radio | same | same |
| Flight Type | absent | Regular Flight / Multi Flight | absent |
| Layover City | absent | absent | 27 values, `Show 21/22 More` |
| Number of Stops | Non-Stop | Non-Stop | Non-Stop / 1 Stop / 2 Stops |
| Baggage Policy | `20 Kg` (sometimes also `20 Kgs`) | same | 10 values (`30 Kg`, `35 Kg`, `40 Kg`, `25 Kg`, `1 Pieces` + Show More) |

Ticking US-Bangla cut the count and showed `Clear 1 Filters` + `1 Selected`/`Reset`; the airline chip went active. Filters collapse to a full-screen mobile sheet with `Show N Flight` (prior report). There is **no fare-type filter** in the rail.

### Fare types (Regular / Student / Umrah)

Fare type is a search-form choice only, stored as `occupation`: `NOT_SELECTED` = **Regular Fare**, `STUDENT` = **Student Fare**, `UMRAH` = **Umrah Fare** (labels confirmed in the search-widget bundle). It is passed to `initialize`, fixed for the results page, and changed only via `Modify`. A live `STUDENT` DAC→CXB search returned **0 results** with “We didn't find any suitable option for your search! … Modify Search” and no fare-type control. Cards can show a `Student Fare` chip when `occupation === "STUDENT"` (**bundle-only**); availability likely depends on route/date.

### Fare selection: branded fares, fare rules, baggage

Each ordinary result is one fare, one price, one `Select` — an `<a href="/flight-booking?searchId=<uuid>&sequenceCode=<code>">`. When a carrier exposes branded fares (`isBrandFareAvailable: true`, live on SriLankan/Biman/Etihad; false on Emirates/Qatar/US-Bangla), `Select` is a **button** that opens a modal instead.

Live modal: “DAC → DXB / OneWay / 20 Jan / 1 Traveller / **Select your preferred fare from the options below:**”, `BDT 33,129`, brand `Economy -`, `Option 1`, `BAGGAGE` (carry-on 1 × 7 kg/adult, checked 30 kg/adult), `FLEXIBILITY` (cancellation from ৳23,366, date change from ৳20,617), `Select & Continue`. It calls `GET /api/v2/flight/search/brand-fares?searchId=…&sequenceCode=…&providerCode=…`; response `brandFares[]` has `brandName`, `isRefundable`, `refundableMsg`, `promotionalCoupon`, `displayPrice`, `baggage{cabinBaggage,checkedBaggage,baggage_details[]}`, `miniRules.rules.summary.{refund,exchange}` and `brandFeatures`. Only one option was returned for that UL flight. `Select & Continue` logged out bounced back to `/flight-search` like `Select`; no error or booking page.

### Booking steps visible before login

Direct `/flight-booking?searchId=…&sequenceCode=…` (200) renders the header, countdown (~29:34) and a **five-step** strip: `1 Booking Details`, `2 Add-On Services`, `3 Baggage Add-On`, `4 Seat Selection`, `5 Review & Payment`. Over the skeleton is a non-dismissible (Escape does nothing) white card: **Please Sign in** / “You need to Sign in first to continue” / Google / Facebook / `Or Sign In with` / Email (`example@email.com`) / Password (`Your password`) / Forgot Password? / `Sign In` / “Don't have an account ?” `Sign Up`. No CAPTCHA, close X or guest link. The only API call was `GET /api/v1/country`; no fare detail, revalidate or booking call fired pre-auth. Clicking `Select` (or `Select & Continue`) from results requests `/flight-booking` then returns to the same results URL ~4–5 s later with no message and a possible reload — a silent bounce.

**Bundle-only** continuation: step 1 has children `Payment Options` and `Traveller Details`; later steps are Add-On Services (Travel Insurance, Refund Guard, Baggage Protection, COVID-19 Test), Baggage Add-On, Seat Selection, Review & Payment. Traveller forms take `givenName`, `surName`, `gender`, `dateOfBirth`, `nationality` (default BD), `profession`, passport fields (`passportNumber`, expiry/issue/place/copy) and contact `email`, `mobileNumber`, `localAddress`. Baggage/seat steps started disabled.

### Auth surfaces

- **`/login`** — “Please Sign in” + “You need to Sign in first to continue”; Google/Facebook; `Or Sign In with`; Email + Password (eye toggle); Forgot Password?; Sign In; “Don't have an account ?” → `/signup`. Empty submit: **“Email is required”**, **“Password is required”**; `not-an-email` blur: **“Invalid email”**.
- **`/signup`** — “Let's Get Started” / “Create an account and get the Deals & Promotions news”; Google/Facebook; Email; Mobile with country selector (`+880`, placeholder `01812-345678`); Password; Sign Up; Terms link; `Already have an account? Sign In`. No name, confirm-password or referral field rendered. Empty submit showed Email/Password required; invalid email blur: **“Invalid email id”**. Bundle adds a min-11-digit mobile rule.
- **`/forgot-password`** — “Forgot Password” / “No problem. Just enter your email address below — we'll send you a link to reset it.” / Email / `Send Mail` / “Remembered your password? Sign In”. Empty → “Email is required”; invalid → “Invalid email”.
- **`/email-verify`** — “Please Verify Your Email” + `Open Email`; code binds the subtitle to the submitted email and the button sets `location.href = mailto:<email>`. Signup success routes here after ~1 s.
- **`/reset-password?token=…`** — “Reset Password”; Password + Password Confirmation; `Confirm`; token from `query.token`.
- **Bundle-only calls**: signup POST `/v1/auth/signup` `{email, password, password_confirmation, referralCode, mobileNumber}` (raw `mobile` dropped, dial-coded `mobileNumber` added); login `/v1/auth/login` `{email,password}`; forgot `/v1/user/forgot-password` `{email}`; reset `/v1/user/reset-password` `{newPassword, token}`; verify-email `/v1/auth/verify-email-address`; social google/facebook/apple/neon; refresh/logout `/v1/auth/{refresh,logout,logout-all}`.
- **OTP reality check**: visible signup does **not** ask for an OTP; it sends an email verification link (“Open Email” mailto). `/v1/otp-verify` exists, but its UI/code is a **mobile-number OTP** component (`{otp, mobileNumber}`) for coupon/phone verification (“Enter OTP”, countdown `00:59 sec`, “Resend OTP”, “Want to use a different Number”).

## Network/API observations

Public API host `api.sharetrip.net`; envelope `{code:"SUCCESS", message, response}` (errors use the same wrapper with non-success code); no auth header on any anonymous call.

| Observed / bundle endpoint | Shape |
|---|---|
| `GET /api/v2/flight/search/initialize` | Query: `cabinClass=ECONOMY&currency=BDT&departureDates[]=…&destinations[]=DXB&numOfAdult=1&numOfChild=0&numOfInfant=0&numOfKid=0&occupation=NOT_SELECTED&origins[]=DAC&tripType=ONEWAY`; returns **201**, sets up search session/searchId |
| `POST /api/v2/flight/search/available-flights?searchId=<uuid>` | Body `{page,limit}` then `{sortBy}` then merged `{sortBy, airlines, isRefundable, page, limit}`; returns `progressBar`, `totalFlightsCount`, `viewerCount`, `timeRemaining` (~1799 s), `currency`, `traveller`, `matchedFlights[]` |
| `GET /api/v2/flight/search/brand-fares?searchId=&sequenceCode=&providerCode=` | Observed on branded `Select`; returns `brandFares[]` + flight legs/searchParams |
| `GET /api/v2/flight/search/fare-rules?searchId=&sequenceCode=` | Bundle-only, Policy/fare-rules panel |
| `GET /api/v1/country`, `/api/v1/ads`, `/api/v1/global-currency-config` | Public bootstrap/ads |
| `GET /api/v2/flight/search/details`, `/api/v2/flight/revalidate` | Bundle-only; no detail call observed for `View Detail` |
| `/v2/flight/booking`, `/v2/flight/booking/guest-booking`, `/v2/flight/addons`, `/v1/flight/seat/booking/book`, `/v2/flight/luggage`, `/v1/payment/gateway` (+ revalidate/ancillary variants) | Bundle-only booking route map; never called logged out |

Search polling repeated `{page:1,limit:10}` ~5 s apart; totals grew between polls. Sorting/filtering replaces the whole list, not a client filter. Raw captures: `raw/04-*.json`; scripts `scripts/04_*.js`; screens `shots/04-*.jpg`.

## Uddol comparison (file refs)

| Capability | ShareTrip (observed) | Uddol today |
|---|---|---|
| Search API | `initialize` + polling `available-flights` with `searchId`, server filters/sort/paging | One-shot SSR `GET /api/flights/search` (`src/app/(site)/flights/search/page.tsx:75-148`; `backend/app/routers/catalog.py:34-62`), 6 s client budget |
| Result model | Rich legs/segments, provider codes, deal, coupon, points, pay-later, brandFares, miniRules | `Itinerary` in `src/lib/types.ts:32-48`; single price, synthetic fareName, refundable, baggageKg; cards omit cabin/taxes/seats (`src/components/flights/flight-card.tsx:46-183`) |
| Fare types | Regular/Student/Umrah at search (`occupation`) | None — query is `from,to,depart,return,tripType,adults,children,infants,cabin` (`src/lib/search-query.ts:16-32`; `backend/app/catalog.py:646-746`) |
| Branded fares / rules | Modal, per-brand price/baggage/refund/exchange, fare-rules endpoint | None; “Saver/Smart/Flex/Premium Flex” are labels on unique flights, not options (`backend/app/catalog.py:364-373`) |
| Filters | Price, schedules, airlines, refundability, stops, baggage, layover, flight type | Stops, departure window, airlines, refundable only (`src/components/flights/filter-panel.tsx:10-36`); applied client-side |
| Sort | Cheapest / Earliest / Fastest, server-side; deal cards pinned | Cheapest / Fastest / Best value, client-side (`src/components/flights/flight-results.tsx:55-59,147-157`) |
| Round trip | Pre-combined two-leg itinerary, one price/Select | Separate outbound/return lists; user selects each leg then Continue (`flight-results.tsx:420-437,790-834`) |
| Selection → booking | Auth-gated `/flight-booking`; brand modal then gate; 5-step shell | Saves to sessionStorage, pushes public `/flights/book` (`src/lib/selection.ts:5-11`); `BookingView` is review-only with Lead passenger form and permanently disabled payment (`src/components/flights/booking-view.tsx:142-366`, esp. 220, 242, 304-308) |
| Booking steps | 5 steps: details/add-ons/baggage/seat/review+payment; countdown/hold | None; no add-ons, seats, payment, booking API |
| Auth surfaces | Consumer email/mobile/password, Google/Facebook, forgot → reset link, email-verify, mobile OTP for verification | Agency signup (16 fields, 3 sections), email OTP, login, forgot (`src/app/auth/{login,signup,forgot-password}/page.tsx`); login disabled in live mode and forgot returns 501 (`backend/app/routers/auth.py:144-171`; `backend/app/main.py:362-374`); no social/email-verify/reset route (`docs/understanding/05-auth-frontend.md`) |
| Provider wiring | full search/booking/auth API surface | register + verify-OTP wired by default; live login disabled by meta (`backend/app/routers/auth.py:45-140`); `docs/understanding/13-api-integration-gap-map.md` |

Uddol has cleaner shareable-URL SSR search and an honest sample-data/disabled-payment boundary; ShareTrip has the richer funnel. Uddol's booking page is **not auth-gated**; ShareTrip gates the booking shell.

## FastAPI implications

1. **Search sessions, not one-shot arrays.** Add `POST /api/flights/search/sessions` returning `searchId`, criteria snapshot and expiry, plus polling `POST /available-flights` (page/limit, `sortBy`, accumulated filters, progress/total). Keep the one-shot endpoint for compatibility but extend it with `fareType`, `sortBy`, paging and filters if sessions are too large.
2. **Fare-type support.** Add `fareType`/`occupation` (`regular|student|umrah`) to search validation, provider mapping, caching key and empty-state handling. Do not silently return regular inventory when a student/Umrah search has no matches.
3. **Fare families and rules.** Model `brandFares[]` (brandName, price breakdown, per-segment cabin/checked baggage, refund/exchange miniRules, features) and expose an endpoint keyed by searchId + sequenceCode (+ providerCode). Add a fare-rules endpoint and cache normalised rules per flight; revalidate a chosen brand fare before booking.
4. **Booking as an auth-gated state machine.** Add booking drafts keyed to searchId/sequenceCode/brandFare with hold expiry, plus authenticated endpoints for traveller details, contact, add-ons, baggage, seats, review/price, payment init and status. Return 401 and redirect to login with a return URL; revalidate before payment.
5. **Traveller/ancillary schema.** Add passenger models matching the forms above and per-segment baggage/seat/add-on selections; validate passport/DOB server-side. Current `Itinerary` needs segments, terminals, aircraft, cabin/class, baggage details, promo/points/pay-later and brand fares.
6. **Finish auth endpoints.** Wire live login, forgot-password and reset (Uddol has no reset route); decide consumer vs agency: ShareTrip's 4-field consumer signup + social + email-verify differs from Uddol's 16-field agency flow. If consumer signup is in scope add provider email-verify and optional mobile OTP; `/api/auth/verify-otp` is email+OTP only.
7. **Contract hardening.** Make search IDs/quoted prices server-authoritative and short-lived; add booking/payment idempotency, per-email/IP limits (partly in `guard.py`/`ratelimit.py`), provider timeouts and explicit upstream errors.

## Evidence, limits & open questions

**Evidence:** `raw/04-*.json`, `scripts/04_*.js`, `shots/04-*.jpg`; prior `docs/research/03-sharetrip-home/report.md`, `04-sharetrip-search/report.md`; Uddol `docs/understanding/04-results-booking.md`, `05-auth-frontend.md`.

**Limits:** post-login pages, passenger/add-on/seat/payment steps, OTP and verification success were not exercised. Brand-fare modal = one UL flight, one option; `fare-rules`, `revalidate`, `search/details`, `guest-booking` are bundle-only. Student search hit empty inventory, so Student/Umrah card behaviour rests on the bundle. Desktop only; counts/prices varied between sessions.

**Open questions:** purpose of `/v2/flight/booking/guest-booking` despite the sign-in-only gate; whether brand fares replace or add to base fare; exact `fare-rules` schema; when baggage/seat steps enable; login return-URL handling after the silent bounce; Uddol's consumer-vs-agency account target.
