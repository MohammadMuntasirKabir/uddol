# Uddol — Requirements Register

> **Snapshot:** 2026-12-31, working tree at/after `d031037` (wave-2 parity implementation; the
> tree is uncommitted in this audit environment). This register describes **what the
> repository actually implements today**, not the target product. It separates mock-mode
> delivery from live-provider delivery on every row.
>
> **Normative documents:** `PROJECT_BRIEF.md`, `docs/api/flybookingbd-auth.md`,
> `docs/reverse-engineering/00-PARITY-MATRIX.md`,
> `docs/reverse-engineering/17-fastapi-parity-contract.md`,
> `docs/implementation/PARITY-IMPLEMENTATION.md`, `README.md`.
>
> **Companion documents:** `docs/TRACEABILITY.md` (requirement → code → tests → evidence),
> `docs/TESTING.md` (how to run the gates), `docs/qa/TEST-STRATEGY.md` (risk-based strategy,
> environment matrix, current results, gaps).

## 0. How to read this register

### Status values

| Status | Meaning |
|---|---|
| **Implemented-mock** | Works end-to-end against the in-memory mock provider / sample data (the default `FLYBOOKING_MODE=mock`). **Not** a claim that the live provider, PSP, or final legal content is connected. |
| **Partial** | Some behaviour exists but material acceptance criteria are unmet, data is draft/sample, or a known defect/limit remains. |
| **Client-blocked** | Engineering is ready or scoped, but delivery needs a client deliverable: provider contract/credentials, PSP decision, final legal copy, or licensed content. |
| **Not started** | Scoped in the contract/spec but no implementation exists (or the route deliberately rejects it). |

### Priority values

- **Must** — required for the mock-parity release / safe preview; absence is a release blocker.
- **Should** — important for parity or quality; may ship with a documented gap.

### Mock mode vs live mode (read this first)

`FLYBOOKING_MODE` defaults to `mock`. In mock mode **every** flight, fare, rule, booking,
payment, PNR, invoice, account, booking history, traveller record, stay, tour, Umrah package
and visa listing is **sample inventory owned by this repository** and labelled as such in the
API (`sampleData: true` where the contract has the flag) and UI. No money moves, no ticket is
issued, and no provider call is made.

In **live mode** (`FLYBOOKING_MODE=live`) the gateway currently:

- proxies `POST /api/auth/register` and `POST /api/auth/verify-otp` to flybookingbd
  (agency registration additionally paused with `503 REGISTRATION_LEGAL_PENDING` until
  `LEGAL_PAGES_FINAL=true`);
- proxies `login`, `forgot-password` and `reset-password` **only** when
  `FLYBOOKING_LOGIN_PATH` / `FLYBOOKING_FORGOT_PATH` / `FLYBOOKING_RESET_PATH` are configured
  (otherwise `501 CAPABILITY_UNAVAILABLE`), with no report-17 login DTO normalisation;
- answers `501 CAPABILITY_UNAVAILABLE` for the mock-only surfaces (search sessions, calendar,
  fare families/rules, revalidate, booking, payment, account, auth extensions, individual
  signup, 2FA, social);
- answers `401` on authenticated routes until provider token introspection exists;
- still returns **sample** flight inventory if a live search adapter is absent, and
  `/api/meta` reports the real capability set.

Anything below marked **Implemented-mock** is therefore **not shipped live**. Live-provider
work is tracked under NFR-012/013, FR-030 (partial live proxy) and the client-blocked items in
§4.

### Source key

| Key | Source |
|---|---|
| `BRIEF` | `PROJECT_BRIEF.md` (client brief, brand/hard rules) |
| `API-NOTES` | `docs/api/flybookingbd-auth.md` (captured provider auth contract) |
| `R17` | `docs/reverse-engineering/17-fastapi-parity-contract.md` (canonical API contract) |
| `R15` / `16` / `18` | `15-flight-search-results-spec.md` / `16-booking-auth-spec.md` / `18-data-catalog-expansion.md` |
| `R00` | `docs/reverse-engineering/00-PARITY-MATRIX.md` (reference parity matrix) |
| `IMPL` | `docs/implementation/PARITY-IMPLEMENTATION.md` (what shipped, §6 verification, §7 limits) |
| `QA21`–`QA28` | `docs/reverse-engineering/21-qa-flight-funnel.md` … `28-seo-verification.md` |
| `AUDIT` | `docs/audit/wave2/*.md` (quality-pass implementation notes) |
| `SEC` | `docs/SECURITY.md` |

---

## 1. Functional requirements

### 1.1 Flight search & widget (FR-001 – FR-007)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-001** | Home flight search widget supports one-way, round-trip and multi-city search with a round-trip default. | Must | Implemented-mock | Home widget defaults to Round trip, DAC→CXB, departure today+14 (Asia/Dhaka), 1 adult, economy; one-way/round-trip submit valid FROM/TO/depart/return; multi-city accepts 2–3 legs with per-leg dates and renders Leg 1…N results sections. | BRIEF; R15; IMPL §3 |
| **FR-002** | Search input validation is authoritative on the server and search state is URL-persisted. | Must | Implemented-mock | API rejects unknown airport codes, same origin/destination, dates before today or beyond the 330-day horizon, return before departure, out-of-range traveller counts (adults 1–9, children 0–8, infants 0–4, total ≤9, infants ≤ adults), invalid cabin/fare type with `422` envelope; the page rejects invalid URL params before any API call; valid queries serialise/parse from URL and survive reload. | R15; R17; IMPL §3 |
| **FR-003** | Fare types (Regular / Student / Umrah) and a preferred-airline filter are selectable at search time. | Should | Implemented-mock | `fareType=regular|student|umrah` and optional `preferredAirline` travel in the API query; Student with children/infants is blocked with an explanatory error; results are restricted to the preferred carrier when supplied; `/api/meta.fareTypes` advertises the supported values. | R17; R00; IMPL §3 |
| **FR-004** | Airport picker is city-grouped with keyboard support and a nearby-fare date strip. | Should | Implemented-mock | Combobox queries the catalog, supports Arrow/Enter selection and city-level “all airports” options; nearby-fares strip calls `GET /api/flights/calendar` and clicking a date updates the departure; unsupported pairs show an honest state rather than a crash. | R17; R18; IMPL §3 |
| **FR-005** | Search sessions provide an async identity, TTL, filtering, sorting, paging and deletion. | Must | Implemented-mock | `POST /api/flights/search/sessions` returns `searchId`, `status`, `progress`, `expiresAt`, `criteria`; `GET …/{searchId}` supports `page`, `limit`, `sortBy`, `airlines`, `stops`, `departWindow`, `refundable`, `priceMin`, `priceMax`; `DELETE` releases the session; expired sessions answer `410 SEARCH_EXPIRED`; in-memory state is capped/swept. Live: `501 CAPABILITY_UNAVAILABLE`. | R17; IMPL §1 |
| **FR-006** | Fare-per-date calendar returns minimum totals for a date window. | Should | Implemented-mock | `GET /api/flights/calendar` answers ≤62-day windows with `days[{date,minTotal,available}]`; prices agree with a search on the same date; invalid windows/pairs return the validation envelope; live: `501`. | R17; IMPL §1 |
| **FR-007** | The synchronous search facade remains available for SSR and legacy clients. | Must | Implemented-mock | `GET /api/flights/search` keeps the existing query parameters, returns `itineraries`, `return_itineraries`, `searchId`, `expiresAt`, `totalCount`, `filters`, `sampleData`; internally creates/uses a session so it cannot diverge from the session engine; empty inventory returns `200` with `status:"empty"`, not `422`. | R17; IMPL §1 |

### 1.2 Results, fares & rules (FR-010 – FR-018)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-010** | Results render itinerary cards with full sample detail and explicit loading/error/empty/invalid states. | Must | Implemented-mock | Cards show carrier, flight number, times, duration, stops, fare family, baggage, refundability and total price, labelled sample; 500 envelope shows an error with `request_id` and a working Try again; aborted network shows a friendly message without host/stack details; zero results shows an explicit empty state; invalid params never call the API. | R15; R17; E2E report |
| **FR-011** | Results expose filters, facet counts and sorts, all persisted in the URL. | Must | Implemented-mock | Filters: price range, stops, departure/arrival windows, airlines, refundable, baggage, layover, aircraft; sorts: cheapest, fastest, earliest, best; URL params round-trip and survive reload; backend `filters` facets match the filtered result set for one-way and round-trip. | R15; R17; IMPL §3 |
| **FR-012** | Airline strip summarises carriers with counts/min fares and toggles the airline filter. | Should | Implemented-mock | Carrier chips render from the result/facet set, narrow the list when selected, mirror the airline checkbox state, and reset via All carriers. | R15; E2E report |
| **FR-013** | Flight details drawer shows the segment timeline and is keyboard-dismissable. | Should | Implemented-mock | “Flight details” opens a dialog with segment timeline (terminals, aircraft, layovers, sample note); Escape closes it; focus returns to the trigger. | R15; IMPL §3 |
| **FR-014** | Itineraries expose four branded fare families and selection feeds booking. | Must | Implemented-mock | Each itinerary has Saver/Smart/Flex/Premium Flex (or equivalent listed families) with fareId, price, baggage, refundable/changeable flags; selecting a fare stores a versioned selection snapshot (`uddol.selection.v3`) and carries fare id/search id into the booking entry; refundable flags match the engine. | R17; IMPL §3 |
| **FR-015** | Fare rules, baggage, penalties and tax breakdown are available before booking. | Must | Implemented-mock | `GET …/fares/{fareId}/rules` returns baggage per segment/pax, cancel/change penalties, per-pax breakdown summing exactly to the total, `source:"mock"`; UI slip renders the rules and labels them sample; live: `501`. | R17; IMPL §1 |
| **FR-016** | Fares are revalidated before selection and again before payment. | Must | Implemented-mock | `POST …/fares/{fareId}/revalidate` returns `{fareId,price,totalPrice,changed,expiresAt}`; price drift is detected (mock simulation); UI pauses selection on changed/error with a retry path; payment rechecks the fare before confirming. | R17; IMPL §3 |
| **FR-017** | Round-trip results pair outbound and return legs and sum both in the selection. | Must | Implemented-mock | Return itineraries swap airports and are unique; outbound + return can both be selected; the bottom bar shows the combined total; hidden-by-filter selections are not allowed to proceed. | R15; R17; IMPL §6 |
| **FR-018** | Multi-city results are grouped per leg while booking remains single-leg. | Should | Implemented-mock | Each leg section lists its own itineraries with leg-specific fares/paging; selecting a fare leads to the booking gate with an explicit warning that multi-city booking is not connected; the booking API rejects more than one leg. | R17; IMPL §7 |

### 1.3 Booking lifecycle (FR-020 – FR-029)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-020** | Booking entry is gated on an authenticated session and preserves the selected itinerary. | Must | Implemented-mock | `/flights/book` without a session shows a sign-in gate and links to login with `next` back to booking; selection survives the auth round-trip; after sign-in a draft booking is created; signed-out users cannot reach passenger/payment steps. | R16; R17; IMPL §3 |
| **FR-021** | Authenticated users can create a booking draft with hold expiry and idempotent creation. | Must | Implemented-mock | `POST /api/bookings` requires `Authorization: Bearer` (401 otherwise), validates searchId/legs/passengers/contact, returns `DRAFT` with `holdExpiresAt`/`price`; a repeated `Idempotency-Key` returns the same booking; foreign booking ids are `404`; `GET /api/bookings` lists only the owner’s bookings. Live: `401` until token introspection. | R17; IMPL §1 |
| **FR-022** | Travellers and contact details are captured per passenger with validation and account prefill. | Must | Implemented-mock | Step 1 collects passenger type/title/name/gender/DOB/nationality and optional mobile/passport, plus contact email/mobile/country; empty/invalid submit focuses an error summary; saved travellers can be reused; passenger types must match search criteria. | R16; R17; IMPL §3 |
| **FR-023** | Ancillaries (baggage, meal, seat, insurance) can be listed and selected per booking. | Should | Implemented-mock | `GET …/add-ons` returns the item catalogue; `PUT …/add-ons` replaces selections with `{code,passengerIndex,segmentIndex?}`; price and booking total update; UI shows four sample extras and updates the ledger. | R17; IMPL §3 |
| **FR-024** | Demo payment supports six methods and marks the booking paid without collecting real payment data. | Must | Implemented-mock | `POST …/payment` accepts `card|bkash|nagad|rocket|bank|emi`, performs a final fare recheck, returns `{payment, booking}` with `PAID` status in mock; no card/wallet credentials are collected; live/PSP/webhook is contract-only; the table must not imply a real charge. | R17; IMPL §7 |
| **FR-025** | Confirmed bookings produce a PNR, invoice and confirmation view. | Must | Implemented-mock | `GET …/confirmation` returns `409` until `CONFIRMED`; after mock payment returns PNR, invoice id/number/issuedAt/total, itinerary and passengers; UI shows Step 4 confirmation with sample/demo disclosure; ticket numbers and baggage may be empty and are documented. | R17; IMPL §7 |
| **FR-026** | Booking cancellation and hold expiry are enforced as terminal states. | Should | Implemented-mock | `POST …/cancel` transitions to `CANCELLED` and releases the hold; expired holds answer `410 HOLD_EXPIRED`; cancelled/expired bookings cannot be paid or mutated further. | R17; IMPL §1 |
| **FR-027** | The account dashboard lists the signed-in user’s bookings. | Should | Implemented-mock | `GET /api/account/bookings` returns owner-scoped summaries (PNR/route/status/total/createdAt) with pagination/filter params; `/account` shows My bookings and a newly confirmed booking appears there. | R17; IMPL §3 |
| **FR-028** | Round-trip booking includes outbound and return itineraries and prices both. | Must | Implemented-mock | Booking creation accepts both legs, prices their sum, snapshots both legs and includes both in confirmation; invalid/missing return legs return validation errors; post-fix QA confirms totals and confirmation include both legs. | R17; IMPL §6 |
| **FR-029** | Multi-city booking (2–3 legs) is supported. | Should | Not started | Desired: `POST /api/bookings` prices and confirms all multi-city legs. Current: `legs` longer than 1 is rejected with `422`; UI warns multi-city booking is not connected. Tracked as a gap. | R17; IMPL §7 |

### 1.4 Auth, session & account (FR-030 – FR-039)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-030** | Agency registration (16 fields) plus email OTP verification works in mock and is proxied to the provider in live mode. | Must | Implemented-mock | Form posts the 16 documented fields (including `NID_Number`), validates mobile/title/zip/geo/consent, mock accepts and stores only hashed password; OTP `1234` verifies in mock; live forwards the exact payload and relayed envelope to `/register` and `/register/register_otp_verify`; live agency register is `503` while `LEGAL_PAGES_FINAL=false`. Live has not been exercised against the real provider. | BRIEF; API-NOTES; R17 |
| **FR-031** | Individual (consumer) registration is available behind the capability flag. | Must | Implemented-mock | `POST /api/auth/register/individual` validates and creates a pending individual account (mock), OTP verify then login works; live answers `501 CAPABILITY_UNAVAILABLE`; signup UI offers individual mode and shows an availability notice when the capability is off. | R17; IMPL §1; E2E report |
| **FR-032** | OTP verification and resend enforce the documented code format and abuse guard. | Must | Implemented-mock | Codes are 4–6 digits; cumulative per-email attempt guard (default 5 per 900 s) is not reset by resend; resend requires `{email,purpose}` and is rate-limited; success clears the guard; exhausted attempts answer `429` with a stable `error_code`; live `verify-otp` preserves provider envelope and adds `{verified,email}`. | API-NOTES; R17; IMPL §1 |
| **FR-033** | Password login and optional 2FA challenge/verification work in mock. | Must | Implemented-mock | Mock login returns bearer access token (1 h) and refresh token (30 d) for a verified account; wrong credentials fail without leaking existence; when `MOCK_LOGIN_OTP=true` login returns an OTP challenge then `POST /api/auth/login/verify-otp` completes it; `twoFactor` capability reflects the flag. Live login proxies only when `FLYBOOKING_LOGIN_PATH` is set (raw relay, no DTO normalisation); otherwise `501`. | API-NOTES; R17; IMPL §1 |
| **FR-034** | Social login exchange (Google/Facebook/Apple) is available in mock behind capability flags. | Should | Implemented-mock | `POST /api/auth/social/{provider}` accepts an `idToken` or `accessToken` and returns `LoginData` in mock; unsupported provider/body fails validation; live `501`; UI exposes a clearly labelled demo Google action. | R17; IMPL §1 |
| **FR-035** | Forgot-password and reset-password flows work in mock and proxy only when configured in live. | Must | Implemented-mock | Mock forgot always answers `200` for a valid email (anti-enumeration), returns a dev-only reset link/token (900 s, single-use); `/auth/reset-password?token=…` validates password match/length and lets the user sign in with the new password; live answers `501` unless `FLYBOOKING_FORGOT_PATH`/`RESET_PATH` are set. | R17; IMPL §3; E2E report |
| **FR-036** | Sessions are server-validated in mock with logout revocation and refresh rotation. | Must | Implemented-mock | `GET /api/auth/session` requires a valid bearer and returns `{user,expiresAt,issuedAt}`; `POST /api/auth/logout` revokes tokens; `POST /api/auth/refresh` rotates access/refresh; expired/invalid tokens answer `401 AUTH_REQUIRED`; tokens live in browser storage and are validated server-side only in mock. Live: `401` until provider introspection exists. | R17; IMPL §1; SEC §4.1 |
| **FR-037** | Account profile can be read and edited with owner isolation and persisted fields. | Must | Implemented-mock | `GET/PATCH /api/account` requires auth; profile returns user/mobile/address/geo/agency/createdAt; PATCH persists title/names/company/address/phone (masked phone readable per post-fix QA); changes to one account never affect another. | R17; IMPL §6 |
| **FR-038** | Saved travellers can be listed, created and deleted per account. | Should | Implemented-mock | `GET/POST /api/account/travellers` and `DELETE …/{id}` are owner-scoped and validated; deletion of foreign ids fails; saved traveller can prefill booking passengers. | R17; IMPL §1 |
| **FR-039** | `/api/meta` advertises capabilities/fare types and the UI gates unavailable flows instead of failing silently. | Must | Implemented-mock | `/api/meta` returns `loginAvailable`, `resetAvailable`, `capabilities{search,sampleSearch,calendar,fareRules,booking,payment,account,reset,individualSignup,twoFactor,social,content,hotels,tours,visa,multiCity,fareTypes,registrationOpen}` derived from mode/settings; UI disables or explains unavailable login/reset/social/individual/booking actions; live flags are truthful (`registrationOpen` follows `LEGAL_PAGES_FINAL`, `twoFactor` follows `MOCK_LOGIN_OTP`). | R17; IMPL §1; E2E report |

### 1.5 Catalog & content (FR-040 – FR-044)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-040** | Versioned airport/city/country master data is exposed for pickers and snapshots. | Must | Implemented-mock | 255 airports, 236 city groups, 75 countries, 20 airlines in the master (`2026-12-30.1`); `GET /api/catalog/cities`, `/countries`, `/airports/{code}`; `/catalog/airports/snapshot` returns all 255 with version/updatedAt, ETag/`If-None-Match`→304 and `since` support; data is Uddol-owned local reference data (B). | R17; R18; IMPL §2 |
| **FR-041** | Bangladesh signup geography (divisions → districts → zones) is offered as reference data. | Should | Implemented-mock | Geo API returns 75 geo countries and 72 BD entries (8 divisions + 64 districts, default `countryCode=BD`); signup cascades use valid BD division/district/zone values. *Known wiring gap:* the signup form currently reads local `src/lib/bd-geo.ts`, not the geo API. | R17; R18; IMPL §2 |
| **FR-042** | Home merchandising content is served from the API with sample flags. | Should | Implemented-mock | `GET /api/content/home` returns banners, destinations, top airlines, hot deals, trust and `sampleData`; the home page renders these sections and labels sample offers/destinations; public cache 300 s + SWR 600. | R17; IMPL §2 |
| **FR-043** | Offers can be listed, filtered by type and paginated. | Should | Implemented-mock | `GET /api/content/offers?type=&page=&limit=` returns 10 sample offers across flight/hotel/tour/visa/bank; `/offers` notice board renders them, filters by type, and labels them sample/non-redeemable. | R17; IMPL §2; E2E report |
| **FR-044** | Legacy airport/airline catalog endpoints remain backward compatible. | Should | Implemented-mock | `GET /api/catalog/airports?q=` and `/api/catalog/airlines` keep their original response shapes and cached headers (26 flyable airports, 20 airlines); legacy list endpoints are not yet upgraded with pagination/version/country fields. | R17; IMPL §7 |

### 1.6 Verticals (FR-045 – FR-049)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-045** | Stays explorer and detail pages render sample hotel inventory. | Should | Implemented-mock | `GET /api/hotels` lists 14 sample stays with city/price filters, sort and pagination; `/stays` renders lists/filters/search; `/stays/[id]` shows rooms/policies from the detail API; unknown id returns HTTP 404 with single chrome; booking action is disabled with an honest “not connected” reason; `sampleData:true`. | R17; IMPL §2; QA23 |
| **FR-046** | Tours, Holidays and Umrah packages render sample inventory, including Umrah. | Should | Implemented-mock | `GET /api/tours` lists 14 sample tours (4 Umrah, category `holiday|umrah`) with country/nights filters and pagination; `/holidays` and `/umrah` render lists/filters; detail pages show itinerary/inclusions; enquiry is disabled; there is no `/api/umrah` route — Umrah is a flight fare type and a tour category. | R17; IMPL §7 |
| **FR-047** | Visa products list and detail render sample services. | Should | Implemented-mock | `GET /api/visa` lists 10 products with country/type filters; `/visa/[id]` shows checklist/requirements; unknown id returns HTTP 404; all labelled sample. | R17; IMPL §2 |
| **FR-048** | Visa inquiry form records a sample inquiry reference without claiming an application. | Should | Implemented-mock | `POST /api/visa/inquiries` validates required fields and returns a sample reference; UI shows a receipt/reference and allows another inquiry; no payment or application is submitted; no real personal data required beyond synthetic test data. | R17; IMPL §1 |
| **FR-049** | Unconnected vertical actions are disabled with explicit honesty copy. | Must | Implemented-mock | Hotel booking and tour/Umrah enquiry controls are disabled and explain why; no fake checkout/application is offered; every listing displays sample/non-redeemable labels. | BRIEF; IMPL §7; E2E report |

### 1.7 Legal & consent (FR-050 – FR-053)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-050** | Final, counsel-reviewed Terms, Privacy and Cancellation policies are published before live registration or booking. | Must | Client-blocked | Current pages (`/terms`, `/privacy`, `/policies/cancellation`) are working drafts marked as drafts, with placeholder controller/contact details and draft retention/rights text; sign-off and final monitored contact must come from the client. Not legal advice. | BRIEF; R00 PH-01; SEC §4.6 |
| **FR-051** | Registration consent (`termsAccepted` / `termsVersion`) is validated, logged and never forwarded to the provider. | Must | Implemented-mock | `RegisterRequest` and `IndividualRegisterRequest` accept the optional consent fields; when accepted the API logs `auth_consent` with version/email hash/request id (no raw PII); `to_upstream()` excludes consent fields; live register tests assert the exact payload contains no consent keys. UI requires the checkbox. | R17; API-NOTES; IMPL §1 |
| **FR-052** | Live agency registration is blocked until legal pages are final. | Must | Implemented-mock | With `FLYBOOKING_MODE=live` and `LEGAL_PAGES_FINAL=false`, `POST /api/auth/register` returns `503 REGISTRATION_LEGAL_PENDING` before any upstream call and `/api/meta.capabilities.registrationOpen` is `false`; mock mode remains open; signup form honours `registrationOpen=false` by disabling submission/explaining. | R00 PH-01; SEC §4.6; QA27 |
| **FR-053** | User-facing copy, contact details and proof claims are honest placeholders, not fabricated facts. | Must | Partial | Placeholders are centralised in `src/content/`; contact channels are marked unmonitored; no licence numbers, fake reviews or provider claims are presented; sample labels appear on results, offers and bookings. Residual: some static FAQ/about copy still describes the pre-parity “nothing can be booked” state and must be reconciled before launch; placeholder contact/legal copy awaits client input. | BRIEF; README “Honest limitations”; IMPL §7 |

### 1.8 Accessibility & SEO (FR-054 – FR-059)

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **FR-054** | Site and auth layouts provide skip links, focus-visible styling and focus-managed error summaries. | Must | Implemented-mock | First Tab on `/` focuses a “Skip to main content” link with `href="#main"` and Enter reaches `main#main`; auth pages include the same skip link/main landmark; form error summaries are focus-managed and link to fields. E2E covers the home skip link; auth skip link is source-verified only. | AUDIT; IMPL §3; QA27 |
| **FR-055** | Overlays and the airport combobox are keyboard operable and dismissable. | Must | Implemented-mock | Travellers popover/sheet and flight-details drawer expose `role="dialog"`, close on Escape and restore focus; airport combobox uses listbox/option roles with Arrow/Enter and blur resolution; mobile menu opens/closes on Enter/Escape with `aria-expanded`. | AUDIT; IMPL §3; E2E report |
| **FR-056** | Layouts are responsive and free of horizontal overflow at mobile widths. | Must | Partial | Home widget and tested flows fit at 390×844 with no horizontal overflow (E2E); auth/account/verticals are responsive in manual QA; residual QA reports found `/flights` horizontal overflow at 360–430px and clipped fare/airline controls, with home spill hidden by the hero. Fix/regression test not yet confirmed in the parity pass. | QA23; QA26; IMPL §3 |
| **FR-057** | SEO metadata, robots, sitemap, manifest and OG routes are generated from a central registry. | Must | Implemented-mock | Every page exports metadata via `metadataFor`/`generateMetadata`; auth/account/booking/search are `noindex`; `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/og/uddol-og.png` return 200 with correct content types; dev builds are non-indexable; sitemap contains only indexable routes. | R00; QA28; E2E report |
| **FR-058** | Structured data (JSON-LD) is emitted for the organisation/site and eligible content pages. | Should | Implemented-mock | Root layout emits Organization + WebSite JSON-LD; FAQ and breadcrumb helpers exist and parse as JSON on eligible pages; no invalid JSON or duplicate conflicting blocks. No automated test currently asserts JSON-LD validity. | QA28; R00 |
| **FR-059** | Production indexing is gated on explicit site URL configuration and private routes stay out of the index. | Must | Implemented-mock | `IS_INDEXABLE = NODE_ENV=production && NEXT_PUBLIC_SITE_URL`; when false, `X-Robots-Tag: noindex, nofollow`, robots disallow and empty sitemap; when true (https site URL), robots allows with sitemap/host and canonical/HSTS behaviour switches on; auth, account, search, book, reset and sample detail pages remain noindex. | README; QA28; SEC |

---

## 2. Non-functional requirements

| ID | Requirement | Priority | Status | Acceptance criteria | Source |
|---|---|---|---|---|---|
| **NFR-001** | Authentication and abuse controls resist brute force, quota exhaustion and double-submit races. | Must | Implemented-mock | Per-IP and per-email sliding-window limits on register/verify/login/forgot/social and booking/search/payment routes with `429 RATE_LIMITED` + `Retry-After`; email limits applied after validation; cumulative OTP guard (5/900 s) not reset by resend; single-flight coalesces concurrent same-email register; bounded state with TTL sweep. In-process only → single worker. | R17; SEC §2–3; IMPL §1 |
| **NFR-002** | API input handling is strict and failures use stable envelopes without leaking internals. | Must | Implemented-mock | JSON body cap 64 KiB → `413`; non-JSON content type → `415` (case-insensitive); unknown fields rejected (`extra="forbid"`); validation `422` with first message; every response carries `request_id` / `X-Request-Id`, every failure an `error_code`; 500 returns generic envelope with no stack/body and logs without secrets. | R17; SEC §2; IMPL §1 |
| **NFR-003** | Browser and API boundaries enforce CORS and security headers. | Must | Implemented-mock | CORS is an exact origin allow-list with `allow_credentials=false`, methods incl. `PATCH`/`DELETE`/`OPTIONS` and headers `authorization`/`idempotency-key`, exposing `x-request-id`/`retry-after`; Next sends CSP (self + API origin, `frame-ancestors 'none'`, `object-src 'none'`, no prod localhost API origins), `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, COOP, Permissions-Policy, production HTTPS HSTS, no `X-Powered-By`; FastAPI sends nosniff/referrer policy; uvicorn launches use `--no-proxy-headers --no-server-header`. | SEC §3; IMPL §1 |
| **NFR-004** | Safe mode defaults prevent accidental live-provider or production drift. | Must | Implemented-mock | Default `FLYBOOKING_MODE=mock`; `ENVIRONMENT=production` refuses mock mode and disables `/docs`, `/redoc`, `/openapi.json`; provider base must be HTTPS with fixed config paths; no secrets in repo; API/web dev bind loopback; live register legal gate default off. | SEC §3; README; R17 |
| **NFR-005** | Public read surfaces are cached and user-scoped/search responses are not. | Should | Partial | `/api/meta`, `/api/catalog/*`, `/api/content/*` return public `max-age=300, stale-while-revalidate=600`; snapshot supports ETag/304 + gzip; auth/account/bookings/search/session responses are `no-store`; search is dynamic SSR. No production performance budget or load test exists; measured numbers are Next dev, not production. | R17; IMPL §1; QA25 |
| **NFR-006** | State is bounded, expiring and safe for the documented single-worker deployment. | Must | Partial | Sessions (900 s), holds (1800 s), payment intents (900 s), reset tokens (900 s), tokens (1 h/30 d), OTP guard and rate-limiter buckets have TTLs and caps with periodic sweep; restart clears state; deployment documentation mandates one uvicorn worker/replica until Redis is added. Redis/multi-worker is not implemented. | R17; IMPL §7; SEC §4.2 |
| **NFR-007** | Accessibility targets WCAG 2.2 AA for keyboard, focus, labels, contrast and targets. | Must | Partial | Landmarks, skip links, labelled controls, visible focus, dialog/combobox semantics, error summary/focus and reduced-motion CSS are implemented; audit fixes cleared prior contrast/skip-link failures. Residual: some mobile filter-sheet dialog semantics/focus-trap gaps, target-size issues, error-panel focus inconsistencies and 404 duplicate-chrome findings need re-verification; no automated axe run in CI. | AUDIT; QA23; QA27; SEC |
| **NFR-008** | Code quality gates keep the tree type-safe, lint-clean and buildable. | Must | Implemented-mock | `ruff check` + `ruff format --check` clean; ESLint clean; `next typegen && tsc --noEmit` clean; `next build` succeeds; pytest + Playwright in CI; swappable copy centralised in `src/content/`; typed API client/types. Gaps: no coverage threshold, no frontend unit tests, no Python type checker. | README; IMPL §6; CI |
| **NFR-009** | Privacy and test-data hygiene prevent real PII from entering the system. | Must | Implemented-mock | No real customer data in repo; all flight/vertical data is synthetic (`sampleData: true`, UI sample labels); E2E uses synthetic `@example.com` addresses and mock tokens; logs redact bodies/passwords/OTPs/NID/passport/full emails; sample registration payload never sent to live provider in tests/scripts; provider sharing/privacy disclosures are drafted. | BRIEF hard rules; SEC §2; QA27 |
| **NFR-010** | Runtime compatibility matches the pinned toolchain and browser target. | Should | Partial | Node 26 (`.nvmrc`), npm 11, Python 3.14 / uv 0.12.x, Next 16.5.3 / React 19.3.1, dev ports 127.0.0.1:3200/8000; Playwright Chromium only; Docker images pinned; CI mirrors local. Gaps: Firefox/WebKit not tested, build needs outbound HTTPS to Google Fonts, no production-build E2E. | README; package.json; pyproject.toml; CI |
| **NFR-011** | Requests are traceable through correlation ids and safe structured logs. | Should | Implemented-mock | `X-Request-Id` accepted (validated) or generated and echoed on success/error/`retry_after`; error envelopes include `request_id`; request logs carry method/path/status/duration/request id without query secrets or bodies; `/api/health` liveness exists and hides mode in production; unhandled exceptions log with request id and return generic 500. | SEC §2–3; R17; tests |
| **NFR-012** | Live provider integration covers search, calendar, fares, booking/payment and auth/token introspection under a real contract. | Must | Client-blocked | Desired: `FlyBookingProvider` adapter behind the `FlightProvider` protocol for search/poll/fare families/rules/calendar/revalidate/create booking/pay/cancel/get booking; live token login/introspection/refresh; individual signup, 2FA, social exchange; provider error-code map; multi-city/Student/Umrah support; PSP + webhook; recorded contract fixtures. Current: only register/verify proxy (+ optional login/forgot/reset paths); other routes `501` or `401`. | R17 “Blocked”; IMPL §7 |
| **NFR-013** | Live provider contract tests run against recorded/sandbox fixtures before switching modes. | Should | Not started | Desired: recorded-fixture contract suite for the provider adapter (request shape, envelope normalisation, error mapping, timeouts, token refresh) executable in CI without live network. Current tests use `httpx.MockTransport` only for the proxied auth routes; no provider search/booking fixtures exist. | R17 “Testing plan”; IMPL §7 |
| **NFR-014** | Scalability and performance are validated with load tests and a production build. | Should | Not started | Desired: load test for search/session/booking hot paths, production-build E2E/Web Vitals budget, Redis-backed state for multi-worker. Current: no load-test tooling/scripts, QA performance numbers are dev-only, state is single-process. | R17; QA25; SEC §4.2 |

---

## 3. Explicitly out of scope for mock parity (not delivered, do not present as done)

- Real inventory, real fares/rules, real seat/price availability and real PNR/ticketing.
- Real payment processing, PSP redirects/webhooks, refunds, cancellation/refund/reissue with
  airlines, or stored payment instruments.
- Live provider search/calendar/fare/booking/account APIs, provider token introspection,
  document uploads for business KYC, provider-side 2FA/social exchange, and live individual
  registration (provider contract unknown).
- Hotel booking / tour/Umrah enquiry processing; visa application or payment.
- Final legal text, monitored support channels, licence proofs (MoCAT/IATA/DBID), final brand
  name/logo/imagery, or a project licence.
- Mobile apps, gift cards/shop/corporate portals, multi-currency pricing, route landing pages
  beyond static content.

## 4. Client-blocked items (decision tracker)

| Ref | Needed from client | Blocks |
|---|---|---|
| CB-1 | Provider contracts for search/legs/polling, calendar, fare families/rules, check-price, booking create, ancillaries, payment/PSP, PNR/ticket/invoice, cancel/refund/reissue, account, uploads, error-code catalogue; credentials/sandbox credentials. | NFR-012, NFR-013, FR-005/006/010–029 in live mode |
| CB-2 | Live login/forgot/reset endpoints, payload/token scheme, refresh/expiry, 2FA/validate-login-OTP, social token exchange, individual registration semantics. | FR-030–036 live mode |
| CB-3 | Final Terms/Privacy/Cancellation, retention periods, monitored privacy/support contacts, consent wording; authority to flip `LEGAL_PAGES_FINAL=true`. | FR-050, FR-052, FR-053 |
| CB-4 | Licence numbers/proofs, payment method availability, final copy/media/brand assets, market/route content, offers. | FR-053, content/trust |
| CB-5 | Product calls: vertical scope/order, traveller caps/Kids band, multi-city/Student/Umrah support, whether placeholder verticals should be indexed, hosting/domain and indexing go-live. | FR-003, FR-018, FR-046, FR-057–059, NFR-014 |
| CB-6 | Ops: single-worker until Redis approval, `TRUSTED_PROXIES` values, proxy topology, PSP choice, deployment domain/TLS. | NFR-003, NFR-006, NFR-014 |

## 5. Traceability

Every requirement ID above is mapped to implementation paths, automated tests and recorded
verification evidence in [`docs/TRACEABILITY.md`](TRACEABILITY.md). Gaps called out in that
matrix are repeated in [`docs/qa/TEST-STRATEGY.md`](qa/TEST-STRATEGY.md).
