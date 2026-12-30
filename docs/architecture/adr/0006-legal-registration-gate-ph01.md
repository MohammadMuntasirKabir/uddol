# ADR 0006 — Legal-registration gate PH-01

- **Status:** Accepted; **gate closed by default** (`LEGAL_PAGES_FINAL=false`)
- **Date:** 2026-12-31
- **Scope:** `backend/app/config.py`, `routers/auth.py`, `main.py` (`/api/meta`),
  `compose.yaml`, `.env.production.example`, `DEPLOYMENT.md`

## Context

Live agency registration (`POST /api/auth/register`) forwards a substantial
KYC bundle to the provider: company name, trade licence number, civil aviation
licence number, NID number, passport number, division/district/zone, address,
zip, contact and password. The frontend collects explicit terms consent
(`termsAccepted`, `termsVersion`).

The Terms of Service, Privacy Policy and Cancellation Policy pages are still
drafts written during the build ("placeholder" stamps on the legal pages), and
the client's counsel has not signed them off. Collecting and transmitting
NID/passport data under unapproved terms is a compliance exposure, not a
technical bug. It is also the one live-mode write that is actually wired and
tested — so it is the one that could go live accidentally.

Options that were rejected early: deleting the registration flow (loses the
only working live path), hiding the button only in the UI (a direct POST still
reaches the provider), or relying on the checkbox (a checkbox is not a legal
review).

## Decision

Add a **server-side, default-closed feature gate** for live agency
registration:

1. **Config flag.** `LEGAL_PAGES_FINAL: bool = False` in `Settings`,
   documented in `backend/.env.example`, `.env.production.example`,
   `compose.yaml` and `DEPLOYMENT.md`.
2. **Enforced in the live branch only.** At the top of the register handler:

   ```python
   if not _is_mock(request) and not settings.legal_pages_final:
       return _error(request, 503,
                     "Agency registration is temporarily paused while our legal "
                     "terms are finalised. Please check back soon.",
                     error_code="REGISTRATION_LEGAL_PENDING")
   ```

   The provider is not called; no payload is stored; the response uses the
   standard error envelope with `request_id`.
3. **Mock mode is unaffected.** A mock signup is a local demo identity that
   never leaves the process and does not assert a real agreement; blocking it
   would break the demo flow without protecting anyone.
4. **The UI is told.** `/api/meta` exposes
   `capabilities.registrationOpen = (mode == "mock" or legal_pages_final)`,
   and `capabilities.individualSignup` remains mock-only. The signup form reads
   `/api/meta` and disables/annotates the agency path when registration is
   closed (the availability notice is shared with the auth forms).
5. **Consent is logged, not stored.** When `termsAccepted` is true, the
   handler logs `auth_consent accepted=true version=<termsVersion or
   unspecified> email_key=<hash> request_id=<id>`. `termsAccepted` and
   `termsVersion` are excluded from the provider payload.
6. **Opening the gate is an explicit deployment action.** Set
   `LEGAL_PAGES_FINAL=true` in the API environment and restart. There is no
   runtime toggle and no client-side switch. `DEPLOYMENT.md`'s release checklist
   requires legal sign-off and a review of the final Terms/Privacy URLs first.
7. **Tests pin both sides.** `test_auth_ext.py`, `test_error_codes.py`,
   `test_core_units.py` and `test_quality_guards.py` assert the `503
   REGISTRATION_LEGAL_PENDING` response, that the provider is not called, that
   `LEGAL_PAGES_FINAL=true` opens the path, and that mock mode is unaffected
   regardless of the flag.

## Consequences

Positive:

- A live deployment cannot collect NID/passport data before the legal pages
  are finalised, even if a client or a script POSTs directly.
- The failure mode is explicit and user-facing ("temporarily paused"), not a
  generic 500, and it is testable and greppable.
- The gate is one environment variable with a documented procedure; no code
  change is needed to open it after sign-off.
- `/api/meta` lets the UI stay consistent without hard-coding mode checks in
  components.

Negative / accepted:

- The gate is **only** on agency registration. Individual registration is
  mock-only, so it is not gated; password reset, login and all reads are
  unaffected. If a future provider exposes individual signup, it needs its own
  review (and likely the same gate).
- Consent is only logged. There is no persistent record of which version a
  user accepted; adding one requires a durable store (see ADR 0004's migration
  path).
- `LEGAL_PAGES_FINAL` names a legal state, not a technical one; it can be set
  incorrectly by an operator. The code cannot verify that counsel actually
  reviewed the pages.
- A closed gate makes the live demo's only write path return 503. That is the
  intended trade-off: live read surfaces still work, and the mock demo covers
  the full journey.
- Mock signup still accepts NID/passport fields in the form for shape parity;
  users may type real data into a demo. The UI labels the form as sample and
  the mock stores it in memory only, but this remains a user-education issue,
  noted in `docs/SECURITY.md`.

## Alternatives considered

- **Remove the registration form until legal is ready.** Safest, but loses the
  only live provider integration and the tests that keep it honest. Rejected.
- **Client-side only (hide/disable the button).** Trivial to bypass with a
  direct POST; rejected as security theatre.
- **Require only a ticked consent checkbox.** No legal effect while the
  documents are drafts, and the provider would still receive the data. Rejected.
- **Gate all of live mode behind a flag.** Would hide the working registration
  path and make the capability map less precise; the specific risk is one
  endpoint.
- **Store consent records before enabling.** Correct long-term, but needs the
  Redis/DB migration first; the gate is the interim control and the logging is
  the minimum evidence trail.
