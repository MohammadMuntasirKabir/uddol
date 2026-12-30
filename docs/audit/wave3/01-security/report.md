# Uddol wave-3 security cross-review — 01-security

Date: 2026-12-30 · Read-only reviewer. No source/config edits, no commits, no shared server restarts.
One ephemeral uvicorn on `127.0.0.1:8031` was started three times (dev mock default flags; dev mock with
`--no-proxy-headers TRUSTED_PROXIES=127.0.0.1`; prod live) plus one refused prod+mock start; all were
stopped/killed and `:8031` confirmed closed. No live-provider request was made; mock probes only on
`:8031`; live `:8000` probes were GETs plus one 501 login, one 413 and CORS/envelope checks (source
addresses `127.0.0.9` / `127.0.0.1`). Browser: one headless Chromium probe. Evidence files:
`docs/audit/scratch/wave3-security/` (`probe-result.json`, `ephem-dev.log`, `ephem-trusted.log`,
`prod-mock.log`, `prod-live.log`, `npm-audit-*.json`, `big.json`, `probe.cjs`).

## 0. Executive summary

The wave-2 hardening is real and mostly verified at runtime. Headers/CSP (including `frame-ancestors 'none'`
and blocked framing), CORS allow-list, error envelopes with `request_id` (404/405/413/415/422/429/501),
64 KiB body cap, case-insensitive Content-Type enforcement, post-validation email quotas, cumulative OTP
guard (resend-safe, no-pending counts), production docs gating + mock refusal, no-PII logging, upstream
header isolation, clean dependency audits and clean git history all check out.

Remaining material issue: the wave-1 SEC-01 trusted-proxy fix only holds when uvicorn is started with
`--no-proxy-headers`. Dockerfile.api does that, but README:53, Makefile:17/20, CI:135 and the live `:8000`
server do not — verified runtime bypass of the per-IP limit with rotating `X-Forwarded-For` from loopback.
Three smaller items: CSP still allows inline handlers (`'unsafe-inline'`, accepted-for-now), production
same-origin CSP still whitelists localhost:8000, and `npm start` binds `*:3200`.

Counts: P0 0 · P1 1 · P2 1 · P3 2 (4 findings; 1 REMAINING-P1, 1 REMAINING-accepted, 2 NEW).

## 1. What was verified as FIXED from wave 1 / wave 2

| Wave-1/2 item | Result | Evidence |
|---|---|---|
| SEC-04 headers/CSP/clickjacking | **FIXED** (CSP `'unsafe-inline'` accepted) | `curl -I :3200/` on `/`, `/auth/login`, `/auth/signup`, `/account`, `/flights/search`, `/robots.txt`, 404: `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' http://localhost:8000 http://127.0.0.1:8000; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` (no `'unsafe-eval'` in prod); `X-Content-Type-Options: nosniff`; `Referrer-Policy: strict-origin-when-cross-origin`; `X-Frame-Options: DENY`; `Cross-Origin-Opener-Policy: same-origin`; `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`; `X-Robots-Tag: noindex, nofollow`; no `X-Powered-By`. No HSTS / `upgrade-insecure-requests` because `NEXT_PUBLIC_SITE_URL` was unset at build (intentional; code adds both only when `isProd && https`). `<meta name="robots" content="noindex, nofollow">`, `/robots.txt` → `Disallow: /`. Playwright: embedding `/auth/login` in an iframe was blocked (`frame-ancestors 'none'`), frame did not load; page `fetch('http://localhost:8000/api/health')` → 200 (CSP allows API fetch); 0 console errors on `/`. |
| CSP inline event handlers | **NOT blocked** (REMAINING accepted) | `script-src … 'unsafe-inline'`: injected `onclick` fired (`inlineHandlerFired=1`). See SEC3-02. |
| SEC-02 Content-Type case bypass | **FIXED** | :8031: 4× `Content-Type: Application/JSON` register (same email) → 200,200,200,**429** `Retry-After: 3600` + envelope `retry_after`; `application/ld+json` → 200; `text/plain` and missing CT → **415** envelope with `request_id`. Live :8000 `Content-Type: Application/JSON` login → 501 (not 415). |
| SEC-05 pre-validation email quota | **FIXED** | :8031 from .33: 3× invalid register body (`{"email":…}`) → 422,422,422; then valid body same email from .34 → **200** (email quota untouched). |
| SEC-03 OTP guard cumulative / resend | **FIXED (in-process)** | :8031: register → 200; 5× wrong OTP → 400; 6th → **429** `Retry-After: 900`, envelope `retry_after=900`; re-register (resend) → 200 then verify with correct `1234` → still **429**; no pending record: 5×404 then 6th → **429**; 502/504 not counted and success clears (covered by `backend/tests/test_guard.py`, `test_api.py:772-808`). Still per-process (single-worker documented/accepted). |
| SEC-07 body cap / bounded state | **FIXED** | :8031 70,043-byte JSON with Content-Length → **413** envelope + `x-request-id`, `cache-control: no-store`, CORS ACAO on allowed Origin; chunked (Transfer-Encoding) → **413**; live :8000 same body → **413** envelope. Limiter max 5000 keys + sweep/oldest eviction, guard `max_entries=5000` + TTL, mock caps 1000, lifespan sweeper 60 s (`ratelimit.py:63-114`, `guard.py:56-72`, `main.py:263-277`). |
| SEC-08 mock footgun | **FIXED** | `FLYBOOKING_MODE=mock ENVIRONMENT=production` on :8031 → process exits 1 with `RuntimeError: FLYBOOKING_MODE=mock is not allowed when ENVIRONMENT=production` (traceback, no listen). Mock provider stores PBKDF2-HMAC-SHA256 (60k, random 16-byte salt) and no plaintext/NID/passport; OTP TTL 300 s, token TTL 3600 s, bounded (`mock_provider.py`). Mock HTTP statuses remain 400/401/404/409 (accepted deviation). |
| SEC-09 docs / API headers / health | **FIXED** | Prod live on :8031: `/docs`, `/redoc`, `/openapi.json`, `/docs/`, `/openapi.json/` → **404 envelope** `{"status":false,"status_code":404,"message":"Not found.","request_id":…}` with `x-request-id`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `cache-control: no-store`, no `server` header (with `--no-server-header`); `/api/health` → `data:{}`; `/api/meta` → `mode:"live", loginAvailable:false, resetAvailable:false`; dev :8031 → `/docs` 200. Live :8000 `/meta` `{mode:live, loginAvailable:false, resetAvailable:false}`, `/health` shows `mode:live` because it runs `ENVIRONMENT=development`. `/api/meta` cache `public, max-age=300, stale-while-revalidate=600`; `/api/health` and errors `no-store`. |
| SEC-01 trusted proxies | **PARTIAL / REMAINING** | `net.py` resolves XFF only for peers in `TRUSTED_PROXIES`, uses last hop, normalises IPv6 /64; tests exist. Works when `--no-proxy-headers` is passed (verified :8031: trusted peer rotating last XFF → 6×422; untrusted peer .2 rotating XFF → 5×422 then 6th 429). Fails in default/non-Docker run paths and on live :8000 → see SEC3-01. |
| SEC-14 request IDs / envelopes | **FIXED for coverage; echo accepted** | 404 `/api/nope`, 405 `DELETE /api/auth/login` (keeps `allow: POST`), 422 search, 413, 415, 429, 501, 401 (mock login) all envelope + `request_id` matching `X-Request-Id`, CORS header when Origin allowed. Client `X-Request-Id` still echoed if `[A-Za-z0-9-]{8,64}` (accepted wave-2 deviation, P3 residual). Disallowed CORS preflight → 400 `text/plain` `Disallowed CORS origin` (still has request-id/security headers; not an envelope — not in the frozen list). |
| CORS | **FIXED** | Live :8000: `Origin: https://evil.example`, `Origin: null`, `Origin: http://127.0.0.1:3200.evil.example` → no `Access-Control-Allow-Origin`; `Origin: http://localhost:3200` → exact ACAO; hostile preflight → 400; allowed preflight → 200 with `allow-methods GET, POST, OPTIONS`, `allow-headers … content-type, authorization, x-request-id`, `max-age 600`; `allow_credentials` false (`main.py:377-385`). Origin parser rejects `*`, path/query origins (`config.py:92-106`, tests). |
| SEC-11 logging | **FIXED** | `grep` of all `logger.*` calls in `backend/app`: only `email_key` (sha256[:16]), `request_id`, path, status, duration, retry_after, attempt count; no body/email/OTP/password. Ephemeral log grep for `probe-uddol`, `Passw0rd`, `1234567890`, `1234`, `0000`, probe emails → **no matches**. Access log includes client IP only. Unhandled exceptions log traceback (accepted note: exception message text could in theory contain data; none of the caught paths embed bodies). |
| SEC-13 dependencies | **FIXED** | `backend/pyproject.toml` + committed `backend/uv.lock` (34 packages; fastapi 0.170.3, uvicorn 0.58.0); `uvx pip-audit --path .venv/lib/python3.14/site-packages` → **No known vulnerabilities found** (exit 0). `npm audit --omit=dev --json` → 0 vulns (20 prod deps); full `npm audit --json` → 0 vulns (438 deps). Note: CI still has no audit job (SECURITY.md itself says not wired); run on schedule. |
| SEC-15 / SEC-16 password/placeholders | **FIXED** | `signup-form.tsx:89` uses `crypto.getRandomValues`; no `Math.random`; placeholders `you@example.com` in login/signup/forgot. Backend still only min 8/max 128 + blank/control-char checks (provider policy unknown; accepted P3). |
| SEC-06 session storage | **Mitigated; accepted risk §4.1** | `src/lib/session.ts`: `uddol.session.v1`, shape validation, token ≤8192, email ≤254, names ≤200, corrupted entries removed, remember → localStorage vs sessionStorage, `clearSession`. Login only accepts a non-empty string token (`login-form.tsx:81-88`), no fabricated session. `/account` labels it "Preview session … browser only — not server-verified yet" (`account-view.tsx:65-99`). No XSS sink except escaped JSON-LD (`json-ld.tsx:5`); `dangerouslySetInnerHTML` grep → only that. Risk (localStorage token + CSP unsafe-inline) remains accepted until provider login. |
| SEC-10 dev LAN bind | **FIXED for dev** | `dev` = `next dev -H 127.0.0.1 -p 3200`; `ss` shows `127.0.0.1:8000` for API. But `npm start` still binds `*:3200` → SEC3-04. |
| Upstream header/cookie stripping | **Verified by code reading** | `upstream.py:55-66` client sends only `Accept: application/json`; `_post` sends `json=payload` built from `RegisterRequest`/`VerifyOtpRequest` with `extra="forbid"` and alias dump (`schemas.py`); no inbound `Cookie`/`Authorization`/`Host` forwarding; `follow_redirects=False`; 3xx → 502 without `Location`; timeouts 20 s / connect 5 s. `tests/test_api.py:29-62` asserts exact URL and exact payload key set (does not explicitly assert absence of inbound headers — code has no such passthrough). Note: default httpx client cookie jar could persist an upstream `Set-Cookie` across calls (no evidence provider sets one; optional hardening `cookies` clearing). |
| Secrets in git | **FIXED / clean** | Tracked env files: `.env.example`, `.env.production.example`, `backend/.env.example` only (no `.env`); `git log --all -p` grep for key/token/password patterns found only the e2e fixture `test-token-123` (`e2e/auth.spec.ts`, `e2e/support/mock-api.ts`). `.env.production.example` is tracked. |
| Tests | **180 passed** | `cd backend && .venv/bin/python -m pytest -q -p no:cacheprovider` → exit 0, 180 dots (includes config, upstream matrix, guard, ratelimit, catalog, headers/413/415/429/500/docs/prod-mock tests). |

## 2. Findings

| ID | Sev | Label | Title | Evidence | Fix | Files |
|---|---|---|---|---|---|---|
| SEC3-01 | P1 | REMAINING | `--no-proxy-headers` is Docker-only; default/README/Makefile/CI runs and live :8000 still allow loopback XFF to bypass IP rate limits | `Dockerfile.api:37` passes `--no-proxy-headers --no-server-header`; `README.md:53`, `Makefile:17,20`, `.github/workflows/ci.yml:135` and live `:8000` (pid 13021, `uvicorn app.main:app --host 127.0.0.1 --port 8000`) do not. Ephemeral README-identical launch: 6 register POSTs from 127.0.0.1 with rotating `X-Forwarded-For: 198.51.100.1..6` → **6×422** (5/h IP cap bypassed; uvicorn log prints spoofed `198.51.100.x:0`). With `--no-proxy-headers TRUSTED_PROXIES=127.0.0.1`: trusted → 6×422, untrusted .2 → 5×422 then **429**. `docs/SECURITY.md:37` already claims uvicorn runs with the flag. live `:8000` also sends `server: uvicorn`. | Add `--no-proxy-headers --no-server-header` to README, Makefile targets, CI e2e launch; restart shared :8000 with flag; add a check so no launch command omits it. | README.md, Makefile, .github/workflows/ci.yml, docs/SECURITY.md, DEPLOYMENT.md, Dockerfile.api, backend/app/net.py |
| SEC3-02 | P2 | REMAINING (accepted) | CSP `script-src 'self' 'unsafe-inline'` executes inline event handlers | Header on :3200 (prod build, no `unsafe-eval`); Playwright injected `onclick` fired (`inlineHandlerFired=1`); `frame-ancestors 'none'` blocked iframe; API fetch 200. Accepted in PLAN + `docs/SECURITY.md:132-150`. | Deferred; nonce middleware + `strict-dynamic` before any third-party script/embed. | next.config.ts, src/middleware.ts, docs/SECURITY.md |
| SEC3-03 | P3 | NEW | Production same-origin CSP still whitelists `http://localhost:8000` / `http://127.0.0.1:8000` | `next.config.ts:6-18`: `rawApi = process.env.NEXT_PUBLIC_API_BASE_URL || ""` treats documented production value `""` (`.env.production.example:12`, `compose.yaml:60`, `Dockerfile.web:14`) as unset and adds localhost origins; static reading. | Only add localhost fallbacks when variable is `undefined` and `!isProd`; add header test for prod+empty base. | next.config.ts, .env.production.example, compose.yaml |
| SEC3-04 | P3 | NEW | `npm start` binds production server on all interfaces (`*:3200`) | `package.json:10` `next start -p 3200`; `ss -ltnp` → `*:3200` (pid 34137); `curl http://192.168.68.108:3200/` → 200. Dev fixed, start not; `Dockerfile.web:42` runs its own `-H 0.0.0.0` so unaffected. | `next start -H 127.0.0.1 -p 3200` (or document); note container binding in docs. | package.json, README.md, Dockerfile.web |

## 3. Remaining / accepted risks and notes (not counted as new findings)

- **Per-email quota lockout by valid-shaped bodies**: moving email accounting after validation stops malformed
  bodies, but anyone who knows an address can still spend its 3/h register or 10/h verify bucket with
  valid-shaped requests (verified pattern: 3 valid register → 4th 429). In live mode that also sends OTP
  mail to the address. Inherent to per-email quotas; accepted trade-off (SECURITY.md §2). Consider higher
  threshold/captcha or IP+email combined limit later.
- **OTP guard eviction**: `AttemptGuard._make_room` evicts earliest-expiring record at `max_entries=5000`;
  a distributed attacker creating 5000 records could flush a victim's counter (expensive; in-process state
  also resets on restart — accepted single-worker constraint §4.2).
- **Request-ID echo**: client `X-Request-Id` `[A-Za-z0-9-]{8,64}` is accepted and echoed (accepted wave-2
  deviation; no CRLF injection).
- **Browser-local session / localStorage token**: accepted §4.1; revisiting required before provider login.
- **HSTS / upgrade-insecure-requests** absent in this build because `NEXT_PUBLIC_SITE_URL` is unset
  (intentional non-indexable preview). Verified in code (`next.config.ts:19,44-51`) only; not re-built.
- **`Server: uvicorn`** on live :8000 (non-Docker launch); fixed by SEC3-01.
- **`security.txt`**: absent; task says not required.
- **Not checked**: real provider responses (no live writes); HSTS/HTTPS production header set at runtime
  (would need a new build); CSP under nonce; a real reverse proxy/TLS topology; IPv6 traffic; dependency
  advisories after 2026-12-30.

## 4. Must-fix list

1. **SEC3-01 (P1)** — add `--no-proxy-headers --no-server-header` to README, Makefile and CI launch
   commands and restart shared `:8000`; keep SECURITY.md's claim true. (One-line per file; restores the
   wave-1 SEC-01 control outside Docker.)
2. **SEC3-03 (P3)** — fix `next.config.ts` falsy-empty handling so a same-origin production build's CSP
   `connect-src` is `'self'` only (plus configured API origin when non-empty).
3. **SEC3-04 (P3)** — bind `npm start` to `127.0.0.1` for local previews; container CMD is unaffected.
4. **SEC3-02 (P2, accepted)** — no action this wave; track nonce CSP before third-party scripts.
