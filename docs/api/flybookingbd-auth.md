# flybookingbd auth API (FarhanTrip) — captured contract

Base: `https://api.flybookingbd.com/v1`
Content-Type: `application/json`

Provider surfaces seen so far:
- `https://api.flybookingbd.com/` — "Farhantrip || Flight API" placeholder page (CodeIgniter-style 404 pages)
- `https://flybookingbd.com/` — "Admin Login || FarhanTrip" (form POSTs to `/account/process`)
- `https://api.farhantrip.com/` — same placeholder assets
- `/docs`, `/openapi.json`, `/v1` → 404

## 1. Register

`POST /v1/register`

```json
{
  "email": "user@example.com",
  "mobile": "7XXXXXXXXX",
  "companyName": "Example Travels",
  "password": "ExamplePass1!",
  "tradeLicenseNumber": "00000",
  "civilAviationLicenseNumber": "0000",
  "NID_Number": "0000000000",
  "passportNumber": "XX0000000",
  "division": "DHAKA",
  "district": "DHAKA",
  "zone": "DHAKA",
  "title": "MR",
  "firstName": "FIRST",
  "lastName": "LAST",
  "address": "DHAKA-1212",
  "zip": "1212"
}
```

Field-name notes: camelCase except `NID_Number` (capital `NID`). `title` is a salutation
(MR/MRS/MS…). `division`/`district`/`zone` are Bangladesh administrative units, currently
uppercase strings. `mobile` sample is 10 digits (BD local format, no +880).

## 2. Register OTP verify

`POST /v1/register/register_otp_verify`

```json
{ "email": "user@example.com", "otp": "0000" }
```

Captured success response:

```json
{
  "status": true,
  "status_code": 200,
  "message": "OTP Verification successfull. Please check your mail for login information."
}
```

## Envelope

All responses seen use: `{ "status": bool, "status_code": int, "message": string, ... }`.
Error example (from a bodyless request): `{"status":false,"status_code":4,"message":"Invalid JSON data sent in request body."}`

OTP length in the sample is 4 digits.

## Unknowns (to ask the user)

- Login endpoint + payload / response (token? cookie? user object?)
- Forgot password / reset endpoints
- Flight search, airport list, fare rules, booking, payment endpoints
- Whether `/v1/register` is agency-only or also accepts individual signups (company fields required?)
- Auth scheme for subsequent calls (Bearer token header? cookie? api key?)
- Whether an individual account can be created with blank company/licence fields

---

## Integration notes — Uddol gateway (current state)

Added 2026-12-30 UTC. This section is additive; the captured contract above is
left unchanged. It records how the gateway wires this provider today, what is
mock-only, and which env gates apply. Companion references:
[`README.md`](README.md) (envelopes, limits, capability matrix),
[`endpoints.md`](endpoints.md), [`examples.md`](examples.md),
[`ERRORS.md`](ERRORS.md), [`openapi.json`](openapi.json).

### What is live-supplied

Only two upstream calls are implemented, both for agency auth:

| Upstream call | Config | Gateway route |
|---|---|---|
| `POST {FLYBOOKING_API_BASE}/register` | `FLYBOOKING_REGISTER_PATH` (default `/register`) | `POST /api/auth/register` |
| `POST {FLYBOOKING_API_BASE}/register/register_otp_verify` | `FLYBOOKING_VERIFY_OTP_PATH` (default `/register/register_otp_verify`) | `POST /api/auth/verify-otp` |

`FLYBOOKING_API_BASE` defaults to `https://api.flybookingbd.com/v1` and must
be an HTTPS URL with no query/fragment. The client uses
`FLYBOOKING_TIMEOUT_S` (default 20 s) / `FLYBOOKING_CONNECT_TIMEOUT_S`
(default 5 s), disables redirects (3xx → `502`), and never forwards browser
headers, cookies or auth headers upstream.

No login, forgot-password, reset-password, flight-search, booking or payment
path has been supplied by the provider, so the gateway keeps them unset:

- `FLYBOOKING_LOGIN_PATH` empty → live `POST /api/auth/login` returns
  `501 CAPABILITY_UNAVAILABLE` (`"Login is not connected yet."`).
- `FLYBOOKING_FORGOT_PATH` empty → live `POST /api/auth/forgot-password`
  returns `501` (`"Password reset is not connected yet."`).
- `FLYBOOKING_RESET_PATH` empty → live `POST /api/auth/reset-password`
  returns `501` (`"Password reset is not connected yet."`).
- All other capabilities (individual signup, OTP resend, login OTP, social,
  refresh, search/calendar/fare rules, bookings/payment, account/travellers)
  are mock-only in the current code; live calls return `501`
  (`401 AUTH_REQUIRED` for bearer routes because `require_user` only accepts
  mock tokens). See the full matrix in [`README.md`](README.md#mock-vs-live-capability-matrix).

### Gateway routes that proxy the captured contract

| Gateway route | Behaviour |
|---|---|
| `POST /api/auth/register` | Validates the agency payload (all 16 fields required; `extra="forbid"`), logs consent if `termsAccepted`, then proxies the captured upstream payload in live mode. In mock mode it creates an in-memory pending signup and returns the demo OTP hint (`1234`). |
| `POST /api/auth/verify-otp` | Sends `{email, otp}` upstream in live mode; mock checks `1234`. On success Uddol adds `data: {verified: true, email}` (the captured upstream response itself had no data). |

The captured success message (`"OTP Verification successfull. Please check
your mail for login information."`, including the provider's spelling) is
preserved.

Request normalisation on `POST /api/auth/register`: `mobile` accepts an
optional `0`/`880`/`+880` prefix and must end in 10 digits; `zip` is exactly 4
digits; `title` is one of `MR`, `MRS`, `MS`, `DR`; `email` is lower-cased;
`termsAccepted`/`termsVersion` are accepted by the gateway but are **not**
forwarded upstream. The wire keys keep the provider's names, including the
all-caps `NID_Number` alias.

### Legal gate (live agency signup)

`LEGAL_PAGES_FINAL` defaults to `false`. While it is false, live-mode
`POST /api/auth/register` returns, **before any provider call**:

```json
{
  "status": false,
  "status_code": 503,
  "message": "Agency registration is temporarily paused while our legal terms are finalised. Please check back soon.",
  "error_code": "REGISTRATION_LEGAL_PENDING",
  "request_id": "<rid>"
}
```

`GET /api/meta` then reports `data.capabilities.registrationOpen: false`
(live `registrationOpen` follows `LEGAL_PAGES_FINAL`; mock is always true).
Mock mode is unaffected by the gate. Set `LEGAL_PAGES_FINAL=true` only after
the Terms/Privacy pages have legal sign-off — live agency registration
collects NID and passport data (PH-01; see `docs/SECURITY.md`). Do not probe
live registration to "test"; the gate is intentional.

### Env gates and defaults

| Setting | Default | Relevance here |
|---|---|---|
| `FLYBOOKING_MODE` | `mock` | `mock` uses the in-memory provider; `live` enables the two proxied calls. `ENVIRONMENT=production` refuses `mock`. |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | Must be HTTPS origin only. |
| `FLYBOOKING_REGISTER_PATH` / `FLYBOOKING_VERIFY_OTP_PATH` | `/register` / `/register/register_otp_verify` | Relative, validated paths. |
| `FLYBOOKING_LOGIN_PATH` / `FLYBOOKING_FORGOT_PATH` / `FLYBOOKING_RESET_PATH` | empty | Empty keeps the live routes at `501`. |
| `LEGAL_PAGES_FINAL` | `false` | Governs live agency signup `503` and `registrationOpen`. |
| `MOCK_LOGIN_OTP` | `false` | Mock-only login OTP challenge (`twoFactor` in `/api/meta`). |
| `RATE_LIMIT_ENABLED` | `true` | In-process sliding-window limits; active on the current dev server. |
| `ENVIRONMENT` | `development` | `production` disables `/docs`, `/redoc`, `/openapi.json`. |

Do not commit real provider credentials, tokens or `.env` files. The
repository's `.env.example` accepts only mock-safe defaults; secrets belong in
the deployment secret store.

### Upstream response handling

- All responses are expected to be the `{status, status_code, message, ...}`
  envelope. A 2xx without that envelope, a 3xx redirect, or a malformed body
  maps to `502 PROVIDER_UNAVAILABLE` with a generic message. Transport errors
  map to `502`; timeouts to `504 PROVIDER_TIMEOUT`.
- **The upstream can return application errors over HTTP 200** (captured:
  `{"status":false,"status_code":4,"message":"Invalid JSON data sent in request body."}`).
  The gateway passes a `status:false` envelope through and adds `request_id`
  when missing; it does not add an `error_code`. Clients must inspect
  `status`/`status_code` rather than the HTTP status alone. Full detail and
  retry guidance: [`ERRORS.md`](ERRORS.md#live-provider-passthrough-important).
- Avoid automatic retries of register/verify in live mode: a retried register
  may resend the OTP or hit an "already registered" state, and OTP verify is
  single-use. The in-process single-flight guard only coalesces concurrent
  identical in-flight calls.

### Mock mode (default; current dev instance)

`FLYBOOKING_MODE=mock` (the running `http://127.0.0.1:8000` instance) is
fully self-contained:

- OTP is always **`1234`**; pending signups, users, tokens, search sessions,
  bookings and travellers live in process memory and reset on restart.
- Agency and individual signup, OTP resend, login (optional 2FA), social,
  refresh, forgot/reset, flight search, calendar, fares/rules, bookings,
  payment, account, content, hotels, tours and visa are available. See
  [`endpoints.md`](endpoints.md) and [`examples.md`](examples.md).
- Access tokens are `demo_…` (1 hour); refresh tokens `demo_refresh_…`
  (30 days). Bearer validation is mock-only.

### Still open against the provider

The earlier "Unknowns" list remains the open client-evidence question list:
login endpoint/payload, forgot/reset, search/booking/payment endpoints, auth
scheme for later calls, and agency-only vs individual signup. As of this
snapshot the provider has supplied none of them; the gateway has not invented
or probed them live. Capture any future provider responses in this file
before enabling new live routes.
