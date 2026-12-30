# Backend test-suite report — new contract (2026-12-31)

## Result

- `cd backend && .venv/bin/python -m pytest -q` → **274 passed** (182 existing + 92 new).
- `ruff check tests` and `ruff format --check tests` → clean.
- Only files under `backend/tests/**` were modified/added. No app source was edited and nothing was committed.

## Files

- Updated `tests/helpers.py`, `tests/test_api.py`, `tests/test_ratelimit.py` for the new contract and shared auth/session/passenger helpers.
- Added `tests/test_flights_sessions.py`: session create/get/delete, criteria validation, multi-city (2–3 legs, legacy `leg=` facade), facets/filter/sort/paging, expiry via injected clock (`410 SEARCH_EXPIRED`), store cap/sweep, fare families, rules, revalidate, calendar (one-way/round-trip/student), legacy `/flights/search` new fields/empty inventory.
- Added `tests/test_auth_ext.py`: individual signup/verify/login, OTP resend, 2FA challenge/login OTP, forgot/reset (mock + live paths, expiry, single-use, session revocation), session/logout/refresh rotation, social providers, live capability 501 matrix, legal-pages registration gate, consent exclusion, verify-otp data merge.
- Added `tests/test_bookings.py`: auth gate for every booking endpoint, draft pricing/snapshot/idempotency, default fare selection, passengers/add-ons/PATCH flow, payment→CONFIRMED PNR/invoice/confirmation, cancel, foreign booking 404 on all endpoints, hold expiry via `BookingStore._clock` monkeypatch, owner booking list summaries.
- Added `tests/test_account.py`: profile GET/PATCH (agency + individual), account bookings summaries + PNR after payment, travellers CRUD/validation/isolation, AccountStore caps/sweep.
- Added `tests/test_content_catalog.py`: home/offers contracts, filters/paging/validation, cities/countries/airport detail/snapshot ETag/304/since/geo, catalog data integrity.
- Added `tests/test_verticals.py`: hotels/tours/visa listings, filters, sorting, paging, details, 404s, visa inquiry validation + success + stored count.
- Added `tests/test_error_codes.py`: envelope shape and `error_code` coverage for 400/401/404/405/409/410/413/415/422/429/501/502/503/504, OTP exhaustion, CORS preflight, 304 non-envelope.

## Source issues found (not edited; evidence)

1. **CORS preflight rejects `PUT`** — `app/main.py:397` `allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"]` omits `PUT`, but `PUT /api/bookings/{booking_id}/add-ons` exists (`app/routers/bookings.py:1052`). Browser preflight returns `400 Disallowed CORS method`.
2. **Booking create does not accept the contract's `legs[]` body** — `app/routers/bookings.py:171-180` `BookingCreateRequest` requires top-level `itineraryId` and ignores `legs`; posting `{searchId, legs:[{legIndex,itineraryId,fareId}]}` returns `422 itineraryId is required.` Contract 17 defines `{searchId, legs[...], passengers, contact, ...}`.
3. **Payment response wraps PaymentIntent** — contract data is `PaymentIntent`; `app/routers/bookings.py:1126` returns `{"payment": ..., "booking": ...}`.
4. **Session response missing `issuedAt`** — `app/routers/auth_ext.py:174-186` returns only `user` + `expiresAt`; contract `SessionResponse` includes `issuedAt`.
5. **Live login response is not normalised** — `app/routers/auth.py:202-226` relays provider envelope verbatim via `_provider_response`; contract requires normalising `{data:{token:{...}}}` / `{data:{access_token}}` into `LoginData`.
6. **`verify-otp` `purpose` accepted but never forwarded** — schema accepts it; `app/routers/auth.py:136` sends only `{"email","otp"}` to the provider (no config flag/support check).
7. **Legacy catalog endpoints were not migrated to contract 17** — `app/routers/catalog.py:14-29` still returns `{airports: [...]}` only (no `total`/`nextCursor`/`version`, no `country/city/limit/cursor`, old 26-airport rows without `countryCode/type/isSelectable/updatedAt`) and `{airlines: [...]}` only (ignores `q/page/limit`, no `total/page/limit/version/logoUrl`).
8. **Rate-limit matrix is auth-only** — `app/ratelimit.py:35-67` has no rules for search create/session poll/calendar/fares/rules/revalidate/booking create/booking mutate/payment budgets in contract 17 §10. Social rule exists only for `/api/auth/social/google` (`ratelimit.py:66`), so facebook/apple are unthrottled.
9. **Account 404 body omits `request_id`** — `app/routers/account.py:302` (and `:248`) calls `error_response(404, "...")` without the `Request`, so `responses.py:88-104` leaves `request_id` out of the JSON envelope (header is added by middleware). `error_code` is still `NOT_FOUND`.
10. **Airport snapshot is not gzip-compressed** — contract 17 lists snapshot as gzip + ETag; `app/routers/catalog_extra.py:61-71` returns plain `JSONResponse` (no `Content-Encoding` even when `Accept-Encoding: gzip` is sent; no GZip middleware in `main.py`). ETag/304/`since` work.
11. **Booking passenger validation checks count only** — `app/routers/bookings.py:386-396` `_check_pax_count` compares total length; passing a child where the search expects one adult is accepted.
12. **Unknown search session on booking creation returns `410 SEARCH_EXPIRED`** (`bookings.py:333-341`) while `GET .../sessions/{id}` returns `404 NOT_FOUND` (`flights.py:30-39`); inconsistent for a never-created ID.
