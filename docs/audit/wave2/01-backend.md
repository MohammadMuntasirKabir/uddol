# WS1 — Backend (wave 2)

## Findings addressed (IDs)

BE-01, BE-02, BE-03, BE-04, BE-05, BE-06, BE-07, BE-08, BE-09, BE-10, BE-11 (envelope
consistency only — see deviations), BE-12, BE-13 (credential/token storage only — see
deviations), BE-14, BE-15; SEC-01, SEC-02, SEC-03 (in-process cumulative cap; shared store
remains accepted), SEC-05, SEC-07, SEC-08, SEC-09 (backend docs gating + baseline headers),
SEC-11, SEC-13, SEC-14 (headers/request_id on error paths); DVO-02, DVO-03, DVO-05, DVO-06
(trusted-proxy code), DVO-08; PROD-07 (API fareBreakdown), PROD-08 (API fare families),
PROD-12 (seatsLeft removed), PROD-13 (backend date/pax validation; no `field` code added);
QA-04 (backend requires return), QA-06 (date validation + friendlier 422 messages),
QA-14 (request_id in catalog 422).

## What changed

- **Config** (`app/config.py`, `app/net.py`): `FLYBOOKING_MODE: Literal["live","mock"] = "mock"`
  (invalid values fail startup); bounded timeouts/limits/guard TTL & max entries; HTTPS host
  validation on base URL with trailing slash stripped; registered/verify/login paths validated
  as relative safe paths; wildcard/empty/path-bearing origins rejected; `TRUSTED_PROXIES`
  (IP/CIDR list) validated; `LOG_LEVEL` validated; `is_production` property; cached settings.
- **Upstream normalise** (`app/upstream.py`): only a JSON dict with boolean `status` counts as a
  provider envelope; 2xx non-envelope/204/HTML/list and all 3xx map to 502 error envelopes;
  error HTTP with `status:true` maps to 502; 4xx/5xx dicts without envelope wrap as `status:false`
  with message; 4xx/5xx `status:false` envelopes pass through; app-level 200+`status:false`
  passes through; upstream timeout 504 / connect 502. User-facing 501 messages no longer mention
  internal provider config.
- **Logging + middleware** (`app/logging_config.py`, `app/main.py`): stdlib logger on stdout with
  `request_id` contextvar filter; request completion, startup/live-mode warning, upstream outcomes,
  auth outcomes (hashed email key only), rate-limit hits and unhandled exception traceback logged;
  no bodies/passwords/emails/OTP logged. Pure-ASGI `RequestContextMiddleware` wraps CORS: assigns
  `X-Request-Id`, adds it plus CORS and security headers to every response including 404/405/413/
  415/429/500; 500s return envelope and are logged. Starlette HTTPException handler returns
  envelopes for 404/405 with `Allow` preserved; request validation handler returns friendly
  messages; auth pass-through errors get `request_id` injected. Fixes the old
  ServerErrorMiddleware/CORS ordering gap.
- **Body cap / content type / rate limits**: 64 KiB cap for POST/PUT/PATCH (Content-Length
  pre-check + streamed cap) → 413 envelope; case-insensitive JSON media type (`application/json`,
  `*+json`, parameters) enforced on auth POST routes → 415 envelope; IP limits stay in middleware
  using trusted-proxy-aware `resolve_client_ip` (IPv6 /64 grouping); email limits moved into
  routes **after** Pydantic validation via `enforce_email_limit` (hashed email keys), including a
  new `/api/auth/forgot-password` rule. Cache headers: `public, max-age=300,
  stale-while-revalidate=600` on `/api/meta` and `/api/catalog/*`; `no-store` on POST,
  `/api/health`, auth paths and all error responses; `X-Content-Type-Options: nosniff` +
  `Referrer-Policy: no-referrer`.
- **Guard / limiter / single-flight / mock state**: `SlidingWindowLimiter` bounded
  (`max_keys`, sweep, oldest eviction); `AttemptGuard` cumulative attempts per email (resend does
  not reset, counts attempts with no pending record, TTL expiry, bounded `max_entries`, bounded
  ref-counted locks); verify attempts only increment on non-5xx provider rejections (502/504 don't
  consume); success clears; verify 429 now carries `Retry-After` + `retry_after`. `SingleFlight`
  coalesces concurrent same-email register calls and same email+OTP verify calls (different OTPs
  still serialise under the per-email lock). Lifespan sweeper runs every 60s over limiter/guard/mock.
  MockProvider: PBKDF2-HMAC-SHA256 salted password hash (no plaintext, no NID/passport retention),
  OTP TTL, token TTL + bounded users/tokens/pending, `validate_token`, sweep; mock response HTTP
  status codes unchanged (see deviations).
- **Schemas** (`app/schemas.py`): strips/validates non-blank text fields; rejects blank or
  control-character passwords; BD mobile normalisation (`1[3-9]\d{8}` 10-digit, accepts `01…`,
  `880…`, `+880…`); zip `^\d{4}$`; title literal `MR|MRS|MS` (case-normalised); canonical
  lowercase/trimmed email on all auth requests.
- **Catalog** (`app/catalog.py`): airport coordinates/timezones added; haversine distance-based
  durations and distance-bracket fallback prices; stopover hubs filtered by 1.35× detour budget
  (no more impossible hubs/backtracking); route-aware carriers via home country/region; zoneinfo
  aware departure/arrival computation (DST-safe, absolute arrival always after departure);
  unique flight numbers per result set; all four fare families guaranteed in every result set with
  weighted extra items, family-derived price band, baggage and `refundable` (true iff Flex/Premium
  Flex); `fareBreakdown` adults/children/infants with integer unit/subtotal summing exactly to
  `totalPrice.amount`; `seatsLeft` removed; validation for known 3-letter codes, different
  origin/destination, tripType (`multi_city` → exact message), cabin enum, Asia/Dhaka today,
  depart ≤ today+330d, round-trip requires return ≥ depart, one-way rejects return, traveller
  bounds (adults 1–9, children 0–8, infants 0–4, total ≤9, infants ≤ adults). `search_flights`
  accepts injectable `today` for tests.
- **Meta / health / docs**: `/api/meta` data `{name, mode, loginAvailable, resetAvailable:false}`;
  `/api/health` hides mode in production; `/docs`, `/redoc`, `/openapi.json` disabled when
  `ENVIRONMENT=production`; production + mock refuses to start.
- **Packaging**: added `backend/pyproject.toml` (deps, dev group pytest+ruff, uv `package=false`,
  pytest config `pythonpath=["."]`, ruff E/F/I/B/UP/SIM config, line length 100, py314 target),
  ran `uv lock` (created `backend/uv.lock`), deleted `requirements.txt`,
  `requirements-dev.txt`, `pytest.ini`; updated `.env.example` with mock default comment for
  production live and all new settings.
- **Tests**: rewrote `tests/test_api.py` and added `tests/helpers.py`, `tests/test_config.py`,
  `tests/test_guard.py`, `tests/test_ratelimit.py`, `tests/test_upstream.py`,
  `tests/test_catalog.py` covering config validation, upstream normalise matrix, 404/405/413/415/
  429/500 envelopes + headers + logging, content-type/email rate-limit ordering, cache headers,
  security headers, docs gating, production mock refusal, OTP cumulative/transport-failure rules,
  single-flight concurrency, mock credential/token/OTP storage, fare families/breakdown sums/
  refundable/no seatsLeft, date/traveller/round-trip rules, Asia/Dhaka horizon, all 650 ordered
  airport-pair geometry/arrival invariants, LHR DST, flight-number uniqueness, mock expiry/bounds.

## Files changed

Backend (25):
- Modified: `backend/app/{catalog,config,guard,main,mock_provider,ratelimit,schemas,upstream}.py`,
  `backend/app/routers/{auth,catalog}.py`, `backend/tests/test_api.py`, `backend/.env.example`
- Added: `backend/app/{logging_config,net}.py`, `backend/pyproject.toml`, `backend/uv.lock`,
  `backend/tests/{helpers,test_catalog,test_config,test_guard,test_ratelimit,test_upstream}.py`
- Deleted: `backend/requirements.txt`, `backend/requirements-dev.txt`, `backend/pytest.ini`

Notes (1): `docs/audit/wave2/01-backend.md` (total 26 files including this note).
Scratch (gitignored): `docs/audit/scratch/01-backend/{extract.py,verify_http.py,uvicorn.log}`.

## Checks run + exact results

- `cd backend && uv lock` → `Resolved 34 packages in 242ms`; `backend/uv.lock` created (79,994 bytes).
- `cd backend && uv sync --frozen` → `Prepared 2 packages in 2.84s`, uninstalled `pytest-asyncio
  1.5.0`, installed `ruff 0.17.8`, fastapi moved 0.170.2 → 0.170.3 (lock resolution); kept for
  verification.
- `cd backend && .venv/bin/python -m pytest -q` → exit 0, 180 tests passed (dots only because
  addopts `-q` plus CLI `-q`); `.venv/bin/python -m pytest -o addopts="" -q` →
  `180 passed in 1.47s`.
- `cd /home/rownak/Projects/uddol && uvx ruff check backend` → `All checks passed!`
- `uvx ruff format backend` → `9 files reformatted, 12 files left unchanged`; re-ran ruff check →
  `All checks passed!`; re-ran pytest → `180 passed in 1.47s`.
- Manual mock server check on throwaway `:8021` (`FLYBOOKING_MODE=mock ... uvicorn app.main:app
  --host 127.0.0.1 --port 8021`, killed afterwards; port confirmed closed):
  - `GET /api/meta` → 200 `{status:true,data:{name:"Uddol API",mode:"mock",loginAvailable:true,
    resetAvailable:false}}`; headers `Cache-Control: public, max-age=300, stale-while-revalidate=600`,
    `X-Content-Type-Options: nosniff`, `Access-Control-Allow-Origin: http://localhost:3200`,
    `X-Request-Id` present.
  - `GET /api/health` → 200, `Cache-Control: no-store`.
  - `GET /api/flights/search?from=DAC&to=DXB&depart=2027-02-14&tripType=one_way&adults=2&children=1`
    → 200, 12 itineraries, fare names `['Flex','Premium Flex','Saver','Smart']`, no `seatsLeft`,
    example `fareBreakdown` adults 2×45660=91320 + children 1×34240=34240 + infants 0 → total
    125560 == `totalPrice.amount`, refundable available.
  - `GET /api/nope` with Origin → 404 envelope `{status:false,status_code:404,message:"Not found.",
    request_id:...}` with matching `X-Request-Id` + CORS header.
  - `GET /api/flights/search?from=DAC&to=DAC&depart=2027-02-14` → 422 envelope with request_id
    matching header, message "Origin and destination must be different airports."

## Deviations / left for superbrain

- **BE-11 OpenAPI response models**: added consistent 404/405/422/413/415/429/500 envelopes and
  request_id everywhere, but did not add Pydantic response models / `responses={...}` declarations
  to routes, so dev OpenAPI still lacks documented error schemas. `/docs` is disabled in
  production. Left for a follow-up if OpenAPI schemas are required.
- **BE-13 mock HTTP status parity**: mock provider still returns HTTP 409/404/400/401 for app
  errors (existing mock/frontend contract) rather than the live provider's HTTP 200+`status:false`;
  only credential storage (salted PBKDF2, no NID/passport) and token/OTP expiry/bounds were
  changed. No provider names/internal config notes in user-facing 501 messages.
- **SEC-03 / SEC-06 multi-worker state**: OTP guard, rate limiter, single-flight and mock state
  are still per-process (accepted in PLAN); documented in code as single-worker. Shared Redis is
  out of scope; WS10 owns deployment docs.
- **SEC-09 / DVO-05 / DVO-06 documentation**: backend disables docs in production and sets baseline
  headers; `docs/SECURITY.md`, `DEPLOYMENT.md` alerts/trusted-proxy/worker guidance, README quick
  start are WS10-owned and not touched here.
- **SEC-14 request IDs**: still echoes a validated client `X-Request-Id` (`[A-Za-z0-9-]{8,64}`)
  instead of generating server-only IDs, to preserve the existing correlation contract; IDs now
  survive every error path.
- **PROD-13 `field` code**: search 422s carry user-readable message + request_id, not a separate
  `field` key (frozen wire contract only required message + request_id).
- **Health mode**: `/api/health` keeps `data.mode` in non-production, hides it in production.
- **Catalog semantics**: discovery/outbound `departure.at` is local at the origin airport (Dhaka
  local for Dhaka departures) and `arrival.at` local at destination; naive local ISO strings kept
  for frontend compatibility, absolute ordering guaranteed by zoneinfo conversion. Every result
  set deliberately includes all four fare families (sample inventory), so refundable filters are
  never empty.
- **`.env.example`** default `FLYBOOKING_MODE=mock`; production deployments must set `live`
  explicitly (and `ENVIRONMENT=production` makes mock+production fail fast).

## Risks

- `uv sync --frozen` bumped local `.venv` fastapi 0.170.2 → 0.170.3 per fresh lock; the running
  `:8000` old server is untouched and still old live code until superbrain restarts it. CI should
  use `uv sync --frozen`.
- In-memory limiter/guard/single-flight/mock state requires a single API worker; multiple workers
  would multiply quotas and split OTP/attempt state (accepted trade-off, needs Redis later).
- Stricter registration validation (4-digit zip, BD 10-digit mobile normalisation, title
  MR/MRS/MS, non-blank names/licences) will reject payloads previously accepted; the existing
  frontend already conforms, but any other client must be checked.
- Config now rejects `FRONTEND_ORIGINS=*`, non-HTTPS base URLs and absolute/`..` upstream paths at
  startup; deployment envs relying on old permissive values will fail fast (intended).
- Mock HTTP error statuses remain 400/401/404/409 while live provider app errors are HTTP
  200+`status:false`; clients that branch on HTTP status rather than envelope `status` may see
  different behavior between modes.
- Exception log traceback includes exception message text; request bodies/PII are never logged,
  but an upstream exception containing payload data would be logged (none of the caught upstream
  paths include bodies).
