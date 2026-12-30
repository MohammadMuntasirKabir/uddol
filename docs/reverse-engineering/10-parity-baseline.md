# 10 — Uddol parity baseline: live surface, capability checklist, preliminary parity matrix

## Method

Read-only baseline, 2026-12-30 (UTC+06), against the running dev stack: Next.js `http://127.0.0.1:3200`, FastAPI `http://127.0.0.1:8000` (`/api/health` → `mode: "mock"`). No source edited, no server restarted, no request to `flybookingbd`.

- **Pages:** HTTP GET on all 16 page routes, one missing route, and `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`; Playwright (`playwright-core`, `/usr/sbin/chromium`, fresh context, 1280×1000) for client-only states: signup tabs, results → Select → booking, login with a synthetic mock account, `/account`.
- **API:** `GET /openapi.json` enumerated 9 paths; live calls to health, meta, catalogs, one-way/round-trip/invalid search, register (valid synthetic 16-field payload), OTP verify (`1234`), mock login, bad login, forgot-password. One synthetic agency (`parity.baseline.<epoch>@example.com`) was created in mock memory; one invalid registration reproduced the contract sample mobile failure.
- **Prior evidence:** `research/SYNTHESIS.md`; feature inventories and IA/auth sections of reports 01–08; `research/09-flybookingbd-api`; `understanding/00-MASTER-GUIDE`, `09-audit-state`, `10-routes-content-matrix`, `11-verification-run`, `12-catalog-engine`, `13-api-integration-gap-map`; wave-2 results-funnel notes.
- **Limits:** “working” means working in mock/sample mode, not production-connected. Filters/sort URL sync and form submit paths not individually re-clicked are cited from docs/E2E. Rate limits not exhausted; live provider not exercised.

Legend: **●** present/verified; **◐** partial, preview, data-only or unenumerated; **○** absent/placeholder. Priority: **P0** blocks live booking/ship; **P1** launch-parity; **P2** next; **P3** later/optional.

## Uddol route/feature status matrix

| Route | HTTP | Live behaviour (probed) | Honest state |
|---|---:|---|---|
| `/` | 200 | Flight widget DAC→CXB; airport lookup calls catalog; one-way/round-trip, multi-city SOON; 4 destination cards, 3 sample offers, airline strip | Working (sample) |
| `/flights/search` | 200 | SSR + sample results; DAC–CXB 15 Jan 2027 → 10 cards, 4 fare families; filters (stops/time/airline/refundable), 3 sorts; URL state; “Sample fares … not bookable”; empty/multi-city states | Working (sample) |
| `/flights/book` | 200 | Empty state without selection; after Select: itinerary, lead-passenger fields, fare summary, “Continue to payment” disabled | Preview (disabled) |
| `/auth/signup` | 200 | “Travel agency” 16-field form; “Individual” tab says “COMING SOON”; agency form posts register/verify-otp; mock OTP 1234 | Working agency path (mock/proxy) |
| `/auth/login` | 200 | Form enabled; “Demo mode is on”; synthetic mock account signed in → `/account`; session in `uddol.session.v1` | Working in mock; live 501 without login path |
| `/auth/forgot-password` | 200 | Email input and button disabled; “Password reset isn't open yet.” | Disabled |
| `/account` | 200 | Signed-out CTA; signed-in agency profile, “Preview session … not server-verified”; no bookings/travellers/invoices | Preview (browser-local) |
| `/offers` | 200 | 3 static cards; “Sample — not redeemable”; no codes/detail pages | Sample static |
| `/stays` | 200 | “Stays · coming soon”; “not open for booking yet” | Placeholder |
| `/holidays` | 200 | “Holidays · coming soon” | Placeholder |
| `/visa` | 200 | “Visa · coming soon” | Placeholder |
| `/about` | 200 | Static agency/positioning copy, roadmap asides | Informational |
| `/contact` | 200 | `hello@uddol.example`, masked phone, placeholder note; page says email is the way to reach the team | Placeholder (PH-03) |
| `/faq` | 200 | 5 static entries | Informational |
| `/terms` | 200 | 4 sections; “Placeholder draft · final legal text pending” | Placeholder legal |
| `/privacy` | 200 | 3 sections; “Placeholder draft · final legal text pending” | Placeholder legal |
| `/definitely-not-a-route` | 404 | Custom “Page not found · Uddol” | Working |
| `/sitemap.xml` | 200 | Empty `<urlset/>` in dev; source gates 10 URLs behind production + `NEXT_PUBLIC_SITE_URL` | Dev-gated |
| `/robots.txt` | 200 | `Disallow: /` | Dev-gated |
| `/manifest.webmanifest` | 200 | 381 B; Uddol, `lang: en-BD`, icon.svg | Working |

Cross-route notes: catalogs return 26 airports / 15 countries / 20 airlines; search accepts one-way/round-trip but rejects `multi_city` (422); fare families exist as four itineraries (Saver/Smart/Flex/Premium Flex) with **no grouped selector, fare-rules drawer or tax/fee breakdown**; `/flights/book` is not auth-gated; header shows Stays/Holidays/Visa “Soon”; footer says “Planned payment methods: bKash · Nagad · Visa · Mastercard”.

## Reference capability checklist (from prior research)

| Capability | Checklist items across references |
|---|---|
| Flight search | Flight + service tabs (GZ 4, ST 12, FT 5, FG Flight/Hotel, TO flight-only nav); one-way/round-trip/multi-city (all); airport autocomplete (all; TO 8,515); date picker with per-day fares (GZ, FT) or plain (ST, TO, FG); travellers/cabin (all; ST adds Kids band); fare types Regular/Student/Umrah/Senior (ST, FT, TO, FG; GZ per SYNTHESIS) |
| Results | Cards with airline/times/duration/stops/price/fare (all); filters price, stops, airlines, schedule, baggage, refundability, layover, aircraft (all); 2–4+ sorts (GZ 2, ST 3, FT 4, TO 4+, FG); airline price strip (ST, FT, TO); fare-date strip/Explore Fares (GZ, FT); 30-min hold countdown (ST, FT, TO); points badges (GZ, ST, FT, TO); in-feed ads (ST) |
| Fare families | Side-by-side branded fares with baggage/refund/reissue/meal/miles, subtotal (GZ 4, FT 3, TO 4); rules/baggage/policy drawer or tabs (GZ drawer, ST tabs, FT/TO detail tabs); search-time fare type only (ST, FG) |
| Booking | Review page + itinerary + fare summary (all); passenger/contact forms (all); add-ons baggage/seats/insurance/SSR (ST, FT, TO, FG); auth gate/modal or 307 to signin (all); search/flight reference required (ST, FG `searchId`+`sequenceCode`); price hold (ST/FT/TO) |
| Payments | Cards + bKash/Nagad and bank marks (FT, TO, FG, ST); bank EMI/gift card (GZ, FT 17 banks, TO, FG); payment step/page (ST step 5, FG `/payment?token=`, TO `/payment`); wallet/credit (FG) |
| Auth variants | Email/password (all); mobile/password or mobile OTP (FT, TO); OTP-first registration (FT), inline email verify (FG); Google (all), Facebook (ST, FT), Apple (FT, TO); login 2FA/OTP (FG, TO, FT); agency wizard/docs/review (FG); individual signup (FG, FT, TO, GZ, ST) |
| Forgot/reset/session | Forgot (GZ, ST, FG; TO links to empty shells; FT uses Send OTP); reset-token page (FG); token verify session restore (FG); protected profile/payment routes → signin (FT, TO) |
| Account | Profile/my-bookings (FT, TO, FG `/reservations`); travellers/invoices/refunds (FT, FG); wallet/top-up/ledger/credit (FG); loyalty points/tiers (GZ points, FT Club); tickets/PNR import (FG); GZ/ST account areas not fully enumerated |
| Hotels/stays | Hotel search with dates/rooms/guests + preference chips (GZ); hotel search/results/deals (ST); hotel tab (FT); stubs (TO); `/hotel` coming soon (FG) |
| Tours/holidays | Tour tab/search (GZ); holiday/packages + Explore BD (ST); Holiday + Umrah tabs (FT); stubs (TO); absent (FG) |
| Visa | Visa tab + info/lead page (GZ); application/guide/transit/on-arrival pages (ST); visa tab (FT); stub (TO); no route (FG) |
| Offers | Deals/offers carousels with codes/detail pages (GZ 23+35); bank/bKash promos (ST 11+6); deals/promotions (FT 12, TO takeoff-offers); promo carousel + ad banners (FG 3) |
| Content/trust | Licence/accreditation footers (GZ, ST, FT MoCAT/IATA/DBID/ECAB/PCI, TO MoCAT/IATA/DBID/ATAB/Saudi, FG IATA/D&B); about/FAQ/terms/privacy/cancellation (all); contact/offices (all); blog/guides (ST, FT); app promos (GZ, ST, FT); cookie consent (GZ); support chat/WhatsApp/tickets (GZ, ST, FT, TO, FG) |
| Growth/SEO | Airline hub + route landing pages (ST `/airline/*`, `/flight-routes/*`; FT `/airline/*` + 24 routes); app deep links; referral/refcode (FG) |

## Preliminary parity matrix (capability x site x Uddol status x priority)

GZ=GoZayaan, ST=ShareTrip, FT=Firsttrip, TO=TakeoffBD, FG=FlyGhuri.

| Capability | GZ | ST | FT | TO | FG | Uddol status | Priority |
|---|:-:|:-:|:-:|:-:|:-:|---|---|
| Flight widget (trip types, airports, dates, pax/cabin) | ● | ● | ● | ● | ● | ● sample; multi-city blocked | P1 |
| Fare-type segmentation | ● | ● | ● | ● | ● | ○ | P2 |
| Fare-per-date strip/calendar | ● | ○ | ◐ | ○ | ◐ | ○ | P2 |
| Results cards + filters/sort | ● | ● | ● | ● | ● | ● sample (10 cards, 4 families) | P0 (live inventory) |
| URL-addressable filters/sort | ○ | ○ | ○ | ○ | ○ | ● docs/E2E + URL | Done (advantage) |
| Airline price strip | ○ | ● | ● | ● | ◐ | ○ | P2 |
| Fare families + rules/breakdown | ● | ◐ | ● | ● | ◐ | ◐ data only; no selector/rules | P2 |
| Result details/fare rules | ● | ● | ● | ● | ◐ | ◐ baggage + refund only | P2 |
| Booking review + passenger form | ● | ● | ● | ● | ● | ◐ preview, no submit | P0 |
| Booking auth gate + hold/reference | ● | ● | ● | ● | ● | ○ | P1 |
| Payments (cards/wallets/EMI) | ● | ● | ● | ● | ● | ○ footer “planned” | P0 |
| Registration variants (agency/individual, OTP, docs) | ◐ | ◐ | ● | ● | ● | ◐ agency + 4-digit OTP; individual soon | P1 |
| Login variants (password/OTP/2FA/social) | ● | ● | ● | ● | ● | ◐ mock password only | P1 |
| Forgot/reset password | ● | ● | ◐ | ◐ | ● | ○ disabled/501 | P2 |
| Session verify + protected routes | ◐ | ◐ | ● | ● | ● | ○ localStorage preview | P1 |
| Account (profile/bookings/travellers/invoices) | ◐ | ◐ | ● | ● | ● | ○ profile preview | P2 |
| Wallet/loyalty | ● | ◐ | ● | ◐ | ● | ○ | P3 |
| Hotels/stays | ● | ● | ● | ◐ | ○ | ○ placeholder | P2 |
| Tours/holidays | ● | ● | ● | ◐ | ○ | ○ placeholder | P2 |
| Visa | ● | ● | ● | ◐ | ○ | ○ placeholder | P3 |
| Offers/promo engine | ● | ● | ● | ● | ◐ | ◐ 3 static samples | P3 |
| Content/trust/licences/legal | ● | ● | ● | ● | ● | ◐ drafts, empty proofs, placeholder contact | P1 (PH-01 audit P0) |
| Support channels | ● | ● | ● | ● | ● | ○ placeholder email | P2 |
| Ancillaries (baggage/seats/insurance) | ◐ | ● | ● | ● | ● | ○ | P2 |
| Programmatic SEO pages | ◐ | ● | ● | ○ | ○ | ○ | P3 |

## Backend/FastAPI verification results

`GET /openapi.json` exposes exactly **9 paths**: `auth/forgot-password`, `auth/login`, `auth/register`, `auth/verify-otp` (POST); `catalog/airlines`, `catalog/airports`, `flights/search`, `health`, `meta` (GET).

| Endpoint | Live result | Verdict |
|---|---|---|
| `GET /api/health` | 200; `{status:true,status_code:200,message:"OK",data:{mode:"mock"}}`; `X-Request-Id`; `no-store` | Works |
| `GET /api/meta` | 200; `{name:"Uddol API",mode:"mock",loginAvailable:true,resetAvailable:false}`; `max-age=300, stale-while-revalidate=600` | Works; flags drive UI |
| `GET /api/catalog/airports?q=ZYL` | 200; one airport (ZYL, Sylhet, Osmani Intl, BD, tz, lat/lon) | Works |
| `GET /api/catalog/airports` | 200; 26 airports / 15 countries; 300 s cache | Works |
| `GET /api/catalog/airlines` | 200; 20 airlines (code/name/colour) | Works |
| `GET /api/flights/search` | 200; DAC–CXB 2027-01-15 → 10 itineraries, BDT, `data.sampleData:true`; 4 families; round-trip → 10+6; 422 same/unknown/past/multi-city; no Cache-Control | Works (sample) |
| `POST /api/auth/register` | 200 “OTP sent … (demo mode: use 1234)” for valid 16-field payload; 422 for sample mobile `7488130556`; pending mock user only | Mock works; contract drift |
| `POST /api/auth/verify-otp` | 200 “OTP Verification successfull…”; promotes pending user | Works in mock |
| `POST /api/auth/login` | 200 `demo_…` token, `token_type: bearer`, user `{email,title,firstName,lastName,companyName}`; wrong password 401 | Mock works; live 501 without login path |
| `POST /api/auth/forgot-password` | 501 “Password reset is not connected yet.” + `request_id` | Stub |

**Works vs stubbed:** working — health/meta, catalogs, deterministic sample search, agency register → OTP verify, mock login. Stubbed/absent — password reset, real login, live inventory, booking, payment. **No endpoint yet for:** live search/fare rules/fare calendar; passenger/booking/PNR; payment initiate/callback/refund; cancellation/reissue; session verify/refresh/logout and protected account routes; account profile/bookings/travellers/invoices; hotels/stays; holidays/tours; visa; offers; ancillaries; support/contact; loyalty/wallet; programmatic SEO data.

## Top gaps & open questions

**Top gaps**

1. **No live transaction path.** Provider supplies only register + verify; FastAPI has no search/booking/payment endpoint. Search is local sample (`sampleData:true`), booking is disabled preview, payment is footer copy.
2. **Fare-family parity is data-only.** Four families exist as ungrouped itineraries; no side-by-side selector, fare-rules drawer, or tax/fee breakdown.
3. **Auth is half-wired.** Agency signup works only mock/against a two-route provider; login has no live contract; forgot/reset 501; session browser-local; no social/2FA, individual signup, reset page or server-side consent. Contract drift (mobile sample 422, `DR`, zone, 4 vs 6 OTP digits) remains.
4. **Account depth missing.** No bookings, saved travellers, invoices, wallet, loyalty, tickets or protected routes; `/account` is a client profile preview.
5. **Verticals/ancillaries are placeholders.** Stays/holidays/visa static “coming soon”; offers sample; no seats/baggage/insurance; no multi-city; no support channel.
6. **Trust/content not launch-ready.** Legal drafts, placeholder contact, empty `proofs`; PH-01 (live PII signup on draft Terms/Privacy) is the standing audit P0. Sitemap/robots are dev-gated; destination cards dead-end (PH-02).

**Open questions**

- Provider contract and sandbox for login, search, fare rules, booking, payment, cancellation/refund? Agency-only rules, mobile format, title/zone vocabulary, password policy, OTP width/TTL/resend, `status_code` catalogue?
- Is `/v1/register` agency-only? How are individual travellers registered/verified, and when do traveller accounts open?
- Payment priorities: bKash/Nagad first or cards/EMI? Which PSP, and who owns reconciliation/refunds?
- Are stays/holidays/visa partner integrations or out of scope for launch? Same for ancillaries/loyalty.
- Session architecture: httpOnly cookie preferred over localStorage, but gateway returns JSON only with `allow_credentials=False`; what token/refresh/protected-route scheme is intended?
- Who supplies licences, registration numbers, staffed contact channels and final legal text — and does live registration gate until then (PH-01)?
- Does launch “parity” mean transaction parity (search → book → pay) or marketing/content parity? Priorities above assume the former.
