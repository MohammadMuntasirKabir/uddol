# 22 — Browser QA: auth + account

Date: 2026-12-31 (UTC+06). Target: running dev stack — web `http://127.0.0.1:3200`,
API `http://127.0.0.1:8000` (`FLYBOOKING_MODE=mock`, rate limits off). Method: local
`playwright-core` + `/usr/sbin/chromium` (headless, `--no-sandbox`), real clicks/typing
against the Next.js app and FastAPI mock. Read-only QA: no source files edited, no
server restarted/stopped. Screenshots: `docs/reverse-engineering/qa-shots/auth/`.
Scripts/results (outside repo): `/home/rownak/.hermes/cache/scratch/qa-auth/`.

## Result summary

| Area | Result | Notes |
|---|---|---|
| 1. Individual signup → OTP → resend → verify → login | **PASS** | Full flow works; 6 boxes accept 4 digits; demo code 1234 |
| 2. Login (`?next=/account`, bad password, Google demo, reload, header logout) | **PASS** | Unsafe `next` sanitized; `remember` unchecked = tab-only session |
| 3. Account dashboard (session check, profile, travellers, bookings) | **FAIL (partial)** | **Phone edit is silently lost** (D1); everything else passes |
| 4. Agency signup (16 fields + cascades + terms) → OTP → login → account | **PASS** | Cascades/validation correct; account shows "Travel agency" |
| 5. Forgot → mock reset link → reset → new-password login | **PASS** | Old password rejected; reused/missing tokens handled |
| 6. Expired/invalid session handling | **PARTIAL** | CTA + clear + server revoke work, but "session ended" notice never shows (D2) |
| 7. Mobile 390px + keyboard a11y smoke | **PASS with 1 a11y defect** | No horizontal overflow on any tested page; OTP error loses focus (D3) |

## Defects

### D1 — P1 — Profile phone edit is accepted, "saved", then discarded/not readable
- **Repro:** log in as `qa.auth.1798654764847@example.com` → `/account` → open Profile;
  baseline Phone = `1748813056` (the signup mobile). Set Title `Ms`, first `QaEdit`,
  last `TesterEdit`, company `Qa Travels Ltd`, phone `+880 1712-345678`, address
  `House 1, Road 2, Dhanmondi, Dhaka` → **Save profile**.
- **Actual:** PATCH body contains `"phone":"+880 1712-345678"` and returns 200; UI says
  "Profile saved."; the Phone input immediately snaps back to `1748813056`. After reload
  title/name/company/address persist, phone does not. `GET /api/account` before and
  after returns `data.mobile: "1748813056"` and **no `phone` field** (also `user.phone`
  is stripped). `/api/auth/login` *does* return `phone: "+880 1712-345678"`, so the value
  is stored but unreadable through the account endpoints and always shadowed by `mobile`.
- **Evidence:** `20-account-initial.png`, `21-account-profile-editing.png`,
  `22-account-profile-saved.png`, `23-account-profile-reloaded.png`; API PATCH/GET
  captured in `result-t3.json`; curl GET/PATCH/GET reproduced the same response.
- **Cause clues:** `backend/app/routers/account.py:22` (phone excluded from user.keys),
  `account.py:114-134` (`mobile = _pick(mobile, phone)`; phone never emitted),
  `src/components/account-view.tsx:181-190` (`profileToForm` binds phone to
  `profile.mobile`), `account-view.tsx:687-720` (save profile), `mock_provider.py:404-411`
  (writes `phone`). Fix: expose `phone` separately in account data and bind the phone
  field to it; don't fall back to mobile when a phone exists.

### D2 — P2 — Invalid/expired session never shows the "Your session has ended." state
- **Repro:** log in → `/account`; replace `localStorage["uddol.session.v1"].token` with
  `demo_tampered_xxx…` (keep future `expiresAt`) → reload. Also tested: `expiresAt` in
  the past (2020) on `/` then `/account`.
- **Actual:** `GET /api/auth/session` → 401; storage is cleared; header updates to
  signed-out; page shows **"You're not signed in."** with Sign in / Create an account.
  It never shows "Your session has ended." / "Your saved session is no longer valid…".
  For a locally expired `expiresAt`, storage is cleared on `/` (`session.ts:166-173`) and
  `/account` also shows the generic signed-out state.
- **Evidence:** `50-account-invalid-session.png`, `51-account-cleared-storage.png`,
  `52-account-locally-expired-session.png`; `result-t6.json` (401 captured).
- **Cause clues:** the 401 handler clears storage synchronously (`src/lib/api.ts:50-62`,
  `105-111`); `useSession` then re-renders without a session and the load effect's
  cleanup sets `cancelled = true` (`account-view.tsx:508-528`, esp. 517/519-523), so
  `setExpired(true)` never renders. The expired UI at `account-view.tsx:304-320` is
  effectively dead for these paths.

### D3 — P2 (a11y) — Wrong OTP drops keyboard focus to `<body>`
- **Repro:** complete individual signup → OTP step → enter `0000` → **Verify & create
  account**. Error "Invalid OTP. Please check the code and try again." appears
  (`role="alert"`), but focus is `<body>` immediately and still `<body>` after 600 ms;
  the field is enabled and can be focused manually. Same intent in login 2FA code.
- **Evidence:** `61-signup-wrong-otp.png`, `63-otp-error-focus-loss.png`; `result-t9.json`.
- **Cause clues:** `signup-form.tsx:411-447` sets `verifying=false` then calls
  `focusFirstOtp()` (`369-375`, `setTimeout(0)`) while the input is still
  `disabled={verifying || cooldown.active}` (`596`) in that tick; when React commits,
  focus is lost. Login has the same pattern (`login-form.tsx:147-175`, disabled at 246).
  Fix: focus in an effect after the disabled state clears (or use `autoFocus` on the
  error transition), and verify focus returns to `#otp-first`.

### D4 — P3 — Header greeting stays stale after profile save
- After saving firstName `QaEdit` and reloading, the account heading says
  "Welcome back, QaEdit." but the site header still says "Hello, Qa" (localStorage
  `user.firstName` remains `Qa`). `saveProfile` updates only component profile state
  (`account-view.tsx:687-720`); header reads `session.user` (`site-header.tsx:88-105`,
  `useSession`). Sync `setSession` with the PATCH response.

### D5 — P3 — "Member since" is always "—" for mock accounts
- Observed on individual, Google demo and agency accounts. Mock stores `created_at`
  internally (`mock_provider.py:257-262`) but `_public_profile` omits it
  (`mock_provider.py:104-110`), while `/api/account` looks for `profile.createdAt`
  (`account.py:131-134`) and the UI renders `—` (`account-view.tsx:888-890`).

### D6 — P3 — `twoFactor: true` is advertised but login never challenges
- `/api/meta` returns `capabilities.twoFactor: true` (`backend/app/main.py:390`), yet
  `MOCK_LOGIN_OTP` defaults false (`config.py:37`) and `auth.py:209-217` only issues a
  challenge when that flag is on. In this environment every login returns a token
  directly; the 2FA step (and `POST /api/auth/login/verify-otp`) cannot be reached from
  the browser. Make the flag reflect `mock_login_otp` or enable it for the demo.

### Minor observations (P3, not blocking)
- Signed-out header CTA says **"Agency sign-up"** (`site-header.tsx:125,200`) although
  individual signup is open.
- After signup, "Go to sign in" does not carry the email (`signup-form.tsx:514,541`),
  although login supports `?email=` and the reset flow prefills it.
- At 390px the account email breaks mid-domain (`.c` / `om.`) due to `break-all`
  (`account-view.tsx:814`).
- Mobile OTP boxes are 40px wide and left-aligned (6×40 + gaps in 350px), below the
  44px touch-target recommendation (`otp-field.tsx:129`).
- Mock `/api/auth/forgot-password` returns `resetToken` for existing emails only
  (`auth_ext.py:229-241` + `mock_provider.py:414-431`); useful for demo, but it
  re-enables account enumeration despite the generic message — ensure live mode never
  serializes the token.
- "Demo mode is on — your verification code is 1234" renders with the `1234` visually
  jammed against "is" on mobile (DOM text has a space; cosmetic kerning only).

## Flow evidence

### 1) Individual signup (`qa.auth.1798654764847@example.com`, `QaPass@123`)
1. `/auth/signup` → **Individual** tab (only 6 inputs + terms). Fill first/last/email/
   mobile `1748813056`/password/confirm, check terms → **Create my account**.
2. Lands on "Check your inbox."; 6 OTP boxes (`aria-label="Digit n of 6"`,
   `inputmode=numeric`), heading receives focus (`H1#`), demo code 1234 visible.
3. Short code `12` → "Enter the 4–6 digit code from your email." (`role=alert`).
4. **Send a new code** → status "We sent a fresh code. Check your inbox." + button
   "Send a new code (60 s)" disabled (rate limits off; 200 from `/api/auth/otp/resend`).
5. `1234` distributes to 4 of 6 boxes; **Verify & create account** → "You're all set."
   (heading focused) → **Go to sign in** → login → lands `/account`; localStorage
   `uddol.session.v1` has `token,user,expiresAt,refreshToken`; account type `Individual`.
6. Also verified: duplicate email → 409 "This email is already registered. Please sign
   in."; wrong OTP → inline error + retry succeeds; terms required error links/focus
   the checkbox.
Screenshots: `01`–`08`, `60`–`63`.

### 2) Login
- `/auth/login?next=/account`: empty submit → error summary (role alert/assertive, 2
  links) focused; link focuses `#login-email`; `aria-invalid=true`.
- Bad password → 401 "Invalid email or password.", stays on `/auth/login?next=/account`,
  no session stored.
- **Continue with Google (demo)** → 200 → `/account`; "Signed in as
  demo.google@example.com", type Individual; demo note present.
- Reload → still signed in ("Welcome back, Demo."); header "Hello, Demo" + Sign out.
- Header **Sign out** → revokes `/api/auth/logout`, clears local+session storage,
  routes `/`; `/account` then "You're not signed in."
- `?next=/account` login → `/account`; reload persists. Unsafe
  `next=https://evil.example/phish` → lands `/account` (sanitized).
- Unchecking "Remember me on this device" → `sessionStorage` only; reload persists;
  logout clears both stores.
Screenshots: `10`–`15`, `44`–`45`.

### 3) Account dashboard
- On load calls `GET /api/auth/session` (200, Bearer present), then `/api/account`,
  `/api/account/bookings`, `/api/account/travellers`; renders "Your session is
  confirmed with the server."
- Profile: PATCH sets title/name/company/address/phone; title/name/company/address
  persist after reload — **phone fails (D1)**. Header greeting stale (D4).
- Bookings: empty state "No bookings yet." + Search flights CTA; nav count 0.
- Travellers: add `Mr Rahim Uddin` (adult, 1990-01-01, BD, M, 01712345678) → POST 200,
  "Rahim saved to your travellers.", list row shows details, nav Travellers (1).
  Remove → inline confirm group `aria-label="Remove Mr Rahim Uddin?"` ("Remove Rahim?
  Remove Keep") → DELETE 200 → empty state, status "Rahim removed from your
  travellers.", focus moved to `H2#travellers-heading`.
Screenshots: `20`–`27`, `08`.

### 4) Agency signup (`qa.agency.1798655015896@example.com`, `QaPass@123`)
- `/auth/signup` defaults to agency: 18 visible inputs/selects (16 upstream fields +
  confirm password + terms), title options MR/MRS/MS/DR.
- District/zone disabled until parent chosen; division `DHAKA` → 13 districts; district
  `DHAKA` → 13 zones; changing division resets and disables district/zone.
- Filled title/name/email/mobile/password/confirm/company/trade licence/civil aviation/
  NID/passport/division/district/zone/address/zip/terms → OTP → 1234 → verified →
  "Go to sign in" → login → `/account`: "Travel agency", company
  "QA Travels & Tours Ltd", title MR, address persisted, profile phone shows mobile.
Screenshots: `30`–`33`.

### 5) Forgot / reset password
- `/auth/forgot-password`: empty submit summary; unknown email → generic "If an
  account exists for this email…" and **no** reset link; known email → same message plus
  "Demo mode — no email is sent; the reset link is shown here instead" +
  **Continue to reset password** (`/auth/reset-password?token=…&email=…`).
- Reset page shows "Choose a new password." + email context; weak password → summary
  "Password does not meet all five rules yet."; `QaPass@456` twice → "You're set to
  sign in." (heading focused) → **Sign in** link `/auth/login?email=…` (prefilled).
- Old password fails 401; new password logs in to `/account`; reusing the reset link →
  "This reset link has expired."; `/auth/reset-password` without token → "This reset
  link is incomplete."
Screenshots: `40`–`47`.

### 6) Session handling
- Tampered token → 401, storage cleared, signed-out CTA; **expired copy missing (D2)**.
- `localStorage.clear()` → "You're not signed in." + Sign in / Create account.
- Synthetic expired `expiresAt` → cleared on `/`; header shows Sign in on page load.
- Logout revokes server-side: token used before logout = 200 on `/api/auth/session`;
  after logout = 401.
- Cross-tab: second tab open signed-in; sign out in first → second tab header switches
  from "Hello, QaEdit / Sign out" to "Sign in / Agency sign-up" (storage event).
Screenshots: `50`–`53`.

### 7) Mobile 390px + keyboard a11y
- 390×844 (`isMobile`, touch): `/auth/login`, `/auth/signup` (agency + individual),
  `/auth/forgot-password`, `/auth/reset-password` (with and without token), signup OTP,
  signup done, `/account` signed-out and signed-in → **scrollWidth == innerWidth (390),
  overflow 0 on all**. OTP boxes: x=20,66,112,158,204,250, w=40. No overlapping/clipped
  text on visual inspection. Screenshots `m01`–`10`.
- Keyboard smoke: first Tab = "Skip to main content" (fixed, 179×44, visible); Enter →
  `#main` focused. Empty signup submit → 15-error summary `role=alert`,
  `aria-live=assertive`, focused; every link focuses its field (sample terms →
  checkbox, email → input, title → select). Tabs arrow-key roving works
  (ArrowRight/Left moves focus + selection + `aria-labelledby`). OTP boxes labelled
  "Digit n of 6", fieldset legend "Verification code"; typing auto-advances; Backspace
  navigates back and deletes (with normal typing cadence). Login tab order: skip link →
  logo → Back to home → email → Forgot password → password → Show password → remember
  → Sign in. Password toggle exposes `aria-pressed` and swaps Show/Hide + input type.
  **Fail:** server OTP error focus (D3). Screenshots `a01`–`a05`.

## Console / network errors
- **No `pageerror` / uncaught JS exceptions** in any run. No failed requests, no CORS,
  no 5xx.
- Only browser-generated "Failed to load resource" console entries for intentional
  HTTP errors: `401 POST /api/auth/login` (bad password), `401 GET /api/auth/session`
  (tampered token), `400 POST /api/auth/reset-password` (weak/reused token),
  `409 POST /api/auth/register/individual` (duplicate email), `400 POST
  /api/auth/verify-otp` (wrong OTP). Expected, not defects.
- All account/auth calls carried `Authorization: Bearer …` when signed in. No rate-limit
  429s observed (limits off).

## Gaps / not covered
- 2FA login UI could not be exercised in this env because `MOCK_LOGIN_OTP=false`
  (capability mismatch D6); only source inspection of `login-form.tsx`/`verify_login_otp`.
- Live provider mode (non-mock) and real email/reset delivery not tested.
- Actual one-hour token expiry not waited for; used synthetic `expiresAt` and tampered
  tokens. Refresh-token rotation is not wired in the account UI, not exercised.
- Account lockout / OTP attempt guard and 429 cooldowns not tested (rate limits off).
- Chromium only; no Firefox/WebKit, no screen-reader (NVDA/VoiceOver) pass.
- Not tested: Google real OAuth, account deletion, email change, password change from
  within account (no such UI).

## Artifacts
- Screenshots: `docs/reverse-engineering/qa-shots/auth/` (`01`–`08` signup/login,
  `10`–`15` login, `20`–`27` account, `30`–`33` agency, `40`–`47` reset,
  `50`–`53` session, `60`–`63` validation/focus, `a01`–`a05` a11y, `m01`–`m10` mobile).
- Raw run results: `/home/rownak/.hermes/cache/scratch/qa-auth/result-t*.json`;
  runner scripts in the same directory (outside repo).
- Test accounts (ephemeral mock memory): individual
  `qa.auth.1798654764847@example.com` / now `QaPass@456`; agency
  `qa.agency.1798655015896@example.com` / `QaPass@123`; Google demo
  `demo.google@example.com`; several disposable `qa.mobile.*`, `qa.otpwrong.*`,
  `qa.focus.*`, `qa.kbd.*` users.
