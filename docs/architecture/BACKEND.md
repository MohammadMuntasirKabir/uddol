# Uddol Backend — FastAPI Gateway

The backend (`backend/app`) is a single FastAPI application, created by
`create_app()` in `main.py`. It does four jobs:

1. serve Uddol-owned sample data (flights, catalog, content, verticals);
2. run the mock auth/booking/account flows entirely in process;
3. act as the **only** network boundary to the flybookingbd provider when
   `FLYBOOKING_MODE=live`;
4. apply the cross-cutting contract — envelope, request IDs, CORS, body caps,
   rate limits, cache headers, error codes, logging.

Python 3.14 (`.python-version`), FastAPI ≥ 0.115, Pydantic v2 / pydantic-settings,
httpx, uvicorn. Locked with `uv.lock`. No database, no Redis, no background
queue.

---

## 1. Application factory and lifecycle

`create_app(settings=None, transport=None)`:

- reads `Settings()` (cached by `lru_cache`; tests pass an explicit instance);
- **refuses** `FLYBOOKING_MODE=mock` when `ENVIRONMENT=production` — raises
  `RuntimeError` at import/startup;
- configures `uddol.*` logging and builds the rate-rule table from settings;
- attaches `app.state.settings`, `app.state.flybooking` (`FlyBookingClient`),
  `app.state.mock` (`MockProvider`), `app.state.attempts` (`AttemptGuard`),
  `app.state.limiter` (`SlidingWindowLimiter`), `app.state.singleflight`
  (`SingleFlight`). Search sessions, bookings and accounts are attached lazily
  on first use by their `get_store(app)` helpers;
- installs exception handlers for `RequestValidationError`,
  `StarletteHTTPException` and unhandled `Exception`;
- includes the nine routers and defines `/api/health` and `/api/meta`;
- adds `CORSMiddleware` then `RequestContextMiddleware`;
- disables `/docs`, `/redoc`, `/openapi.json` when `ENVIRONMENT` is
  `production`/`prod`.

The lifespan logs the mode (warning when `live`), starts a 60-second sweeper
task, and closes the provider HTTP client on shutdown. The sweeper calls
`sweep()` on the limiter, attempt guard, mock provider, and — when present —
`app.state.flight_sessions`, `app.state.booking_store`, `app.state.account_store`.

Module-level `app = create_app()` exists so `uvicorn app.main:app` works.

---

## 2. Layering

| Layer | Files | Rule |
|---|---|---|
| HTTP boundary | `main.py`, `responses.py`, `deps.py`, `schemas.py`, `net.py` | Own the wire format and cross-cutting concerns. No business logic beyond validation. |
| Routers | `routers/*.py` | Parse/validate input, choose provider or engine, shape the response. Each router owns a URL prefix and its Pydantic request models. |
| Domain engines | `flights_engine.py`, `catalog.py`, `catalog_data.py`, `content_data.py`, `vertical_data.py` | Pure-ish generation, indexing and formatting over sample data. No FastAPI imports in `catalog_data` / `content_data` / `vertical_data`; `flights_engine` raises `SearchError`. |
| Stores | `flights_engine.FlightSessionStore`, `booking_store.py`, `account_store.py`, `mock_provider.py`, `guard.py`, `ratelimit.py` | Process-local mutable state with TTL, caps and locks. Each exposes `sweep()` where it has expiry. |
| Provider client | `upstream.py` | httpx transport, timeout handling, envelope normalisation. |

Routers never construct an `httpx` client; stores never import FastAPI; the
provider client never imports routers. `routers/bookings.py` and
`routers/account.py` import store getters with `try/except ImportError`
fallbacks, which are defensive only.

---

## 3. Request pipeline

`RequestContextMiddleware` (pure ASGI, outermost) wraps every HTTP request:

1. **Request ID.** `X-Request-Id` is accepted when it matches
   `^[A-Za-z0-9-]{8,64}$`; otherwise a 32-hex UUID is generated. It is stored
   on `scope["state"]["request_id"]`, put in a `ContextVar` for logs, and
   echoed on every response (including errors). A client-supplied ID is
   honoured verbatim — it is a correlation value, not a trust decision.
2. **CORS.** For exact `Origin` matches in `FRONTEND_ORIGINS`, the middleware
   adds `Access-Control-Allow-Origin` and `Vary: Origin`. `CORSMiddleware`
   handles preflight with `allow_credentials=False`, methods
   `GET/POST/PUT/PATCH/DELETE/OPTIONS`, allowed headers `content-type`,
   `authorization`, `x-request-id`, `idempotency-key`, exposed headers
   `x-request-id`, `retry-after`, `max_age=600`.
3. **IP rate limit.** If `(method, path)` matches a rule and
   `RATE_LIMIT_ENABLED`, the client IP is resolved (`net.resolve_client_ip`)
   and checked against `SlidingWindowLimiter`. Rejection returns `429` with
   `Retry-After` and `retry_after` in the body, and logs `rate_limit_hit`.
4. **Body cap.** `POST/PUT/PATCH` bodies are buffered up to 64 KiB
   (`MAX_BODY_BYTES`). A larger `Content-Length` or streamed body returns
   `413 PAYLOAD_TOO_LARGE`. The buffered body is replayed downstream.
5. **Content type.** For a request whose `(method, path)` matched a rate rule
   and which carried a non-empty body, the media type must be
   `application/json` or `*+json`; otherwise `415 UNSUPPORTED_MEDIA_TYPE`.
   Unmatched routes skip this check so FastAPI's own `405`/`404` apply.
6. **Response decoration.** On `http.response.start`, adds `X-Request-Id`,
   `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, CORS
   headers and a computed `Cache-Control` (§7).
7. **500 containment.** Any uncaught exception is logged with the request ID;
   if the response has not started, the client gets a `500 INTERNAL_ERROR`
   envelope (`no-store`) instead of a stack trace.

Note: `X-Frame-Options`, CSP and `Permissions-Policy` are emitted by Next.js
(`next.config.ts`), not by FastAPI. The edge proxy should add HSTS for
`/api/*`.

---

## 4. Endpoint groups

Auth column: `—` public, `mock-user` = `require_user` (bearer, mock mode only),
`gate` = PH-01 check in live mode.

### 4.1 System

| Method & path | Purpose | Notes |
|---|---|---|
| `GET /api/health` | Liveness | `data: {mode}` outside production; `data: {}` in production. `no-store`. |
| `GET /api/meta` | Capability discovery | `name`, `mode`, `loginAvailable`, `resetAvailable`, `capabilities{search, sampleSearch, calendar, fareRules, booking, payment, account, reset, individualSignup, twoFactor, social, content, hotels, tours, visa, multiCity, fareTypes[], registrationOpen}`. Public cache. |

### 4.2 Auth (`/api/auth`, routers `auth.py`, `auth_ext.py`)

| Method & path | Auth | Mock behaviour | Live behaviour |
|---|---|---|---|
| `POST /register` | gate | Creates pending registration; OTP `1234`; duplicate → `409 CONFLICT`. | PH-01 gate (`503 REGISTRATION_LEGAL_PENDING` if `LEGAL_PAGES_FINAL=false`); else `FlyBookingClient.register` → provider. |
| `POST /verify-otp` | — | Verifies pending OTP; success creates the user; wrong OTP `400 INVALID_OTP`; cap → `429`. | Proxies to `FLYBOOKING_VERIFY_OTP_PATH`. |
| `POST /login` | — | Password check → session, or 2FA challenge when `MOCK_LOGIN_OTP=true`; bad credentials `401 AUTH_INVALID`. | Proxies `FLYBOOKING_LOGIN_PATH`; `501 CAPABILITY_UNAVAILABLE` when unset. |
| `POST /forgot-password` | — | Returns a reset token in `data` with generic message. | Proxies `FLYBOOKING_FORGOT_PATH`; `501` when unset. |
| `POST /register/individual` | — | Mock-only; pending individual signup. | `501 CAPABILITY_UNAVAILABLE`. |
| `POST /otp/resend` | — | Mock-only; refreshes pending OTP TTL. | `501`. |
| `POST /login/verify-otp` | — | Mock-only; exchanges `challengeId` + OTP for a session. | `501`. |
| `POST /social/{provider}` | — | Mock-only; `google`, `facebook`, `apple`; others `404`. | `501`. |
| `POST /reset-password` | — | Single-use reset token → new password; invalid → `400 INVALID_TOKEN`. | Proxies `FLYBOOKING_RESET_PATH`; `501` when unset. |
| `GET /session` | mock-user | Returns profile, `issuedAt`, `expiresAt` from the token record. | `401 AUTH_REQUIRED` (no provider introspection). |
| `POST /logout` | mock-user | Revokes the token and all tokens for the email. | `401`. |
| `POST /refresh` | — | Rotates a refresh token into a new session. | `501`. |

`GET /api/auth/*`, `POST /api/auth/*` are `no-store`. Email-keyed limits run
before the handler body; the email itself is hashed (`email_key`, SHA-256
prefix 16 hex) in logs and limiter keys.

### 4.3 Catalog and flights

| Method & path | Source | Notes |
|---|---|---|
| `GET /api/catalog/airports` | legacy `catalog.AIRPORTS` | The 26 flyable sample airports; optional `q` ≤ 60 chars. |
| `GET /api/catalog/airlines` | legacy `catalog.AIRLINES` | 20 carriers used by the sample engine. |
| `GET /api/catalog/cities` | `catalog_data` | 236 city groups; `q`, `country`, `limit` 1–100. |
| `GET /api/catalog/countries` | `catalog_data` | 75 countries. |
| `GET /api/catalog/airports/snapshot` | `catalog_data` | All 255 airports; `since` param; ETag/`If-None-Match` → `304`; gzip when accepted; version `2026-12-30.1`. |
| `GET /api/catalog/airports/{code}` | `catalog_data` | 3-letter code; `404 NOT_FOUND` otherwise. |
| `GET /api/catalog/geo/countries` | `catalog_data` | Dial codes and regions. |
| `GET /api/catalog/geo/cities` | `catalog_data` | `countryCode` default `BD`; 72 Bangladesh entries (8 divisions + 64 districts). |
| `GET /api/flights/search` | `flights_engine` | Synchronous facade: validates criteria, generates results and **also creates a search session**; filters/sort/page applied. |
| `POST /api/flights/search/sessions` | `flights_engine` | Validates and stores a session; returns `searchId`, `status: complete`, `progress: 100`, `expiresAt`, `criteria`. |
| `GET /api/flights/search/sessions/{searchId}` | store | Filter/sort/page the stored results; `410 SEARCH_EXPIRED` after TTL, `404` if unknown. |
| `DELETE /api/flights/search/sessions/{searchId}` | store | Drops the session (`410`/`404` semantics as above). |
| `GET /api/flights/search/sessions/{searchId}/itineraries/{itineraryId}/fares` | store | `fareFamilies[]` for one itinerary. |
| `GET /api/flights/search/sessions/{searchId}/fares/{fareId}/rules` | engine | Baggage by segment/pax, penalties scaled from the fare, base/tax split, `source: "mock"`. |
| `POST /api/flights/search/sessions/{searchId}/fares/{fareId}/revalidate` | engine | Compares `expectedTotal` with the stored total; `changed` flag. |
| `GET /api/flights/calendar` | engine | Min total per day over 1–62 days, within 330 days; one-way or round-trip with `returnNights` 0–60. |

Flights endpoints are **not mode-switched**: they always run the local sample
engine. Live mode does not change search results.

### 4.4 Bookings (`/api/bookings`, `require_user`)

| Method & path | Behaviour |
|---|---|
| `POST /api/bookings` | Creates a `DRAFT` from a search session, itinerary and optional fare/return leg; accepts `legs` (max 1) or flat `itineraryId`; optional passengers, contact, add-ons, `idempotencyKey`; hold 1800 s. |
| `GET /api/bookings` | Owner's bookings, summaries newest first. |
| `GET /api/bookings/{id}` | Full booking; unknown or foreign → `404 NOT_FOUND`. |
| `PATCH /api/bookings/{id}` | Updates contact, fare (`fareId`) and/or add-ons; reprices. |
| `POST /api/bookings/{id}/passengers` | Replaces passengers; counts must match the search. |
| `GET /api/bookings/{id}/add-ons` | Returns the 4-item add-on catalogue. |
| `PUT /api/bookings/{id}/add-ons` | Replaces add-ons; reprices. |
| `POST /api/bookings/{id}/payment` | Mock payment → `CONFIRMED`, PNR, invoice; returns `{payment, booking}`. |
| `GET /api/bookings/{id}/payment` | Payment intent or `404`. |
| `POST /api/bookings/{id}/cancel` | Active booking → `CANCELLED`; optional reason. |
| `GET /api/bookings/{id}/confirmation` | Confirmation or `409 NOT_CONFIRMED`. |

State rules and the reasoning behind them are in
[DATA-MODEL.md](DATA-MODEL.md#4-booking-state-machine).

### 4.5 Account (`/api/account`, `require_user`)

| Method & path | Behaviour |
|---|---|
| `GET /api/account` | Profile from the mock provider plus `mobile`, `phone`, `address`, `geo`, `agency`, `createdAt` when present. |
| `PATCH /api/account` | Updates title/name/company/address/phone (`extra="forbid"`); unknown account → `404`. |
| `GET /api/account/bookings` | Booking summaries via the booking store. |
| `GET /api/account/travellers` | Saved travellers for the owner. |
| `POST /api/account/travellers` | Adds a traveller (`trv_` + 16 hex); max 50 per user. |
| `DELETE /api/account/travellers/{id}` | Removes one; `404` when absent. |

### 4.6 Content and verticals

| Method & path | Behaviour |
|---|---|
| `GET /api/content/home` | Home content bundle (`version 2026-12-30.1`, banners, offers, destinations, top airlines, hot deals, trust, `sampleData`). |
| `GET /api/content/offers` | Paged offers; `type` ∈ `flight|hotel|tour|visa|bank` (pattern-validated → `422` otherwise); `limit` ≤ 100. |
| `GET /api/hotels` | 14 stays; filters `city`, `guests` 1–20, `checkIn`/`checkOut` (nights derived; `checkOut <= checkIn` → `422`), `sort`, page/limit. |
| `GET /api/hotels/{id}` | Detail with rooms, amenities, policies; `404`. |
| `GET /api/tours` | 14 tours (4 Umrah); `category` `holiday`/`umrah`, `country`, `nights` 1–60, `sort`, page/limit. |
| `GET /api/tours/{id}` | Detail; `404`. |
| `GET /api/visa` | 10 visa products; `country`, `type`, `sort`, page/limit. |
| `GET /api/visa/{id}` | Detail; `404`. |
| `POST /api/visa/inquiries` | Validates consent, mobile (BD normalisation or E.164-ish), email; stores in a bounded in-memory map; returns a sample `VINQ-YYYYMMDD-NNNN` receipt. |

All vertical/content reads are local sample data in both modes and carry
`sampleData: true` at the listing level.

---

## 5. Response envelope and error contract

### 5.1 Success

```json
{
  "status": true,
  "status_code": 200,
  "message": "OK",
  "data": {}
}
```

`ok(data, message)` includes `data` only when it is not `None`. `message` is
user-facing copy; many handlers use the default `"OK"`.

### 5.2 Error

```json
{
  "status": false,
  "status_code": 422,
  "message": "depart must be a valid date (YYYY-MM-DD)",
  "error_code": "VALIDATION_FAILED",
  "request_id": "9f2c1ab04d8e4f6aa1b2c3d4e5f60718"
}
```

- `status_code` mirrors the HTTP status.
- `error_code` comes from an explicit code or `error_code_for_status`.
- `request_id` is added when a request state exists and matches `X-Request-Id`.
- `retry_after` (seconds) accompanies `429`; `Retry-After` is also sent.

Status → default code:

| Status | Code | | Status | Code |
|---|---|---|---|---|
| 401 | `AUTH_REQUIRED` | | 415 | `UNSUPPORTED_MEDIA_TYPE` |
| 403 | `FORBIDDEN` | | 422 | `VALIDATION_FAILED` |
| 404 | `NOT_FOUND` | | 429 | `RATE_LIMITED` |
| 405 | `METHOD_NOT_ALLOWED` | | 500 | `INTERNAL_ERROR` |
| 409 | `CONFLICT` | | 501 | `CAPABILITY_UNAVAILABLE` |
| 410 | `GONE` | | 502 | `PROVIDER_UNAVAILABLE` |
| 413 | `PAYLOAD_TOO_LARGE` | | 504 | `PROVIDER_TIMEOUT` |

Domain codes used explicitly: `SEARCH_EXPIRED` (410), `HOLD_EXPIRED` (410),
`NOT_CONFIRMED` (409), `INVALID_OTP` (400), `AUTH_INVALID` (401),
`INVALID_TOKEN` (400), `REGISTRATION_LEGAL_PENDING` (503, PH-01). Any other
status falls back to `HTTP_ERROR`.

### 5.3 Validation formatting

`RequestValidationError` is flattened to one message: the first error's field
path (body/query/path prefixes removed), with `Value error, ` stripped and
common Pydantic phrases rewritten ("Field required" → "field is required",
"Input should be a valid date…" → "must be a valid date (YYYY-MM-DD)", JSON
decode → "Request body must be valid JSON."). The result is
`422 VALIDATION_FAILED`. Cross-field checks added in Pydantic validators
(e.g. "Multi-city booking is not supported yet.") arrive as this message.

### 5.4 Provider pass-through is the one exception

`auth.py` and `auth_ext.py` return upstream bodies verbatim (`_provider_response`),
adding `request_id` only when the body is an error. Success bodies from the
provider may use the provider's own `message` and omit Uddol fields; the
frontend treats the envelope as `{status, status_code, message, data?}` and
tolerates extras. Error bodies always carry `status: false`, `status_code`,
`message` and `error_code` because `normalise_response`/`error_envelope`
guarantee it.

---

## 6. Authentication dependency

`deps.require_user(request)`:

1. reads `Authorization: Bearer <token>` (case-insensitive scheme, trimmed);
2. missing → `401 AUTH_REQUIRED` ("Sign in to continue.");
3. if the app is not in mock mode → `401` (provider token introspection is not
   implemented);
4. `MockProvider.validate_token(token)` maps the token to an email; expired or
   unknown → `401`;
5. loads the profile and returns an immutable `AuthContext(email, user, token)`.

Consequences: all authenticated routes (`/api/auth/session`, `/api/auth/logout`,
all `/api/bookings*`, all `/api/account*`) are effectively **mock-only**. In
live mode they return `401` even if the provider had issued a token. This is a
known gap recorded in the README and `docs/implementation`.

Ownership is enforced in the stores: `BookingStore.get(id, owner)` returns
`None` when the owner differs, so a foreign booking is indistinguishable from a
missing one (`404`).

---

## 7. Caching headers

`_cache_control(method, path, status)`:

| Condition | Header |
|---|---|
| status ≥ 400, or method `POST`, or `/api/health`, `/api/auth/*`, `/api/account`, `/api/account/*`, `/api/bookings*`, `/api/flights/search*` | `no-store` |
| `GET` on `/api/meta`, `/api/catalog/*`, `/api/content/*`, `/api/flights/calendar`, `/api/hotels*`, `/api/tours*`, `/api/visa*` | `public, max-age=300, stale-while-revalidate=600` |
| anything else | not set |

Errors raised inside the middleware itself (`429`, `413`, `415`, `500`) are
sent directly with `no-store`. The catalog snapshot endpoint additionally sets
`ETag` and `Vary: Accept-Encoding`.

---

## 8. Rate limiting and abuse controls

- **Algorithm.** `SlidingWindowLimiter` keeps a `deque` of monotonic
  timestamps per key, prunes entries older than the window, and rejects when
  `len(bucket) >= limit`, computing `retry_after = ceil(window - age_of_oldest)`.
  Bounded at 5000 keys; on overflow it sweeps then evicts the oldest key. The
  sweeper removes empty buckets every 60 s.
- **Rule matching.** Exact path first, then templated rules compiled to
  anchored regexes (`{param}` → `[^/]+`). Method sets restrict rules (e.g. the
  session-read rule only applies to `GET`).
- **IP source.** `resolve_client_ip` trusts `X-Forwarded-For` only when the TCP
  peer is inside `TRUSTED_PROXIES`, and then uses the **right-most** entry
  (the one appended by the nearest trusted proxy). IPv4-mapped IPv6 collapses
  to IPv4; native IPv6 is bucketed per `/64`.
- **Email limits.** `enforce_email_limit(request, path, email)` is called by
  handlers after validation, keyed by `path:email:<sha256 prefix>`; it reuses
  the same limiter and returns the same `429` shape.
- **OTP attempt guard.** `AttemptGuard` keeps `{attempts, expires_at}` per
  hashed email. `note_otp_sent` creates/extends a record (TTL 900 s around
  sends); `register_attempt` increments on a failed verify; `check_allowed`
  blocks at 5; success calls `clear`. The guard is consulted before the
  provider, so the cap holds even when no pending record exists (e.g. after a
  restart) and counts attempts across resends. A per-email `asyncio.Lock`
  serialises concurrent verifies.
- **Single flight.** `SingleFlight.run(key, factory)` shares one in-flight
  provider call across concurrent identical requests for the same email
  (`register:{email}`, `verify:{email}:{otp hash}`), capped at 1024 entries.
- **What is not limited.** Read endpoints for content, catalog, hotels, tours,
  visa listing, `/api/flights/search` (the synchronous facade),
  `POST /api/account/travellers`, `DELETE` endpoints and `GET /api/auth/session`
  have no rule. `RATE_LIMIT_ENABLED=false` disables all of them (tests do this).

---

## 9. In-memory stores and TTL sweepers

| Store | Location | Data | Limits |
|---|---|---|---|
| `FlightSessionStore` | `app.state.flight_sessions` | `searchId → {criteria, results, createdAt, expiresAt, expiresAtEpoch, ttlSeconds}`; a second `_expired` map remembers expired IDs so the API can answer `410` instead of `404` | TTL 900 s; 500 sessions; evicted sessions are forgotten (not marked expired); `_expired` capped at max(1000, 2×entries) |
| `BookingStore` | `app.state.booking_store` | `bookingId → booking dict`; `_meta` (owner, idempotency key, pax counts, fare base/tax, currency, searchId, hold deadline); `_idempotency[(owner,key)] → bookingId` | Hold 1800 s; terminal retention 24 h; 1000 bookings; idempotency map capped at 2000; `RLock` around all mutations |
| `AccountStore` | `app.state.account_store` | email → `OrderedDict[travellerId → traveller]` | 50 per user; 2000 users; LRU by user |
| `MockProvider` | `app.state.mock` | pending signups, users, access/refresh tokens, reset tokens, login challenges | OTP 300 s; access token 1 h; refresh 30 d; reset 900 s; challenge 300 s; 1000 entries per map with oldest-expiry eviction; `threading.Lock` |
| `AttemptGuard` | `app.state.attempts` | hashed email → attempts/expiry; per-email locks | 5000 records; TTL 900 s |
| `SlidingWindowLimiter` | `app.state.limiter` | key → hit deque | 5000 keys |
| `SingleFlight` | `app.state.singleflight` | key → future | 1024 in-flight |
| Visa inquiries | module global in `vertical_data` | `OrderedDict[inquiryId → record]` | 500 entries; holds name/email/mobile (see DATA-MODEL) |
| Visa/offer counters | derived | — | — |

TTL semantics by store:

- **Sessions.** `get()` checks `now >= expiresAtEpoch`, deletes and records the
  ID as expired, then returns `None`; `was_expired()` drives `410 SEARCH_EXPIRED`.
  `delete()` removes without marking expired. `sweep()` does the same in bulk.
- **Bookings.** Expiry is evaluated lazily on `get`, `find_idempotent`,
  `list_for_user` and in `sweep`: a `DRAFT`/`AWAITING_PAYMENT` booking past
  `holdExpiresAt` becomes `EXPIRED` (in place), and terminal bookings older than
  the 24 h retention are dropped. Booking expiry is a state change, not a
  deletion, until retention passes.
- **Mock tokens/OTPs.** `_prune` removes expired entries at the start of every
  public method and in `sweep()`; a token is additionally checked against its
  expiry on validate.

Sweeper cadence: 60 s. Because every store also checks expiry on read, the
sweeper is a memory reclamation job, not a correctness dependency.

---

## 10. Mock vs live provider behaviour

`/api/meta` is the contract the UI reads:

| Capability | mock | live |
|---|---|---|
| `search` | true | true (sample engine, not provider) |
| `sampleSearch` | true | false |
| `calendar`, `fareRules` | true | false |
| `booking`, `payment`, `account` | true | false |
| `reset` | true | `bool(FLYBOOKING_RESET_PATH)` |
| `individualSignup`, `social`, `multiCity` | true | false |
| `twoFactor` | `MOCK_LOGIN_OTP` | false |
| `content`, `hotels`, `tours`, `visa` | true | true (sample data) |
| `fareTypes` | `regular`, `student`, `umrah` | `regular` |
| `registrationOpen` | true | `LEGAL_PAGES_FINAL` |
| `loginAvailable` | true | `bool(FLYBOOKING_LOGIN_PATH)` |

`resetAvailable` is true in mock or when a reset path is configured.

Per-surface summary:

| Surface | mock | live |
|---|---|---|
| Agency register / verify OTP | `MockProvider` | upstream paths (register gated by PH-01) |
| Login | mock password check / 2FA challenge | upstream if `FLYBOOKING_LOGIN_PATH`, else `501` |
| Forgot / reset password | mock tokens | upstream if paths set, else `501` |
| Individual signup, OTP resend, login OTP, social, refresh | mock | `501 CAPABILITY_UNAVAILABLE` |
| Session, logout, account, bookings | `require_user` + stores | `401 AUTH_REQUIRED` |
| Flights search, calendar, fares, rules, revalidate | local engine | local engine (unchanged, `sampleData: true`) |
| Catalog, content, verticals | local data | local data |

Production guard: `create_app` raises when `ENVIRONMENT=production` and
`FLYBOOKING_MODE=mock`. `/api/health` and `/api/meta` still expose
`mode` in non-production only for health; `/api/meta` always exposes it.

The live login path has no response adapter: the provider's payload is returned
as-is, which is why the README says live login normalisation is not
implemented.

---

## 11. Flights engine in brief

`flights_engine.py` is the largest module (≈1,900 lines) and deliberately
deterministic:

- **Criteria.** `normalize_criteria` accepts `tripType` ∈
  {`one_way`, `round_trip`, `multi_city`}, `from`/`to`/`depart`,
  `returnDate`, `adults` 1–9, `children` 0–8, `infants` 0–4 (≤ adults,
  total ≤ 9), `cabin` ∈ {economy, premium_economy, business, first},
  `fareType` ∈ {regular, student, umrah}, optional `preferredAirline`, `legs`.
  Dates are validated against "today" in `Asia/Dhaka` and a 330-day horizon;
  past dates, same origin/destination, return-before-depart and one-way with a
  return date are `SearchError` → `422 VALIDATION_FAILED`.
- **Multi-city.** 2–3 legs, strictly non-decreasing departure dates. Each leg
  gets 10–12 itineraries; the response has `legs[].itineraries`.
- **Generation.** `_generate_items` uses the legacy generator for routes where
  both airports are in the 26-airport table, and a master-data generator
  otherwise (255 airports). Output is seeded from route/date/cabin so repeated
  requests are stable; prices are BDT integers rounded to 10. Per itinerary:
  `id`, `airline`, `flightNumber`, `departure`, `arrival`, `durationMinutes`,
  `stops` (0 or 1 via a hub), `stopAirports`, `cabin`, `fareName`,
  `refundable`, `baggageKg`, `price`, `totalPrice`, `fareBreakdown`,
  `segments`, `legs`, `fareFamilies`, `seatsLeft`, `searchId`, `expiresAt`.
- **Fare families.** Four per itinerary: Saver, Smart, Flex, Premium Flex,
  priced relative to the current fare; Saver is non-refundable and
  non-changeable, Flex/Premium Flex are refundable, everything except Saver is
  changeable; `rules.refund/change {allowed, feeFrom}`; baggage carried in
  `baggage{carryOnKg, checkedKg, pieces}`; `fareId = {itineraryId}-{slug}`.
- **Facets.** `compute_facets` produces price min/max, stops, airlines (count +
  min price), departure windows `00-06/06-12/12-18/18-24`, refundable counts and
  baggage weights.
- **Filter/sort/page.** `parse_filter_params` → `filter_itineraries` →
  `sort_itineraries` (`cheapest`, `fastest`, `earliest`, `best`) →
  `paginate_items`, with `limit` capped at 50 on the API.
- **Rules.** `build_fare_rules` expands baggage per segment and passenger type
  (`ADT/CHD/INF`), scales change/cancel fees from the fare's `rules` by the
  unit-to-adult ratio, splits base/tax at 85/15 (rounded to 10), and stamps
  `source: "mock"` and `expiresAt`.
- **Revalidation.** `revalidate_fare` compares `expectedTotal` with the stored
  total; because prices are seeded, `changed` is only true when the client sent
  a different number.
- **Calendar.** `build_calendar_data` computes the minimum total per day by
  generating (not storing) itineraries for each date; window ≤ 62 days, within
  the 330-day horizon, optional round trip with `returnNights`.

`catalog.py` still holds the original 26-airport generator and `SearchError`;
`flights_engine` reuses its helpers for legacy routes and `catalog_data` for
everything else.

---

## 12. Logging and observability

- `uddol.*` loggers write `%(asctime)s %(levelname)s %(name) request_id=…
  %(message)s` to stdout; the request ID comes from a `ContextVar`.
- `uddol.request` logs one line per request: method, path, status, duration_ms,
  request_id. `rate_limit_hit` lines carry the rule and retry_after.
- `uddol.upstream` logs path, upstream status, duration_ms, request_id; timeouts
  and transport errors are warnings.
- `uddol.auth` logs outcomes and hashed email keys (`email_key`), never
  passwords, OTPs, NID/passport numbers or raw emails.
- No metrics endpoint, no tracing, no structured JSON logs. Health is a plain
  `200`/`{}`; the Docker healthcheck probes `/api/health` every 30 s.

---

## 13. Testing approach

`backend/tests` — 327 tests on the last run (`pytest` with `addopts = "-q"` and
warnings as errors, one documented Starlette deprecation ignored). The parity
report was written at 286 tests; `test_core_units.py` and
`test_quality_guards.py` were added afterwards during QA. Tests never touch the
network:

- `helpers.make_settings()` builds `Settings(_env_file=None, flybooking_mode="mock",
  environment="test", rate_limit_enabled=False)`.
- `mock_client()` → `TestClient(create_app(settings))`.
- `live_client(handler)` builds a live app with
  `transport=httpx.MockTransport(handler)` and records sent requests, so live
  paths (register, verify, PH-01, timeouts, error normalisation) are exercised
  without a provider.
- Helpers cover the full journey: `register_agency`, `verify-otp` with `1234`,
  `login`, `auth_headers`, `create_search_session`, `passenger`.

Coverage by file: `test_api.py` (envelope, meta, health, CORS, headers),
`test_auth_ext.py`, `test_bookings.py` (state machine, pricing, idempotency,
round-trip), `test_flights_sessions.py` (criteria, facets, fares, rules,
calendar, expiry), `test_catalog.py`, `test_content_catalog.py`,
`test_verticals.py`, `test_account.py`, `test_guard.py`, `test_ratelimit.py`,
`test_upstream.py`, `test_config.py` (validators, production refusal, PH-01),
`test_error_codes.py` (status/code/request_id matrix), `test_core_units.py`
(settings and store units), `test_quality_guards.py` (regression guards).

Lint: `ruff check` and `ruff format --check` (line length 100, rules
`E,F,I,B,UP,SIM`, `B008` ignored in routers for `Depends`, `B011` ignored in
tests). CI runs ruff, pytest, typecheck, lint, build and Playwright; see
[TESTING.md](../TESTING.md).

---

## 14. Operational notes

- **OpenAPI** is available at `/openapi.json` and `/docs` only outside
  production. `docs/api/openapi.json` is a committed snapshot of it.
- **uvicorn flags.** Every launcher (`Dockerfile.api`, `Makefile`, CI) passes
  `--no-proxy-headers --no-server-header`; client IPs come only from
  `net.py` and `TRUSTED_PROXIES`.
- **Startup checks.** Invalid settings fail fast: `FLYBOOKING_API_BASE` must
  be HTTPS, paths must start with `/`, `FRONTEND_ORIGINS` rejects wildcards and
  paths, `TRUSTED_PROXIES` rejects invalid CIDRs, `LOG_LEVEL` is an enum.
- **Shutdown.** Lifespan cancels the sweeper and closes the httpx client; an
  in-flight provider request is not drained beyond uvicorn's grace period.
- **No `/api/umrah` route.** Umrah is a flight `fareType` and
  `GET /api/tours?category=umrah`.
