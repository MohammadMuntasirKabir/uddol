# 09 — FarhanTrip / flybookingbd API provider: reverse-engineering + FastAPI integration brief

**Verdict up front:** the provider is a thin, unfinished **PHP / CodeIgniter** reseller backend. Only two JSON
endpoints are known (register + OTP verify, both captured earlier in `docs/api/flybookingbd-auth.md`). Nothing
else is publicly documented: no docs page, no OpenAPI, no robots/sitemap, no readable login endpoint, no airport
or flight routes on any obvious path. The public web surface around it is stock templateware — an Adminty admin
login on `flybookingbd.com`, a "coming soon" theme with dead assets on `api.flybookingbd.com`, a 124-byte typo
page on `farhantrip.com`, and an empty Apache index on `api.farhantrip.com`. Uddol's own backend must be the
product; the provider is plumbing whose real contract still has to be confirmed with the account owner.

All work was read-only (GET / OPTIONS only; **zero POSTs**). Checked 2026-12-29 14:15–14:32 UTC.

---

## 1. Snapshot

| Item | Value |
|---|---|
| Scope | `api.flybookingbd.com`, `flybookingbd.com` (+ `www`), `api.farhantrip.com`, `farhantrip.com`; FlyGhuri `/auth/signup` + `/auth/login` chunks as a pattern reference only |
| Methods | `GET`, `OPTIONS` (CORS preflight with `Origin: http://localhost:3200`); no POST/PUT/DELETE; no login/signup/booking attempts |
| Request budget | 35 curated GETs + 6 OPTIONS in the main probe, plus 16 follow-up GETs (register/account/login/assets/cookie re-checks); 5 FlyGhuri GETs + 22 JS chunks + 1 FlyGhuri screenshot load; 7 screenshot page loads total. No wordlist, no fuzzing |
| Tooling | `curl` (headers/bodies via `scripts/probe.py`, `requests`), Node + `playwright-core` + `/usr/sbin/chromium` (`scripts/screens.js`), Python 3.14 |
| Hosts | All four resolve to **66.116.197.42**; TLS Let's Encrypt (`YR1`/`YR2`, certificates valid Nov 2026–Mar 2027); `Server: Apache` everywhere except FlyGhuri (`nginx/1.24.0`) |
| Artifacts | `report.md` (this file), `data/*.json`, `data/probe/*` (raw headers/bodies), `data/flyghuri/*` (chunks), `screens/*.jpg`, `scripts/*` |

Host map (`data/targets.json`):

| Host | Root | Stack signature | Role |
|---|---|---|---|
| `api.flybookingbd.com` | 200 — `Farhantrip \|\| Flight API` | Apache, PHP (`PHPSESSID`), CodeIgniter (`csrf_cookie_name`, CI 404) | JSON API host; `/v1/register*` live, everything else probed 404 |
| `flybookingbd.com` / `www` | 200 — `Admin Login \|\| FarhanTrip` | Apache, PHP, CodeIgniter + Adminty theme | Admin panel login (form POST `/account/process`) |
| `api.farhantrip.com` | 200 — `Index of /` | Apache, **no app** | Abandoned host; empty directory listing; assets 404 |
| `farhantrip.com` / `www` | 200 — `FarhanTrip` | Apache, static 124-byte file | Placeholder; body begins with malformed `<thml>` |

Signatures worth remembering: CodeIgniter 3-style 404 page (1 130 bytes, `#E13300` selection colour, "The page
you requested was not found."); CodeIgniter CSRF pair `csrf_test_name` (form field) + `csrf_cookie_name` (cookie);
`index.php` in the path still resolves to the root page; API errors are JSON **with HTTP 200**. No `X-Powered-By`,
no version banners, no `robots.txt`, no `sitemap.xml` on any host.

---

## 2. Visual identity

**Admin login (`flybookingbd.com`)** — full-bleed dark illustration (wireframe globe, faint square grid, circuit
traces) behind a borderless single-column form; no logo, wordmark or footer. Heading **"Sign In"**, subtext
*"For your protection, please verify your identity."* Inputs are translucent dark slate with 4–6 px radius;
primary button is a **teal outline ghost button**. Typography: **Chakra Petch** (Google Fonts, via
`loginassets/css/app.min.css`). Theme tokens from `app.min.css`: `--bs-body-bg:#1d2835`, `--bs-body-color:
rgba(255,255,255,.75)`, `--bs-link-color:#67aaff`, `--bs-primary:#0271ff` / `#4e9cff`, `--bs-theme:#009be3`.
Background images: `/loginassets/css/images/cover-dark.jpg`, `pattern-dark.png`. Template meta: `<html
`data-bs-theme="dark">`, `body.pace-top`, author meta **"Bhushan"**, template is **Adminty**-style. The favicon is
a 410 KB `.ico` containing 8 images. Field-level oddity: the password input is server-rendered with
`value="12345678"` (demo value baked into the HTML). Mobile 390×844 renders fine (form fits, no clipping), but
labels/subtext are low-contrast and small.

**API landing (`api.flybookingbd.com`)** — a stock "coming soon" theme: "We are / coming soon", countdown JS
(pinned to 1 January), About/Services/Subscribe/Contact sections filled with **lorem-ipsum** and template
boilerplate ("Why Light?", "W3C Valid HTML Code", "PHP working contact form"), contact block with placeholder
`sales@yourwebsite.com` / `tel:000-0000-0000`, social links all `href="#"`, subscribe form pointing at a
**Mailchimp list belonging to the template author** (`mgscoder.us2.list-manage.com/...`). Its CSS/JS all point at
`https://api.farhantrip.com/web/...`, which returns 404 — the page therefore renders **completely unstyled**
(verified: screenshot `api-flybookingbd-coming-soon-1440.jpg`). The only working asset is
`api.flybookingbd.com/web/js/main.js` (unused by the page).

**`farhantrip.com`** — literally 124 bytes: `<thml><title>FarhanTrip</title><body><h1><center>Welcome To Farhan
Trip</center></h1></body></thml>` (typo in the tag). **`api.farhantrip.com`** — Apache `Index of /`, empty.

**What this means for Uddol:** the provider has no consumer brand to collide with. Nothing here is a design
reference; the sidebar is that Uddol must never surface these pages, and that a "premium" provider impression
would be false advertising.

---

## 3. Information architecture

Only the following routes could be confirmed to exist. Everything else is the CodeIgniter 404 page.

| Host | Route | Method | Observed |
|---|---|---|---|
| `api.flybookingbd.com` | `/` and `/index.php` | GET | 200 landing placeholder |
| | `/v1/register` and `/v1/register/` | POST (captured); GET/OPTIONS answer too | 200 JSON; CORS `*` |
| | `/v1/register/register_otp_verify` | POST (captured); GET/OPTIONS | 200 JSON; CORS `*` |
| `flybookingbd.com` | `/`, `/account/login?m=0355` | GET | 200 admin login page |
| | `/account/process` | POST (form action); GET → 302 | 302 `Location: https://flybookingbd.com/account/login?m=0355` |
| | `/favicon.ico`, `/loginassets/css/*`, `/loginassets/js/*`, `/loginassets/webfonts/*`, `/loginassets/css/images/*` | GET | 200 static |
| | `/assets/cloudflare-static/rocket-loader.min.js` | GET | **404** (dead Cloudflare reference) |
| FlyGhuri (reference) | `/auth/signup`, `/auth/login` | GET | 200 Next.js pages |

Absent on every provider host: `robots.txt` (404), `sitemap.xml` (404), `/docs`, `/swagger`, `/openapi.json`
(404), `/v1` index (404), `/api`, `/api/v1`, `/health` (404), `/terms`, `/privacy`, `/about` on the admin host
(404). No public-facing marketing site exists for either brand. URL syntax is standard CodeIgniter
(`/controller/method` on the admin host; `/v1/<controller>/<method>` on the API host) — the pattern suggests
more `/v1/<resource>/<action>` routes may exist for authenticated customers, but none are guessable from public
pages and we did not enumerate (see §7 for the exact list probed).

---

## 4. Feature inventory

| Capability | Evidence | Status | Notes |
|---|---|---|---|
| Agency registration (JSON) | `POST /v1/register`, 16-field payload in `docs/api/flybookingbd-auth.md` | **Known from capture** | Field spec inferred from one sample; no schema docs |
| Registration OTP verification (JSON) | `POST /v1/register/register_otp_verify`, `{email, otp}`, success envelope captured | **Known from capture** | Message says login info is e-mailed afterwards |
| API documentation / discovery | `/docs`, `/openapi.json`, `/swagger`, `/v1` all 404 | **Absent** | Provider must supply a spec or sample calls |
| API login | `/v1/login` OPTIONS → 404 | **Unknown** | Captured docs list it as an open question |
| Flight search / airports / airlines / fares / booking / payment | `/v1/airports`, `/v1/airlines`, `/v1/flights`, `/v1/search`, `/v1/flight/search`, `/v1/booking`, `/api`, `/api/v1` → 404 | **Not public** | Either authenticated-only, different paths, or not exposed |
| Admin panel login (HTML) | `flybookingbd.com/` form → `/account/process`, CSRF, `lOgin=190` | **Observed** | Separate CodeIgniter session app; not usable as an API |
| Consumer booking front end | none found for `farhantrip.com` / `flybookingbd.com` | **Absent** | Provider is B2B; the "agent" is the customer |
| Public landing/content | stock "coming soon" template with placeholder text | **Broken** | Dead assets, lorem ipsum, template author's Mailchimp |
| Status/health/version endpoint | `/health` 404; no headers | **Absent** | Gateway cannot monitor upstream health except by timing a JSON error |

Compare: FlyGhuri's client (a *different* backend, see §7) exposes a much richer agent surface — login + OTP
challenge, individual vs agency registration with document uploads, airports/airlines/cities/countries, flight
SSR, bookings, wallets/banks, chat, support tickets, PNR import. Treat that as the **feature ceiling a BD OTA
wholesaler API usually offers**, not as evidence that flybookingbd has any of it.

---

## 5. Auth & account flows

### 5.1 Provider registration (captured contract — do not re-POST live)

1. `POST https://api.flybookingbd.com/v1/register` with exactly:
   `email, mobile, companyName, password, tradeLicenseNumber, civilAviationLicenseNumber, NID_Number,
   passportNumber, division, district, zone, title, firstName, lastName, address, zip`.
   Sample notes: `mobile` is 10 digits local (`7XXXXXXXXX`, no `+880`); `title` is a salutation (`MR`);
   `division`/`district`/`zone` are uppercase (`DHAKA`); `NID_Number` is the only all-caps key. Every value in
   the doc is **example data**.
2. `POST /v1/register/register_otp_verify` with `{"email", "otp"}` (sample OTP 4 digits).
   Captured success: `{"status": true, "status_code": 200, "message": "OTP Verification successfull. Please
   check your mail for login information."}` — note the provider's spelling "successfull".
3. Login details arrive by **e-mail**; there is no token in the verify response. Login itself is unknown.

Live probes confirm the two routes accept GET/OPTIONS as well as POST, trailing slash tolerated, and the
response is always the JSON envelope (see §7). Nothing indicates whether `/v1/register` is agency-only; every
field is required in the sample, including trade licence, civil aviation licence, NID and passport.

### 5.2 Provider admin login (HTML, `flybookingbd.com`)

- `GET /` → form `action="https://flybookingbd.com/account/process" method="POST"` (no enctype → urlencoded).
- Fields, in DOM order: `bsUsername` (text, label "Email Address", no `autocomplete`), `password` (type=password,
  **server-rendered `value="12345678"`**), `csrf_test_name` (hidden, 32 hex, rotates per request),
  submit `lOgin=190` (mixed-case name, must be sent verbatim). "Remember me" checkbox has **no `name`** so it is
  never submitted. "Forgot password?" is `href="#"` (dead).
- CSRF/session: `csrf_cookie_name` (Max-Age 7200, path `/`, **not** HttpOnly) + `PHPSESSID` (Max-Age 7200,
  HttpOnly, session). CI3 double-submit style.
- `GET /account/process` → `302` to `/account/login?m=0355`; `OPTIONS /account/process` also `302`. The `m=`
  parameter is presumably a flash-message code (inference). `/account/login?m=0355` renders the same form.
- Client JS: `loginassets/js/app.min.js` (27 KB) is the Adminty theme bundle — **no fetch/XHR, no API paths,
  no route strings**; `vendor.min.js` is a 1.06 MB stock vendor bundle. Login is a plain form POST; no AJAX.
  Passive Playwright capture: page loads 13 requests, 1 console error (missing rocket-loader script), zero XHR.
- Browser exposure: `https://api.flybookingbd.com` sends `Access-Control-Allow-Origin: *` on its two endpoints,
  so the JSON API *could* be called from a browser. Uddol should not: server-to-server keeps CORS/credentials
  simple and lets us rate-limit and redact.

### 5.3 FlyGhuri signup/login — pattern reference only

See §7.3. Do not conflate: `api.flyghuri.com` is a **Django** backend with a completely different envelope and
hosting. It is useful as a UX/API-shape benchmark: verify e-mail by OTP *before* creating the account, split
individual vs agency registration, nest agency documents under an `agency` object, and issue
`{access, refresh}` tokens sent in an `Authorization` header (`Bearer` scheme + `token.access`).

---

## 6. Search → results → booking funnel

**Not observable.** There is no consumer search UI and no public flight endpoint at the provider. The only
funnel the provider exposes is: *agency form → e-mail OTP → credentials mailed → (presumably) admin panel*. All
search/results/fare/booking questions are therefore open (U9/U10 in `data/unknowns.json`).

Implication for Uddol: our product's search → results → fare → passenger → payment funnel must be designed and
built against our own backend contract now, with the **provider adapter isolated behind one module**; the mock
mode (`FLYBOOKING_MODE=mock`, already present in `backend/app/mock_provider.py`) is what makes the UI buildable
until the account owner supplies search/booking docs or a sandbox. Any Uddol UI copy promising live fares must
wait for that.

---

## 7. API / network observations

### 7.1 Host headers and CORS

| Probe | Result |
|---|---|
| `GET api.flybookingbd.com/` | `200`, `Server: Apache`, `Content-Type: text/html; charset=UTF-8`, sets `csrf_cookie_name` + `PHPSESSID` (Max-Age 7200), `Cache-Control: no-store, no-cache, must-revalidate`, `Expires: Thu, 19 Nov 1981 08:52:00 GMT`, `Transfer-Encoding: chunked` |
| `OPTIONS /v1/register` with `Origin: http://localhost:3200`, `Access-Control-Request-Method: POST`, `Access-Control-Request-Headers: content-type,authorization` | `200`, body = `{"status":false,"status_code":4,"message":"Invalid JSON data sent in request body."}`; `Access-Control-Allow-Origin: *`; `Access-Control-Allow-Methods: GET, POST, OPTIONS, PUT, DELETE`; `Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With`; **no** `Allow`, **no** `Vary`, **no** `Max-Age`, **no** credentials header |
| Same for `/v1/register/register_otp_verify` | identical |
| `OPTIONS /v1/login`, `OPTIONS /v1/airports` | `404` CodeIgniter HTML, no CORS headers |
| `GET /v1/register` (and `/v1/register/`, `/v1/register/register_otp_verify`), `Accept: application/json` | **`200` `application/json`** with the same `status_code: 4` error — the handlers do not check the HTTP method; they only try to parse a JSON body |
| `POST` (not sent) | Contract says `Content-Type: application/json`, no CSRF token, no cookie/session needed |

Header hygiene is essentially absent: no HSTS, no `X-Content-Type-Options`, no `X-Frame-Options`, no CSP, no
rate-limit or request-id headers, on either provider host.

### 7.2 Discovery results (all GET; full table in `data/discovery.json`)

`/v1`, `/v1/`, `/v1/airports`, `/v1/airlines`, `/v1/flights`, `/v1/search`, `/v1/flight/search`, `/v1/booking`,
`/api`, `/api/v1`, `/docs`, `/swagger`, `/openapi.json`, `/v1/docs`, `/v1/openapi.json`, `/health` →
**404 CodeIgniter HTML (1 130 bytes)**. `/index.php` → 200 landing page. On `api.farhantrip.com`, `/v1` and
`/v1/airports` → Apache 404 (355 bytes, ISO-8859-1). `api.farhantrip.com/web/css/bootstrap.min.css` and
`/web/js/main.js` → 404, confirming that host no longer serves the landing assets.

### 7.3 FlyGhuri chunks (different backend — pattern reference)

Confirmed different: `api.flyghuri.com` returns a **Django technical 404 with `DEBUG = True`** naming URLconf
`core.urls` and patterns `admin/`, `api/v1/`, `^media/(?P<path>.*)$`; front end is Next.js (RSC, `x-nextjs-cache:
HIT`, `X-Powered-By: Next.js`) on nginx/1.24.0. Nothing shared with Apache/PHP flybookingbd.

Client bundle facts (22 chunks, `data/flyghuri/chunks/`; extracted in `data/flyghuri_patterns.json`):

- Base URL **`https://api.flyghuri.com/api/v1`**; RTK Query `prepareHeaders` sets the
  **`Authorization` header** (`Bearer` scheme + `token.access`) when a token exists, `Content-Type:
  application/json` unless the body is `FormData`, and a static **`X-Portal-Type: b2c`**;
  `credentials: "include"` (cookies also sent). Token shape `{access, refresh}` persisted in the Redux store.
  No refresh-token interceptor was found in the chunks.
- Envelope: **`{status: "success" | ..., code: 200|201|..., message, data}`** — not flybookingbd's `bool/int`.
  Login answering **`code: 201`** means "OTP required"; then `/auth/validate-login-otp` completes it. The
  client's error normaliser parses `Details:` payloads for `message|errors|error|detail`.
- Auth routes: `/auth/login` (`{email,password,rememberMe}`), `/auth/validate-login-otp`
  (`{email,otp,remember_device}`), `/auth/register`
  (`{first_name,last_name,email,password,phone_code,phone_number,email_verified_at}`),
  `/auth/send-email-verification`, `/auth/verify-email-otp` (`{email,otp}` → `data.email_verified_at`),
  `/auth/agency-register`, `/auth/verify-token`, `/auth/logout`, `/auth/forgot-password`,
  `/auth/reset-password`, `/auth/google/login` (`{access_token}`), plus `/auth/verify-email`.
- Agency registration is a **nested** payload: `{agency: {agency_name, phone_code, phone_number, email, city,
  country, address, iata_number, currency, nid_front_copy, trade_license_copy, civilaviation_copy, tin_copy,
  incorporation_certificate_copy, logo, refcode}, user: {first_name, last_name, email, password, phone_code,
  phone_number, email_verified_at}}`. IDs are numeric; document fields are upload paths. After submit the client
  toasts "Agency registration submitted successfully!" and redirects to `/auth/login` — i.e. manual approval.
- Other endpoints visible in the bundle: `/country` (public, fetched anonymously on signup load, 200 JSON),
  `/city`, `/airline`, `/airport`, `/bank-list`, `/supplier`, `/flight/get-ssr/`, `/flight/select-ssr/`,
  `/booking/`, `/booking/add-manual-ssr/`, `/booking/update/traveler/`,
  `/booking/update/system-ticket-time-limit/`, `/booking/upload-traveler-document`, `/uploads/file`,
  `/uploads/scan-passport`, `/uploads/scan-ticket`, `/uploads/download/?url=`, `/profile`,
  `/profile/agency`, `/profile/change-password`, `/notifications/`, `/chat/*`, `/support-ticket`, `/pnr-import`,
  `/cache/clear`.
- Client-side rules observed: password ≥8 chars with upper+lower+digit+special `[@$!%*?&]`; e-mail regex;
  phone validated against `/country` dial codes; registration requires an OTP-verified e-mail and (for agencies)
  agency name + NID copy + trade-licence copy. These are **FlyGhuri's** rules, not flybookingbd's.

### 7.4 Gateway state already in the repo (observed 14:30 UTC, read-only)

`backend/app/` already contains `config.py`, `schemas.py`, `upstream.py`, `mock_provider.py`, `main.py`,
`routers/auth.py`, `routers/catalog.py`. Live findings that affect it:

1. **Error HTTP status.** `normalise_response()` returns the upstream HTTP status whenever the body has
   `"status"` — so a live `status:false, status_code:4` comes back to our frontend as **HTTP 200**. Upstream's
   app code `4` is also dangerously close to a 4xx and must not be confused with HTTP. Needs the §9.4 mapping.
2. **Unknown fields forwarded.** `RegisterRequest` uses `extra="allow"` and `to_upstream()` dumps everything;
   the captured contract is exact, so `extra="forbid"` (or an explicit allow-list) is safer.
3. **Password policy borrowed.** The min-8 + upper/lower/digit/special rule in `schemas.py` is FlyGhuri's
   client rule, not a flybookingbd rule. It can reject registrations the provider would accept. Keep only a
   minimum length until U5 is answered.
4. **`mobile` regex** (`^\+?[0-9]{10,15}$`) is more permissive than the 10-digit sample — acceptable, but note
   the captured sample would itself fail if you tighten to 10 digits (it contains literal `X`s).
5. **No OTP state** — `verify-otp` is a pure pass-through: no pending-session requirement, no attempt limit,
   no resend cooldown, no single-flight; a double-clicked register would POST twice. `MockProvider` keeps state
   in a process dict and demo OTP `1234` (upstream sample `0000`).
6. **No rate limiting, no request-id, no body logging/redaction layer** in `main.py`.
7. `login_path` is blank → `/api/auth/login` returns 501; mock returns a demo token. This matches U1.
8. `FlyBookingClient` uses one 20 s timeout; recommend per-phase timeouts + explicit `follow_redirects=False`.
9. CORS allows `allow_headers=["*"]` with credentials; restrict to `content-type, authorization`.

None of these is a blocker for today's build; they are the concrete deltas for the gateway design below.

---

## 8. Content inventory

No airlines, routes, offers, payment methods or licences are published by the provider. Available "content"
is template filler and evidence of neglect:

- Admin login copy: "Sign In", "For your protection, please verify your identity.", "Email Address",
  "Password", "Forgot password?" (dead), "Remember me" (unnamed checkbox). No logo, no contact info, no
  copyright line.
- API landing copy: "We are / coming soon"; "Get in touch with us!"; placeholder `sales@yourwebsite.com`,
  `tel:000-0000-0000`; social icons to `#`; Mailchimp form `mgscoder.us2.list-manage.com/subscribe/post?u=
  57eb49699512ae629a24aca54&id=bfa98bd8f0`; contact form handler `contact-process.php`; lorem-ipsum "Our Story".
- `farhantrip.com`: "Welcome To Farhan Trip" (in malformed `<thml>`); meta description on the API page claims
  "Farhan Trip, A travel agency in Bangladesh providing flights, hotels, visas, and holiday packages…".
- FlyGhuri reference (not provider): Next.js auth pages, Google One Tap, public `/country` data.

Evidence JSON: `data/admin_login_form.json`, `data/api_contract.json`, `data/flyghuri_patterns.json`,
`data/targets.json`, `data/discovery.json`, `data/preflights.json`, `data/cookies.json`, `data/probes.json`,
`data/request_budget.json`, `data/screens_network.json`, `data/unknowns.json`. Screens:
`screens/flybookingbd-admin-login-{1440,390}.jpg`, `screens/api-flybookingbd-coming-soon-{1440,390}.jpg`,
`screens/farhantrip-root-1440.jpg`, `screens/api-farhantrip-index-1440.jpg`,
`screens/flyghuri-signup-1440.jpg`.

---

## 9. Borrow-worthy patterns / weaknesses to beat — and the FastAPI gateway design

### 9.0 Weaknesses of the provider (do the opposite in Uddol)

- No documentation, no OpenAPI, no changelog, no status page; landing page is an unstyled "coming soon".
- App-level failures are returned as **HTTP 200** with a proprietary code (`4`) that collides with HTTP semantics.
- POST-only routes answer GET with 200 and a body-parsing error — no method discipline.
- `OPTIONS` reports `DELETE`/`PUT` as allowed on registration endpoints; CORS is `*` on a PII-heavy API.
- Admin login is a dead-end template: dead "Forgot password?", prefilled password, unnamed checkbox, a
  missing Cloudflare script logging a 404, CSRF cookie not `HttpOnly`, 2-hour sessions.
- Stale infra: `api.farhantrip.com` is an empty Apache directory index; `farhantrip.com` is a typo'd stub; the
  landing page loads zero CSS/JS.
- Silence on OTP policy (length, TTL, resend, attempts) and on rate limits; no idempotency keys, no request IDs.

Borrow-worthy: nothing visual. Worth borrowing only as an integration lesson — wrap the provider behind a
typed, versioned gateway with our own error semantics, our own OTP state, and a mock mode so the product never
depends on the provider's uptime or its undocumented behaviour.

### 9.1 Recommended gateway shape (target)

```
Uddol web (Next.js, :3200)  ──HTTPS──▶  Uddol FastAPI (:8000)
                                          /api/auth/register        → POST {base}/register
                                          /api/auth/verify-otp      → POST {base}/register/register_otp_verify
                                          /api/auth/login           → 501 until U1
                                          /api/health, /api/meta
                                        role: validation, rate limit, OTP state, redaction, mock/live switch
                                        no browser → provider calls; provider base URL from env only
```

### 9.2 Environment configuration (`pydantic-settings`; names aligned with existing `backend/app/config.py`)

| Variable | Default | Purpose |
|---|---|---|
| `FLYBOOKING_MODE` | `mock` in dev, `live` in prod | `mock` \| `live`; invalid values must fail startup, not silently fall through to live |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | Fixed; reject non-HTTPS or non-allow-listed hosts at startup |
| `FLYBOOKING_TIMEOUT_S` | `20` | Read timeout; add `FLYBOOKING_CONNECT_TIMEOUT_S=5` |
| `FLYBOOKING_REGISTER_PATH` | `/register` | Relative to base |
| `FLYBOOKING_VERIFY_OTP_PATH` | `/register/register_otp_verify` | Relative to base |
| `FLYBOOKING_LOGIN_PATH` | *(empty)* | Empty ⇒ `/api/auth/login` returns 501 with a clear message |
| `FRONTEND_ORIGINS` | `http://localhost:3200,http://127.0.0.1:3200` | CORS allow-list (comma-separated) |
| `REDIS_URL` | *(empty ⇒ in-memory for dev)* | OTP sessions + rate-limit counters; required in prod |
| `OTP_TTL_S` / `OTP_MAX_ATTEMPTS` / `OTP_RESEND_COOLDOWN_S` | `900` / `5` / `60` | OTP state machine knobs (confirm against U6) |
| `TRUSTED_PROXY_HOPS` | `1` | For client-IP extraction behind a proxy; do not trust raw `X-Forwarded-For` |
| `REQUEST_TIMEOUT_S` | `10` | Client-facing timeout budget for the register/verify calls |

Operational rules: one shared `httpx.AsyncClient` per process (`follow_redirects=False`, per-phase timeout
`httpx.Timeout(20.0, connect=5.0, write=10.0, pool=5.0)`), `Accept: application/json`, JSON bodies with
`Content-Type: application/json`, **never** forward browser headers/cookies/Authorization, never accept a
client-supplied upstream URL. Log `mode`, `base_url` host and latency at startup.

### 9.3 Pydantic models matching the captured contract exactly

Reference module: `scripts/gateway_reference_models.py` (self-tests run; verified that the dumped keys equal
the 16 captured keys exactly and that `extra` is rejected). Core excerpt:

```python
class UpstreamEnvelope(BaseModel):
    model_config = ConfigDict(extra="allow")
    status: bool
    status_code: int          # application code, NOT HTTP (HTTP is 200 even on failure)
    message: str = ""

class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True, str_strip_whitespace=True)
    email: EmailStr
    mobile: str = Field(min_length=10, max_length=15)          # sample: 10 local digits, no +880 (U5)
    company_name: str = Field(alias="companyName", min_length=1, max_length=160)
    password: str = Field(min_length=1, max_length=128)         # provider policy unknown (U5)
    trade_license_number: str = Field(alias="tradeLicenseNumber", min_length=1, max_length=80)
    civil_aviation_license_number: str = Field(alias="civilAviationLicenseNumber", min_length=1, max_length=80)
    nid_number: str = Field(alias="NID_Number", min_length=1, max_length=80)   # only all-caps key
    passport_number: str = Field(alias="passportNumber", min_length=1, max_length=80)
    division: str = Field(min_length=1, max_length=80)          # sample uppercase BD admin unit
    district: str = Field(min_length=1, max_length=80)
    zone: str = Field(min_length=1, max_length=80)
    title: str = Field(min_length=1, max_length=12)             # salutation, sample "MR"; enum unknown
    first_name: str = Field(alias="firstName", min_length=1, max_length=80)
    last_name: str = Field(alias="lastName", min_length=1, max_length=80)
    address: str = Field(min_length=1, max_length=240)
    zip: str = Field(min_length=1, max_length=12)               # sample "1212"
    def to_upstream(self) -> dict: return self.model_dump(by_alias=True, exclude_none=True)

class RegisterOtpVerifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    email: EmailStr
    otp: str = Field(min_length=4, max_length=6, pattern=r"^[0-9]+$")   # sample 4 digits (U6)
```

Design notes: keep the provider field names in the wire model and expose snake_case **or** camelCase
deliberately at our own API edge (current `schemas.py` exposes snake_case aliases to FastAPI while dumping
camelCase upstream — fine, document it). Do not enforce uppercase or trim `division`/`district`/`zone`
client-side; preserve user input. All fields are required **for now**, because the only evidence is an
all-fields sample; make company/licence fields `Optional` only after U4 returns. The response side needs a
model for our public envelope (`status`, `status_code`, `message`, optional `data`, optional `request_id`) and
never returns the raw upstream body on failure.

### 9.4 Error-envelope mapping (replaces the current pass-through)

Upstream says HTTP 200 for an app failure. Our gateway must translate both layers:

| Upstream observation | Gateway HTTP | Gateway envelope (message; `status_code` = HTTP) | UI hint | Internal log |
|---|---|---|---|---|
| `200`, `{status:true, status_code:200, …}` | 200 | pass through the envelope; prefer our own UI copy and keep the provider `message` for logs | success / OTP entry screen | upstream code 200, latency |
| `200`, `{status:false, status_code:4, "Invalid JSON data sent in request body."}` | **422** | "Some of the submitted details are missing or malformed." | form-level error | upstream code 4 + raw message |
| `200`, `{status:false, status_code:409/400/…}` (unseen; assumed possible) | 409 / 400 / 401 / 403 / 404 / 429 when code is a known HTTP-like value | mapped safe message | form-level error | upstream code + raw |
| `200`, `{status:false, status_code:<anything else>}` | **502** | "The booking provider returned an unexpected response." | generic error + request id | code + raw body |
| `4xx` HTML/JSON (e.g. CI 404 on a misconfigured path) | **502** (config fault, not user error) | "The booking provider returned an unexpected response." | generic error | full status + 200-char snippet |
| `5xx` / HTML / non-JSON | **502** | "The booking provider returned an unexpected response." | generic error | status + snippet |
| connect/read timeout | **504** | "The booking provider timed out. Please try again." | retry CTA | phase (`connect`/`read`) |
| other transport error | **502** | "Could not reach the booking provider. Please try again." | retry CTA | exception class, no headers |
| our validation error (Pydantic) | **422** | `{status:false, status_code:422, message:"email: …"}` (current behaviour is fine; keep) | inline field error | field names only, no values |
| rate limited at gateway | **429** + `Retry-After` | `{…, retry_after}` | "Too many attempts…" + countdown | key hash, limit |
| unknown exception | 500 | generic | generic error | stack trace with PII scrubbed |
| login before U1 | 501 | "Login is not connected yet…" | hide/disable login form | — |

Every gateway envelope should also carry `request_id` (W3C `X-Request-Id` echoed in the response header) and,
on failures caused by upstream, `provider_code` where known. Do not expose raw upstream messages on 4xx/5xx
they can contain HTML or internals; keep them in logs. On success, the verify message is provider copy, so
decide whether the UI shows our own copy and logs theirs, or vice versa — do not string-patch "successfull".

### 9.5 OTP step state (server-side)

Because the provider returns no session, no expiry and no token, state lives in Uddol:

| Step | Our route | Precondition | Upstream call | State transition |
|---|---|---|---|---|
| 1 | `POST /api/auth/register` | valid `RegisterRequest`; per-IP + per-email rate limits; no in-flight lock currently held for this email | `POST /v1/register` | on `status:true`: write `reg:otp:{sha256(email)}` → `{stage: otp_sent, sent_at, attempts: 0}`, TTL `OTP_TTL_S`; return `{status:true, status_code:200, message, data:{stage:"otp_sent", email_masked:"u***@example.com", resend_after_s:60}}` |
| 2 | `POST /api/auth/verify-otp` | session exists and `stage=otp_sent`; `attempts < OTP_MAX_ATTEMPTS`; cooldown met | `POST /v1/register/register_otp_verify` | on success: `stage=verified`, `verified_at=now`, delete any stored registration payload (never store the password), keep a short-lived `reg:verified:{hash}` marker; return `{status:true, status_code:200, message:"Email verified. Check your inbox for your login details.", data:{stage:"verified", next:"check_email_for_login_details"}}` |
| 3 | `POST /api/auth/login` | — | **unknown (U1)** | 501 until path + payload are supplied |

Rules: (a) `verify-otp` for an e-mail with no session returns **409** "Start registration first." and does
**not** call upstream; (b) increment `attempts` **before** the call so concurrent guesses cannot exceed the cap;
(c) after `OTP_MAX_ATTEMPTS`, set `stage=locked` and return 429 with `Retry-After`; (d) a successful verify
consumes the session so replay returns 409; (e) single-flight lock `reg:lock:{hash}` (SET NX, 30 s) around
`register` and around `verify-otp` to collapse double submits; (f) store only `email_hash`, stage, timestamps,
counters — **never store the password, NID, passport or the OTP**; (g) resend: not supported until U6 names the
endpoint — the UI should say "check your inbox" rather than offer a resend that POSTs register again; (h)
`MockProvider` can keep its dict but should use the same names/statuses as the live path (`demo_otp` is fine; label
it in `/api/meta`).

### 9.6 CORS

`allow_origins=settings.origins` (explicit list, 3200 dev + production origin), `allow_credentials=False`
(Uddol uses no cookies today), `allow_methods=["GET","POST","OPTIONS"]`, `allow_headers=["content-type",
"authorization","x-request-id"]`, `expose_headers=["x-request-id","retry-after"]`, `max_age=600`. Never add
`"*"`; never proxy the provider's `Access-Control-Allow-Origin: *` to the browser; the provider's CORS policy
is irrelevant once calls are server-side.

### 9.7 Rate limiting

Gateway-level, per client IP (via trusted proxy config) **and** per e-mail hash, backed by Redis in prod
(in-memory acceptable in dev, single process):

| Route | Limit | Response |
|---|---|---|
| `POST /api/auth/register` | 5 / hour / IP; 3 / hour / e-mail; 1 in-flight per e-mail | 429 + `Retry-After` + request id |
| `POST /api/auth/verify-otp` | 10 / hour / e-mail; 20 / 10 min / IP; min 2 s between attempts | 429 + `Retry-After`; attempts capped in OTP session |
| `POST /api/auth/login` (when live) | 10 / 15 min / IP + per e-mail; 20 / hour / e-mail | 429 |
| everything else | 120 / min / IP baseline | 429 |

Use a small token-bucket or `slowapi`; do not rely on upstream (no rate-limit headers exist). Return the same
message for rate-limited and unknown-account cases where that could enumerate accounts.

### 9.8 Logging and redaction

- Log per request: `request_id`, route, HTTP status, gateway `status_code`, upstream HTTP status, upstream
  `status_code`, latency, mode, client IP **hashed** or truncated.
- **Never log** `password`, `otp`, `NID_Number`, `passportNumber`, `tradeLicenseNumber`,
  `civilAviationLicenseNumber`, `mobile`, `address`, `zip`, full e-mail, or raw request/response bodies for
  `/register`, `/verify-otp`. E-mail → `sha256(lower(email))[:12]`; mask for display (`u***@example.com`).
- Implement a `logging.Filter`/structlog processor that drops keys in a DENY set recursively (covers
  exceptions and `extra={}`), and keep `httpx`/`httpcore` loggers at WARNING so URLs with paths aren't logged at
  INFO. Uvicorn access logs are fine (no bodies) but disable query-string logging.
- Correlate: generate `X-Request-Id` at the gateway (accept a client-supplied one only if it matches
  `^[A-Za-z0-9-]{8,64}$`), store it on `request.state`, include it in every log line and in error envelopes.
  We cannot send it upstream (no such header observed) — do not invent headers.
- Exception handlers must not echo `str(exc)` for upstream failures; log it, return generic copy.
- Access control: `/docs`/`/openapi.json` of our FastAPI can stay public; do not expose a token/credentials
  debug endpoint; config dumps must not print secrets.

### 9.9 Retry / idempotency cautions

- **`/v1/register`: never auto-retry.** A timeout or 5xx after the request left our process may still have
  created the account/OTP; a retry can produce "e-mail already registered" or a second OTP mail. On ambiguous
  failure return 504/502 with a "check your inbox before trying again" message, log the ambiguity, and allow the
  user to retry deliberately (idempotent from the user's perspective only after they confirm). Use a 30 s
  single-flight lock; accept an optional `Idempotency-Key` from our frontend, cache the in-flight/completed
  outcome for 24 h keyed by `(email_hash, idempotency_key)` so a double-click returns the same response without
  a second upstream POST. Never reuse an idempotency key for a different payload.
- **`/v1/register/register_otp_verify`: never auto-retry** either; a retry with the same OTP may burn it or
  trigger a lockout upstream. Retry only when the failure is a transport error **before** the request was
  written (hard to prove with httpx — treat as non-retryable) and always surface "try again" to the user.
- Idempotent GETs (airports, airlines, search once they exist) may retry once with jittered backoff, respecting
  `Retry-After` if a 429 ever appears; `POST` search may be safe to retry only after the provider confirms it
  is read-only. Until then, zero retries on POST.
- Timeouts: enforce a client budget (e.g., 25 s total) and return 504 rather than letting the frontend hang;
  do not queue retries in the background. A background retry of register is the worst option — it would
  register an account nobody is waiting for.
- Circuit breaker: optional; after N consecutive transport failures, short-circuit to 503/504 with `Retry-After`
  to protect user experience, since the provider has no health endpoint.

### 9.10 Exact unknowns to ask the user (also `data/unknowns.json`)

| ID | Question | Blocks |
|---|---|---|
| U1 | API **login endpoint + payload** for agency accounts (path, email/password field names; token, cookie, or OTP challenge?) | `/api/auth/login`, session design |
| U2 | Auth scheme for subsequent calls: `Authorization: Bearer`? static API key? session cookie? IP allow-list? | every authenticated adapter method |
| U3 | Token lifetimes + refresh endpoint, if any | token storage/refresh |
| U4 | Does `POST /v1/register` always create the account before OTP? Is it agency-only? Can individuals register with blank company/licence fields? | required vs optional model fields |
| U5 | Required/optional fields, max lengths, mobile rule (10 digits? leading 0? `+880`?), `title` enum, password policy, `zip` format, whether division/district/zone must match canonical lists | Pydantic validators and frontend forms |
| U6 | OTP length (sample is 4), TTL, resend endpoint, attempt limit, lockout policy | OTP state machine + UX |
| U7 | Exact success body of `POST /v1/register` (any reference id, masked e-mail, expiry?) | response model + copy |
| U8 | Full `status_code` catalogue and messages (validation, duplicate e-mail/mobile, expired/wrong OTP, throttled) | error mapping |
| U9 | Flight search (one-way/return/multi-city), fare rules, SSR, booking, payment/issuance, cancellation endpoints and payloads | the whole post-login product |
| U10 | Is there a sandbox/staging base URL, test agency account or mock data? | building search UI before live access |
| U11 | Provider rate limits / idempotency guarantees for register and OTP verify? Safe to retry after timeout? | gateway retry policy |
| U12 | Does the user receive admin-panel (`flybookingbd.com`) credentials by mail — should Uddol surface that panel or only its own UI? | onboarding UX |
| U13 | Must Uddol's server IP be allow-listed at the provider? | deployment checklist |

Also worth asking while we have them: whether the `status_code` values are stable, whether the provider can
supply a Postman collection or a route list, and who the technical contact is when OTP mails fail.

---

## 10. Do-not-copy list + evidence index

**Do not copy:** FarhanTrip / flybookingbd / Farhantrip names, logo, favicon, meta/OG descriptions or the
"Farhantrip || Flight API" / "Admin Login || FarhanTrip" strings; the Adminty admin template CSS/JS/markup,
its background images (`cover-dark.jpg`, `pattern-dark.png`) or its Chakra Petch styling; the "coming soon"
theme text, lorem ipsum, the template author's Mailchimp list or contact placeholders; FlyGhuri's HTML, CSS,
chunk code, copy, Google One Tap configuration or brand assets; the sample registration payload
as real data. Uddol's visual system ("paper & ink", serif display + humanist sans, marigold accent) is
deliberately unrelated to everything above.

**Evidence index**

| Path | Contents |
|---|---|
| `scripts/probe.py` | Read-only host/endpoint/CORS probe (35 GETs + 6 OPTIONS); writes `data/probes.json`, `data/probe/*` |
| `scripts/flyghuri_chunks.py` | Downloads `/auth/signup` + `/auth/login` and their 22 JS chunks; writes `data/flyghuri/*` |
| `scripts/screens.js` | Playwright screenshots + passive network log (`data/screens_network.json`) |
| `scripts/build_data.py` | Builds the curated JSON evidence files from `probes.json` |
| `scripts/gateway_reference_models.py` | Pydantic v2 reference models + result mapping; self-test passes |
| `data/targets.json` | Hostmap: IP/TLS/stack/root status/notes |
| `data/discovery.json`, `data/preflights.json` | Per-URL discovery matrix and OPTIONS/CORS results |
| `data/admin_login_form.json` | Admin form action/fields/CSRF/cookies/after-POST behaviour/assets |
| `data/api_contract.json` | Captured register/verify contract + live envelope quirks |
| `data/flyghuri_patterns.json` | FlyGhuri endpoint/DTO/auth pattern reference (flagged different backend) |
| `data/cookies.json`, `data/request_budget.json`, `data/unknowns.json` | Cookie attributes, budget, U1–U13 |
| `data/probe/*` | Raw headers/bodies, incl. CI 404 page, landing HTML, admin login HTML/CSS/JS, FlyGhuri Django 404 |
| `data/flyghuri/chunks/` | Unmodified FlyGhuri JS chunks + signup/login HTML |
| `screens/*.jpg` | 7 captures: admin login 1440/390, API landing 1440/390, farhantrip 1440, api.farhantrip 1440, FlyGhuri signup 1440 |
