# ShareTrip home + search widget — live functional teardown (03-sharetrip-home-search)

## Scope & method

Fresh, read-only capture of `https://sharetrip.net/` and its flight-search hand-off on 2026-12-30, 22:15–22:45 +06, logged out; no account, login, personal data, booking, payment or contact submission. Playwright (`playwright-core` + `/usr/sbin/chromium`, headless), one browser at a time; **14 page loads** (7 home, 2 `/flight`, 3 `/flight-search`, 1 invalid-search URL, 1 mobile home), plus 6 airport GETs and several `initialize` GETs (401/429, inconclusive). Artifacts: scripts `01..09_*.js`, `data-01..10.json`, `shots/` in `docs/reverse-engineering/03-sharetrip-home-search/`. Prior reports were context; claims are from this run unless marked *(prior)*.

Snapshot: title `ShareTrip: Book Air Tickets, Hotels, Packages Online`; MUI DOM classes plus `react-dates` `CalendarDay` picker; API host `api.sharetrip.net`; envelope `{"code":"SUCCESS"|"E_*","message","response","traceId","errors"?}`. HTTP 201 for `airport`/`initialize`, 200 for `available-flights`, 400 for input errors.

## Functional spec (home modules + search widget)

### Header, nav and mobile menu

Desktop sticky header: logo → `/`; **Flight** `/flight`, **Hotel** `/hotel`, **Shop** `/shop`, **Holiday** `/holiday`, **Gift Card** `/gift-card`; **Visa** dropdown (Visa Application, Visa Guide, Transit Visa, On Arrival); **Others** menu in four groups — Company (About, Why ShareTrip?, News, FAQ & Support), Travel Services (Business Class, Promotions, Travel Guide), Transport (Bus/Train/Ferries → `sharetrip.12go.asia`), Explore (SkyTrip, Stellar Card, ST Pay, ST-Ads, CSR); **D3 Trophy** (gold, external); BD flag + **BDT** chip; **Login** pill → `/login`. No Sign-up link. The BDT popover did not open in headless (plain `div`); BDT/SGD is prior evidence.

Mobile: hamburger left, logo centre, flag + BDT right, **no Login in the header**. Hamburger opens an ~80 %-wide left drawer: logo, Flight, Hotel, Shop, Holiday, Gift Card, Visa ⌄, Others ⌄ (accordions; sub-links in DOM), gold D3 Trophy, pinned orange **Login** at the bottom. No bottom tab bar.

### Search widget

Twelve tabs in a horizontal scroller: **Flight** (active, in place), Hotel, Holiday, Umrah (New), Lounge (New), Visa, eSIM, Shop, Airport Transfer, Medical, Recharge, Pay Bill. Mobile tablist is 782 px wide inside 262 px (≈5 visible); other tabs route to service pages *(prior; not re-clicked)*.

Defaults: **Round Trip**, From **DAC – Dhaka**, To **CXB – Cox's Bazar**, depart **31 Dec 2026** (tomorrow), return **2 Jan 2027** (+2 days), **1 Traveller**, **Economy**, **Regular Fare**. Submit is a 56×56 orange icon-only button with no `aria-label`/`title`; mobile shows a full-width orange **Search Flight** and a "01 Traveller · 1 Adult · Economy" row.

| Field | Behaviour / rule (observed) |
|---|---|
| Trip type | Radios `OneWay` / `Return` (default) / `Other`. One Way hides return date. Multi City shows two legs (DAC→CXB, CXB→JFK New York; 31 Dec / 2 Jan), **Add More Flight**, and submit label **Search**. |
| From / To | MUI Autocomplete, both placeholders "Flying from Airport/City". Value shows city above a hint block `DAC / Dhaka / Bangladesh, Hazrat Shahjalal International Airport (DAC)`. Swap button; hover/focus shows "Clear". Typing fires `GET /api/v1/flight/search/airport?name=`. **Desktop popper never opened in headless** (`aria-expanded=false`, no listbox; Enter left the draft "dha"); same as prior. |
| Airport picker (mobile) | Full-screen dialog: title `Dhaka - Cox's Bazar`, subtitle `Round Trip`, From/To inputs, 7 default suggestions (DAC, CXB, JFK, BKK, KUL, CGP, CCU), "7 Suggestions"; rows = IATA / city / "Country, Airport (IATA)". Typing `dubai` → DXB, DWC, XNB, "3 Suggestions". |
| Dates | `react-dates` popover: **two months** (Dec 2026 + Jan 2027) for round trip with start/end/span highlight; labels "Choose … as your check-in date"/"Selected as start date"; past days "Not available", **today selectable**; footer **Apply**; unlabelled nav arrows; no fare hints. One-way opens one month. No maximum horizon visible. |
| Travellers | Popover: **Adults 12 years & above**, **Children From 5 to under 12**, **Kids From 2 to under 5**, **Infants Under 2 years**; unlabelled `−/+` icon buttons; **Done**. Caps observed: adults max **7**; children max **6** with 1 adult; at 7 total steppers stop; infants max = adults (1 with 1 adult, 7 with 7). Inferred: adults+children+kids ≤ 7, infants ≤ adults, infants on top. |
| Cabin | Separate trigger/menu: Economy, Premium Economy, Business, First Class (URL `class=Economy`, API `cabinClass=ECONOMY`). |
| Fare type | Radios: **Regular Fare** (`NOT_SELECTED`, default), **Student Fare** (`STUDENT`), **Umrah Fare** (`UMRAH`) → URL `occupation`. No extra fields. **Server rule:** Student + child/infant → HTTP 400 `E_INVALID_DATA`, "Please provide valid input. STUDENT should not select child or infant". UI does not block or disable the steppers. |
| Submit | Builds `/flight-search`; after a 400 from `initialize` the tab ended on `/flight` with no visible error (mechanism unclear). Same origin=destination is accepted in the URL and renders "We didn't find any suitable option for your search!" — no client-side same-airport check observed. |

## Network/API observations

Home load fires anonymous GETs: `/api/v1/global-currency-config`, `/api/v1/ads`, `/api/v1/lifestyle/shop/{top-selling-brands,global-categories,items/top-selling-products}`, `/api/v2/hotel/place-autocomplete?keyword=`, `/api/v1/transfer/places/find-all?term=`, `/api/v1/esim/country/list`, later `/api/v1/country`, plus `/api/v2/flight/advance-search?origin=DAC&destination=CXB&depart=2026-12-31` (`{max:null,min:null,fare:[]}`). Airport lookup `GET /api/v1/flight/search/airport?name=` → 201 `response:[{city,iata,name}]`, `name` = "Country, Airport (IATA)". Quality quirks re-confirmed: `dha` → only Dhahran DHA; `bangkok` → 7-letter pseudo-code `BANGKOK` with `\r\n`; `dubai` → DXB, DWC, XNB ("Dubai Airport(XNB) (XNB)"); `dhaka` → DAC; `sylhet` → ZYL.

Search URL (default round trip, keys alphabetical, defaults included):

`/flight-search?adult=1&child=0&child2To5Count=0&child6To12Count=0&class=Economy&depart=2026-12-31&depart=2027-01-02&destination=CXB&destinationAirport=Bangladesh%2C%20Cox%27s%20Bazar%20Airport%20%28CXB%29&destinationCity=Cox%27s%20Bazar&infant=0&occupation=NOT_SELECTED&origin=DAC&originAirport=Bangladesh%2C%20Hazrat%20Shahjalal%20International%20Airport%20%28DAC%29&originCity=Dhaka&tripType=Return`

Mapping: `adult`; `child2To5Count` = Kids; `child6To12Count` = Children; `infant`; `child` is always 0 in every observed URL (apparently legacy; mapping inferred); `class`; `occupation`; `tripType=OneWay|Return|Other`; `depart` repeated per leg; `origin`, `destination`, `originAirport`, `destinationAirport`, `originCity`, `destinationCity` repeated per leg for multi-city.

Backend flow: `GET /api/v2/flight/search/initialize?cabinClass=ECONOMY&currency=BDT&departureDates[]=…&destinations[]=…&numOfAdult=1&numOfChild=0&numOfInfant=0&numOfKid=0&occupation=NOT_SELECTED&origins[]=…&tripType=ONEWAY|RETURN|MULTICITY` → 201 `{searchId, timeInterval:5, createdAt}`. Then `POST /api/v2/flight/search/available-flights?searchId=…` with `{"page":1,"limit":10}`, later `{"sortBy":"CHEAPEST","page":1,"limit":10}`, → 200 with `viewerCount`, `progressBar` (0→0.95→1), `totalFlightsCount`, `timeRemaining` (~1804 s), `matchedFlights[]`, `filters{}`. UI polled every 5 s; DAC→CXB one-way for 31 Dec settled at **23 Available Flights** in ~11 s (৳6,566–12,308, 4 carriers; Cheapest/Earliest/Fastest tabs; "Price Includes VAT & Tax"; "Remaining 29:23"). Student request with 7 adults + 7 infants → 400 `E_INVALID_DATA`; direct repeats → 401 `E_UNAUTHORIZED` / 429 `E_RATE_LIMIT_EXCEEDED [RL29]`.

### Home modules (page order)

1. **Hero** — ocean photo, `Welcome to ShareTrip!` / `Find Flights, Hotels, Visa & Holidays`; no CTA. 2. **Search card**.
3. **Exclusive Offers** — 11 cards (Super Deal Saturday, CBC flights, Saint Martin, bKash ৳300 cashback, SCB×Singapore, IPDC Ucchash, Nagad, bKash domestic, Stellar Card, bKash hotels, Southeast Bank) → `/promotions/:slug`; carousel *(prior: 3-up)*.
4. **AD slot** labelled `AD` (D3 Trophy banner) before Hot Deals.
5. **Hot Deals** — 6 cards (Flight Add-ons, Meghna Bank 0 % EMI, Student fares, GPStar in Bengali, Hotel campaign, Flight campaign) → `/promotions/:slug`.
6. **Best Hotels for Your Next Trip** — 9 cards (name, stars, review count) → `/hotel-deals/:slug/:code?request-origin=home_page`.
7. **Search Top Airlines** — 20 linked tiles (logo + name) → `/airline/:slug`: Biman, US-Bangla, NOVOAIR, Air Astra, Emirates, Singapore, Malaysia, Qatar, Saudia, Air India, Gulf Air, Turkish, Thai, Cathay, China Southern, SriLankan, AirAsia, Etihad, IndiGo, Air Arabia.
8. **Most Popular Destinations** — 9 cities with "N Hotels Available" → `/hotel-search?checkInDate=2027-01-06&checkOutDate=2027-01-09&cityName=…&countryName=Bangladesh&currency=BDT&limit=10&nationality=BD&numberOfGuestsInRooms=[…]&offset=0&regionId=…`; `countryName=Bangladesh` is emitted even for Bangkok/Singapore (bug).
9. **Explore Bangladesh** — 6 counts (Cox's Bazar 97, Gazipur 12, Sreemangal 6, Dhaka 43, Chittagong 36, Sylhet 44) → same hotel-search template.
10. **Our Tour Packages for You** — 9 packages (Maafushi, Kolkata, Kuala Lumpur, Singapore, Dubai, Kathmandu, Riyadh, Toronto, Bangkok), rating + reviews → `package-search?cityCodes=["<id>"]&offset=0&limit=10`.
11. **Grow Your Business with ShareTrip Shop** — partner banner → `partner.sharetrip.net`.
12. **Top Domestic & International Routes** — Domestic/International toggle; 6 domestic Dhaka routes (CXB, JSR, CGP, ZYL, BZL, SPD) → `/flight-routes/dhaka-to-…-air-ticket-price`; no fares (15 international per prior).
13. **Your all-in-one Travel App** — copy, app image, App Store `apple.co/2Y0DdLx`, Play Store `tinyurl.com/y62lftzl`.
14. **Footer** — MoCAT 0012432, IATA 42340012, DBID 402489389; Explore (About Us, Terms & Conditions, FAQ, Hotel Sitemap); Services (Flight, Hotel, Shop, Holiday, Visa, Gift Card); 12 payment marks; ask@sharetrip.net, hotline 13701, WhatsApp +880 1958 391164, Dhaka lounge + Chattogram office with map links; 7 accreditation groups; "Copyright © 2026. ShareTrip."

## Uddol comparison (file refs)

| ShareTrip function | Uddol today | Gap / ref |
|---|---|---|
| Defaults: round trip, tomorrow, 1 adult, economy | One-way default, depart today+14, return +5 (`src/lib/search-query.ts:16-28`; `search-widget.tsx:76-116`) | Date seed/trip default differ; home destination cards omit `depart` → dead-end on "Pick a departure date" (`page.tsx:158`, `content/home.ts:37-48`) — PH-02 |
| One Way / Round Trip / Multi City (live, 2+ legs) | Multi City selectable but "Soon", submit blocked, no legs (`search-widget.tsx:34-38,146-166,277-281`) | P0 |
| Regular / Student / Umrah + Student rule | Absent from UI, `SearchQuery`, URL, API (`src/lib/types.ts:53-63`; `search-query.ts`; `backend/app/routers/catalog.py:34-46`) | P0 |
| Adults/Children/Kids/Infants; 7 total, infants ≤ adults | Adults 12+, Children 2–11, Infants <2; limits 9/8/4, total ≤9, infants ≤ adults (`travellers-popover.tsx:13-24`; `search-query.ts:104-117`) | No Kids band; caps differ; mock has only adult/child/infant fare buckets |
| Autocomplete + swap + popular list | 160 ms debounce, keyboard listbox, `/api/catalog/airports` (26 airports) (`airport-combobox.tsx:9-113`) | Better ARIA/keyboard; tiny catalog, no aliases/city grouping/popular list; no mobile full-screen picker |
| Date picker | Native `<input type="date">`, min today, max +330 days (`search-widget.tsx:46,333-390`) | No 2-month range picker/hints; Uddol has an explicit horizon ShareTrip does not |
| 12-tab service shelf | 4 tabs; non-flight tabs show "Coming soon" (`search-widget.tsx:27-32,454-479`) | Intentional; no Hotel/Umrah/Lounge/eSIM/etc. |
| Search URL/API | `from,to,depart,return,adults,children,infants,cabin`, `tripType=one_way` or `round_trip`; SSR GET `/api/flights/search` (`search-query.ts:16-28`; `flights/search/page.tsx:150-203`) | Different names; no `occupation`; stateless vs initialize + 5 s poll |
| Offers | 3 static "Sample offer" cards (`page.tsx:191-235`; `home.ts:50-69`) | No promo records/slugs/live API |
| Airlines | 10 fallback carriers, colour codes, marquee, no links (`airline-strip.tsx:8-19`) | ShareTrip: 20 linked airline pages with logos |
| Hotels / tours / routes / app / partner | 4 destination cards only (`page.tsx:139-189`) | No hotel deals, Explore BD, packages, routes toggle/SEO pages, app badges, partner banner |
| Header / footer | 5 links, Sign in + Agency sign-up, 3-column footer, placeholder contact (`site.ts:21-72`; `site-header.tsx:61-195`) | No dropdowns/currency; no licences, hotline, offices, accreditation marks (`proofs` empty, `site.ts:29-32`) |
| Validation | 330-day horizon, different airports, infants ≤ adults, total ≤9 (`search-query.ts:62-119`) | Keep stricter rules; add Student rule; ShareTrip accepts same airport and returns empty |

## FastAPI implications

P0 = blocks a core search path; P1 = home parity once content/API exists; P2 = optional.

| # | Pri | Gap | Change / FastAPI data need |
|---|---|---|---|
| 1 | P0 | Home destination cards dead-end | Add default `depart` (or route through widget defaults) in `page.tsx` links; no API change |
| 2 | P0 | Fare type missing | Add `fareType` (regular / student / umrah) to `SearchQuery`, `buildSearchParams`, validation, `/api/flights/search`, mock `search_flights`; map to ShareTrip-style `occupation`; Student ⇒ children/kids/infants = 0 with a 422 message; reflect in mock fares/filters |
| 3 | P0 | Multi-city not connected | Either implement leg arrays in URL/API (repeated `depart`/`from`/`to`), results grouping and server validation, or keep it gated; needs provider sign-off |
| 4 | P0 | Thin airport catalog | `/api/catalog/airports`: more airports, `aliases[]`, `country`, city grouping, `popular` flag (DAC, CXB, JFK, BKK, KUL, CGP, CCU), empty `q` returns popular, rank city > code > name > country, dedupe; tests for `dha`, `dhaka`, `bangkok`, `dubai` |
| 5 | P1 | Traveller parity | Decide 3-band (current) vs 4-band; if 4-band, add `kids` to types/URL/API/fares and caps (adults 1–7, A+C+K ≤ 7, infants ≤ adults) |
| 6 | P1 | Offers need records | `GET /api/catalog/offers` (title, summary, slug, category, validUntil, `sample` flag) + `/offers/[slug]`; keep honest labelling |
| 7 | P1 | Routes/airline discovery | `GET /api/catalog/routes?scope=domestic or international` (6 domestic + 15 intl, labels, slug); add `slug` to `/api/catalog/airlines`; `/flight-routes/...` + `/airline/...` pages (no live fares) |
| 8 | P1 | Trust facts | `proofs` contents are client-supplied (licences, hotline, offices, accreditation); render only supplied items |
| 9 | P1 | Slow-provider session | ShareTrip international runs 30–60 s with initialize + poll; Uddol's 6 s SSR/12 s client timeouts would fail. If the provider is async: `POST /api/flights/search/sessions` → `{searchId, timeInterval}`, `GET/POST /api/flights/search/sessions/{id}` (progress, page, sortBy, filters), 30-min TTL + rate limits |
| 10 | P2 | Date picker, currency, app, 12 tabs, hotels/tours | Range picker with Apply; currency only if SGD prices exist; app badges only if apps exist; hotels/tours only with inventory API; feature flags in `/api/meta` (`multiCity`, `fareTypes`, `offers`, `hotels`) |

`/api/meta` should advertise fare-type/multi-city availability so the widget can hide rather than fake unconnected options; validation stays server-authoritative. No ShareTrip data, assets or endpoints should be proxied.

## Evidence, limits & open questions

Evidence: `data-01-home.json` (home DOM/text/links/API), `data-02/03/04/07` (defaults, caps, dates, search URL/API, results, invalid URL), `data-05` (airport probes), `data-06` (mobile), `data-08` (rules), `data-09` (multi-city), `shots/` (desktop, mobile, results).

Limits: the desktop airport popper would not open in headless (third confirmation); option lists were verified only via the mobile dialog + API. Direct `initialize` probes returned 401/429; only UI-generated calls are reliable. The currency popover did not open. "Add More Flight" (third leg), International route toggle, Umrah traveller rules and `/hotel`, `/holiday`, `/visa`, `/shop` pages were not exercised. `child` meaning and the child-count mapping are inferred; the total-7 cap comes from stepper clamping; the date horizon maximum is unverified.

Open questions: Which provider search/fare contract will Uddol use (Regular/Student/Umrah are product lines, not the Saver/Smart/Flex families in the mock)? Adopt 4-band travellers and a 7-person cap? Does the live provider need async initialize/poll? Should the Student rule exist in mock until live inventory?
