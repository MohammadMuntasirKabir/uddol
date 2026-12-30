# Backend contract hardening pass (2026-12-31)

## Result

- `cd backend && .venv/bin/python -m pytest -q` → **279 passed** (274 prior + 5 new tests).
- `.venv/bin/python -m ruff check .` → clean.
- `.venv/bin/python -m ruff format --check .` → clean.
- Only `backend/app/**` and `backend/tests/**` were modified; no commits.

## Changes

- **Booking create contract shape** (`app/routers/bookings.py`): `POST /api/bookings` now
  accepts `{searchId, legs:[{legIndex,itineraryId,fareId}], passengers?, contact?, addOns?,
  idempotencyKey?}`. A single leg supplies `itineraryId`/`fareId`; more than one leg returns
  `422 VALIDATION_FAILED` with `Multi-city booking is not supported yet.`; the legacy top-level
  `itineraryId`/`fareId` form remains supported.
- **Per-type passenger validation** (`app/routers/bookings.py`): `_check_pax_count` now
  compares adult/child/infant counts against the search criteria, not only the total. Total-count
  errors keep the previous message; breakdown mismatches report expected counts.
- **Session issuedAt** (`app/mock_provider.py`, `app/routers/auth_ext.py`):
  `GET /api/auth/session` now includes `issuedAt` from the mock token store alongside
  `expiresAt`.
- **Rate limits** (`app/ratelimit.py`, `app/main.py`): added contract-17 §10 rules for search
  session create (30/IP/10m), session poll (120/IP/10m), calendar (60/IP/10m), fares/rules/
  revalidate (120/IP/10m), booking create (20/IP/h), booking mutations (120/IP/h), payment
  (10/IP/h), visa inquiries (10/IP/h), and Facebook/Apple social login (20/IP/15m). Rule
  matching now resolves `(method, path)` against exact and templated paths
  (`/api/bookings/{bookingId}` etc.), with per-rule IP keys. Content-type enforcement still
  returns 415 for non-JSON bodies but no longer blocks bodyless optional-body routes.
- **Gzip snapshot** (`app/routers/catalog_extra.py`): airport snapshot compresses with gzip
  when `Accept-Encoding` contains `gzip`, with `ETag`/`Vary: Accept-Encoding`; 304/ETag flow
  preserved.
- **Meta/legal gate**: `registrationOpen` was already present in `/api/meta` and the live
  legal-gate guard was already implemented; added coverage for the mock meta flag and purpose
  handling on verify-otp.
- **verify-otp**: `purpose` (signup/login/reset) remains accepted and ignored safely, never
  forwarded upstream; added a regression assertion for a non-default purpose.

## Contract decisions

- Booking `legs` is accepted with 1 leg; a top-level `itineraryId` remains valid and a leg's
  `fareId` takes precedence over an absent top-level `fareId`. Multi-city booking is explicitly
  rejected with 422 until supported.
- Dynamic rate-limit rules use path templates and match only the configured HTTP methods;
  request budgets are keyed by the matched rule template so varying booking/session IDs cannot
  bypass the IP budget.
- Gzip is negotiated only when `Accept-Encoding` contains `gzip`; otherwise plain JSON is
  returned with the same ETag.

## Remaining known gaps (not in this task's scope)

- Payment response still wraps `{payment, booking}` rather than returning bare `PaymentIntent`.
- Live login response normalisation and legacy catalog contract migration were not touched.
- Unknown search-session booking creation remains `410 SEARCH_EXPIRED` (vs `404` on session GET).
