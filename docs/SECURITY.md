# Security notes

Working notes on Uddol's security posture: what is implemented, how it is
deployed, and which residual risks are knowingly accepted for now. This is an
engineering document for maintainers, not a compliance certificate or a
marketing claim.

## 1. Scope & attack surface

Uddol is a Next.js 16 web app backed by a FastAPI gateway. Public attack
surface:

- **Browser app** (`/`, `/flights/*`, `/auth/*`, `/account`, static pages) —
  no secrets in the client; session data lives in browser storage (accepted
  risk §4.1).
- **API routes** (`/api/auth/*`, `/api/flights/search`, `/api/catalog/*`,
  `/api/meta`, `/api/health`) — the only write paths are auth routes that proxy
  the booking provider server-to-server.
- **Upstream provider** (`https://api.flybookingbd.com/v1`) — reachable only
  from the API process; the base URL and paths are server-side env values,
  never taken from request data.
- **Deployment edge** — TLS, HSTS and headers at the reverse proxy; API and web
  bind private ports and are not published.

## 2. Threat summary

| Threat | Surface | Mitigation in this codebase | Residual / notes |
|---|---|---|---|
| Credential stuffing / OTP brute force | `/api/auth/verify-otp`, `/api/auth/register` | Per-IP and per-email sliding-window rate limits; cumulative per-email OTP attempt guard; single-flight lock per email; `429` with `Retry-After`; envelope errors. | State is in-process and resets on restart/deploy; one API worker only (see §3, §4.2). Provider-side attempt policy is unknown. |
| Quota exhaustion / targeted lockout | Auth POST routes | Email-keyed limits are applied **after** request validation, so malformed bodies cannot burn another address's quota; IP limits apply to all attempts; bounded state with TTL eviction. | IP-keyed limits remain a shared bucket behind NAT. |
| Oversized / malformed request bodies | JSON POST routes | 64 KiB body cap → `413` envelope before parsing; Content-Type checked case-insensitively; Pydantic `extra="forbid"` on registration; strict schemas. | Edge proxy should also cap body size. |
| Upstream abuse / SSRF | Provider client | Fixed HTTPS base URL from settings; only configured paths; browser `Host`/cookies/authorization headers are never forwarded; no automatic retry of POSTs; transport failures mapped to `502`/`504` envelopes. | Provider URL is trusted configuration; protect the env file/secret store. |
| XSS / client injection | All pages, stored session/selection | React escaping; stored session and selection are shape-validated before use; corrupted storage is ignored; CSP with `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`. | Pragmatic CSP allows `'unsafe-inline'` (no nonce yet) — §4.4. Any future XSS could read `localStorage` — §4.1. |
| Clickjacking | All pages | `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`. | None known. |
| CSRF | API | JSON-only content type, explicit CORS allow-list, `allow_credentials=False`, no cookie-based auth yet. | Re-evaluate when cookie sessions are introduced (need CSRF tokens). |
| Information leakage | Errors, docs, headers | Generic error envelopes with `request_id`, no stack traces to clients; `/docs`, `/redoc`, `/openapi.json` disabled when `ENVIRONMENT=production`; `/api/health` hides the mode in production; `X-Powered-By` removed; server header suppressed in Docker; logs omit bodies, passwords, OTPs, NID/passport values and full emails. | `/api/meta` still reports the mode (and login/reset availability) because the UI needs it; `mode: live` is not a secret. |
| Proxy IP spoofing / shared bucket | Rate limiter behind proxy | Client IP resolved in-app (`backend/app/net.py`): `X-Forwarded-For` is used only when the direct peer is in `TRUSTED_PROXIES`; uvicorn runs with `--no-proxy-headers`; the last forwarded hop is used (proxy-appended). | Leaving `TRUSTED_PROXIES` empty behind a proxy collapses all clients into the proxy's bucket; trusting an overly broad range lets clients spoof the header. |
| Supply chain | npm / PyPI | `package-lock.json` + `npm ci`; `backend/pyproject.toml` + `uv.lock` + `uv sync --frozen`; CI runs lint/tests/build; pre-commit runs ruff/eslint; actions pinned by version. | No automated dependency bot or `npm audit` gate is wired yet; run audits on a schedule. |
| Secrets exposure | Repo, images | No secrets in the repo; `.env*` files gitignored and excluded from Docker builds; settings come from env/secret store; `.env.example` holds mock-safe defaults only. | Provider credentials for future endpoints must use the platform secret store. |
| Mock-mode footgun | Production deployment | `FLYBOOKING_MODE` defaults to `mock` in code so local runs never hit the live provider; production sets `live` explicitly and `ENVIRONMENT=production` refuses mock mode. | Deployment env is the control; verify in the release checklist. |

## 3. Controls (where to look)

- **Input & response contract** — `backend/app/schemas.py`, `backend/app/main.py`:
  validation, 64 KiB body cap, media-type normalisation, stable envelopes with
  `request_id`, cache headers, `no-store` on auth/POST and health.
- **Auth hardening** — `backend/app/guard.py`, `backend/app/routers/auth.py`,
  `backend/app/ratelimit.py`: cumulative OTP attempts, bounded TTL state,
  per-IP/per-email windows, `Retry-After`.
- **Upstream isolation** — `backend/app/upstream.py`: allow-listed paths, no
  header passthrough, response normalisation, timeouts, mapped `502`/`504`.
- **Mock provider** — `backend/app/mock_provider.py`: dev/test only, hashed
  passwords (no plaintext retention), expiring tokens.
- **Browser session & selection** — `src/lib/session.ts`,
  `src/lib/selection.ts`, `src/lib/api.ts`: shape validation, versioned storage,
  remember-me → `sessionStorage` vs `localStorage`, strict envelope
  validation (HTML/empty responses never treated as success).
- **Headers & CSP** — `next.config.ts`: `poweredByHeader: false`,
  `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`,
  `Permissions-Policy`, COOP, HSTS in production, pragmatic CSP restricted to
  self/data + configured API origin (+ `ws:` in dev only).
- **SEO / indexing gate** — `src/lib/seo.ts`, `src/app/robots.ts`: auth and
  utility pages `noindex,nofollow`; production indexing only when
  `NEXT_PUBLIC_SITE_URL` is set at build time.
- **Dev exposure** — dev server binds `127.0.0.1:3200`; API binds
  `127.0.0.1:8000`.
- **CI / DX gates** — `.github/workflows/ci.yml`, `.pre-commit-config.yaml`,
  `Makefile`: locked installs, ruff, pytest, typecheck, eslint, production
  build, Playwright E2E against a mock API. Tests never call the live provider.

## 4. Accepted risks (deliberate, for now)

### 4.1 Browser-stored session until the provider login endpoint lands

**Decision:** the signed-in session (token + user profile) is kept in browser
storage and is not validated by a server today. "Remember me" selects
`localStorage`; otherwise `sessionStorage`. The stored object is shape-validated
before use, corrupted entries are discarded, and the account page explains that
the session is browser-local.

**Why accepted:** the provider has only supplied registration + OTP endpoints;
`/api/auth/login` returns `501` in live mode. There is no server session to
issue or validate. Mock mode uses the same browser storage so the UI can be
exercised.

**Risk:** a user (or injected script) can edit or forge the stored object. It is
display-only — no API route authorises requests from it — and the account page
does not claim it is verified. Any XSS could read it.

**Review trigger:** when the provider supplies a login endpoint, issue an
`httpOnly`, `Secure`, `SameSite=Lax` cookie from FastAPI instead, keep tokens
out of JavaScript, rotate on login and revoke on logout, and add CSRF
protection if cookies are sent cross-site. Until then, do not add API routes
that trust the client-stored token.

### 4.2 In-process OTP guard and rate limiter (single-process constraint)

**Decision:** OTP attempt counts and rate-limit windows live in memory in the
single uvicorn worker. State is bounded and expires, and resets on restart or
deploy.

**Why accepted:** the app has no shared datastore yet; a single small API
instance is the launch topology. Restart resets are acceptable because OTP
verification remains subject to the provider's own limits and the per-request
IP limits.

**Risk:** multiple workers/replicas would each keep separate counters (limits
multiplied, single-flight broken); a restart clears attempt counters. The
deployment contract therefore requires one worker and one replica
(`Dockerfile.api`, `DEPLOYMENT.md`).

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
  production. Its tokens are for UI flows only and are not security
  credentials.

## 5. Deployment security baseline

See [`DEPLOYMENT.md`](../DEPLOYMENT.md) for the full runbook. Minimum bar:

- HTTPS only at the edge, HSTS from day one, HTTP→HTTPS redirect.
- API and web ports unpublished; one API worker; `TRUSTED_PROXIES` set to
  the proxy's IP/CIDR so per-IP limits see real clients.
- `ENVIRONMENT=production`, `FLYBOOKING_MODE=live`, exact `FRONTEND_ORIGINS`.
- `/docs`, `/redoc`, `/openapi.json` return 404 in production.
- Secrets only via the environment/secret store; never commit `.env`.
- Locked installs in CI (`npm ci`, `uv sync --frozen`); run `npm audit` and
  `uvx pip-audit` against the lockfiles on a schedule.

## 6. Reporting a vulnerability

> **Placeholder — the client must supply a monitored security contact and
> response targets before launch.** The address below uses the reserved
> `.example` domain and is **not a monitored inbox**.

Security reports: `security@uddol.example` (placeholder). Please report
privately with reproduction steps and impact; do not open a public issue with
exploit details. Do not test against production with real personal data or
submit live registrations. This section must be replaced with the client's
real contact and process before public launch.
