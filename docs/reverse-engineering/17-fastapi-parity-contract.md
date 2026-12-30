# 17 — FastAPI parity contract (extension design)

Design-only pass against the running tree (9 OpenAPI paths, mock mode), wave-1 reports 01–10 and understanding 06/13. No source touched, no server called. Keeps the existing envelope, mode switch, limiter, validation style and single-worker state; adds what the five references expose: search sessions, calendar, branded fares/rules, booking and payment, full auth (individual/agency, 2FA, social, reset, session), account, content, catalog/geo master data and vertical listings.

## Design principles & compatibility

1. **Envelope is frozen.** Every response keeps `{status, status_code, message, data?, request_id?, error_code?}`. `status_code` stays the HTTP status for gateway-owned responses; the two proxied auth routes keep relaying provider envelopes verbatim (provider app codes remain possible there). New endpoints never relay provider bodies — the adapter normalises into our envelope. Additive-only: `error_code` on failures, `request_id` on successes (TS type already optional). 422 keeps the single-first-error `message`; `details[]` may follow later.
2. **Two modes, one contract.** `FLYBOOKING_MODE=mock|live`, production refuses mock. Mock implements every new endpoint; live returns `501 {error_code:"CAPABILITY_UNAVAILABLE"}` wherever the provider path/setting is absent, and `/api/meta.capabilities` tells the truth. Nothing is shaped mock-only.
3. **Three ownership classes.** *proxy*: auth bound to flybookingbd (register/verify now; login/reset when paths arrive). *adapter*: search, calendar, fares, booking, payment — a `FlightProvider` Protocol (`search`, `poll`, `fare_families`, `rules`, `calendar`, `revalidate`, `create_booking`, `pay`, `cancel`, `get_booking`) with `MockProvider` and a later `FlyBookingProvider`. *local*: content, catalogs, geo, verticals — Uddol-owned static/snapshot data in `src/content`/backend modules. Reference mechanics (GoZayaan poll, ShareTrip brand-fares, Firsttrip SSE) shape UX and DTOs only, never wire formats; no `search_id`, `sequenceCode`, `sxsrf` or SSE leaks to clients.
4. **Sync facade + explicit sessions.** `GET /api/flights/search` remains the SSR facade; `POST /api/flights/search/sessions` gives polling, fare expansion, expiry and booking a server identity. State lives in bounded `OrderedDict`s on `app.state` with the existing 60 s sweeper; every object carries `expiresAt`/`holdExpiresAt` and never outlives the provider's own TTL. Requires one worker until Redis (unchanged risk).
5. **Auth boundary.** `Authorization: Bearer <token>` on `/api/bookings/*`, `/api/account/*`, `/api/auth/session|logout|refresh`; a `require_user` dependency maps token → `ownerEmail` (mock: `MockProvider.validate_token`, currently unused; live: provider introspect) and 401s with `AUTH_REQUIRED`. Bookings are owner-checked (404 for foreign IDs). CORS adds `PATCH`, `DELETE` and `Idempotency-Key`; `allow_credentials` stays `false` (no cookies, no CSRF surface).
6. **Capabilities fail closed.** `/api/meta` becomes the only gate: `capabilities{search, calendar, fareRules, booking, payment, account, reset, individualSignup, twoFactor, social, content, hotels, tours, visa, multiCity, fareTypes[]}` plus the legacy `loginAvailable`/`resetAvailable`; missing/unreachable meta means all false. Flags derive from settings (e.g. `flybooking_search_path`, `flybooking_booking_path`, `booking_mock_enabled`), not URL inspection.
7. **Errors.** `error_code` taxonomy: `VALIDATION_FAILED` 422, `AUTH_REQUIRED`/`AUTH_INVALID` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `FARE_CHANGED`/`CONFLICT` 409 (with `data.price` on fare change), `SEARCH_EXPIRED`/`FARE_EXPIRED`/`HOLD_EXPIRED` 410, `RATE_LIMITED` 429 + `retry_after`, `CAPABILITY_UNAVAILABLE` 501, `PROVIDER_UNAVAILABLE` 502, `PROVIDER_TIMEOUT` 504. `SearchError` messages stay verbatim (`message` unchanged) and gain a code.
8. **State TTLs.** search session 900 s (cap 1800 s by provider `search_ttl`), fare quote 600 s, hold 1800 s or provider `expires_at`, booking draft 1800 s, payment intent 900 s, reset token 900 s, OTP 300 s, mock token 3600 s (refresh 30 d, blocked), saved-traveller rows persist for the process.
9. **Caching.** `Cache-Control`: public 300 s + SWR 600 for `/api/catalog/*` and `/api/content/*`; `no-store` for sessions (POST and GET), `/api/bookings/*`, `/api/account/*`, `/api/auth/*`; snapshot adds `ETag`/`If-None-Match` → 304. Nothing user-scoped is shared.
10. **Rate limits.** Generalise `RateRule` with `methods: frozenset[str]` and match `(method, path)` (today only POST is checked). New budgets: search create 30/IP/10 min (mock 60), session poll 120/IP/10 min, calendar 60/IP/10 min, fares/rules/revalidate 120/IP/10 min, booking create 20/IP/h, booking mutate 120/IP/h, payment 10/IP/h, reset 10/IP/h + 5/email/h, otp resend 10/IP/h + 3/email/h, login-OTP 20/IP/10 min, social 20/IP/15 min. Keys keep `path:ip:{ip}` / `path:email:{hash}`.

## Endpoint catalogue (method, path, purpose, request, response, mode availability)

Legend: **B** both modes, same data (Uddol-owned); **M** mock implemented now, live `501` until the adapter/provider path is configured; **P** provider proxy. All paths under `/api`; new responses use the envelope, `data` shown.

### Existing 9

| Method · path|Purpose|Request|Response `data`|Mode |
|---|---|---|---|---|
| GET `/health`|liveness|—|`{mode?}` (mode hidden in prod)|B |
| GET `/meta`|capability flags|—|`{name,mode,loginAvailable,resetAvailable,capabilities{…}}`|B |
| GET `/catalog/airports`|airport lookup/master|`q?` (≤60), `country?`, `city?`, `limit?`, `cursor?`|`{airports[],total,nextCursor,version}`|B |
| GET `/catalog/airlines`|airline directory|`q?`, `page?`, `limit?`|`{airlines[],total,page,limit,version}`|B |
| GET `/flights/search`|sync search facade|`from,to,depart,return?,tripType,adults,children,infants,cabin` + `fareType?`, `sortBy?`, `page?`, `limit?`|`{query,currency,itineraries,return_itineraries,searchId,expiresAt,totalCount,filters,sampleData}`|M |
| POST `/auth/register`|agency signup → provider|16 aliased fields + `termsAccepted`, `termsVersion`|provider envelope relayed, `data` untouched|P |
| POST `/auth/verify-otp`|signup OTP|`{email,otp}` + `purpose?`|provider envelope relayed, `data.verified=true` added|P |
| POST `/auth/login`|password login|`{email,password,remember}`|`{access_token,token_type,user,expires_at,refresh_token?,challenge?}`|P (`FLYBOOKING_LOGIN_PATH`) |
| POST `/auth/forgot-password`|reset request|`{email}`|`{}` (anti-enumeration)|M |

### Search & fares

| Method · path|Purpose|Request|Response `data`|Mode |
|---|---|---|---|---|
| POST `/flights/search/sessions`|create search session|`SearchCriteria` (1–3 legs, pax, cabin, fareType, currency)|`{searchId,status,progress,expiresAt,criteria}`|M |
| GET `/flights/search/sessions/{searchId}`|poll / snapshot|`page,limit,sortBy,airlines,stops,departWindow,refundable,priceMin,priceMax`|`{searchId,status,progress,expiresAt,currency,itineraries,return_itineraries?,filters,totalCount,sampleData}`|M |
| DELETE `/flights/search/sessions/{searchId}`|release session|—|`{}`|M |
| GET `/flights/calendar`|fare-per-date|`from,to,departStart,departEnd,tripType,adults,children,infants,cabin,fareType?` (≤62-day window)|`{from,to,currency,days[{date,minTotal,available}],sampleData}`|M |
| GET `/flights/search/sessions/{searchId}/itineraries/{itineraryId}/fares`|branded fares|—|`{itineraryId,fareFamilies[],expiresAt}`|M |
| GET `/flights/search/sessions/{searchId}/fares/{fareId}/rules`|fare rules|—|`FareRules`|M |
| POST `/flights/search/sessions/{searchId}/fares/{fareId}/revalidate`|check price|`{expectedTotal}`|`{fareId,price,totalPrice,changed,expiresAt}`|M |

### Booking, payment & confirmation (auth required)

| Method · path|Purpose|Request|Response `data`|Mode |
|---|---|---|---|---|
| POST `/bookings`|create draft, revalidate fare|`{searchId,legs[{legIndex,itineraryId,fareId}],passengers[],contact,addOns?,idempotencyKey?}`|`Booking` (`DRAFT`)|M |
| GET `/bookings/{bookingId}`|read draft/booking|—|`Booking`|M |
| PATCH `/bookings/{bookingId}`|update contact/fare/add-ons|`{contact?,fareId?,addOns?}`|`Booking`|M |
| POST `/bookings/{bookingId}/passengers`|replace passenger list|`{passengers[]}`|`{passengers[],price}`|M |
| GET `/bookings/{bookingId}/add-ons`|ancillary catalogue|`segment?`|`{items[{code,type,label,price,currency}],currency}`|M |
| PUT `/bookings/{bookingId}/add-ons`|select ancillaries|`{selections[{code,passengerIndex,segmentIndex?}]}`|`{addOns[],price}`|M |
| POST `/bookings/{bookingId}/payment`|initiate payment|`{method,returnUrl?}`|`PaymentIntent`|M |
| GET `/bookings/{bookingId}/payment`|payment status|—|`PaymentIntent`|M |
| POST `/bookings/{bookingId}/cancel`|cancel / release hold|`{reason?}`|`Booking` (`CANCELLED`)|M |
| GET `/bookings/{bookingId}/confirmation`|PNR, tickets, invoice|—|`Confirmation` (409 until `CONFIRMED`)|M |

Out of band: `POST /api/payments/webhook` (provider→gateway, HMAC header, no CORS, not in OpenAPI for browsers) is contract-only until a PSP/provider is named.

### Auth, session & account

| Method · path|Purpose|Request|Response `data`|Mode |
|---|---|---|---|---|
| POST `/auth/register/individual`|individual signup|`IndividualRegisterRequest`|`{email,otpRequired:true}`|M |
| POST `/auth/otp/resend`|resend code|`{email,purpose}`|`{sentAt,retryAfter}`|M |
| POST `/auth/login/verify-otp`|2FA completion|`{challengeId,otp,rememberDevice?}`|`LoginData`|M |
| POST `/auth/social/{provider}`|Google/Facebook exchange|`{"idToken" or "accessToken"}`|`LoginData`|M |
| POST `/auth/reset-password`|confirm reset|`{token,password,confirmPassword}`|`{}`|M |
| GET `/auth/session`|validate session|Bearer|`{user,expiresAt,issuedAt}`|M |
| POST `/auth/logout`|revoke token|Bearer|`{}`|M |
| POST `/auth/refresh`|rotate access token|`{refreshToken}`|`{access_token,expires_at,refresh_token}`|M |
| GET `/account`|profile|Bearer|`AccountProfile`|M |
| PATCH `/account`|edit profile|`{title?,firstName?,lastName?,companyName?,address?,phone?}`|`AccountProfile`|M |
| GET `/account/bookings`|my bookings|`status?,from?,to?,page?,limit?`|`{bookings[AccountBookingSummary],total,page,limit}`|M |
| GET `/account/travellers`|saved travellers|—|`{travellers[]}`|M |
| POST `/account/travellers`|save traveller|`Passenger`|`{travellerId}`|M |
| DELETE `/account/travellers/{travellerId}`|delete|—|`{}`|M |

### Content, catalog & verticals

| Method · path|Purpose|Request|Response `data`|Mode |
|---|---|---|---|---|
| GET `/content/home`|home merchandising|—|`HomeContent`|B |
| GET `/content/offers`|offer list|`type?,page?,limit?`|`{offers[],total,page,limit}`|B |
| GET `/catalog/cities`|city grouping of airports|`q?,country?`|`{cities[CityNode],total}`|B |
| GET `/catalog/countries`|travel countries|—|`{countries[{code,name,region,airportCount}]}`|B |
| GET `/catalog/airports/{code}`|airport master detail|—|`Airport`|B |
| GET `/catalog/airports/snapshot`|versioned bulk (gzip, ETag)|`since?`|`{version,updatedAt,airports[]}`|B |
| GET `/catalog/geo/countries`|signup geo|`q?`|`{countries[GeoCountry]}`|B |
| GET `/catalog/geo/cities`|signup geo|`countryCode` (default BD)|`{cities[GeoCity]}`|B |
| GET `/hotels`|stays listings|`city?,checkIn?,checkOut?,guests?,page?,limit?`|`{items[VerticalListing],total,page,limit,currency,sampleData}`|B |
| GET `/tours`|holiday listings|`country?,nights?,page?,limit?`|same|B |
| GET `/visa`|visa listings|`country?,type?,page?,limit?`|same|B |

## DTO sketches (search, fare, booking, auth, account, content, catalogs)

```text
SearchCriteria { tripType:"one_way"|"round_trip"|"multi_city",
  legs:[{from, fromType?:"airport"|"city", to, toType?, depart:"YYYY-MM-DD"}]  // 1..3; round_trip needs legs[1]
  returnDate?, adults:1-9, children:0-8, infants:0-4, cabin:"economy"|"premium_economy"|"business"|"first",
  fareType?:"regular"|"student"|"umrah", currency:"BDT", directOnly?:false }
SearchSession { searchId, status:"pending"|"partial"|"complete"|"empty"|"failed"|"expired",
  progress:0-100, criteria, currency, expiresAt, itineraries:Itinerary[], return_itineraries?:Itinerary[],
  filters:Facets, totalCount, sampleData }
Itinerary { id, airline:{code,name,color,logoUrl?}, flightNumber, legs:[{departure:{airport,city,at},
  arrival:{airport,city,at}, durationMinutes, stops, stopAirports, segments:[{carrier,marketingCarrier?,
  flightNumber, aircraft?, from, to, departAt, arriveAt, terminalFrom?, terminalTo?, durationMinutes,
  layoverMinutes?}]}], cabin, fareName, refundable, baggageKg, price:{amount,currency},
  totalPrice:{amount,currency}, fareBreakdown:{adults,children,infants}, fareFamilies?, expiresAt }
Facets { price:{min,max}, stops:[{value,count}], airlines:[{code,name,count,minPrice}],
  departWindows:[{key:"00-06"|"06-12"|"12-18"|"18-24",count}], refundable:[{value,count}], baggage:[{kg,count}] }
```

```text
FareFamily { fareId, brandName, fareName, cabin, bookingCode, fareBasis, refundable, changeable,
  baggage:{carryOnKg,checkedKg,pieces}, price, totalPrice, fareBreakdown,
  rules?:{refund:{allowed,feeFrom}, change:{allowed,feeFrom}}, seatsLeft?, expiresAt }
FareRules { fareId, itineraryId, fareBasis, bookingCode, cabin, refundable, changeable,
  baggage:[{segmentIndex,paxType:"ADT"|"CHD"|"INF",carryOnKg,checkedKg,pieces}],
  penalties:[{paxType,type:"cancel"|"change",beforeDeparture,noShow,currency}],
  breakdown:[{paxType,base,tax,total,count}], source:"mock"|"provider", expiresAt }
Passenger { type:"adult"|"child"|"infant", title:"MR"|"MRS"|"MS"|"DR", firstName, lastName,
  gender?:"M"|"F"|"O", dateOfBirth:"YYYY-MM-DD", nationality:"BD", mobile?,
  passport?:{number,expiry,issueCountry}, frequentFlyer?, meal?, wheelchair?, seatPreference? }
Contact { email, mobile, countryCode:"+880" }
Booking { bookingId, status:"DRAFT"|"AWAITING_PAYMENT"|"CONFIRMED"|"FAILED"|"EXPIRED"|"CANCELLED",
  searchId, itinerary:Itinerary, passengers:Passenger[], contact:Contact,
  addOns:[{code,label,type,price,currency}], price:{base,tax,addOns,fees,discount,total,currency},
  holdExpiresAt, expiresAt, payment?:PaymentIntent, confirmation?:Confirmation, createdAt, updatedAt, sampleData }
PaymentIntent { paymentId, bookingId, status:"PENDING"|"PAID"|"FAILED"|"CANCELLED",
  method:"card"|"bkash"|"nagad"|"rocket"|"bank"|"emi", amount, currency, redirectUrl?, instructions?, expiresAt }
Confirmation { pnr, ticketNumbers[], invoice:{id,number,issuedAt,total,currency}, itinerary, passengers,
  baggage:[{passengerIndex,segmentIndex,checkedKg,pieces}] }
```

```text
AgencyRegisterRequest { …existing 16 aliased fields…, termsAccepted:true, termsVersion:"2026-12-30", refcode? }
   // terms/refcode are Uddol-only: logged (consent audit), excluded from to_upstream()
IndividualRegisterRequest { firstName, lastName, email, mobile, password, termsAccepted, termsVersion }
VerifyOtpRequest { email, otp:"^\\d{4,6}$", purpose?:"signup"|"login"|"reset" }   // default signup
LoginRequest { email, password, remember?:false }                                // remember now forwarded
LoginData { access_token, token_type:"bearer", expires_at, refresh_token?, user:AuthUser,
            challenge?:{challengeId,type:"otp",expiresAt,note?} }
AuthUser { email, title?, firstName?, lastName?, companyName?, accountType:"agency"|"individual", emailVerified? }
ResetPasswordRequest { token, password, confirmPassword }                         // min 8, max 128, match enforced
SessionResponse { user:AuthUser, expiresAt, issuedAt }
AccountProfile { user:AuthUser, mobile?, address?, geo?:{division,district,zone,zip},
  agency?:{tradeLicenseNumber,civilAviationLicenseNumber,iataNumber?,currency?}, createdAt? }
AccountBookingSummary { bookingId, pnr?, status, route:{from,to}, departAt, airline:{code,name},
  total:{amount,currency}, createdAt }
Traveller { travellerId, …Passenger, createdAt }
HomeContent { version, generatedAt, banners:[{id,imageUrl,targetUrl,alt,placement}], offers:Offer[],
  destinations:[{code,city,country,fromPrice?,currency?,imageUrl?,href}], topAirlines:[{code,name,logoUrl?}],
  hotDeals:[{id,title,body?,cta}], trust:{licences:[{label,number}], paymentMethods:[string]}, sampleData:false }
Offer { id, slug?, type:"flight"|"hotel"|"tour"|"visa"|"bank", title, body, promoCode?, validFrom?,
  validUntil?, imageUrl?, cta:{label,href}, terms? }
Airport { code, name, city, cityCode?, country, countryCode, domestic, lat, lon, timezone,
  utcOffsetMinutes, type:"airport"|"city", isSelectable, updatedAt }
CityNode { id, city, country, countryCode, airportCodes[], airportCount, isSelectable }
Airline { code, iata, name, color, logoUrl?, country?, countryCode? }
GeoCountry { code, name, iso3, dialCode }   GeoCity { id, name, countryCode }
VerticalListing { id, kind:"hotel"|"tour"|"visa", title, city?, country, nights?, rating?,
  priceFrom:{amount,currency}, imageUrl?, href, tags[] }
```

## What current 9 endpoints need to change

- **`GET /api/health`** — unchanged shape; add `data.version` and, outside production, `data.mode` (existing). No auth.
- **`GET /api/meta`** — add `capabilities{…}` and `fareTypes[]`; make `loginAvailable`/`resetAvailable` read from the same derivation; omit `mode` in production (TS `MetaData.mode?`); keep 300 s public cache (flags change at deploy only).
- **`GET /api/catalog/airports`** — extend existing query with `country`, `city`, `limit` (≤50, default 50), `cursor`; response adds `total`, `nextCursor`, `version`, and airport rows gain `countryCode`, `type`, `isSelectable`, `updatedAt` (all additive to today's 10 keys). Move the literal list behind a `catalog_data` module and a snapshot loader; keep `q` substring semantics but drop matches on country only unless `country` is passed.
- **`GET /api/catalog/airlines`** — add `q`, `page`, `limit`, `logoUrl`, `country`; keep `code,name,color` first-class; return `total/page/limit/version`; stable sort by name.
- **`GET /api/flights/search`** — keep the parameter names and validation messages; add `fareType`, `sortBy` (`cheapest|fastest|best|earliest`), `page`, `limit`; return `searchId`, `expiresAt`, `totalCount`, `filters`, `status`. On empty inventory return `200 {itineraries:[],return_itineraries:[],status:"empty",totalCount:0}` — never 422 — and keep 422 for invalid input with `error_code:"VALIDATION_FAILED"`. `sampleData` becomes `true` only in mock. Add `Cache-Control: no-store` (or `private, max-age=30` in mock). Internally call the session engine (create → drain → serialize) so the two surfaces cannot diverge. Legacy `return_itineraries` stays until the UI migrates to `legs[]`.
- **`POST /api/auth/register`** — fix the P0 mobile rule so the documented sample passes (accept `^1[3-9]\d{8}$` after stripping `0`/`+880`, and own the regex in config); add `DR` to the title literal (or remove it from the form — decide with client, pick one); uppercase `division/district/zone`; add Uddol-only `termsAccepted`/`termsVersion`/`refcode` fields excluded from `to_upstream()`; log consent `{email_key, version, request_id, at}`; mirror client max lengths. Keep single-flight, IP 5/h + email 3/h, provider envelope relay. Add `error_code` derived from provider `status_code`.
- **`POST /api/auth/verify-otp`** — accept `purpose` (default `signup`, forwarded only when the provider supports it); add `data.verified:true` and `data.email` on success without touching the relayed `message`; keep 4–6 digits, 5-attempt guard, single-flight.
- **`POST /api/auth/login`** — forward `remember`; normalise `{data:{token:{access,refresh}}}` and `{data:{access_token}}` into `LoginData`; emit `challenge` (200, `status:true`) for 2FA instead of a token; add `expires_at`/`refresh_token`; `501 CAPABILITY_UNAVAILABLE` when live path unset; keep mock PBKDF2 path and 10/IP+10/email per 15 min; add `error_code`.
- **`POST /api/auth/forgot-password`** — replace the unconditional 501 with a real flow: always `200` for valid email (anti-enumeration), store a single-use 900 s token in mock (returned only in mock body for dev), proxy once `flybooking_forgot_path` exists; keep the limiter; `501` only when unconfigured.
- **Global** — CORS `allow_methods` add `PATCH`,`DELETE` and `allow_headers` add `idempotency-key`; `_cache_control` add `/api/content/`, and `no-store` for `/api/flights/search`, `/api/bookings/`, `/api/account/`; generalise the middleware rate check to `(method, path)`; add `error_code` support to `error_envelope`/`send_error`; add `ok()` helper so success envelopes standardise; keep 64 KiB body cap (9 passengers fit; revisit for add-on batches); `require_user` dependency lives beside `guard.py`.

## Blocked-awaiting-provider vs mockable

**Mockable now (no client dependency, ships behind flags):** all search/fare surfaces over the existing deterministic engine — session create/poll/delete, calendar derived per-date from the same seed (same price as a search on that date), branded fares expanded from the existing four families, rules/baggage/penalties, revalidate with price-drift simulation; full booking state machine (draft → passengers → add-ons → payment → confirmed PNR, `sampleData:true`); hold/expiry and idempotency; mock tokens' session/logout/refresh; individual signup, 2FA challenge, social stub, resend, reset-password; account profile/bookings/travellers from mock store; content/home and offers; catalog city grouping, airport master/snapshot, geo countries/cities, BD city list; hotels/tours/visa sample listings. These unblock every UI screen and every frontend type change.

**Blocked on new provider endpoints/contracts:** live login path + token scheme (currently only `FLYBOOKING_LOGIN_PATH` and no payload spec), search/legs/polling, calendar, fare families/rules, check-price, booking create, add-on/seat/meal/ancillary pricing, payment initiate/status/callback, PNR/ticket/invoice retrieval, cancel/refund/reissue, account profile/bookings/travellers/invoices, agency document upload (business signup reuses the 16-field payload — the 4-step wizard is frontend-only; IATA/currency/country/city/logo/docs have no provider slot), individual registration (is `/v1/register` agency-only?), OTP TTL/width/resend semantics, 2FA/validate-login-OTP, social token exchange, provider error-code → HTTP map, token expiry/refresh/revocation, multi-city and Student/Umrah fare-type support, whether offers/geo/currency are provider-supplied. Each stays `M` + `501 CAPABILITY_UNAVAILABLE` until the contract lands; `docs/api/flybookingbd-auth.md` is the only settled source today. Do not proxy any reference API to fill these gaps.

## Testing & migration plan

**Tests.** Extend `backend/tests` (pytest, `MockTransport`, `Settings(_env_file=None, mode="mock")`): DTO contract tests — every response model built, exact key set, JSON round-trip; envelope tests — `status/status_code/message`, `error_code` on failure, `request_id` echo, 422 first-error text; TTL tests with injected clock — session 900 s → 410 `SEARCH_EXPIRED`, hold, payment intent, sweeper; state tests — create → poll → fares → revalidate → booking → pay → confirm, foreign booking 404, idempotent `POST /bookings` returns the same `bookingId`, concurrent identical creates coalesce via `SingleFlight`; rate-limit matrix incl. GET rules and 429 `Retry-After`; mode matrix — mock works, live without paths → 501 + false capabilities, live with paths → provider stub hit once; snapshot ETag/304/`since` and city grouping; content/vertical shapes; existing 180 tests kept as-is. E2E: add fixtures to `e2e/support/mock-api.ts`; new specs for fare modal, calendar strip, 4-step booking, reset-password and session-validate; meta spec asserts the full flag set.

**Migration, four phases, no big-bang.** *Phase 0 (compat):* `error_code`, success `request_id`, `capabilities`, catalog pagination/city fields, generalised rate rules, consent logging, mobile/title fixes; frontend `MetaData.capabilities?` and `ApiResult.error_code?` optional. *Phase 1 (search):* session engine behind the adapter interface; `GET /api/flights/search` becomes a thin caller; add sessions, calendar, fares, rules, revalidate; `types.ts` gains `SearchSession`, `FareFamily`, `FareRules`, `Facets`; `search-query.ts` adds `fareType`, repeated `leg` (`FROM,TO,YYYY-MM-DD`, ≤3), `fromType/toType`, and lifts the `multi_city` refusal once the server accepts it; `selection.ts` stores `searchId`, `fareId`, `expiresAt` and a fare snapshot (`uddol.selection.v3`); polling hook with abort/backoff honouring `retry_after`. *Phase 2 (booking/auth/account, still mock):* booking endpoints, auth additions, reset page, `/api/auth/session` validation, `apiFetch` gains `Authorization` injection (none today) and 401 → clear session + `returnTo`; `/flights/book` becomes an auth-gated 4-step flow fed by booking IDs, not sessionStorage. *Phase 3 (live adapter):* `FlyBookingProvider` against signed contracts, route gating by capability, recorded-fixture contract tests from the provider sandbox. Deprecation: keep `GET /api/flights/search` and `return_itineraries` one release after the UI stops reading them. Single-worker warning stands until state moves to Redis; every TTL/cap is config-driven so tests and ops can tune it.
