# Security findings and hardening plan

- **Review date:** 2026-12-31 (Asia/Dhaka)
- **Scope:** current working tree of the Next.js web app + FastAPI gateway
  (mostly mock-preview surface), docs/config, lockfiles and tracked files.
- **Severity summary:** **0 Critical, 0 High, 3 Medium, 10 Low, 1 Info.**
  No high/critical code-execution or live-account-takeover path was found in
  the current scope. Three Medium items are the visa-inquiry legal gap,
  browser-stored tokens combined with `unsafe-inline` CSP (accepted), and
  draft legal documents (accepted, launch-blocking).
- **Method:** source/route review, config review, `npm audit` and `pip-audit`,
  tracked-file secret pattern scan. No live provider calls, no exploitation
  against running servers, no load tests.

## 1. Findings register

| ID | Sev | Title | Status | Evidence | Recommendation |
|---|---|---|---|---|---|
| F-01 | Medium | Live visa inquiries collect PII without the PH-01 gate | Fixed (2026-12-31) | `POST /api/visa/inquiries` now returns `503 LEGAL_PENDING` in live mode while `LEGAL_PAGES_FINAL=false` (`backend/app/routers/verticals.py`, covered by `tests/test_quality_guards.py::test_live_visa_inquiry_is_gated_until_legal_pages_final`); mock mode keeps the consent-gated sample inquiry flow. Remaining launch work: complete the privacy notice/legal basis for this collection, confirm retention, and move `_INQUIRIES` to a durable, access-controlled store with deletion/export before real use; never expose an inquiry list endpoint without admin auth. |
| F-02 | Medium | Bearer + refresh tokens in browser storage, with `unsafe-inline` CSP | Accepted (A-1/A-2) | `src/lib/session.ts` stores access + refresh tokens in `localStorage` (`remember me`) or `sessionStorage`; `backend/app/mock_provider.py` issues 1 h access / 30 d refresh tokens; `next.config.ts` CSP allows `'unsafe-inline'` scripts/styles. React escaping is the main XSS control (`json-ld.tsx` escapes `<`). | Migration path is recorded in `docs/SECURITY.md` §4.1: issue `httpOnly; Secure; SameSite=Lax` cookies from FastAPI once live login exists, keep tokens out of JS, validate live tokens with provider on every route, rotate/revoke, add CSRF if cookies are cross-site. Add nonce-based CSP before any third-party script/embed. Until then, treat any XSS as full account compromise; do not widen CSP or add third-party scripts. |
| F-03 | Low | Reset-password per-email limit is keyed by token, not account | Open (live path default 501) | `routers/auth_ext.py` `reset_password()` calls `_enforce_email_limit(request, "/api/auth/reset-password", token)`; `ratelimit.py` hashes that value as the "email" key. The IP limit (10/h) still applies. Live reset is unavailable unless `FLYBOOKING_RESET_PATH` is configured (currently blank → `501 CAPABILITY_UNAVAILABLE`). | Key the per-account limit on the token's resolved account (or remove the email rule for reset and rely on IP + token entropy). Keep IP limit. Add a test that rotating tokens does not bypass the per-account budget. |
| F-04 | Low | Login OTP verification lacks cumulative attempt guard and per-email limit | Open (mock-only) | `POST /api/auth/login/verify-otp` in `routers/auth_ext.py` calls `mock.verify_login_otp` directly; no `AttemptGuard` and no `enforce_email_limit` call. Middleware still applies the IP rule (`RL_LOGIN_IP_PER_15MIN`, 20/10 min). Mock-only; live returns `501`. | When live login-OTP exists, route it through the same guard/single-flight/email budget as signup OTP. For the preview, document that demo OTP `1234` is intentionally public. |
| F-05 | Low | Terms acceptance is optional server-side | Open | `terms_accepted`/`terms_version` are `bool | None` / `str | None` in `RegisterRequest` and `IndividualRegisterRequest` (`schemas.py`); the UI requires the checkbox (`signup-form.tsx`), and the server logs only when `terms_accepted` is true (`routers/auth.py`, `routers/auth_ext.py`). Live agency registration is gated, but the handler would accept `termsAccepted:false` once enabled. | When `LEGAL_PAGES_FINAL=true`, require `termsAccepted is True` and a known `termsVersion`; reject otherwise. Store consent evidence durably (timestamp, version, IP/request ID) outside stdout logs. |
| F-06 | Low | Mock mode exposes reset token in response and fixed OTP `1234` | Accepted preview constraint | `MockProvider.request_password_reset()` returns `{resetToken, expiresAt}`, and `POST /api/auth/forgot-password` returns it in the response body in mock mode (`routers/auth.py`). Demo OTP is `1234`; `MockProvider` hashes passwords with PBKDF2-SHA256 (60k). Mock is refused when `ENVIRONMENT=production`, but any staging/preview with another environment value can expose it. | Keep mock strictly non-public (access list/VPN/basic auth at the edge); never put real PII in a mock deployment. Consider returning a fixed non-secret placeholder instead of a real reset token in mock responses; raise PBKDF2 iterations if mock becomes longer-lived. |
| F-07 | Low | PII lives in process memory with no durable audit/retention | Accepted for preview | Booking passengers/contact (`booking_store.py`, max 1000, terminal retention 24 h), travellers (`account_store.py`, 50/user, 2000 users, process lifetime), mock profiles/passwords (PBKDF2), visa inquiries (500 FIFO, no TTL), search sessions (bounded, TTL), all process-local; mock resets clear everything. No encryption at rest. Auth logs use stdout only. | Before live booking/accounts: move to an encrypted durable store with retention jobs, access control, audit trail, backup/restore and data-subject export/delete. Encrypt sensitive columns (NID/passport/traveller details) and restrict operator access. |
| F-08 | Low | Booking models are over-permissive for future live use | Open | `PassengerIn` uses `extra="allow"`, `passport: dict[str, Any]`, `frequentFlyer: dict | str`; `contact: dict[str, Any]`; `PaymentRequest` uses `extra="ignore"` and accepts only method enum (`routers/bookings.py`). Payload is capped by 64 KiB body limit, stored and returned only to the same owner; React escapes rendered output. No card data is requested/stored. | Before live: replace loose dicts with explicit, length-bounded sub-models; set `extra="forbid"` on payment/passenger endpoints so unexpected card fields are rejected rather than silently ignored; keep the "never collect PAN/CVV" contract. |
| F-09 | Low | `/api/*` bypasses Next headers; API lacks HSTS/CSP/XFO | Open (deployment-dependent) | `next.config.ts` headers apply to Next routes only. If the edge proxy routes `/api/*` directly to FastAPI, those responses get only `X-Content-Type-Options` and `Referrer-Policy` (`main.py`), not HSTS/CSP/XFO/COOP/Permissions-Policy. Next HSTS is emitted only when production build AND `NEXT_PUBLIC_SITE_URL` starts with `https://`. `DEPLOYMENT.md` requires HSTS at the edge. | Configure the edge proxy to add HSTS (and a restrictive CSP/XFO if non-JSON errors can be rendered) for `/api/*`; alternatively add a small FastAPI header middleware. Verify `Strict-Transport-Security` on both HTML and API responses after deploy. |
| F-10 | Low | Rate limits are in-process; no edge limiter in shipped example | Accepted (A-3) | `ratelimit.py`/`guard.py` dictionaries are per worker and reset on restart; Dockerfile/README/CI enforce one worker; the documented Caddy sketch has no rate limit. Restart clears counters. | If abuse is observed, add proxy-level rate limits; before scaling, move limits/OTP guard to Redis with atomic increments and fail-closed behavior. Keep one worker/replica until then. |
| F-11 | Low | CI lacks dependency/secret audit gates; Actions not SHA-pinned | Open | `.github/workflows/ci.yml` runs hygiene, ruff, pytest, typecheck, eslint, build, E2E and `scripts/repo-hygiene.sh` (limited secret patterns) but no `npm audit`, `pip-audit`, gitleaks, or SBOM. Actions use `@v4`/`@v6` tags. `.github/dependabot.yml` exists in the working tree (weekly npm/uv/actions updates) but is untracked, so it is not active in the repo. | Commit the Dependabot config; add `npm audit --omit=dev --audit-level=high` and `pip-audit`/`uvx pip-audit` on the lock-derived requirements; add gitleaks (with history) and a secret-scanning job; pin Actions by commit SHA; generate an SBOM per release. |
| F-12 | Info | Logs use a deterministic truncated email hash; no central alerting | Open | `email_key()` = first 16 hex chars of SHA-256 of lowercased email (`guard.py`); used in auth/rate-limit logs. No body/password/OTP/NID/full email is logged, but a known email can be confirmed from logs. No client IP in auth events; no booking/account/visa mutation logs. | Prefer an HMAC with a deployment secret (pepper) for log pseudonyms; add structured event fields (route/outcome/IP/request_id) and ship to a central store with alerts for 429/OTP-failure spikes and 5xx. Add audit events for booking/account/visa changes. |
| F-13 | Medium | Legal documents are drafts; controller/contact/DPA are placeholders | Accepted / launch blocker (A-5) | Terms, Privacy, Cancellation pages carry "Draft for review — not final legal text" (`src/components/legal-page.tsx`, `content/pages.ts`, `(site)/privacy|terms`); controller and security/privacy contacts use placeholder domains; PH-01 defaults to false and blocks live agency registration; provider DPA/retention not documented in repo. | Do not enable `LEGAL_PAGES_FINAL=true`, live booking, or real payments until counsel signs off Terms/Privacy/Cancellation, a real controller/contact is published, and the FlyBookingBD data-processing/retention terms are confirmed. Close F-01/F-05 as part of that work. |
| F-14 | Low | Account enumeration via registration responses | Open (mock; provider-dependent live) | Mock `register` returns `409 "This email is already registered"` (`mock_provider.py`); live provider envelope messages are passed through (`upstream.py`, `_provider_response`). Rate limits slow but do not eliminate probing. Login failure message is generic in mock. | If enumeration matters for launch, use neutral registration responses (or an email-based flow) and review provider messages. Leave forgot-password generic. Low risk for an agency/individual service, but record the decision. |

### What is working (positive findings)

- **Server-side session validation in mock mode:** every protected route
  depends on `require_user`, which resolves the bearer token to an email via
  `MockProvider.validate_token`; expiry, logout and refresh rotation are
  implemented (`deps.py`, `mock_provider.py`). Live mode fails closed (`401`)
  instead of trusting client storage.
- **No IDOR found:** bookings are loaded with the owner email and foreign IDs
  return `404` (`_load_booking` → `BookingStore.get(..., owner)`); travellers
  are keyed by owner; account data is derived from the token's email. Booking
  and traveller IDs are random (`bkg_`, `trv_`), and search-session IDs are
  UUID4 hex.
- **Price integrity:** booking creation ignores client-supplied totals and
  recomputes from the server-side search session; fare changes recompute from
  stored context; payment amount comes from the stored booking; PNR/payment/
  invoice IDs use `secrets`.
- **No card-data flow:** mock payment takes only a method enum, stores no PAN/
  CVV, and no real payment provider is connected.
- **Request limits:** 64 KiB body cap, JSON-only for matched POST/PUT/PATCH,
  Pydantic lengths, rate limits with `Retry-After`; malformed bodies do not
  consume the per-email quota (email limits run after validation).
- **No injection sink / no SSRF:** React escaping, escaped JSON-LD, no
  eval/shell/SQL; provider URL and paths are config-validated, redirects
  disabled, no user-supplied URL; SSR API base comes from env only and path
  params are URL-encoded.
- **Error hygiene:** generic 500 envelope, no stack traces, docs/redoc/openapi
  disabled in production, `/api/health` hides mode in production, `X-Powered-By`
  removed, uvicorn server header off.
- **Secrets & dependencies:** zero secrets in 574 tracked files; `npm audit`
  (prod + full) and `pip-audit` (runtime + full) report zero known
  vulnerabilities; lockfiles enforced with `npm ci`/`uv sync --frozen`.
- **Admin-less:** no admin route/role; no endpoint lists all users, bookings or
  visa inquiries.

## 2. Accepted-risk summary

Full decisions live in `docs/SECURITY.md` §4. Quick index:

| Ref | Accepted risk | Why acceptable now | Review trigger |
|---|---|---|---|
| A-1 | Browser-stored bearer + refresh tokens (no cookie session) | Live login/session contract does not exist; mock tokens are server-validated and demo-only | Provider supplies login/introspection; migrate to httpOnly cookie + CSRF review |
| A-2 | CSP allows `'unsafe-inline'` | Next.js inline bootstrap/RSC requires it without a nonce; no third-party scripts | Before any third-party script/embed; nonce CSP with strict-dynamic |
| A-3 | In-memory rate limit / OTP guard | Single-worker launch topology; bounded state; resets accepted | Horizontal scaling/second replica → Redis; restart abuse observed |
| A-4 | Mock auth / mock booking / mock payment / live provider not connected | Preview scope; production refuses mock mode; no real money or tickets | Live login, booking, payment integration → replace stores and add audit |
| A-5 | Legal drafts + PH-01 gate | Prevents live agency registration until sign-off; UI shows paused state | Only enable `LEGAL_PAGES_FINAL` after counsel sign-off and F-01/F-05 closure |
| A-6 | In-memory PII stores / no durable audit | Preview data; bounded caps; no real customer data intended | Any real user data or live booking → durable encrypted store + retention/audit |
| A-7 | In-process only, no edge rate limit in example | Can be added at proxy without app change; low current traffic | Before public launch/abuse → enable proxy limits |
| A-8 | Actions tag-pinned / no audit CI | Lockfiles enforced; audits clean at review date; Dependabot config present but untracked | Before launch → SHA-pin actions, add audit/secret scanning, commit Dependabot |

## 3. Pre-release hardening plan

### Before any public traffic (P0)

1. Keep `ENVIRONMENT=production`, `FLYBOOKING_MODE=live`,
   `LEGAL_PAGES_FINAL=false`, exact `FRONTEND_ORIGINS`, `TRUSTED_PROXIES`
   set and `RATE_LIMIT_ENABLED=true`; verify mock mode cannot start in prod.
2. Decide F-01 (visa inquiry gate or legal basis); never deploy a mock-mode
   instance to a public URL with real-looking data.
3. Edge: TLS + HSTS on HTML **and** `/api/*`, HTTP→HTTPS redirect, request body
   cap, route `/api/*` to API, publish only 80/443, keep 8000/3000 private.
4. Confirm `/docs`, `/redoc`, `/openapi.json` return 404 and `/api/health`
   hides mode in production.
5. Verify CSP/headers on production build (`next build` + `next start`), not
   only dev; confirm no CSP console violations.
6. Remove/rotate any test data; confirm no `.env` or secrets in images/repo;
   verify provider credentials (when added) come from the secret store.
7. Fix F-03/F-04/F-05 if their live paths are enabled; otherwise confirm they
   remain disabled (reset path blank, login/verify returns 501, live register
   gated).
8. Commit `.github/dependabot.yml` (present but untracked); add dependency
   audit + secret scan jobs to CI; pin Actions to SHAs; enable Dependabot
   alerts (F-11).

### Before live login / booking / payments (P1)

1. Replace localStorage bearer sessions with server-issued `httpOnly; Secure;
   SameSite=Lax` cookies (or documented equivalent), rotate/revoke, add CSRF
   protection if cross-site cookies are ever used (A-1).
2. Replace in-memory stores with a durable, encrypted datastore; add retention,
   access control, audit log, backup/restore, export/delete; retire the mock
   provider from deployable builds (A-4/A-6).
3. Collect/validate only the passenger and payment fields needed; forbid
   unknown fields; never let PAN/CVV reach Uddol servers (use a licensed
   payment provider's hosted fields/tokenisation) (F-08).
4. Enforce terms acceptance + version server-side and store durable consent
   evidence (F-05); complete DPA/retention with FlyBookingBD and publish final
   legal pages (F-13).
5. Confirm provider login/token introspection and OTP policy (TTL, attempts,
   resend) in writing; add shared rate limits/OTP guard (Redis) before adding
   workers (A-3).
6. Add alerting on auth failures/429 spikes/5xx and centralize logs with an
   HMAC-based email pseudonym (F-12).

### Before launch / ongoing (P2)

- Nonce-based CSP (`strict-dynamic`) and removal of `'unsafe-inline'` for
  scripts; review `style-src` (A-2).
- Add SAST/DAST, dependency scanning, SBOM, container image scanning, and a
  documented vulnerability-disclosure contact (replace placeholder in
  `docs/SECURITY.md` §6).
- Re-run this threat model and dependency/secret scans before each release;
  record results in `docs/security/evidence/` with dates.

## 4. Review limitations

- No live provider request was made; provider-side OTP policy, error text and
  data handling are unverified.
- No production reverse proxy/TLS deployment exists to test; header/HSTS
  behaviour is inferred from config and Next.js semantics.
- No load, fuzzing, SAST or DAST was run; dependency results are point-in-time
  and advisory-database dependent.
- This review read the current working tree, which includes untracked files;
  the secret scan intentionally covered tracked files only.
