# ADR 0002 — FastAPI as provider gateway with a dual mock/live mode

- **Status:** Accepted
- **Date:** 2026-12-31
- **Scope:** `backend/app/main.py`, `config.py`, `upstream.py`, `routers/auth*.py`, `mock_provider.py`

## Context

The flight inventory, registration and login endpoints belong to an external
flybookingbd (FarhanTrip) API. The client contract covers many more endpoints
than the provider has documented so far, and the provider's auth response shape
is known only from captured traffic (`docs/api/flybookingbd-auth.md`). The team
also needed to build and demo the entire product — search, fares, booking,
payment, accounts — before provider credentials and production paths existed.

Direct browser calls to the provider were not acceptable: it would expose the
provider origin and any credentials, bypass rate limiting, create CORS
requirements we do not control, and make the response shape untestable.

## Decision

Put **FastAPI in front of the provider as a single gateway** and give it two
explicit modes selected by `FLYBOOKING_MODE`:

1. **Mock mode is the default** (`mock`). Every endpoint is implemented against
   in-process, bounded, TTL-aware stores and a local sample flights engine. No
   network calls leave the process. This is what development, tests and the
   Playwright suite run against.
2. **Live mode proxies only configured provider paths.**
   `FlyBookingClient` posts to `FLYBOOKING_API_BASE` for
   `FLYBOOKING_REGISTER_PATH`, `FLYBOOKING_VERIFY_OTP_PATH` and, when set,
   `FLYBOOKING_LOGIN_PATH` / `FLYBOOKING_FORGOT_PATH` / `FLYBOOKING_RESET_PATH`.
   Unconfigured capabilities answer `501 CAPABILITY_UNAVAILABLE`; provider
   responses are normalised (see ADR 0003).
3. **Production refuses mock.** `create_app` raises if
   `ENVIRONMENT=production` and `FLYBOOKING_MODE=mock`, so a deployed API can
   never silently serve demo accounts. `/docs`, `/redoc` and `/openapi.json`
   are disabled in production.
4. **The UI asks what exists.** `GET /api/meta` returns `mode`,
   `loginAvailable`, `resetAvailable`, `registrationOpen` and a `capabilities`
   map. The frontend decides whether to show individual signup, 2FA, social
   buttons, booking/payment or the "not available" notice from that response
   rather than from build-time flags.
5. **Mode is checked per route, not just globally.** `auth.py` and
   `auth_ext.py` branch on `_is_mock(request)`; mock-only endpoints return
   `501` in live mode. `require_user` only resolves bearer tokens in mock mode,
   so authenticated surfaces return `401` in live mode instead of pretending.
6. **PH-01 sits inside the live branch** of `POST /api/auth/register` (see ADR
   0006).

## Consequences

Positive:

- The whole product can be exercised with no provider account and no network:
  `pytest` (286), Playwright (45) and local demos never touch the live API.
- Provider credentials and URLs stay server-side; the browser only knows the
  Uddol API base.
- Adding a provider capability is a local change: add a client method, a config
  path, a branch in the router, and flip the capability flag. The envelope and
  error contract stay stable.
- Misconfiguration is visible: an empty login path produces a clean `501` and
  `/api/meta` reports `loginAvailable: false`.
- Tests can exercise the live branch offline with `httpx.MockTransport`
  (`helpers.live_client`).

Negative / accepted:

- Two behaviours must be kept honest. The mock implements today's parity
  contract; live implements only auth. The README, `/api/meta` and
  `docs/implementation/PARITY-IMPLEMENTATION.md` carry that distinction so a
  demo cannot be mistaken for a live booking service.
- Live login/forgot/reset return the provider payload verbatim; there is no
  response normaliser for login yet, so the frontend sees provider-shaped data.
- Search is **not** proxied in live mode. `flights_engine` always returns
  sample inventory, so `capabilities.sampleSearch` is the honest signal (true
  in mock, false in live) even though `search` is true in both.
- Running `ENVIRONMENT=production` with mock data is impossible by design;
  staging demos must use `ENVIRONMENT=staging`-style values (anything not
  `production`/`prod`).
- A live gateway outage is the frontend's outage: `502`/`504` envelopes are
  surfaced directly, and there are no retries or circuit breakers.

## Alternatives considered

- **Browser calls the provider directly.** Rejected on credential exposure,
  CORS, rate limiting and testability.
- **A Node BFF inside Next.js.** Rejected — it duplicates the gateway in a
  second runtime and puts provider credentials in the web container.
- **A separate mock server process.** Would allow the API to be live-only, but
  doubles the deployment for local work and makes mode a network property
  instead of a flag. The in-process provider keeps `make api-mock` one process.
- **Feature-flag every endpoint independently.** More granular, but the current
  capability map + per-router mode checks already express which surfaces are
  live; adding per-endpoint flags before there are live adapters would be
  configuration without behaviour.
- **Stateless signed tokens instead of `MockProvider`.** Would remove server
  state for auth, but mock signup/login/reset need pending state and revocation
  anyway; the in-memory provider matches the product flow more closely.
