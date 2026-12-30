# 08 — FlyGhuri auth deep live re-engineering (signup, OTP, login 2FA, reset, session)

## Scope & method

Recon date **2026-12-30**, public pages only: `/auth/signup` (Individual, Business, `?refcode=RECONCODE`), `/auth/login`, `/auth/forgot-password`, `/auth/reset-password?token=recon-dummy-token`, `/auth/reset-password`, and `/` for session behaviour; 1440×900 plus one 390×844 login shot. Tooling: local Playwright (`playwright-core`, `/usr/sbin/chromium`, headless) in fresh contexts. Every `POST` to `api.flyghuri.com` was intercepted and mocked; only public `GET`s (`/country`, `/currency/rate`, `/city?country_id=14`) reached the live API. Only fake values were entered (`recon.probe@example.com`, `Recon@Pass1`, 1×1 PNGs); no account was created and no live write call was made. About 22 document loads, 15 JPEG shots, 7 JSON captures under `docs/reverse-engineering/08-flyghuri-auth/{scripts,data,shots}`. This re-verifies `docs/research/07-flyghuri-auth/report.md`; the live UI matches it.

## Functional spec (signup individual/business, OTP, login, 2FA, forgot/reset, session)

### Signup shell and account types

Segmented **Individual | Business** switch (plain buttons, no `role=tab`). Switching unmounts the other form: typed values and verified-email state are lost silently (confirmed first name cleared after Individual → Business → Individual). `?refcode=RECONCODE` preselects **Business**; earlier recon confirmed it flows into `agency.refcode`. No draft survives reload.

### Individual signup (6 fields)

**First Name**, **Last Name**, **Email Address** + inline **Verify**, **Phone** (flag/dial picker default **+880**, placeholder “10 digits”), **Create Password** (eye + **Auto Generate**), **Confirm Password**. No title, company, NID/passport, address/geo or terms; no `name`/`required`/`autocomplete`; form is `noValidate` with hand-written JS. Empty submit: “First name is required”, “Last name is required”, “Email is required”, “Phone number is required”, “Password is required”, “Please confirm your password”. Invalid: “Enter a valid email address”, “Password must be at least 8 characters”, “Passwords do not match”. Names reject characters outside letters/space/apostrophe/hyphen. Password hint: “Must be at least 8 characters with uppercase, lowercase, number & special character”; only `@$!%*?&` are accepted specials — `Recon#Pass1` was rejected. **Auto Generate** produced 12 characters with all four classes, filled both fields and made both `type=text`. **Verify** is disabled when empty; invalid email fails client-side with no request; valid fake email sends `POST /auth/send-email-verification {email}` and opens OTP. After verification the field shows a green **Verified** pill and is disabled. Submit → `POST /auth/register` (flat snake_case) → mocked success navigated to `/auth/login`.

### Business signup (4-step wizard)

Header: **User Information · Company Information · Upload Documents · Review**, numbered circles; required labels get ` *`. A separate component duplicates user-step validation.

- **Step 1 — User Information**: First Name*, Last Name*, Email Address* + Verify, Phone* (own dial picker, default +880), Create Password*, Confirm Password*. Same validation; unverified email blocks Continue with “Please verify your email address” (confirmed). Ids: `firstName`, `lastName`, `userEmail`, `password`, `confirmPassword`.
- **Step 2 — Company Information**: Agency Name* (only validated field: “Agency name is required”), Agency Email (optional; **no format check** — `not-an-email` passed into review and submit), agency phone (optional, own +880 picker), IATA Number (free text), **Currency** searchable select default **BDT** (BHD, INR, AED, USD, BDT), **Country** searchable select (197), **City** select disabled until Country (fetched `/city?country_id=14`; 12 BD options: Barisal, Chittagong, Comilla, Cox's Bazar, Dhaka, Ishurdi, Jessore, Rajshahi, Saidpur, Shamshernagar, Sylhet, Thakurgaon), Address, Agency Logo (optional upload).
- **Step 3 — Upload Documents**: five dropzones — **NID Copy***, **Trade License Copy*** required; **Civil Aviation Certificate**, **TIN Certificate**, **Incorporation Certificate** optional. All `accept="image/*,.pdf"`, click/drag; picking immediately sends multipart `POST /uploads/file` (`file`) and shows the filename. Empty Continue: “NID copy is required”, “Trade license copy is required”.
- **Step 4 — Review**: **USER INFORMATION / COMPANY INFORMATION / UPLOADED DOCUMENTS** cards with Edit links; empty values “—”; docs listed by filename. `Register Agency` opens **“Submit Agency Registration?”** (`Review Again` / `Yes, Submit`); mocked submit navigated to `/auth/login`.

### Email verification OTP (signup only, pre-account)

“Verify your email” / “We've sent a 6-digit code to {email}”; six boxes (`OTP digit N`, numeric inputMode, max length 6, auto-advance, paste spreads six digits, backspace/arrows), `Verify Email` disabled until six digits; resend starts “Resend in 02:00” and ticked to 01:57. Signup hides the “remember device” checkbox. Verify sends `POST /auth/verify-email-otp {email, otp}`; success (`data.email_verified_at`) closes the modal and shows **Verified**. Resend after 120 s re-calls send-verification (prior recon saw the link; we did not wait it out). Wrong-code handling is server-driven.

### Login and 2FA

Fields: Email Address (`autocomplete="new-password"` — wrong), Password + eye, **Remember me** (default unchecked, no id/name), Forgot password?, Sign In; `OR`; **Continue with Google**; create-account link; legal line. Validation: “Email is required”, “Password is required”, “Enter a valid email address”. Posts `POST /auth/login {email, password, rememberMe}`. Two mocked success shapes worked: (1) body `code:200`, `status:"success"`, `data.user`, `data.token{access,refresh}` → signed in, `/`; (2) body `code:201` (HTTP 200 in our mock; client checks body code) → **“Verify your email”** modal with six boxes, “Do not ask for OTP for the next 12 hours” default unchecked, `Verify & Sign In`, 02:00 resend. Verify posts `POST /auth/validate-login-otp {email, otp, remember_device}`; success signs in and goes `/`. Resend repeats the password login. Google loads GSI (`accounts.google.com/gsi/client`); prior recon established implicit `access_token` and One Tap `id_token` to `POST /auth/google/login`, login only. No `?redirect=`; success always `/`.

### Forgot / reset

`/auth/forgot-password`: Email Address + Send Reset Link; validation “Email is required” / “Enter a valid email address”; `POST /auth/forgot-password {email}`. Mocked success replaces the form with **“Check your inbox”** and anti-enumeration copy “If {email} is registered, you'll receive a password reset link shortly.” + Back to Sign In. `/auth/reset-password?token=…`: New Password, Confirm New Password, Reset Password; empty/invalid messages match signup; posts `{token, password, confirm_password}`; success “Password reset successful!”. Missing token shows “Invalid or missing reset token. Please request a new link.” and disables submit.

### Session persistence

Login writes `localStorage["persist:auth"]` via redux-persist: `user`, `token` object, `isAuthenticated:true`; `sessionStorage["persist:auth"]` was null. **Remember me** only travels in the body; with it unchecked the client still persisted to localStorage. After login `sessionStorage.show_promo_popup=1` and `/`. Home bootstrap calls `GET /profile`, `/home`, `/airline?page=1&limit=100`, `/support-ticket?status=OPEN`, `/chat/conversations` with bearer. With all mocked 200, session survived reload and `/auth/login` redirected to `/`. Any real 401 with `detail` clears auth (live 401s from `/support-ticket`/`/home` cleared our fake token). We did not see `POST /auth/verify-token` on reload; `/profile` is the validation call in this build, though verify-token is defined. Logout (`POST /auth/logout` + clear) exists in code.

## Network/API observations

Base `https://api.flyghuri.com/api/v1`; envelope `{status:"success"|false, code, message, data?, errors?}`; `X-Portal-Type: b2c`, `Authorization: Bearer …` when authenticated.

| Method | Path | Body / notes |
|---|---|---|
| POST | `/auth/send-email-verification` | `{email}` |
| POST | `/auth/verify-email-otp` | `{email, otp}` → `data.email_verified_at` |
| POST | `/auth/register` | `{first_name, last_name, email, password, phone_code, phone_number, email_verified_at}` |
| POST | `/auth/login` | `{email, password, rememberMe}` → `code 200` with `data.user`/`data.token{access,refresh}` or `code 201` OTP challenge |
| POST | `/auth/validate-login-otp` | `{email, otp, remember_device}` |
| POST | `/auth/forgot-password`, `/auth/reset-password` | `{email}`; `{token, password, confirm_password}` |
| POST | `/auth/agency-register` | nested `{agency, user}` |
| POST | `/auth/google/login` | `{access_token}` or `{id_token}` (prior recon) |
| POST | `/uploads/file` | multipart `file` → `data.file_url` |
| POST | `/auth/verify-token`, `/auth/logout` | defined; not triggered in our flow |
| GET | `/country`; `/city?country_id=14`; `/currency/rate` | 197 countries; 12 BD cities; 5 currencies (BDT id 14, rate 1.00) |

Captured agency body: `{agency:{agency_name, phone_code, email, country:14, address, iata_number, currency:14, nid_front_copy, trade_license_copy, civilaviation_copy, tin_copy, incorporation_certificate_copy}, user:{first_name,last_name,email,password,phone_code,phone_number,email_verified_at}}`; our submitted agency email was `not-an-email`, agency phone omitted, docs URLs from `/uploads/file`. Country rows include `id,name,iso,iso3,flag,phone_code` (BD id 14, +880). **No division/district/zone data or endpoint exists on FlyGhuri**; its geo model is Country (197) → City only.

## Uddol auth comparison & field map (file refs)

Uddol today: one agency-shaped signup in three sections (`src/components/auth/signup-form.tsx:708-1077`) with 16 payload fields + confirm + terms; Individual is a “Coming soon” card (`:233,637-693`); fixed +880 mobile (`:771-789`); title `MR/MRS/MS/DR` (`:711-728`); static 8 divisions/64 districts, zones only for 14 districts (`src/lib/bd-geo.ts:5-74`); 4-digit OTP (`signup-form.tsx:243,344,525-548`); resend re-posts register (`:369-382`); payload (`:145-164`); terms never sent (`:1079-1112`). Backend mirrors the provider in `RegisterRequest` (`backend/app/schemas.py:25-86`) and `VerifyOtpRequest` (`:89-98`); routes proxy register/verify (`backend/app/routers/auth.py:45-141`). Login is `LoginRequest{email,password,remember}` (`schemas.py:101-111`) but `remember` is dropped (`routers/auth.py:150`); live login 501 until path set (`backend/app/upstream.py:108-111`); `/api/meta` flags (`backend/app/main.py:362-375`); forgot always 501 (`routers/auth.py:166-171`); no reset route. Session is manual `uddol.session.v1` in local/session storage chosen by `remember` (`src/lib/session.ts:127-161`), no expiry/verification.

| FlyGhuri live | flybookingbd `/v1/register` | Uddol today | Gap |
|---|---|---|---|
| Individual 6 fields; no company/geo | one agency-shaped 16-field DTO | agency-only + disabled Individual tab | no individual provider contract; pre-vs-post OTP mismatch |
| Business user step; phone_code + phone_number; no title | `firstName,lastName,email,mobile,password` | same names + `title`, fixed +880 `mobile` | Uddol matches provider; provider lacks phone_code split/title |
| `agency_name`*; optional email/phone; IATA; currency id; country id; city; address; logo | `companyName*`, `tradeLicenseNumber*`, `civilAviationLicenseNumber*`, `division*`, `district*`, `zone*`, `address*`, `zip*`, `title*`, `NID_Number*`, `passportNumber*` | all 16 required; 3 sections; no IATA/currency/country/city/logo | provider requires what FlyGhuri omits; FlyGhuri fields have no provider slot |
| NID*, Trade Licence*, Civil Aviation, TIN, Incorporation uploads | only numbers; no file fields | numbers only; no upload UI/API | upload UX cannot be sent; FlyGhuri has no NID/passport numbers |
| no title; 6-digit pre-register email OTP + `email_verified_at` | no `email_verified_at`; `/register` triggers 4-digit OTP | title enum rejects `DR`; 4-digit post-register OTP; backend accepts 4–6 | sequencing/width conflict; no provider pre-verify endpoint |
| password 8+, four classes, specials `@$!%*?&`; 12-char generated | unknown | 5 checks incl. any non-alphanumeric; 16-char generated; backend 8–128 | three policies |
| login: password + 201 2FA + Google; forgot/reset | login/forgot/reset not supplied | login 501 live/mock only; no 2FA/Google; forgot 501; no reset page | post-auth half missing |
| localStorage `persist:auth`, bearer/profile check, 401 clears, auth routes redirect `/` | token contract unknown | local/session `uddol.session.v1`, no validation/expiry | no server-validated token lifecycle |

Uddol/provider payloads align exactly except known drift: sample `mobile=7488130556` fails `^1[3-9]\d{8}$`; `title=DR` fails `Literal["MR","MRS","MS"]`; `zone=DHAKA` not offered under district DHAKA; password rules UI-only; terms unsent.

## FastAPI implications / missing endpoints

1. **Keep `/v1/register` → `/api/auth/register` as the only write until the provider contract changes.** `extra="forbid"` means FlyGhuri's `email_verified_at`, refcode, IATA, country/city ids, uploads cannot be added. Fix the drifts: accept the documented 10-digit mobile (resolve `1[3-9]\d{8}` vs any 10-digit so example `7488130556` passes); add `DR` to the enum or remove it from `signup-form.tsx:721-726`; replace/validate the sample division/district/zone list against a real dataset; mirror max lengths in the form; enforce one password policy in both layers (if FlyGhuri-like, restrict symbols to `@$!%*?&` and add max 128 client-side).
2. **Consent:** record terms acceptance server-side (audit keyed by email, version, timestamp, request id) or a non-forwarded field; never add to `to_upstream()`. Same for refcode: no provider field, so no `?refcode` until supported.
3. **Business wizard parity:** restructure the form into User → Company → Review over the existing 16 fields, then existing 4-digit OTP. There is no provider upload endpoint, IATA/currency/country/city, separate agency email/phone or logo slot; adding file inputs needs a **new provider upload API** first. The Individual tab cannot be enabled from the two supplied endpoints (`companyName`, licences, NID, passport, geo, address are required). Add `IndividualRegisterRequest` and a provider path only after the provider documents blank/optional fields or an individual endpoint.
4. **Add endpoints/config when contracts arrive:** settings + `_PATH_RE` allowlist entries for forgot/reset/login-OTP/validate-token/logout/google/upload; real `POST /api/auth/forgot-password`; new `POST /api/auth/reset-password` (`{token,password,confirm_password}`) plus frontend `/auth/reset-password`; `POST /api/auth/validate-login-otp` (`{email,otp,remember_device}`) only if the provider supports 2FA; Google only with a provider token-exchange; upload proxy only with provider upload. Drive `/api/meta` capabilities (`loginAvailable`, `resetAvailable`, plus signup/login modes, verify-email, upload) from config and fail closed when meta fails.
5. **Login/session normalisation:** decide whether to forward `rememberMe` (currently dropped); normalise `{data:{access_token}}` or `{data:{token:{access,refresh}},user}` into one shape; map `first_name/last_name` → frontend user; surface 201/OTP separately. If provider returns tokens, keep short-lived access + expiry/refresh and inject `Authorization`; moving to HttpOnly cookies requires `allow_credentials=True`, origin mirroring, CSRF and Set-Cookie relay (`main.py:377-385` currently has `allow_credentials=False`). Add logout/verify-token proxies only if the provider supports revocation/validation. Rate-limit new reset/validate-OTP/Google routes.

## Evidence, limits & open questions

Evidence: `shots/01…15` (signup individual/errors/OTP/verified; business steps 1–4, country dropdown, confirm; login, login OTP modal, forgot success, reset, mobile) and `data/*.json` above. Limits: all writes mocked; no real email/account, so delivery, wrong-code response, full 120 s resend, Google popup and live duplicate/error semantics were not observed; session tests used a fake token that drew real 401s until bootstrap GETs were mocked; FlyGhuri data is not the flybookingbd contract.

Open questions: Is `/v1/register` agency-only; are individuals supported? Is re-posting `/register` a safe resend? OTP length (4 vs 6), TTL/attempts? Exact mobile regex, title set (`DR`), zone vocabulary/geo source, password policy, upload support? Login endpoint/body (`rememberMe`), response shape, 201/2FA/`remember_device`, token lifetime, verify-token/logout, forgot/reset, Google exchange? Until answered, Uddol can copy FlyGhuri's **UX patterns** (wizard, review, OTP modal, checklist) only over its existing provider contract; everything else stays gated.
