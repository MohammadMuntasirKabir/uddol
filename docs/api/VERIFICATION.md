# API docs verification — 2026-12-30 (UTC)

Record of how the reference in this directory was checked against the live
gateway at `http://127.0.0.1:8000`. No tokens or credentials are stored here.

## Snapshot

| Check | Result |
|---|---|
| Command | `curl -s http://127.0.0.1:8000/openapi.json \| jq . > docs/api/openapi.json` |
| OpenAPI / info | `3.1.0` / `Uddol API` `0.1.0` |
| Paths | 49 |
| Operations | 56 (GET 32, POST 19, PATCH 2, PUT 1, DELETE 2) |
| Component schemas | 24 |
| Root keys | `openapi`, `info`, `paths`, `components` (no `servers`, no `security`, no root `tags`) |
| Security schemes | none declared (`components` has only `schemas`) |
| Response schemas | every `200` is `{}`; only `422` references `HTTPValidationError` |
| Live equality | `diff <(curl -s .../openapi.json \| jq -S .) <(jq -S . docs/api/openapi.json)` → no output (identical) |
| Snapshot SHA-256 | `a08575b6c0a7cc2da9ccf4792c56682bf60edabfd8c5f15227af487167e72c61` |
| Size | 102,214 bytes / 4,199 lines |
| Secrets scan | `grep -inE 'secret\|api[_-]?key\|authorization\|bearer\|demo_[A-Za-z0-9]\|access_token' docs/api/openapi.json` → no matches |

Operation count by tag: `auth` 12, `catalog` 9, `flights` 7, `bookings` 11,
`account` 6, `content` 2, `verticals` 7, untagged (`/api/health`, `/api/meta`)
2 = **56**. Method breakdown: GET 32, POST 19, PATCH 2, PUT 1, DELETE 2 = 56.

## Running-instance checks

Server: `uvicorn app.main:app --host 127.0.0.1 --port 8000` (cwd
`/home/rownak/Projects/uddol/backend`), `ENVIRONMENT=development`,
`FLYBOOKING_MODE=mock`. `GET /api/health` → `{"mode":"mock"}`. `GET /api/meta`
reported `mode: "mock"`, `registrationOpen: true`, `twoFactor: false`.

All examples in [`examples.md`](examples.md) were executed with `curl` + `jq`
against this instance (throwaway `docs.walkthrough.<epoch>@example.com`
account). Supplementary probes used the same HTTP API. Observed statuses:

### Happy path (mock)

| Step | Request | Observed |
|---|---|---|
| Signup | `POST /api/auth/register` | 200; message `OTP sent to your email. (demo mode: use 1234)` |
| Verify | `POST /api/auth/verify-otp` with `1234` | 200; `data.verified: true` |
| Login | `POST /api/auth/login` | 200; `data.access_token` (`demo_…`), `refresh_token`, user |
| Session | `GET /api/auth/session` | 200; user, `expiresAt`, `issuedAt` |
| Refresh | `POST /api/auth/refresh` | 200; rotated token pair |
| Logout | `POST /api/auth/logout` | 200; subsequent session → `401 AUTH_REQUIRED` |
| Forgot | `POST /api/auth/forgot-password` | 200; mock `resetToken` in `data` for existing account |
| Reset (bad token) | `POST /api/auth/reset-password` | `400 INVALID_TOKEN` |
| Individual signup | `POST /api/auth/register/individual` → verify → login | 200; `{email, otpRequired: true}`; user `accountType: "individual"` |
| Social | `POST /api/auth/social/google` | 200; session for `demo.google@example.com` |
| OTP resend | `POST /api/auth/otp/resend` | 200; `{sentAt, retryAfter: 60}` (then 429 after 3/hour) |
| Search create | `POST /api/flights/search/sessions` | 200; `searchId`, `status: complete`, `progress: 100`, `criteria` |
| Search get | `GET /api/flights/search/sessions/{id}?limit=2&sortBy=cheapest` | 200; 2 outbound + 8 return itineraries; `totalCount: 20` |
| Itinerary fares | `GET .../itineraries/{itinerary_id}/fares` | 200; 4 fare families |
| Fare rules | `GET .../fares/{fare_id}/rules` | 200; 6 baggage entries, 6 penalties, 3-line breakdown |
| Revalidate | `POST .../fares/{fare_id}/revalidate` (stale expected total) | 200; `changed: true` |
| Session delete | `DELETE /api/flights/search/sessions/{id}` (throwaway session) | 200; `data: {}`; subsequent GET → 404 |
| Round-trip booking | `POST /api/bookings` | 200; `DRAFT`, `total 97680`, `returnFareId` |
| Passengers | `POST /api/bookings/{id}/passengers` | 200; 1 passenger, price 97680 |
| Add-ons list | `GET /api/bookings/{id}/add-ons` | 200; 4 catalogue items |
| Add-ons put | `PUT /api/bookings/{id}/add-ons` | 200; `addOns: 2700`, `total: 100380` |
| Payment | `POST /api/bookings/{id}/payment` (`card`) | 200; `PAID`, booking `CONFIRMED`, PNR issued |
| Payment get | `GET /api/bookings/{id}/payment` | 200; payment object |
| Confirmation | `GET /api/bookings/{id}/confirmation` | 200; PNR, invoice, itinerary, passengers, `returnItinerary` |
| Booking get / list | `GET /api/bookings/{id}`, `GET /api/bookings` | 200; full booking / summaries |
| Draft booking | second `POST /api/bookings`; `GET /confirmation`; `GET /payment`; `PATCH`; `POST /cancel` | 200; `409 NOT_CONFIRMED`; `404 NOT_FOUND`; 200; 200 `CANCELLED` |
| Account | `GET /api/account`, `PATCH /api/account` | 200; profile (`user`, `mobile`, `address`, `createdAt`) |
| Account bookings | `GET /api/account/bookings` | 200; summary with `pnr`, `total` |
| Travellers | `GET`/`POST`/`DELETE /api/account/travellers` | 200; `trv_…` created, list count 1, delete `{}`; missing delete 404 |
| Calendar | `GET /api/flights/calendar?...` | 200; 3 days with `minTotal`/`available` |
| Catalog | airports, airlines, cities, countries, airport detail, geo countries, geo cities | 200; expected shapes |
| Snapshot | `GET /api/catalog/airports/snapshot`; repeat with `If-None-Match` | 200; 255 airports, ETag, gzip-capable; 304 |
| Content | `GET /api/content/home`, `/api/content/offers?type=flight&limit=2` | 200; merchandising payload / offers |
| Hotels | `GET /api/hotels?...`; `/api/hotels/hotel-sagar-nirmal-bay` | 200; items/detail |
| Tours | `GET /api/tours?category=umrah&limit=2`; `/api/tours/umrah-economy-9n` | 200; items/detail |
| Visa | `GET /api/visa?country=Sri%20Lanka`; `/api/visa/visa-sri-lanka-eta`; `POST /api/visa/inquiries` | 200; list, detail, inquiry `VINQ-…` |
| Multi-city session | `POST /api/flights/search/sessions` with 2 `legs` | 200; `criteria.tripType: multi_city` |
| One-shot search | `GET /api/flights/search?from=DAC&to=DXB&depart=2027-01-20&limit=1` | 200; 1 itinerary, `totalCount: 12` |

### Error probes (observed)

| Request | HTTP | `error_code` |
|---|---|---|
| `GET /api/auth/session` (no token) | 401 | `AUTH_REQUIRED` |
| `GET /api/auth/session` (bad token) | 401 | `AUTH_REQUIRED` |
| `POST /api/auth/refresh` (bad refresh token) | 401 | `AUTH_INVALID` |
| `POST /api/auth/verify-otp` (wrong OTP on a pending signup) | 400 | `INVALID_OTP` |
| `POST /api/auth/reset-password` (bad token) | 400 | `INVALID_TOKEN` |
| `GET /api/does-not-exist` | 404 | `NOT_FOUND` |
| `DELETE /api/auth/session` | 405 | `METHOD_NOT_ALLOWED` |
| `GET /api/catalog/airports/ZZZ` | 404 | `NOT_FOUND` |
| `GET /api/hotels/hotel-does-not-exist` | 404 | `NOT_FOUND` |
| `GET /api/tours/tour-does-not-exist` | 404 | `NOT_FOUND` |
| `POST /api/visa/inquiries` (unknown `visaId`) | 404 | `NOT_FOUND` |
| `GET /api/flights/search/sessions/deadbeef…` | 404 | `NOT_FOUND` |
| `GET /api/bookings/bkg_doesnotexist` (with token) | 404 | `NOT_FOUND` |
| `DELETE /api/account/travellers/trv_missing` | 404 | `NOT_FOUND` |
| `GET /api/bookings/{confirmed}/payment` (GET) | 200 | (payment present) |
| `POST /api/bookings/{confirmed}/payment` | 409 | `CONFLICT` |
| `POST /api/bookings/{confirmed}/cancel` | 409 | `CONFLICT` |
| `GET /api/bookings/{draft}/confirmation` | 409 | `NOT_CONFIRMED` |
| `GET /api/bookings/{draft}/payment` | 404 | `NOT_FOUND` |
| `POST /api/auth/login` `{"email":"not-an-email"}` | 422 | `VALIDATION_FAILED` |
| `GET /api/hotels?checkIn=2027-02-05&checkOut=2027-02-01` | 422 | `VALIDATION_FAILED` |
| `POST /api/flights/search/sessions` `from == to` | 422 | `VALIDATION_FAILED` |
| `POST /api/visa/inquiries` `consent:false` | 422 | `VALIDATION_FAILED` |
| `POST /api/auth/login` with `Content-Type: text/plain` | 415 | `UNSUPPORTED_MEDIA_TYPE` |
| `POST /api/bookings` with a 70 KB body | 413 | `PAYLOAD_TOO_LARGE` |
| `POST /api/auth/otp/resend` 4th call for one email | 429 | `RATE_LIMITED` (`Retry-After: 3591`) |

Rate limits were **enabled** on this instance despite the brief's assumption:
the resend probe returned `429` on the fourth call for the same email (email
limit 3/hour) with `retry_after`/`Retry-After`. This is recorded in
[`README.md`](README.md#rate-limits).

## Not exercised on this instance (documented from handler source)

| Case | Why |
|---|---|
| `410 SEARCH_EXPIRED`, `410 HOLD_EXPIRED` | Require the 15-minute session TTL or 30-minute booking hold to elapse. |
| `429` from the OTP attempt guard | Would require burning 5 verify attempts for one email; the sliding-window 429 was verified instead. |
| `500 INTERNAL_ERROR` | No safe way to force an unhandled exception. |
| `501 CAPABILITY_UNAVAILABLE` | Live-mode branches; the server runs with `FLYBOOKING_MODE=mock`. |
| `502 PROVIDER_UNAVAILABLE`, `504 PROVIDER_TIMEOUT`, `503 REGISTRATION_LEGAL_PENDING` | Live-mode/provider and legal-gate branches; not triggered against the mock. |
| Login-OTP challenge happy path (`POST /api/auth/login/verify-otp`) | Requires `MOCK_LOGIN_OTP=true`, which is false on this instance (default). |
| Booking idempotency replay | `idempotencyKey` is supported and documented from source; the walkthrough used one key on first create. A replay returns the existing booking per `BookingStore.create`. |
| Live provider passthrough (HTTP 200 + `status:false`) | Requires live provider traffic; captured evidence is in `flybookingbd-auth.md`. |

Codes in that table are labelled **handler-derived** in
[`ERRORS.md`](ERRORS.md) with their exact messages from source.

## File inventory

| File | Lines | Role |
|---|---|---|
| `docs/api/openapi.json` | 4,199 | Live OpenAPI 3.1.0 snapshot |
| `docs/api/README.md` | 476 | Overview, auth, envelope, limits, cache, rate limits, matrix, regeneration |
| `docs/api/endpoints.md` | 1,245 | 56-operation reference with observed response shapes |
| `docs/api/examples.md` | 933 | Executed curl walkthroughs (agency + individual signup) |
| `docs/api/ERRORS.md` | 744 | Error-code/status matrix and retry guidance |
| `docs/api/flybookingbd-auth.md` | 211 | Original capture plus current integration/env/legal notes |
| `docs/api/VERIFICATION.md` | 155 | This verification record |

No files outside `docs/api/**` were modified.

## Notes on data hygiene

- The walkthrough used only `@example.com` addresses, synthetic names,
  `XX0000000` passport, `0000000000` NID, `1712345678` mobile and `card`
  payment. No real personal data was sent.
- Token outputs were redacted as `***`; no bearer/refresh/reset token value
  appears in these documents.
- Mock state (accounts, tokens, bookings, sessions, travellers) is in process
  memory and disappears when the API restarts.
