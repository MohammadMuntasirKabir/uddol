# WS6 — auth-account (implementation note)

**Status:** the builder agent was interrupted (delegation owner exited) just before writing this note; its code changes
had already landed and were verified by the superbrain during integration (tsc/eslint clean, auth E2E 8/8 green,
live-mode server behaviour checked with curl). Findings listed here are from reading the landed code + checks.

## Findings addressed (from docs/audit/PLAN.md)

- **UI-01 / PROD-04 / QA-07** — login and forgot-password read `/api/meta` and, when `loginAvailable === false` /
  `resetAvailable === false`, show an upfront, plain-language notice and disable the submit button
  (`availability-notice.tsx`, verified live-mode: both disabled with "Online sign-in isn't open yet…").
- **PROD-04 (success step)** — the signup done step checks `meta.loginAvailable`: when sign-in is connected it offers a
  "Sign in" link; when not, it explains that login opens when the provider endpoint is connected and that details
  arrive by email. E2E covers both modes.
- **PROD-02** — the consent checkbox now names the **draft** Terms and draft Privacy Policy (linked) and states that
  registration details are shared with the booking partner for verification; `terms` is bound to the checkbox with
  `aria-invalid`/`aria-describedby`.
- **QA-01** — OTP step survives reload/Back: `pending-email.ts` stores `{ email }` in `sessionStorage`; on mount the
  form resumes the verify step for that email; "resend" is only offered when the full form payload is still in memory
  (otherwise the copy asks the user to re-enter details), so the password is never persisted.
- **A11Y-01 / UI-15 / A11Y-15** — `error-summary.tsx` renders a focusable, linked error summary; every invalid field gets
  `aria-invalid` + `aria-describedby` pointing at its error; focus moves to the summary (or first invalid field) on
  failed submit; OTP inputs/errors follow the same pattern.
- **A11Y-05** — password rule checklist now shows "Met" / "Not met" text (not colour only), ticks are hidden from AT, and
  a polite live region announces "N of 5 password rules met."
- **FE-12 / SEC-15** — password generator uses `crypto.getRandomValues`; length 16 with the five rules.
- **A11Y-09** — account-type switch is a pair of `aria-pressed` buttons (no role=tab misuse).
- **UI-14** — auth aside is `lg:sticky lg:top-0 lg:h-screen lg:self-start` instead of stretching to the form height.
- **A11Y-07 / SEO-13(a11y) / A11Y-13** — auth layout has one `<main>`, each form has a single H1, Bengali wordmark
  wrapped with `lang="bn"`.
- **PROD-15** — user-facing copy no longer names the provider or contains placeholder notes; placeholders use
  `you@example.com`.
- **FE-09** — `use-cooldown.ts`: 429 responses use `retryAfter` to show "Too many attempts… try again in N s" and keep
  the submit disabled until the countdown ends; E2E checks retry-after 30 is surfaced and no session is written.
- **FE-07 / QA-08 / SEC-06(ui)** — login requires a token string in the envelope (`access_token` or `token`; otherwise
  an error, never a fabricated session) and calls `setSession({ token, user }, { persist: remember })` so
  "Remember me" switches between localStorage and sessionStorage; E2E verifies both paths and sign-out clearing.
- **Account** — `account-view.tsx` keeps the "Preview session" explanation: browser-local, not checked with a server,
  other devices won't see it.

## Files changed

`src/app/auth/layout.tsx`, `src/app/auth/{signup,login,forgot-password}/page.tsx`,
`src/components/auth/{signup-form,login-form,forgot-password-form,password-field}.tsx` (rewritten/hardened),
new `src/components/auth/{availability-notice,error-summary,pending-email,use-cooldown}.tsx|ts`,
`src/components/account-view.tsx`, `src/app/(site)/account/page.tsx`
(plus superbrain integration edits: `metadataFor` exports, `border-line-strong` on secondary link, focus outline tokens).

## Checks run (superbrain, after integration)

- `npx tsc --noEmit` → exit 0; `npm run lint` → exit 0.
- Playwright suite (28 tests, production build): `auth.spec.ts` 8/8 passed — empty-submit validation (no API call),
  OTP wrong→right flow with mocked register/verify, success step with/without loginAvailable, login & forgot
  unavailable states (disabled + notice), remember-me persistence + sign out, session-scoped session without remember,
  429 retry-after with no session written.
- Live mode server: `/api/meta` → `loginAvailable:false, resetAvailable:false`; `/api/auth/login` → `501` envelope.
- Mock mode server: register → verify (bad 400, `1234` 200) → login returns `access_token` + user (curl run end-to-end
  against a throwaway :8021 instance, then stopped).

## Deviations / left for superbrain / risks

- `signup-form.tsx` remains a large single file (~1,100 lines; FE-13 refactor was optional and skipped).
- Route `metadata` exports added by the superbrain (`metadataFor("signup" | "login" | "forgotPassword" | "account")`).
- Auth E2E flows intercept `/api/**`; no live registration POST is ever made by tests.
- Session is still browser-local display state until the provider login endpoint lands (documented accept-risk in
  `docs/SECURITY.md`).
