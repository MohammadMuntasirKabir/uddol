# 07 — FlyGhuri auth deep dive (signup, login, forgot/reset, client DTOs)

Recon date: **2026-12-29**, 20:15–20:55 +06 (14:15–14:55 UTC). Read-only. No live POST was sent:
every `POST` triggered in the browser was intercepted by a Playwright route and fulfilled with a
local mock; API reads (`GET /country`, `GET /currency/rate`) were allowed. No real email address,
credential or document was used.

---

## 1. Snapshot

| Item | Value |
|---|---|
| Site | FlyGhuri (Bangladesh OTA) |
| Frontend | Next.js App Router (build `yYDst1YTRCwcHkAaW4buN`), React 18, RTK Query (`baseApi`), redux-persist, Tailwind (custom `--primary-*` CSS vars), lucide icons, `@react-oauth/google` |
| Fonts | Inter via `next/font` (`--font-inter`), fallback sans-serif |
| API origin | `https://api.flyghuri.com/api/v1` + `wss://api.flyghuri.com` (chat/support sockets) |
| Server | nginx/1.24.0, `X-Powered-By: Next.js`, HTML cache `s-maxage=31536000` |
| Indexing | all auth pages carry `<meta name="robots" content="noindex">`; `/robots.txt` returns the 404 HTML page |
| URLs visited | `/auth/signup`, `/auth/signup?refcode=RECONCODE`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password?token=recon-dummy-token`, `/auth/reset-password`, `/auth/verify-email` (404), `GET api /country`, `GET api /currency/rate` |
| Methods | `curl` for HTML/JS/CSS/JSON; Playwright (`playwright-core`, `/usr/sbin/chromium`, headless, 1440×900 and 390×844) for interaction, validation probing and screenshots |
| Page loads | 14 Playwright document loads + 5 curl HTML fetches (well under the 60 budget); JS/CSS/asset fetches excluded |
| Artefacts | `screens/` (19 PNGs), `data/` (12 JSON), `scripts/` (5 JS + 2 Py), `raw/` (HTML, chunks, pretty-printed chunks, CSS) |

Files that matter most: `data/form_fields.json`, `data/login_forms.json`, `data/auth_dtos.json`,
`data/auth_endpoints.json`, `data/visual_tokens.json`, `data/phone_country_codes.json`.

---

## 2. Visual identity (auth pages)

Measured in Chromium — full numbers in `data/visual_tokens.json`.

- **Palette (default theme "Royal Purple")**: primary-600 `#572BB4` (buttons, links, icons),
  primary-700 `#472394` (hover), primary-50 `#F2EEF9` / primary-200 `#C9BBE7` (inline pills),
  primary-800 `#361B70` (signup heading). Neutrals: page `#F3F4F6`, card `#FFFFFF`, border
  `#F3F4F6`, input border `#D1D5DB`, muted text `#6B7280` / `#9CA3AF`, error `#DC2626`.
- **Themeability**: 7 selectable accent themes (Royal Purple `#572bb4` default, Ocean Blue
  `#0b5fc4`, Emerald `#0b7a54`, Crimson `#c0264b`, Sunset Orange `#c2410c`, Teal `#0e7c86`,
  Slate `#3d4a5c`) written to `:root` `--primary-50…950` and persisted in
  `localStorage.primary_theme_vars / _hex / _tone`; pre-hydration inline script re-applies them.
  Auth pages just use `bg-primary-*`, so the whole auth surface recolours with the user's theme.
- **Logo**: `/assets/fg-logo.png`, height 40 px on the card, 24-ish in the header; raster wordmark
  "fly" orange + "ghuri" purple with an orange dot on the i. Header: 64 px purple bar, logo left,
  `Sign In` (outlined white pill) + `Sign Up` (white pill) right — auth pages show only these two.
- **Type**: h1/h2 24 px/700 (`-0.6px` tracking on signup, `#361B70`; login plain `#111827`);
  sub 14 px `#6B7280`; inputs 14 px in 38 px-tall boxes with 8 px radius, left icon at 12 px,
  40 px text padding; floating labels (14 px → shrink to 12 px on float, white chip behind);
  helper 10 px; trust/legal rows 10 px uppercase, 1 px tracking, gray-400.
- **Layout**: gray-100 page, white `rounded-2xl` card with 1 px `#F3F4F6` border + `shadow-sm`.
  Signup card 768 px wide, 32 px padding, 2-column grid from `md`; login/forgot/reset cards 448 px
  wide. Login card has a 12 px-radius primary button (44 px), white Google button (42 px) with a
  G logo hot-linked from `svgrepo.com`, `OR` divider, and a 10 px uppercase legal line.
- **Motifs / recognisable bits**: pill segmented control (`Individual` | `Business`) on gray-100
  track; inline primary-tinted micro-buttons inside inputs (`Verify`, `Auto Generate`, 11 px bold,
  8 px radius, primary-50 bg / primary-200 border); 6 OTP boxes 44×52 px radius 12; trust row
  "SECURE ENCRYPTION · INSTANT CONFIRMATION · 24/7 SUPPORT" under the signup card. Two purple
  site-wide floats overlap the auth pages: a vertical "Age calculator" tab on the right edge
  (primary-600) and a rounded-square "Scroll to bottom" button with an airplane icon at
  bottom-right (primary-700).
- **Overall**: competent but generic Tailwind OTA ("white card on gray, one purple accent,
  floating labels"). Only the raster wordmark is distinctive. Nothing here needs copying.

---

## 3. Information architecture (auth surface)

| Route | Exists | Notes |
|---|---|---|
| `/auth/signup` | yes | Tabs Individual / Business. `?refcode=<code>` preselects **Business** and forwards `refcode` into the agency DTO |
| `/auth/login` | yes | No `?redirect=` support — success always `router.replace('/')` |
| `/auth/forgot-password` | yes | Email form → generic "Check your inbox" card |
| `/auth/reset-password?token=…` | yes | Reads `token` from query; missing token shows inline error and disables submit |
| `/auth/verify-email` | **404** | Email verification is an in-page OTP modal, not a route |
| `/access-denied` | referenced | 403 handler hard-redirects here |

Auth pages keep the site header (logo + Sign In / Sign Up) and the full marketing footer
(tagline, Quick Links: About Us `/about-us`, Careers `/careers`, Press & Media `/press-media`,
Partners `/partners`, Policies → FAQ `/faq`, Privacy Policy `/privacy-policy`, Terms & Conditions
`/terms-and-conditions`, Cancellation & Reissue Policy `/cancellation-reissue-policy`; Contact
`support@flyghuri.com`; "Upcoming App"; "APPROVED BY", "REGISTERED AT", "WE ACCEPT" badge rows;
Facebook / X / Instagram / LinkedIn icons; "© 2026 FlyGhuri. All rights reserved."; "flyghuri.com").
Note: `X` and Instagram links are `href="#"` (dead). Signup has **no** legal line; login, forgot and
reset each end with "By continuing, you agree to our Terms and Privacy." linking to
`/terms-and-conditions` only (one link, new tab). Logged-in users hitting any auth route are
redirected to `/`.

Header on auth pages (both breakpoints): logo left; two right-side buttons `Sign In` + `Sign Up`.

---

## 4. Feature inventory

| Feature | Where | Behaviour | Notes |
|---|---|---|---|
| Account-type tabs | signup card | Two plain buttons (no `role=tab`, no `aria-selected`), `Individual` / `Business` (corporate); state only | Switching unmounts the other form → all typed data **and** verified-email state are lost silently |
| Refcode deep link | `?refcode=` | Preselects Business; value goes into `agency.refcode` | Business is internally named `corporate` |
| Individual signup | signup tab 1 | 6 fields + OTP-backed email verify → `POST /auth/register` | flat snake_case DTO |
| Business signup wizard | signup tab 2 | 4 steps: User Information → Company Information → Upload Documents → Review, with Back/Continue, per-step validation, Edit links from review, confirmation dialog | nested DTO `{agency, user}` |
| Inline email verify | both tabs | `Verify` button inside email input → sends OTP → modal → 6-digit code → `Verified` pill | required before submit; editing email resets it |
| OTP modal | signup + login | 6 single-digit boxes, paste/auto-advance, Enter submits, 120 s resend countdown, per-field error | signup variant hides "remember device" checkbox; login variant shows it |
| Auto Generate password | individual only | client-side generator → 12 chars, fills password + confirm, reveals both | `Math.random()`, not `crypto` |
| Password rule hint | individual, business, reset | static 10 px line with green check; no strength meter | rule set narrower than the hint implies |
| Phone dial-code picker | all phone inputs | flag + code button, searchable portal list of 197 countries by name or dial code; BD default `+880`; digits-only; BD strips leading 0; length limited per ISO | separate agency phone with its own default `+880` |
| Currency / Country / City selects | Business step 2 | searchable flag dropdowns; currency defaults BDT; city disabled until country, refetched on country change | data from `GET /currency/rate`, `/country`, `/city?country_id=` |
| Document uploads | Business step 3 | 5 dashed dropzones (NID*, Trade License*, Civil Aviation, TIN, Incorporation); accept `image/*,.pdf`; click or drag-drop; upload on pick | uploads go to `POST /uploads/file` immediately; no size/type limit configured |
| Review + confirm | Business step 4 | three summary cards with Edit; `Register Agency` → `Submit Agency Registration?` dialog (Review Again / Yes, Submit) | submit is the only write; we cancelled at the dialog |
| Login | `/auth/login` | email + password, eye toggle, Remember me, Forgot password?, Sign In, OR, Continue with Google | email has `autocomplete="new-password"` (wrong-ish) |
| Login 2FA | login modal | API `code 201` opens OTP modal; "Do not ask for OTP for the next 12 hours" checkbox (default off); Verify & Sign In | resend repeats the password login call |
| Google OAuth | login only | GSI implicit flow (`access_token`) + One Tap (`id_token`) → `POST /auth/google/login` | not present on signup |
| Forgot password | `/auth/forgot-password` | email → generic success card; anti-enumeration copy | |
| Reset password | `/auth/reset-password?token=` | new + confirm password, same hint; success card; missing-token error | token in query string |
| Post-auth behaviour | all | login success sets `sessionStorage.show_promo_popup=1`, goes to `/` | promo popup is a separate marketing widget |
| Session restore | app chrome | `POST /auth/verify-token` (no body) → `data.valid && data.user` | not fired on public auth pages |

---

## 5. Auth & account flows (detail)

### 5.1 Signup — shared mechanics

Floating-label inputs; **no `name` attributes, no `required`, no `autocomplete`, form is
`noValidate`**; all rules are hand-written JS in a submit handler. Errors are per-field
`<p class="mt-1 text-xs text-red-600">` and clear on the next keystroke in that field. No focus
management, no `aria-invalid`/`aria-describedby`, no error summary. Full field list with ids,
types, labels, accepts, helpers and every message is in `data/form_fields.json`.

Validation rules (individual and Business share them for the user block):

| Field | Required | Rule → message |
|---|---|---|
| First name | yes | empty → "First name is required"; not `/^[a-zA-Z\s'-]+$/` → "First name cannot contain special characters"; typing filters out disallowed chars |
| Last name | yes | same pair with "Last name…" |
| Email | yes | empty → "Email is required"; `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` fails → "Enter a valid email address"; valid but unverified → "Please verify your email address" |
| Phone | yes | empty → "Phone number is required"; digit count outside ISO min–max → "Must be 10 digits for Bangladesh" (or "Must be 7–15 digits for X") |
| Password | yes | empty → "Password is required"; <8 → "Password must be at least 8 characters"; missing upper/lower/digit/one of `@$!%*?&` → "Must contain uppercase, lowercase, number, and special character" |
| Confirm | yes | empty → "Please confirm your password"; mismatch → "Passwords do not match" |

Empty-submit output (verified live): `First name is required, Last name is required, Email is
required, Phone number is required, Password is required, Please confirm your password`.
Invalid-sample output: `Enter a valid email address, Password must be at least 8 characters,
Passwords do not match` (phone empty).

**Password hint** (below Confirm, 10 px, green check): "Must be at least 8 characters with
uppercase, lowercase, number & special character". **No strength meter.** Note the mismatch: only
`@$!%*?&` are accepted as specials — `#`, `!`, `_`, space etc. fail with the same "special
character" message (confirmed: `Recon#Pass1` is rejected).

**Auto Generate** (individual only, sits next to the eye icon): builds 12 chars from one uppercase
+ one lowercase + one digit + one of `@$!%*?&`, fills the rest from the union, shuffles with
`Math.random()`, writes the same value to Password and Confirm, switches both to plaintext (eye
state true) and clears both errors. Observed result: length 12, all four classes present, confirm
equal, both inputs `type=text`.

**Email Verify**: button is disabled when email is empty; with an invalid email it sets "Enter a
valid email address" and makes no request. Valid email → `POST /auth/send-email-verification
{"email":"…"}`; success opens the OTP modal ("Verify your email" / "We've sent a 6-digit code to
{email}"). Button label becomes "Sending..." in flight. On success replaced by a green
"✓ Verified" pill; editing the email reverts to the Verify button and clears the verified state.

**OTP modal**: 6 boxes (44×52, `inputMode=numeric`, `maxLength=6`, each labelled
`aria-label="OTP digit N"`), auto-advance, paste of 6 digits spreads, Backspace/Arrow keys handled,
Enter submits. Button `Verify Email` is disabled until all six boxes are filled. Under-filled
submit is blocked. Wrong code → server `errors` joined or `message` or "Invalid OTP. Please try
again."; boxes clear and focus returns to the first. Resend: "Didn't receive the code? Resend in
02:00" countdown (120 s) then a `Resend OTP` link (re-calls send-verification; failure → "Failed
to resend OTP. Please try again."). Success → `Verified` badge, modal closes, state stores
`response.data.email_verified_at`. The signup variant passes `showRememberDevice:false`, so the
"Do not ask for OTP for the next 12 hours" checkbox is **not** shown on signup.

**Submit**: `Create My Account` → `POST /auth/register` with
`{first_name, last_name, email, password, phone_code:"+880", phone_number, email_verified_at}`;
button label "Creating Account..." while pending. Success (`status === "success"`) → toast
"Account created successfully! Please sign in." → `/auth/login`. Signup has no terms checkbox and
no legal copy.

### 5.2 Signup — Business ("Corporate") wizard

Step labels: **User Information · Company Information · Upload Documents · Review**; numbered
circles with connector line, check marks for completed steps, `Back` appears from step 2.
Labels in Business append ` *` to required fields (`First Name *`, `Create Password *`…), unlike
the Individual tab. Separate component tree from Individual (duplicated validation).

- **Step 1 — User Information**: `firstName`, `lastName`, `userEmail`, phone, `password`,
  `confirmPassword`; validation above; email must be verified (modal, same flow). `Continue` jumps
  to step 2 only when this block is clean.
- **Step 2 — Company Information**: `agencyName` (required → "Agency name is required"),
  `agencyEmail` (optional, **no format check**), agency phone (optional, no validation wired),
  `iataNumber` (free text), Currency (searchable, flag, default **BDT – Bangladeshi Taka**; options
  BHD/INR/AED/USD/BDT), Country (searchable, 197 options), City (disabled until Country, loaded
  from `/city?country_id=`), Address, Agency Logo (image upload with 40×40 preview, not required).
  Only agency name is validated on Continue.
- **Step 3 — Upload Documents**: NID Copy* and Trade License Copy* required; Civil Aviation
  Certificate, TIN Certificate, Incorporation Certificate optional; all `accept="image/*,.pdf"`,
  dashed 38 px dropzones, drag-drop or click, upload POSTs immediately to `/uploads/file`
  (FormData `file`), success shows the filename. Errors: "NID copy is required", "Trade license
  copy is required".
- **Step 4 — Review**: cards `USER INFORMATION`, `COMPANY INFORMATION`, `UPLOADED DOCUMENTS`, each
  with a purple pencil `Edit` link that jumps back to the relevant step; values as label/value
  pairs, empty → "—", uploaded docs listed by filename; note "Please review your information
  carefully. Use "Edit" on any section to make changes before submitting."
  `Register Agency` opens the info dialog **Submit Agency Registration?** / "Please make sure all
  the information you provided is correct. You can still go back and edit before confirming." /
  `Review Again` (cancel) / `Yes, Submit`. Submit → `POST /auth/agency-register`, body
  `{agency:{agency_name, phone_code, phone_number, email, city, country, address, iata_number,
  currency, nid_front_copy, trade_license_copy, civilaviation_copy, tin_copy,
  incorporation_certificate_copy, logo, refcode}, user:{first_name, last_name, email, password,
  phone_code, phone_number, email_verified_at}}`; empty fields are omitted (`|| undefined`);
  numeric ids cast with `Number()`. Success (`status === "success"`) → toast (server `message`
  or "Agency registration submitted successfully!") → `/auth/login`.

Tab-switch test: typed `firstName`, email and the `Verified` pill all disappeared after
Individual → Business → Individual. A reload also loses everything (no draft persistence).

### 5.3 Login

Fields: Email Address (`id=email`, `autocomplete="new-password"`), Password (`id=password`, eye
toggle), `Remember me` checkbox (no id/name, unchecked default), `Forgot password?` link,
`Sign In` submit. Below: `OR` divider, `Continue with Google`, "Don't have an account? Create a
new travel profile", 10 px legal line. Validation: "Email is required" / "Enter a valid email
address" / "Password is required". Request: `POST /auth/login {email, password, rememberMe}`.
Client-side errors are red text under the field; API errors render a red box above the form
(`errors` object values joined with newline, else `message`, else "An error occurred. Please try
again."). Success path requires `code === 200 && status === "success" && data.user && data.token`.
HTTP **201** is the OTP challenge → modal "Verify your email", "We've sent a 6-digit code to
{email}", six boxes, checkbox **"Do not ask for OTP for the next 12 hours"** (default off),
`Verify & Sign In`, resend countdown 02:00. Verify → `POST /auth/validate-login-otp
{email, otp, remember_device}`; success sets `sessionStorage.show_promo_popup=1` and goes to `/`.
Resend re-posts the password login. `Remember me` only travels in the login body (its server-side
meaning is not stated in the client). Google: "Continue with Google" uses `@react-oauth/google`
default **implicit** flow (`openid profile email`) → `POST /auth/google/login {access_token}`;
Google One Tap auto-prompts on mount → `POST /auth/google/login {id_token}`; client id
`553745449595-95ab02rtj7hhtb17lpqgk4fkljhnel3b.apps.googleusercontent.com`; popup errors show
inline ("Google login popup failed."). No Google button on signup.

### 5.4 Forgot / reset password

- `/auth/forgot-password`: Email Address, `Send Reset Link` → `POST /auth/forgot-password {email}`.
  Success replaces the form with a green card: "Check your inbox" / "If {email} is registered,
  you'll receive a password reset link shortly." + `Back to Sign In` button, plus a text link
  "Back to Sign In" above. Error mapping: `errors.email` → `errors.error` → `message` → "Something
  went wrong. Please try again.". Validation: "Email is required" / "Enter a valid email address".
- `/auth/reset-password?token=…`: `New Password`, `Confirm New Password` (both eye toggles, same
  10 px hint), `Reset Password` → `POST /auth/reset-password {token, password, confirm_password}`.
  No token → red box "Invalid or missing reset token. Please request a new link." (link to
  forgot-password), submit disabled. Validation same password rules ("Password is required",
  "Password must be at least 8 characters", "Must contain uppercase, lowercase, number, and
  special character", "Please confirm your password", "Passwords do not match"). Error mapping:
  `errors.token` → `errors.password` → `errors.error` → `message` → fallback. Success → "Password
  reset successful!" / "Your password has been updated. You can now sign in with your new
  password." + `Sign In`.

---

## 6. Search → results → booking funnel

Not in scope for this folder — covered by `08-flyghuri-site`. Auth-relevant observations only:
the site is browsable fully logged-out (header exposes only Sign In / Sign Up on auth pages;
logged-in users see the booking rail). `/auth/login` does not accept a `redirect`/`next` query
parameter, always returning to `/`; there is no guest-checkout hint on the auth pages. The
`show_promo_popup` session flag set after login implies a marketing popup fires on the home page
after authentication. Referral (`refcode`) is captured on signup and attached to agency
registration (no individual referral field).

---

## 7. API / network observations

Full structured notes: `data/auth_endpoints.json` (+ DTOs in `data/auth_dtos.json`). All paths are
`https://api.flyghuri.com/api/v1` unless noted. Header on every request:
`X-Portal-Type: b2c`, `Content-Type: application/json` except FormData, `Authorization: Bearer
<token.access>` when present, `credentials: "include"`. Envelope:
`{status: "success"|false, code: int, message: string, data, errors?}`.

| Method | Path | Body (observed/inferred) |
|---|---|---|
| POST | `/auth/register` | `{first_name, last_name, email, password, phone_code, phone_number, email_verified_at}` |
| POST | `/auth/agency-register` | `{agency:{agency_name, phone_code?, phone_number?, email?, city?, country?, address?, iata_number?, currency?, nid_front_copy?, trade_license_copy?, civilaviation_copy?, tin_copy?, incorporation_certificate_copy?, logo?, refcode?}, user:{first_name, last_name, email, password, phone_code, phone_number, email_verified_at}}` |
| POST | `/auth/login` | `{email, password, rememberMe}` |
| POST | `/auth/validate-login-otp` | `{email, otp, remember_device}` |
| POST | `/auth/send-email-verification` | `{email}` |
| POST | `/auth/verify-email-otp` | `{email, otp}` → `data.email_verified_at` |
| POST | `/auth/verify-email` | defined, unused by these pages |
| POST | `/auth/forgot-password` | `{email}` |
| POST | `/auth/reset-password` | `{token, password, confirm_password}` |
| POST | `/auth/google/login` | `{access_token}` or `{id_token}` |
| POST | `/auth/verify-token` | no body → `{data:{valid, user}}` |
| POST | `/auth/logout` | no body |
| POST | `/uploads/file` | multipart `file`, optional `force_local`, `folder`, `filename` → `data.file_url` |
| GET | `/country` | 197 countries `{id, name, iso, iso3, flag, phone_code}` |
| GET | `/currency/rate` | 5 currencies `{currency:{id,code,symbol,name}, country:{...}, currency_rate}` |
| GET | `/city?country_id=` | dependent on country (not captured) |

Auth handling in the RTK wrapper: any 401 whose body has `detail` dispatches `clearAuth()` (no
refresh call exists in these chunks; refresh token is stored but unused here); 403 hard-redirects
to `/access-denied`; non-GET successes (except logout and `/flight/select-ssr/*`) invalidate
`profile, BookingQueue, topups, reports, dashboard`. A message translator strips `Details:` JSON
snippets from PHP-style error strings. Login success contract: `code === 200`, `token:{access,
refresh}`, `user`; OTP challenge is signalled by `code === 201`.

Token storage: redux-persist key `auth`, storage `localStorage`, whitelist `user, token,
isAuthenticated` → `localStorage["persist:auth"]`; access token is readable by JS. WebSockets use
`?token=<access>` (chat inbox, support ticket). Google client id + GSI is loaded on login.

Safety note: every POST listed above was **mocked locally**; the payload strings seen in
`data/signup_recon.json` / `login_recon.json` contain only test-shaped values
(`uddol.recon@example.com`, `123456`, 1×1 PNG bytes).

---

## 8. Content inventory (auth-relevant)

- **Countries (phone + agency Country)**: 197, `data/phone_country_codes.json`; default +880 (BD,
  id 14). Dial codes are unique in the list.
- **Currencies (agency)**: BHD (id 13, rate 328.00), INR (76), AED (182), USD (184), BDT (14,
  rate 1.00, auto-selected) — `data/currencies.json`.
- **Trust microcopy (signup)**: SECURE ENCRYPTION · INSTANT CONFIRMATION · 24/7 SUPPORT.
- **Legal links**: Terms & Conditions `/terms-and-conditions`, Privacy Policy `/privacy-policy`,
  Cancellation & Reissue Policy `/cancellation-reissue-policy` (footer); login/forgot/reset legal
  line links only to Terms.
- **Footer contact**: support@flyghuri.com; socials facebook.com/flyghuri, linkedin.com/company/
  flyghuri, X and Instagram placeholders (`#`); footer tagline "Your trusted travel partner for
  flights, visas, and unforgettable journeys around the world. Online booking made simple.";
  "APPROVED BY", "REGISTERED AT", "WE ACCEPT", "Upcoming App" rows; "© 2026 FlyGhuri".
- **Copy inventory (auth)**: "Create your account" / "Join to manage bookings and get faster
  checkout." / "Welcome back" / "Sign in to continue your journey" / "Forgot password?" / "Enter
  your email and we'll send you a reset link" / "Reset your password" / "Choose a new password for
  your account" / "Create a new travel profile" / "Verify your email" / "We've sent a 6-digit code
  to …" / "Didn't receive the code?" / "Do not ask for OTP for the next 12 hours" / "Submit Agency
  Registration?".
- **No airline/route/offer content** lives on auth pages; footer only. See `08-flyghuri-site`.

---

## 9. Borrow-worthy patterns / weaknesses to beat

Borrow (ideas only, own wording/implementation):
1. **Email-ownership gate before account creation** (Verify pill → OTP modal → `Verified`
   badge → `email_verified_at` carried in the register DTO). Clear, visible, blocks typo accounts.
2. **Progressive Business wizard with per-step validation and a review step whose sections are
   individually editable.** Editing from review jumps back; nothing is lost (except on tab switch
   — see weaknesses).
3. **Anti-enumeration forgot-password confirmation** ("If {email} is registered…").
4. **Level-2 login OTP with an explicit "don't ask for 12 hours" device toggle** — good for BD
   users on shared devices; wording is plain and concrete.
5. **Phone field with searchable flag/dial-code picker + per-country digit length + BD leading-0
   normalisation**; placeholder literally says "10 digits".
6. **Searchable currency/country/city selects with flags, city disabled until country chosen.**
7. **Refcode deep-link preselecting the Business tab and flowing into the DTO.**
8. **Password auto-generate that fills both fields and reveals them** (for users who don't want to
   invent one) — but implement with `crypto.getRandomValues`, show a copy button, and auto-select
   the accept-terms state.
9. 10 px trust row under the card; compact inline Verify/Auto-Generate pills stay inside the
   input, saving vertical space on mobile.

Weaknesses to beat (all evidenced):
- **Hint/rule mismatch**: "special character" but only `@$!%*?&` accepted; `#` is rejected with a
  misleading message. No strength meter, no per-rule live checklist.
- **Tab switch destroys everything** (typed values, verified email) with no warning; reload also
  loses progress; wizard state is client-only.
- **Accessibility/form semantics are weak**: no `name`, no `required`, no `autocomplete` on
  signup inputs; login email uses `autocomplete="new-password"`; no `aria-invalid`/
  `aria-describedby`; no error summary or focus-to-first-error; custom tab buttons have no
  `role=tab`/`aria-selected`; OTP boxes use `type=text maxlength=6` per box (fine) but no
  `autocomplete="one-time-code"` (mobile OTP autofill won't work).
- **Password manager hostility**: missing autocomplete + no name attributes + noValidate.
- **Token in localStorage** (`persist:auth`) and WebSocket `?token=` query — XSS/token-leak
  exposure; we should use HttpOnly cookies (FastAPI) and short-lived access tokens.
- **Duplicated form trees** (Individual `R` vs Business `T`) with divergent labels/messages and
  field ids (`email` vs `userEmail`) — a maintenance trap.
- **Password generator uses `Math.random()`** and forces both fields to plaintext with no copy
  action.
- **Login OTP challenge keyed off HTTP 201** instead of an explicit `otp_required` flag; resend
  re-sends the full password login. Error branches are brittle.
- **`Remember me` and `remember_device` semantics undocumented**; "remember me" is sent to the
  API with no client-side explanation.
- **No password confirmation on login? (fine)** but forgot/reset has no "show password" hint
  persistence; reset token travels in query string (referrer/log risk) and is unvalidated until
  submit (only missing-token check); no password-changed notification copy.
- **File uploads for NID/trade licence before the account exists**, no stated size/type limits,
  no OCR/preview, no privacy notice near the uploads — high drop-off + compliance risk. We should
  defer KYC docs to post-signup agency verification.
- **Business labels add asterisks but individual labels don't**; required state is inconsistent.
- **No legal/terms line on signup** (only on login/forgot/reset); no consent checkbox for agency
  registration; no data-processing notice for document uploads.
- **No redirect/next param** on login; no "return to booking" after auth.
- Age-calculator tab and the "Scroll to bottom" airplane button float over auth content on small
  screens; the full marketing footer is heavy chrome under a signup card.
- OTP modal has no `aria-modal`/`role=dialog`, no focus trap, no Escape handling, and its only
  close affordance is the X button (backdrop click does nothing) — body scroll is locked while
  open.
- Country list selection isn't searchable by ISO code, only name/phone code; phone error text
  ("Must be 10 digits for Bangladesh") appears only after submit, not on blur.
- Both signup tabs require email verification BEFORE the account exists, but verification state
  lives only in memory — switching tab or reloading forces re-verification.

---

## 10. Do-not-copy list + evidence index

**Do not copy**: the `fg-logo.png` wordmark (orange "fly" + purple "ghuri" + dot), the name
"FlyGhuri", the purple `#572BB4` + 7-theme accent system as a brand look, the copy strings listed
in §8, the Tailwind class composition/component structure, lucide icon choices, the footer layout
and its badge rows, their icon/illustration files, Google client id, and the
`api.flyghuri.com` schema/paths (we front the flybookingbd API via FastAPI). Everything in this
report is behavioural intelligence for building a deliberately different auth UX.

**Evidence index**

| Path | Contents |
|---|---|
| `report.md` | this report |
| `data/form_fields.json` | Individual + Business field-by-field: ids, types, labels, placeholders, rules, helper, observed errors, auto-generate result, refcode probe |
| `data/login_forms.json` | Login, login 2FA, Google OAuth, forgot, reset: fields, buttons, copy, observed errors and states |
| `data/auth_dtos.json` | Request DTOs, mappings, validation engine, individual vs agency diff |
| `data/auth_endpoints.json` | All endpoints, methods, headers, envelope, token storage, error handling |
| `data/visual_tokens.json` | Measured palette/type/layout/motif values |
| `data/phone_country_codes.json` | 197 countries with dial codes + flags (from live GET) |
| `data/currencies.json` | 5 agency currencies + rates |
| `data/signup_recon.json`, `data/login_recon.json` | raw Playwright captures (controls, errors, styles, network log, mocked payloads) |
| `data/country_raw.json`, `data/currency_raw.json` | unmodified API GET responses |
| `data/signup_refcode_probe.json` | default-tab behaviour with/without `?refcode=` |
| `screens/01…04` | signup individual: default, empty-submit errors, OTP modal, verified badge |
| `screens/05…11` | Business wizard: step 1, step 2, country dropdown, uploads, review top, review bottom, confirm modal |
| `screens/12…16` | login, login errors, login OTP modal, forgot password, reset password |
| `screens/17…19` | mobile 390×844: signup individual, signup business, login |
| `scripts/recon_signup.js`, `scripts/recon_login.js` | Playwright recon (POSTs mocked in `scripts/lib_recon.js`) |
| `scripts/probe_signup_refcode.js`, `scripts/shot_review_bottom.js` | tab-default probe, scrolled review capture |
| `scripts/build_data.py`, `scripts/beautify.py` | curated-data builder, JS pretty-printer used on chunks |
| `raw/*.html`, `raw/*.headers`, `raw/*.css`, `raw/chunks/*.js` (+ `.pretty`) | static captures: HTML, response headers, CSS, all 24 JS chunks downloaded; `app/auth/*` page chunks and the auth API/layout chunks pretty-printed |
