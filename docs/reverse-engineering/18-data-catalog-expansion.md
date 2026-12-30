# 18 — Data & catalog expansion specification

Scope: specification only (read-only review of `catalog.py`, `mock_provider.py`, `schemas.py`, `src/lib/types.ts`, `bd-geo.ts`, `content/home.ts`, tests/E2E fixtures, reports 01–10). No reference payloads, proprietary datasets or scraped content; use synthetic, client-supplied or openly licensed data with attribution.

## Current data inventory & limits

`catalog.py` (764 lines) is inline literals: **26 airports** (8 BD, 18 intl, 15 countries) with `code, city, name, country, domestic, utcOffsetMinutes, lat, lon, timezone`; **20 airlines** (`code, name, color`); **28 fixed route prices** (10 domestic, 18 intl) plus distance fallbacks; **4 fare families** (Saver/Smart/Flex/Premium Flex); 4 cabins; BDT only. Three endpoints always return `sampleData: true`. No airport detail, city/country resource, route inventory, fare calendar, facets, holidays, offers API or data provenance.

Limits:

- **Search:** substring match over `code/city/name/country` in insertion order; no aliases, ranking, city grouping, popularity, region, limit; blank `q` returns the mutable module list. References offer 8–12 popular defaults and city-grouped nodes (reports 01/03).
- **Thin model:** no segments, aircraft, terminals, layovers, fare basis/RBD, taxes/fees, change/cancel rules, per-pax baggage or expiry; refund binary; one baggage kg number. Max one stop; carriers picked by country/region heuristics (GF unreachable).
- **Routes:** price table, not inventory; any pair of the 26 airports generates results; no carrier map, frequency, seasonality or per-route band.
- **BD geo:** frontend-only `bd-geo.ts` (8 divisions, 64 districts, zones for 14; labelled sample); backend accepts free-text `division/district/zone`, no thana. **Content:** `home.ts` static 4 destinations/3 offers; airline strip has 10-name fallback.
- **Contracts:** raw dicts, no response models (auth-only `schemas.py`); TS `Airport` omits `lat/lon/timezone/utcOffsetMinutes` the API sends. E2E fixture has 6 airports, shortened names, `resetAvailable: true` vs backend `false`; unit tests assert 10/12 counts, 4 family names, 650 pairs, `q=cox → [CXB]`, `q=dubai → [DXB]`.

## Target datasets (size, fields, source/licence options)

| Dataset | Size & required fields | Source / licence | Validation |
|---|---|---|---|
| **Airport master** | ~8–9k IATA airports (refs: 8,564 / 8,515), scheduled-service or large/medium filter. `code, icao, name, city, cityId, countryCode, country, region, timezone, utcOffsetMinutes, lat, lon, type, aliases[], isPopular, domestic, active, updatedAt`; city groups `{id,name,countryCode,airports[]}`. | OurAirports (public domain); OpenFlights (ODbL); GeoNames (CC-BY 4.0); IANA tz (public domain); ISO 3166. No reference API or 865 KB blob. | `^[A-Z]{3}$` unique active code; 4-letter ICAO; lat/lon bounds; `ZoneInfo` resolves; ISO country; `domestic == (countryCode=="BD")`; city exists; dedupe/quarantine invalid rows; startup integrity test. |
| **Countries & cities** | ~249 ISO countries (FlyGhuri listed 197 with `id,name,iso,iso3,flag,phone_code`); 2–5k cities. Country `iso2, iso3, name, dialCode, region, flagEmoji`; city `id, name, countryCode, region, lat, lon, timezone, airportCodes[], aliases[], isPopular`. | ISO 3166; GeoNames (CC-BY); OurAirports. Flags as emoji, no assets. Reference uses country→city (FlyGhuri auth) and airport/city nodes (ShareTrip/GoZayaan search); expose both. | Unique ISO/slug ids (don't reuse FlyGhuri numeric ids); airport↔city↔country references resolve; English/Bangla aliases. |
| **Airlines** | ~800–1,200 active IATA carriers (FlyGhuri 817) + 20 current popular. `code, icao, name, countryCode, slug, logoUrl|null, color, alliance?, isPopular, active`. | OurAirports/OpenFlights (ODbL); IATA/ICAO directories and logos are licence-restricted: use monograms/owned SVGs, never reference CDN assets. | `code` `^[A-Z0-9]{2}$` (2A, 6E) unique; ICAO 3 letters; country resolves; unique slug; merge duplicates; no defunct active rows. |
| **Route inventory** | 200–600 curated published OD routes + hub graph: `origin, destination, carriers[], distanceNm, baseFare, currency, frequencyPerWeek, typicalDurationMinutes, isDirect, viaHubs[], seasonal, source, verifiedAt`, derived `slug`. | OpenFlights `routes.dat` (ODbL, historic) as seed; curated airline route announcements with citations; else synthetic hub graph. No ShareTrip route lists or GDS/NDC schedules. | Endpoints exist/differ; carriers active or via hub; distance ±2% haversine; fare ≥ 0; one canonical undirected record; dated source. |
| **BD geo** | 8 divisions, 64 districts, ~495 upazilas + metropolitan thanas. `divisions[{code,name,bnName,districts[{code,name,bnName,upazilas[{code,name,type}],thanas[]}]}]`, version. | ISO 3166-2:BD; BBS/data.gov.bd; OCHA HDX boundaries (CC-BY); GeoNames (CC-BY); Bangladesh Post Office postcodes (public). | 8/64 totals asserted; every district in one division; unique codes per parent; enum `upazila|thana`; versioned; signup keeps free-text provider keys but validates/normalises labels. |
| **Holidays** | 15–25/year, 2025–2028 (optionally destination countries): `date, name, bnName?, type(public|optional|religious|bank), isPublic, year, countryCode, estimated, source, sourceUrl`. | Cabinet/MoPA gazette (public record); open-source `holidays` package (MIT) as cross-check; lunar dates materialised per year. | ISO dates; unique `(date,countryCode,type)`; no invented recurrence; `estimated` when ungazetted; weekend Fri/Sat returned separately. |
| **Fare families** | 3–4 per carrier/cabin: `id, carrier, code, name, cabin, rank, refundable, changeable, cancelFee, changeFee, baggage{checkedKg,checkedPieces,carryOnKg}, mealIncluded, seatSelection, lounge, milesPct, fareBasis, rbd, rules[]`. | Synthetic templates by carrier type (full-service/LCC, domestic/intl); Uddol-authored rule text (airline branded-fare text is copyrighted); sample-labelled names. | Contiguous ranks; prices monotone by rank; fees/baggage ≥ 0; fee presence coherent with changeable/refundable; all families priced per itinerary. |
| **Fare calendar** | Derived 90–330 days: `date, minTotal, currency, available, isHoliday?, holidayName?`; metadata `cheapestDate, range, sampleData`. | Computed from same mock search or live adapter (references: 91/90/72 dates). | Within 330-day horizon; contiguous dates; minTotal ≥ 0; round-trip pairing documented; 5–15 min cache. |
| **Filter facets** | Computed: `price{min,max}`, `airlines[{code,name,count,minPrice}]`, `stops{value,count}`, departure/arrival windows, `layoverBuckets` (0–2h/2–5h/5–10h/10h+), `baggage`, `refundable`, `aircraft[{code,name,count}]`, `fareFamilies`. | Computed, no dataset. | Recompute per filter, excluding own dimension; buckets exhaustive; unknown values deterministic 422/ignore. |
| **Offers/home** | 10–50 offers, 3–10 banners, derived top airlines/lowest fares. Offer `id, slug, kind(flight|hotel|tour|visa|bank|general), title, summary, body?, promoCode?, validFrom, validUntil, imageUrl, ctaUrl, regions[], verticals[], featured, sortOrder, status, sample`; home `banners[], promotions[], topAirlines[], lowestFares[], breakingNews[]`. | Uddol-owned JSON/CMS or client-supplied copy; owned/open-licensed images (e.g. Unsplash/Pexels, stored locally); no reference creatives/codes/logos; bank promos need legal approval. | Unique slug/code; `validFrom ≤ validUntil`; status enum; CTA allowlist (internal/https); image exists; hide expired; lowest fare reproducible by search. |

## Search & ranking semantics

**Normalisation:** NFKD-fold, lower-case, strip punctuation/diacritics; alias list includes English/Bangla forms (`Dhaka`, `Dacca`, `ঢাকা`, `Zia International`); precompute search keys at load.

**Airport query** (`GET /api/catalog/airports`): tiers — 0 exact IATA; 1 exact alias/city; 2 city prefix; 3 name prefix; 4 alias/token substring; 5 country/region substring. Within tier: `isPopular`, then scheduled-service size, then alphabetical. Deduplicate by code; return flat ranked list plus `cityGroups`. Blank `q` → popular defaults (8–12: DAC, CXB, CGP, ZYL, BKK, DXB, KUL, SIN, CCU, DEL, LHR, JED); `popular=true` explicit; `region=BD`; `limit` default 20/max 50 with `total` and `truncated`. One-character queries allowed. City-id expansion is out of v1: `from`/`to` stay IATA-only until city search is designed.

**Airlines:** popular, then route-inventory usage, then name; `q` on code/name/country/alias; paginate ~1k directory (`page`, `limit` ≤ 200).

**Sorts** (`sort` token, default `cheapest`): `cheapest` = party `totalPrice`; `fastest` = total journey minutes (out+return if paired); `earliest` = origin-local departure; `best` = documented `0.6·normPrice + 0.3·normDuration + 0.1·stops/2`, tie-break `(totalPrice, depart, id)`. Compare party totals, never adult unit price.

**Round-trip:** outbound filters apply to outbound and return filters (`returnWindows`) to return; layover uses max connection wait per direction; calendar uses fixed return offset or documents departure-only minima (`returnOffsetDays`).

**Filters (URL params, CSV lists):** `stops=0,1,2` (2=2+), `airlines=BG,BS`, `minPrice`/`maxPrice` (party total), `departWindows=00-06,06-12,12-18,18-00`, `returnWindows`, `maxLayoverMinutes`/`layoverBuckets`, `minBaggageKg`, `refundable=true`, `aircraft=ATR72`, `fareFamily`, `fareType=regular|student` (regular only unless rules added). Unknown enum → 422 envelope. Server returns filtered results plus facets; frontend keeps URL state.

## Mock generator changes

Load `backend/app/data/*.json` (~1–2 MB, optional gzip) once via stdlib loader; freeze, index by code/city/country, precompute search keys; expose `dataVersion` (`sha256` + counts) in catalog responses and `/api/meta`.

**Determinism:** split seeding — schedule `origin|destination|scheduleWeek` (carrier, flight number, slot, aircraft, stops; independent of cabin/pax) and fare `origin|destination|depart|cabin|fareType|family|salt`; separate return salt. `scheduleWeek` (ISO week or 7-day block) lets flight numbers/times recur daily while prices vary.

**Route-driven:** carrier candidates from route inventory or home-country/hub rules; allow 0, 1 or 2 stops via hub graph, detour ≤ 1.35× direct; prefer hub-routed options over empty only when inventory permits; stable flight numbers per carrier/schedule; duration = haversine air time + taxi (+60–150 min per connection); local times via origin/destination `ZoneInfo` with offsets. Assign fleet aircraft (`ATR72`, `738`, `320`, `789`, `77W`) deterministically.

**Fares:** 3–4 `fares[]` per flight option from templates (full-service: Saver/Smart/Flex/Premium Flex; LCC: Saver/Flex/Premium); `base + tax + fees = unitTotal`; airport taxes (e.g. domestic BDT 300, intl BDT 800–2,500); child 75%, infant 10%; fees only on flexible products; product-specific baggage; RBD/fareBasis; optional deterministic `seatsLeft`/expiry. Keep `fareBreakdown` but add `baseFare/taxes/fees` summing to `totalPrice`.

**Calendar:** run the same search per date and take minimum party total; date factors: Fri/Sat +5–8%, gazetted BD holiday +10–25%, school-holiday windows. Cache per query. **Holidays/offers/geo:** direct JSON; `lowestFares` computed from search for the cheapest date in the next 30 days; no generated legal/offer copy.

## API/DTO shapes

Add Pydantic response models and typed loaders. Endpoints under existing envelope:

- `GET /api/catalog/airports?q=&region=&popular=&limit=` → `data:{airports, total, truncated, cityGroups}`; `GET /api/catalog/airports/{code}`; `GET /api/catalog/airlines?q=&page=&limit=`; `GET /api/catalog/routes?scope=&carrier=`
- `GET /api/catalog/geo/bd`; `GET /api/catalog/holidays?year=2027&country=BD`; `GET /api/catalog/fare-families?carrier=BG&cabin=economy`
- `GET /api/flights/search` adds `fareType`, `sort`, filters; returns `options` plus deprecated legacy `itineraries` during migration; `GET /api/flights/calendar?...`
- `GET /api/content/home`, `GET /api/content/offers?region=BD&vertical=flight`, `GET /api/content/offers/{slug}`
- `/api/meta` adds `fareFamiliesAvailable`, `calendarAvailable`, `offersAvailable`, `limits{horizonDays,maxAdults,maxTotalTravellers}`.

Airport: `{"code":"DAC","icao":"VGHS","name":"Hazrat Shahjalal International Airport","city":"Dhaka","cityId":"bd-dhaka","country":"Bangladesh","countryCode":"BD","region":"South Asia","aliases":["Dacca","Zia International","ঢাকা"],"domestic":true,"isPopular":true,"timezone":"Asia/Dhaka","utcOffsetMinutes":360,"lat":23.8433,"lon":90.3978}`.

Airline: `{"code":"BG","icao":"BBC","name":"Biman Bangladesh Airlines","countryCode":"BD","slug":"biman-bangladesh-airlines","color":"#1F6F4A","logoUrl":null,"isPopular":true}`. Route: `{"origin":"DAC","destination":"CXB","carriers":["BG","BS","2A"],"distanceNm":172,"baseFare":4200,"currency":"BDT","frequencyPerWeek":35,"typicalDurationMinutes":65,"isDirect":true,"seasonal":false,"source":"curated","verifiedAt":"2026-12-01"}`.

Flight option: `{"id":"BG-210-DAC-CXB-2027-01-15","airline":{"code":"BG","name":"Biman Bangladesh Airlines","color":"#1F6F4A"},"segments":[{"origin":"DAC","destination":"CXB","flightNumber":"BG 210","carrier":"BG","operatingCarrier":"BG","aircraft":"ATR72","depart":"2027-01-15T08:00:00","arrive":"2027-01-15T09:05:00","durationMinutes":65,"stops":0,"layoverMinutes":null}],"stops":0,"stopAirports":[],"durationMinutes":65,"fares":[{"fareId":"BG-210-20270115-SAVER","family":"Saver","cabin":"economy","fareBasis":"QSVR","rbd":"Q","refundable":false,"changeable":false,"baggage":{"checkedKg":20,"checkedPieces":1,"carryOnKg":7},"base":3900,"tax":300,"fees":0,"unitTotal":4200,"partyTotal":4200,"cancelFee":{"beforeDeparture":null,"noShow":null},"expiresAt":"2027-01-15T08:10:00Z"}]}`.

Search `data` adds `options`, `facets`, `total`, `sort`, `currency`, `sampleData`; facets: `{"price":{"min":4150,"max":12300,"currency":"BDT"},"airlines":[{"code":"BG","count":2,"minPrice":4690}],"stops":[{"value":0,"count":3}],"layoverBuckets":[{"value":"0-2h","count":1}],"aircraft":[{"code":"ATR72","count":2}],"baggage":[{"value":20,"count":3}],"refundable":[{"value":true,"count":1}]}`.

Calendar: `{"from":"DAC","to":"CXB","tripType":"one_way","currency":"BDT","range":{"start":"2027-01-01","end":"2027-04-30"},"days":[{"date":"2027-01-15","minTotal":4690,"available":true,"isHoliday":false}],"cheapestDate":"2027-01-18","sampleData":true}`.

Geo: `{"version":"2026-12-01","divisions":[{"code":"DHAKA","name":"Dhaka","bnName":"ঢাকা","districts":[{"code":"DHAKA","name":"Dhaka","upazilas":[{"code":"DHAKA-SADAR","name":"Dhaka Sadar","type":"upazila"}],"thanas":[{"code":"GULSHAN","name":"Gulshan","type":"thana"}]}]}]}`. Holidays: `{"year":2027,"countryCode":"BD","weekend":["FRI","SAT"],"holidays":[{"date":"2027-02-21","name":"Language Martyrs' Day","type":"public","isPublic":true,"estimated":false,"source":"gazette-2027"}]}`. Offers: `{"offers":[{"id":"sample-first-trip","slug":"first-trip","kind":"flight","title":"A soft landing","summary":"Sample welcome offer","promoCode":null,"validFrom":"2027-01-01","validUntil":"2027-03-31","imageUrl":"/offers/sample.webp","ctaUrl":"/offers/first-trip","regions":["BD"],"verticals":["flight"],"featured":true,"sample":true}],"total":1}`.

**Frontend types:** extend `Airport` (`icao?`, `countryCode`, `cityId?`, `region?`, `aliases?`, `isPopular?`, `lat?`, `lon?`, `timezone?`); add `City`, `Country`, `Route`, `FareFamily`, `FlightSegment`, `FareOption`, `FlightOption`, `Facets`, `FareCalendarDay`, `Offer`, `HomeContent`, `BdDivision`; add `fareType`, filter fields, `sort` token to `SearchQuery`/`SearchResultsData`. Replace `bd-geo.ts` with a cached `/api/catalog/geo/bd` hook plus fallback; keep `home.ts` as fallback for `/api/content/home`.

## Impact on tests/E2E & migration

- **Unit tests:** drop the 650-pair full enumeration (8.5k² impossible) for a `FEATURED_AIRPORTS` subset; add snapshot integrity (unique/valid codes, 8/64 totals, route↔carrier/airport references, distance ±2%). Update fare-family tests for templates; schedule seed no longer varies by cabin; keep 10/12 counts only if generator retains them, else update assertions.
- **API tests:** `q=cox → [CXB]` and `q=dubai → [DXB]` need curated scheduled-service filtering or changed assertions (DWC/Sharjah may match); blank ≥20 and `q=zzz → []` remain. Add ranking tiers, popular defaults, aliases, city groups, limit/truncation, geo/holidays/offers, facet totals, calendar bounds and unknown-filter 422s.
- **E2E fixtures:** add handlers for all new `/api/**` paths (unmatched → 404 today); extend `AirportPayload` and `ItineraryPayload`/`FlightOption` with new fields, `fares[]`, segments and facet dimensions; fix `resetAvailable` drift. Preserve `Sylhet (ZYL)` combobox label or update locators. Home specs expecting 4 destination/3 offer cards need `/api/content/home` mocked identically or static fallback. Generate one shared sample snapshot for backend and E2E.
- **Rollout:** additive first. Phase 1 data files + enriched catalogs/geo/holidays + meta flags while legacy `itineraries` stays; Phase 2 `options`/`facets`/`calendar` behind flags; Phase 3 offers/geo API with fallbacks. Return `dataVersion`/ETag; include query+version in 300 s cache keys. Record ODbL/CC-BY attribution in `THIRD_PARTY_NOTICES.md`; keep snapshot scripts and source dates under `backend/scripts/`. No DB migration: only schemas, loaders, fixtures and tests change.

**Open decisions:** city-level search in v1; curated vs full provider snapshot; server-side live facets; when Student/Umrah fare types ship.
