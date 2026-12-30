# 21 — Flight Funnel Browser QA

**Run date:** 2026-12-31 (Asia/Dhaka). **Mode:** read-only QA; no source edits, no server restarts.
**Target:** web `http://127.0.0.1:3200`, API `http://127.0.0.1:8000` (mock, rate limits off), Playwright + local Chromium.
**Viewports:** 1440×900 desktop, 1024×768 and 1280×800 breakpoint checks, 390×844 mobile (DPR 2, touch).
**Test account:** `qa.flight.1798654957059@example.com` / `OaPass@123` (created through `/auth/signup`, individual account, OTP `1234`).
**Screenshots:** `docs/reverse-engineering/qa-shots/flight/` (this directory is git-ignored via `qa-shots/.gitignore`).

## Verdict

The **one-way happy path works end to end**: home search → results → fare family → auth gate → sign-in → travellers/add-ons/payment → PNR → account listing, on desktop and mobile. **Round-trip is not actually bookable**: the return leg is dropped when the booking is created, and the charged total silently falls from ৳9,900 to ৳5,470 (+ add-ons) even though the results screen showed both legs and a combined total. The airport picker is also backed by a different catalogue than flight search: **40 of the 50 default cities use a primary airport the search API rejects** (e.g. Dubai→DWC, Bangkok→DMK). Mobile 390 home and 1024–1200 desktop both have severe search-widget layout breakage.

## Results summary

| Area | Result | Evidence |
|---|---|---|
| Home: round-trip default, dates, nearby fares | **PASS** | Default is Round trip, DAC→CXB, 14 Jan–19 Jan; 7-day nearby-fares strip loads and clicking 12 Jan updates departure to 2027-01-12 (`28-home-nearby.png`, `40-home-mobile.png`) |
| Home: swap, quick routes | **PASS** | Swap exchanges From/To; “Dhaka → Bangkok” quick route navigates to one-way DAC→BKK with 12 results |
| Home: fare type | **PASS** | Regular/Student/Umrah; student fare prices ~5% lower; student + child blocks submit with “Student fare is not available for child or infant travellers.” |
| Home: preferred airline | **PASS** | BG selected → URL `preferredAirline=BG`, results contain BG only (10 outbound / 6 return) |
| Home: airport combobox keyboard + mouse | **PASS mechanistically / FAIL data** | Bangkok group: ArrowDown/Enter selected DMK; mouse city entry selected BKK; Escape restored prior value. But DMK and DWC are selectable and then rejected by search (D2) |
| Home: nearby fares on unsupported airport | **FAIL** | Selecting DMK or DWC makes `/api/flights/calendar` return 422; the strip disappears with no message (`02-home-widget-filled.png`) |
| Home: multi-city 2–3 legs | **PASS (search only)** | 2 legs default, +Add → 3, remove → 2, refill → search; 3-leg URL yields 10+12+12 = 34 flights with Leg 1/2/3 sections (`29`, `31`). Selecting a fare goes to auth gate for one leg; copy warns multi-city booking is not connected |
| Results: sorts | **PASS** | Cheapest/Fastest/Earliest/Best value each reorder cards; `sort=` in URL; `aria-pressed` updates (`07-results-sort-fastest.png`) |
| Results: filters (price, stops, windows, airlines, baggage, layover, aircraft, refundable) | **PASS functionally / FAIL counts** | Each filter changes list + URL; reset re-enables all; counts/facets wrong on round trips (D5, D7) |
| Results: airline strip | **PASS functionally** | Chip toggles same airline filter and URL; checkbox mirrors state (`10-results-carrier-filter.png`) |
| Results: flight details | **PASS** | Dialog shows date, aircraft 333, terminals D→C, times, sample note (`12-flight-details.png`) |
| Results: fare selector (4 families, rules, revalidate) | **PASS** | 4 radios: Saver 4,710 / Smart 5,470 / Flex 6,330 / Premium Flex 7,500; rules GET 200; revalidate POST 200 `changed:false`; total footer updates (`13`, `14`) |
| Results: selected fare reflected on card | **FAIL** | Card stays Saver ৳4,710/20 kg while bottom bar says Smart ৳5,470 (D6, `15-results-roundtrip-selected.png`) |
| Round-trip selection | **FAIL at booking** | Both legs selected; bottom bar ৳9,900 and Continue enabled; booking then charges outbound only ৳5,470 (`15`, `16`, `20`, `26`) |
| Auth gate → login?next= | **PASS** | `/flights/book` shows sign-in gate with saved selection; login returns to `/flights/book` and auto-creates draft |
| Signup individual + OTP | **PASS** | Full form → OTP `1234` → “You’re all set”; zero console errors (`04`–`06`) |
| Step 1 travellers/contact validation | **PASS** | Empty submit lists gender/DOB/mobile errors and focuses summary; names/email prefilled from account (`21`, `22`) |
| Step 2 add-ons | **PASS** | 4 extras (extra bag 1,200, meal 450, seat 350, insurance 700); total updates 5,470→6,670 (`23`, `24`) |
| Step 3 payment | **PASS** | Fare re-check “Fare re-checked at ৳5,470”; 6 methods; demo notice; Pay & confirm enabled (`25`) |
| Step 4 confirmation | **PASS with defects** | PNR `UDJ0CXSJ`, invoice `UD-INV-20261230-1830`, status CONFIRMED, total paid ৳6,670 (`26`); return missing, baggage wrong, issue date off by one (D1, D8, D9) |
| Account bookings | **PASS** | `/account` “My bookings” shows PNR, route, total; after mobile run shows 2 bookings (`27`, `52`) |
| Empty/error states | **PASS** | `/flights/search` empty state; same-airport, past date, missing return, return-before-depart all render “Let’s fix that search.”; unknown `ZZZ`/DMK DWC render server 422 with Reference ID (`34-*`, `36`) |
| Mobile 390 layout | **FAIL home, PASS rest** | No document overflow on any page; home fare/airline controls collapse (D3); results, filter sheet, fare sheet, booking, confirmation, account all fit (`40`–`52`) |
| Broken buttons | **None found** | Quick routes, swap, Edit search/Close, reset filters, carrier chips, sorts, fare rules, Select fare, Continue, Pay, account link all behaved |

## Defects

### D1 — HIGH — Round-trip return leg is dropped at booking; charged total ≠ selected total
**Steps:** search DAC→CXB round trip (14–19 Jan) → select outbound Smart ৳5,470 → select return Saver ৳4,430 → bottom bar shows **৳9,900**, Continue enabled → sign in → step 1 sidebar shows outbound + return but FARE SUMMARY **৳5,470** and a small disclaimer “Only the outbound flight is included in this booking draft…” → add ৳1,200 bag → payment **৳6,670** → confirmation only “Thu, 14 Jan 2027 VQ 309” and total paid **৳6,670** (should be ৳9,900 + ৳1,200 = **৳11,100** if round trip were honoured).
**Expected:** either book both sectors for ৳9,900+, or block Continue and state the limitation on the results screen before the user commits. As built, the results CTA and total imply a round trip and the booking silently shrinks to one sector.
**Clues:** `src/components/flights/flight-results.tsx:551-573` saves `returning`; `src/components/flights/booking-view.tsx:339-344` posts only `searchId` + `itineraryId` + `fareId`; backend `backend/app/routers/bookings.py:197` accepts a single `itineraryId`/`legs`, no return pairing; disclaimer only in `src/components/booking/booking-sidebar.tsx:48-55`. Mid-flow discovery only; results/auth-gate totals are ৳9,900 (`15`, `16`, `20`, `26`).

### D2 — HIGH — Airport picker and flight search use different airport sets; 40 of the first 50 cities fail
**Steps:** Home → To → type `dubai` → click city entry “Dubai — All Dubai airports” → value becomes **Dubai (DWC)** → Search → results page “Check the search details. Unknown airport code…” with 422 ref (`36-results-dubai-city-error.png`). Same with Bangkok → DMK (`34-state-dmk-unknown-to-api.png`, `02-home-widget-filled.png`); console logs 422 from `/api/flights/calendar`.
**Data:** `/api/catalog/cities` (backend `catalog_extra.py:16` → `catalog_data.py`) exposes **236 cities / 257 airports**; the flight engine validates against legacy `_AIRPORT_BY_CODE` (`backend/app/catalog.py:323`, 26 codes) in `backend/app/flights_engine.py:10-11, 216-217`. The top-50 default list has **40/50 primary city codes unsupported** (DWC, LGW, PEK, DMK, most world cities); only AUH, BKK, BZL, CXB, DAC, DEL, DOH, IST, KUL, SIN pass. Quick-route Dubai works because it hard-codes DXB, but choosing the city entry yields DWC.
**Impact:** most international destinations offered by the widget can never be searched; nearby-fares silently vanishes on the same 422.

### D3 — MEDIUM — Mobile 390: Fare type / Preferred airline controls crushed and clipped
**Steps:** open home at 390×844. The fare-type/preferred-airline container is **36 px wide at x=317** inside a 316 px content box; labels are clipped (“Fare type” needs 55 px, “Preferred air…” needs 157 px), selects are 58 px and spill past the card border to x=375 (card right edge 370). `document.scrollWidth` stays 390 because the spill is internal.
**Screenshot:** `40-home-mobile.png`, `40-home-mobile-widget.png`.
**Clues:** `src/components/search/search-widget.tsx:538` (`min-w-0 flex-1` sibling after the trip-type group) and `:539-575`; child basis widths force shrink to 36 px rather than wrapping.

### D4 — MEDIUM — 1024–1200 desktop: From/To airport inputs collapse; To clipped even at 1440
Measured input content widths: 1024 → clientWidth **0 px** (box 58 px), 1100 → 15 px, 1200 → 65 px, 1280/1366/1440 → 89 px, while “Cox’s Bazar (CXB)” needs **123 px**. At 1024 the fields are unreadable (`home-1024.png`); at 1440 the default To value is truncated.
**Clues:** `src/components/search/search-widget.tsx:696-734` non-wrapping `lg:flex-row` row; `:736-810` fixed-width date/traveller/search siblings squeeze the `min-w-0 flex-1` From/To grid.

### D5 — MEDIUM — Round-trip facet/airline-strip counts cover outbound only, but filters apply to both legs
**Steps:** DAC→CXB round trip shows “Showing 16 of 16 flights” (10 outbound + 6 return), but airline chip VQ says “3 flights” (actual 6 when filtered), stops pill “1 stop · 0 flights” yet selecting it yields 1 return flight, refundable facet says 4 but selecting shows 6, etc.
**Clues:** API returns `"filters": compute_facets(itineraries)` (outbound only) at `backend/app/flights_engine.py:1049`; front end filters both lists (`src/components/flights/flight-results.tsx:402-409`) but `normalizeFacets` prefers the server facets (`src/components/flights/filter-panel.tsx:184-204`, called at `flight-results.tsx:397`). Carrier chips render `effectiveFacets.airlines` (`flight-results.tsx:768-811`).

### D6 — MEDIUM — Selected result card does not update to the chosen fare
**Steps:** open first outbound “View fares”, choose **Smart** ৳5,470 (25 kg), click Select fare (revalidate 200), close. Bottom bar and booking show **Smart / ৳5,470**, but the selected card still reads **“VQ 309 · Saver · 4 fares … 20 kg … ৳4,710”** with a Selected badge (`15-results-roundtrip-selected.png`). Card also drives the apparent arithmetic (4,710+4,430=9,140 vs bar 9,900).
**Clue:** `src/components/flights/flight-results.tsx:936-964` passes the unfiltered original `items` and only `selectedId` to `LegSection`; the enriched fare object (`applyFareToItinerary`) lives only in `selection`, not in the list.

### D7 — LOW/MEDIUM — Filter facet labels/counts disagree with filtering semantics
- **Baggage:** pills say “At least 20 kg · 2 flights”, “25 kg · 7”, “30 kg · 1”; selecting 20 kg returns **all 16** (no change). Count is an exact-kg histogram (`flights_engine.py:880-882`, exposed as `{kg,count}`) while the label says “At least” (`filter-panel.tsx:548-566`) and the filter uses `>=` (`flight-results.tsx:168`, `flights_engine.py:1195-1196`).
- **Layover:** “Under 1h · 10 flights” selects **15** flights because non-stops return 0 minutes and fall in `0-60` (`filter-panel.tsx:90-103`, `flights_engine.py:884`). Non-stop flights should not count as a layover bucket.
- Stops/window/airline/refundable counts all reflect outbound only (D5).

### D8 — LOW — Confirmation shows base itinerary baggage for upgraded fare
Fare selector and booking sidebar show Smart with 25 kg, but the confirmation itinerary card shows **“Smart … 20 kg baggage”**. `_itinerary_snapshot` copies fare `baggage` (`{checkedKg:25}`) but not `baggageKg`, so the original 20 from the base itinerary stays (`backend/app/routers/bookings.py:832-856`); `ItineraryCard` renders `itinerary.baggageKg` (`src/components/booking/itinerary-card.tsx:63`). Evidence: `13-fare-selector.png` (25 kg) vs `26-booking-confirmation.png` (20 kg).

### D9 — LOW — Booking/issue dates show UTC day, one day behind Dhaka
Booked at 00:24 Dhaka on 31 Dec 2026; confirmation shows **ISSUED Wed, 30 Dec 2026** and account shows **Booked 30 Dec 2026**. API timestamps are UTC (`createdAt: 2026-12-30T18:24:33+00:00`, `issuedAt` UTC at `bookings.py:1014,1181`); UI slices the ISO string (`step-confirmation.tsx:114-116`, `account-view.tsx:1129`) instead of formatting in `Asia/Dhaka` as search does. Screenshots `26`, `27`, `52`.

### D10 — LOW — Non-refundable / no-changes fare shows full-fare cancellation and change fees
Fare rules for Saver (labelled “Non-refundable”, “No changes”) return cancel ADT ৳4,710 / no-show ৳4,710 and change ADT ৳4,710 / ৳4,710, and child/infant rows for an adult-only booking. `flights_engine.py:1399-1424` sets `beforeDeparture = unit` when the rule is not allowed. Misleading if presented as a fee table (`13-fare-selector-rules.png`).

## Console / network observations

- **No page errors** and no console errors on the successful desktop or mobile funnel (search → results → rules → revalidate → booking → payment → account).
- Console error + 422: `GET http://localhost:8000/api/flights/calendar?from=DMK&to=DXB...` and `...from=DAC&to=DWC...` after selecting those airports; UI silently drops the nearby-fares strip (`02`, `36`).
- 422 from `/api/flights/search?…to=DMK…` / `to=DWC` is caught server-side and shown as “Unknown airport code… Reference: …”; no console error.
- Multi-city search logs one `net::ERR_ABORTED` client request to `/api/flights/search…tripType=multi_city…` while the page still renders 34 results (dev double-effect/abort; no user impact).
- No failed images/fonts, no broken CORS, no 5xx observed.

## Mobile 390 notes

- Home: no page-level horizontal scroll, all sections stack; the Fare type/Preferred airline failure (D3) is the only visible break. Hero, tabs, trip pills, From/To, dates, nearby strip (horizontal scroller) fit.
- Results: header, summary card, sample notice, carrier strip (horizontal scroller), Filters button + sort scroller, cards, sticky bottom bar all fit (`41-results-mobile.png`, `44-results-selected-mobile.png`). “Best value” is clipped inside the intended horizontal sort scroller (minor affordance issue). Filter drawer is full-width bottom sheet, 390 px wide, scrolls (`42`). Fare selector bottom sheet fits; footer is tall (~200 px) but selectable (`43`).
- Booking: step 1 form fits, 48 px inputs, no overflow (`47`); add-ons (`49`), payment (`50`), confirmation (`51`), account (`52`) all fit. Completed a second booking (PNR `UD7KCQ81`) entirely at 390 px.
- Gallery proof of no overflow: all measured pages returned `scrollWidth == innerWidth == 390`.

## Artifacts (screenshots)

`01-home-desktop`, `02-home-widget-filled`, `03-results-desktop`, `04..06` signup/OTP, `07..11` sorts/filters/carrier, `12` flight details, `13..14` fare selector/rules, `15` selected round trip, `16..19` auth gate/login, `20..25` booking steps 1–3, `26` confirmation, `27` account, `28..33` home nearby/multi-city/combobox, `34-state-*` error states, `35..36` Dubai city-entry failure, `40..52` mobile run, `home-1024.png`, `home-1280.png`.

## Scope gaps / not tested

- Live flybooking mode, real payments, agency signup KYC path, password reset, 2FA login, social login, hold-expiry recovery, and rate-limit behaviour were not exercised (mock mode, rate limits off).
- Multi-city end-to-end booking is intentionally not connected; only leg-by-leg search and selection to auth gate were verified.
- No source files were modified; only this report and ignored screenshots were added.
