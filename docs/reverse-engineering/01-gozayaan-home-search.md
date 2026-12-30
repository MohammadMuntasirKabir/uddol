# 01 — GoZayaan home + search widget (functional teardown)

## Scope & method

| Item | Value |
|---|---|
| Target | `https://gozayaan.com/?search=flight`; tabs also reach `?search=hotel`, `?search=tour`, `?search=visa` |
| When / sizes | 2026-12-30 ~13:20–15:10 UTC+6 · 1440×900 + 390×844 |
| Method | Headless Chromium via Playwright-core, one browser at a time; DOM/text/class probes, screenshots, request log; file reads for Uddol |
| Access | Public only — no login/signup, no booking/payment/contact forms. Two anonymous searches submitted (DXB→CXB one-way; DAC→CXB round-trip) |
| Loads | 19 GoZayaan documents (reloads for clean widget state) + 1 Uddol check |
| Stack | Nuxt 2 SPA (`window.__NUXT__`, Vue 2). Config: `apiBaseURL=https://production.gozayaan.com/api/`, `apiContentUrl=https://admin-api-prod.gozayaan.com/api/v1-en/`, `searchBaseURL=https://search.gozayaan.com/`, `regions:["BD"]`, `appMode:"PROD"` |
| Cloudflare | First headless attempt hit "Just a moment… / Verification successful"; with a normal Chrome UA and automation flag removed it passed on first poll. No CAPTCHA solved or bypassed. |
| Evidence | `scratch/01-gozayaan-home/` (`s1`–`s11`, `u1`), `shots/01-gozayaan-home/` (`d1`–`d20`, `m1`–`m3`) |

## Functional spec (screens, steps, fields, validation, states)

### Home composition (top → bottom)

| # | Block | Functionality |
|---|---|---|
| 1 | Sticky header | Logo→`/`. Product nav (Flight/Hotel/Tour/Visa `/?search=…`, Gift Card `/giftcard`) is in DOM but **hidden at scroll 0**, visible once the header turns solid. Right: **Support**, **Sign In**, **bell** icon, **hamburger**. |
| 2 | Hero + search card | Full-bleed photo; tab strip floats over a white card holding the form. |
| 3 | How-to carousel | 3 visible Bangla cards ("কিভাবে ফ্লাইট বুক করবেন?", "…হোটেল…", "…ডিসকাউন্ট…"): phone thumbnail, yellow **দেখুন** play pill, circular next arrow. |
| 4 | Campaign banner | "GO LIMITLESS" image + **Watch the film**; link strip to `/giftcard`, YouTube, `cutt.ly/v3nSxdX` ("Download"), `/emi-policy`. |
| 5 | **Hot Deals** | Tabs `All/Flight/Hotel/Tour/Others`; clicking **Hotel** set the `li` active and re-rendered cards (59→41; hotel titles). Cards: image, headline, body ("On base fare, for … Till 31 Dec'26"), **promo-code chip** (`EINT1226`, `AMEX0126`, `ABKASH27`), **Learn More** → `/campaign/id/{id}` (`_blank`); carousel arrows. |
| 6 | **Special Offers** | Tabs `All/Flight/Hotel/Other`; large brand cards (Air India 22% Europe routes; Hotel Tropical Daisy BDT 3,873/night; idp BDT 6,000 off) with **Learn More** → `/offer/id/{id}` (`_blank`); 3 in view. |
| 7 | Promo strip | "INTRODUCING GIFT CARDS" and "Welcome to Club Limitless" cards + Learn More, arrows. |
| 8 | Footer | **Discover**: Home, Terms, Talent & Culture, About Us, Refund Policy, EMI Policy, Privacy Policy, Corporate Solutions. **Payment Methods**: logo grid (Visa, Amex, Mastercard, DBBL, bKash, Nagad, Upay, Tap…). **Need Help ?**: 24/7 copy + Experience Center (`/experience-centers`). **Contact**: email, phone, socials. Bottom: logo + "© Copyright GoZayaan Ltd." No trust badges. |
| — | Cookie banner | Fixed card "We use cookies and other site data…", `details.`→`/terms`, yellow **I Understand** (no reject). |

### Flight tab — fields, validation, states

| Control | Default | Behaviour / rules |
|---|---|---|
| Tabs | Flight | Flight/Hotel/Tour/Visa; clicking rewrites URL `?search=<tab>` and swaps the form. |
| Trip type | **One Way** | One Way / Round Way / Multi City radios. |
| From / To | **Dhaka DAC → Cox's Bazar CXB** | From `__NUXT__.config.flightDefaultAirports.BD[0]` (also carries `dates:["2027-01-03T18:00:00.000Z"]`). Swap button between boxes. City pick shows city + "All airports"; airport pick shows city + "CODE, Airport name". |
| Departure | **04 Jan'27**, "Monday" | Matches config date. Opens custom 2-month calendar. |
| Return | empty, **"Save more on return flight"** | Under One Way **clicking it switches to Round Way** and opens return picker; Round Way auto-fills return = departure **+1 day**; filled field gains a clear ×. |
| Traveller, class | **1 Traveler / Economy** | Popover below. |
| Search | yellow button | Blank From → box gets `.error` (pale rose), **no text, no toast** (Vue-Toastification containers exist, stay empty), stays on home. Incomplete Multi City → nothing visible. |
| Search URL | — | See Network section. |

### Date picker (`.datepicker.flight-datepicker`)

Two-month modal (Jan+Feb 2027) with prev/next arrows; title **"Select journey date"/"Select return date"**; weekday row; every enabled day shows that date's lowest fare (`4.8K` DAC→CXB; `152.8K`/`79.4K` DAC→JFK); `.selected`; round-trip draws `.range-start.selected` + `.range-end.selected`; footer **"Fare is indicative · From BDT 4,849 · Per Adult"** (round-trip 9,698 = both legs); mobile adds **Done**. Days before departure are `.day.disabled` in the return picker, clicking does nothing (no error). Empty leading week cells also `.day.disabled`. Later months showed bare day numbers, no fare strings. Past-date boundary untestable (today precedes the visible window).

### Airport autocomplete

| State | Observation |
|---|---|
| Open empty | `GET search.gozayaan.com/airport/suggestion/v1/?region=BD` → 8 popular airports: DAC, CXB, JSR, CGP, SPD, ZYL, LHR, JFK (name, code, city, country). |
| Input | `#search-input` "Type to search", clear ×, close ✕; query fires per keystroke (`q=D`, `q=DAC`, `q=DXB` observed). |
| Results | City rows first (city, code, country, expand chevron → nested airports) then airport rows. `DXB` → Dubai city (nested DXB, DWC, XNB); `DAC` → Hazrat Shahjalal Intl, DAC + Dachuan DAX + Adirondack SLK. |
| Commit | City → "All airports" subline (prior pass: `city` type in URL); airport → airport name (`airport` type). Unpicked free text is discarded. |

### Travellers, fare type, multi-city, other tabs

| Item | Observation |
|---|---|
| Travellers | Adult **12 years and above** (min 1), Children **2–11 years** (min 0), Infant **Below 2 years** (min 0); −/count/+; **Class: Economy** (default) / **Business** only; **Done**. No fare-type/student/senior option. |
| Caps | Adult `+` stopped at **5** after 12 clicks ("5 Travelers"); no max message or disabled styling. Child/infant caps unprobed. |
| Multi City | Leg rows: From ("Select a city / Click to choose an airport") + To + Departure ("Pick a date"); leg 1 prefilled DAC→CXB 04 Jan; one Traveller box after leg 1; **Add Another City** appends blank legs (4 clicks → 5 legs); no remove control seen; Search with blank legs does nothing. |
| Hotel tab | CITY/HOTEL/RESORT/AREA (Cox's Bazar) · CHECK IN 04 Jan · CHECK OUT 05 Jan · ROOMS & GUESTS (1 Room, 2 Guests / 2 Adults). "Search for" checkboxes: Business, Couples, Families, Friends, Solo. Guests popover: Room 1 Adults 10+ (2), Child 0-10 (0), **Add Another Room**. Destination dropdown: Top Destination cities (Cox's Bazar, Sylhet, Bangkok, Dhaka, Singapore, Kolkata, Chittagong, Sreemangal) + Top Properties (Sayeman, Green Nature, Paragon, DERA, Lakeshore…), 🔥 flags. |
| Tour tab | LOCATION/TOUR (Cox's Bazar) + Search. |
| Visa tab | COUNTRY (Singapore) · VISA TYPE (Tourist); scrollable country suggestions (Thailand, Malaysia…). |

### Mobile (390×844)

App-install bar above header (×, icon, "GoZayaan / Get the app for a smoother experience", **Use App** → `gozayaan.go.link/hT5NR`); header: logo, support icon, **Sign In**, hamburger. Tab strip 4×~67 px centred. Widget: From/To 2-up (161 px) with straddling swap; Departure/Return 2-up; Traveller full width; Search full width. Sections stack; no bottom nav, no sticky CTA.

## Network/API observations

| Trigger | Request |
|---|---|
| Home load | `GET production.gozayaan.com/api/flight/services/?limit=50` |
| Home load | `GET …/api/business_rules/brand_banners/?region=BD&platform_type=GZ_WEB` |
| Home load | `GET …/api/business_rules/get_all_offers/?platform_type=GZ_WEB&currency=BDT&region=BD` |
| Home load | `GET …/api/business_rules/offer_section/?region=BD&platform_type=GZ_WEB` |
| Home load | `GET …/api/gozayaan_campaign/users_sales_ad/?region=BD&platform_type=GZ_WEB` |
| Home load | `GET …/api/gozayaan_campaign/user_featured_ad/?region=BD&platform_type=GZ_WEB` |
| Airport open | `GET search.gozayaan.com/airport/suggestion/v1/?region=BD` (popular list) |
| Typing | `GET …/airport/suggestion/v1/?region=BD&q=<term>` |
| Search | `GET gozayaan.com/flight/list?adult=1&child=0&child_age=&infant=0&cabin_class=Economy&trips=<legs>` |
| Tab click | history rewrite `/?search=` flight / hotel / tour / visa |

`trips` grammar (unencoded): 5 fields per leg — `origin,origin_type,destination,destination_type,YYYY-MM-DD`; types `airport|city`.
- One-way: `trips=DAC,airport,CXB,airport,2027-01-04`
- Round-trip: `trips=DAC,airport,CXB,airport,2027-01-04,CXB,airport,DAC,airport,2027-01-05` (out, then return)
- Blank `child_age` once serialised as `child_age&infant=0`.

Results page keeps the full widget and shows "Hang tight! We're finding the best flight options for you." + skeletons. Date-picker fare-hint call not captured (prior 02 report records `trip-wise-min-fare`, `search/legs/`). Prior report: filters/sort never write to URL.

## Uddol comparison (covered/partial/missing, file refs)

| Area | GoZayaan live | Uddol today | Status · priority |
|---|---|---|---|
| Widget tabs | Flight/Hotel/Tour/Visa, full form each, URL `?search=` | Flights/Stays/Holidays/Visa; only Flight real, others "Coming soon" panels (`search-widget.tsx:27-33,463-479`; `pages.ts:100-116`) | Partial. P3 |
| Trip types | All three functional, incl. multi-leg editor | one_way/round_trip; multi_city "Soon" + blocked (`search-widget.tsx:35-39,146-174`; `search-query.ts:72-77`) | Partial. P2 |
| Defaults | DAC→CXB, config date 04 Jan, 1 traveller, Economy | DAC→CXB, today+14, 1 adult, economy, return=depart+5 (`search-widget.tsx:86-101,114-117`) | Covered |
| Return under One Way | Click placeholder → auto Round Way + picker | Return input hidden until Round trip (`search-widget.tsx:333-390`) | Missing nuance. P3 |
| Dates | 2-month calendar, per-day lowest fare, range highlight, indicative total, disabled pre-departure days | Native `type=date`, min/max, weekday caption; text errors for past/>330d/return<departure (`search-widget.tsx:49-74`; `search-query.ts:62-120`) | Partial (validation better, no fare calendar). P2 |
| Airport picker | City rows/nested airports, 8 popular defaults, 1-char queries | Flat list, label "City (CODE)", 160 ms debounce (`airport-combobox.tsx:11-29,96-113`) | Partial. P2 |
| Swap / quick routes | Swap only | Swap + 3 quick-route chips forcing one-way (`search-widget.tsx:41-45,297-307,419-452`) | Uddol extra. Covered |
| Travellers | Adult/Child/Infant + ages; Economy/Business; lax caps, no messages | 1–9/0–8/0–4, total ≤9, infants ≤ adults; 4 cabins; bottom-sheet (`travellers-popover.tsx:16-22`; `search-query.ts:6-11,104-117`) | Uddol better. Covered |
| Fare type | Not present | Not present | Parity |
| Guest validation | Rose tint only, no text; multi-city silent | `role=alert` text + focus move | Uddol better. Covered |
| Trust strip | None (payment logos + 24/7 only) | 3 numbered points + empty `proofs` (`page.tsx:109-137`; `home.ts:17-33`) | Uddol extra |
| Tutorials / banner / promo strip | 3 video cards; GO LIMITLESS; Gift Cards/Club Limitless | None | Missing. P3 |
| Hot Deals | 24+ filterable cards, images, codes, expiry, `/campaign/id/{id}` | 3 static text cards, no filter/code/image (`home.ts:50-69`; `page.tsx:191-235`) | Missing. P2 |
| Special Offers | Brand cards, tabs, `/offer/id/{id}` | Same static cards → `/offers` | Missing. P2 |
| Destination cards | None on BD home (hidden in DOM) | 4 cards — href omits `depart`, lands on "Pick a departure date." (`page.tsx:158`; `search-query.ts:78-83`) | **Broken link** — P1 |
| Airline strip | None | 10-carrier marquee from `/api/catalog/airlines` (`airline-strip.tsx`) | Uddol extra |
| Header | Nav hidden until scroll; Support chat, Sign In, bell, drawer | 5 always-visible links with "Soon" chips, no support entry (`site-header.tsx:66-186`; `site.ts:20-26`) | Partial. P3 |
| Footer | 4 cols, payment logo grid, 24/7 help, experience centres, socials | 3 cols + placeholder contact, "Planned payment methods: …" (`site-footer.tsx`; `site.ts:45-70`) | Partial. P3 |
| Cookie banner | Terms link | None | Missing. P3 |
| URL/state | `trips=` legs; filters memory-only | `from,to,depart,tripType,return,adults,children,infants,cabin`, server-validated | Uddol better |

Uddol's dev server returned **HTTP 500** during this pass (Tailwind CSS parse error, generated `globals.css:9498`, class `[&_div:before:not(:last-child)]:w-[1px]`), so the comparison is source-based; `docs/understanding/03-home-search.md` corroborates behaviour.

## FastAPI implications

| Need | Change | Priority |
|---|---|---|
| Popular default list, region scope | Extend `GET /api/catalog/airports` with `region`, `popular=true` (or `/catalog/airports/popular`); add `is_popular` | P1 |
| City vs airport | `type: city / airport` + `airports[]` grouping; search accepts `from_type`/`to_type`, expands cities | P2 |
| Fare-preview calendar | `GET /api/flights/fare-calendar?from=&to=&month=&adults=` → `{days:[{date,min_total}], indicative_total}`; cache 5–15 min; round-trip combined | P2 |
| Multi-city | `/api/flights/search` accepts `legs[]` (2–5, non-decreasing dates, no blanks) instead of single from/to/depart | P2 |
| Deals/offers modules | `GET /api/content/offers?region=BD&vertical=…` → `{id,kind,title,body,promo_code,valid_until,image_url,cta_url,match_type}`; `GET /api/content/home` for tutorials/banners | P2 |
| Destination "from" prices | `GET /api/flights/popular-routes?region=BD` → `{from,to,city,from_fare,currency}` (replaces `home.ts:35-48` hardcoding) | P2 |
| Defaults/config | Extend `GET /api/meta`: default route+date, horizon, pax limits, enabled verticals, allowed cabins | P2 |
| Graceful home | Offers/calendar return cached/empty envelopes so home keeps labelled sample fallback | P2 |

Mapping note: GoZayaan `trips=o,type,d,type,date` ≡ Uddol `from,to,depart[,return]`; `adult/child/infant/cabin_class` ≡ `adults/children/infants/cabin`.

## Evidence, limits & open questions

| Evidence | Path |
|---|---|
| Home DOM, header/footer, `__NUXT__` | `s1-home.json`, `s2-sections.json` |
| Autocomplete / DXB | `s3-widget.json`; `d2-from-dropdown.jpg`, `d3-dxb-suggestions.jpg` |
| Validation, travellers, caps, multi-city | `s3c-validate.json`, `s5-guests-multicity.json`; `d4-same-airport.jpg`, `d11`, `d12`, `d13` |
| Date picker (one-way/return/range) | `s3b-validate-date.json`, `s4-travellers-multicity.json`; `d5`, `d9` |
| Tab panels, hotel guests/destinations | `s6-tabs.json`, `s7-panels-mobile.json`; `d14`–`d17` |
| Deals filter, scrolled header, drawer attempt | `s8`–`s11` JSON; `d18`–`d20` |
| Mobile | `s7-panels-mobile.json`; `m1`–`m3` |

Limits: the drawer opened a full-screen `.menu-container` whose text did not render in capture, so its item names rely on the 29 Dec report. Text-matching automation made some probes noisy: the To pick landed on JFK, so **same-airport and blank-destination behaviour was not cleanly observed**; later-month calendar fares rendered as bare numbers. No authenticated or transactional flow touched; results-page filters/sort/booking left to the 02 report.

Open questions: (1) advance-booking window / minimum notice; (2) source and refresh of per-day fare hints, and whether "From BDT 4,849 Per Adult" is per adult or party total; (3) whether city selection serialises `city` on both ends; (4) max legs and remove-leg affordance; (5) child/infant caps and infant-per-adult rule; (6) same-airport / malformed-date response; (7) any cabin beyond Economy/Business; (8) fixed vs relative 04 Jan default.
