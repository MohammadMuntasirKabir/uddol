# 15 — Flight search + results: canonical functional specification

Read-only synthesis of wave-1 reports 01–10 and Uddol source (HEAD `d031037`); no live pass, no edits. Tags: **L** live-observed 2026-12-30; **C** bundle/code-derived in wave-1; **P** prior-only (2026-12-29; GoZayaan was Cloudflare-blocked). Sites: **GZ** GoZayaan, **ST** ShareTrip, **FT** Firsttrip, **TO** TakeoffBD, **FG** FlyGhuri.

## Canonical functional model (widget + results + fares)

All five are one archetype: **tabbed home widget → asynchronous search session → filterable itinerary cards → per-itinerary branded-fare ladder → quote hold → authenticated booking**. "Canonical" = done by ≥4 of 5; outliers named.

### Search widget

| Capability | Canonical behaviour | Evidence |
|---|---|---|
| Service shelf | Tabs above one real flight form; non-flight tabs navigate to vertical routes | GZ 4 swap in place (01); ST 12 scroll/route (03); FT 5 → `/hotel`… (05); TO nav-only (06); FG 2 (07) |
| Trip types | One Way / Round Trip / Multi City; **Round Trip default** on 4 of 5; multi-city = per-leg From/To/date rows + add-city | GZ One Way default, 5 legs max, leg 1 prefilled (01); ST Return, 2 legs + Add More, repeated params (03); FG Round Trip, fixed 2 legs (07); FT/TO visible but inert (05, 06) |
| Dates | 2-month custom calendar (range for RT), past days disabled; per-day lowest fare + "Fare is indicative · From BDT 4,849 · Per Adult" where supported | GZ `4.8K`/`152.8K`, footer total, pre-departure days disabled in return picker (01); FT 7 date-pair tiles + Pricing Table (05); ST/TO/FG plain; FG clears return when departure passes it (07) |
| Airport lookup | Server autocomplete from 1 char, popular list on empty focus, **city nodes wrapping airports** (`type: city\|airport`); city commit = "All airports" | GZ 8 popular, nested city rows (01); ST flat `{city,iata,name}`, 7 popular, quirk `dha`→DHA (03); FT/TO bulk-download 8,564/8,515 rows, filter client-side (05, 06, 09); FG bundled (07) |
| Travellers | Steppers with age bands + total; 3 bands (12+, 2–11, <2) or 4 (12+, 5–11, 2–4, <2); caps provider-specific | GZ 3 bands, adult stops at 5 (01); ST 4 bands, total 7, infants ≤ adults (03); FG 4 bands, adult stops at 9 (07); FT/TO 3 bands + `childrenAges[]` (05, 06) |
| Cabin & fare type | 4 cabins (GZ Economy/Business only); fare type is a **search-level product line**, default Regular, with rules | ST Regular/Student/Umrah, Student+child/infant → 400 (03, 04); TO/FT Regular/Student, FT blocks Student domestic (05, 06); FG adds Senior (07); GZ none (01) |
| Preferred airline | Optional single-carrier preference at search, not a result filter | FG combobox (07); FT/TO API only (05, 06) |
| Validation & URL | Field-level message + focus, submit blocked; search inputs only in URL, never filters/sort | Uddol strongest (`search-query.ts:62-119`); GZ tint-only/silent (01); FT reads state (05); GZ `trips=` repeated (01); ST `occupation` + repeated legs (03); FT/TO `type…fare_type` (05, 06); FG repeated legs (07) |

### Results

| Surface | Canonical behaviour | Evidence |
|---|---|---|
| Execution | Init → poll or stream; 20–30 min quote TTL; batched cards; count grows | GZ `search/`→`legs/` 3 s→`legs/fares/` (02, 09); ST init→`available-flights` 5 s, `timeRemaining` 1799 s, 23 flights/11 s (03, 04); FT/TO SSE + 401→`sxsrf` retry, 1800 s (05, 06); FG GET init, 20 min `expire_at` (07) |
| Header | Summary bar + Modify, "N Available Flights" + carrier count, "Price Includes VAT & Tax", countdown | 04–07 |
| Filters | Price range; stops; departure/arrival/return buckets; airlines with count + min fare; refundability; layover duration; baggage; layover airport; aircraft; flight no; RT flight type | All five: price, stops, airlines; ST has every group, server-backed (04); GZ lacks refund/baggage (02); FT/TO add aircraft (05, 06); FG flight-no (07) |
| Sorts | Cheapest (default) / Fastest / Earliest, each showing best value; optionally Combo | GZ 2 (02); ST 3, server-side (04); FT 4 incl. Combo, Earliest no-op (05); TO 4+ (06); FG 3 (07) |
| Airline strip | Carrier chips with cheapest fare, doubling as filter | ST, FT, TO, FG (04–07); not GZ |
| Card | Airline, flight no, times/airports, duration, stops + hub, +1 marker, fare name, baggage, refund label, price, seats-left, coupon/strike, points, Select / View Fares / View Details | 02, 04–07 |
| Round-trip pairing | One pre-combined card with both legs and combined price; optional split; Onward/Return filter tabs | GZ + "Select Flights Individually" off by default (02); ST one Select (04); FG 160 Selects (07); FT/TO per-direction View Prices (05, 06) |
| Strip / hold | Fare-per-date strip + "Explore Fares" (GZ/FT); visible countdown + server expiry | GZ 9 dates, table/graph (02); FT 7 date pairs (05); ST 29:45, FT 29:43, TO 29:59, FG ~20:00; GZ TTL only |
| Branded fares | Optional 3–4 ladder, carrier-specific names, cheapest preselected, one priced unit per direction | GZ 4 cards (02); ST modal only if flag, one option seen (04); FT/TO same four: 4,849 / 6,349 / 9,000 / 12,050 (05, 06); FG "View Fares" unopened + RBD inventory `Y9 B9 H9…` (07) |
| Rules / breakdown | Baggage per segment/pax, refund + change fee tables by timing, service charge, base+tax(+AIT)+discount=total, per pax type | GZ drawer 20,867+14,870=35,737 intl, 3,224+1,625=4,849 domestic, fees "from BDT 23,366/20,617", BDT 1,000 service (02); ST inline tabs (04); FG 4 tabs, AIT 15 (07); FT/TO View Details (05, 06) |
| Details | Segment timeline: carriers, flight no, aircraft, terminals, times, layover, change-aircraft; cabin, RBD, fare basis | GZ (02); FG RBD Q, terminal D, 738 (07); ST "Class Q-Q (Q)" (04); FT terminal D (05) |
| Add-ons / seats | None on results; post-auth booking steps only | GZ bundle components (02); ST 5-step (04); FT/TO 4-step (05, 06); no GZ web seat map or meal purchase (02) |
| States | Skeleton → explicit empty; GZ filter-empty renders blank | 02–07; Uddol strongest (`flight-results.tsx:468-614`) |

## Cross-site feature matrix

● yes · ◐ partial/broken/variant · ○ no (01–07 live, 09 network, 10 baseline).

| Capability | GZ | ST | FT | TO | FG |
|---|:-:|:-:|:-:|:-:|:-:|
| In-place service tabs | ● 4 | ○ nav 12 | ○ nav 5 | ○ nav | ○ 2 |
| Trip types incl. multi-city editor | ● 5 legs | ● 2 legs | ◐ inert | ◐ inert | ◐ fixed 2 |
| Fare types | ○ | ● R/S/U | ● R/S | ● R/S | ● R/S/Sr/U |
| 4-band travellers (kids) | ○ | ● | ○ | ○ | ● |
| Preferred airline | ○ | ○ | C only | C only | ● |
| Per-day fares in calendar | ● | ○ | ● | ○ | ○ |
| City/airport grouped autocomplete | ● | ◐ flat | ○ bulk | ○ bulk | ○ bundled |
| Server-backed filters/sort | ○ | ● | ◐ | ◐ | ◐ |
| Price-range filter | ● | ● | ● | ● | ● |
| Schedule buckets (dep/arr) | dep (+ret) | dep+arr | dep×2 | dep+arr | dep/arr |
| Airlines facet, min fare | ● | ● 21 | ● | ● | ● |
| Layover duration filter | ● 4 | ○ | ● 0/15+ | ● 0/15+ | ● 0–1 h |
| Baggage / aircraft / layover-city | ○ / ○ / ○ | ● / ○ / ● | ● / ● / ○ | ● / ● / ○ | ● / ○ / ○ |
| Refundability filter | ○ | ● radio | ● | ● | ◐ badge |
| Flight-number filter | ○ | ○ | ○ | ○ | ● |
| Sorts (incl. Earliest) | 2 | 3 | 4 (1 no-op) | 4+ | 3 |
| Airline cheapest strip | ○ | ● | ● | ● | ● |
| Branded fare ladder | ● 4 | ◐ 0–1 | ● 4 | ● 4 | ◐ RBD list |
| Fare rules / breakdown API | ● | ◐ bundle | ● | ● | ◐ 401 |
| Round-trip pre-combined card | ● + split | ● | ● | ● | ● |
| Hold countdown | ○ TTL | ● 30 m | ● 30 m | ● 30 m | ● 20 m |
| Seats-left / coupon-strike | ○ / ○ | ○ / ● | ● / ● | ● / ● | ● / ● |
| Filters or sort in URL | ○ | ○ | ○ | ○ | ○ |
| Points badge | ● | ● | ● | ● | ○ |

## Conflicts/uncertainties resolved

| # | Conflict | Resolution |
|---|---|---|
| 1 | `10` says GZ has fare types "(per SYNTHESIS)"; `01` live widget has none (Adult/Child/Infant + Economy/Business only) | GZ = **no fare type**; 4-of-5 feature |
| 2 | `00-MASTER-GUIDE.md:75` claims a Uddol "fare type select"; source has trip types only (`search-widget.tsx:27-38`, `types.ts:53-63`; no `fareType` in `src/` or `backend/`) | Doc drift; Uddol has **no fare type** (gap P1-5) |
| 3 | `03`/`04` rank fare-type P0; `10` ranks it P2 | **P1**: changes inventory, but the default Regular one-way/round-trip path works without it. Multi-city likewise P1 (3 of 5 ship it broken) |
| 4 | ST branded fares described as a feature (`04`) but only one option ("Economy -", BDT 33,129) ever observed | ST = flag `isBrandFareAvailable` with **0-or-1** option live; 4-option ladder is GZ/FT/TO only |
| 5 | FT/TO Multi City visible but inert; API still accepts `routes[]` (05, 06, 09) | UI ≠ API capability; canonical UI is a live leg editor (GZ) |
| 6 | GZ "From BDT 4,849 · Per Adult" vs round-trip 9,698 (01) | Per-adult **per direction**; `4.8K` is one adult, one leg |
| 7 | GZ API `refundable:true` vs UI "Refundable **with charges**" (02); ST/FT/TO "Partially Refundable" | 3-state (no / with fee / yes): model `refundable` + `refundFee` + label, not a bare boolean |
| 8 | Caps disagree: ST total 7, FG adult 9, GZ adult 5, Uddol 9/8/4 | No standard; caps are provider/UI policy. Keep Uddol's, expose in `/api/meta` |
| 9 | FT "Earliest" did not reorder (05 open question); "Best value" exists only in Uddol | Unresolved; canonical sorts are Cheapest/Fastest/Earliest. Keep Best value only as an explicit local score (`flight-results.tsx:143-157`) |
| 10 | GZ fare-calendar endpoint is prior-only (09); `01` captured the grid but not the call | Grid existence is L (`01`); endpoint semantics are **P** (`02`, `09`) |
| 11 | FT filter efficacy unverified (`05`: divs, count unchanged after a click) | Treat FT/TO client filtering as unproven |
| 12 | `10` calls Uddol's URL filters "Done (advantage)"; `02` notes `router.replace` → SSR re-render per click | Shareable but **re-fetches** (gap P1-10) |

## Uddol gap list (P0–P3, file refs)

P0 blocks live search→book; P1 launch parity; P2 next; P3 later. "API" = FastAPI/data need.

| # | Pri | Gap | Files | API / data need |
|---|---|-----|-------|-----------------|
| 1 | P0 | No live inventory; deterministic sample (`sampleData:true`) | `backend/app/routers/catalog.py:31-62`; `backend/app/catalog.py:646-746`; `src/app/(site)/flights/search/page.tsx:75-148` | Provider adapter behind existing GET; `searchId` + TTL; async only if provider polls |
| 2 | P0 | Fare families are ungrouped itineraries: 4 families generated as 4 separate flights; no selector, rules drawer or tax/fee split | `backend/app/catalog.py:364-373,553-639`; `src/lib/types.ts:32-48`; `src/components/flights/flight-card.tsx:129-144` | `fareFamilies[]` + `fareId`, rules, breakdown |
| 3 | P0 | Home destination cards omit `depart` → dead-end "Pick a departure date" (PH-02) | `src/app/(site)/page.tsx:158`; `src/lib/search-query.ts:79-83` | none |
| 4 | P0 | Selection is a display snapshot in sessionStorage; no fare id, expiry, revalidation or quote | `src/lib/selection.ts:11,159-167`; `src/components/flights/booking-view.tsx:218-314` | `POST /api/flights/quote` → `quoteId`, `expiresAt` |
| 5 | P1 | No fare type (Regular/Student/Umrah/Senior) in widget, URL, API or mock; no Student rules | `src/lib/types.ts:53-63`; `src/lib/search-query.ts:16-28`; `backend/app/routers/catalog.py:31-46`; `backend/app/catalog.py:646-657` | `fareType` field; Student ⇒ no child/infant; domestic restriction |
| 6 | P1 | Multi-city blocked end-to-end | `src/components/search/search-widget.tsx:160-166`; `src/lib/search-query.ts:75-76`; `backend/app/catalog.py:667-668` | `legs[]` (2–5) in API + validation |
| 7 | P1 | Filters thin: no price range, arrival/return time, layover, baggage, 2+ stops, aircraft; client-only | `src/components/flights/filter-panel.tsx:7-22,117-183`; `src/components/flights/flight-results.tsx:135-141` | Server facets: airlines[{count,minPrice}], minMaxPrice, stops, schedule, baggage, layover, aircraft |
| 8 | P1 | Sorts thin: no Earliest; Best value is a local score; no airline strip | `src/components/flights/flight-results.tsx:53-59,143-157` | `sortBy` enum + airline min fares |
| 9 | P1 | Itinerary model lacks segments, terminals, aircraft, RBD, cabin class, seats-left, coupon, points | `src/lib/types.ts:32-48` | Direction→segment schema; expiry, seats, promo pair |
| 10 | P1 | `router.replace` per filter/sort click triggers SSR re-search; SSR 6 s timeout vs references' 30–60 s polls | `src/components/flights/flight-results.tsx:262-276`; `src/app/(site)/flights/search/page.tsx:82` | Cached facets; client filter on hydrated set |
| 11 | P1 | Widget defaults differ from 4 of 5: one-way, today+14, return +5; return placeholder does not switch to Round Trip | `src/components/search/search-widget.tsx:86,114-117,355` | meta `defaultTripType` |
| 12 | P2 | No fare-date strip/calendar, per-day lowest fare or indicative total | absent from `flight-results.tsx` | `GET /api/flights/calendar`, cached 5–15 min |
| 13 | P2 | Airport catalog 26 rows, substring match only; no city grouping, popular list or aliases | `backend/app/catalog.py:749-760`; `src/components/search/airport-combobox.tsx:12,96-113` | `type`, `airports[]`, `popular`, aliases, region |
| 14 | P2 | No hold timer or fare expiry | absent | `expiresAt`, `searchTtl` in search + quote |
| 15 | P2 | Round trip is two lists; return leg has no filters | `src/components/flights/flight-results.tsx:726-785`; `backend/app/catalog.py:734-745` | Paired RT card with combined fare; optional split |
| 16 | P2 | 3-band travellers only; mock has adult/child/infant buckets only | `src/components/search/travellers-popover.tsx:21-23`; `src/lib/types.ts:26-30`; `backend/app/catalog.py:593-606` | Decide kids band; `kids` count + fare bucket |
| 17 | P2 | No preferred airline / carrier prefs | absent | `preferredAirlines[]` |
| 18 | P3 | Non-flight service tabs are "Coming soon" panels | `src/components/search/search-widget.tsx:27-32,463-479` | vertical routes (out of scope) |
| 19 | P3 | No seats-left, coupon or points on results | absent | provider-dependent; only if supplied |
| 20 | P3 | Client `validate()` does not enforce pax totals; only server does (client allows 9+8+4) | `src/components/search/search-widget.tsx:146-174` | none — align client to server |

## FastAPI/data implications

| Need | Change |
|---|---|
| Search adapter | Keep `GET /api/flights/search` as the facade; back it with an adapter (init → poll/stream → normalise) returning `{query,currency,searchId,expiresAt,facets,itineraries,return_itineraries,sampleData}`. Add async jobs only if provider latency exceeds the gateway timeout (09). Never forward `searchId`, `sxsrf` or SSE semantics |
| Itinerary v2 | `id`, `searchId`, `sequenceCode`, `expiresAt`, `directions[]`→`segments[]` (carriers, flight no, aircraft, terminals, local times, layover), `fareFamilies[]` (`fareId`, `brandName`, `cabin`, `rbd`, `fareBasis`, `price`, `base`, `tax`, `ait`, `serviceCharge`, `discount`, `total`, `baggage{carryOnKg,checkedKg,perPax}`, `refundable` + fee rules, `meal`, `milesPct`), `seatsLeft`, `coupon`, `strikePrice`, `points` |
| Facets & sort | Server computes `airlines[{code,name,count,minPrice}]`, `minMaxPrice`, `stops`, `schedule{departure[],arrival[],return[]}`, `baggage[]`, `layover[]`, `aircraft[]`, `refundable`; `sortBy=cheapest\|fastest\|earliest`. Stops the client deriving 12 groups |
| Fare endpoints | `GET /api/flights/fares/{searchId}/{sequenceCode}` (rules/baggage/breakdown) and `POST /api/flights/branded-fares` (direction-wise families), mirroring `fare-rules`, `brand-fares`, `BrandedFare` and GZ `legs/fares/` (02, 04, 05, 06, 09). Cache normalised rules per itinerary |
| Quote / hold | `POST /api/flights/quote` (`searchId` + fare ids) → `quoteId`, `expiresAt`, breakdown, change flags; booking drafts key on it. Server TTL 1800 s (ST/FT/TO) or 1200 s (FG), never a client-only countdown |
| Calendar | `GET /api/flights/fare-calendar?from&to&depart&return&tripType&adults` → `{days:[{date,minTotal}], indicative}`; cache 5–15 min; derive from mock when no provider calendar (01, 05, 09) |
| Fare type + multi-city | `fareType` in query, validation and mock; `legs[]` (2–5, non-decreasing dates, no blanks) replacing from/to/depart; advertise in `/api/meta` (`fareTypes[]`, `multiCity`) so the widget hides rather than fakes (03, 09) |
| Store & limits | Sessions and quotes need shared state (Redis/DB): TTL, single-flight keyed by criteria hash, per-IP limits. Today's limiter is in-memory, single-worker (10; master guide §5.1). Cache calendars, not searches |
| Mock parity | `backend/app/catalog.py` to emit 4 grouped fare families per itinerary with rules, segments, `seatsLeft`, expiry and `fareType`-conditional inventory, keeping `sampleData:true`; update `e2e/support/mock-api.ts` (still from/to/return/cabin only) |
| Envelope / errors | Translate upstream errors to `{status,status_code,message,request_id}`; 422 validation, 502 malformed upstream, `retry_after` for throttling; explicit "price changed / fare unavailable" codes for quote revalidation (GZ's booking modal is the precedent, 02) |

## Sources & limits

- **Read:** reports `01`–`10` in full; Uddol `src/lib/{types,search-query,selection}.ts`, `src/components/search/*`, `src/components/flights/*`, both flight pages, `backend/app/{catalog.py,routers/catalog.py,main.py}`, `00-MASTER-GUIDE.md`.
- **Not live-retested in this pass.** GZ's 2026-12-30 run was Cloudflare-blocked (`02`), so its results, fare-family, add-on and booking claims are **C/P** from the 2026-12-29 run and current bundles. Uddol's dev server 500'd during `01`; source was re-read here, correcting conflict 2.
- **Unresolved:** GZ advance-booking window, fare-hint refresh and child/infant caps; ST `child` param and Umrah rules; FT Earliest semantics and filter efficacy; FG max horizon, >2-leg multi-city, whether fare-rules 401 is deliberate; FlyBookingBD's real search, calendar, fare-rule, quote and booking contracts (only two auth routes exist today — 09, 10).
- **Scope:** a functional target only; Uddol's layout, copy and visual design stay its own. No reference markup, assets, endpoints or tokens should be copied. Priority deviations from `10-parity-baseline` are recorded in conflicts 3 and 12.
