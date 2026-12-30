# 05 — Auth frontend and session experience

## Purpose

Document Uddol's current auth surface (signup, OTP, login, forgot-password, session, account/logout) as implemented, map frontend fields to the two provided flybookingbd endpoints, and compare with the FlyGhuri reference in `docs/research/07-flyghuri-auth/report.md`. Backend files are cited only where they determine browser behaviour.

## How it works (with evidence)

**Shell and routes.** `/auth/layout.tsx` replaces marketing chrome with a split screen: a dark aside (hidden below `lg`) and a centred card (`src/app/auth/layout.tsx:12-107`). Each route is a thin wrapper around a client form (`src/app/auth/{login,signup,forgot-password}/page.tsx:1-8`). All auth pages and `/account` are `noindex,nofollow` (`src/content/seo.ts:87-113`, `src/lib/seo.ts:29-32`). There is no signed-in redirect, no `?redirect=` support, and no `/auth/reset-password` route.

**Signup.** `SignupForm` (`src/components/auth/signup-form.tsx:229`) has `form | otp | done` states (`:232,257`). The form is one long page, not a wizard: 01 "Who you are" (`:708-893`), 02 "Your agency" (`:895-940`), 03 "Licence & address" (`:942-1077`). A two-button account-type switch defaults to **Travel agency**; **Individual** is a "coming soon" card with no fields and a button back to agency (`:233,637-693`). Switching tabs preserves agency state because values live in the parent component.

Required fields: `title` MR/MRS/MS/DR (`:711-728`), `firstName`, `lastName` (`:729-754`), `email` (`:758-770`), `mobile` with fixed `+880` prefix, digits-only capped at 10 (`:771-789`), `password`/`confirmPassword` with eye toggles (`:792-848`), `companyName`, `tradeLicenseNumber`, `civilAviationLicenseNumber` (`:896-939`), `nidNumber` (numeric input) and `passportNumber` (auto-uppercased) (`:944-970`), cascading `division` → `district` → `zone` (`:972-1045`), `address`, 4-digit `zip` (`:1047-1076`), terms checkbox (`:1079-1112`). Geo data is hard-coded sample data: 8 divisions/64 districts, zones for only 14 districts, fallback `[district]` for the rest (`src/lib/bd-geo.ts:5-74`); all values are uppercase names.

Client validation (`:112-143`): non-empty required text, email regex, `/^\d{10}$/` mobile (`:120`), five password rules, confirm match, all geo selects, `/^\d{4}$/` zip, terms accepted. Password rules are a live checklist — "8+ characters", upper, lower, number, any non-alphanumeric `[^A-Za-z0-9]` — with a debounced "N of 5 rules met" live region (`:73-83,285-288,850-887`). `Auto-generate` builds a 16-char password from four classes with `crypto.getRandomValues` and rejection sampling, fills and reveals both fields, clears their errors (`:85-110,807-831`). There is no strength meter.

Submit validates, bumps an error-summary token, then `POST /api/auth/register` with `payloadFrom(form)` (`:309-336,145-164`). On `status:true` it writes `uddol.signup.pending = {email}` in sessionStorage (`src/components/auth/pending-email.ts:5,38-46`), keeps `serverMessage`, and enters OTP. 429 starts a cooldown from `retry_after`/`Retry-After` (`:333`; `use-cooldown.ts:23-27`). Other failures show a focused alert (`:697-706`).

**OTP.** Four single-digit boxes, numeric, `autocomplete="one-time-code"` on the first, paste/auto-advance/backspace (`:519-550`); strictly 4 digits (`:344`). Copy: "We sent a 4-digit code to {email}" and "Step 2 of 2" (`:494,502-505`). Submit is `POST /api/auth/verify-otp` `{email, otp}` (`:338-367`). Success clears pending state and shows `done`; failure focuses box 1 and shows the API message. Resend (`:369-382`) has no dedicated endpoint: it re-POSTs `POST /api/auth/register` with the full form. It exists only when `hasPayload` is true in this mount (`:593-604`), so after reload it is hidden and the user must "Re-enter details" (`:384-395`). A `demoMatch` regex extracts `use (\d{4})` from `serverMessage` and displays the code (`:489,512-517`). The `done` card says login info is emailed and shows "Go to sign in" only if `/api/meta` reports `loginAvailable` (`:451-486`).

**Login.** `LoginForm` fetches `/api/meta`; `unavailable = meta !== null && !meta.loginAvailable` (`src/components/auth/login-form.tsx:39-53`). When unavailable, inputs/button are disabled with an `AvailabilityNotice` (`:121-126`); if meta fails to load, `meta` stays null and the form remains enabled. Fields: email, password (eye toggle), "Remember me on this device" default **on** with "Unchecked keeps you signed in for this tab only" (`:30,195-211`), Forgot password link. No Google button. Submit posts `{email, password, remember}` (`:55-73`); success requires `data.access_token` or `data.token`, builds a user from `data.user` or `{email}`, calls `setSession(..., {persist: remember})`, and `router.push("/account")` (`:80-96`). Missing token and server errors render inline (`:75-79,224-233`). Live mode returns 501 "Login is not connected yet." when no login path is configured (`backend/app/upstream.py:108-111`); mock mode reports `loginAvailable:true` (`backend/app/main.py:362-374`) and returns `access_token` (`backend/app/mock_provider.py:111-139`).

**Forgot password.** `unavailable = meta !== null && meta.resetAvailable !== true` (`src/components/auth/forgot-password-form.tsx:47`), with notice (`:90-95`). It posts `{email}` to `/api/auth/forgot-password` (`:49-70`). Backend hard-codes `resetAvailable:false` (`main.py:373`) and always returns 501 (`backend/app/routers/auth.py:166-171`), so this screen is a dead end once meta loads; before then, or if meta fails, submit yields the 501 message.

**Session.** `src/lib/session.ts` stores `{token, user}` under `uddol.session.v1` in localStorage (persist) or sessionStorage (`:3-10,127-150`). Sanitisation: non-empty token ≤8192; user object with trimmed non-empty email ≤254; optional `title/firstName/lastName/companyName` ≤200 chars, over-length invalidates the whole session (`:19-57`). There is no expiry, issued-at, or server verification field. Reads check local then session storage, delete invalid entries, cache by raw string pair (`:96-125`). `setSession` removes the other copy and legacy `uddol.session` (`:139-146`); `clearSession` wipes both (`:152-161`). `useSession` wraps this in `useSyncExternalStore` with a `ready` flag (`src/lib/use-session.ts:12-16`). Types: `src/lib/types.ts:85-98`.

**Header and account.** `SiteHeader` shows a spacer until `ready`, then "Hello, {firstName}" or email linking to `/account` plus "Sign out", or Sign in / Agency sign-up (`src/components/site-header.tsx:20,84-120`; mobile `:157-192`). Sign out is local-only: `clearSession(); router.push("/")` (`:50-54`). `AccountView` shows a skeleton while loading (`src/components/account-view.tsx:15-22`), a signed-out state (`:24-47`), or the profile: name joined from title/first/last, email, company or "—", hard-coded "Travel agency", "Preview session" and "not server-verified yet" copy, and sign out (`:49-117`). No profile editing or data fetch exists.

**API client.** `apiFetch` calls `NEXT_PUBLIC_API_BASE_URL` (default `http://localhost:8000`) directly from the browser, no cookie credentials (`src/lib/api.ts:3-5`); FastAPI CORS allows `allow_credentials=False` (`backend/app/main.py:377-385`). Envelope = body with boolean `status` and string `message`; otherwise "unexpected response" (`api.ts:19-23`). 25 s timeout, abort handling, network/timeout messages, `retry_after` from body or header (`:25-137`); `postJson` wraps POST (`:139-141`).

**Field mapping.** The form sends exactly the 16 documented fields, camelCase with `NID_Number` (`signup-form.tsx:145-164`). `RegisterRequest` uses matching aliases, `extra="forbid"`, strips strings, lowercases email, normalises mobile, uppercases title (`backend/app/schemas.py:25-86`); `to_upstream()` dumps `by_alias`, so the provider payload is identical (`schemas.py:85-86`). `nidNumber` becomes `NID_Number`; `terms`, `confirmPassword`, visibility flags and UI never leave the form. OTP posts `{email, otp}` and is forwarded as-is after lowercasing email (`signup-form.tsx:351-354`, `routers/auth.py:87`, `schemas.py:89-99`). All provided fields are used; none missing.

## Key facts / invariants

- Only register (`/register`) and OTP verify (`/register/register_otp_verify`) reach the provider (`README.md:75-78`, `routers/auth.py:45-141`).
- Register is the OTP send; resend re-registers (`signup-form.tsx:369-382`).
- OTP: 4 digits client-side, 4–6 backend, 4 in provider sample (`docs/api/flybookingbd-auth.md:64`, `schemas.py:93`).
- Login and reset are unavailable in live mode; both are gated through `/api/meta` (`main.py:362-374`).
- Session is client-only, unexpired, unverified, JS-readable; "remember" only chooses storage (`session.ts:127-150`). The mock token TTL (3600 s, `mock_provider.py:21`) is ignored client-side.
- Auth pages are noindex; login always lands on `/account`.
- Forms use accessible error summaries with focus management (`error-summary.tsx:21-57`), per-field `aria-invalid`/`aria-describedby`, and proper password autocomplete.

## Gaps, risks, inconsistencies

1. **Title DR** is offered (`signup-form.tsx:725`) but backend accepts only MR/MRS/MS (`schemas.py:41`) → 422.
2. **Mobile drift**: client accepts any 10 digits (`:120`); backend requires `1[3-9]\d{8}` (`schemas.py:29,54-62`).
3. **Resend re-registers**: upstream may 409 or reset OTP; hidden after reload (`hasPayload`), and not client rate-limited. Only escape is re-entering the form.
4. **Forgot-password permanently dead** (501 and disabled), with no reset-password route to receive a future token.
5. **Live login permanently dead** (501 and disabled); if meta fails, controls look live and only fail on submit. No guidance beyond "check your inbox".
6. **Demo OTP leak heuristic**: any message containing "use 1234" is highlighted (`signup-form.tsx:489,512-517`).
7. **Policy drift**: frontend requires 5 classes (any non-alphanumeric, so space counts) and no max length; backend only 8–128 chars (`schemas.py:31,71-78`).
8. **`remember` is not forwarded** to the provider (`routers/auth.py:150`), unlike FlyGhuri; it only selects storage, matching the UI hint.
9. **No expiry/verification/revocation**: any stored token ≤8192 chars counts as signed in; sign-out is local; account/header never validate.
10. **Token in Web Storage** is XSS-exfiltratable; CORS forbids cookies today. Password sits in React state and can be revealed by the generator.
11. **Geo dataset sample-grade**: zones only for 14 districts; others send district name as zone (`bd-geo.ts:51-74`), probably not what the provider expects.
12. **Validation gaps**: names have no charset/max (backend 80); email regex loose; terms consent is draft copy ("draft Terms/Privacy") and sharing consent is not transmitted (`signup-form.tsx:1091-1106`).
13. **Product gaps vs FlyGhuri**: no working individual signup, Google OAuth, login OTP/2FA, refcode, document upload, review step, or post-login redirect; the 2FA/Google/individual items need product decisions.
14. `/api/meta` is fetched per form with no shared cache; failure is indistinguishable from loading and silently enables unavailable actions.

## Open questions

- Upstream login endpoint, payload, response shape (`access_token` vs `token`, user fields, expiry/refresh), OTP challenge, `rememberMe` semantics?
- Is register idempotent for resend, or is a separate resend call required? What happens when the email is already verified?
- Are `DR` titles and non-`1[3-9]` mobiles valid upstream? Real password/name/address limits?
- Is `zone` a name or code? Which districts have zones? Is there a division/district/zone API to replace sample data?
- Does the provider support individual signup, forgot/reset, verify-token, logout, Google OAuth, or verify-email-before-register?
- Is 4-digit OTP guaranteed, or should the UI accept 6? Should consent be recorded server-side before final legal copy?

## Files read

- `src/app/auth/layout.tsx`, `src/app/auth/{login,signup,forgot-password}/page.tsx`
- `src/components/auth/{signup-form,login-form,forgot-password-form,password-field,pending-email,availability-notice,error-summary}.{tsx,ts}`, `use-cooldown.ts`
- `src/lib/{api,session,use-session,types,bd-geo,seo}.ts`, `src/content/seo.ts`
- `src/app/(site)/account/page.tsx`, `src/components/account-view.tsx`, `src/components/site-header.tsx`
- `docs/api/flybookingbd-auth.md`, `docs/research/07-flyghuri-auth/report.md`, `README.md`
- Backend: `backend/app/{schemas.py,routers/auth.py,upstream.py,main.py,mock_provider.py}`
