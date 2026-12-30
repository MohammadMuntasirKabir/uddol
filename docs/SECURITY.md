# Security notes

Working notes on Uddol's security posture: what is implemented, how it is
deployed, and which residual risks are knowingly accepted for now. This is an
engineering document for maintainers, not a compliance certificate or a
marketing claim.

**Review pack (last reviewed 2026-12-31):**
[threat model](security/threat-model.md) ·
[OWASP Top 10 / ASVS-lite checklist](security/owasp-checklist.md) ·
[dependency review](security/dependency-review.md) ·
[secret scan](security/secret-scan.md) ·
[findings and hardening plan](security/findings.md) ·
[pre-release checklist](security/pre-release-checklist.md) ·
[evidence](security/evidence/). The detailed documents are authoritative for
the current code; this page is the summary and accepted-risk register.

## 1. Scope & attack surface

Uddol is a Next.js 16 web app backed by a FastAPI gateway. Public attack
surface:

- **Browser app** (`/`, `/flights/*`, `/auth/*`, `/account`, `/help`,
  `/policies/*`, static pages) — no secrets in the client; session data
  (access + refresh token) lives in browser storage. Mock-mode bearer tokens
  are validated server-side on `/api/auth/session`, `/api/auth/logout`,
  `/api/account/*` and `/api/bookings/*`; live provider token validation
  remains pending (accepted risk §4.1).
- **API routes** — `/api/auth/*` (agency + individual register, OTP
  verify/resend, login, login OTP, forgot/reset, social, refresh, session,
  logout), `/api/flights/*` (sample search sessions, fares, calendar),
  `/api/catalog/*`, `/api/content/*`, `/api/hotels*`, `/api/tours*`,
  `/api/visa*`, `/api/bookings/*`, `/api/account/*`, `/api/meta`,
  `/api/health`. Write paths are the auth routes (provider proxy), public
  visa inquiries, search-session creation and the mock-only account, booking
  and payment routes. Accounts, tokens, bookings, travellers and visa
  inquiries are process-local in-memory state and are lost on restart.
- **Upstream provider** (`https://api.flybookingbd.com/v1`) — reachable only
  from the API process; the base URL and paths are server-side env values,
  never taken from request data. Live agency registration is the only route
  that forwards full registration PII, and it is gated (PH-01); live OTP
  verification forwards email + OTP to the provider, while live login, reset,
  booking, payment and account are not connected (blank paths → `501`, or
  `401` where no session exists).
- **Admin plane** — none. There is no admin role, route or console, and no
  endpoint lists all users, all bookings or visa inquiries (an authenticated
  user can list only their own bookings/travellers); operations act through
  deployment/environment access.
- **Deployment edge** — TLS at the reverse proxy, which should also send HSTS
  (Next.js emits it only in a production build with an `https://`
  `NEXT_PUBLIC_SITE_URL`, and `/api/*` bypasses Next.js); API and web bind
  private ports and are not published.

## 2. Threat summary

| Threat | Surface | Mitigation in this codebase | Residual / notes |
|---|---|---|---|
| Credential stuffing / OTP brute force | `/api/auth/verify-otp`, `/api/auth/register`, `/api/auth/login`, `/api/auth/login/verify-otp`, `/api/auth/reset-password` | Per-IP and per-email sliding-window rate limits; cumulative per-email OTP attempt guard for signup; single-flight lock per email; `429` with `Retry-After`; envelope errors. | State is in-process and resets on restart/deploy; one API worker only (see §3, §4.2). Provider-side attempt policy is unknown. Preview-only gaps: reset per-account limit is keyed by token, and login OTP has no cumulative guard (§4.2; findings F-03/F-04). |
| Quota exhaustion / targeted lockout | Auth POST routes | Email-keyed limits are applied **after** request validation, so malformed bodies cannot burn another address's quota; IP limits apply to all attempts; bounded state with TTL eviction. | IP-keyed limits remain a shared bucket behind NAT. `/api/auth/reset-password` hashes the reset token as its "email" key, so rotating tokens bypasses that per-account budget (IP limit still applies; live reset default is `501`). |
| Oversized / malformed request bodies | JSON POST routes | 64 KiB body cap → `413` envelope before parsing; Content-Type checked case-insensitively; Pydantic `extra="forbid"` on registration and account models; length/pattern validation. | Edge proxy should also cap body size. Booking models use `extra="allow"`/`ignore` and loose dicts for `passport`/`contact`/`frequentFlyer`; bounded by the 64 KiB cap and echoed only to the same owner, but tighten before live (finding F-08). |
| Upstream abuse / SSRF | Provider client | Fixed HTTPS base URL from settings; only configured paths; browser `Host`/cookies/authorization headers are never forwarded; no automatic retry of POSTs; transport failures mapped to `502`/`504` envelopes. | Provider URL is trusted configuration; protect the env file/secret store. |
| XSS / client injection | All pages, stored session/selection | React escaping; JSON-LD serialized with `<` escaped; stored session/selection/booking draft are shape-validated before use; corrupted storage is ignored; CSP with `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`. | Pragmatic CSP allows `'unsafe-inline'` (no nonce yet) — §4.4. Any future XSS could read the access **and refresh** token from `localStorage` — §4.1. |
| Clickjacking | All pages | `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`. | None known. `/api/*` responses depend on the edge for frame/HSTS headers (finding F-09). |
| CSRF | API | JSON-only content type, explicit CORS allow-list, `allow_credentials=False`, no cookie-based auth yet. | Re-evaluate when cookie sessions are introduced (need CSRF tokens). |
| Booking / mock-payment tampering | `/api/bookings/*`, `/api/account/*` | Every route depends on `require_user`; bookings/travellers are scoped to the token's email (foreign IDs → `404`); totals are recomputed from the server-side search session and stored booking, never trusted from the request; IDs/PNRs use `secrets`; mock payment accepts only a method enum and stores no card data. | Mock-only, process-local, lost on restart. Passenger/payment schemas are over-permissive for live use (§4.7). `Booking`/`Account` routes return `401` in live mode because no live session exists. |
| Public visa inquiry PII | `POST /api/visa/inquiries` | Pydantic validation, consent required, `10/hour/IP` rule, 500-row FIFO in-memory store, only a receipt (`inquiryId`, `receivedAt`) returned, no list/read endpoint. | **Not covered by the PH-01 gate:** accepts name/email/mobile/travel date in live mode under draft privacy terms; no durable retention, export/delete or admin access (open finding F-01, not accepted for launch). |
| Information leakage | Errors, docs, headers | Generic error envelopes with `request_id`, no stack traces to clients; `/docs`, `/redoc`, `/openapi.json` disabled when `ENVIRONMENT=production`; `/api/health` hides the mode in production; `X-Powered-By` removed; `Server` header suppressed in every launch command (`--no-server-header`); logs omit bodies, passwords, OTPs, NID/passport values and full emails. | `/api/meta` still reports the mode (and login/reset availability) because the UI needs it; `mode: live` is not a secret. |
| Proxy IP spoofing / shared bucket | Rate limiter behind proxy | Client IP resolved in-app (`backend/app/net.py`): `X-Forwarded-For` is used only when the direct peer is in `TRUSTED_PROXIES`; every launch command (Dockerfile.api, Makefile, README, CI) runs uvicorn with `--no-proxy-headers --no-server-header`; the last forwarded hop is used (proxy-appended). | Leaving `TRUSTED_PROXIES` empty behind a proxy collapses all clients into the proxy's bucket; trusting an overly broad range lets clients spoof the header. |
| Supply chain | npm / PyPI | `package-lock.json` + `npm ci`; `backend/pyproject.toml` + `uv.lock` + `uv sync --frozen`; CI runs lint/tests/build and E2E; pre-commit runs ruff/eslint and private-key checks; actions referenced by major version tag (not SHA-pinned). | **2026-12-31 review:** `npm audit` (prod + full) and `pip-audit` (26 runtime / 33 all packages) reported zero known vulnerabilities (see [dependency review](security/dependency-review.md)). Actions are not SHA-pinned; no dependency bot or audit gate is wired in CI (finding F-11); advisories are point-in-time. |
| Secrets exposure | Repo, images | No secrets in tracked files — 574 tracked files scanned 2026-12-31, zero hits ([secret scan](security/secret-scan.md)); `.env*` files gitignored and excluded from Docker builds; settings come from env/secret store; `.env.example`/`.env.production.example`/`backend/.env.example` hold placeholders and non-secret config only. | Provider credentials for future endpoints must use the platform secret store; no history scan has been run yet; add gitleaks to CI. |
| Mock-mode footgun | Non-production deployments | `FLYBOOKING_MODE` defaults to `mock` in code so local runs never hit the live provider; production compose sets `live`; `ENVIRONMENT=production` refuses mock mode at startup. | Deployment env is the control; a staging/preview with a different `ENVIRONMENT` can expose mock's fixed OTP `1234` and reset-token-in-response to anyone with the URL (finding F-06). Restrict previews; verify mode in the release checklist. |
| PII collection under draft legal text (PH-01) | Live agency registration (`POST /api/auth/register`) | `LEGAL_PAGES_FINAL` defaults to `false`; while false, live agency registration returns `503 REGISTRATION_LEGAL_PENDING` before any provider call and `/api/meta` reports `registrationOpen: false`. Web signup consumes `registrationOpen` and renders a paused state (`use-meta.ts`, `signup-form.tsx`). Mock mode is unaffected. Terms/Privacy drafts name the controller placeholder, NID/passport/licence categories, retention, lawful bases, FlyBookingBD sharing and rights. | Only agency registration is gated; `termsAccepted` is not required server-side (F-05); public visa inquiries collect PII in live mode outside the gate (F-01). Legal pages/controller/contact are still drafts (§4.6). Keep `LEGAL_PAGES_FINAL=false` until counsel signs off. |

## 3. Controls (where to look)

- **Input & response contract** — `backend/app/schemas.py`, `backend/app/main.py`:
  validation, 64 KiB body cap, media-type normalisation, stable envelopes with
  `request_id`, cache headers, `no-store` on auth/POST and health.
- **Auth hardening** — `backend/app/guard.py`, `backend/app/routers/auth.py`,
  `backend/app/routers/auth_ext.py`, `backend/app/ratelimit.py`: cumulative OTP
  attempts, bounded TTL state, per-IP/per-email windows, `Retry-After`, mock
  token lifecycle (`deps.py` requires a server-validated bearer token and fails
  closed outside mock mode). Preview gaps: reset per-account limit keyed by
  token, login-OTP lacks cumulative guard (see §4.2).
- **Upstream isolation** — `backend/app/upstream.py`: allow-listed paths, no
  header passthrough, response normalisation, timeouts, no redirects, mapped
  `502`/`504`.
- **Mock provider** — `backend/app/mock_provider.py`: dev/test only, salted
  PBKDF2 password hashes (no plaintext retention), expiring bearer tokens
  validated server-side on `/api/auth/session`, `/api/auth/logout`,
  `/api/account/*` and `/api/bookings/*` (1 h access, 30 d refresh, refresh
  rotation, logout revocation). Mock `forgot-password` returns a reset token in
  the response — preview-only, see §4.7 and findings F-06.
- **Bookings, account & mock payments** — `backend/app/routers/bookings.py`,
  `booking_store.py`, `routers/account.py`, `account_store.py`, `deps.py`:
  every route requires the token's user; booking/traveller ownership is scoped
  to that email (foreign/unknown IDs return `404`); prices are recomputed from
  the server-side search session; mock payment takes only a method enum
  (`card`, `bkash`, `nagad`, `rocket`, `bank`, `emi`) and stores no card data;
  IDs/PNRs/invoices use `secrets`; stores are bounded and TTL-swept.
- **Public content & search** — `backend/app/routers/flights.py`,
  `flights_engine.py`, `routers/catalog*.py`, `routers/content.py`,
  `routers/verticals.py`: sample search sessions are random UUIDs with TTL and
  a bounded store; hotel/tour/visa reads are static sample data; visa inquiries
  are validated, rate-limited and stored in a 500-row FIFO without a read/list
  endpoint (but see §4.8 / F-01).
- **Legal gate (PH-01)** — `backend/app/routers/auth.py`,
  `backend/app/config.py`, `backend/app/main.py`, `src/components/auth/use-meta.ts`,
  `src/components/auth/signup-form.tsx`: `LEGAL_PAGES_FINAL` defaults to
  `false`; while false, live `POST /api/auth/register` returns
  `503 REGISTRATION_LEGAL_PENDING` before any provider call, `/api/meta`
  reports `registrationOpen: false`, and the signup UI shows a paused state.
  Mock mode remains open for previews. Set the flag only after Terms/Privacy
  final legal sign-off. This gate covers agency registration only, not visa
  inquiries (F-01) or the optional `termsAccepted` field (F-05).
- **Browser session & selection** — `src/lib/session.ts`,
  `src/lib/selection.ts`, `src/lib/api.ts`, `src/components/booking/draft-storage.ts`:
  shape validation, versioned storage, remember-me → `localStorage` vs
  `sessionStorage`, access + refresh token storage, strict envelope validation
  (HTML/empty responses never treated as success).
- **Headers & CSP** — `next.config.ts`: `poweredByHeader: false`,
  `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`,
  `Permissions-Policy`, COOP, HSTS only in a production build with an `https://`
  `NEXT_PUBLIC_SITE_URL` (the edge proxy should also send HSTS, especially for
  `/api/*`), pragmatic CSP restricted to self/data + the API origin (localhost
  API origins when `NEXT_PUBLIC_API_BASE_URL` is unset/empty) (+ `ws:` in dev
  only). FastAPI sends `X-Content-Type-Options` and `Referrer-Policy` itself.
- **SEO / indexing gate** — `src/lib/seo.ts`, `src/app/robots.ts`: auth and
  utility pages `noindex,nofollow`; production indexing only when
  `NEXT_PUBLIC_SITE_URL` is set at build time.
- **Dev exposure** — dev server binds `127.0.0.1:3200`; API binds
  `127.0.0.1:8000`.
- **CI / DX gates** — `.github/workflows/ci.yml`, `.pre-commit-config.yaml`,
  `scripts/repo-hygiene.sh`, `Makefile`: locked installs, ruff, pytest,
  typecheck, eslint, production build, Playwright E2E against a mock API,
  private-key/credential pattern and repo-hygiene checks. Tests never call the
  live provider. Not yet in CI: dependency audit and a full secret scanner.
- **Dependency & secret review (2026-12-31)** — `npm audit --omit=dev --json`
  and full `npm audit --json` = 0 vulnerabilities; `pip-audit` over lock-exported
  requirements = no known vulnerabilities (26 runtime / 33 including dev);
  tracked-file secret scan = 0 hits in 574 files. Evidence in
  [`docs/security/evidence/`](security/evidence/).

## 4. Accepted risks (deliberate, for now)

### 4.0 Register

| Ref | Accepted risk | Why it is tolerable now | Review trigger |
|---|---|---|---|
| A-1 | Browser-stored bearer + refresh tokens instead of cookie session | No live login/session contract exists; mock tokens are server-validated and demo-only | Provider login/introspection arrives → cookie migration, validation, rotation/revocation, CSRF review (§4.1) |
| A-2 | CSP allows `'unsafe-inline'` for scripts/styles | Next.js inline bootstrap/RSC without a nonce; no third-party scripts | Before any third-party script/embed or analytics (§4.4) |
| A-3 | In-memory rate limits and OTP guard | Single-worker launch topology; bounded state; reset on restart | Any second worker/replica → Redis; abuse observed → edge limits (§4.2, §4.5) |
| A-4 | Mock auth / mock booking / mock payment; live provider session pending | Preview scope; production refuses mock; no real money/tickets | Live login/booking/payment → replace stores, add audit (§4.7) |
| A-5 | Legal documents are drafts (PH-01) | Live agency registration is paused; UI shows the paused state; provider call is blocked | Counsel sign-off, real controller/contact, DPA/retention, close F-01/F-05 (§4.6, §4.8) |
| A-6 | PII and audit data in process memory | Preview only; bounded stores; no real customer data intended | Any real user data/live booking → durable encrypted store, retention, audit (§4.7) |
| A-7 | No edge rate limit in shipped Caddy example | Can be added at the proxy without app changes; low current traffic | Public launch or observed abuse (§4.5) |
| A-8 | Actions tag-pinned; audits not in CI | Lockfiles enforced; audits clean at review date; Dependabot config present but untracked | Before launch → SHA-pin actions, wire audits + secret scan, commit and enable Dependabot (findings F-11) |

### 4.1 Browser-stored session (mock tokens validated server-side; live provider validation pending)

**Decision:** the signed-in session (access token + refresh token + user
profile) is kept in browser storage. "Remember me" selects `localStorage`;
otherwise `sessionStorage`. The stored object is shape-validated before use,
and corrupted entries are discarded.

**Current state:** in **mock mode**, the API no longer treats the token as
display-only. `MockProvider` issues expiring bearer tokens (1 h access token,
30 d refresh token) and validates them server-side on `/api/auth/session`,
`/api/auth/logout`, `/api/account/*` and `/api/bookings/*`; an invalid or
revoked token gets `401 AUTH_REQUIRED` and logout revokes the user's tokens.
The account page still notes that this is a demo/preview identity, not proof
of a real account. In **live mode**, the provider has only supplied
registration + OTP endpoints; provider token introspection/login is not
connected, so those authenticated routes return `401` and no server session is
issued or validated.

**Why accepted:** there is no provider session contract to implement yet, and
the mock validation is enough to exercise the full preview UI while keeping
preview data separated per user.

**Risk:** storage remains readable/editable by any script on the origin. In
mock mode a forged token is rejected by the server, but the access token can
still be stolen by XSS and used until expiry, and the 30-day refresh token is
readable in the same object until logout. In live mode there is no server-side
session yet. The stored profile is display metadata only and must not be
treated as proof of identity.

**Review trigger:** when the provider supplies a login endpoint, issue an
`httpOnly`, `Secure`, `SameSite=Lax` cookie from FastAPI instead, keep tokens
out of JavaScript, validate live tokens against the provider on every
authenticated route, rotate on login and revoke on logout, and add CSRF
protection if cookies are sent cross-site. Until then, do not add API routes
that trust the client-stored token without server validation.

### 4.2 In-process OTP guard and rate limiter (single-process constraint)

**Decision:** OTP attempt counts and rate-limit windows live in memory in the
single uvicorn worker. State is bounded and expires, and resets on restart or
deploy.

**Why accepted:** the app has no shared datastore yet; a single small API
instance is the launch topology. Restart resets are acceptable because OTP
verification remains subject to the provider's own limits and the per-request
IP limits.

**Risk:** multiple workers/replicas would each keep separate counters (limits
multiplied, single-flight broken); a restart clears attempt counters. Two
preview-only limit gaps are tracked in findings: the `/api/auth/reset-password`
per-account budget is keyed by the reset token (so rotating tokens bypasses it;
the IP limit still applies and the live reset path defaults to `501`), and
`/api/auth/login/verify-otp` lacks the cumulative OTP guard and per-email
budget (mock only, IP rule still applies). The deployment contract therefore
requires one worker and one replica (`Dockerfile.api`, `DEPLOYMENT.md`).

**Review trigger:** before any horizontal scaling or second API replica, move
limiter and OTP guard state to Redis (TTL keys, atomic increment before
upstream verify, fail closed on store errors).

### 4.3 Provider appears to email login credentials

**Decision:** after OTP verification the provider's success message tells the
user to check their email for login information. Uddol's copy stays neutral
("check your inbox for the next step") and does not build password-reset or
login flows around emailed credentials.

**Risk:** it is not confirmed whether that email contains a password, a
temporary credential, its lifetime, or whether it is reusable. Emailed
credentials are a weaker channel than a reset link or OTP login and normalise a
pattern Uddol should not depend on.

**Review trigger:** confirm with the provider/client what the email contains
and how login should work. Prefer a one-time reset link or OTP-based login.
Record the client's answer here before wiring login copy.

### 4.4 Pragmatic CSP

**Decision:** the production CSP allows `'self'` plus `'unsafe-inline'` for
scripts/styles (and `data:` for fonts/images), with `frame-ancestors 'none'`,
`object-src 'none'`, `base-uri 'self'`, and `connect-src` limited to the app's
own origin and the configured API origin (plus `ws:` in development for HMR).

**Why accepted:** Next.js inlines bootstrap/RSC scripts and styles; a
nonce-based CSP requires request middleware and careful testing of App Router
streaming and HMR. It is deferred rather than shipping a broken page.

**Risk:** `'unsafe-inline'` weakens XSS mitigation. Compensations: React
escaping, no third-party scripts, strict envelope/session validation, and the
only raw-HTML sink is the JSON-LD block, which serialises typed static content
with `<` escaped (`src/components/json-ld.tsx`).

**Review trigger:** add a nonce-based CSP (middleware setting a per-request
nonce; `strict-dynamic`) and remove `'unsafe-inline'` before introducing any
third-party script or embed.

### 4.5 Other documented trade-offs

- The upstream provider is trusted for OTP correctness; the gateway enforces
  attempt limits and envelope handling but does not re-implement OTP logic.
- No edge rate limiting is configured in the Caddy example; the in-app limiter
  is the only throttle. Add proxy-level limits if abuse is observed.
- Mock mode is a development/test facility and must never be enabled in
  production. Its tokens are validated by the mock API for preview flows only
  and represent demo identities, not real account credentials.

### 4.6 PH-01 — live agency registration gate pending legal sign-off

**Decision:** live agency registration is paused by default. With
`FLYBOOKING_MODE=live` and `LEGAL_PAGES_FINAL=false`, `POST /api/auth/register`
returns `503 REGISTRATION_LEGAL_PENDING` before any provider call, and
`/api/meta` reports `registrationOpen: false`. Mock mode stays open for preview
sign-up/OTP/login flows. `compose.yaml`, `DEPLOYMENT.md` and
`.env.production.example` now carry the flag with a safe `false` default.

**Why:** live agency signup collects trade-licence, civil-aviation-licence,
NID and passport numbers. The Terms/Privacy pages are plain-language drafts
pending review; the privacy draft now names the controller placeholder,
explicit identity/licence categories, lawful bases, FlyBookingBD processing
and cross-border transfer, retention, user rights, and the unmonitored contact
placeholder.

**Residual risk:** the web signup form now consumes
`meta.capabilities.registrationOpen` and renders a paused state, and
`/api/auth/register` enforces the same gate before any provider call. Remaining gaps: only agency registration is gated — public visa
inquiries collect PII in live mode outside PH-01 (F-01); the registration
schemas still treat `termsAccepted` as optional, so the server would accept a
request without it once the gate opens (F-05); and the gate is an operational
flag, not a legal document.

**Review trigger:** enable `LEGAL_PAGES_FINAL=true` only after final legal
review and written sign-off of the Terms and Privacy policy; resolve F-01 and
F-05 first. Then confirm the paused state clears and live registration works
end-to-end.

### 4.7 Mock-only booking, payment and account flows; in-memory PII

**Decision:** all authenticated account, booking and payment functionality is
mock-backed and stored in process memory. Mock payment accepts only a method
enum (`card`, `bkash`, `nagad`, `rocket`, `bank`, `emi`), stores no card
number/CVV, and issues a demo PNR/invoice; no money moves and no ticket is
issued. Registering/looking up bookings uses the mock identity; bookings,
travellers and mock profiles are bounded and lost on restart.

**Why accepted:** the live provider has no booking/payment/account contract
yet and the preview needs the full flow. Keeping the data in memory avoids
creating a durable store of fake-but-realistic PII before the real data model
and legal basis exist.

**Risk:** the stores hold names, DOBs, mobile numbers, passport dictionaries,
traveller records and mock password hashes in plain process memory (readable
by an operator or core dump, not encrypted, no durable audit/export/delete).
Mock `forgot-password` returns a reset token in its response
(`MockProvider.request_password_reset` → `routers/auth.py`), so anyone who can
reach a public mock deployment can take over any mock account and see its demo
data; demo OTP is `1234`. Booking models are over-permissive (`extra="allow"`,
untyped `passport`/`contact`/`frequentFlyer`; `PaymentRequest` uses
`extra="ignore"`), acceptable for mock data but not for live PII.

**Review trigger:** before live booking/payment/account: replace in-memory
stores with an encrypted durable store (retention, access control, audit,
export/delete), use a licensed payment provider's hosted/tokenised flow so card
data never reaches Uddol, tighten passenger/payment schemas to explicit bounded
models with `extra="forbid"`, remove the reset token from mock responses, and
keep mock deployments behind access control. Findings F-06/F-07/F-08.

### 4.8 Public visa inquiry outside the PH-01 gate (open — not accepted for launch)

**State:** `POST /api/visa/inquiries` is open in all modes, including live,
and accepts name, email, mobile, travel date, message and a consent flag. It is
validated, rate-limited (`10/hour/IP`) and stored in a 500-row in-memory FIFO;
only an `inquiryId` receipt is returned and there is no list endpoint. It is
**not** covered by `LEGAL_PAGES_FINAL`, and the Privacy/Terms pages are still
drafts (`src/content/pages.ts`, `docs/SECURITY.md` §4.6).

**Risk:** PII collection without a finalized privacy notice/legal basis or
retention rule; process-local storage with no export/delete path; operators
cannot service the inquiry without adding an admin surface.

**Review trigger (must resolve before launch):** either gate this route behind
the same legal flag (or disable it in live mode) until counsel signs off, or
finalize the privacy notice/lawful basis for visa inquiries and add a durable,
access-controlled store with retention and data-subject handling. Tracked as
open finding F-01 in [findings.md](security/findings.md).

### 4.9 CI dependency/secret audit gap (temporary)

**Decision:** accept for now that `.github/workflows/ci.yml` runs locked
installs, lint, tests, build, E2E and the repo-hygiene script, but does not run
`npm audit`, `pip-audit` or a dedicated secret scanner; GitHub Actions are
referenced by major tag rather than commit SHA.

**Why accepted:** lockfiles and the repo-hygiene script give baseline
integrity, and both audits were run manually for this review with zero known
vulnerabilities (2026-12-31).

**Risk:** a newly disclosed advisory, a committed secret outside the limited
hygiene patterns, or a compromised action tag could go undetected. Findings
F-11; add CI gates, SHA pins and Dependabot before launch, and run audits at
least monthly until then.

## 5. Deployment security baseline

See [`DEPLOYMENT.md`](../DEPLOYMENT.md) for the full runbook. Minimum bar:

- HTTPS only at the edge, HSTS from day one on HTML **and** `/api/*`,
  HTTP→HTTPS redirect; request-body cap and (recommended) proxy-level rate
  limits at the edge.
- API and web ports unpublished; one API worker; `TRUSTED_PROXIES` set to
  the proxy's IP/CIDR so per-IP limits see real clients.
- `ENVIRONMENT=production`, `FLYBOOKING_MODE=live`, exact `FRONTEND_ORIGINS`,
  `RATE_LIMIT_ENABLED=true`.
- `LEGAL_PAGES_FINAL=false` until Terms/Privacy final legal sign-off (PH-01);
  `compose.yaml` passes it through with a safe default. Decide the open
  visa-inquiry PII question (F-01) before public traffic.
- No public deployment in mock mode; if a preview uses mock, put it behind
  access control (demo OTP `1234`, reset token returned in mock response).
- `/docs`, `/redoc`, `/openapi.json` return 404 in production.
- Secrets only via the environment/secret store; never commit `.env`.
- Locked installs in CI (`npm ci`, `uv sync --frozen`). `npm audit` (prod +
  full) and `uvx pip-audit` over lock-exported requirements were run on
  2026-12-31 with zero known vulnerabilities; wire both into CI and run them on
  a schedule ([dependency review](security/dependency-review.md)).

## 6. Reporting a vulnerability

> **Placeholder — the client must supply a monitored security contact and
> response targets before launch.** The address below uses the reserved
> `.example` domain and is **not a monitored inbox**.

Security reports: `security@uddol.example` (placeholder). Please report
privately with reproduction steps and impact; do not open a public issue with
exploit details. Do not test against production with real personal data or
submit live registrations. This section must be replaced with the client's
real contact and process before public launch.
