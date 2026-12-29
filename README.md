# Uddol

A new Bangladesh-focused travel platform: **Next.js 16** frontend + **FastAPI** backend, with the
authentication flow wired to the **flybookingbd (FarhanTrip)** API. Built from a reverse-engineering
study of GoZayaan, ShareTrip, Firsttrip, TakeoffBD and FlyGhuri — with an intentionally different
identity ("paper & ink": cream canvas, deep pine ink, marigold accent, editorial serif display).

> **Status:** foundation build. Search & booking run on sample inventory from our own API;
> registration + OTP verification run live through flybookingbd. Final copy, media and the rest of
> the provider's endpoints (login, flight search, booking) are pending from the client. Every
> placeholder string lives in `src/content/`.

---

## Quick start

### 1. Backend (FastAPI, port 8000)

```bash
cd backend
uv venv .venv --python 3.14
uv pip install --python .venv/bin/python -r requirements-dev.txt
cp .env.example .env            # edit if needed (live is the default)
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- Docs: http://localhost:8000/docs · Health: `/api/health` · Meta: `/api/meta`
- Tests: `.venv/bin/python -m pytest -q` (29 tests)

### 2. Frontend (Next.js, port 3200)

```bash
npm install
cp .env.example .env.local      # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
npm run dev                     # http://localhost:3200
```

Checks: `npm run typecheck` · `npm run lint` · `npm run build`

---

## Configuration

### Backend (`backend/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `FLYBOOKING_MODE` | `live` | `live` proxies the real API; `mock` is an in-memory demo (OTP `1234`, verified accounts can log in) |
| `FLYBOOKING_API_BASE` | `https://api.flybookingbd.com/v1` | Provider base URL (server-side only; never called from the browser) |
| `FLYBOOKING_TIMEOUT_S` / `FLYBOOKING_CONNECT_TIMEOUT_S` | `20` / `5` | Per-phase timeouts |
| `FLYBOOKING_REGISTER_PATH` | `/register` | → `POST /api/auth/register` |
| `FLYBOOKING_VERIFY_OTP_PATH` | `/register/register_otp_verify` | → `POST /api/auth/verify-otp` |
| `FLYBOOKING_LOGIN_PATH` | *(empty)* | Empty ⇒ `/api/auth/login` answers `501` until the provider's login endpoint is supplied |
| `OTP_MAX_ATTEMPTS` | `5` | Per-email wrong-code cap (soft in-process guard) |
| `RATE_LIMIT_ENABLED` + `RL_*` | on | In-memory sliding windows per IP / email on the auth POST routes |
| `FRONTEND_ORIGINS` | `http://localhost:3200,http://127.0.0.1:3200` | CORS allow-list (no wildcard, no credentials) |

### Frontend (`.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` | FastAPI base URL used by the browser |

---

## flybookingbd integration

Contract captured in [`docs/api/flybookingbd-auth.md`](docs/api/flybookingbd-auth.md).

| FastAPI route | Upstream call | Notes |
|---|---|---|
| `POST /api/auth/register` | `POST /v1/register` | Exact 16-key wire payload (`companyName`, `NID_Number`, …). Unknown fields are rejected at the gateway (`extra="forbid"`); the gateway only requires password ≥8 chars because the provider's policy is unknown. |
| `POST /api/auth/verify-otp` | `POST /v1/register/register_otp_verify` | `{email, otp}`. Success/failure envelopes from the provider are passed through unchanged (the provider returns HTTP 200 with `status:false` on app errors; the UI handles both). |
| `POST /api/auth/login` | configured `FLYBOOKING_LOGIN_PATH` | `501` in live mode until the login endpoint is known; works in `mock` mode. |
| `POST /api/auth/forgot-password` | — | `501` placeholder ("not connected yet"). |

Gateway behaviour (hardened from provider research, `docs/research/09-flybookingbd-api/report.md`):

- Requests are server-to-server only; browser headers, cookies and authorization are never forwarded.
- Single-flight lock per email on register/verify (prevents double-click double POSTs); no automatic retries on POSTs.
- OTP attempt cap per email (in-process, soft state so a restart never blocks a legitimate verify).
- Per-IP / per-email rate limits on auth routes → `429` + `Retry-After`.
- `X-Request-Id` on every response; error envelopes carry `request_id`.
- Request bodies (passwords, OTP, NID, passport, licences) are never logged.
- Envelope everywhere: `{ "status": bool, "status_code": int, "message": string, ... }`.

### Switching to mock mode

```bash
FLYBOOKING_MODE=mock .venv/bin/uvicorn app.main:app --port 8000
```

Demo: any valid agency form → OTP step shows the code `1234` → verify → sign in with the same
email/password (session is stored in `localStorage`; there is no server session in mock mode).

---

## What works today

**Frontend**

- `/` — hero, flight search ticket (Flight / Stays / Holidays / Visa tabs), one-way & round-trip,
  accessible airport combobox (API-backed, stale-result safe), date fields with formatted labels,
  travellers/cabin popover, popular routes, trust row, destinations, offers, airline strip, CTA.
- `/flights/search` — URL-driven results from FastAPI; cheapest/fastest/best-value sort; filters
  (stops, departure window, airlines, refundable); one-way select → passenger page; round-trip
  two-leg selection with sticky continue bar; loading skeletons, error and empty states; Edit
  search; responsive down to 390 px.
- `/flights/book` — itinerary review + passenger form + fare summary; clearly marked "booking is
  not connected yet" (buttons disabled). Selection survives via `sessionStorage`.
- `/auth/signup` — flyghuri-style account tabs (Travel agency / Individual), agency form mapped
  1:1 to the flybookingbd payload (title, names, email, +880 mobile, password + auto-generate +
  live rule checklist, company, trade & civil aviation licences, NID, passport, division →
  district → zone cascade, address, postcode, terms), inline validation, OTP step (4 boxes, paste,
  auto-advance, resend, change email), success step.
- `/auth/login`, `/auth/forgot-password` — working login form (live: shows the "not connected yet"
  notice from `/api/meta`), remember me, session in `localStorage`; account page + sign-out.
- `/account`, `/offers`, `/stays`, `/holidays`, `/visa`, `/about`, `/contact`, `/faq`, `/terms`,
  `/privacy`, custom 404.
- All copy in `src/content/site.ts`, `src/content/home.ts`, `src/content/pages.ts`.

**Backend**

- `GET /api/health`, `GET /api/meta`
- `POST /api/auth/register`, `POST /api/auth/verify-otp`, `POST /api/auth/login`,
  `POST /api/auth/forgot-password`
- `GET /api/catalog/airports?q=`, `GET /api/catalog/airlines`
- `GET /api/flights/search?from=&to=&depart=&return=&tripType=&adults=&children=&infants=&cabin=`
  — deterministic **sample** inventory (26 airports, 20 airlines, domestic + international
  routes, fare families, round-trip legs); response flagged `sampleData: true`.
- In `mock` mode the same endpoints are served with an in-memory provider.

**Deliberately not built yet** (waiting on the client): real flight/booking/payment endpoints,
individual signup (its endpoint is different in the reference), real content/media, multi-city
search, hotels/holidays/visa flows, password reset, email/SMS support.

---

## Project layout

```
uddol/
├── src/
│   ├── app/                 Next.js App Router
│   │   ├── (site)/          public pages with header/footer
│   │   ├── auth/            auth pages with split-panel shell
│   │   └── layout.tsx, globals.css, not-found.tsx
│   ├── components/          header/footer, search widget, flights, auth, ui helpers
│   ├── content/             placeholder copy — the one place to swap in final content
│   └── lib/                 api client, types, format, search-query, session, bd-geo (sample data)
├── backend/
│   ├── app/                 config, schemas, upstream client, mock provider, guard, ratelimit,
│   │   └── routers/         auth.py, catalog.py
│   └── tests/test_api.py    29 tests (contract, envelopes, rate-limit, OTP cap, catalog)
├── docs/
│   ├── api/flybookingbd-auth.md
│   └── research/            reverse-engineering reports + evidence (see below)
└── PROJECT_BRIEF.md
```

## Verification log (this build)

- `backend`: `pytest` → **29 passed**. Includes exact-payload forwarding tests for
  `POST /v1/register` (all 16 keys, aliases, order) and `POST /v1/register/register_otp_verify`,
  envelope pass-through, `504`/`502` transport mapping, request-id echo, rate-limit 429,
  OTP attempt cap, catalog & flight-search determinism.
- `frontend`: `next typegen && tsc --noEmit` clean · `eslint` clean · `next build` clean (20 routes).
- Browser E2E (Playwright, Chromium):
  - Home → combobox pick → search → 10 results → sort/filter → select → book summary (desktop + 390 px,
    no horizontal overflow, zero page errors).
  - Round trip: 10 outbound + 6 return, selection gating and book summary for both legs.
  - Mock mode: agency signup → OTP (wrong code rejected, resend, demo code) → verified → login
    (wrong password rejected) → account → sign out.
  - **Live-mode proxy against a contract-enforcing stub upstream:** exact 16-key register payload
    and exact verify payload forwarded, wrong-OTP envelope surfaced, no auth/cookie headers leaked,
    login not called (`501`).
- Visual review of home, results, mobile home and signup screenshots; fixes applied (duplicate date
  picker icon, orphaned cabin label, mobile stacking, CTA wrapping, airline truncation, contrast).

## Research (`docs/research/`)

Ten parallel reverse-engineering reports on the references and the provider — all ten delivered.
Start with [`docs/research/SYNTHESIS.md`](docs/research/SYNTHESIS.md): the shared "house style"
all five references copy, the patterns we adopted, the weaknesses we beat, the provider reality,
and a numbered backlog. Then read the individual reports:

| # | Folder | Focus |
|---|---|---|
| 01 | `01-gozayaan-home` | GoZayaan homepage + shell |
| 02 | `02-gozayaan-search` | GoZayaan search → results → fare funnel |
| 03 | `03-sharetrip-home` | ShareTrip homepage + auth |
| 04 | `04-sharetrip-search` | ShareTrip search funnel |
| 05 | `05-firsttrip` | Firsttrip full public surface |
| 06 | `06-takeoffbd` | TakeoffBD full public surface |
| 07 | `07-flyghuri-auth` | FlyGhuri signup/login deep dive + JS DTOs |
| 08 | `08-flyghuri-site` | FlyGhuri public pages |
| 09 | `09-flybookingbd-api` | Provider + FastAPI integration brief (landed first; gateway hardened from it) |
| 10 | `10-design-distinctiveness` | Cross-site visual audit + original direction brief |

## Open questions for the client

1. **Login endpoint** (path + request/response + token or cookie scheme) for subsequent calls.
2. **Flight search / fare rules / booking / payment / cancellation** endpoints and any sandbox or
   test agency account.
3. **Auth scheme** for authenticated calls (`Authorization: Bearer`? API key? IP allow-list?).
4. **Individual vs agency registration:** is `/v1/register` agency-only? Which fields are optional?
   Password policy, OTP length/TTL/resend/attempt rules.
5. **Content pack:** brand name confirmation ("Uddol" is a working name), final copy, media,
   licences/trust details, offers, contact channels, legal text.
6. **Account admin:** should agents also use the provider's admin panel (`flybookingbd.com`) or
   only Uddol's own UI?
