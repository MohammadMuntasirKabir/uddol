# Uddol API — error catalog

Every Uddol-generated error uses this envelope:

```json
{
  "status": false,
  "status_code": 422,
  "message": "email: value is not a valid email address: An email address must have an @-sign.",
  "error_code": "VALIDATION_FAILED",
  "request_id": "24ef135bb51944fcad26e367fdc940a7"
}
```

- `status` is always `false`.
- `status_code` mirrors the HTTP status for Uddol errors.
- `error_code` is the stable machine-readable code; do not parse `message`.
- `request_id` matches the `X-Request-Id` response header. Clients may send
  their own `X-Request-Id` (regex `^[A-Za-z0-9-]{8,64}$`); otherwise a 32-hex
  value is generated.
- `retry_after` (seconds) appears only on rate-limit errors, with a matching
  `Retry-After` response header.
- All error responses are `Cache-Control: no-store`.

The codes below were observed on the running mock where marked **observed**.
Codes marked **handler-derived** are taken from the gateway code paths but
were not triggered in this mock walkthrough (live-provider codes require
`FLYBOOKING_MODE=live`; TTL codes require waiting out a session/hold). Bodies
use `<rid>` for the generated `request_id`.

## Master matrix

| HTTP | `error_code` | Primary trigger | Retry? |
|---|---|---|---|
| 400 | `INVALID_OTP` | Wrong OTP on `/verify-otp` or `/login/verify-otp` | User-corrected only; 5-attempt guard |
| 400 | `INVALID_TOKEN` | Bad/expired password-reset token | No — request a new link |
| 401 | `AUTH_REQUIRED` | Missing/invalid/revoked bearer; any bearer route in live mode | Refresh once, else sign in |
| 401 | `AUTH_INVALID` | Wrong login password; bad refresh; bad login challenge; bad login OTP challenge | Re-authenticate; no blind retry |
| 403 | `FORBIDDEN` | Reserved mapping; no current route raises it | No |
| 404 | `NOT_FOUND` | Unknown route or resource (airport, hotel, tour, visa, session, itinerary, fare, booking, traveller, payment) | No; check the id/path |
| 405 | `METHOD_NOT_ALLOWED` | Path exists, method not supported | No; fix method |
| 409 | `CONFLICT` | Duplicate registered email; booking no longer mutable/payable/cancellable | Re-read state; no blind retry |
| 409 | `NOT_CONFIRMED` | `GET /bookings/{id}/confirmation` before payment | Pay first, then confirm |
| 410 | `GONE` | Reserved mapping; no current route raises it | No |
| 410 | `SEARCH_EXPIRED` | Flight session expired (or missing when booking from it) | No — start a new search |
| 410 | `HOLD_EXPIRED` | Booking hold elapsed (30 min) before pay/mutate/cancel | No — create a new booking |
| 413 | `PAYLOAD_TOO_LARGE` | Request body > 64 KiB | No; shrink body |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Non-JSON body on a rate-limited write route | Yes, once corrected to JSON |
| 422 | `VALIDATION_FAILED` | Schema/query/business validation | No; fix input |
| 429 | `RATE_LIMITED` | IP/email sliding-window limit or OTP attempt guard | Yes — honour `Retry-After` |
| 500 | `INTERNAL_ERROR` | Unexpected exception | Backoff; report `request_id` |
| 501 | `CAPABILITY_UNAVAILABLE` | Live endpoint not wired / capability absent | No; wait for config/deploy |
| 502 | `PROVIDER_UNAVAILABLE` | Upstream unreachable, redirect, malformed or unexpected response | Backoff; check side effects |
| 503 | `REGISTRATION_LEGAL_PENDING` | Live agency signup while `LEGAL_PAGES_FINAL=false` | No; wait for `registrationOpen` |
| 504 | `PROVIDER_TIMEOUT` | Upstream timeout (default 20 s total / 5 s connect) | Backoff; check side effects |
| any | `HTTP_ERROR` | Fallback for a status with no mapping | Depends on status |

The status→code defaults in `backend/app/responses.py` are:
`401 AUTH_REQUIRED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `405 METHOD_NOT_ALLOWED`,
`409 CONFLICT`, `410 GONE`, `413 PAYLOAD_TOO_LARGE`,
`415 UNSUPPORTED_MEDIA_TYPE`, `422 VALIDATION_FAILED`, `429 RATE_LIMITED`,
`500 INTERNAL_ERROR`, `501 CAPABILITY_UNAVAILABLE`,
`502 PROVIDER_UNAVAILABLE`, `504 PROVIDER_TIMEOUT`; anything else maps to
`HTTP_ERROR`. Routes can override the code (for example `410 SEARCH_EXPIRED`,
`409 NOT_CONFIRMED`, `400 INVALID_OTP`).

---

## 400

### `INVALID_OTP`

- **Where:** `POST /api/auth/verify-otp` (mock and live), and mock
  `POST /api/auth/login/verify-otp`.
- **Message:** `"Invalid OTP. Please check the code and try again."`
- **Example (observed):**

```json
{
  "status": false,
  "status_code": 400,
  "message": "Invalid OTP. Please check the code and try again.",
  "error_code": "INVALID_OTP",
  "request_id": "a19e01e30053471b80803981eca635ca"
}
```

- **Retry:** Only with a corrected OTP. Wrong attempts accumulate per email
  (max 5 within 900 s, across resends) and then return `429 RATE_LIMITED`
  (`"Too many incorrect codes…"`). Do not loop over guesses.

### `INVALID_TOKEN`

- **Where:** `POST /api/auth/reset-password` (mock) when the reset token is
  unknown or expired.
- **Message:** `"Invalid or expired reset token. Please request a new link."`
- **Example (observed):**

```json
{
  "status": false,
  "status_code": 400,
  "message": "Invalid or expired reset token. Please request a new link.",
  "error_code": "INVALID_TOKEN",
  "request_id": "603b8faa5e5d4570bd9e308887cd8cf6"
}
```

- **Retry:** No. Start again at `POST /api/auth/forgot-password`; reset tokens
  live 900 s and are single-use.

---

## 401

### `AUTH_REQUIRED`

- **Where:** any bearer-protected route (`/api/auth/session`, `/logout`,
  `/api/account*`, `/api/bookings*`).
- **Message:** `"Sign in to continue."`
- **Example (observed):**

```json
{
  "status": false,
  "status_code": 401,
  "message": "Sign in to continue.",
  "error_code": "AUTH_REQUIRED",
  "request_id": "6af6e0764e0f4a87b44d3172d3bfc2ae"
}
```

- **Causes:** missing `Authorization` header; scheme other than `Bearer`;
  empty token; unknown/expired/revoked mock token; **or live mode** (where
  `require_user` accepts only mock tokens).
- **Retry:** If you hold a refresh token, call `POST /api/auth/refresh` once
  and retry the original request once with the new access token. If refresh
  fails or you have no refresh token, return to login. Never retry a rejected
  token in a loop. In live mode, re-login will not help until mock-token
  validation is replaced.

### `AUTH_INVALID`

- **Where:**
  - `POST /api/auth/login`: `"Invalid email or password."`
  - `POST /api/auth/refresh`: `"Invalid or expired refresh token."`
  - mock `POST /api/auth/login/verify-otp`: `"Invalid or expired verification
    challenge. Please sign in again."`
  - mock login when 2FA is enabled and the challenge is bad.
- **Example (observed, refresh):**

```json
{
  "status": false,
  "status_code": 401,
  "message": "Invalid or expired refresh token.",
  "error_code": "AUTH_INVALID",
  "request_id": "60b6c681256541c998a04de5c9b6fd23"
}
```

- **Retry:** Do not automatically retry credentials. Offer a login form again;
  for refresh, fall back to login. Login/refresh are rate-limited (10 per
  15 min per IP+email for login; 20 per hour per IP for refresh).

---

## 403

### `FORBIDDEN`

- Reserved in the shared status map. No current route raises `403`; if one is
  added it will use this code. Do not retry.

---

## 404

### `NOT_FOUND`

- **Generic route miss:** `"Not found."` for an unknown path.
- **Resource misses (observed):**

| Route | Message |
|---|---|
| `GET /api/catalog/airports/{code}` | `"Airport not found."` |
| `GET /api/flights/search/sessions/{search_id}` | `"Search session not found."` |
| `GET .../itineraries/{id}/fares` | `"Itinerary not found."` |
| `GET .../fares/{id}/rules`, `POST .../revalidate` | `"Fare not found."` |
| `GET /api/bookings/{id}` and booking actions | `"Booking not found."` |
| `GET /api/bookings/{id}/payment` (unpaid) | `"No payment has been initiated for this booking."` |
| `DELETE /api/account/travellers/{id}` | `"Traveller not found."` |
| `POST /api/auth/verify-otp` (no pending signup) | `"No pending registration was found for this email."` |
| `POST /api/auth/social/{provider}` (unknown provider) | `"Unsupported social provider."` |
| `GET /api/hotels/{id}` | `"Hotel not found."` |
| `GET /api/tours/{id}` | `"Tour package not found."` |
| `GET /api/visa/{id}`, `POST /api/visa/inquiries` | `"Visa product not found."` |
| `PATCH /api/account` (profile missing) | `"Account not found."` |

- **Example (observed):**

```json
{
  "status": false,
  "status_code": 404,
  "message": "Airport not found.",
  "error_code": "NOT_FOUND",
  "request_id": "40ffe6c30ef948cbb8a74823958f2d55"
}
```

- **Retry:** No; verify the id/path. Bookings are also scoped to the owner, so
  another user's booking id intentionally returns `404` (not `403`). A session
  deleted with `DELETE /api/flights/search/sessions/{id}` returns `404`
  afterwards.

---

## 405

### `METHOD_NOT_ALLOWED`

- **Where:** known path, wrong HTTP method (for example
  `DELETE /api/auth/session`).
- **Message:** `"Method not allowed."`
- **Example (observed):**

```json
{
  "status": false,
  "status_code": 405,
  "message": "Method not allowed.",
  "error_code": "METHOD_NOT_ALLOWED",
  "request_id": "e7e4a089e3bd47ae949b3ad571c2acee"
}
```

- **Retry:** No; use the documented method.

---

## 409

### `CONFLICT`

- **Where / messages:**
  - `POST /api/auth/register` duplicate verified email:
    `"This email is already registered. Please sign in."`
  - `PATCH /api/bookings/{id}`, `POST /passengers`, `PUT /add-ons` when the
    booking is not active: `"This booking can no longer be changed."`
  - `POST /api/bookings/{id}/payment` on a confirmed booking:
    `"This booking is already confirmed."`; otherwise when not payable:
    `"This booking can no longer be paid."`
  - `POST /api/bookings/{id}/cancel` on a confirmed/cancelled booking:
    `"This booking can no longer be cancelled."`
- **Example (observed, paying twice):**

```json
{
  "status": false,
  "status_code": 409,
  "message": "This booking is already confirmed.",
  "error_code": "CONFLICT",
  "request_id": "da22e218336343619a8eb7fd318b84c9"
}
```

- **Retry:** No blind retry. Re-fetch the resource:
  `GET /api/bookings/{id}` (and `/payment`) to learn the current status. For a
  duplicate email, use login or the reset flow instead. If a payment request
  timed out and the retry returns `"This booking is already confirmed."`, the
  first payment succeeded — read the confirmation instead of paying again.

### `NOT_CONFIRMED`

- **Where:** `GET /api/bookings/{id}/confirmation` while the booking is not
  `CONFIRMED` (no payment yet).
- **Message:** `"Confirmation is available once the booking is paid."`
- **Example (observed):**

```json
{
  "status": false,
  "status_code": 409,
  "message": "Confirmation is available once the booking is paid.",
  "error_code": "NOT_CONFIRMED",
  "request_id": "eb14a55402b0465a98744a7fa36f7175"
}
```

- **Retry:** Finish `POST /api/bookings/{id}/payment` first, then re-fetch the
  confirmation.

---

## 410

### `GONE`

- Reserved mapping; no current route raises `410 GONE`. Time-sensitive flight
  resources use the more specific `SEARCH_EXPIRED` / `HOLD_EXPIRED` codes
  below.

### `SEARCH_EXPIRED`

- **Where:**
  - `GET/DELETE /api/flights/search/sessions/{search_id}` and the fare routes
    when the session id was known but its record expired (the store remembers
    expired ids after a sweep): `"Search session has expired."`
  - Any booking route loading a `searchId` that is missing or expired:
    `"This search has expired. Please search again."`
- **Example (handler-derived; triggers after the 900 s TTL):**

```json
{
  "status": false,
  "status_code": 410,
  "message": "This search has expired. Please search again.",
  "error_code": "SEARCH_EXPIRED",
  "request_id": "<rid>"
}
```

- **Retry:** No. Create a new search session and use its new `searchId`,
  itinerary and fare ids. Note the asymmetry: an **unknown** session id on the
  flights session routes returns `404 NOT_FOUND`; the booking layer reports a
  missing/expired session as `410 SEARCH_EXPIRED`.

### `HOLD_EXPIRED`

- **Where:** `PATCH /bookings/{id}`, `POST /passengers`, `PUT /add-ons`,
  `POST /payment`, `POST /cancel` when the booking status is `EXPIRED`
  (30-minute hold elapsed).
- **Message:** `"This booking hold has expired. Please search again."`
- **Example (handler-derived; triggers after the 1,800 s hold):**

```json
{
  "status": false,
  "status_code": 410,
  "message": "This booking hold has expired. Please search again.",
  "error_code": "HOLD_EXPIRED",
  "request_id": "<rid>"
}
```

- **Retry:** No. Search again and create a new booking; a new hold starts.

---

## 413

### `PAYLOAD_TOO_LARGE`

- **Where:** any POST/PUT/PATCH whose body exceeds 64 KiB (65,536 bytes),
  checked before parsing.
- **Message:** `"Request body is too large."`
- **Example (observed; the middleware serializes with spaces, shown compact):**

```json
{
  "status": false,
  "status_code": 413,
  "message": "Request body is too large.",
  "error_code": "PAYLOAD_TOO_LARGE",
  "request_id": "48a53d1e5d9e4b719ecbc70dbc1fdd54"
}
```

- **Retry:** No; reduce the payload. Large lists such as passengers (max 9)
  and add-ons (max 40) have their own smaller limits.

---

## 415

### `UNSUPPORTED_MEDIA_TYPE`

- **Where:** a POST/PUT/PATCH that matches a rate-limit rule, with a non-empty
  body whose `Content-Type` is not `application/json` (or `*+json`).
- **Message:** `"Send the request as JSON (Content-Type: application/json)."`
- **Example (observed):**

```json
{
  "status": false,
  "status_code": 415,
  "message": "Send the request as JSON (Content-Type: application/json).",
  "error_code": "UNSUPPORTED_MEDIA_TYPE",
  "request_id": "a18435c8124d470386a8198792b83ddc"
}
```

- **Retry:** Yes, once with `Content-Type: application/json` and valid JSON.
  Send a JSON body as `text/plain` and you get this before Pydantic runs.

---

## 422

### `VALIDATION_FAILED`

- **Where:** every route with a typed body or query/path validation, plus
  domain checks (`SearchError`, booking checks, visa/hotel/tour query parsing).
- **Shape:** only the **first** validation error is rendered into `message`;
  the standard FastAPI `detail` array is not returned.
- **Observed examples:**

```json
{
  "status": false,
  "status_code": 422,
  "message": "email: value is not a valid email address: An email address must have an @-sign.",
  "error_code": "VALIDATION_FAILED",
  "request_id": "24ef135bb51944fcad26e367fdc940a7"
}
```

```json
{
  "status": false,
  "status_code": 422,
  "message": "consent: Consent is required to submit a visa inquiry.",
  "error_code": "VALIDATION_FAILED",
  "request_id": "23f14a92068d4615a63520d1e049dfb9"
}
```

```json
{
  "status": false,
  "status_code": 422,
  "message": "checkOut must be after checkIn.",
  "error_code": "VALIDATION_FAILED",
  "request_id": "cfd07aebd6c841768eb0229e8848a2ec"
}
```

- **Common messages by area:**

| Area | Examples |
|---|---|
| Auth fields | `email: ...`, `password: String should have at least 8 characters`, `zip: ...`, `title: Input should be 'MR', 'MRS', 'MS' or 'DR'` |
| OTP | `otp: String should match pattern '^[0-9]+$'` |
| Search | `from is required.`, `Enter valid 3-letter airport codes.`, `Unknown airport code. Pick an origin and destination from the list.`, `Origin and destination must be different airports.`, `Departure date cannot be in the past.`, `Departure date must be within the next 330 days.`, `The return date cannot be before the departure date.`, `Adults must be between 1 and 9.`, `Total travellers cannot exceed 9.`, `Infants cannot exceed the number of adults.`, `Unsupported fare type. Choose regular, student or umrah.`, `Student fares are not available for children or infants.`, `limit must be between 1 and 50.` |
| Filters | `stops must be 0, 1 or 2.`, `Time windows must be one of 00-06, 06-12, 12-18, 18-24.`, `refundable must be 0 or 1.`, `layover must be one of 0-60, 60-120, 120+.`, `Unsupported sortBy. Choose cheapest, fastest, earliest or best.` |
| Calendar | `departStart is required.`, `departEnd cannot be before departStart.`, `Calendar window cannot exceed 62 days.`, `Return nights must be between 0 and 60.` |
| Booking | `itineraryId is required.`, `Multi-city booking is not supported yet.`, `Passenger count must match the search (1 traveller).`, `Passenger types must match the search (1 adult, 0 children, 0 infants).`, `Unknown fare for this itinerary.`, `Unknown add-on code: x.`, `passengerIndex is out of range for the passenger list.`, `contact.email must be a valid email address.` |
| Account/visa | `Passwords do not match.`, `Consent is required to submit a visa inquiry.`, `mobile must be a valid phone number, e.g. +880****5678.` |
| Hotels/tours | `checkOut must be after checkIn.`, `guests must be between 1 and 20.`, `category must be holiday or umrah.`, `nights must be between 1 and 60.` |

- **Retry:** No; fix the request. The 422 is deterministic for the same input.

---

## 429

### `RATE_LIMITED`

- **Where:**
  - per-IP sliding-window limits on auth, flights, bookings and visa inquiry
    routes (see [`README.md`](README.md#rate-limits));
  - per-email limits on `/register`, `/verify-otp`, `/login`,
    `/forgot-password`, `/register/individual`, `/otp/resend`,
    `/reset-password`;
  - the per-email OTP attempt guard on `/verify-otp`.
- **Message (sliding window):** `"Too many attempts. Please wait a moment and
  try again."`
- **Message (OTP guard):** `"Too many incorrect codes. Please wait a few
  minutes before trying again."`
- **Example (observed):**

```json
{
  "status": false,
  "status_code": 429,
  "message": "Too many attempts. Please wait a moment and try again.",
  "error_code": "RATE_LIMITED",
  "request_id": "ff97677488074e708490487109871d06",
  "retry_after": 3591
}
```

Headers on this response:

```http
Retry-After: 3591
X-Request-Id: ff97677488074e708490487109871d06
Cache-Control: no-store
```

- **Retry:** Sleep at least `Retry-After` seconds (or `retry_after` from the
  body; either is the same value) before retrying. Add jitter. Do not use
  multiple emails/IPs to evade the limit. The windows are in-process and
  reset on restart; they are per worker, so multiple workers weaken the limit.
- **Current-server note:** the limit was confirmed active: the fourth
  `POST /api/auth/otp/resend` for a single email inside the hour returned
  `429` with `Retry-After: 3591` (email budget 3/hour). The OTP guard example
  above is handler-derived; it triggers after 5 wrong OTP attempts within
  900 s for the same email.

---

## 500

### `INTERNAL_ERROR`

- **Where:** unhandled exception or misconfiguration in a handler; the
  top-level handler catches it, logs with the request id, and returns a generic
  envelope (no stack trace, no exception text).
- **Message:** `"Unexpected server error."`
- **Example (handler-derived):**

```json
{
  "status": false,
  "status_code": 500,
  "message": "Unexpected server error.",
  "error_code": "INTERNAL_ERROR",
  "request_id": "<rid>"
}
```

- **Retry:** For GETs, retry with exponential backoff (for example 1 s, 2 s,
  4 s, max 3 attempts) and include the `request_id` when reporting the issue.
  For POSTs, check whether the operation landed before retrying; only booking
  creation supports an explicit `idempotencyKey`.

---

## 501

### `CAPABILITY_UNAVAILABLE`

- **Where (live mode unless noted; all handler-derived):**
  - `POST /api/auth/login` when `FLYBOOKING_LOGIN_PATH` is empty:
    `"Login is not connected yet."`
  - `POST /api/auth/forgot-password` when `FLYBOOKING_FORGOT_PATH` is empty:
    `"Password reset is not connected yet."`
  - `POST /api/auth/reset-password` when `FLYBOOKING_RESET_PATH` is empty:
    `"Password reset is not connected yet."`
  - `POST /api/auth/register/individual`:
    `"Individual registration is not available for this provider."`
  - `POST /api/auth/otp/resend`:
    `"OTP resend is not available for this provider."`
  - `POST /api/auth/login/verify-otp`:
    `"Login OTP verification is not available for this provider."`
  - `POST /api/auth/social/{provider}`:
    `"Social login is not available for this provider."`
  - `POST /api/auth/refresh`:
    `"Token refresh is not available for this provider."`
  - Booking routes if the flight-session store is absent:
    `"Flight search sessions are not available."` (internal guard; normally
    unreachable).
- **Example (handler-derived):**

```json
{
  "status": false,
  "status_code": 501,
  "message": "Login is not connected yet.",
  "error_code": "CAPABILITY_UNAVAILABLE",
  "request_id": "<rid>"
}
```

- **Retry:** No. Check `GET /api/meta` (`loginAvailable`,
  `resetAvailable`, `capabilities`) and the env configuration; retry only after
  a deployment/config change. In mock mode these routes work.

---

## 502

### `PROVIDER_UNAVAILABLE`

- **Where (live mode; handler-derived):**
  - transport error while calling the upstream provider
    (`"Could not reach the booking provider. Please try again."`);
  - upstream 3xx redirect, non-JSON/invalid response, a 2xx without a valid
    `status` envelope, or a 4xx with `status: true`
    (`"The booking provider returned an unexpected response."`);
  - exception in the live forgot-password proxy.
- **Example (handler-derived):**

```json
{
  "status": false,
  "status_code": 502,
  "message": "Could not reach the booking provider. Please try again.",
  "error_code": "PROVIDER_UNAVAILABLE",
  "request_id": "<rid>"
}
```

- **Retry:** Retry with exponential backoff and jitter (max 3–4 attempts).
  Register/verify may have side effects upstream: a retried register can
  produce a second OTP or an "already registered" error, and an OTP verify is
  single-use, so check the outcome before re-submitting. No headers from the
  upstream response (including `Location`) are forwarded.

---

## 503

### `REGISTRATION_LEGAL_PENDING`

- **Where:** `POST /api/auth/register` in **live** mode while
  `LEGAL_PAGES_FINAL=false` (default). Mock mode is never blocked.
- **Message:** `"Agency registration is temporarily paused while our legal
  terms are finalised. Please check back soon."`
- **Example (handler-derived):**

```json
{
  "status": false,
  "status_code": 503,
  "message": "Agency registration is temporarily paused while our legal terms are finalised. Please check back soon.",
  "error_code": "REGISTRATION_LEGAL_PENDING",
  "request_id": "<rid>"
}
```

- **Retry:** No. Check `GET /api/meta` → `data.capabilities.registrationOpen`
  (false while the gate is on). It becomes true when `LEGAL_PAGES_FINAL=true`.
  The gate exists because live agency signup collects NID/passport and licence
  data; see `docs/SECURITY.md` (PH-01) and
  [`flybookingbd-auth.md`](flybookingbd-auth.md).

---

## 504

### `PROVIDER_TIMEOUT`

- **Where (live mode; handler-derived):** the upstream call exceeds
  `FLYBOOKING_TIMEOUT_S` (default 20 s) or `FLYBOOKING_CONNECT_TIMEOUT_S`
  (default 5 s) on login, register, verify-otp, forgot or reset.
- **Message:** `"The booking provider timed out. Please try again."`
- **Example (handler-derived):**

```json
{
  "status": false,
  "status_code": 504,
  "message": "The booking provider timed out. Please try again.",
  "error_code": "PROVIDER_TIMEOUT",
  "request_id": "<rid>"
}
```

- **Retry:** Backoff with jitter; do not immediately re-POST. The timeout does
  not prove the provider rejected the request (register may have created a
  pending account or sent an OTP). Check state (try login or OTP verify) before
  repeating.

---

## Fallback: `HTTP_ERROR`

Any error status without a specific mapping (or a route that calls
`error_response` with an unmapped status) falls back to `error_code:
"HTTP_ERROR"` while preserving `status_code`. No current documented route
relies on this. Treat it as an unclassified error and inspect `status_code`.

---

## Live-provider passthrough (important)

The auth routes forward upstream envelopes:

- The upstream may return **HTTP 200** with `{"status": false,
  "status_code": 4, "message": "Invalid JSON data sent in request body."}`
  (captured from `api.flybookingbd.com`; see
  [`flybookingbd-auth.md`](flybookingbd-auth.md)).
- `normalise_response` passes a 2xx envelope through unchanged; for `>= 400`
  with a `status: false` envelope it preserves the status and body. A 2xx
  without an envelope, a 3xx, or a malformed body becomes `502`.
- `_provider_response` adds `request_id` to false-status bodies when absent
  but does **not** invent `error_code`. A live provider error may therefore
  look like:

```json
{
  "status": false,
  "status_code": 4,
  "message": "Invalid JSON data sent in request body.",
  "request_id": "<rid>"
}
```

- Clients in live mode must check `body.status` (and `body.status_code`)
  rather than relying only on the HTTP status. Mock mode always returns
  matching HTTP statuses and a Uddol `error_code`.

---

## Retry playbook

| Situation | Safe action |
|---|---|
| `429 RATE_LIMITED` | Sleep `Retry-After` (+ jitter), then retry once. Respect per-route windows. |
| `401 AUTH_REQUIRED` with a refresh token | One `POST /api/auth/refresh`, one replay; then re-login. |
| `401 AUTH_INVALID` | Re-authenticate; do not retry the same credentials. |
| `502` / `504` on a GET | Exponential backoff (1 s, 2 s, 4 s + jitter), max 3–4 attempts. |
| `502` / `504` on register/verify | Check whether the signup became pending or verified before re-posting; OTP verify is single-use. |
| `500` on a GET | Backoff, max 3 attempts; include `request_id` in any report. |
| `500` / timeout on booking create | Reuse the same `idempotencyKey` (server returns the existing booking) or `GET /api/bookings`. |
| Timeout on payment | `GET /api/bookings/{id}` / `/payment` before retrying; a repeat may return `409 CONFLICT` (`"already confirmed"`). |
| `410 SEARCH_EXPIRED` / `HOLD_EXPIRED` | Start a new search/booking. |
| `409 CONFLICT` | Re-fetch the booking/profile; do not blind-retry. |
| `422` / `413` / `415` | Fix the request and retry once. |
| `501` / `503` | Stop; wait for configuration/legal gate change. Check `/api/meta`. |
| `404` / `405` | Fix path/id/method; no retry. |

**Idempotency and safety**

- `POST /api/bookings` accepts `idempotencyKey` (string ≤ 128); the same key
  for the same user returns the existing booking.
- `PUT /add-ons` replaces the selection set, so retrying after a network error
  is safe while the booking is active.
- `POST /payments`, `POST /passengers`, `POST /cancel` are stateful but
  checkable: read the booking before retrying.
- Register/verify/forgot/reset hit the upstream provider directly in live mode
  and are **not** guaranteed idempotent; avoid automatic blind retries.
- All mock state is in-process; a restart invalidates tokens, sessions,
  bookings and rate-limit counters.

---

## Verification status

- **Observed live in mock mode:** `400 INVALID_OTP`, `400 INVALID_TOKEN`,
  `401 AUTH_REQUIRED`, `401 AUTH_INVALID` (refresh), `404 NOT_FOUND` (route,
  airport, hotel, tour, visa, session, booking, traveller, payment),
  `405 METHOD_NOT_ALLOWED`, `409 CONFLICT` (payment after confirmation, cancel
  after confirmation), `409 NOT_CONFIRMED`, `413 PAYLOAD_TOO_LARGE`,
  `415 UNSUPPORTED_MEDIA_TYPE`, `422 VALIDATION_FAILED` (schema and business),
  `429 RATE_LIMITED` (with `Retry-After`).
- **Handler-derived (not triggered in the mock walkthrough):**
  `410 SEARCH_EXPIRED` / `HOLD_EXPIRED` (require TTL expiry), `500`, `501`,
  `502`, `503`, `504`, `HTTP_ERROR`, and `429` from the OTP attempt guard.
  Trigger the 5xx/501/503 cases in a live-mode test environment; do not
  generate live provider calls just to capture them.
