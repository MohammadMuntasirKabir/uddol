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
