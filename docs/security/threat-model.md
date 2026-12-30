# Uddol threat model

- **Review date:** 2026-12-31
- **Scope:** Next.js 16.5 web app, FastAPI gateway, in-memory mock provider and
  stores, flybookingbd integration boundary, deployment topology.
- **Method:** asset/actor/trust-boundary analysis plus STRIDE. Findings are
  catalogued in [findings.md](findings.md) and controls mapped in
  [owasp-checklist.md](owasp-checklist.md).

## 1. System context

Uddol is a two-process web application:

```
Browser ──HTTPS──> edge proxy ──┬──> Next.js 16.5 (web, :3000) ──SSR/GET──> FastAPI (:8000)
                                └──/api/*──────────────────────────────────> FastAPI (:8000)
                                                                                │
                                                              live mode only    ├──HTTPS──> api.flybookingbd.com
                                                              mock mode         └── in-process MockProvider / stores
```

**Current operating profile.** `FLYBOOKING_MODE` defaults to `mock` for local
development, while `compose.yaml` defaults production to `live`; the API refuses
to start when `ENVIRONMENT=production` and mode is `mock`
(`backend/app/main.py`, `backend/app/config.py`). In mock mode, accounts, OTPs,
tokens, bookings, payments, travellers and visa inquiries are all held in
process memory and are lost on restart. The live provider currently supplies
registration + OTP verification (and optional login/reset paths are
unconfigured); live login/token introspection is not connected, and the legal
gate keeps live agency registration paused by default (PH-01).

**Deployment assumptions.** TLS terminates at a trusted reverse proxy that
routes `/api/*` to FastAPI and everything else to Next.js. Neither app port is
published. The API runs as a single uvicorn worker, and the proxy overwrites
`X-Forwarded-For`; `TRUSTED_PROXIES` lists the proxy's IP/CIDR.

## 2. Assets

| Asset | Examples | Where it lives today | Sensitivity |
|---|---|---|---|
| Account credentials | Passwords, OTP challenges, reset tokens | Mock: PBKDF2-SHA256 hashes + per-user salt in process memory. Live: forwarded to flybookingbd; Uddol stores nothing. | Critical |
| Sessions / bearer tokens | Access token (1 h), refresh token (30 d), reset token (15 min) | Browser `localStorage` (remember me) or `sessionStorage`; mock token records in process memory | Critical |
| Agency registration PII | Company, trade licence, civil-aviation licence, NID, passport, name, mobile, email, address | Live: sent to provider; mock: process memory (profile subset) | Critical / legally sensitive |
| Passenger & saved-traveller PII | Name, DOB, gender, nationality, mobile, passport dict, frequent-flyer data, meal/seat/wheelchair | Mock booking/account stores in process memory | High |
| Visa inquiry PII | Name, email, mobile, travel date, message, consent | Process memory (`vertical_data.py`, FIFO cap 500); no list endpoint | High |
| Booking & mock-payment records | Itinerary snapshot, price, status, PNR, invoice, payment method/status | Process memory (`booking_store.py`) | High (integrity), Medium (confidentiality) |
| Consent evidence | Terms version + acceptance event | Application log line with email hash; not durable/tamper-evident | Medium / legal |
| Search sessions | Query, results, itinerary/fare IDs | Process memory, bounded, TTL; no PII | Low |
| Public content | Catalog, hotels, tours, visa products, legal drafts | Repo / static data | Public |
| Provider configuration | `FLYBOOKING_API_BASE`, upstream paths, optional future credentials | Environment / secret store; `.env.example` placeholders only | High |
| Availability & quota | Single API worker, provider email/SMS quota | Process + external provider | Medium |

### Data classification (current)

- **Public:** pages, catalog/content, sample search results.
- **Internal:** request/outcome logs, request IDs, pseudonymised email keys.
- **Confidential / PII:** account profiles, registration data, passenger and
  traveller data, visa inquiries, consent records.
- **Secret:** passwords, OTPs, access/refresh/reset tokens, provider
  credentials (future), deployment configuration.

## 3. Actors

| Actor | Capability | Primary goals |
|---|---|---|
| Anonymous internet user / scraper | Public pages and unauthenticated API routes; can create search sessions, submit visa inquiries, attempt auth | Scrape data, enumerate accounts, abuse quota |
| Bot / fraudster | Automated credential stuffing, OTP guessing, reset-token guessing, mass inquiry/registration | Account takeover, spam, quota drain |
| Authenticated mock user | Bearer token from mock login; own account/bookings/travellers | Access another user's data, tamper price/payment, inject stored payloads |
| XSS / script attacker | Injection into any origin-executed content | Steal localStorage/sessionStorage tokens or act as the user |
| Network attacker | Position between browser/edge or API/provider | Intercept/modify traffic, spoof client IP |
| Malicious/compromised operator | Deployment, env, process access | Read all in-memory PII/tokens, change config |
| Upstream provider (flybookingbd) | Receives registration PII; controls responses and OTP policy | Trusted but external; availability/privacy dependency |
| Supply-chain attacker | npm/PyPI package, GitHub Action, build image | Code execution in CI or runtime |

**Admin-less property:** there is no administrative role, console, or API.
No route exposes the visa inquiry inbox or all users/bookings; operators act
only through deployment/environment access. This removes an entire privilege
tier, but also means there is no in-app audit trail or operator MFA to review,
and data-subject/refund operations would have to be done outside the app.

## 4. Trust boundaries and data flows

| # | Boundary | Data crossing | Trust / controls |
|---|---|---|---|
| B1 | Internet ↔ Next.js | Page requests, static assets, client bundle | Untrusted input. Next serves public UI; no server session or auth state. CSP and headers in `next.config.ts`. |
| B2 | Browser ↔ FastAPI | JSON requests, bearer tokens, PII forms | Untrusted. CORS allow-list is a browser control, not access control. Auth is per-route (`require_user`); JSON body cap, schema validation, rate limits. |
| B3 | Edge proxy ↔ Next.js / FastAPI | TLS-terminated HTTP, `X-Forwarded-For`, routing | Trusted only if configured. HSTS/body caps/rate limits at edge are deployment responsibilities; API trusts `X-Forwarded-For` only from `TRUSTED_PROXIES`. |
| B4 | Next server ↔ FastAPI (SSR) | Public GET paths only | Internal network. `API_INTERNAL_URL`; no user token forwarded; no user-controlled host. |
| B5 | FastAPI ↔ flybookingbd | Full agency registration payload (name, email, mobile, NID, passport, licences, address, password), OTP, login/reset payloads | External processor. HTTPS with verified TLS, fixed base URL/paths, no redirects, no browser headers/cookies forwarded, timeouts. No mTLS/request signing. Legal gate blocks live registration while PH-01 is open. |
| B6 | FastAPI ↔ process memory | Mock accounts/tokens/bookings/travellers/visa inquiries | Process-local, single worker; bounded/TTL where implemented; not encrypted at rest; lost on restart. Operator with process/env access can read it. |
| B7 | CI/build ↔ registries | Lockfiles, npm/PyPI packages, GitHub Actions | `npm ci` + `uv sync --frozen`; actions referenced by major tag (not SHA); no audit job wired in CI. |
| B8 | Mock vs production mode | Mode flag, demo OTP `1234`, reset token in response | Code refuses `mock` when `ENVIRONMENT` is `production`; any other environment can still run mock. Preview deployments must be treated as non-production. |

## 5. STRIDE analysis

| ID | STRIDE | Threat scenario | Controls (code) | Residual risk |
|---|---|---|---|---|
| S1 | Spoofing | Attacker forges a stored session or replays a stolen token | `src/lib/session.ts` shape-validates and expires stored session; `backend/app/deps.py` validates bearer tokens server-side; mock tokens are random (`secrets.token_urlsafe`), expire (1 h), are revoked on logout/user-wide logout, and refresh tokens are single-use and rotated (`mock_provider.py`). Live mode returns 401 because no provider session exists yet. | Forged storage is rejected in mock, but any script on the origin can read a real token from `localStorage`/`sessionStorage`; live login/session contract is unimplemented. See [findings.md](findings.md) F-02. |
| S2 | Spoofing | Credential stuffing, OTP brute force, password reset token guessing | Per-IP + per-email sliding windows (`ratelimit.py`, `main.py`), per-email cumulative OTP attempts with single-flight lock (`guard.py`, `routers/auth.py`), 4–6 digit OTP schema, generic login failure, reset tokens single-use/15 min (`mock_provider.py`). | State is in-process and resets on restart; reset-password email throttle is keyed by token rather than email/account (F-03); `/api/auth/login/verify-otp` has no cumulative OTP guard (F-04, mock-only); provider-side limits/TTL are unknown. |
| S3 | Spoofing | Client spoofs `X-Forwarded-For` to escape per-IP limits | `net.py` trusts XFF only when the direct peer is in `TRUSTED_PROXIES`; uses the last hop; IPv6 normalised to /64; uvicorn launched with `--no-proxy-headers` everywhere (`Dockerfile.api`, `Makefile`, README, CI). | Empty/misconfigured `TRUSTED_PROXIES` collapses all clients into the proxy bucket; an over-broad CIDR lets clients spoof. NAT clients share a bucket. |
| S4 | Spoofing | Impersonate the upstream provider or intercept its traffic | Base URL must be `https` with host, no query/fragment; paths are relative env values (`config.py`); httpx verifies TLS by default; `follow_redirects=False` (`upstream.py`); no user-supplied URL. | No certificate pinning; DNS/CA compromise or env tampering defeats this. Provider auth credentials (when added) must go in the secret store. |
| T1 | Tampering | Alter prices, fares, payment amounts in transit or in the request body | Booking creation loads the itinerary from the server-side search session and recomputes totals from server context (`routers/bookings.py`); payment amount is read from the stored booking; client-supplied totals are not trusted; ownership check before every read/mutation; idempotency key scoped per owner (`booking_store.py`). | Mock-only flow; search session IDs are bearer-like UUIDs (unguessable, non-PII). Pricing logic and sample data are not production-grade. |
| T2 | Tampering | Edit `localStorage`/`sessionStorage` to change identity, selection, or booking draft | Stored session, selection and booking draft are shape-validated with length caps; corrupted entries are discarded (`session.ts`, `selection.ts`, `draft-storage.ts`); server revalidates the token and ownership. | Storage is client-controlled by definition; the server must never treat stored profile as identity. It currently does not in mock mode; live mode does not exist. |
| T3 | Tampering | Oversized or malformed bodies, unexpected fields, mass assignment | 64 KiB body cap and JSON media-type check before parsing (`main.py`); Pydantic length/pattern/`extra="forbid"` on auth and account models (`schemas.py`, `routers/account.py`); booking models cap lists and lengths. | Some booking models use `extra="allow"`/`extra="ignore"`, and `passport`/`contact`/`frequentFlyer` are loosely typed dicts, so arbitrary nested JSON within 64 KiB can be stored and echoed to the same owner (F-08). No impact outside mock today. |
| R1 | Repudiation | User denies consent, registration, booking or payment action | Consent events log terms version + pseudonymised email; bookings record created/updated/hold timestamps, status, payment and cancellation reason; auth outcomes logged with request ID (`routers/auth.py`, `routers/auth_ext.py`, `bookings.py`). | Logs are plain stdout, not tamper-evident or centrally retained; no durable audit trail; in-memory state is lost on restart. Consent boolean is optional server-side and only logged when true (F-05). |
| I1 | Information disclosure | Registration PII leaks to the provider or beyond the intended basis | PH-01 gate: live `POST /api/auth/register` returns `503 REGISTRATION_LEGAL_PENDING` before any provider call while `LEGAL_PAGES_FINAL=false`; mock mode is unaffected; privacy/terms drafts name the controller placeholder, data categories, sharing with FlyBookingBD, retention and rights; `/api/meta` reports `registrationOpen:false`. | Draft legal text; DPA/controller details absent; live agency registration remains paused. Visa inquiry PII is collected in live mode and is not covered by the gate (F-01). Consent flag not enforced (F-05). |
| I2 | Information disclosure | XSS steals tokens or personal data | React escaping; only raw-HTML sinks are JSON-LD (typed data, `<` escaped in `src/components/json-ld.tsx`) and a static `<noscript>` fallback; no third-party scripts; CSP with `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `connect-src` limited to self + API origin; `X-Content-Type-Options`, `Referrer-Policy`, COOP, Permissions-Policy, XFO DENY set in `next.config.ts`. | CSP allows `'unsafe-inline'` for scripts/styles (no nonce yet), so XSS mitigation relies on escaping alone; localStorage tokens are readable by any successful XSS. Accepted risk A-2 in `SECURITY.md` §4.4. |
| I3 | Information disclosure | Stack traces, framework metadata, debug docs, verbose errors or logs leak internals/PII | Generic error envelopes with `request_id` and stable `error_code`; exception handlers return generic 500; `/docs`, `/redoc`, `/openapi.json` disabled when production; `/api/health` hides mode in production; `X-Powered-By` off; uvicorn `--no-server-header`; logs omit bodies/passwords/OTPs/NID/full email; `/api/auth/forgot-password` returns a generic message in mock. | `/api/meta` intentionally exposes mode/capabilities; provider error `message` is passed through for envelope/message responses (`upstream.py`); deterministic email hash may allow confirming a known address from logs (F-12). |
| I4 | Information disclosure | PII/tokens exposed at rest or to a process operator | No persistent datastore; bounded in-memory stores and TTL sweeps (`booking_store.py`, `mock_provider.py`, `account_store.py`, `flights_engine.py`, `vertical_data.py`); mock passwords salted+hashed. | No encryption; memory dumps/core files/operator access expose all in-memory PII and tokens; visa inquiries have a FIFO cap but no TTL; no data-subject export/erase path. Accept for preview only. |
| D1 | Denial of service | Exhaust provider OTP/email quota or lock out a targeted user via `/register`, `/verify-otp`, `/login`, `/forgot-password` | IP rules apply before body parsing; per-email rules applied after schema validation so malformed bodies cannot burn another address's quota; OTP guard caps per-email attempts; single-flight coalesces duplicates; `429` includes `Retry-After`; bounded limiter/guard keys with TTL sweep. | In-memory state resets on restart; single worker only; shared NAT bucket; `/api/auth/login/verify-otp` and `/api/auth/reset-password` email-limit gaps (F-03/F-04); no edge rate limit in the shipped Caddy sketch. |
| D2 | Denial of service | Memory/CPU exhaustion via search sessions, bookings, visa inquiries, huge query arrays | Bounded stores: search sessions, bookings (1000), travellers (50/user, 2000 users), mock users/tokens/pending/resets (1000 each), visa inquiries (500); body cap 64 KiB; per-route IP limits on search session creation and bookings; periodic sweep. | Single process shares all maps; no global request concurrency cap; rate limits are per IP and in-memory; public endpoints can still consume allowed quotas; no WAF/CDN. |
| D3 | Denial of service | Slow/offline upstream stalls requests or triggers retries | httpx connect/read timeouts (5 s/20 s configurable), 502/504 envelopes, no POST retries, async I/O. | Single worker can still be saturated by many in-flight upstream calls; provider outage takes live auth down. Mock mode unaffected. |
| E1 | Elevation of privilege | Reach admin/data functions, act as another user, or turn mock into a real session | No admin routes or roles exist; `/api/account/*` and `/api/bookings/*` require `require_user`; mock tokens map to one email; live mode returns 401 on those routes; ownership checks return 404 for foreign IDs; production refuses mock mode; legal gate blocks live registration. | A misconfigured non-production deployment (`ENVIRONMENT=staging` + `mock`) exposes demo accounts, OTP `1234` and reset-token-in-response (F-06); operator env access is all-powerful. If admin features are added, they need a separate design/RBAC. |
| E2 | Elevation of privilege | SSRF/path traversal from request data into the provider client or filesystem | No user-controlled URL fetch; provider base and path come from validated settings (`config.py`); `follow_redirects=False`; SSR fetch base from env and paths use `encodeURIComponent`; no file-serving routes in FastAPI. | Env compromise could point the client at another host; `httpx` honours process proxy env if set (`trust_env` default). Protect deployment secrets. |

## 6. Abuse cases considered

1. **OTP brute force / credential stuffing.** Rate-limited but limited by
   in-process state and unknown provider policy; the live login path is not
   connected, so current exposure is mock preview only.
2. **Forged session.** Client-side storage is editable, but mock tokens are
   server-validated; profile data in storage is display-only. With live login
   wired, the same storage becomes a real credential → cookie migration is the
   planned control.
3. **Price/payment tampering.** Server recomputes price from its own search
   session and charges the stored amount; no live payment exists. Mock payment
   accepts only a method enum and never card data.
4. **Token theft via XSS.** Main residual of localStorage + `unsafe-inline`
   CSP; no user-content HTML sink found.
5. **Visa inquiry spam / PII abuse.** Public form, 10/hour/IP by rule, 500-row
   FIFO memory store, only `inquiryId` returned; no admin export. Legal basis
   and notice are still draft (F-01).
6. **Quota/memory exhaustion.** Limits and caps exist; single-process and
   no edge limits remain.
7. **Mock-mode exposure.** Demo OTP is public; mock `forgot-password` returns a
   reset token in its response. Safe only if mock never faces untrusted users.
8. **Account enumeration.** Mock register returns a distinct `409` for an
   existing email; provider messages may also distinguish. Rate limits reduce
   but do not remove this; accepted low-risk for now.

## 7. Security assumptions and open questions

- **Assumption:** the edge proxy strips/overwrites incoming `X-Forwarded-For`
  and only the API is reachable through it; `TRUSTED_PROXIES` is exact.
- **Assumption:** `ENVIRONMENT=production`, `FLYBOOKING_MODE=live`,
  `LEGAL_PAGES_FINAL=false` (until sign-off), exact `FRONTEND_ORIGINS`, and
  `RATE_LIMIT_ENABLED=true` are set for any public deployment.
- **Assumption:** one API worker/replica; no horizontal scaling until limiter,
  guard, sessions and stores move to a shared datastore.
- **Open:** provider OTP length/TTL/attempt policy, whether it emails a
  reusable credential, whether live login/token introspection will exist, and
  the data-processing agreement/retention obligations for NID/passport data.
- **Open:** when live booking/payment is connected, the in-memory stores must be
  replaced with an encrypted durable store with retention, access control and
  audit logs; this threat model must be revised before that switch.
- **Not tested:** production reverse proxy/HSTS behavior, live provider calls,
  load/concurrency, or IPv6 deployment.
