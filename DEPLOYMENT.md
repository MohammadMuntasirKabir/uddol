# Deployment & operations

How Uddol is intended to run in production. This file describes the topology,
environment contract and operating rules the repository is prepared for — it is
not a record of a completed deployment.

## 1. Topology: one public origin, two processes, one reverse proxy

```
                 Internet (HTTPS 443, HTTP 80 -> 301)
                                │
                        ┌───────▼────────┐
                        │  Caddy / nginx │  TLS (Let's Encrypt), HSTS,
                        │  (public edge) │  gzip/zstd, JSON access log
                        └───┬────────┬───┘
                  /api/*    │        │    everything else
                ┌───────────▼──┐  ┌──▼─────────────┐
                │ FastAPI      │  │ Next.js 16     │
                │ uvicorn :8000│  │ `next start`   │
                │ 1 worker     │  │ :3000          │
                └──────┬───────┘  └────────────────┘
                       │ server-to-server only
                       ▼
        https://api.flybookingbd.com/v1  (register + verify OTP; optional login/forgot/reset paths)
```

- **Same-origin `/api/*` proxy is the default.** The browser calls
  `https://<domain>/api/*` (`NEXT_PUBLIC_API_BASE_URL=""`); the proxy routes
  `/api/*` to FastAPI and everything else to Next.js. No CORS preflights, no
  public API hostname, no mixed content, and no API URL baked into the bundle.
- **Ports 8000 and 3000 are never published.** Only the proxy binds 80/443.
  API and web talk over the private network only.
- **Two public hosts** (`web.example` + `api.example`) also work, but require
  `NEXT_PUBLIC_API_BASE_URL=https://api.example`, an exact `FRONTEND_ORIGINS`
  allow-list and a second certificate. Use it only if hosting forces it
  (e.g. Vercel for web: preview domains are awkward to allow-list).
- **Static export is not an option**: search pages are dynamic and read the API.
- Server-side rendering of `/flights/search` calls the API from the Next server
  via `API_INTERNAL_URL` (set to `http://api:8000` in compose), not through the
  browser-facing origin.

## 2. Containers

| File | Purpose |
|---|---|
| `Dockerfile.api` | Python 3.14-slim + `uv`, non-root uid 10001, `uv sync --frozen --no-dev`, single uvicorn worker, env-driven settings, HTTP healthcheck. |
| `Dockerfile.web` | Multi-stage Node 26 build (`npm ci`, `next build`) and slim runtime (`next start`, non-root uid 10001). `NEXT_PUBLIC_*` values are passed as build args because Next inlines them at build time. |
| `compose.yaml` | `api` + `web` on a private network; neither publishes host ports. |
| `.dockerignore` | Keeps git, docs, tests, E2E artefacts, env files and local caches out of the build context. |

```bash
# From the repo root
export NEXT_PUBLIC_SITE_URL=https://uddol.example   # public https origin
docker compose build
docker compose up -d
docker compose ps
```

Then put a TLS-terminating proxy on the same compose network. Example minimal
Caddy configuration (save as `Caddyfile`, mount/add a Caddy service, publish
80/443 only on Caddy):

```caddyfile
{$UDDOL_DOMAIN} {
	encode zstd gzip
	log {
		output stdout
		format json
	}
	header {
		-Server
		-X-Powered-By
		Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
	}
	handle /api/* {
		reverse_proxy api:8000
	}
	handle {
		reverse_proxy web:3000
	}
}
```

Caddy serves HTTPS automatically for a real domain and redirects HTTP→HTTPS.
`next.config.ts` sends CSP, `X-Frame-Options`, `X-Content-Type-Options`,
`Referrer-Policy`, COOP and Permissions-Policy on Next.js responses; the FastAPI
middleware sends only `X-Content-Type-Options` and `Referrer-Policy` (plus CORS
and `X-Request-Id`) on `/api/*` responses, so the edge should keep
`Strict-Transport-Security` (as in the example above) and may add
`X-Frame-Options`/CSP there too. The edge also strips `Server` and
`X-Powered-By` to avoid duplicate header values. `next.config.ts` emits HSTS
(`max-age=63072000; includeSubDomains; preload`) only in a production build
whose `NEXT_PUBLIC_SITE_URL` is `https://`; the proxy covers the other builds
and the `/api/*` routes that bypass Next.js. If both emit HSTS, use the same
value rather than a conflicting one. Because `preload` is sent, verify the whole
domain (including subdomains) is HTTPS-only before submitting it to the HSTS
preload list — or lower the directive in `next.config.ts` and the Caddyfile to
`max-age=15552000; includeSubDomains` until then.

`compose.yaml` is production-shaped, not a dev server: no bind mounts, no
`--reload`. Local development uses `make api-mock` / `make dev`.
Note `TRUSTED_PROXIES` is intentionally not defaulted in `compose.yaml`: find
the proxy container's IP/CIDR on the compose network (or set a fixed IP/subnet
for the proxy) and pass it via the deployment environment. Until then all
requests share the proxy's rate-limit bucket, which is safe but blunt.

## 3. Environment contract

### Backend (read from the process environment; `backend/.env` in dev)

`backend/.env.example` lists every setting with mock-safe defaults. Production:

| Variable | Production value | Notes |
|---|---|---|
| `ENVIRONMENT` | `production` | Disables `/docs`, `/redoc` and `/openapi.json`; forbids mock mode. |
| `FLYBOOKING_MODE` | `live` | Must be set explicitly. `mock` is only for local dev/tests. |
| `FRONTEND_ORIGINS` | `https://<domain>` | Exact comma-separated origins. Same-origin proxy means CORS is not exercised, but keep it exact; no wildcard. |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | Server-side only; never exposed to the browser. |
| `FLYBOOKING_TIMEOUT_S` / `FLYBOOKING_CONNECT_TIMEOUT_S` | `20` / `5` | Per-phase upstream timeouts. |
| `FLYBOOKING_REGISTER_PATH` | `/register` | → `POST /api/auth/register`. |
| `FLYBOOKING_VERIFY_OTP_PATH` | `/register/register_otp_verify` | → `POST /api/auth/verify-otp`. |
| `FLYBOOKING_LOGIN_PATH` | *(empty)* | Empty ⇒ `/api/auth/login` answers `501` in live mode until the provider supplies the endpoint. |
| `FLYBOOKING_FORGOT_PATH` | *(empty)* | Empty ⇒ `/api/auth/forgot-password` answers `501` in live mode; mock mode handles it. |
| `FLYBOOKING_RESET_PATH` | *(empty)* | Empty ⇒ `/api/auth/reset-password` answers `501` in live mode; mock mode handles it. |
| `MOCK_LOGIN_OTP` | `false` | Require the extra login-OTP (2FA) step in mock mode (demo code `1234`). Ignored in live mode. |
| `LEGAL_PAGES_FINAL` | `false` | **PH-01 registration gate.** While false, live `POST /api/auth/register` answers `503 REGISTRATION_LEGAL_PENDING` and `/api/meta` reports `registrationOpen: false`; mock mode is unaffected. Set `true` **only after final legal review and sign-off** of the Terms and Privacy policy. `compose.yaml` passes it through with default `false`. |
| `OTP_MAX_ATTEMPTS` | `5` | In-process per-email wrong-code cap. |
| `RATE_LIMIT_ENABLED` | `true` | Never disable in production. |
| `RL_REGISTER_IP_PER_HOUR` | `5` | In-process sliding window per client IP. |
| `RL_REGISTER_EMAIL_PER_HOUR` | `3` | Per email (after validation). |
| `RL_VERIFY_EMAIL_PER_HOUR` | `10` | Per email. |
| `RL_VERIFY_IP_PER_10MIN` | `20` | Per client IP. |
| `RL_LOGIN_IP_PER_15MIN` | `10` | Per client IP. |
| `RL_LOGIN_EMAIL_PER_15MIN` | `10` | Per email. |
| `APP_NAME` | `Uddol API` | Optional display name. |
| `LOG_LEVEL` | `INFO` | `DEBUG` / `INFO` / `WARNING` / `ERROR` / `CRITICAL`. Request and security events go to stdout. |
| `TRUSTED_PROXIES` | *(empty)* | Comma-separated proxy IPs/CIDRs whose `X-Forwarded-For` is trusted for client-IP resolution. Set to the reverse proxy address in production. |
| `OTP_GUARD_TTL_S` | `900` | Lifetime of an in-process OTP attempt record (seconds). |
| `OTP_GUARD_MAX_ENTRIES` | `5000` | Upper bound on OTP attempt records held in memory. |
| `RL_FORGOT_IP_PER_HOUR` | `5` | Forgot-password attempts per client IP per hour. |
| `RL_FORGOT_EMAIL_PER_HOUR` | `3` | Forgot-password attempts per email per hour (after validation). |

`backend/app/config.py` is the source of truth for settings;
`backend/.env.example` mirrors it with mock-safe defaults and commented
placeholders for upcoming provider paths. Any additional setting there must be
set in the deployment environment too. Secrets (none today) belong in the
platform's secret store or an untracked `.env` — never in `.env.example` or the
repository.

**Legal gate (PH-01):** leave `LEGAL_PAGES_FINAL=false` on every deployment
until the Terms and Privacy policy have passed final legal review with written
sign-off. With the flag false, live agency registration is paused (`503
REGISTRATION_LEGAL_PENDING`, no upstream call) and `/api/meta` reports
`registrationOpen: false`; mock mode is unaffected. The same gate is passed
through `compose.yaml` and shown in `.env.production.example`. Do not flip it
in the same release as a booking/payment launch without confirming counsel has
approved the legal pages.

### Frontend

| Variable | Where | Dev | Production | Notes |
|---|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Build-time (inlined) | `http://localhost:8000` (`.env.local`) | `""` (same-origin) | Browser base for API calls. Empty string means `/api/*` on the same origin. A missing value falls back to `http://localhost:8000` in dev — always set it explicitly for a production build. |
| `NEXT_PUBLIC_SITE_URL` | Build-time (inlined) | unset → `http://localhost:3200` fallback | `https://<domain>` | Public origin used for canonical URLs, sitemap, structured data and OG metadata. Also the indexing gate: pages are indexable only when this is set **and** `NODE_ENV=production`. |
| `API_INTERNAL_URL` | Runtime (Next server) | unset (falls back to `http://localhost:8000`) | `http://api:8000` | Server-side API base for SSR fetches (e.g. `/flights/search`). Not exposed to the browser. Required when `NEXT_PUBLIC_API_BASE_URL=""` because server fetches need an absolute URL. |
| `NEXT_TELEMETRY_DISABLED` | Runtime/build | `1` in CI/Docker | `1` | Disables Next.js telemetry. |

`.env.example` (root) documents local defaults; `.env.production.example`
documents the production values. Neither contains secrets.

## 4. Process model: single worker & proxy headers

The OTP attempt guard and the sliding-window rate limiter are **in-process
Python objects** (`backend/app/guard.py`, `backend/app/ratelimit.py`), and the
per-email single-flight lock is an `asyncio.Lock` in one process.

1. **Run exactly one uvicorn worker and one API replica.** `Dockerfile.api`
   starts a single worker on purpose. Adding `--workers N` or a second replica
   multiplies effective limits by N and breaks the per-email single-flight
   protection. All counters and OTP attempt state reset on restart/deploy.
2. **Client IP behind the proxy.** The API resolves client IPs itself
   (`backend/app/net.py`): forwarded headers are trusted only when the direct
   peer is listed in `TRUSTED_PROXIES` (comma-separated IPs/CIDRs), otherwise
   the socket peer is used. Every launch command (`Dockerfile.api`, Makefile,
   README, CI) passes `--no-proxy-headers --no-server-header` so uvicorn does not
   rewrite the peer from spoofable headers and does not emit `Server`. Set
   `TRUSTED_PROXIES` to the reverse proxy's IP/CIDR on the private network;
   without it every client shares the proxy's rate-limit bucket. Port 8000
   must stay unpublished either way.
3. **Scaling later (Redis).** Before adding workers or replicas, move rate-limit
   counters and OTP attempt state to a shared store such as Redis (keys with
   TTLs, atomic increment before upstream verification; fail closed on store
   errors). Until then, one API replica is a hard operational constraint.
4. Graceful shutdown: uvicorn handles SIGTERM; `compose.yaml` sets
   `stop_grace_period: 30s` on `api` and `web` so in-flight upstream calls
   (20 s timeout) can finish. Keep an equivalent grace period on any other
   orchestrator and give deploys at least 30 s.

## 5. Health checks

| Endpoint | Purpose | Notes |
|---|---|---|
| `GET /api/health` (FastAPI) | API liveness | Envelope with `status`/`message`/`data`; `Cache-Control: no-store`. In production `data` is empty (mode is not exposed); in development it includes `mode`. Does not call the provider — a provider outage must not fail the API healthcheck. |
| `GET /api/meta` (FastAPI) | UI capabilities | Reports mode and `loginAvailable` / `resetAvailable`; used for external synthetics. |
| `GET /` (Next.js) | Web liveness | Used by the web container healthcheck. |

Both Dockerfiles define `HEALTHCHECK`; `compose.yaml` waits for the API to be
healthy before starting web. Do not make readiness depend on the provider.

## 6. Logs & alerting

- The API emits key=value request/error logs to stdout with `request_id`,
  method, path, status, duration and (in non-production) mode. Unhandled
  exceptions are logged with tracebacks; upstream failures log status/timing.
- Request bodies, passwords, OTPs, NID/passport numbers, full emails and
  authorization headers must never be logged. Keep client-IP log retention
  short (e.g. 30 days) and align it with the privacy notice.
- The edge proxy logs JSON access lines to stdout; collect both with the
  platform log driver.

Baseline alert thresholds (tune for real traffic):

| Signal | Threshold |
|---|---|
| Web 5xx rate | > 1% over 5 min |
| API 5xx rate (excluding planned `501` on login) | > 1% over 5 min |
| Upstream 502/504 count | ≥ 5 in 5 min |
| `POST /api/auth/register` 429 rate | > 10% of requests over 15 min |
| TLS certificate expiry | < 14 days |
| External synthetic `GET /` and `GET /api/health` | non-200 from any probe region |
| Log pipeline | no logs for 10 min |

## 7. Indexing gate

Search engines should only see production. `src/lib/seo.ts` defines:

- `SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200"`;
- `IS_INDEXABLE = NODE_ENV === "production" && Boolean(process.env.NEXT_PUBLIC_SITE_URL)`.

Consequences:

- **Production**: set `NEXT_PUBLIC_SITE_URL=https://<domain>` at build time.
  Canonical URLs, `robots.txt`, `sitemap.xml`, Open Graph URLs and structured
  data then point at the public origin and public pages are indexable.
- **Staging / previews / local**: leave `NEXT_PUBLIC_SITE_URL` unset. Robots
  disallow crawling, `X-Robots-Tag: noindex, nofollow` is sent by
  `next.config.ts`, and page metadata is `noindex`. `SITE_URL` then falls back
  to `http://localhost:3200` for internal links/metadata — fine while crawlers
  are blocked, but never reuse a staging build as the public production build;
  rebuild with the real `NEXT_PUBLIC_SITE_URL`.
- Utility and auth pages (`/auth/*`, `/account`, `/flights/book`,
  `/flights/search`, 404) are always `noindex,nofollow` regardless of the gate.
- `robots.txt`, `sitemap.xml` and `manifest.webmanifest` are generated by the
  app routes (`src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/manifest.ts`);
  verify them with the post-deploy smoke below.

## 8. Security baseline

Full controls and accepted risks are in [`docs/SECURITY.md`](docs/SECURITY.md). At
the deployment level:

- TLS terminates at the proxy. `next.config.ts` sends HSTS
  (`max-age=63072000; includeSubDomains; preload`) only for a production build
  with an `https://` `NEXT_PUBLIC_SITE_URL`; the proxy must also send HSTS
  (the Caddy example does) because `/api/*` responses bypass Next.js. Next.js
  also sends `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`,
  COOP, Permissions-Policy and CSP; `poweredByHeader` is off and the edge strips
  `Server`/`X-Powered-By`.
- CSP is the documented pragmatic Next.js policy (no nonce yet); revisit before
  adding third-party scripts.
- `/docs`, `/redoc` and `/openapi.json` are disabled when `ENVIRONMENT=production`.
- `FLYBOOKING_MODE=mock` is refused in production; mock is a local/test facility.
- `LEGAL_PAGES_FINAL=false` pauses live agency registration (PH-01) until
  Terms/Privacy sign-off; keep it false by default.
- Auth routes are rate-limited per IP (and per email after validation) and the
  OTP guard is single-process (see §4).

## 9. Release checklist

**Pre-merge (CI, `.github/workflows/ci.yml`)**

- Backend: `uv sync --frozen`, `ruff check`, `ruff format --check`, `pytest`.
- Frontend: `npm ci`, `npm run typecheck`, `npm run lint`, `npm run build`.
- E2E (required job): Playwright against a mock-mode API and Next dev server
  (the API is started with `--no-proxy-headers --no-server-header`, matching
  production).

**Before deploy**

- [ ] CI green on the commit being deployed; host working tree clean.
- [ ] Release notes written and a tag created (`vX.Y.Z`) once a remote exists.
- [ ] Production env reviewed: `ENVIRONMENT=production`,
      `FLYBOOKING_MODE=live`, `FLYBOOKING_LOGIN_PATH` empty unless supplied,
      `FLYBOOKING_FORGOT_PATH` / `FLYBOOKING_RESET_PATH` empty unless supplied,
      `MOCK_LOGIN_OTP=false`, `LEGAL_PAGES_FINAL=false` unless counsel has
      signed off the Terms and Privacy policy (PH-01),
      `FRONTEND_ORIGINS` = public origin, `TRUSTED_PROXIES` = proxy IP/CIDR,
      `NEXT_PUBLIC_SITE_URL` = public origin, `NEXT_PUBLIC_API_BASE_URL=""`,
      `API_INTERNAL_URL=http://api:8000`, `RATE_LIMIT_ENABLED=true`.
- [ ] Build host has outbound HTTPS for the remaining Google Fonts families
      (Instrument Serif, Manrope; see §10) or fonts are migrated to local files.
- [ ] Provider/API state: single API replica, proxy in front, port 8000 not
      reachable from the internet.

**Deploy**

```bash
git pull --ff-only
docker compose build --pull
docker compose up -d
docker compose ps        # api + web healthy
```

**Post-deploy smoke (read-only — do not submit a registration)**

```bash
curl -fsS https://$UDDOL_DOMAIN/api/health
curl -fsS https://$UDDOL_DOMAIN/api/meta
curl -fsS -o /dev/null -w '%{http_code}\n' https://$UDDOL_DOMAIN/
curl -fsS -o /dev/null -w '%{http_code}\n' https://$UDDOL_DOMAIN/auth/login
curl -fsSI https://$UDDOL_DOMAIN/ | grep -Ei 'strict-transport|x-content-type|x-powered-by'
curl -fsS -o /dev/null -w '%{http_code}\n' https://$UDDOL_DOMAIN/docs   # expect 404 in production
```

Expected: `/api/health` and `/api/meta` 200; `/` and `/auth/login` 200; HSTS
and `nosniff` present; no `X-Powered-By`; `/docs` 404. `/api/health` returns
`data: {}` in production (mode is hidden there; `/api/meta` still reports the
mode for the UI). Never submit a real or fake registration against production
during smoke tests.

**Rollback**

Re-deploy the previous image tag (`docker compose up -d` with images built
from the previous git tag). No database or schema exists; in-process state is
lost on restart, which is already true for every deploy. Do not let a CDN cache
HTML pages without a purge plan.

## 10. Build notes

- `next/font/google` fetches Instrument Serif and Manrope at build time, so
  build/CI hosts need outbound HTTPS to `fonts.googleapis.com` and
  `fonts.gstatic.com`. Noto Sans Bengali is served from a committed local
  subset (`src/app/fonts/noto-sans-bengali-subset.woff2`), loaded via
  `next/font/local`, so it needs no network. For fully offline builds, migrate
  the remaining two families to `next/font/local` with committed woff2 files
  and OFL notices (see `THIRD_PARTY_NOTICES.md`).
- Docker builds need network access for base images, npm and PyPI/uv.
- The web image runs `next start`; it does not require `output: "standalone"`.
- `.dockerignore` excludes `docs/`, tests, `e2e/`, `.env*` and caches, so the
  build context stays small and no local secrets or env values are baked in.

## 11. Versioning

`package.json` and the FastAPI app both declare `0.1.0`. Once a git remote and
release process are chosen, bump both together, tag `vX.Y.Z`, and record
changes in release notes. No `CHANGELOG.md` exists yet; do not treat the audit
notes as a changelog.

## 12. Open decisions (client / owner)

- Hosting target (single VPS + compose + Caddy vs Vercel + managed Python host)
  and therefore DNS/repository ownership.
- Provider login endpoint, and with it the move from `localStorage` session to
  an httpOnly cookie (see `docs/SECURITY.md`).
- Shared state (Redis) timeline if traffic requires more than one API replica.
