# 27 — Security & audit-fix verification

**Date:** 2026-12-31 · **Commit:** `d031037` + uncommitted wave-2/3 working tree (reviewed at ~00:11–00:26 +06)
**Scope:** read-only verification of the P0/P1 audit fixes in the rebuilt app. No source edits, no server restart.
**Targets:** Next dev at `http://127.0.0.1:3200` (production build `NEXT_PUBLIC_SITE_URL` unset → intentionally `noindex`; dev CSP profile) · FastAPI at `http://127.0.0.1:8000` (`mode=mock`, rate limits disabled, launched with `--no-proxy-headers --no-server-header`).
**Isolated probes:** `backend/.venv` `TestClient` with `Settings(_env_file=None, ...)` and `httpx.MockTransport`; scripts saved in `docs/reverse-engineering/scratch/security-verify/` (`verify_security.py`, `contrast.py`).

> Verification-condition note: another process edited `backend/app/main.py` at 00:21–00:23 during this session. A transient snapshot rejected bodyless POSTs with 415 (`/api/auth/social/apple`, `/api/bookings/{id}/cancel`); after the 00:23:05 edit the bodyless-POST path is restored and the full backend suite passes (**279 passed**). All results below are from the post-edit snapshot.

---

## Verdict

| # | Area | Verdict |
|---|---|---|
| 1 | PH-01 live legal gate + `registrationOpen` | **PASS (backend)** · P2 residual: web UI never reads `registrationOpen` |
| 2 | SEC3-01 proxy-header flags + `TRUSTED_PROXIES` docs | **PASS** (docs, CI, Makefile, Dockerfile, running API) |
| 3 | CSP / security headers | **PASS on headers**; P1 config gap: prod same-origin client API base falls back to `localhost:8000`; P3: `unsafe-inline` CSP |
| 4 | CORS PUT/PATCH/DELETE preflight | **PASS** |
| 5 | Session / account authz, foreign booking, logout, reset | **PASS** |
| 6 | Token exposure in logs / browser | **PASS** (demo reset token mock-only, labelled in-product; bearer token in Web Storage noted) |
| 7 | Contrast, error-summary target, skip links | **PASS** (computed ratios; 0 old failing classes remain) |
| 8 | Legal drafts + draft banners | **PASS** (substantive drafts; privacy preconditions noted) |

---

## 1. PH-01 — live registration gate

**Verified (isolated `TestClient`, `FLYBOOKING_MODE=live`, `httpx.MockTransport`):**

```
PH01.live_flag_false.register.status: 503
PH01.live_flag_false.register.error_code: REGISTRATION_LEGAL_PENDING
PH01.live_flag_false.register.message: Agency registration is temporarily paused while our legal terms are finalised. Please check back soon.
PH01.live_flag_false.register.request_id_matches: True
PH01.live_flag_false.meta.registrationOpen: False
PH01.live_flag_false.meta.loginAvailable: False
PH01.live_flag_false.upstream_calls: 0
PH01.live_flag_true.meta.registrationOpen: True
PH01.live_flag_true.register.status: 200
PH01.live_flag_true.upstream_called: True
PH01.mock.meta.registrationOpen: True
PH01.mock.register.status: 200
```

- Implementation: `backend/app/routers/auth.py:75-95` (gate before provider call; mock bypasses), `backend/app/main.py:388` (`registrationOpen: mode == "mock" or settings.legal_pages_final`), `backend/app/config.py:40`.
- Mock stays open and `/api/meta` mock advertises `registrationOpen: true` (live `:8000` confirms `mode=mock`).
- Error goes through the standard envelope with the request id (`error_code=REGISTRATION_LEGAL_PENDING` also covered by `test_error_codes.py::test_503_registration_legal_pending_code`).

**Residual — P2 (UI does not consume the flag):** `grep -r registrationOpen src` → **0 hits**. The signup form only gates the individual tab (`signup-form.tsx:305-306`); in live+flag-false the full agency form (including NID/passport fields) stays enabled, the request is only rejected on submit, and the auth aside / individual notice still claim "Agency and individual registration are open" (`src/app/auth/layout.tsx:8`) / "Agency registration and email verification are available now" (`signup-form.tsx:876`). Server gate is sound, UX/honesty lags.

## 2. SEC3-01 — proxy headers / trusted proxies

- `--no-proxy-headers --no-server-header` present in every active launch: `README.md:53`, `Makefile:17,20`, `.github/workflows/ci.yml:135`, `Dockerfile.api:37`. Grep of all non-archive launch commands found no other uvicorn invocation without them (only historical audit artifacts under `docs/audit/wave1/` still show the old form).
- `TRUSTED_PROXIES` documented: `README.md:141,298-300`, `DEPLOYMENT.md:102,136,173-177`, `compose.yaml:34-38` (intentionally empty default; explicit warning about shared proxy bucket).
- Running `:8000` (pid 344174) was started with both flags; `/api/health` response has **no `Server` header**.
- P3 doc gap: `LEGAL_PAGES_FINAL` is documented only in `README.md` + `backend/.env.example`; it is missing from `DEPLOYMENT.md`, `compose.yaml` and `.env.production.example`, so a production compose deployment must add the env var itself to unlock registration (safe default: stays paused).

## 3. CSP and security headers

`curl -sI http://127.0.0.1:3200/` (dev profile):

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' http://localhost:8000 http://127.0.0.1:8000 ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
X-Frame-Options: DENY
Cross-Origin-Opener-Policy: same-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
X-Robots-Tag: noindex, nofollow
```

**Prod logic (`next.config.ts`) inspected:** `isProd = NODE_ENV === "production"` (line 3); localhost API origins are only added inside `else if (!isProd)` (lines 14-18) — **no localhost fallback in production**; `'unsafe-eval'`, `ws: wss:` are dev-only; `upgrade-insecure-requests` and HSTS are added only for prod + `https://` `NEXT_PUBLIC_SITE_URL`; `X-Robots-Tag` only when not indexable. `X-Frame-Options: DENY` + `frame-ancestors 'none'`, COOP `same-origin`, Referrer policy present.

**Gap G-01 (P1) — prod same-origin API base still falls back to localhost.** Docs/compose tell production to build `NEXT_PUBLIC_API_BASE_URL=""` for same-origin `/api/*` (`DEPLOYMENT.md:153`, `.env.production.example:12`, `compose.yaml` web build arg `""`), and prod CSP correctly allows only `'self'` (no localhost). But the browser client does:

```ts
// src/lib/api.ts:4-6
export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");
```

`""` is falsy → the same-origin production build calls `http://localhost:8000`, which prod CSP (`connect-src 'self'`) then blocks. Dev `:3200` masks this because dev CSP allows localhost. Any browser auth/search call in the documented same-origin production topology will fail until `?? ""` / relative-URL handling is used (or the env is always set to an absolute origin). This is a deployment-blocking config bug, not a CSP regression.

**Note (P3):** production CSP keeps `script-src 'unsafe-inline'` (no nonce/hash) while the bearer session token lives in `localStorage`/`sessionStorage` (`src/lib/session.ts:126` etc.) — defense-in-depth limitation if an XSS sink ever appears. No XSS sink found in this pass. FastAPI `/api/*` sends no CSP/X-Frame-Options/COOP by design (documented in `DEPLOYMENT.md:94-101`; edge/proxy is expected to add them).

## 4. CORS preflight

`OPTIONS /api/bookings/bkg_x` with `Origin: http://localhost:3200`, `Access-Control-Request-Method` ∈ {PUT, PATCH, DELETE}, `Access-Control-Request-Headers: authorization,content-type,idempotency-key`:

```
CORS.PUT.status:    200 allow-origin=http://localhost:3200 allow-methods=GET, POST, PUT, PATCH, DELETE, OPTIONS allow-headers=Accept, Accept-Language, Content-Language, Content-Type, authorization, content-type, idempotency-key, x-request-id
CORS.PATCH.status:  200 (same)
CORS.DELETE.status: 200 (same)
```

Live `:8000` also returns the same for all three methods; actual `GET /api/meta` with allowed origin returns `Access-Control-Allow-Origin: http://localhost:3200` + `Vary: Origin`; a disallowed origin gets **no** ACAO. `allow_credentials=False`; `max_age=600`; `main.py` CORS config allows those methods/headers. **PASS.**

## 5. Auth / session / authorization

Full flow against a fresh mock app (`verify_security.py`):

```
AUTH.no_token.account.status: 401 code=AUTH_REQUIRED
AUTH.bad_token.account.status: 401 code=AUTH_REQUIRED
AUTH.with_token.account.status: 200 email=verify-owner@example.com
AUTH.with_token.session.status: 200
BOOKING.owner.create.status: 200
BOOKING.owner.get.status: 200
BOOKING.foreign.GET.status: 404 code=NOT_FOUND
BOOKING.foreign.PATCH.status: 404 code=NOT_FOUND
BOOKING.foreign.POST payment.status: 404 code=NOT_FOUND
BOOKING.foreign.POST cancel.status: 404 code=NOT_FOUND
BOOKING.foreign.list: total=0
AUTH.logout.status: 200
AUTH.after_logout.account.status: 401 code=AUTH_REQUIRED
AUTH.after_logout.session.status: 401 code=AUTH_REQUIRED
AUTH.logout_no_token.status: 401 code=AUTH_REQUIRED
RESET.forgot.status: 200 token_prefix=demo_reset_ keys=['expiresAt', 'resetToken']
RESET.first_use.status: 200
RESET.reuse.status: 400 code=INVALID_TOKEN
RESET.old_password.login: 401 code=AUTH_INVALID
RESET.new_password.login: 200
```

- `/api/account` 401 without/with invalid token, 200 with mock bearer; `/api/auth/session` also 200.
- Foreign booking is hidden as 404 on every verb tested and absent from the intruder's list (`owner` email check in `bookings.py:858-864`).
- Logout revokes the token and all user tokens (`auth_ext.py:189-197`); subsequent account/session → 401; logout without token → 401.
- Reset token is single-use (second use 400 `INVALID_TOKEN`), old password no longer works, reset also revokes existing sessions (`test_forgot_and_reset_password_flow`).
- `require_user` rejects non-mock modes by design (`deps.py`) — live account surface is advertised unavailable.
- Backend suite: **279 passed** (`pytest -o addopts="" -q`).

## 6. Token exposure in browser-visible flows / logs

- Backend logging grep: no logger statement references tokens, passwords, OTPs, NID, passport or `authorization`; auth logs only `outcome/status/email_key` (hashed) and request id. Request log records method/path/status/duration only (`main.py:260-263`). No bodies are logged.
- Frontend console: only `console.error` in `api.ts:147,167` (dev-only; method + path + error, no headers/token) and error boundaries (`error.tsx:22`, `global-error.tsx:294`). Paths never carry tokens.
- Bearer token is stored in Web Storage (`uddol.session.v1`, local or session depending on remember) — visible to any XSS (see CSP note). No console/localStorage logging of the token.
- Demo reset token: returned only in `_is_mock` branch (`auth.py:228-240`, `mock_provider.py:428+`); live returns 501 unless `FLYBOOKING_FORGOT_PATH` is configured. UI shows it with an explicit "Demo mode — no email is sent; the reset link is shown here instead." note (`forgot-password-form.tsx:197`) and links to `/auth/reset-password?token=…`. Mock-only and labelled in-product; not mentioned in README/SECURITY (minor doc nit).

## 7. Contrast, error-summary target size, skip links

**Old failing classes:** `text-paper/45` → **0 occurrences**; `text-ink/60` → **0**; wordmark `opacity-55` → removed (now `text-paper/75`, comment in `wordmark.tsx:13`). `text-marigold-deep` still appears 11× but only on light surfaces / decorative icons / list markers / focus rings; the former dark-surface uses now use `text-marigold` (`page.tsx:274`), `text-ink` on marigold (`page.tsx:342`), and `text-marigold` on the auth aside (`auth/layout.tsx:55`).

Computed WCAG ratios (`contrast.py`, alpha composited):

| Pair | Result |
|---|---|
| `paper/70` on `ink` (footer headings, notes) | **7.85:1** ✔ |
| `paper/75` on `ink` (wordmark companion) | **8.81:1** ✔ |
| `paper/80` on `ink` | **9.82:1** ✔ |
| `marigold` on `ink` | **6.86:1** ✔ |
| `ink` on `marigold` | **6.86:1** ✔ |
| `marigold-deep` on `paper-soft` / `paper` | **5.06 / 4.76:1** ✔ |
| `clay` on `paper` / `paper-soft` | **5.25 / 5.58:1** ✔ |
| `ink-soft` on `paper` / `paper-soft` | **7.01 / 7.44:1** ✔ |
| `ink-mute` on `paper` / `paper-soft` | **4.91 / 5.21:1** ✔ |
| `marigold-deep` on `marigold-soft` (not currently used as a text pair; `.demo` badge has no bg) | 3.98:1 — watch item only |
| `ink/60` on `paper` (reintroduced class would be 4.28:1) | not present |

- `text-marigold-deep` on `paper` at 4.76:1 passes AA even for small text (the remaining "Coming soon" eyebrow is on a light panel).
- **Error summary:** links now `inline-flex min-h-6 items-center py-0.5` (24 px target) with `ul.space-y-0.5` (`error-summary.tsx:47,56`), fixing A11Y-05's 18 px links. Each target meets 24×24; 2 px list gap is acceptable because targets are no longer undersized.
- **Skip links:** present in `(site)/layout.tsx` (via `skipLinkClass`, `min-h-11`), `auth/layout.tsx` (sr-only/focus, `h-11`, target `<main id="main">` exists), `not-found.tsx`, `error.tsx`, `global-error.tsx`. Root layout has no chrome/skip link (fine).

## 8. Legal pages

`GET /terms`, `/privacy`, `/policies/cancellation` → **200**; each renders one `role="note"` banner **"Draft for review — not final legal text"** (`src/components/legal-page.tsx:32-45`) plus page-header "Draft pending legal review · Last revised 30 December 2026" (banner string appears twice in HTML/RSC payload, once visually). Section counts: Terms 15, Privacy 15, Cancellation 12 (`src/content/pages.ts:265,443,582`); content is substantive (account/booking rules, fare/refund mechanics, data categories, lawful basis, sharing, retention, rights, international transfers, cookies, complaints).

**Residual — G-03 (P2, gated):** the privacy draft still says the legal entity, registration details and monitored privacy contact are pending (`pages.ts:451,576`) and its "Data we collect" list names "licence details" / "passport details" but **not NID** explicitly, while agency signup collects `NID_Number` and `passportNumber`. Because `LEGAL_PAGES_FINAL=false`, live signup is paused, so PH-01 stays closed; but setting the flag true before updating these sections would re-open the P0 condition. Add NID/national-ID, controller identity and a working privacy contact before flipping the flag (README already says review first).

---

## Remaining gaps (severity + evidence)

| ID | Sev | Gap | Evidence | Suggested fix |
|---|---|---|---|---|
| G-01 | **P1** | Production same-origin build targets `http://localhost:8000` in the browser; prod CSP blocks it | `src/lib/api.ts:4-6` (`\|\|` fallback), `DEPLOYMENT.md:153`, `.env.production.example:12`, `compose.yaml` web build arg `""`, `next.config.ts:14-18` | Treat empty string as same-origin (`?? ""` / relative `/api`), drop localhost fallback in prod, add a build/e2e check |
| G-02 | P2 | Web UI never consumes `meta.capabilities.registrationOpen`; paused-live form is fully usable and copy says registration is open | grep `registrationOpen` in `src` = 0; `signup-form.tsx:305-306,876`; `auth/layout.tsx:8` | Disable/replace form with paused notice when flag false; align copy |
| G-03 | P2 | `LEGAL_PAGES_FINAL=true` can unlock before privacy draft names NID, entity and privacy contact | `src/content/pages.ts` privacy §1/§2/§15; `auth.py:75-95` | Complete privacy minimums before flag; consider requiring legal review evidence |
| G-04 | P3 | Prod CSP allows `script-src 'unsafe-inline'`; session token in Web Storage (XSS token-theft depth) | `next.config.ts:25`; `src/lib/session.ts`, `src/lib/api.ts:41-44` | Add nonce/hash CSP later; consider httpOnly cookie session |
| G-05 | P3 | `LEGAL_PAGES_FINAL` absent from `compose.yaml` / `DEPLOYMENT.md` / `.env.production.example`; compose can't unlock it without an override | grep: only `README.md` + `backend/.env.example` | Document/pass through compose default `false` |

Non-gaps accepted: demo reset token shown in UI (mock-only, labelled; appears in URL query by design); API edge headers (CSP/XFO) delegated to proxy per DEPLOYMENT; FastAPI `/api/meta` reports mode (documented non-secret).

---

## Checklist

- [x] **PH-01** live+`legal_pages_final=False` → 503 `REGISTRATION_LEGAL_PENDING`, no upstream call; mock open; `registrationOpen` true mock / false live(false) / true live(true) — isolated TestClient evidence.
- [x] **PH-01 UI flag** — **no** (P2 residual): `registrationOpen` unused in `src`.
- [x] **SEC3-01** README/Makefile/CI/Dockerfile/running `:8000` include `--no-proxy-headers --no-server-header`; no `Server` header; `TRUSTED_PROXIES` documented (README/DEPLOYMENT/compose).
- [x] **Headers** dev runtime CSP/XFO/COOP/Referrer/nosniff/Permissions-Policy/noindex present; prod config removes localhost, `unsafe-eval`, `ws:`; HTTPS-only HSTS/upgrade-insecure.
- [ ] **Prod client API base** — **no** (G-01 P1): empty `NEXT_PUBLIC_API_BASE_URL` falls back to localhost.
- [x] **CORS** PUT/PATCH/DELETE preflight with Authorization + Idempotency-Key allowed; disallowed origin no ACAO.
- [x] **Auth** `/api/account` 401 no/bad token, 200 mock token; foreign booking 404 on GET/PATCH/payment/cancel/list empty; logout revokes; reset single-use + old password fails; 279 backend tests pass.
- [x] **Logs** no tokens/passwords/OTP/NID in backend logs or frontend console; demo reset token mock-only and labelled in-product (not in repo docs).
- [x] **Contrast** old `text-paper/45` / `text-ink/60` / `opacity-55` gone; computed pairs pass; `marigold-deep` only on light surfaces.
- [x] **Target size** error-summary links `min-h-6` 24 px; **skip links** in site/auth/error/global-error/not-found layouts.
- [x] **Legal** `/terms` `/privacy` `/policies/cancellation` 200, draft banners, 15/15/12 sections; privacy NID/entity/contact pending (gated).
