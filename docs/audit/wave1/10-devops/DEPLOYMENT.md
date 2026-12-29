# Uddol — production deployment & operations runbook (proposed)

Status: specification from the Wave 1 DevOps audit (2026-12-29). Nothing here is
applied yet; implementation-ready artifacts live next to this file in `artifacts/`.
Read-only audit context: current app runs `next dev` :3200 + uvicorn :8000 on
`127.0.0.1`, live provider mode for registration only.

## 1. Recommended topology: one origin, two processes, one reverse proxy

```
                 Internet (HTTPS 443, HTTP 80 -> 301)
                                │
                        ┌───────▼────────┐
                        │  Caddy / nginx │  TLS (Let's Encrypt), HSTS,
                        │  (public edge) │  gzip/zstd, access log (JSON)
                        └───┬────────┬───┘
                  /api/*    │        │    everything else
                ┌───────────▼──┐  ┌──▼─────────────┐
                │ FastAPI      │  │ Next.js 16     │
                │ uvicorn :8000│  │ `next start`   │
                │ 1 worker     │  │ :3000          │
                └──────┬───────┘  └────────────────┘
                       │ server-to-server only
                       ▼
        https://api.flybookingbd.com/v1  (register + verify OTP only)
```

- **Same-origin is the default.** The browser calls `https://<domain>/api/*`
  (so `NEXT_PUBLIC_API_BASE_URL=""`), and the proxy routes `/api/*` to FastAPI.
  No CORS preflights in production, no public API hostname, no mixed content,
  and no build-time environment URL baked into the bundle.
- **Ports 8000 and 3000 are never published.** Only the proxy binds 80/443. The
  Next.js server and FastAPI talk only on the private compose network.
- **Why not two public hosts (`web.example` → `api.example`)?** It works
  (`FRONTEND_ORIGINS=https://web.example`, `NEXT_PUBLIC_API_BASE_URL=https://api.example`),
  but it re-introduces CORS, an extra certificate, and a browser-visible API
  origin. Keep it only if the client's hosting forces it (e.g. Vercel for web:
  then `NEXT_PUBLIC_API_BASE_URL=https://api.example` and `FRONTEND_ORIGINS`
  must list the exact Vercel production + preview domains; preview URLs are
  awkward — avoid if possible).
- **Next.js on Vercel + FastAPI elsewhere** is viable for a quick demo, but the
  in-memory rate limiter/OTP guard and the "single worker" constraint (below)
  still apply to the API host. Self-hosting both behind one proxy is the
  simplest topology that matches the app as built.
- **Static export is not an option**: the app is dynamic (search pages read URL
  params, API is live). Server output is required.

Artifacts: `artifacts/Caddyfile`, `artifacts/compose.yaml`,
`artifacts/Dockerfile.api`, `artifacts/Dockerfile.web`, `artifacts/dockerignore`.

## 2. Environment variable matrix

### Backend (`backend/app/config.py` — pydantic-settings, reads process env + `.env`)

| Variable | Dev default | Production | Notes |
|---|---|---|---|
| `ENVIRONMENT` | `development` | `production` | currently informational only |
| `APP_NAME` | `Uddol API` | `Uddol API` | optional |
| `FRONTEND_ORIGINS` | `http://localhost:3200,http://127.0.0.1:3200` | `https://<domain>` | exact origin(s), comma-separated; no wildcard, credentials disabled |
| `FLYBOOKING_MODE` | **`mock`** (proposed; currently `live`) | `live` | set explicitly only on the deployed API |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | same | server-side only |
| `FLYBOOKING_TIMEOUT_S` | `20` | `20` | total read timeout |
| `FLYBOOKING_CONNECT_TIMEOUT_S` | `5` | `5` | missing from current `.env.example` |
| `FLYBOOKING_REGISTER_PATH` | `/register` | `/register` | |
| `FLYBOOKING_VERIFY_OTP_PATH` | `/register/register_otp_verify` | same | |
| `FLYBOOKING_LOGIN_PATH` | *(empty)* | *(empty until provider supplies it)* | empty ⇒ `/api/auth/login` returns 501 in live mode |
| `OTP_MAX_ATTEMPTS` | `5` | `5` | in-process state |
| `RATE_LIMIT_ENABLED` | `true` | `true` | **never disable in production** |
| `RL_REGISTER_IP_PER_HOUR` | `5` | `5` | per client IP, in-process |
| `RL_REGISTER_EMAIL_PER_HOUR` | `3` | `3` | per email |
| `RL_VERIFY_EMAIL_PER_HOUR` | `10` | `10` | |
| `RL_VERIFY_IP_PER_10MIN` | `20` | `20` | |
| `RL_LOGIN_IP_PER_15MIN` | `10` | `10` | |
| `RL_LOGIN_EMAIL_PER_15MIN` | `10` | `10` | |

Notes:
- `config.py` uses `env_file=".env"` **relative to the process CWD**. Launch from
  `backend/` (README does) or pass env vars directly (containers do). Fix in
  wave 2 by resolving the path from `__file__`.
- No secrets exist in this app today. When provider credentials arrive, pass
  them via the platform's secret store / an untracked `.env`, never `.env.example`.
- Default `FLYBOOKING_MODE=live` is a foot-gun for contributors: see finding
  DVO-03. Production sets `live` explicitly.

### Frontend

| Variable | Dev (`.env.local`) | Production build | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` | `""` (same-origin) | inlined at build time; empty string is valid and means `/api/*` on the same host. A missing variable currently falls back to `http://localhost:8000` in `src/lib/api.ts` — guard production builds (artifact `frontend-package-changes.md`). |

There are no server-only frontend secrets. `NEXT_TELEMETRY_DISABLED=1` is set in CI/Docker.

### CORS after same-origin cutover

With the proxy handling `/api/*`, browser requests are same-origin and CORS is
not exercised, but keep `FRONTEND_ORIGINS=https://<domain>` for safety (and for
any preview/staging origin). Do not set `allow_credentials` (currently `False`,
correct — auth token lives in `localStorage` today; security audit owns the
cookie migration decision).

## 3. TLS, HSTS and headers

- Terminate TLS at Caddy (automatic Let's Encrypt) or nginx/certbot; redirect
  HTTP→HTTPS. Caddy does this by default.
- HSTS: start with `max-age=15552000; includeSubDomains` (6 months) from day
  one of HTTPS, then raise to 1 year + `preload` after 2–4 weeks with no
  mixed-content reports. Do not preload on day one.
- Edge headers: `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`,
  strip `Server` and `X-Powered-By`.
- App-level: set `poweredByHeader: false` in `next.config.ts` (currently absent;
  `X-Powered-By: Next.js` observed on :3200).
- CSP is deliberately out of scope here (needs nonce/hash work with Next 16);
  the security audit owns it. Do not deploy a dummy CSP.
- TLS certificate renewal: Caddy manages it; alert if certificate expiry < 14 days.

## 4. Process model, proxy headers, and scaling constraint

`RateLimiter` (`backend/app/ratelimit.py`) and `AttemptGuard`
(`backend/app/guard.py`) are **in-process Python objects**; the OTP single-flight
lock is an `asyncio.Lock` in one process. Two consequences:

1. **Run exactly one uvicorn worker** (the default in `Dockerfile.api`). Adding
   `--workers 4` or multiple containers multiplies the effective limits ×N and
   breaks the per-email single-flight (double-submit protection). State is also
   lost on restart, which is an accepted trade-off in the current design
   (README: "soft state").
2. **Client IP**: `main.py:81` uses `request.client.host`. Behind a proxy this
   is the proxy's IP unless uvicorn trusts forwarded headers. In `Dockerfile.api`
   we pass `--proxy-headers` and set `FORWARDED_ALLOW_IPS="*"` **only because
   port 8000 is not published** and only Caddy is on that network. If the API is
   ever exposed directly, set `FORWARDED_ALLOW_IPS` to the proxy's IP/CIDR, not `*`.
- If horizontal scaling is needed later: move rate-limit counters and OTP attempt
  state to Redis (keys with TTL) and document it; until then, "one API replica"
  is a hard operational constraint worth writing into the deploy runbook.
- Graceful shutdown: uvicorn handles SIGTERM; the lifespan hook closes the
  shared `httpx` client. Set a deploy stop-grace period ≥ 30s so in-flight
  upstream calls (timeout 20s) finish.
- Next.js: `next start` with `output: "standalone"` in Docker; one process is
  sufficient. Keep `Cache-Control: no-store` behaviour on dynamic pages in mind
  for CDN config (do not cache HTML on the CDN without review).

## 5. Health, logging, alerting

### Endpoints

| Endpoint | Purpose | Current state | Recommendation |
|---|---|---|---|
| `GET /api/health` | Liveness (process up) | 200 always; leaks `mode` | keep 200; add `version`; do not fail on upstream outage |
| `GET /api/meta` | UI capabilities | 200 | keep; use for external synthetic check |
| `GET /api/ready` (proposed) | Readiness | missing | optional: returns 200 when settings loaded / CORS list non-empty; do **not** call the provider (its outage must not drain the app) |
| `GET /` (web) | Web liveness | 200 | Docker healthcheck uses it |

Note `/docs` is enabled unconditionally by FastAPI (`main.py:67`). Decide whether
`/docs` and `/openapi.json` should stay public in production; if not, set
`docs_url=None, redoc_url=None, openapi_url=None` when `ENVIRONMENT=production`.
(Security audit owns the final call; it is a deployment exposure question.)

### Logging (currently missing)

- No logging configuration exists; grep for `logging|logger` in `backend/app`
  returns 0 hits. `main.py:127-137` catches `Exception`, returns a 500 envelope,
  and **never logs the exception or traceback** — production 500s are invisible.
- Minimum viable logging:
  - Configure stdlib `logging` at startup (`LOG_LEVEL` env, default `INFO`),
    single-line JSON or key=value to stdout: `ts`, `level`, `event`,
    `request_id`, `method`, `path`, `status`, `duration_ms`, `mode`.
  - Access/request log from the request middleware (or keep uvicorn access logs;
    include `X-Request-Id`).
  - In `unhandled_handler`: `logger.exception("unhandled_error request_id=%s", rid)`.
    Never log request bodies, headers with auth, or query emails. Client IPs in
    logs: keep retention short (30 days) per privacy review.
  - Provider failures (502/504) log `request_id`, upstream status, elapsed time —
    **not** payloads.
- Caddy/edge access logs in JSON to stdout; ship with the platform's log driver.

### Alerting (baseline)

| Signal | Threshold (tune) | Channel |
|---|---|---|
| Web 5xx rate | > 1% over 5 min | on-call / email |
| API 5xx rate (excluding planned 501 login) | > 1% over 5 min | on-call |
| Upstream 502/504 count | ≥ 5 in 5 min | investigate provider |
| `POST /api/auth/register` 429 rate | > 10% of requests over 15 min | abuse or too-tight limits |
| TLS certificate expiry | < 14 days | ops |
| Disk / memory on host | > 80% | ops |
| External synthetics | `/` and `/api/health` 200 from 2 regions, 1-min interval | on-call |
| Log pipeline | no logs for 10 min | ops |

## 6. Release checklist

Pre-merge (automated, CI): `ruff check` + `ruff format --check` + `pytest`;
`npm run typecheck` + `npm run lint` + `npm run build`; Playwright smoke against
mock API. Branch protection on `main`: CI required, 1 review.

Before deploy:
- [ ] CI green on the commit being deployed; no uncommitted changes on the host.
- [ ] Release notes drafted (`CHANGELOG.md`): what changed, any env var changes.
- [ ] Version bumped in `package.json` and the FastAPI app if there is a release
      process (currently both hard-coded `0.1.0`); tag `vX.Y.Z`.
- [ ] Production env reviewed: `FLYBOOKING_MODE=live` only if a live auth demo
      is intended, `FLYBOOKING_LOGIN_PATH` still empty unless provider supplied
      it, `FRONTEND_ORIGINS` exactly the public origin, `NEXT_PUBLIC_API_BASE_URL=""`.
- [ ] Fonts/build network: `npm run build` needs outbound HTTPS for Google Fonts
      (or use self-hosted local fonts — see §8).
- [ ] Backups: none required (stateless app; provider is source of truth);
      database/Redis introduced later needs a backup policy before launch.

Deploy (compose):
```bash
git pull --ff-only && git tag --list | tail -1
docker compose build --pull
docker compose up -d
docker compose ps           # api + web healthy, caddy running
```

Post-deploy smoke (read-only; do not submit registration):
```bash
curl -fsS https://$UDDOL_DOMAIN/api/health
curl -fsS https://$UDDOL_DOMAIN/api/meta
curl -fsSI https://$UDDOL_DOMAIN/ | grep -Ei 'strict-transport|content-type|x-powered-by'
curl -fsS -o /dev/null -w '%{http_code}\n' https://$UDDOL_DOMAIN/
curl -fsS -o /dev/null -w '%{http_code}\n' https://$UDDOL_DOMAIN/auth/login
# expected: /api/health 200 mode live; / 200; login 200; no X-Powered-By; HSTS present
# sanity: POST /api/auth/login -> 501 in live mode when login endpoint is unset
```
Caveat: `/api/health` returns `mode: live` in production by design; that is not
an error. Do not test registration against production with fake data.

Rollback: re-deploy the previous image tag (`docker compose up -d` with the
previous image built from tag), or `git checkout vPREV && docker compose build && docker compose up -d`.
Because state is in-process, rollback is safe; no schema/data migrations exist.
For the static-ish web app, CDN caches must not hold stale HTML.

## 7. Docker / compose trade-offs

- **Upside**: identical Python/Node versions to CI, one command to reproduce
  prod, easy rollback by image tag, no host `uv`/Node dependency.
- **Downside**: two images (~350–450 MB total), Docker builds need network
  (base images, npm, PyPI, fonts), and compose adds ops surface for a 2-process
  app. `Dockerfile.web` requires `output: "standalone"` in `next.config.ts`.
- **When to skip Docker**: if the client deploys on Vercel (web) + a managed
  Python host (API), keep the CI + Makefile artifacts, skip compose, and use
  the two-origin variant in §1 with explicit CORS env vars.
- `compose.yaml` is a production-shaped template; do not run it on a dev laptop
  expecting hot reload (no volume mounts, no `--reload`). Local dev stays `make api` / `make web`.
- `.dockerignore` excludes `docs/` (5.6 MB of research evidence), `node_modules`,
  `.next`, `backend/.venv`, and `.env*`. Note `Dockerfile.web` does `COPY . .`
  in the builder stage only.

## 8. Build reproducibility note: Google Fonts

`src/app/layout.tsx:2` imports three families via `next/font/google`. Next
downloads and self-hosts them at build time, so CI/build hosts need outbound
HTTPS to `fonts.googleapis.com` / `fonts.gstatic.com`. If offline builds are
required, migrate to `next/font/local` with the woff2 files committed under
`src/fonts/` and the OFL licences in `licenses/fonts/`.

## 9. Versioning & release notes

- Single source of truth for version is absent: `package.json` `0.1.0` and
  `FastAPI(version="0.1.0")` in `main.py:67` are independent. Expose the API
  version in `/api/health` and add a `CHANGELOG.md` (Keep a Changelog format).
- No git tags/remotes exist locally yet; tag the first deploy `v0.1.0` once the
  client's repository host is connected.

## 10. Security-adjacent deployment checklist (owned by security audit, flagged here)

- `X-Powered-By: Next.js` observed → `poweredByHeader: false`.
- `/docs`, `/openapi.json`, and `/redoc` public in all modes.
- No API rate limit at the edge (Caddy has no rate limiting by default); the
  in-app limiter is the only guard and is per-process.
- HSTS/CSP/headers as §3.
- Default `uvicorn --no-server-header` hides the `server: uvicorn` header.
