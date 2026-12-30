# 07 — FlyGhuri site & search functionality (excluding auth detail)

## Scope & method

Live public recon of `https://flyghuri.com` on **30 Dec 2026, 22:20–22:40 +06** (16:20–16:40 UTC); auth detail is
out of scope (see `docs/research/07-flyghuri-auth/report.md`). Local Node + `playwright-core`
(`/home/rownak/Projects/uddol/node_modules/playwright-core`), `/usr/sbin/chromium` headless, 1440×900, one browser
at a time. ~28 document loads across home, results, round trip and site pages. No account, no submitted
booking/payment/contact form, no CAPTCHA bypass; one `Select` click exposed the login modal and nothing was typed.
Artifacts: `docs/reverse-engineering/scratch/07-*` and `shots/07-*.jpg`. No Uddol source modified. Prior
`docs/research/08-flyghuri-site/report.md` used for cross-check only.

## Functional spec (home, widget, results/fares, booking entry, site pages)

**Home.** Header shows only logo, `Sign In` (`/auth/login`), `Sign Up` (`/auth/signup`) — no desktop nav; the footer
is the de-facto navigation. Hero: H1 “Find Your Perfect Flight”, subtitle “Search, compare, and book flights to
anywhere in the world”, Flight/Hotel tabs (Hotel → `/hotel` placeholder).

- **Promotions** (3 image posters from `/home`): Senior Citizen Fare live, “Thail visa” ৳5,600, SalamAir now live;
  no link URLs. **Ad banners** (2 images, “AD” label, prev/next + dots): Visa, Standard Chartered cards;
  `ad_banners[].link_url` is null. A static Qatar Airways business banner is also rendered.
- **Best Flight Deals**: 4 cards from `/home lowest_fare` — Oman Air MNL→DXB 31 Dec **BDT 53,570** One Way; IndiGo
  DAC→KUL 30 Dec–5 Jan **95,752** Round Trip; South African Airways MRU→JNB 31 Dec **52,755** One Way; Qatar
  DAC→LHR 6 Jan **97,428** One Way. Cards are `<button>`s, not links.
- **Most Popular Places**: 5 static cards — Dubai $450 (HOT), Tokyo $620, Bangkok $320 (POPULAR), Paris $540 (NEW),
  Sydney $780 — USD prices, not links. **Top Airlines**: 24 logo cards from `/home top_airlines` (Biman, US-Bangla,
  Qatar, IndiGo … Air Arabia Abu Dhabi); logos from `api.flyghuri.com/media/logo/airlines/square/{IATA}.png`.
- Floating **Age Calculator** (DOB + optional departure date) on every page; `breaking_news` API data is not rendered.

**Search widget.** Custom controls, no `<form>`. Tabs Flight/Hotel. Trip radios **One Way / Round Trip / Multi City**
(default Round Trip); default DAC→CXB, today→today+2 (30 Dec→1 Jan), 1 adult, Economy, Regular, no airline.
**Multi City** adds a second leg pre-filled with the reverse route and shares the traveller block; no add/remove-leg
control (max 2 legs observed). Cabin dropdown: Economy / Premium Economy / Business / First Class. Airport picker:
search field “Search city, airport, or code...”, list includes non-airport points (e.g. XNB “Dubai Bus Station”);
swap button. Dates: two-month fixed calendar popover with chevrons; past days disabled; no forward cap found after
16 next-clicks (Dec 2026→May 2028); choosing a departure after the return **clears the return** (“Select Date to save
extra”); return picker still showed 1–14 Jan enabled with departure 15 Jan (no return≥departure enforcement in the
picker; such a pair was not submitted). Fare Type radio chips: **Regular / Student / Senior / Umrah** (no tooltips).
Travellers popover “SELECT TRAVELERS”: **Adults (12+)**, **Child (5–11)**, **Kid (2–4)**, **Infant (<2)**, steppers,
total summary, APPLY; adult plus stops at 9 (Total: 9 Passengers); other individual caps unmeasured. **Preferred
Airline** searchable combobox (“Select...”, search field “Search...”). URL: `tripType=OneWay&adult=1&child=0&kid=0&
infant=0&class=Economy&fareType=Regular&origin=DAC&destination=CXB&departureDate=YYYY-MM-DD`; round trip repeats
`origin/destination/departureDate` per leg instead of `returnDate`.

**Results / fares.** Summary bar (route, dates, pax, Modify Search) plus a ~20:00 **Time Remaining** countdown.
One-way DAC→CXB, 20 Jan 2027 returned 28 flights, BDT 4,590–8,654 (US-Bangla, Air Astra, Biman).

- **Left rail:** Price Range slider (4,590–8,654, “subject to change”); Flight Number input (comma-separated);
  Transit Hours 0h–1h; Flight Schedules Departure/Arrival + four 6-hour chips; Baggage Allowance “1 Pc - 20 kg (28)”;
  airline cheapest chips BS 4,590 / 2A 4,638 / BG 5,663.
- **Toolbar:** sort **Cheapest** (default) / **Earliest** / **Fastest** with live sublabels (e.g. “Cheapest BDT
  4,849.00”, “Earliest 07:10”); single-select popovers **All Airlines** (search field “Search airline...”; All
  Airlines, US-Bangla, Air Astra, Biman with “from BDT …” and a checkmark), **Stopover** (All, Non-stop (28)),
  **All Fare** (Net Fare, Gross Fare); Prev Day / Next Day navigation.
- **Card:** airline/flight number, times, airports/date, Direct + duration, price plus orange strikethrough original,
  badges **R**, seats left, **20 KG**, **RBD Q**; **View Detail**, **Change Class** (some), **Select** or
  **View Fares** (some; not opened). One card (BS 145) showed 9 seats, RBD Q.
- **View Detail tabs — Details / Baggage / Fare / Fare Rules.** Details: aircraft 738, Economy, RBD Q, Terminal D,
  airport names, journey time. Baggage table ROUTE/PASSENGER/CHECKED/CARRY-ON: Adult 20 KG + 7 KG carry-on, with
  variation note. Fare: Base Fare 3,224.00, Taxes & Fees 1,625.00, AIT 15.00, Per Passenger 4,849.00, Original
  4,849.00, Discount 259.00, Grand Total **4,590.00**; note prices can change until booking. Fare Rules calls
  `GET /flight/fare-rules/{searchId}/{sequenceCode}` → **401**, UI “Failed to load fare rules — Please close and
  try again.”
- **Change Class** dialog (“Change Booking Class / Onward / US-Bangla BS-145 08:50 Dhaka → 09:45 Cox's Bazar”)
  lists RBD inventory chips `Y9 B9 H9 M5 R9 U5 N5 V9 X9 T5 O9 I9 K9 Q9` + **Get Fares**; this is booking-class
  selection, not a cabin change. Backed by `GET /flight/available-class/{searchId}/{sequenceCode}` (200).
- **Round trip:** cards pair one outbound + one inbound leg with combined price (cheapest **BDT 9,178**, strikethrough
  9,697; RBD “Q · Q”; 160 Select buttons). Filters gain Onward/Return tabs; date nav becomes Outbound/Inbound.

**Booking entry without login.** `Select` opens a **“Welcome Back” login modal** over `/search-results` (URL
unchanged): “Please login to continue your booking.”, Email Address, Password, Sign In, OR, Continue with Google,
“Not registered yet? Create an account” → `/auth/signup`. No passenger/contact/SSR/review/payment step is visible
anonymously. Prior static analysis: `/booking` needs `searchId` + `sequenceCode` and calls `/flight/price/...`;
`/flight/get-ssr/...` and `/payment?token=` exist in the bundle.

**Site pages, footer & trust.** `/about-us`: OUR STORY, WHAT WE OFFER (Flight, Hotel, Holidays, Visa, Umrah & Hajj,
Corporate), WHY CHOOSE (support, pricing, technology, trust), GET IN TOUCH (2 Naya Paltan, Rupayan FPAB Tower,
Level-8, Suite-C8, Dhaka; info@flyghuri.com; 09609-006288). `/careers`: 3 values, “No open positions at the moment”,
CV → `mailto:support@flyghuri.com`. `/partners`: 8 cards (Sabre, Galileo, TPConnects, Air Arabia, AirAstra, Emirates,
Oman Air, Ethiopian) + `mailto:info@flyghuri.com`. `/press-media` and `/faq`: “Coming Soon” placeholders.
`/privacy-policy`: 6 sections (collects name, email, phone, passport, payment, preferences, IP, device, history).
`/terms-and-conditions`: 19 accordion sections; fees (prior expansion) domestic refund 300 / reissue 200 / void 300,
international 1,500 / 500 / 1,000 BDT, refunds 10–12 bank weeks; bank transfer 10:00–23:59, 20-min transfer,
1–2h verification. `/cancellation-reissue-policy`: airline rules, **48-hour rule**, user confirmation, service/EMI
charges, refund to original method. `/hotel` is “Feature Under Development”; `/visa` is **404** (“Lost in the
Clouds?”) despite Visa Services marketing.

Footer (a `<div>`): Quick Links (About, Careers, Press, Partners), Policies (FAQ, Privacy, T&C, Cancellation),
support@flyghuri.com; Facebook/LinkedIn real, X/Instagram `#`; “Upcoming App” badges `href="#"`; bottom strip
**APPROVED BY** IATA, **REGISTERED AT** D&B (links to D&B profile), **WE ACCEPT** bKash, Nagad, Visa, Mastercard,
Amex. No cookie banner or chat widget visible.

## Network/API observations

Base `https://api.flyghuri.com/api/v1`, envelope `{status, message, code, data, metaData, links}`; media under
`/media/...`. Home: `GET /home` (`breaking_news[5]`, `top_airlines[24]`, `promotions[3]`, `ad_banners[2]`,
`lowest_fare[4]`) and `GET /airline?page=1&limit=100`. Search: `GET /flight/search?...` first returns
`{searchId, currency}`; the results page calls it again with `searchId=<uuid>` (200). Results page also re-fetches
`/home` and `/airline`. A single `returnDate` param gives HTTP **422** and “Error Loading Flights / Validation
Error”; repeated `origin/destination/departureDate` works. Fare-rules → 401; available-class → 200 `{legs}`. No
payment-gateway or booking POSTs appeared on public pages. The matched-flight payload was not inspected from the
browser; a direct GET of `/flight/search/{searchId}` returned it in prior research, so the results page's RSC/server
fetch is the likely path.

## Uddol comparison (file refs)

| Area | FlyGhuri (live) | Uddol today |
|---|---|---|
| Home | Deals, popular places, top-airlines grid, promos, ad banners, age calculator | Hero, trust points, 4 destinations, 3 sample offers, airline strip (`src/app/(site)/page.tsx:139-254`, `src/content/home.ts`); strip from `/api/catalog/airlines` + 10-name fallback (`src/components/home/airline-strip.tsx:22-32`); `proofs` empty (`src/content/site.ts`) |
| Widget | Flight/Hotel; 3 trip types incl. live 2-leg Multi City; fare types; preferred airline; 4 pax bands; open horizon | Flights/Stays/Holidays/Visa; multi-city “soon” and rejected (`src/components/search/search-widget.tsx:34-38`, `src/lib/search-query.ts:73-76`); 3 bands, Children 2–11, Infants <2 (`src/components/search/travellers-popover.tsx:13-24`); 330-day cap (`search-query.ts:4`); default one-way today+14 (`search-widget.tsx:114-117`); no fare-type/airline picker |
| Results | Cheapest/Earliest/Fastest; price range, flight no., transit, dep/arr schedules, baggage, airline select, stops, Net/Gross, countdown, airline cheapest chips | Cheapest/Fastest/Best value (`src/components/flights/flight-results.tsx:55-59`); Stops, Departure time, Airlines, Refundable (`src/components/flights/filter-panel.tsx:117-183`); no others |
| Fares | View Detail tabs, tax/AIT/discount breakdown, Fare Rules (401), Change Class RBD | Fare family, baggage kg, refundable badge (`src/components/flights/flight-card.tsx:87-144`); no detail/rules/RBD; breakdown only at booking |
| Round trip | Paired legs per card + combined price, Onward/Return filters | Separate outbound/return lists (`src/components/flights/flight-results.tsx:727-759`) |
| Booking | Select → **login modal**; booking post-login only | Open preview `/flights/book`: lead passenger form, disabled Continue to payment (`src/components/flights/booking-view.tsx:218-314`); sessionStorage snapshot `uddol.selection.v2` (`src/lib/selection.ts:11`) |
| Pages | About, Careers, Partners, Press, FAQ placeholder, Privacy, T&C 19, Cancellation, Hotel placeholder, `/visa` 404 | About, Contact, FAQ (5 real Q&As), Offers, Terms 4 draft, Privacy 3, Stays/Holidays/Visa placeholders (`src/content/pages.ts`, `src/app/(site)/*`); no careers/partners/press/cancellation/hotel routes |
| Footer/trust | IATA + D&B, 5 payment logos, FB/LinkedIn, dead X/IG/app links | Text-only planned payments (`src/components/site-footer.tsx:80-84`); no badges/social/apps |
| FastAPI | Home, search session, fare-rules, available-class, price, SSR | Only `/api/catalog/airports`, `/api/catalog/airlines`, `/api/flights/search` (`backend/app/routers/catalog.py`); sample inventory; auth schemas only (`backend/app/schemas.py`) |

## FastAPI implications

1. **Home contract:** add an endpoint (or extend catalog) for promotions, ad banners (`link_url`, active/order/date
   window), `lowest_fare` deals, `top_airlines` (IATA/name/logo URL), optional breaking news. Uddol has no home-content
   endpoint; airline strip relies on a 10-name fallback and `proofs` is empty.
2. **Search session + multi-leg:** accept repeated `origin/destination/departureDate` legs, `tripType`, `class`,
   `fareType`, `adult/child/kid/infant`, `preferredAirline`; return persisted `searchId`, currency and `expire_at`
   (~20 min). Uddol `/api/flights/search` (`backend/app/routers/catalog.py`) only accepts origin/destination/depart +
   optional return and returns stateless sample data. Return clear 422 envelopes for malformed round-trip/multi-leg
   requests (the single-`returnDate` failure is the precedent).
3. **Richer itinerary payload:** legs (marketing/operating airline, aircraft, airport names/terminal, arrival date,
   transits), fare breakdown (`base_fare`, `tax_fare`, `ait`, `gross_fare`, `net_fare`, discount, commission),
   refundable + message, seats-left, checked/carry-on baggage, RBD, branded fare, combined round-trip total. Uddol
   `Itinerary`/`FareBreakdown` (`src/lib/types.ts`) has no RBD, seats, taxes/AIT/discount split or search token.
4. **Fare-detail endpoints:** `/api/flights/fare-rules/{searchId}/{sequenceCode}`, `/available-class/...`, `/price/...`,
   `/get-ssr/...`; decide whether fare rules are public or auth-gated (FlyGhuri 401s anonymously). None exist in
   Uddol's FastAPI; mock providers/tests need fixtures for rule text, RBD inventory, baggage tables and repricing.
5. **Pax model:** FlyGhuri prices `kid` (2–4) separately from child (5–11) and infant (<2). Uddol only has
   adults/children/infants (`src/lib/search-query.ts`, `src/lib/types.ts`); either add `kid` end-to-end or document
   the simplification.
6. **Booking auth/flow:** FlyGhuri gates `Select`; if adopted, FastAPI needs session/token verification, price
   revalidation, passenger/contact/SSR payloads, booking creation and payment init (`/payment?token=` pattern). Uddol
   currently has only register + OTP (and mock login), no price/booking/payment endpoints; its booking preview is open.
7. **Content/trust:** add routes/content for careers, partners, press, cancellation; Uddol's FAQ copy exists in
   `src/content/pages.ts` but privacy/terms are short drafts. Add config for payment logos, certification proofs
   (`proofs` currently empty in `src/content/site.ts`), social/app URLs; avoid FlyGhuri's dead links. Add `link_url`
   and scheduling to banners if adopted.

## Evidence, limits & open questions

**Evidence** (under `docs/reverse-engineering/`): `scratch/07-home.json`, `07-widget-a/b/c.json`,
`07-widget-container.html`, `07-dates4.json`, `07-results.json`, `07-results2.json`, `07-roundtrip2/3.json`,
`07-pages.json`; screenshots `shots/07-home-desktop.jpg`, `07-widget-multicity.jpg`, `07-widget-travellers.jpg`,
`07-widget-calendar.jpg`, `07-results-desktop.jpg`, `07-results-sort.jpg`, `07-results-detail.jpg`,
`07-results-farerules.jpg`, `07-results-filter-all-airlines.jpg`, `07-booking-entry.jpg`, `07-results-roundtrip.jpg`.

**Limits:** no account/login, so post-login booking, payment, SSR and “Get Fares” results remain unverified (inferred
from the bundle/prior report). T&C body text came from the prior expansion; accordions are collapsed by default.
Child/kid/infant individual caps were not measured; date horizon was only advanced 16 months; mobile was not
re-captured this pass; Stopover/All Fare options were read from DOM text without applying them.

**Open questions:** (1) Is fare-rule 401 deliberate gating or a defect? (2) What are the post-login booking steps,
and does `Select` route to `/booking?searchId=…&sequenceCode=…`? (3) Why does “Cheapest” show sublabel BDT 4,849
when the cheapest card is 4,590, and why do home deal prices differ from earlier `/home lowest_fare` values
(53,570 vs 52,699)? (4) Is there a maximum advance-booking date? (5) Does Multi City support >2 legs server-side?
(6) Do deal/popular-place/airline cards do anything on click? (7) Why is `/visa` 404 despite Visa marketing?
(8) What does the red **R** badge mean, and are “View Fares” and “Change Class” two views of one RBD inventory?
