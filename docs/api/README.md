# Uddol API — developer reference

Reference for the Uddol OTA gateway (`backend/app`, FastAPI). The running
development instance at `http://127.0.0.1:8000` is in **mock mode**
(`FLYBOOKING_MODE=mock`): every travel endpoint works from in-memory sample
data, and auth does not contact the real provider.

Everything here was written against the live contract on **2026-12-30 (UTC)**:
the OpenAPI document served by the running app, live curl walkthroughs, and
the gateway source as a cross-check. It is not a marketing or product spec.

## Documents

| File | What it contains |
|---|---|
| [`README.md`](README.md) | This file: base URLs, envelopes, auth, limits, caching, mock/live matrix. |
| [`endpoints.md`](endpoints.md) | All 56 operations grouped by area: method, path, auth, inputs, response `data` shape, errors. |
| [`examples.md`](examples.md) | Copy-paste curl walkthroughs that were executed against the running mock. |
| [`ERRORS.md`](ERRORS.md) | Exhaustive `error_code` / HTTP status matrix, retry guidance, example bodies. |
| [`openapi.json`](openapi.json) | Snapshot of `GET /openapi.json` from the running instance (prettified with `jq`). |
| [`flybookingbd-auth.md`](flybookingbd-auth.md) | Captured upstream provider auth contract plus current integration notes and env gates. |
| [`VERIFICATION.md`](VERIFICATION.md) | How the snapshot, walkthroughs and error probes were checked against the running mock. |

## Base URL and versioning

| Item | Value |
|---|---|
| Local base URL | `http://127.0.0.1:8000` |
| API prefix | `/api` (no `/v1` path segment) |
| OpenAPI | `3.1.0`; `info.title` = `Uddol API`; `info.version` = `0.1.0` |
| Snapshot size | 49 paths, 56 operations, 24 component schemas (`docs/api/openapi.json`, 4,199 lines / 102,214 bytes) |
| Spec UI (non-production) | `GET /docs` (Swagger UI), `GET /redoc`, `GET /openapi.json` |
| Production | `ENVIRONMENT=production` disables `/docs`, `/redoc` and `/openapi.json`, and refuses to start if `FLYBOOKING_MODE=mock` |

The URL carries no version. Versioning is the `info.version` field only
(`0.1.0`); breaking changes are not negotiated through the path.

### What the OpenAPI document does and does not describe

The live spec is deliberately thin:

- Every request body is a real JSON Schema (`components.schemas`, 24 models,
  `$ref`s on each operation).
- Every operation declares `200 Successful Response` with an **empty schema
  `{}`**; there are no response models. It also declares `422` pointing at
  `HTTPValidationError`, even though the gateway reshapes validation errors
  into a single `message` string (see below).
- There is no top-level `servers`, no global `security`, no
  `components.securitySchemes`, and no root `tags`. Tags appear per operation
  (`auth`, `catalog`, `flights`, `bookings`, `account`, `content`, `verticals`).
- No examples and no example credentials. The snapshot contains no tokens,
  API keys, passwords or server secrets.

Because the 200 schemas are empty, the **response `data` shapes in
`endpoints.md` are observed from the running mock** and checked against the
handler code. They are not invented from the spec, and they are not a
guarantee that a future live provider will return the same fields. Anything
sample-backed carries `"sampleData": true` where noted.

## Authentication

Authentication is a bearer token issued by the mock login flow:

```
Authorization: Bearer <access_token>
```

### Public operations (no token)

- `POST /api/auth/register`, `/verify-otp`, `/forgot-password`,
  `/register/individual`, `/otp/resend`, `/login`, `/login/verify-otp`,
  `/social/{provider}`, `/reset-password`, `/refresh` — the credential-issuing
  routes.
- `GET /api/catalog/*`, `GET /api/flights/search`, all `/api/flights/*` search
  sessions, fares, rules, revalidate and calendar.
- `GET /api/content/*`, `GET /api/hotels*`, `GET /api/tours*`, `GET /api/visa*`,
  `POST /api/visa/inquiries`.
- `GET /api/health`, `GET /api/meta`.

### Bearer-protected operations

- `GET /api/auth/session`, `POST /api/auth/logout`
- `GET|PATCH /api/account`, `GET /api/account/bookings`,
  `GET|POST /api/account/travellers`, `DELETE /api/account/travellers/{id}`
- `GET|POST /api/bookings`, `GET|PATCH /api/bookings/{id}`,
  `POST /api/bookings/{id}/passengers`, `GET|PUT /api/bookings/{id}/add-ons`,
  `POST|GET /api/bookings/{id}/payment`, `POST /api/bookings/{id}/cancel`,
  `GET /api/bookings/{id}/confirmation`

A missing, malformed, expired or revoked token returns `401` with
`error_code: "AUTH_REQUIRED"` and `message: "Sign in to continue."`.

### Mock token behaviour

- Signup is `POST /api/auth/register` (agency) or
  `POST /api/auth/register/individual`, then `POST /api/auth/verify-otp` with
  the demo OTP **`1234`** (the mock always uses `1234`).
- `POST /api/auth/login` returns `data.access_token` (prefix `demo_`),
  `token_type: "bearer"`, `expires_at`, `refresh_token` (prefix
  `demo_refresh_`) and a `user` profile. Access tokens last **1 hour**; refresh
  tokens last **30 days**.
- `POST /api/auth/refresh` takes `{ "refreshToken": "..." }` and rotates both
  tokens. An invalid/expired refresh token returns `401 AUTH_INVALID`.
- `POST /api/auth/logout` revokes the presented token and the user's tokens;
  `GET /api/auth/session` afterwards returns `401`.
- Tokens, pending signups, users, bookings, travellers and search sessions all
  live **in process memory**. Restarting the API resets them. Run a single
  worker if you rely on this state (the limiter, OTP guard and mock provider
  are also in-process).
- No cookies are issued; CORS is an explicit origin allow-list with
  `allow_credentials=False`.

### Live provider differences

In `FLYBOOKING_MODE=live`:

- Only `POST /api/auth/register` and `POST /api/auth/verify-otp` are wired to
  the upstream provider (`POST /v1/register`,
  `POST /v1/register/register_otp_verify`). Other auth capabilities
  (individual signup, OTP resend, login OTP, social, refresh, and
  login/forgot/reset while their paths are empty) return
  `501 CAPABILITY_UNAVAILABLE`.
- The flight-search engine, catalog, content, hotels, tours and visa routes
  are Uddol-owned sample data in both modes (they are not provider-backed).
- `require_user` only resolves mock tokens. Session, account and booking
  routes therefore return `401 AUTH_REQUIRED` in live mode — there is no live
  token validation yet.
- Upstream errors may arrive as a provider envelope over **HTTP 200** with
  `status: false` (see [`flybookingbd-auth.md`](flybookingbd-auth.md)). Clients
  must check the envelope's `status`/`status_code`, not the HTTP status alone,
  when live mode is enabled.

See [`flybookingbd-auth.md`](flybookingbd-auth.md) for the upstream contract and
the env gates.

## Response envelope

Every JSON response from Uddol uses one of two envelopes.

### Success

```json
{
  "status": true,
  "status_code": 200,
  "message": "OK",
  "data": {}
}
```

- `data` is **omitted** when the handler produced no value (`ok()` only adds
  it when `data is not None`). Several routes return an empty object
  (`"data": {}`) rather than omitting it — for example logout, delete
  session, delete traveller.
- `message` is `"OK"` for most routes, or a specific string (`"Login
  successful."`, `"Token refreshed."`, `"Logged out."`, …).
- `status_code` mirrors the HTTP status on Uddol-generated responses.

### Error

```json
{
  "status": false,
  "status_code": 422,
  "message": "email: value is not a valid email address: An email address must have an @-sign.",
  "error_code": "VALIDATION_FAILED",
  "request_id": "24ef135bb51944fcad26e367fdc940a7"
}
```

- `error_code` is a stable machine-readable string (see
  [`ERRORS.md`](ERRORS.md)); `request_id` is also returned in the
  `X-Request-Id` response header.
- `retry_after` (integer seconds) is included for rate-limit errors alongside
  the `Retry-After` header.
- The gateway flattens FastAPI validation into one human-readable `message`
  (the first error, e.g. `"email: ..."`, `"zip: ..."`), rather than returning
  the default `detail: [...]` array. The `HTTPValidationError` schema in the
  OpenAPI file is therefore not the actual error shape.
- `X-Request-Id` accepts a caller-supplied value matching
  `^[A-Za-z0-9-]{8,64}$`; otherwise a 32-hex UUID is generated. The same id
  appears in the body and the header.
- **Upstream passthrough caveat:** in live mode, provider error envelopes
  forwarded by auth routes keep the provider's fields; they may omit
  `error_code` and may carry `status_code` values that do not look like HTTP
  statuses (for example the captured provider code `4`). Uddol-generated
  errors always carry `error_code`.

## Error codes at a glance

Full matrix with messages, example bodies and retry guidance:
[`ERRORS.md`](ERRORS.md).

| `error_code` | HTTP | Raised when |
|---|---|---|
| `AUTH_REQUIRED` | 401 | Missing/invalid/revoked bearer token, or any bearer route in live mode. |
| `AUTH_INVALID` | 401 | Wrong login credentials, invalid refresh token, invalid login-OTP challenge. |
| `INVALID_OTP` | 400 | Wrong OTP on signup or login verification. |
| `INVALID_TOKEN` | 400 | Wrong or expired password-reset token. |
| `VALIDATION_FAILED` | 422 | Schema/query/business validation failure (first error only in `message`). |
| `NOT_FOUND` | 404 | Unknown route/resource (airport, hotel, tour, visa, session, itinerary, fare, booking, traveller, payment). |
| `METHOD_NOT_ALLOWED` | 405 | Known path, unsupported HTTP method. |
| `CONFLICT` | 409 | Duplicate email; booking state no longer mutable/payable/cancellable. |
| `NOT_CONFIRMED` | 409 | `GET /confirmation` before payment has confirmed the booking. |
| `SEARCH_EXPIRED` | 410 | Flight search session expired (or missing when a booking is created from it). |
| `HOLD_EXPIRED` | 410 | Booking hold expired before payment/mutation. |
| `PAYLOAD_TOO_LARGE` | 413 | Request body over 64 KiB. |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Non-JSON `Content-Type` with a non-empty body on a rate-limited write route. |
| `RATE_LIMITED` | 429 | IP/email sliding-window limit or OTP attempt guard exhausted. |
| `INTERNAL_ERROR` | 500 | Unexpected server error. |
| `CAPABILITY_UNAVAILABLE` | 501 | Endpoint not wired in live mode (or feature absent). |
| `PROVIDER_UNAVAILABLE` | 502 | Upstream unreachable/redirected/malformed response. |
| `REGISTRATION_LEGAL_PENDING` | 503 | Live agency signup while `LEGAL_PAGES_FINAL=false`. |
| `PROVIDER_TIMEOUT` | 504 | Upstream timeout. |
| `GONE` / `FORBIDDEN` | 410 / 403 | Mapping exists in the shared error table; no current route raises them. |
| `HTTP_ERROR` | any | Fallback for a status with no specific mapping. |

## Pagination, limits and lifetimes

| Area | Rule |
|---|---|
| Search sessions `page` / `limit` | `limit` 1–50, default 20; `page` ≥ 1. Invalid values → `422`. |
| Search pax | adults 1–9, children 0–8, infants 0–4, total ≤ 9, infants ≤ adults. |
| Search dates | Departure and return within 330 days; return ≥ depart; no past dates. |
| Search trip types | `one_way`, `round_trip`, `multi_city`; multi-city requires 2–3 `legs`. |
| Fare types | `regular`, `student`, `umrah`; student disallows children/infants. |
| Cabins | `economy`, `premium_economy`, `business`, `first`. |
| Sort options | `cheapest` (default), `fastest`, `earliest`, `best`. |
| Calendar | Required `from`, `to`, `departStart`, `departEnd`; window ≤ 62 days; `departEnd ≥ departStart`. |
| Passengers | 1–9 per booking; passenger types/counts must match the search. |
| Add-ons | Up to 40 selections per booking (0 allowed). |
| Body size | 64 KiB (65,536 bytes) on POST/PUT/PATCH, else `413`. |
| Content offers | `page` 1–1000, `limit` 1–100, default 20; `type` one of `flight`, `hotel`, `tour`, `visa`, `bank`. |
| Catalog cities | `limit` 1–100, default 50. |
| Hotels / tours / visa lists | `page` ≥ 1, `limit` 1–100, default 20. |
| Search session TTL | 900 s (15 min) from creation. |
| Booking hold / payment TTL | Booking hold 1,800 s (30 min); payment expiry 900 s (15 min). |
| OTP TTL | 300 s (5 min); OTP attempt guard 5 attempts / 900 s per email. |
| Access / refresh token | 1 hour / 30 days. |
| Password reset token | 900 s (15 min). |
| Account travellers | Up to 50 saved travellers per user. |
| In-memory caps | 1,000 mock users, 1,000 access tokens, 1,000 pending signups, 500 flight sessions; oldest evicted. |

Pagination response shapes differ by area: flight sessions return
`itineraries`, `return_itineraries`, `totalCount`, `filters`, `status`;
hotels/tours/visa return `items`, `total`, `page`, `limit`, `currency`,
`sampleData`; cities return `cities` and `total`; offers return `offers`,
`total`, `page`, `limit`, `sampleData`; content `home` is not paginated.

## Cache-Control and conditional GET

A middleware sets `Cache-Control` based on the method, path and status:

| Response class | `Cache-Control` |
|---|---|
| Any status ≥ 400 | `no-store` |
| `POST` (any path) | `no-store` |
| `/api/health`, `/api/auth/*`, `/api/account`, `/api/account/*`, `/api/bookings*`, `/api/flights/search*` | `no-store` |
| `GET /api/meta`, `/api/catalog/*`, `/api/content/*`, `/api/flights/calendar`, `/api/hotels`, `/api/hotels/*`, `/api/tours`, `/api/tours/*`, `/api/visa`, `/api/visa/*` | `public, max-age=300, stale-while-revalidate=600` |
| Paths outside `/api/*` (for example `/docs`, `/redoc`, `/openapi.json`) | header not added by the gateway |

Notes:

- `POST /api/visa/inquiries` is `no-store` (POST); `GET /api/visa` and
  `GET /api/visa/{id}` are public-cacheable.
- The airport snapshot (`GET /api/catalog/airports/snapshot`) additionally
  sends `ETag: "uddol-catalog-<version>-<hash>"` and
  `Vary: Accept-Encoding`, gzips when the client sends `Accept-Encoding: gzip`,
  and answers `304 Not Modified` (empty body) when `If-None-Match` matches.
  `?since=<version|date|updatedAt>` returns an empty `airports` array when the
  caller is already on that version.
- Responses also carry `X-Content-Type-Options: nosniff` and
  `Referrer-Policy: no-referrer`. CORS responses expose `x-request-id` and
  `retry-after`.

## Rate limits

**Status on the current development server (2026-12-30): enabled.** The fourth
`POST /api/auth/otp/resend` for one email inside the hour returned `429` with
`Retry-After: 3591` and `RATE_LIMITED` (the default email budget is 3/hour).
`RATE_LIMIT_ENABLED` defaults to `true`; set it to `false` only for a
controlled load test or local scripted run. Do not assume limits are off just
because a server is a dev instance — verify with a low-impact route before
running a bulk script.

Implementation: in-process sliding-window limiter (`SlidingWindowLimiter`),
per client IP and, on selected auth routes, per email (hashed). It resets on
restart and is not shared across workers. Client IP comes from the direct
peer unless it is in `TRUSTED_PROXIES`; then the last `X-Forwarded-For` hop is
used. `uvicorn` is launched with `--no-proxy-headers --no-server-header`.

| Route | Method | IP limit | IP window | Email limit | Email window | Email enforced? |
|---|---|---|---|---|---|---|
| `/api/auth/register` | POST | 5 | 1 h | 3 | 1 h | yes |
| `/api/auth/verify-otp` | POST | 20 | 10 min | 10 | 1 h | yes |
| `/api/auth/login` | POST | 10 | 15 min | 10 | 15 min | yes |
| `/api/auth/forgot-password` | POST | 5 | 1 h | 3 | 1 h | yes |
| `/api/auth/register/individual` | POST | 5 | 1 h | 3 | 1 h | yes |
| `/api/auth/otp/resend` | POST | 10 | 1 h | 3 | 1 h | yes |
| `/api/auth/login/verify-otp` | POST | 20 | 10 min | 10 | 1 h | no (IP only) |
| `/api/auth/reset-password` | POST | 10 | 1 h | 5 | 1 h | yes (keyed on the token string) |
| `/api/auth/refresh` | POST | 20 | 1 h | 20 | 1 h | no (IP only) |
| `/api/auth/social/{provider}` (google/facebook/apple) | POST | 20 | 15 min | 10 | 1 h | no (IP only) |
| `/api/flights/search/sessions` | POST | 30 | 10 min | — | — | — |
| `/api/flights/search/sessions/{search_id}` | GET | 120 | 10 min | — | — | — |
| `/api/flights/calendar` | GET | 60 | 10 min | — | — | — |
| `.../itineraries/{itinerary_id}/fares` | GET | 120 | 10 min | — | — | — |
| `.../fares/{fare_id}/rules` | GET | 120 | 10 min | — | — | — |
| `.../fares/{fare_id}/revalidate` | POST | 120 | 10 min | — | — | — |
| `/api/bookings` | POST | 20 | 1 h | — | — | — |
| `/api/bookings/{booking_id}` | PATCH | 120 | 1 h | — | — | — |
| `/api/bookings/{booking_id}/passengers` | POST | 120 | 1 h | — | — | — |
| `/api/bookings/{booking_id}/add-ons` | PUT | 120 | 1 h | — | — | — |
| `/api/bookings/{booking_id}/payment` | POST | 10 | 1 h | — | — | — |
| `/api/bookings/{booking_id}/cancel` | POST | 120 | 1 h | — | — | — |
| `/api/visa/inquiries` | POST | 10 | 1 h | — | — | — |

For register, verify-otp, login and forgot-password, the IP and email limits
come from the `RL_*` settings (defaults shown). The budgets for individual
signup, OTP resend, reset-password, refresh, social, flights, bookings and
visa inquiries are fixed in `rate_rules`.

On rejection: HTTP `429`, envelope lines above, `Retry-After: <seconds>` header
and `retry_after` body field, `Cache-Control: no-store`. The limiter computes
`retry_after` as seconds until the oldest hit leaves the sliding window.

Separately, `/api/auth/verify-otp` has a per-email **attempt guard**:
`OTP_MAX_ATTEMPTS=5` cumulative wrong attempts within `OTP_GUARD_TTL_S=900`
seconds (across resends). Exceeding it returns `429 RATE_LIMITED` with
message `"Too many incorrect codes. Please wait a few minutes before trying
again."` and `retry_after`. A successful verification clears the record.

## Mock vs live capability matrix

`GET /api/meta` reports the current mode and capability flags. The table below
combines those flags with what the routes actually do.

| Capability | Mock (`FLYBOOKING_MODE=mock`) | Live (`FLYBOOKING_MODE=live`) | Notes |
|---|---|---|---|
| Agency signup `POST /api/auth/register` | In-memory pending user; OTP `1234` | Proxies `POST /v1/register` only when `LEGAL_PAGES_FINAL=true`; otherwise `503 REGISTRATION_LEGAL_PENDING` | Legal gate is live-only. |
| Individual signup `/register/individual` | Works; returns `{email, otpRequired:true}` | `501 CAPABILITY_UNAVAILABLE` | |
| Verify OTP `/verify-otp` | Checks pending record against `1234` | Proxies `POST /v1/register/register_otp_verify` | Captured upstream success message spells "successfull". |
| Resend OTP `/otp/resend` | Works (always generic success) | `501` | |
| Login `/login` | Email/password against in-memory users | Proxies upstream only if `FLYBOOKING_LOGIN_PATH` is set; otherwise `501 "Login is not connected yet."` | Login path is unset in `.env.example`. |
| Login OTP 2FA `/login/verify-otp` | Only when `MOCK_LOGIN_OTP=true`; otherwise normal login | `501` | `/api/meta` `twoFactor` mirrors `MOCK_LOGIN_OTP`. |
| Social login `/social/{google,facebook,apple}` | Works; creates/uses `demo.<provider>@example.com` | `501` | Unknown provider is `404 NOT_FOUND` before the mode check. |
| Refresh `/refresh` | Works; rotates tokens | `501` | |
| Session / logout | Works with mock bearer | `401 AUTH_REQUIRED` | `require_user` accepts mock tokens only. |
| Forgot password | Works; returns a `resetToken` in `data` for existing accounts | Proxies only if `FLYBOOKING_FORGOT_PATH` set; else `501` | |
| Reset password | Works with the mock `resetToken` | Proxies only if `FLYBOOKING_RESET_PATH` set; else `501` | |
| Flight search, sessions, calendar, fares, rules, revalidate | Synthetic sample data (`sampleData: true`) | Same synthetic sample data | No live provider wiring in `flights_engine`; `/api/meta` marks `sampleSearch`, `calendar`, `fareRules` false in live. |
| Bookings / payment / confirmation | Works (`sampleData: true`) | `401 AUTH_REQUIRED` (no live token validation) | `/api/meta` `booking`, `payment` are false in live. |
| Account, travellers | Works | `401 AUTH_REQUIRED` | `/api/meta` `account` false in live. |
| Content, hotels, tours, visa | Works (Uddol-owned sample content) | Same sample content | `/api/meta` keeps `content`, `hotels`, `tours`, `visa` true in both modes. |
| Multi-city search | Accepted (`tripType: multi_city`, 2–3 legs) | Accepted by the engine | `/api/meta` `multiCity` is true only in mock. |
| Fare types | `regular`, `student`, `umrah` | `regular` advertised by `/api/meta`; engine accepts all three | `fareTypes` in meta. |
| `GET /api/meta` `registrationOpen` | `true` | `LEGAL_PAGES_FINAL` | |

`GET /api/meta` in the current mock instance:

```json
{
  "status": true,
  "status_code": 200,
  "message": "OK",
  "data": {
    "name": "Uddol API",
    "mode": "mock",
    "loginAvailable": true,
    "resetAvailable": true,
    "capabilities": {
      "search": true,
      "sampleSearch": true,
      "calendar": true,
      "fareRules": true,
      "booking": true,
      "payment": true,
      "account": true,
      "reset": true,
      "individualSignup": true,
      "twoFactor": false,
      "social": true,
      "content": true,
      "hotels": true,
      "tours": true,
      "visa": true,
      "multiCity": true,
      "fareTypes": ["regular", "student", "umrah"],
      "registrationOpen": true
    }
  }
}
```

### Environment gates

Defaults from `backend/app/config.py` / `backend/.env.example`:

| Setting | Default | Effect |
|---|---|---|
| `FLYBOOKING_MODE` | `mock` | `mock` = in-memory provider; `live` = upstream calls for the wired auth routes. Production refuses `mock`. |
| `ENVIRONMENT` | `development` | `production`/`prod` disables `/docs`, `/redoc`, `/openapi.json` and blocks mock mode. |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | Must be an HTTPS origin with no query/fragment. |
| `FLYBOOKING_REGISTER_PATH` | `/register` | Upstream agency registration path. |
| `FLYBOOKING_VERIFY_OTP_PATH` | `/register/register_otp_verify` | Upstream OTP verify path. |
| `FLYBOOKING_LOGIN_PATH` | empty | Empty → live login returns `501`. |
| `FLYBOOKING_FORGOT_PATH` / `FLYBOOKING_RESET_PATH` | empty | Empty → live forgot/reset return `501`. |
| `LEGAL_PAGES_FINAL` | `false` | Live agency signup is blocked with `503 REGISTRATION_LEGAL_PENDING` until true; `registrationOpen` follows it. Mock is unaffected. |
| `MOCK_LOGIN_OTP` | `false` | Enables the mock login-OTP challenge (`twoFactor: true`). |
| `RATE_LIMIT_ENABLED` | `true` | Master switch for the sliding-window limits. |
| `TRUSTED_PROXIES` | empty | CIDRs allowed to supply `X-Forwarded-For`; empty trusts none. |
| `FRONTEND_ORIGINS` | `http://localhost:3200,http://127.0.0.1:3200` | CORS allow-list; wildcard rejected. |
| `OTP_MAX_ATTEMPTS` / `OTP_GUARD_TTL_S` | `5` / `900` | Per-email OTP attempt guard. |
| Auth `RL_*` values | see rate table | Per-route IP/email budgets. |

### Live provider status (short version)

The upstream flybookingbd / FarhanTrip API is an undocumented CodeIgniter
service. The only confirmed endpoints are agency register and registration OTP
verify; no login, forgot/reset, search, booking or payment contract has been
provided. Details, captured payloads and open questions are in
[`flybookingbd-auth.md`](flybookingbd-auth.md). The Uddol search/booking stack
in this repository is currently Uddol-owned sample data, not provider-backed.

## Health and meta

`GET /api/health` (public) returns `data: {"mode": "mock"}` in development; in
production the `data` object is `{}` so the mode is not disclosed.

`GET /api/meta` (public) returns the payload shown above. `loginAvailable` is
`true` in mock or when a live login path is configured; `resetAvailable` is
`true` in mock or when a live reset path is configured.

Both are `GET`; `/api/health` is `no-store`, `/api/meta` is public-cacheable.

## Regenerating the OpenAPI snapshot

From the repository root, with the API running:

```bash
cd /home/rownak/Projects/uddol
curl -s http://127.0.0.1:8000/openapi.json | jq . > docs/api/openapi.json

# Verify counts (expected: paths=49 ops=56 schemas=24)
jq -r '"paths=\(.paths|length) ops=\([.paths[] | to_entries[] | select(.key|IN("get","post","put","patch","delete"))] | length) schemas=\(.components.schemas|length)"' \
  docs/api/openapi.json

# Confirm the file matches the live document
diff <(curl -s http://127.0.0.1:8000/openapi.json | jq -S .) <(jq -S . docs/api/openapi.json)
```

Secrets check: the snapshot has no examples, servers, security schemes or
tokens. A quick guard before committing:

```bash
grep -inE 'secret|api[_-]?key|authorization|bearer|demo_[A-Za-z0-9]|access_token' docs/api/openapi.json
# expected: no matches (field names such as "password" are schema keys, not values)
```

Do not paste live tokens, cookies or provider credentials into this directory.
Examples in `examples.md` use shell variables and redact token output.

## Verification record

- Snapshot generated from the running instance; 49 paths, 56 operations, 24
  schemas; OAS 3.1.0; `info.version` `0.1.0`.
- End-to-end mock walkthrough executed: agency signup → OTP `1234` → login →
  search session → fares/rules/revalidate → round-trip booking → passengers →
  add-ons → payment → confirmation → account/bookings/travellers.
- Additional checks executed: calendar, catalog (airports, airlines, snapshot
  ETag/304, cities, countries, geo), content, hotels, tours, visa list/detail
  and a visa inquiry; error probes for `401`, `404`, `405`, `409`, `413`, `415`,
  `422`, `429`.
- All example emails used `@example.com` with a timestamp; all names, numbers,
  passports and payment data are synthetic. No token values are stored in these
  documents.
