# 00 — Uddol functionality parity matrix & build plan

Parent synthesis of **20 live/documented reverse-engineering reports** (`01`–`20`) against Uddol at HEAD `d031037`. Date: 2026-12-30. Evidence tags follow the reports: **L** = live-observed this pass, **C** = code/bundle-derived, **P** = prior-only (2026-12-29).

**Method:** two waves of 10 parallel subagents. Wave 1 live-browsed the five reference sites (functionality only; design stays Uddol's) and captured public network contracts; wave 2 covered the untouched verticals, produced consolidated functional specs, a FastAPI extension contract, a data-expansion plan, a design-adaptation guide, and an executed verification of the running app.

**Verified state right now:** web `http://127.0.0.1:3200` (Next dev) and API `http://127.0.0.1:8000` (mock) are running; all 16 routes return 200 (+ custom 404); all 9 API paths work in mock; `pytest` **180 passed**, ruff clean, `typecheck` + `lint` clean, Playwright **28/28** with `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium`. Two working-tree changes are ours: `.gitignore` (keeps 28 MB recon captures out of git/Tailwind) and `src/app/globals.css` (`@source not "../../docs";` — fixed a Tailwind-scanned-reference-CSS 500). No source logic changed; no commits made.

---

## 1. The reference archetype

All five sites are one product archetype:

**tabbed home widget → async search session (searchId, poll/SSE, 20–30 min TTL) → filterable itinerary cards → per-itinerary branded-fare ladder → quote hold → login-gated booking (travellers → add-ons → revalidate → payment → PNR).**

- **GZ** GoZayaan — Nuxt 2 SPA; richest widget/calendar/fare UI; 4 fare families; sign-in-gated booking; no fare types.
- **ST** ShareTrip — 12 service tabs, fare types (Regular/Student/Umrah), 4 traveller bands (Kids), searchId + polling API, branded fares flag, 5-step booking gate, deepest support/trust.
- **FT** FirstTrip — real /hotel, /holiday, /visa, /umrah verticals; OTP-first auth; SSE search; 4 branded families; 4-step booking gate.
- **TO** TakeoffBD — white-label Next.js OTA, same API family as FT (SSE, 401→sxsrf handshake); 200-flight inventory, 11 filter groups, 7 sorts; OTP-first auth; holidays/umrah empty; hotels API broken.
- **FG** FlyGhuri — cleanest auth (Individual + Business wizard, pre-register OTP, 2FA, Google, reset); fare types + preferred airline; 20-min TTL; login gate on Select; many site pages are placeholders/404.

Uddol today: static/SSR app with **one synchronous sample search**, 3 sorts, 4 filters, ungrouped fare families, no quote/hold, **no auth gate** on a preview booking page, browser-only session, mock login, disabled forgot-password, placeholder verticals, 26 airports / 20 airlines / 28 routes in inline data, 9 FastAPI endpoints.

---

## 2. Master capability matrix

Legend: ● yes · ◐ partial/variant · ○ no. Sites: GZ / ST / FT / TO / FG. Uddol status from the live verification (`20`): **Live** = works against mock/live proxy; **Sample** = sample data only; **Partial** = UI exists but incomplete/disabled; **Placeholder** = static coming-soon; **Missing** = absent.

### Search widget & home

| Capability | GZ | ST | FT | TO | FG | Uddol today | Pri | Backend need |
|---|:-:|:-:|:-:|:-:|:-:|---|---|---|
| Service tabs leading to real verticals | ● | ◐ nav | ◐ nav | ◐ nav | ◐ | Partial (Flight + 3 placeholders) | P3 | vertical endpoints |
| Round Trip default | ○ | ● | ● | ● | ● | Partial (One Way default) | P1 | meta default |
| Live multi-city leg editor | ● 5 legs | ● 2 legs | ◐ inert | ◐ inert | ◐ fixed 2 | Partial (blocked on submit) | P1 | `legs[]` in schema/API |
| Fare types (Regular/Student/Umrah/Senior) | ○ | ● R/S/U | ● R/S | ● R/S | ● R/S/Sr/U | Missing | P1 | `fareType` + rules in query/mock |
| 4 traveller bands incl. Kids | ○ | ● | ○ | ○ | ● | Missing (3 bands) | P2 | `kids` bucket |
| Preferred airline at search | ○ | ○ | C | C | ● | Missing | P2 | query field |
| Per-day fare calendar | ● | ○ | ● | ○ | ○ | Missing | P2 | `/api/flights/calendar` |
| City-grouped autocomplete + popular defaults | ● | ◐ flat | ○ bulk | ○ bulk | ○ bundled | Partial (26 flat airports) | P2 | airport master/cities API |
| Home merchandising (offers/deals/routes/airlines) | ● | ● | ● | ◐ | ● | Partial (static sample) | P2 | `/api/content/home`, `/api/content/offers` |
| Strong field validation/URL search state | ○ | ◐ | ◐ | ◐ | ◐ | **Done** (Uddol advantage) | — | keep |

### Results, fares & quote

| Capability | GZ | ST | FT | TO | FG | Uddol today | Pri | Backend need |
|---|:-:|:-:|:-:|:-:|:-:|---|---|---|
| Live inventory | ● | ● | ● | ● | ● | Sample only (`sampleData:true`) | **P0** | provider search adapter |
| Async session + searchId + TTL | ● | ● 30 m | ● 30 m | ● 30 m | ● 20 m | Missing | P0/P1 | session store + TTL (Redis later) |
| Grouped branded-fare ladder | ● 4 | ◐ 0–1 | ● 4 | ● 4 | ◐ RBD list | Missing (4 ungrouped itineraries) | **P0** | `fareFamilies[]`, `fareId` |
| Fare rules / baggage / tax breakdown | ● | ◐ inline | ● | ● | ◐ | Partial (price only) | **P1** | fare-rules endpoint / DTO |
| Quote, hold timer, revalidation | ● | ● | ● | ● | ● | Missing (sessionStorage snapshot) | **P0** | `/api/flights/quote`, `expiresAt` |
| Price-range filter | ● | ● | ● | ● | ● | Missing | P1 | facets |
| Stop / departure-time filters | ● | ● | ● | ● | ● | Partial (stops, 4 dep windows) | P1 | facets |
| Airline facet with counts/min fare | ● | ● | ● | ● | ● | Partial (airline checkboxes) | P1 | facets |
| Arrival / return time, layover, baggage, aircraft, refundability filters | ○–◐ | ● | ● | ● | ◐ | Missing (refundable only) | P1 | facets |
| Sorts: Cheapest / Fastest / Earliest (+ Best) | 2 | 3 | 4 | 4+ | 3 | Partial (Cheapest/Fastest/Best) | P1 | `sortBy` incl. earliest |
| Airline strip with cheapest fare | ○ | ● | ● | ● | ● | Missing | P1 | airline summaries |
| Round-trip pre-combined cards | ● | ● | ● | ● | ● | Partial (two separate lists) | P2 | paired legs model |
| Segments, terminals, aircraft, RBD, seats-left, coupon | mixed | mixed | mixed | mixed | mixed | Missing | P1 | itinerary v2 |
| Filter/sort state in URL | ○ | ○ | ○ | ○ | ○ | **Done** (but refetches each click) | P1 fix | client-only filtering/cache |
| Fare-per-date strip near results | ● | ○ | ● | ○ | ○ | Missing | P3 | calendar API |
| Add-ons/ancillaries (results stage) | ○ | ○ | ○ | ○ | ○ | Missing | — | post-auth only |

### Booking, payment, auth & account

| Capability | GZ | ST | FT | TO | FG | Uddol today | Pri | Backend need |
|---|:-:|:-:|:-:|:-:|:-:|---|---|---|
| Login gate before passenger details | ● | ● | ● | ● | ● | Missing (public preview) | **P0** | auth + bookings |
| 4–5 step booking flow (travellers → add-ons → pay → review) | ◐ 2 | ● 5 | ● 4 | ● 4 | ◐ | Partial (1 preview form, payment disabled) | **P0** | booking draft endpoints (mockable) |
| Per-pax traveller + contact forms | ● | ● | ● | ● | C | Partial (lead passenger only) | P1 | `Passenger`/`Contact` schemas |
| Add-ons (baggage/seat/meal/insurance) | ● | ● | ● | ● | C | Missing | P2 | add-on catalog/endpoints |
| Payment methods (card/bKash/Nagad/EMI/bank) | ● | ● | ● | ● | C | Missing (disabled) | P2 | payment contract (blocked) |
| Price revalidation + hold before payment | ● | ● | ● | ● | ● | Missing | **P0** | revalidate endpoint |
| Confirmation / PNR / invoice | ● | C | C | C | C | Missing | P2 | confirmation endpoint |
| Agency signup (16 fields) | — | ◐ agency | — | — | ◐ business | **Live/Mock**, contract drift | **P0 fix** | schema fixes (mobile/DR/zone) |
| Individual/consumer signup | ● | ● | ● | ● | ● | Placeholder ("coming soon") | P1 | blocked: provider contract |
| Business signup wizard (KYC/uploads) | — | ◐ | — | — | ● | Partial (single agency form) | P2 | provider upload endpoints |
| OTP timing | — | email link | OTP-first | OTP-first | pre-account email OTP | Partial (post-register 4-digit) | P1 | provider OTP semantics |
| Login: password + OTP/2FA | ● | ● | ● | ● | ● + 2FA | Mock only (live 501) | **P0** | provider login path/spec |
| Social login (Google/Apple/Facebook) | ● | ● | ● | ● | ● Google | Missing | P2 | OAuth exchange endpoints |
| Forgot / reset password | ● | ● | ○ | ◐ | ● | Disabled (501) | P1 | provider reset + reset page |
| Server-validated session / account | ● | ● | ● | ● | ● | Missing (browser-local) | **P0** | `/api/auth/session`, `require_user` |
| My bookings / saved travellers / profile | ● | ● | ● | ● | ● | Placeholder | P1/P2 | `/api/account/*` |
| Cancellation / refund / reissue flows | ● | ● | ● | ● | ● | Missing | P2 | post-booking APIs (blocked) |

### Verticals, content, trust

| Capability | GZ | ST | FT | TO | FG | Uddol today | Pri | Backend need |
|---|:-:|:-:|:-:|:-:|:-:|---|---|---|
| Hotels / stays search → detail → booking | ● | ● | ● | ○ broken | ○ placeholder | Placeholder | P2 | `/api/hotels` listings; provider later |
| Tours / holidays packages + inquiry | ● | ● | ● | ○ | ○ 404 | Placeholder | P2 | `/api/tours` |
| Umrah packages | ○ | ◐ | ● | ◐ empty | ○ 404 | Missing | P3 | `/api/umrah` or tours filter |
| Visa flows / listings | ● 5 countries | ● 5 + guides | ● 30 countries | ○ stub | ○ 404 | Placeholder | P2 | `/api/visa` |
| Gift cards / shop / corporate | ● | ● | ○ | ○ | ○ | Missing | P3 | content/listing endpoints |
| Offers & route landing pages | ● | ● | ● | ● | ◐ | Partial (3 static offers, no routes) | P2 | offers API, route pages |
| Help centre / FAQ / contact / support | ● | ● 13 cats | ● 31 FAQs | ● 13 FAQs | ◐ | Partial (5 FAQs, placeholder contact) | P1 | support content/API |
| Cancellation/refund policies & legal | ● | ● | ● | ● | ● | Partial (draft terms/privacy) | **P0** (PH-01) | publish real legal content |
| Trust: licences/IATA/MoCAT, payment logos, app links | ◐ | ● | ● | ● | ● | Missing (empty proofs) | P1 | trust config/content |

---

## 3. What "complete" means now

**Not complete.** Verified test/build quality is high and the foundation is solid, but functional coverage against the references is roughly a **search-results preview plus registration/OTP**, with placeholders for everything else. Summary of what actually works end-to-end:

- Works: home + search widget validation/URL state, sample results (10 domestic / 12+8 international itineraries) with 4 fare labels, filters/sort, booking preview (disabled payment), agency signup → OTP → mock login, account preview, 16 static pages, SEO plumbing.
- Stubbed/blocked: live inventory, grouped fare families/rules, quote/hold, auth-gated booking, payment, live login/reset, individual signup, 2FA/social, server sessions, bookings/account data, all verticals, support/legal/trust content.

Biggest P0s (feature parity + audit): **live inventory adapter; grouped fare family + rules/breakdown; quote/expiry/revalidation; auth-gated booking flow (mockable now); server session + live login contract; register contract drift; PH-01 (live signup on draft legal pages); home destination-card dead-end.** The complete list with evidence and file refs is in reports `15`, `16`, `17`.

---

## 4. FastAPI contract — the bridge for everything

Report `17` is the build-ready backend design (2,440 words). Shape:

- **Keep** the envelope `{status, status_code, message, data?, request_id?, error_code?}`, mock/live switch, limiter/guard, 64 KiB cap, single-worker state (Redis later).
- **Three classes:** *proxy* (auth endpoints bound to flybookingbd), *adapter* (`FlightProvider` protocol: search, poll, fare_families, rules, calendar, revalidate, create_booking, pay, cancel, get_booking), *local* (content, catalogs, geo, verticals). Never expire to reference wire formats (`searchId`/`sxsrf`/SSE stay inside the adapter).
- **Existing 9 endpoints** stay, with fixes: mobile/title/zone contract, consent logging, `remember` forwarding, `fareType`/`sortBy`, `Capabilities` in `/api/meta`, no-store on search, generalized rate rules (method+path), CORS `PATCH`/`DELETE`/`Idempotency-Key`.
- **~40 new endpoints** grouped:
  - Search/fares: `POST/GET/DELETE /api/flights/search/sessions`, `/api/flights/calendar`, `…/itineraries/{id}/fares`, `…/fares/{id}/rules`, `…/fares/{id}/revalidate`.
  - Booking (auth required): `POST /api/bookings`, `GET/PATCH /api/bookings/{id}`, `POST …/passengers`, `GET/PUT …/add-ons`, `POST/GET …/payment`, `POST …/cancel`, `GET …/confirmation`.
  - Auth/session/account: `register/individual`, `otp/resend`, `login/verify-otp`, `social/{provider}`, `reset-password`, `GET /auth/session`, `POST /auth/logout`, `refresh`, `GET/PATCH /account`, `/account/bookings`, `/account/travellers`.
  - Content/catalog: `/content/home`, `/content/offers`, `/catalog/cities`, `/catalog/countries`, `/catalog/airports/{code}`, `/catalog/airports/snapshot`, `/catalog/geo/countries|cities`, `/hotels`, `/tours`, `/visa`.
- **Mockable now (no client dependency):** everything search/fare/booking/account/auth-extra/content/catalog/vertical behind capability flags — this unblocks all UI work and contract tests. **Blocked on provider:** live login/token scheme, search/SSE/polling, calendar, fare rules, check-price, booking/PNR, add-ons, payment/PSP, cancel/refund, account endpoints, uploads, individual registration, OTP semantics, 2FA/social exchange, error-code catalogue. Live mode must return `501 CAPABILITY_UNAVAILABLE` for those and let `/api/meta.capabilities` tell the truth.
- **Data expansion (`18`):** 8–9k airport master (city grouping/aliases/popular), full countries/cities geo, valid BD division/district/upazila data, airlines, holidays, carrier fare families with tax/rule fields, derived 330-day calendar, facet generation, offers/home content — using open/licensed datasets (OurAirports, OpenFlights ODbL, GeoNames CC-BY, ISO, BBS/HDX) not copied site data.
- **Design adaptation (`19`):** keeps paper & ink; maps each feature to Uddol-native patterns (fare "ledger", rules slip, nearby-dates roll, StepFolio booking steps, inline auth gate, etc.), lists a11y/honesty rules and a 0–6 build order.

---

## 5. Recommended order of work

| Phase | Contents | Depends on |
|---|---|---|
| **0 — Fix & foundation** | P0 audit/contract fixes: mobile regex (`7488130556`), title `DR`, zone/geo, error-status mapping (`200 {status:false}` vs HTTP 429 cooldown), PH-01 legal gate, PH-02 destination-card `depart`, SEC3-01 proxy flag, contrast/target-size fixes; `error_code`, `capabilities` in `/api/meta`, `termsAccepted` consent; add missing tests. | nothing |
| **1 — Search & results parity (mock)** | search sessions + searchId + TTL; grouped branded-fare ladder + rules/breakdown; quote + expiry + revalidation; fareType (Regular/Student/Umrah), multi-city legs, fare calendar; price-range/layover/baggage/aircraft/arrival filters; Earliest sort; airline strip; paired round-trip cards; itinerary v2 segments; city-grouped airport autocomplete + popular; widget defaults; data expansion + fixture updates. | phase 0; report 17 DTOs |
| **2 — Auth, session & booking (mock)** | server sessions (`/auth/session`, logout, refresh) + `Authorization` wiring; login 2FA/social/reset surfaces behind capability flags; individual signup gated 501; auth-gated 4-step booking (draft → passengers → add-ons → payment mock → confirmation PNR); account/bookings/travellers endpoints and pages. | phase 0/1; client auth answers for live |
| **3 — Verticals & content** | Hotels search/results/detail, tours/holidays/Umrah, visa listings/flows, offers/route pages, help centre/FAQ, legal + trust/licence content, support/contact, account polish. | phase 2; client content/licences |
| **4 — Live provider** | `FlyBookingProvider` adapter against the real contract once supplied; replace mock search/fare/booking/payment/auth; Redis-backed session/hold/rate state; multi-worker; contract tests from sandbox fixtures. | client provider endpoints/PSP/credentials |

---

## 6. Decisions/deliverables needed from the client

1. **Provider contracts:** login (path, body, token scheme, refresh), individual vs agency registration, search/legs/polling, calendar, fare rules, check-price, booking/create, ancillaries, payment/PSP, PNR/confirmation, cancel/refund, account, uploads, OTP TTL/width/resend, error-code map, multi-city and Student/Umrah support.
2. **Validation rules:** mobile format (sample `7488130556` currently fails), allowed titles (`DR`?), canonical geo for division/district/zone, password policy, whether terms consent must be recorded.
3. **Legal/content:** real Terms/Privacy (PH-01), cancellation/refund policies, support channels, licence numbers (MoCAT/IATA/DBID), payment methods, offers/route content, imagery.
4. **Product calls:** which verticals are in scope first (hotels? visa? tours?), caps/defaults (round-trip default, traveller caps, Kids band), whether to keep Uddol's URL-persisted filters (client-side, no refetch), dataset licences.
5. **Ops:** single-worker until Redis; `--no-proxy-headers`/trusted-proxy config; PSP choice; hosting/domain for indexing/HSTS.

---

## 7. Report index (20 reports, ~43,000 words)

| # | File | Contents |
|---|---|---|
| 01 | `01-gozayaan-home-search.md` | GZ home + widget, calendar, autocomplete, deals, mobile |
| 02 | `02-gozayaan-results-booking.md` | GZ results/filters/fares/rules/booking/payment (P/C where CF-blocked) |
| 03 | `03-sharetrip-home-search.md` | ST home + widget, 12 tabs, fare types, traveller bands, APIs |
| 04 | `04-sharetrip-results-booking-auth.md` | ST results/branded fares/5-step gate/auth surfaces |
| 05 | `05-firsttrip-full.md` | FT verticals, widget, SSE search, results, OTP auth |
| 06 | `06-takeoffbd-full.md` | TO white-label API, 200-flight results, 11 filter groups, auth |
| 07 | `07-flyghuri-site-search.md` | FG home, widget, results/fare tabs, site pages, trust |
| 08 | `08-flyghuri-auth-deep.md` | FG individual/business signup, pre-OTP, 2FA, reset, session |
| 09 | `09-reference-network-apis.md` | Public API inventory + parameter/response shapes across sites |
| 10 | `10-parity-baseline.md` | Uddol live verification + 25-row preliminary parity matrix |
| 11 | `11-hotels-stays.md` | Hotel/stays functionality across references vs Uddol |
| 12 | `12-tours-holidays-umrah.md` | Tour/holiday/Umrah packages + inquiry flows |
| 13 | `13-visa-giftcard-shop.md` | Visa, gift card, shop, corporate functionality |
| 14 | `14-account-support-trust.md` | Booking management, refunds, help/FAQ, trust/licences |
| 15 | `15-flight-search-results-spec.md` | Canonical flight search/results spec + 20-item Uddol gap list |
| 16 | `16-booking-auth-spec.md` | Canonical auth/booking spec, provider fit, proposed schemas |
| 17 | `17-fastapi-parity-contract.md` | Full FastAPI extension contract, DTOs, TTLs, migration phases |
| 18 | `18-data-catalog-expansion.md` | Airport/city/airline/geo/holiday/fare data expansion plan |
| 19 | `19-design-adaptation-guide.md` | Uddol-native UX/design adaptation guide (paper & ink) |
| 20 | `20-verification.md` | Post-fix verification: routes, APIs, pytest, lint, E2E |
