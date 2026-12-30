# Uddol API — endpoint reference

All 56 operations in `docs/api/openapi.json`, grouped by area. Paths, methods,
parameter names/constraints and request-body fields are copied from the
OpenAPI snapshot (which is generated from the running FastAPI app). Response
`data` shapes are **observed from the running mock** because the spec declares
`200` responses with an empty schema `{}`. Where a shape is shared, it is
defined once under [Shared response objects](#shared-response-objects) and
referenced by name.

**Auth legend**

- **Public** — no `Authorization` header needed.
- **Bearer** — `Authorization: Bearer <access_token>` from
  `POST /api/auth/login`; a missing/invalid token returns
  `401 AUTH_REQUIRED`.
- **Mock only** — the route works only with `FLYBOOKING_MODE=mock`; in live
  mode it returns `501 CAPABILITY_UNAVAILABLE` (or `401` where bearer auth is
  required).

Error shorthand below (`404 NOT_FOUND`, `422 VALIDATION_FAILED`, …) refers to
the `error_code` field. Messages and retry rules are in
[`ERRORS.md`](ERRORS.md); complete working requests are in
[`examples.md`](examples.md).

---

## Shared response objects

### `Money`

```json
{ "amount": 49740, "currency": "BDT" }
```

### `Airport` (catalog)

List item (`GET /api/catalog/airports`):

```json
{
  "code": "DAC",
  "city": "Dhaka",
  "name": "Hazrat Shahjalal International Airport",
  "country": "Bangladesh",
  "domestic": true,
  "utcOffsetMinutes": 360,
  "lat": 23.8433,
  "lon": 90.3978,
  "timezone": "Asia/Dhaka"
}
```

Detail/snapshot item (`GET /api/catalog/airports/{code}`,
`GET /api/catalog/airports/snapshot`) adds:

```json
{
  "code": "DAC",
  "name": "Hazrat Shahjalal International Airport",
  "city": "Dhaka",
  "cityCode": "bd-dhaka",
  "country": "Bangladesh",
  "countryCode": "BD",
  "domestic": true,
  "lat": 23.8433,
  "lon": 90.3978,
  "timezone": "Asia/Dhaka",
  "utcOffsetMinutes": 360,
  "type": "airport",
  "isSelectable": true,
  "updatedAt": "2026-12-30T00:00:00Z"
}
```

### `FareBreakdown`

```json
{
  "adults":   { "count": 1, "unit": 49740, "subtotal": 49740 },
  "children": { "count": 0, "unit": 37300, "subtotal": 0 },
  "infants":  { "count": 0, "unit": 4970,  "subtotal": 0 }
}
```

### `Segment`

```json
{
  "carrier": "BS",
  "flightNumber": "BS 635",
  "aircraft": "359",
  "from": "DAC",
  "to": "MCT",
  "departAt": "2027-01-20T17:41:00",
  "arriveAt": "2027-01-20T21:12:00",
  "terminalFrom": "B",
  "terminalTo": "D",
  "durationMinutes": 331,
  "layoverMinutes": 0
}
```

### `FareFamily`

```json
{
  "fareId": "bs620-DACDXB2-saver",
  "brandName": "Saver",
  "fareName": "Saver",
  "cabin": "economy",
  "bookingCode": "Q",
  "fareBasis": "Q1EREG",
  "refundable": false,
  "changeable": false,
  "baggage": { "carryOnKg": 7, "checkedKg": 30, "pieces": 1 },
  "price": { "amount": 49740, "currency": "BDT" },
  "totalPrice": { "amount": 49740, "currency": "BDT" },
  "fareBreakdown": {},
  "rules": {
    "refund": { "allowed": false, "feeFrom": 0 },
    "change": { "allowed": false, "feeFrom": 0 }
  },
  "seatsLeft": 4,
  "expiresAt": "2026-12-30T20:00:19Z"
}
```

`fareBreakdown` has the `FareBreakdown` shape. `rules.refund.feeFrom` /
`rules.change.feeFrom` are amounts in `price.currency`.

### `Itinerary`

```json
{
  "id": "bs620-DACDXB2",
  "airline": { "code": "BS", "name": "US-Bangla Airlines", "color": "#C8102E" },
  "flightNumber": "BS 635",
  "departure": { "airport": "DAC", "city": "Dhaka", "at": "2027-01-20T17:41:00" },
  "arrival": { "airport": "DXB", "city": "Dubai", "at": "2027-01-20T23:02:00" },
  "durationMinutes": 441,
  "stops": 1,
  "stopAirports": ["MCT"],
  "cabin": "economy",
  "fareName": "Saver",
  "refundable": false,
  "baggageKg": 30,
  "fareBreakdown": {},
  "price": { "amount": 49740, "currency": "BDT" },
  "totalPrice": { "amount": 49740, "currency": "BDT" },
  "segments": [],
  "fareFamilies": [],
  "searchId": "33e562e41e5e44bf96f3370acf4c3757",
  "expiresAt": "2026-12-30T20:00:19Z",
  "seatsLeft": 4
}
```

Types: `fareBreakdown` is `FareBreakdown`; `segments` is a list of `Segment`;
`fareFamilies` is a list of `FareFamily`; `stopAirports` is a list of IATA
codes. All money is in BDT in the mock.

### `SearchResult`

Returned by `GET /api/flights/search` and (with extra `progress`/`criteria`
keys) by `GET /api/flights/search/sessions/{search_id}`:

```json
{
  "query": {
    "from": "DAC", "to": "DXB", "depart": "2027-01-20", "return": "2027-01-27",
    "tripType": "round_trip", "adults": 1, "children": 0, "infants": 0,
    "cabin": "economy", "fareType": "regular", "preferredAirline": null
  },
  "currency": "BDT",
  "itineraries": [],
  "return_itineraries": [],
  "searchId": "33e562e41e5e44bf96f3370acf4c3757",
  "expiresAt": "2026-12-30T20:00:19Z",
  "totalCount": 20,
  "filters": {
    "price": { "min": 47940, "max": 97880 },
    "stops": [{ "value": 0, "count": 8 }, { "value": 1, "count": 12 }],
    "airlines": [{ "code": "BG", "name": "Biman Bangladesh Airlines", "count": 5, "minPrice": 47940 }],
    "departWindows": [{ "key": "06-12", "count": 7 }],
    "arrivalWindows": [{ "key": "06-12", "count": 2 }],
    "refundable": [{ "value": false, "count": 12 }, { "value": true, "count": 8 }],
    "baggage": [{ "kg": 30, "count": 20 }],
    "layover": [{ "key": "60-120", "count": 12 }],
    "aircraft": [{ "code": "359", "count": 4 }]
  },
  "status": "complete",
  "sampleData": true
}
```

- `itineraries` / `return_itineraries` are lists of `Itinerary`. For
  `one_way`, `return_itineraries` is empty; for `round_trip` both are
  populated; for `multi_city`, `itineraries` is empty and `data.legs[]` holds
  `{from, to, depart, itineraries[], return_itineraries[], totalCount}`.
- `filters` is computed over all itineraries before paging. Window keys are
  `00-06`, `06-12`, `12-18`, `18-24`; layover keys are `0-60`, `60-120`,
  `120+`.
- The session GET adds `progress: 100` and `criteria` (public criteria:
  `tripType`, `legs[]`, `from`, `to`, `depart`, `return`, `returnDate`,
  `adults`, `children`, `infants`, `cabin`, `fareType`, `preferredAirline`,
  `currency`). `GET /api/flights/search` has neither key.

### `Booking`

Returned by create/get/patch and embedded in payment/cancel responses:

```json
{
  "bookingId": "bkg_d155bc9d4c79892e",
  "status": "DRAFT",
  "searchId": "33e562e41e5e44bf96f3370acf4c3757",
  "itinerary": {},
  "passengers": [],
  "contact": { "email": "docs.walkthrough+1798659911@example.com", "mobile": "1712345678" },
  "addOns": [],
  "price": {
    "base": 97680, "tax": 0, "addOns": 0, "fees": 0, "discount": 0,
    "total": 97680, "currency": "BDT"
  },
  "holdExpiresAt": "2026-12-30T20:15:29.710924+00:00",
  "expiresAt": "2026-12-30T20:15:29.710924+00:00",
  "createdAt": "2026-12-30T19:45:29.710924+00:00",
  "updatedAt": "2026-12-30T19:45:29.710924+00:00",
  "sampleData": true,
  "returnItinerary": {},
  "returnFareId": "bg208-DXBDAC0-saver"
}
```

- `status` is one of `DRAFT`, `AWAITING_PAYMENT`, `CONFIRMED`, `CANCELLED`,
  `EXPIRED` (the mock moves `DRAFT` → `CONFIRMED` on payment, `CANCELLED` on
  cancel, `EXPIRED` when the 30-minute hold lapses).
- `itinerary` is an itinerary snapshot with the booked fare merged in; its
  observed keys are the `Itinerary` keys plus `fareId`, `brandName`,
  `bookingCode`, `fareBasis`, `changeable`, `baggage`, `rules`, `legs`.
  `returnItinerary` has the same shape for round trips.
- `passengers` is a list of `PassengerIn` objects (empty until supplied).
- `addOns` is a list of `AddOn` objects.
- `payment` and `confirmation` objects appear after payment; `returnItinerary`
  and `returnFareId` appear for round trips.

### `AddOn`

```json
{ "code": "extra_baggage", "type": "baggage", "label": "Extra 15 kg checked baggage", "price": 1200, "currency": "BDT" }
```

### `Payment`

```json
{
  "paymentId": "pay_88c1b752a749",
  "bookingId": "bkg_d155bc9d4c79892e",
  "status": "PAID",
  "method": "card",
  "amount": 100380,
  "currency": "BDT",
  "expiresAt": "2026-12-30T20:00:29.716142+00:00"
}
```

### `Confirmation`

```json
{
  "pnr": "UDJ0JJZ1",
  "ticketNumbers": [],
  "invoice": {
    "id": "inv_1207f3d7dd19",
    "number": "UD-INV-20261230-9283",
    "issuedAt": "2026-12-30T19:45:29.716142+00:00",
    "total": 100380,
    "currency": "BDT"
  },
  "itinerary": {},
  "passengers": [],
  "baggage": [],
  "returnItinerary": {}
}
```

`returnItinerary` is present only for round-trip bookings.

### `BookingSummary` (from `GET /api/bookings`)

```json
{
  "bookingId": "bkg_d155bc9d4c79892e",
  "status": "CONFIRMED",
  "searchId": "33e562e41e5e44bf96f3370acf4c3757",
  "route": { "from": "DAC", "to": "DXB" },
  "departAt": "2027-01-20T17:41:00",
  "airline": { "code": "BS", "name": "US-Bangla Airlines" },
  "total": { "amount": 100380, "currency": "BDT" },
  "passengerCount": 1,
  "holdExpiresAt": "2026-12-30T20:15:29.710924+00:00",
  "createdAt": "2026-12-30T19:45:29.710924+00:00",
  "updatedAt": "2026-12-30T19:45:29.716142+00:00",
  "pnr": "UDJ0JJZ1"
}
```

`pnr` appears once assigned. `GET /api/account/bookings` returns a narrower
summary (`bookingId`, `pnr?`, `status`, `route`, `departAt`, `airline`,
`total`, `createdAt`).

---

## Auth

### `POST /api/auth/register`

- **Auth:** Public.
- **Purpose:** Agency registration. In mock mode creates a pending signup and
  sends demo OTP `1234`; in live mode this is the only agency signup route
  wired to the provider.
- **Body (`RegisterRequest`, extra fields forbidden):**

| Field | Type / rules |
|---|---|
| `email` | email address (required, lower-cased) |
| `mobile` | string, 10 digits, pattern `^[0-9]{10}$`; `0`/`+880`/`880` prefixes are stripped before validation |
| `companyName` | string 1–160 |
| `password` | string 8–128, non-blank, no control characters |
| `tradeLicenseNumber` | string 1–80 |
| `civilAviationLicenseNumber` | string 1–80 |
| `NID_Number` | string 1–80 (note the capitalised alias) |
| `passportNumber` | string 1–80 |
| `division`, `district`, `zone` | string 1–80 each |
| `title` | `MR` \| `MRS` \| `MS` \| `DR` |
| `firstName`, `lastName` | string 1–80 each |
| `address` | string 1–240 |
| `zip` | string, exactly 4 digits |
| `termsAccepted` | boolean, optional; logged, not forwarded upstream |
| `termsVersion` | string, optional; logged with consent |

- **Success `data`:** absent in mock (`message`: `"OTP sent to your email.
  (demo mode: use 1234)"`).
- **Errors:** `422 VALIDATION_FAILED` (field errors, first message only);
  `409 CONFLICT` (`"This email is already registered. Please sign in."`);
  `503 REGISTRATION_LEGAL_PENDING` (live mode + `LEGAL_PAGES_FINAL=false`);
  `502 PROVIDER_UNAVAILABLE` / `504 PROVIDER_TIMEOUT` (live transport);
  `429 RATE_LIMITED`.
- **Notes:** Registration does not return a token. Verify OTP, then log in.
  Live provider request/response wording is in
  [`flybookingbd-auth.md`](flybookingbd-auth.md).

### `POST /api/auth/verify-otp`

- **Auth:** Public.
- **Purpose:** Confirm the signup OTP.
- **Body (`VerifyOtpRequest`, extra forbidden):** `email` (email, required),
  `otp` (string 4–6 digits, pattern `^[0-9]+$`), `purpose`
  (`signup`\|`login`\|`reset`, default `signup`; accepted but the mock uses
  email+otp only).
- **Success `data`:** `{ "verified": true, "email": "<lowercased email>" }`
  (Uddol adds these after a successful provider response). Message:
  `"OTP Verification successfull. Please check your mail for login
  information."`.
- **Errors:** `404 NOT_FOUND` (no pending registration for the email),
  `400 INVALID_OTP` (`"Invalid OTP. Please check the code and try again."`),
  `422 VALIDATION_FAILED`, `429 RATE_LIMITED` (per-IP/email limit or OTP
  attempt guard exhausted), `502`/`504` in live mode.
- **Notes:** Mock OTP is `1234`; pending records expire after 300 s. Wrong
  attempts accumulate per email (max 5 within 900 s across resends).

### `POST /api/auth/login`

- **Auth:** Public.
- **Purpose:** Email/password login; returns bearer + refresh tokens.
- **Body (`LoginRequest`, extra forbidden):** `email` (email, required),
  `password` (string 1–128, required), `remember` (boolean, default `false`;
  forwarded upstream in live mode).
- **Success `data`:**

```json
{
  "access_token": "demo_…redacted…",
  "token_type": "bearer",
  "expires_at": "2026-12-30T20:45:11.476809Z",
  "refresh_token": "demo_refresh_…redacted…",
  "user": {
    "email": "docs.walkthrough+1798659911@example.com",
    "title": "MR",
    "firstName": "Sample",
    "lastName": "Traveler",
    "companyName": "Sample Travels",
    "mobile": "1712345678",
    "accountType": "agency",
    "address": "DHAKA-1212",
    "createdAt": "2026-12-30T19:45:11.469712Z"
  }
}
```

- **Errors:** `401 AUTH_INVALID` (`"Invalid email or password."`),
  `422 VALIDATION_FAILED`, `429 RATE_LIMITED`, `501 CAPABILITY_UNAVAILABLE`
  (live without `FLYBOOKING_LOGIN_PATH`), `502`/`504` (live transport).
- **Notes:** When mock `MOCK_LOGIN_OTP=true`, login instead returns
  `data.challenge = {challengeId, type: "otp", expiresAt, note}` and no token;
  continue at `POST /api/auth/login/verify-otp`.

### `POST /api/auth/forgot-password`

- **Auth:** Public.
- **Purpose:** Request a password-reset link/token.
- **Body (`ForgotPasswordRequest`, extra forbidden):** `email` (email,
  required).
- **Success `data`:** mock: `{ "resetToken": "demo_reset_…redacted…",
  "expiresAt": "…Z" }` when the account exists, `{}` when it does not.
  Message: `"If an account exists for this email, a password reset link has
  been sent. Check your inbox."`.
- **Errors:** `422 VALIDATION_FAILED`, `429 RATE_LIMITED`,
  `501 CAPABILITY_UNAVAILABLE` (live, `FLYBOOKING_FORGOT_PATH` empty),
  `502 PROVIDER_UNAVAILABLE` / `504 PROVIDER_TIMEOUT` (live transport).
- **Notes:** The message is deliberately identical for known and unknown
  addresses; only the mock leaks a token in `data` for local testing.

### `POST /api/auth/register/individual`

- **Auth:** Public. **Mock only.**
- **Purpose:** Individual (non-agency) registration.
- **Body (`IndividualRegisterRequest`, extra forbidden):** `firstName` 1–80,
  `lastName` 1–80, `email`, `mobile` (10 digits pattern), `password` 8–128,
  optional `termsAccepted`/`termsVersion`.
- **Success `data`:** `{ "email": "<lowercased email>", "otpRequired": true }`.
  Message includes the demo OTP hint.
- **Errors:** `422 VALIDATION_FAILED`, `409 CONFLICT` (email exists),
  `501 CAPABILITY_UNAVAILABLE` (live mode), `429 RATE_LIMITED`.
- **Notes:** Uses the same OTP verify endpoint and demo OTP `1234`.

### `POST /api/auth/otp/resend`

- **Auth:** Public. **Mock only.**
- **Purpose:** Resend the signup OTP.
- **Body (`OtpResendRequest`, extra forbidden):** `email`, `purpose`
  (`signup`\|`login`\|`reset`, default `signup`).
- **Success `data`:** `{ "sentAt": "2026-12-30T19:47:41.010936Z",
  "retryAfter": 60 }`.
- **Errors:** `422 VALIDATION_FAILED`, `429 RATE_LIMITED` (IP 10/hour, email
  3/hour), `501 CAPABILITY_UNAVAILABLE` (live).
- **Notes:** Always reports generic success; a new OTP is issued only when a
  pending signup exists.

### `POST /api/auth/login/verify-otp`

- **Auth:** Public. **Mock only.**
- **Purpose:** Complete a login-OTP challenge when `MOCK_LOGIN_OTP=true`.
- **Body (`LoginOtpVerifyRequest`, extra forbidden):** `challengeId` (1–256,
  required), `otp` (4–6 digits, pattern `^[0-9]{4,6}$`), `rememberDevice`
  (boolean, default `false`).
- **Success `data`:** the same session object as login
  (`access_token`, `token_type`, `expires_at`, `refresh_token`, `user`).
- **Errors:** `401 AUTH_INVALID` (`"Invalid or expired verification challenge.
  Please sign in again."`), `400 INVALID_OTP`, `422 VALIDATION_FAILED`,
  `501 CAPABILITY_UNAVAILABLE` (live).
- **Notes:** Challenges expire after 300 s.

### `POST /api/auth/social/{provider}`

- **Auth:** Public. **Mock only.**
- **Path:** `provider` (string) — `google`, `facebook`, `apple`; any other
  value is `404 NOT_FOUND` (`"Unsupported social provider."`).
- **Body (optional, `SocialAuthRequest`, extra forbidden):** `idToken` or
  `accessToken`, each string ≤ 4096; body may be omitted.
- **Success `data`:** session object (as login). The mock creates/uses
  `demo.<provider>@example.com` (`accountType: "individual"`); message
  `"Login successful."`.
- **Errors:** `404 NOT_FOUND` (unknown provider), `422 VALIDATION_FAILED`,
  `501 CAPABILITY_UNAVAILABLE` (live), `429 RATE_LIMITED`.

### `POST /api/auth/reset-password`

- **Auth:** Public.
- **Purpose:** Set a new password with a reset token.
- **Body (`ResetPasswordRequest`, extra forbidden):** `token` (1–256,
  required), `password` (8–128, required, non-blank, no control characters),
  `confirmPassword` (required, must equal `password`).
- **Success `data`:** `{}` with message `"Password reset successful."`.
- **Errors:** `400 INVALID_TOKEN` (`"Invalid or expired reset token. Please
  request a new link."`), `422 VALIDATION_FAILED` (including
  `"password: Passwords do not match."`), `501 CAPABILITY_UNAVAILABLE` (live
  without `FLYBOOKING_RESET_PATH`), `502`/`504` (live transport),
  `429 RATE_LIMITED`.
- **Notes:** A successful mock reset revokes the user's existing tokens.

### `GET /api/auth/session`

- **Auth:** Bearer.
- **Purpose:** Return the current user and token times.
- **Parameters:** none.
- **Success `data`:** `{ "user": { …profile… }, "expiresAt": "…Z",
  "issuedAt": "…Z" }`. `expiresAt`/`issuedAt` are present when the mock
  provider can resolve the token.
- **Errors:** `401 AUTH_REQUIRED`.
- **Notes:** Mock-only token validation; returns `401` in live mode.

### `POST /api/auth/logout`

- **Auth:** Bearer.
- **Purpose:** Revoke the current access token and the user's refresh tokens.
- **Parameters/body:** none.
- **Success `data`:** `{}`; message `"Logged out."`.
- **Errors:** `401 AUTH_REQUIRED`.
- **Notes:** After logout the same token gets `401` on `/api/auth/session`.

### `POST /api/auth/refresh`

- **Auth:** Public (the refresh token is the credential). **Mock only.**
- **Purpose:** Rotate the access/refresh token pair.
- **Body (`RefreshRequest`, extra forbidden):** `refreshToken` (1–1024,
  required).
- **Success `data`:** the session object (new `access_token`,
  `token_type`, `expires_at`, `refresh_token`, `user`); message
  `"Token refreshed."`.
- **Errors:** `401 AUTH_INVALID` (`"Invalid or expired refresh token."`),
  `422 VALIDATION_FAILED`, `501 CAPABILITY_UNAVAILABLE` (live),
  `429 RATE_LIMITED`.

---

## Catalog

### `GET /api/catalog/airports`

- **Auth:** Public. **Cache:** public.
- **Query:** `q` (string, ≤ 60, default `""`) — search code/city/name/country.
- **Success `data`:** `{ "airports": [Airport list item, …] }`.
- **Errors:** `422 VALIDATION_FAILED` (`q` over 60 chars).

### `GET /api/catalog/airlines`

- **Auth:** Public. **Cache:** public.
- **Parameters:** none.
- **Success `data`:** `{ "airlines": [{ "code": "BG", "name": "Biman
  Bangladesh Airlines", "color": "#1F6F4A" }, …] }` (20 airlines in the mock).
- **Errors:** none beyond transport.

### `GET /api/flights/search`

- **Auth:** Public. **Cache:** `no-store` (path starts `/api/flights/search`).
- **Purpose:** One-shot flight search; also creates a search session record
  internally (the response includes a `searchId`).
- **Query parameters:**

| Name | Type / default | Notes |
|---|---|---|
| `from`, `to`, `depart` | string, optional in schema | Required for one-way/round-trip; 3-letter IATA codes; `depart` `YYYY-MM-DD`. |
| `return` | string? | Return date; required for round-trip; must be absent for one-way. |
| `tripType` | `one_way` \| `round_trip` \| `multi_city`, default `one_way` | `multi_city` requires repeated `leg` params. |
| `adults` | string, default `"1"` | 1–9. |
| `children` | string, default `"0"` | 0–8. |
| `infants` | string, default `"0"` | 0–4; ≤ adults. |
| `cabin` | string, default `"economy"` | `economy`, `premium_economy`, `business`, `first`. |
| `fareType` | string, default `"regular"` | `regular`, `student`, `umrah`. |
| `preferredAirline` | string? | IATA code filter. |
| `sortBy` | string? | `cheapest` (default), `fastest`, `earliest`, `best`. |
| `page` | string, default `"1"` | ≥ 1. |
| `limit` | string, default `"20"` | 1–50. |
| `leg` | array of string? | Multi-city legs; repeated `leg=from,to,YYYY-MM-DD` tokens. |
| `airlines` | array of string? | IATA codes, comma-separated or repeated. |
| `stops` | array of string? | `0`, `1`, `2`. |
| `departWindow`, `arrivalWindow` | array of string? | `00-06`, `06-12`, `12-18`, `18-24`. |
| `priceMin`, `priceMax` | string? | non-negative numbers. |
| `refundable` | string? | `1`/`true`/`yes` or `0`/`false`/`no`. |
| `baggageMin` | string? | number. |
| `layover` | array of string? | `0-60`, `60-120`, `120+` (aliases `under60`, `0-1h`, `1-2h`, `2h+`, `over120`). |
| `aircraft` | array of string? | aircraft codes. |

- **Success `data`:** `SearchResult` (without `progress`/`criteria`).
- **Errors:** `422 VALIDATION_FAILED` — e.g. `"from is required."`,
  `"Origin and destination must be different airports."`, `"Departure date
  cannot be in the past."`, `"Departure date must be within the next 330
  days."`, `"Unsupported trip type. Choose one-way, round-trip or
  multi-city."`, `"limit must be between 1 and 50."`.
- **Notes:** All results are synthetic (`sampleData: true`).

### `GET /api/catalog/cities`

- **Auth:** Public. **Cache:** public.
- **Query:** `q` (string ≤ 60, default `""`), `country` (string ≤ 60, default
  `""`), `limit` (integer 1–100, default 50).
- **Success `data`:** `{ "cities": [City…], "total": <int> }` where a city is
  `{id, city, country, countryCode, airportCodes[], primaryCode, airportCount,
  isSelectable, isPopular, airports[Airport detail…]}`. Observed for `q=Dhak`:
  `id: "bd-dhaka"`, `primaryCode: "DAC"`, `airportCount: 1`.
- **Errors:** `422 VALIDATION_FAILED`.

### `GET /api/catalog/countries`

- **Auth:** Public. **Cache:** public.
- **Parameters:** none.
- **Success `data`:** `{ "countries": [{ "code": "BD", "name": "Bangladesh",
  "region": "South Asia", "airportCount": 8 }, …] }` (75 countries in mock).
- **Errors:** none.

### `GET /api/catalog/airports/snapshot`

- **Auth:** Public. **Cache:** public, plus `ETag`, `Vary: Accept-Encoding`,
  optional gzip, `304` on `If-None-Match`.
- **Query:** `since` (string ≤ 40, default `""`) — current version
  (`2026-12-30.1`), date (`2026-12-30`) or `updatedAt`
  (`2026-12-30T00:00:00Z`) yields an empty `airports` array.
- **Success `data`:** `{ "version": "2026-12-30.1", "updatedAt":
  "2026-12-30T00:00:00Z", "airports": [Airport detail, …] }` (255 airports).
- **Errors:** `422 VALIDATION_FAILED`. A matching `If-None-Match` returns
  `304` with no body.
- **Notes:** Route is registered before `/airports/{code}` so `snapshot` is not
  parsed as an airport code.

### `GET /api/catalog/airports/{code}`

- **Auth:** Public. **Cache:** public.
- **Path:** `code` — exactly 3 characters.
- **Success `data`:** `Airport detail`.
- **Errors:** `404 NOT_FOUND` (`"Airport not found."`), `422 VALIDATION_FAILED`
  (code length ≠ 3).

### `GET /api/catalog/geo/countries`

- **Auth:** Public. **Cache:** public.
- **Query:** `q` (string ≤ 60, default `""`).
- **Success `data`:** `{ "countries": [{ "code": "BD", "name": "Bangladesh",
  "iso3": "BGD", "dialCode": "+880" }, …] }`.
- **Errors:** `422 VALIDATION_FAILED`.

### `GET /api/catalog/geo/cities`

- **Auth:** Public. **Cache:** public.
- **Query:** `countryCode` (string matching `^([A-Za-z]{2})?$`, default `BD`),
  `q` (string ≤ 60, default `""`).
- **Success `data`:** `{ "cities": [{ "id": "bd-dhaka", "name": "DHAKA",
  "countryCode": "BD" }, …] }`.
- **Errors:** `422 VALIDATION_FAILED`.

---

## Flights: search sessions, fares, rules, revalidate, calendar

### `POST /api/flights/search/sessions`

- **Auth:** Public. **Cache:** `no-store`. **Rate limit:** POST 30 / 10 min per
  IP.
- **Body:** free-form JSON object (the OpenAPI schema is `{}` — no named
  request model). Accepted keys are the search criteria read by
  `normalize_criteria`:

| Key | Type | Notes |
|---|---|---|
| `tripType` | `one_way` \| `round_trip` \| `multi_city` | default `one_way`. Also accepts `trip_type`/`type`. |
| `from`, `to`, `depart` | string | Required unless `legs` is given; IATA codes; `depart` `YYYY-MM-DD`. Aliases `origin`/`destination`; `departDate`/`departureDate`. |
| `return`, `returnDate`, `return_date` | string? | Required for round-trip; must be absent for one-way. |
| `adults`, `children`, `infants` | int/string | 1–9 / 0–8 / 0–4; total ≤ 9; infants ≤ adults. |
| `cabin` | string | `economy` (default), `premium_economy`, `business`, `first`. |
| `fareType`, `fare_type` | string | `regular` (default), `student`, `umrah`. |
| `preferredAirline` / `preferred_airline` | string? | Optional carrier filter. |
| `currency` | string | default `BDT`. |
| `legs` | array of `{from, to, depart}` | For `multi_city` (2–3 legs), or as a single-leg alternative. |

- **Success `data`:**

```json
{
  "searchId": "33e562e41e5e44bf96f3370acf4c3757",
  "status": "complete",
  "progress": 100,
  "expiresAt": "2026-12-30T20:00:19Z",
  "criteria": { "tripType": "round_trip", "legs": [], "from": "DAC", "to": "DXB",
                "depart": "2027-01-20", "return": "2027-01-27", "returnDate": "2027-01-27",
                "adults": 1, "children": 0, "infants": 0, "cabin": "economy",
                "fareType": "regular", "preferredAirline": null, "currency": "BDT" }
}
```

- **Errors:** `422 VALIDATION_FAILED` (all `SearchError` messages are returned
  as `message`), `429 RATE_LIMITED`.
- **Notes:** `searchId` is a 32-hex UUID; sessions expire after 900 s. The
  full result is fetched with `GET .../sessions/{search_id}`.

### `GET /api/flights/search/sessions/{search_id}`

- **Auth:** Public. **Cache:** `no-store`. **Rate limit:** GET 120 / 10 min.
- **Purpose:** Paged, filtered, sorted results for a search session.
- **Path:** `search_id`.
- **Query:**

| Name | Type / default | Notes |
|---|---|---|
| `page` | string, default `"1"` | ≥ 1. |
| `limit` | string, default `"20"` | 1–50. |
| `sortBy` | string? | `cheapest` (default), `fastest`, `earliest`, `best`. |
| `airlines` | array of string? | IATA codes. |
| `stops` | array of string? | 0, 1, 2. |
| `departWindow`, `arrivalWindow` | array of string? | `00-06`, `06-12`, `12-18`, `18-24`. |
| `priceMin`, `priceMax` | string? | non-negative. |
| `refundable` | string? | `1`/`true`/`yes` or `0`/`false`/`no`. |
| `baggageMin` | string? | number. |
| `layover` | array of string? | `0-60`, `60-120`, `120+`. |
| `aircraft` | array of string? | aircraft codes. |

- **Success `data`:** `SearchResult` plus `progress: 100` and `criteria`.
  `itineraries` is the paged/sorted list; `return_itineraries` is filtered and
  sorted but not paged; `filters` covers the whole result set.
- **Errors:** `404 NOT_FOUND` (`"Search session not found."`),
  `410 SEARCH_EXPIRED` (`"Search session has expired."` for a known-but-swept
  id), `422 VALIDATION_FAILED` (invalid filter/sort/page/limit),
  `429 RATE_LIMITED`.
- **Notes:** Session TTL 900 s.

### `DELETE /api/flights/search/sessions/{search_id}`

- **Auth:** Public. **Cache:** `no-store`.
- **Purpose:** Discard a search session.
- **Success `data`:** `{}`.
- **Errors:** `404 NOT_FOUND`, `410 SEARCH_EXPIRED`.
- **Notes:** After deletion the id returns `404 NOT_FOUND`.

### `GET /api/flights/search/sessions/{search_id}/itineraries/{itinerary_id}/fares`

- **Auth:** Public. **Cache:** `no-store`. **Rate limit:** GET 120 / 10 min.
- **Purpose:** All fare families for one itinerary.
- **Success `data`:** `{ "itineraryId": "bs620-DACDXB2",
  "fareFamilies": [FareFamily…], "expiresAt": "…Z" }`. Mock itineraries carry
  four families (Saver, Smart, Flex, Premium Flex) with different baggage,
  refundability and change rules.
- **Errors:** `404 NOT_FOUND` (`"Search session not found."` or
  `"Itinerary not found."`), `410 SEARCH_EXPIRED`.

### `GET /api/flights/search/sessions/{search_id}/fares/{fare_id}/rules`

- **Auth:** Public. **Cache:** `no-store`. **Rate limit:** GET 120 / 10 min.
- **Purpose:** Fare rules, baggage allowance, penalties and price breakdown.
- **Success `data`:** observed keys:

```json
{
  "fareId": "bs620-DACDXB2-saver",
  "itineraryId": "bs620-DACDXB2",
  "fareBasis": "Q1EREG",
  "bookingCode": "Q",
  "cabin": "economy",
  "refundable": false,
  "changeable": false,
  "baggage": [{ "segmentIndex": 0, "paxType": "ADT", "carryOnKg": 7, "checkedKg": 30, "pieces": 1 }],
  "penalties": [{ "paxType": "ADT", "type": "cancel", "beforeDeparture": null, "noShow": null, "currency": "BDT" }],
  "breakdown": [{ "paxType": "ADT", "base": 42280, "tax": 7460, "total": 49740, "count": 1 }],
  "source": "mock",
  "expiresAt": "2026-12-30T20:00:19Z"
}
```

- **Errors:** `404 NOT_FOUND` (`"Fare not found."`), `410 SEARCH_EXPIRED`.
- **Notes:** `baggage` has one entry per segment × `ADT`/`CHD`/`INF`;
  `penalties` has `cancel` and `change` per pax type. `source` is `"mock"`.

### `POST /api/flights/search/sessions/{search_id}/fares/{fare_id}/revalidate`

- **Auth:** Public. **Cache:** `no-store`. **Rate limit:** POST 120 / 10 min.
- **Purpose:** Re-check a fare's price before booking.
- **Body (optional, free-form):** `{ "expectedTotal": { "amount": 49740, "currency": "BDT" } }`
  or `{ "expectedTotal": 49740 }`. A non-matching expected value does not
  fail the request; it returns `changed: true`.
- **Success `data`:** `{ "fareId", "price": Money, "totalPrice": Money,
  "changed": <bool>, "expiresAt": "…Z" }`.
- **Errors:** `404 NOT_FOUND` (`"Fare not found."`), `410 SEARCH_EXPIRED`.
- **Notes:** Observed with a deliberately wrong expected total:
  `"changed": true` while `price`/`totalPrice` remained unchanged.

### `GET /api/flights/calendar`

- **Auth:** Public. **Cache:** public. **Rate limit:** GET 60 / 10 min.
- **Purpose:** Cheapest available total per day over a date window.
- **Query (required):** `from`, `to` (IATA), `departStart`, `departEnd`
  (`YYYY-MM-DD`). Optional: `tripType` (default `one_way`; `round_trip` or
  `one_way` only), `returnNights` (default `"3"`, 0–60 for round trips),
  `adults` `"1"`, `children` `"0"`, `infants` `"0"`, `cabin` `"economy"`,
  `fareType` `"regular"`.
- **Success `data`:**

```json
{
  "from": "DAC", "to": "DXB", "currency": "BDT",
  "days": [
    { "date": "2027-01-20", "minTotal": 97680, "available": true },
    { "date": "2027-01-21", "minTotal": 98790, "available": true }
  ],
  "sampleData": true
}
```

- **Errors:** `422 VALIDATION_FAILED` — e.g. `"departEnd cannot be before
  departStart."`, `"Calendar window cannot exceed 62 days."`, `"Departure
  date cannot be in the past."`, `"Unsupported trip type. Choose one-way or
  round-trip."`, `"Return nights must be between 0 and 60."`.
- **Notes:** For round trips `minTotal` is outbound + return for the same
  departure date.

---

## Bookings

All booking routes require a **Bearer** token (mock only) and are scoped to
the authenticated user's email. Another user's booking id is reported as
`404 NOT_FOUND` (no ownership leak). The booking hold is 30 minutes.

### `GET /api/bookings`

- **Auth:** Bearer. **Cache:** `no-store`.
- **Purpose:** List the caller's bookings (newest-first as stored).
- **Parameters:** none.
- **Success `data`:** `{ "bookings": [BookingSummary…], "total": <int> }`.
- **Errors:** `401 AUTH_REQUIRED`.

### `POST /api/bookings`

- **Auth:** Bearer. **Cache:** `no-store`. **Rate limit:** POST 20 / hour.
- **Purpose:** Create a booking draft from a search session.
- **Body (`BookingCreateRequest`, extra ignored):**

| Field | Type / rules | Notes |
|---|---|---|
| `searchId` | string 1–128, required | Must be a live session. |
| `itineraryId` | string ≤ 128? | Required unless `legs[0]` is supplied. |
| `fareId` | string ≤ 128? | Defaults to the itinerary's current fare when omitted. |
| `returnItineraryId` | string ≤ 128? | Return leg for round trips. |
| `returnFareId` | string ≤ 128? | Requires `returnItineraryId`. |
| `legs` | array of `BookingLeg` | `BookingLeg`: `legIndex` 0–10 (default 0), `itineraryId` 1–128 (required), `fareId` ≤ 128? More than one leg → 422 `"Multi-city booking is not supported yet."`. |
| `passengers` | array of `PassengerIn`, max 9 | Optional; if given must match the search counts. |
| `contact` | object? | Free-form contact object; `email` is validated if present. |
| `addOns` | array of string, max 40 | Add-on codes applied at creation. |
| `idempotencyKey` | string ≤ 128? | Replays the same booking for the same user/key. |

`PassengerIn` (extra fields allowed): `type` `adult`\|`child`\|`infant`;
`title` `MR`\|`MRS`\|`MS`\|`DR`; `firstName`/`lastName` 1–80;
`gender` `M`\|`F`\|`O`\|`X`?; `dateOfBirth` `YYYY-MM-DD`; `nationality`
2-letter uppercase (default `BD`); `mobile` ≤ 24?; `passport` object?;
`frequentFlyer` object or string?; `meal` ≤ 80?; `wheelchair` boolean?;
`seatPreference` ≤ 16?.

- **Success `data`:** `Booking` with `status: "DRAFT"`.
  `price.base` sums outbound + return fares; `price.tax` is 0 in the observed
  mock (`base` already includes the sampled fare).
- **Errors:** `401 AUTH_REQUIRED`; `404 NOT_FOUND` (`"Itinerary not found in
  this search."`); `410 SEARCH_EXPIRED` (`"This search has expired. Please
  search again."` — also used when the session id is unknown to the booking
  layer); `422 VALIDATION_FAILED` (missing itinerary, multi-city, passenger
  count/type mismatch, unknown fare/add-on, bad contact email).
- **Notes:** If `passengers` is omitted at creation, add them with
  `POST /api/bookings/{id}/passengers` before payment. The hold expires after
  30 minutes.

### `GET /api/bookings/{booking_id}`

- **Auth:** Bearer.
- **Success `data`:** `Booking` (includes `payment`/`confirmation` after
  payment).
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND` (`"Booking not found."`).

### `PATCH /api/bookings/{booking_id}`

- **Auth:** Bearer. **Rate limit:** PATCH 120 / hour.
- **Purpose:** Update contact, fare or add-ons on an active booking.
- **Body (`BookingPatchRequest`, extra ignored):** `contact` (object?),
  `fareId` (string ≤ 128?), `addOns` (array of string, max 40?).
- **Success `data`:** updated `Booking`; changing `fareId` re-prices the
  itinerary snapshot; changing `addOns` re-prices.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND`, `409 CONFLICT` (`"This
  booking can no longer be changed."` for non-active status), `410
  HOLD_EXPIRED`, `422 VALIDATION_FAILED` (unknown fare/add-on, bad contact).
- **Notes:** Only `DRAFT` and `AWAITING_PAYMENT` are mutable.

### `POST /api/bookings/{booking_id}/passengers`

- **Auth:** Bearer. **Rate limit:** POST 120 / hour.
- **Purpose:** Replace the passenger list.
- **Body (`PassengersRequest`, extra ignored):** `passengers` — array of
  `PassengerIn`, max 9, required.
- **Success `data`:** `{ "passengers": [PassengerIn…], "price": {base, tax,
  addOns, fees, discount, total, currency} }`.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND`, `409 CONFLICT`, `410
  HOLD_EXPIRED`, `422 VALIDATION_FAILED` (`"Passenger count must match the
  search (1 traveller)."`, `"Passenger types must match the search (1 adult,
  0 children, 0 infants)."`).
- **Notes:** Counts must match the search criteria exactly.

### `GET /api/bookings/{booking_id}/add-ons`

- **Auth:** Bearer.
- **Purpose:** List available add-ons and prices.
- **Success `data`:** `{ "items": [AddOn…], "currency": "BDT" }` — the mock
  catalogue is `extra_baggage` 1200, `meal` 450, `seat` 350, `insurance` 700.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND`.

### `PUT /api/bookings/{booking_id}/add-ons`

- **Auth:** Bearer. **Rate limit:** PUT 120 / hour.
- **Purpose:** Replace the booking's add-ons.
- **Body (`AddOnsPutRequest`, extra ignored):** `selections` — array of
  `{ "code": string 1–64, "passengerIndex": int 0–8? }`, max 40, default `[]`.
- **Success `data`:** `{ "addOns": [AddOn…], "price": {…} }`. Observed total
  with all four add-ons: `base 97680`, `addOns 2700`, `total 100380`.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND`, `409 CONFLICT`, `410
  HOLD_EXPIRED`, `422 VALIDATION_FAILED` (`"Unknown add-on code: x."`,
  `"passengerIndex is out of range for the passenger list."`).
- **Notes:** Duplicate `(code, passengerIndex)` pairs are de-duplicated.

### `POST /api/bookings/{booking_id}/payment`

- **Auth:** Bearer. **Rate limit:** POST 10 / hour.
- **Purpose:** Pay for a draft booking.
- **Body (`PaymentRequest`, extra ignored):** `method` — `card`, `bkash`,
  `nagad`, `rocket`, `bank` or `emi` (required).
- **Success `data`:** `{ "payment": Payment, "booking": Booking }`. The booking
  becomes `CONFIRMED` and gains `payment` and `confirmation` (`pnr`,
  `invoice`, `itinerary`, `passengers`, `baggage`).
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND`, `409 CONFLICT` (`"This
  booking is already confirmed."` / `"This booking can no longer be paid."`),
  `410 HOLD_EXPIRED`, `422 VALIDATION_FAILED` (bad method).
- **Notes:** Mock payment is always approved (`status: "PAID"`); no card data
  is accepted or stored.

### `GET /api/bookings/{booking_id}/payment`

- **Auth:** Bearer.
- **Success `data`:** `Payment`.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND` (`"Booking not found."` or
  `"No payment has been initiated for this booking."`).

### `POST /api/bookings/{booking_id}/cancel`

- **Auth:** Bearer. **Rate limit:** POST 120 / hour.
- **Purpose:** Cancel an active booking.
- **Body (optional, `CancelRequest`, extra ignored):** `reason` (string ≤ 240).
- **Success `data`:** `Booking` with `status: "CANCELLED"` and
  `cancellation: { "reason": <string|null>, "cancelledAt": "<iso>" }`.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND`, `409 CONFLICT` (`"This
  booking can no longer be cancelled."`), `410 HOLD_EXPIRED`.
- **Notes:** A confirmed booking cannot be cancelled through this endpoint
  (no refund flow in the mock).

### `GET /api/bookings/{booking_id}/confirmation`

- **Auth:** Bearer.
- **Success `data`:** `Confirmation`.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND`, `409 NOT_CONFIRMED`
  (`"Confirmation is available once the booking is paid."`).

---

## Account

All account routes require a **Bearer** token (mock only). The mock profile is
the user record created at signup (or by social login).

### `GET /api/account`

- **Auth:** Bearer. **Cache:** `no-store`.
- **Purpose:** Current account profile.
- **Success `data`:**

```json
{
  "user": {
    "email": "docs.walkthrough+1798659911@example.com",
    "title": "MR",
    "firstName": "Sample",
    "lastName": "Traveler",
    "companyName": "Sample Travels",
    "accountType": "agency"
  },
  "mobile": "1712345678",
  "address": "DHAKA-1212",
  "createdAt": "2026-12-30T19:45:11.469712Z"
}
```

Optional top-level keys when present on the profile: `phone` (if set),
`geo` (object), `agency` (object). `user` contains the identity fields only
(`mobile`/`phone`/`address`/`geo`/`agency`/`createdAt` are lifted out of
`user`). `accountType` is `"agency"` or `"individual"`.
- **Errors:** `401 AUTH_REQUIRED`.

### `PATCH /api/account`

- **Auth:** Bearer.
- **Purpose:** Update profile fields.
- **Body (optional, `AccountUpdateRequest`, extra forbidden):** `title`
  (`MR`\|`MRS`\|`MS`\|`DR`|null), `firstName` (1–80|null), `lastName`
  (1–80|null), `companyName` (1–160|null), `address` (≤ 240|null), `phone`
  (≤ 24|null). Omitted fields are unchanged; sending an empty object returns
  the current profile.
- **Success `data`:** same shape as `GET /api/account`.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND` (`"Account not found."`),
  `422 VALIDATION_FAILED`.
- **Notes:** Mock `update_user` accepts these fields; `phone` is stored as
  supplied.

### `GET /api/account/bookings`

- **Auth:** Bearer. **Cache:** `no-store`.
- **Purpose:** The caller's bookings in a compact account view.
- **Success `data`:**

```json
{
  "bookings": [
    {
      "bookingId": "bkg_d155bc9d4c79892e",
      "pnr": "UDJ0JJZ1",
      "status": "CONFIRMED",
      "route": { "from": "DAC", "to": "DXB" },
      "departAt": "2027-01-20T17:41:00",
      "airline": { "code": "BS", "name": "US-Bangla Airlines" },
      "total": { "amount": 100380, "currency": "BDT" },
      "createdAt": "2026-12-30T19:45:29.710924+00:00"
    }
  ],
  "total": 1
}
```

- **Errors:** `401 AUTH_REQUIRED`.

### `GET /api/account/travellers`

- **Auth:** Bearer.
- **Purpose:** List saved travellers for the account.
- **Success `data`:** `{ "travellers": [Traveller…] }`; a traveller is
  `{travellerId, type, title, firstName, lastName, gender?, dateOfBirth,
  nationality?, mobile?, createdAt}`.
- **Errors:** `401 AUTH_REQUIRED`.

### `POST /api/account/travellers`

- **Auth:** Bearer.
- **Purpose:** Save a traveller.
- **Body (`TravellerCreateRequest`, extra ignored):** `type`
  (`adult`\|`child`\|`infant`, required), `title` (`MR`\|`MRS`\|`MS`\|`DR`,
  required), `firstName` 1–80, `lastName` 1–80, `gender`
  (`M`\|`F`\|`O`\|`X`?, optional), `dateOfBirth` `YYYY-MM-DD` (required),
  `nationality` ≤ 56?, `mobile` ≤ 24?.
- **Success `data`:** the saved traveller, including `travellerId`
  (`trv_<16 hex>`) and `createdAt`.
- **Errors:** `401 AUTH_REQUIRED`, `422 VALIDATION_FAILED`.
- **Notes:** Capped at 50 travellers per user.

### `DELETE /api/account/travellers/{traveller_id}`

- **Auth:** Bearer.
- **Path:** `traveller_id`.
- **Success `data`:** `{}`.
- **Errors:** `401 AUTH_REQUIRED`, `404 NOT_FOUND` (`"Traveller not found."`).

---

## Content

Uddol-owned merchandising content; available in both modes, public-cacheable.

### `GET /api/content/home`

- **Auth:** Public. **Cache:** public.
- **Parameters:** none.
- **Success `data`:** observed keys:

| Key | Shape |
|---|---|
| `version` | `"2026-12-30.1"` |
| `generatedAt` | ISO timestamp |
| `banners` | `[{id, imageUrl, targetUrl, alt, placement}]` |
| `offers` | `[Offer…]` (see offers below) |
| `destinations` | `[{code, city, country, line, from, fromPrice, currency, tone, href}]` |
| `topAirlines` | `[{code, name, color}]` |
| `hotDeals` | `[{id, title, body, cta, sampleData}]` |
| `trust` | `{licences: [], paymentMethods: ["Visa", "Mastercard", "bKash", "Nagad", "Rocket", "Bank transfer", "EMI"]}` |
| `sampleData` | `true` |

- **Errors:** none beyond transport.

### `GET /api/content/offers`

- **Auth:** Public. **Cache:** public.
- **Query:** `type` (optional, pattern `^(|flight|hotel|tour|visa|bank)$`),
  `page` (integer 1–1000, default 1), `limit` (integer 1–100, default 20).
- **Success `data`:** `{ "offers": [Offer…], "total": <int>, "page": <int>,
  "limit": <int>, "sampleData": true }` where an `Offer` is
  `{id, slug, type, title, body, promoCode, validFrom, validUntil, cta:
  {label, href}, terms, sampleData: true}`.
- **Errors:** `422 VALIDATION_FAILED` (bad `type`, page or limit).

---

## Hotels

Sample stays inventory; available in both modes, public-cacheable.

### `GET /api/hotels`

- **Auth:** Public. **Cache:** public.
- **Query:** `city` (≤ 80, default `""`), `checkIn` (≤ 32, default `""`),
  `checkOut` (≤ 32, default `""`), `guests` (≤ 8, default `""`; 1–20 when
  provided), `page` (default `"1"`), `limit` (default `"20"`, 1–100), `sort`
  (default `"rating"`, ≤ 16).
- **Success `data`:** `{items, total, page, limit, currency, sampleData}`;
  observed hotel item keys: `id`, `kind` (`"hotel"`), `title`, `city`,
  `country`, `rating`, `priceFrom: Money`, `imageUrl` (nullable), `href`,
  `tags[]`, `nights` (3 when dates were supplied).
- **Errors:** `422 VALIDATION_FAILED` — e.g. `"checkOut must be after
  checkIn."`, `"guests must be between 1 and 20."`, `"limit must be between 1
  and 100."`.
- **Notes:** `nights` is computed from `checkIn`/`checkOut` when both are
  valid dates.

### `GET /api/hotels/{hotel_id}`

- **Auth:** Public. **Cache:** public.
- **Path:** `hotel_id` (sample id e.g. `hotel-sagar-nirmal-bay`).
- **Success `data`:** hotel detail — `id`, `kind`, `title`, `city`,
  `country`, `address`, `rating`, `reviewCount`, `amenities[]`, `description`,
  `policies: {checkIn, checkOut, cancellation}`, `rooms: [{id, name,
  description, maxGuests, price: Money, breakfastIncluded, refundable}]`,
  `sampleData: true`.
- **Errors:** `404 NOT_FOUND` (`"Hotel not found."`).

---

## Tours

Sample holiday/Umrah packages; available in both modes, public-cacheable.

### `GET /api/tours`

- **Auth:** Public. **Cache:** public.
- **Query:** `category` (≤ 24, default `""`; empty or `all` = no filter;
  `holiday` or `umrah` allowed), `country` (≤ 60, default `""`), `nights`
  (≤ 8, default `""`; 1–60 when provided), `page` (default `"1"`), `limit`
  (default `"20"`, 1–100), `sort` (default `"price"`).
- **Success `data`:** `{items, total, page, limit, currency, sampleData}`;
  observed tour item keys: `id`, `kind` (`"tour"`), `title`, `city`,
  `country`, `nights`, `rating`, `priceFrom`, `imageUrl`, `href`, `tags[]`.
- **Errors:** `422 VALIDATION_FAILED` (`"category must be holiday or umrah."`,
  `"nights must be between 1 and 60."`, pagination errors).
- **Notes:** Sample categories include `umrah` packages.

### `GET /api/tours/{tour_id}`

- **Auth:** Public. **Cache:** public.
- **Path:** `tour_id` (sample e.g. `umrah-economy-9n`).
- **Success `data`:** tour detail — `id`, `kind`, `title`, `category`,
  `country`, `city`, `nights`, `days`, `rating`, `reviewCount`,
  `priceFrom`, `description`, `tags[]`, `itinerary: [{day, title,
  description}]`, `inclusions[]`, `exclusions[]`, `departures: [{date, price,
  seatsLeft}]`, `sampleData: true`.
- **Errors:** `404 NOT_FOUND` (`"Tour package not found."`).

---

## Visa

Sample visa products and inquiry capture; available in both modes,
public-cacheable (GET) / public (POST).

### `POST /api/visa/inquiries`

- **Auth:** Public. **Cache:** `no-store`. **Rate limit:** POST 10 / hour.
- **Purpose:** Submit a visa inquiry (lead capture; no account required).
- **Body (`VisaInquiryRequest`, extra ignored):**

| Field | Type / rules |
|---|---|
| `visaId` | string 1–64, required, must match an existing product |
| `name` | string 1–120, required |
| `email` | email, required |
| `mobile` | string 7–24, required; BD numbers are normalised to `+8801XXXXXXXXX`; other `+`/digit numbers 7–15 accepted |
| `travelDate` | `YYYY-MM-DD`, optional |
| `travellers` | integer 1–20, default 1 |
| `message` | string ≤ 1000, default `""` |
| `consent` | boolean, required; must be `true` |

- **Success `data`:** `{ "inquiryId": "VINQ-20261230-0002",
  "receivedAt": "2026-12-30T19:46:17Z", "sampleData": true }`.
- **Errors:** `404 NOT_FOUND` (`"Visa product not found."`),
  `422 VALIDATION_FAILED` (e.g. `"consent: Consent is required to submit a
  visa inquiry."`, invalid mobile/email), `429 RATE_LIMITED`.

### `GET /api/visa`

- **Auth:** Public. **Cache:** public.
- **Query:** `country` (≤ 60, default `""`), `type` (≤ 40, default `""`),
  `page` (default `"1"`), `limit` (default `"20"`, 1–100), `sort` (default
  `"price"`).
- **Success `data`:** `{items, total, page, limit, currency, sampleData}`;
  observed visa item keys: `id`, `kind` (`"visa"`), `title`, `country`,
  `priceFrom`, `imageUrl`, `href`, `tags[]`.
- **Errors:** `422 VALIDATION_FAILED` (pagination).

### `GET /api/visa/{visa_id}`

- **Auth:** Public. **Cache:** public.
- **Path:** `visa_id` (sample e.g. `visa-sri-lanka-eta`).
- **Success `data`:** visa detail — `id`, `kind`, `title`, `country`,
  `countryCode`, `visaType`, `entryType`, `stayDays`, `validityDays`,
  `processingDays`, `price: Money`, `fees: {service, government}`,
  `requirements[]`, `steps[]`, `documents[]`, `sampleData: true`.
- **Errors:** `404 NOT_FOUND` (`"Visa product not found."`).

---

## Health and meta

### `GET /api/health`

- **Auth:** Public. **Cache:** `no-store`.
- **Success `data`:** `{ "mode": "mock" }` in non-production; `{}` in
  production.
- **Errors:** none intended.

### `GET /api/meta`

- **Auth:** Public. **Cache:** public.
- **Success `data`:** `{name, mode, loginAvailable, resetAvailable,
  capabilities{…}}`; see the capability table in
  [`README.md`](README.md#mock-vs-live-capability-matrix).

---

## Operation coverage

| Area | Tag(s) | Operations |
|---|---|---|
| Auth | `auth` | 12 |
| Catalog | `catalog` | 9 |
| Flights | `flights` | 7 |
| Bookings | `bookings` | 11 |
| Account | `account` | 6 |
| Content | `content` | 2 |
| Hotels / tours / visa | `verticals` | 7 (2 + 2 + 3) |
| Health & meta | (no tag) | 2 |
| **Total** | | **56** (49 paths) |
