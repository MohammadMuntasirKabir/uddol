# 16 — Canonical functional spec: auth + booking (consolidated)

Synthesis of wave-1 reports 02, 04, 05, 06, 07, 08, 09, 10 against Uddol's current auth/booking code and the supplied flybookingbd contract. Functional only: Uddol's design system, routes and copy stay as they are. No source edits; citations are `report:line` or `file:line`.

## Auth functional model across sites

| Capability | GoZayaan (02) | ShareTrip (04) | Firsttrip (05) | TakeoffBD (06) | FlyGhuri (08) | Flybookingbd contract | Uddol today |
|---|---|---|---|---|---|---|---|
| Account types | Consumer (overlay) | Consumer + agency bundle | Consumer | Consumer | **Individual** 6-field + **Business** 4-step wizard | Agency-shaped only (`docs/api/flybookingbd-auth.md:66-73`) | Agency only; Individual "Coming soon" (`signup-form.tsx:233,637-693`) |
| Signup fields | Not enumerated | Email, mobile (+880), password, confirm, referral (`04:65,69`) | Email*, mobile*, no password/name/terms (`05:34`) | Email*, mobile* → OTP → set password (`06:41`) | Individual: first, last, email+Verify, phone, password, confirm; Business adds company/IATA/currency/country/city/address/logo + NID/trade licence required, civil aviation/TIN/incorporation optional (`08:13-24`) | 16 fields: email, mobile, companyName, password, tradeLicence, civilAviationLicence, NID_Number, passport, division, district, zone, title, first, last, address, zip (`flybookingbd-auth.md:12-35`) | Same 16 + confirm + terms; 3 sections; fixed +880 (`signup-form.tsx:145-164`) |
| OTP timing | Not captured | **None visible**; email verification **link** ("Open Email", mailto). `/v1/otp-verify` is a mobile OTP component for phone/coupon, not signup (`04:67,70`) | Passwordless: email or mobile OTP at signin/signup (`05:31-34`) | OTP-first signup, then set password (`06:41`) | **Pre-account** 6-digit email OTP, 6 boxes, 2:00 resend; verification required before register (`08:26-28`) | **Post-register** 4-digit OTP to email (`flybookingbd-auth.md:41-57`; `08:72`) | Post-register 4-digit OTP; resend re-POSTs register (`signup-form.tsx:243,344,369-382`) |
| Password rules | Unknown | Unknown | Not set at signup (OTP-first) | "4-rule checklist" after OTP (`06:41`) | 8+, upper+lower+digit+special, only `@$!%*?&`; 12-char generator (`08:15`) | Unknown | 5 checks incl. any non-alphanumeric; 16-char generator (`signup-form.tsx:73-110`); backend only 8–128 + not blank/control (`schemas.py:31,71-78`) |
| Login methods | Email+password, Google, forgot (`02:29`) | Email+password; Google/Facebook/Apple in bundle (`04:64,69`) | Email **or** mobile, password **or** OTP; Google/Facebook/Apple (`05:30-33`) | Email/mobile, password or OTP; Google/Apple (`06:40`) | Email+password → **201 OTP 2FA** (`remember_device` 12h), Google (`08:30-32`) | **Not supplied**; Uddol has empty `flybooking_login_path` (`config.py:34`; `upstream.py:108-111`) | Email+password; mock only; `remember` dropped (`routers/auth.py:150`) |
| Forgot / reset | Forgot link | Email link → `/reset-password?token=` (`04:66,68`) | Absent (soft 404) (`05:33`) | Code exists; `/forget-password` shows "Invalid Url" (`06:42`) | Forgot → anti-enumeration "Check your inbox"; reset token page (`08:34-36`) | **Not supplied** | Forgot 501, no reset page (`routers/auth.py:166-171`) |
| Session | Not captured | Bearer in bundle; refresh/logout endpoints (`04:69`) | NextAuth session; protected routes 307 (`05:35`) | NextAuth session; `/profile/*` 307 (`06:37`) | `persist:auth` localStorage, Bearer, `GET /profile` validation, 401 clears, logout (`08:38-40`) | Token scheme **unknown** (`flybookingbd-auth.md:68-73`) | Local/session `uddol.session.v1`, no expiry/validation (`session.ts:127-161`) |
| Account area | Not enumerated | Not enumerated | Profile, my-bookings, support (`05:35`) | Profile, my-bookings, support (`06:37`) | `/reservations`, profile, loyalty, wallet (10:52) | None | Preview profile only; no bookings (`account-view.tsx:53-118`) |

Functional model: **(1) two identity classes** — agency (KYC + licences) vs individual (minimal identity); **(2) verification is a state** — pre-account (FlyGhuri) or post-register (flybookingbd; verify returns no token); **(3) login is a capability set** — password plus optional email/mobile OTP, 2FA, social, each exposed via meta; **(4) identity is proven server-side** — every gate uses a bearer/session check; Uddol's browser-local session is the outlier.

## Booking funnel functional model

| Stage | GoZayaan (02) | ShareTrip (04) | Firsttrip (05) / TakeoffBD (06) | FlyGhuri (07) |
|---|---|---|---|---|
| Auth gate timing | Select → `/flight/booking`; review shell renders but **no inputs, no Continue** until Sign In (`02:29`) | Direct `/flight-booking` renders 5-step shell + countdown behind non-dismissible sign-in card; **no guest, no close**; Select silently bounces when logged out (`04:58`) | Continue opens **new tab** `/flight-booking?flightId=…`; sign-in modal over blurred 4-step form (`05:26`; `06:35`) | Select opens login modal over results ("Please login to continue your booking"); no guest (`07:70-74`) |
| Step sequence | Review → Payment (`02:29`) | 5 steps: Booking Details → Add-On Services → Baggage Add-On → Seat Selection → Review & Payment (`04:58`) | 4 steps: Traveller Info → Add-ons → Payment Info → Preview (`05:26`; `06:35`) | `/booking?searchId&sequenceCode`; price → SSR → `/payment?token=` (bundle, `07:74`) |
| Traveller fields | Prefix, first/last, gender, DOB, nationality, FFP; intl adds passport country/number/expiry + photo upload; save-traveller (`02:29`) | givenName, surName, gender, DOB, nationality (default BD), profession, passport number/expiry/issue/place/copy (`04:60`) | Mr/Mrs/Ms, Given*, Surname*, DOB*, Nationality* (≈200), Postal Code*; frequent flyer optional (`05:26`; `06:35`) | Not observed behind login |
| Contact | Separate contact block: email + phone (`02:29`) | email, mobileNumber, localAddress (`04:60`) | +880 Mobile*, Email* prefilled; contact block (`06:35`) | Not observed |
| Add-ons | Insurance, Trip Add bundles, addon_ancillaries; `meal_request` default `NULL`, `wheelchair_request` bool; no seat map/paid seat/meal purchase in web bundle (`02:27`) | Travel Insurance, Refund Guard, Baggage Protection, COVID-19 Test; dedicated Baggage and Seat steps (start disabled) (`04:58,60`) | Add-ons step only; contents behind auth (`05:26`) | `get-ssr` implies SSR requests (`07:74`) |
| Payment methods | Cards, bKash/upay/Nagad/Tap/Rocket, net banking, card EMI, bank transfer, international, cash, bKash agent; session timer (`02:29`) | Payment gateway endpoint `/v1/payment/gateway` (bundle, `04:84`) | Payment Info step; rails not observed (`05:26`) | `/payment?token=` (bundle, `07:74`) |
| Hold timer | `search_ttl`/fare `expires_at` (`02:38-39,47`) | ~29:34 at gate; `timeRemaining` ≈1799 s (`04:58,79`) | 29:42–29:47 at gate (`05:26`; `06:35`) | ~20:00 at results; `expire_at` 20 min (`07:45`; `09:52`) |
| Price revalidation | `POST check_price {search,fares[]}` → `order_id`; booking → `/payment?id=invoice_id` (`02:29`) | `/api/v2/flight/revalidate` (bundle, `04:83`) | `SetUrlData`/`GetUrlData` state key; branded-fare lock (`05:51`; `06:53`) | `GET /flight/price/{searchId}/{sequenceCode}` (prior, `07:74`) |
| Confirmation | Payment page with invoice id; PNR/ticket not seen logged out | Not seen | Not seen | Not seen |

Functional model: a booking is a **server-held draft anchored to an opaque search/quote reference** (`searchId` + `sequenceCode`/`route`/`leg_hash`/`flightId`), created only after identity is established. Order: **gate → traveller(s) by pax type → contact → add-ons/ancillaries → revalidate price and lock → payment → confirmation (PNR)**. Every observed site gates before showing passenger inputs; none offers guest booking. Hold counts down from search (~20–30 min); price is re-quoted before payment with explicit "fare changed / search again" handling, and completion leaves via a payment reference (`invoice_id`, `token`, order id).

## Provider contract fit & blockers

| Capability | Provided flybookingbd | Verdict | Action |
|---|---|---|---|
| Agency registration | `POST /v1/register`, 16 fields (`flybookingbd-auth.md:12-35`) | **Supported** | Keep proxied as-is; fix validation drift only |
| Email OTP verify | `POST /v1/register/register_otp_verify {email,otp}` (`:41-57`) | **Supported** | Keep; do not expect token/user in response |
| Individual/consumer register | Absent; all 16 fields required | **Blocked** | New provider endpoint or documented optional fields; until then 501, not a 16-field fake individual |
| Password login | Absent | **Needs new provider endpoint** | Wire when path/body/token shape supplied; config hook exists (`config.py:34`) |
| OTP login / 2FA / social | Absent | **Needs new provider endpoints** | Do not enable UI from guesswork |
| Forgot / reset password | Absent | **Needs new provider endpoints** | Keep 501 with `resetAvailable=false` |
| Session validate / refresh / logout | Absent; token scheme unknown | **Needs new provider contract** | Until then mock-only; do not treat browser session as trusted |
| Email pre-verification | Absent (provider OTP is post-register) | **Blocked / needs new endpoint** | Cannot copy FlyGhuri pre-verify flow over this contract |
| Pre-register `email_verified_at` / uploads / IATA / geo ids | Absent; `extra="forbid"` (`schemas.py:26`) | **Blocked** | Not addable to `RegisterRequest`; uploads need provider support |
| Search / sessions / fare rules / calendar | Absent | **Needs new endpoints → mock** | Mock behind Uddol adapter; never proxy reference APIs (`09:60,85`) |
| Booking draft / travellers / contact / add-ons | Absent | **Needs new endpoints → mock** | Server-side draft + hold mocked |
| Price revalidation | Absent | **Needs new endpoint → mock** | Mock deterministic rule + change flag |
| Payment initiate/status | Absent | **Needs new endpoint / stay disabled** | Keep disabled or mock `paid`; never fake live payment |

Blockers: (1) only two provider routes exist, so login, reset, booking and payment are unbuildable against live; (2) `/v1/register` is agency-only and rejects blank company fields, so individual signup needs a provider change; (3) OTP is post-register, so pre-account email ownership cannot be proven; (4) contract drift: sample `mobile` `7488130556` fails Uddol's `^1[3-9]\d{8}$`, `title=DR` fails the enum, sample `zone=DHAKA` is absent under district DHAKA (`08:77`); (5) no auth scheme for later calls (`flybookingbd-auth.md:68-73`), so no provider-verified identity for gating; (6) verify only says to check mail for login information — credential/token delivery is undefined.

## Uddol gap list (P0–P3, file refs)

| Pri | Gap | Evidence | Required outcome |
|---|---|---|---|
| P0 | Live login not connected; live mode returns 501 | `config.py:34`; `upstream.py:108-111`; `routers/auth.py:144-163`; `10:106` | Provider login path/body/token contract; normalize token+user; surface 201/2FA distinctly |
| P0 | Booking is an ungated, disabled preview with no draft/booking/payment API | `booking-view.tsx:218-314`; `selection.ts:5-11`; `10:109` | Auth-gated draft anchored to search ref, traveller/contact/add-on schemas, revalidate, booking/payment stubs |
| P0 | Session is client-only with no expiry or server check | `session.ts:127-161`; `account-view.tsx:64-68` | Bearer token, `GET /api/auth/me` validation, 401 clears session, logout |
| P0 | Provider contract drift causes 422 on documented samples | `schemas.py:29,41,8`; `08:77`; `10:104` | Accept documented 10-digit mobile; add `DR`; geo dataset |
| P1 | Forgot disabled, no reset route/page | `routers/auth.py:166-171`; `main.py:371-374`; `04:101` | Provider reset contract, `/auth/reset-password?token=`, `resetAvailable` from config |
| P1 | Individual signup advertised but blocked | `signup-form.tsx:233,637-693`; `08:83` | Separate schema/endpoint gated 501 until provider supports it; do not weaken agency KYC |
| P1 | No OTP login, 2FA, social login | `login-form.tsx:69-97`; `schemas.py:101-111`; `08:74` | Capability flags in meta; schemas/endpoints only when provider paths exist |
| P1 | Terms consent never recorded | `signup-form.tsx:141,145-164,1079-1112`; `08:82` | Server-side consent record (version, timestamp, request id) not forwarded upstream |
| P1 | `remember` accepted then dropped; live flag fixed | `routers/auth.py:150`; `schemas.py:106`; `main.py:371-373` | Forward `rememberMe` if contract supports; derive login/reset flags from config |
| P2 | Funnel missing per-pax fields, contact block, add-ons, FFP | `booking-view.tsx:238-301`; `types.ts:32-48` | Add schemas below; keep one lead passenger only as pre-auth preview |
| P2 | Search lacks session/reference for booking, fare families, rules, hold | `routers/catalog.py:34-62`; `types.ts:32-48`; `02:63`; `04:108-112` | `search_id`/`sequence_code`, expiry, families/rules, hold |
| P2 | Password policies diverge UI/backend/FlyGhuri | `signup-form.tsx:73-83`; `schemas.py:31,71-78`; `08:73` | One documented policy in both layers; align generated length; decide symbol set |
| P2 | OTP UI fixed 4, backend accepts 4–6, resend re-registers | `signup-form.tsx:243,344,369-382`; `schemas.py:93` | Single OTP width; resend endpoint only if provider confirms safe resend |
| P3 | No 2FA remember-device, social, wallet/loyalty, traveller profiles | `10:81-82`; `08:85` | Deferred until provider/booking contracts exist |

## Proposed schemas/endpoints (FastAPI)

Auth (provider proxy preserved; new surfaces fail closed):

```python
# schemas.py — corrections to existing models
mobile: str = Field(pattern=r"^[0-9]{10}$")          # accepts 7488130556 + 17XXXXXXXX
title: Literal["MR", "MRS", "MS", "DR"]
otp: str = Field(pattern=r"^[0-9]{4,6}$")            # provider sample is 4

# new models
class IndividualRegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    first_name: str; last_name: str
    email: EmailStr; mobile: str
    password: str = Field(min_length=8, max_length=128)

class ResetPasswordRequest(BaseModel):
    token: str; password: str = Field(min_length=8, max_length=128)
    confirm_password: str

class LoginOtpVerifyRequest(BaseModel):
    email: EmailStr; otp: str; remember_device: bool = False

class AuthSession(BaseModel):
    access_token: str; token_type: str = "bearer"; user: AuthUser
```

- `POST /api/auth/register`, `/verify-otp`: keep proxying; add consent audit outside `to_upstream()`; optional `POST /api/auth/register/resend` returning 501 until provider confirms safe resend.
- `POST /api/auth/login`: proxy when `flybooking_login_path` set; normalize `{data:{access_token,user}}` and `{data:{token:{access,refresh},user}}`; return `AuthSession` or a distinct `otp_required: true` envelope for 201/2FA — never collapse the two.
- `POST /api/auth/login/otp/verify`, `POST /api/auth/otp/request`, `POST /api/auth/google`: new, 501 unless corresponding provider path configured.
- `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`: proxy when provider paths exist; anti-enumeration response on forgot; `resetAvailable` from config.
- `GET /api/auth/me` (Bearer): validates token against provider/mock; returns `AuthUser`. `POST /api/auth/logout`: revokes/clears. Protected dependency `CurrentUser`; 401 envelope drives login redirect with `returnTo`.
- `POST /api/auth/register/individual`: 501-gated; never maps onto the 16-field agency DTO.
- `GET /api/meta`: add `{loginAvailable, resetAvailable, bookingAvailable, signupModes:["agency"], otpLoginAvailable, socialProviders:[]}` derived from settings, not hardcoded (`main.py:362-375`).

Booking:

```python
class Passenger(BaseModel):
    pax_type: Literal["adult", "child", "infant"]
    title: Literal["MR", "MRS", "MS"]
    first_name: str; last_name: str
    gender: Literal["M", "F", "X"]
    date_of_birth: date
    nationality: str                      # ISO-3166 alpha-2
    passport: Passport | None = None      # number, issuing_country, expiry, issue_place, file_id
    frequent_flyer: FrequentFlyer | None = None
    meal_request: str | None = None
    wheelchair_request: bool = False

class Contact(BaseModel):
    email: EmailStr; phone_country_code: str = "+880"
    phone_number: str = Field(pattern=r"^[0-9]{10}$")

class BookingDraftCreate(BaseModel):
    search_id: str; sequence_code: str; fare_id: str
    brand_fare_id: str | None = None; currency: str = "BDT"

class BookingDraftPatch(BaseModel):
    passengers: list[Passenger] | None = None
    contact: Contact | None = None
    ancillaries: list[Ancillary] | None = None   # type, segment_ref, pax_index, product_id, qty, price
```

- `POST /api/flights/search/sessions` → `{search_id, expires_at, currency}`; `GET /api/flights/search/{search_id}`; `GET /api/flights/fare-rules/{search_id}/{sequence_code}`; `POST /api/flights/revalidate` → `{order_id, changed, delta, total, expires_at}`. Mock-backed until provider supplies equivalents.
- `POST /api/bookings/drafts` (auth) → `{draft_id, held_until, price_snapshot}`; `PATCH /api/bookings/drafts/{id}` (passengers/contact/ancillaries; idempotent); `POST /api/bookings/drafts/{id}/revalidate` → `order_id` + change flags; `POST /api/bookings` `{draft_id, idempotency_key}` → `{booking_id, pnr?, status:"pending_payment"|"held"}`; `POST /api/bookings/{id}/payment` → `{payment_id, method, status}` (mock `paid` or explicit 501/disabled); `GET /api/bookings`, `GET /api/bookings/{id}`, `GET /api/bookings/{id}/payment`.
- Enforce: 401 + `returnTo=/flights/book` before draft writes; stale hold → 410 "search again"; revalidate before booking; idempotency key per draft; never trust client payment status.
- Mock parity: extend `MockProvider` with drafts/bookings/payments, TTL sweeps, deterministic PNR and a price-change trigger; extend `catalog.py` with `search_id` and four fare families keyed by `sequence_code`. Keep `sampleData:true` until a live adapter exists.

## Sources & limits

Sources: reports `02-gozayaan-results-booking.md`, `04-sharetrip-results-booking-auth.md`, `05-firsttrip-full.md`, `06-takeoffbd-full.md`, `07-flyghuri-site-search.md`, `08-flyghuri-auth-deep.md`, `09-reference-network-apis.md`, `10-parity-baseline.md`; `docs/api/flybookingbd-auth.md`; Uddol `src/components/auth/*`, `src/lib/{api,session,selection,types}.ts`, `booking-view.tsx`, `account-view.tsx`, `backend/app/{schemas.py,routers/auth.py,routers/catalog.py,upstream.py,mock_provider.py,config.py,main.py}`.

Limits: reference recon was anonymous; post-login screens were never exercised, so those details are bundle/prior-derived or absent. GoZayaan's live pass was Cloudflare-blocked; FlyGhuri writes/2FA/reset were mocked. The provider contract has only register + OTP verify; login, reset, search, booking, payment, token scheme and individual eligibility are unanswered (`flybookingbd-auth.md:66-73`). No live requests or edits were used. Mobile regex, title set, zone vocabulary and OTP width need provider confirmation.
