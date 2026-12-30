# W3-08 — Code review (staff full-stack) of the integrated wave-2 diff

Commit reviewed: `d031037` (129 files, +12 561 / −2 314). Read-only review; no source edits.
Scope: React state/effects, SSR search page, `src/lib` contract, storage validation, URL/filter
serialisation, backend middleware/normalisation, limiter/guard concurrency, catalog generator,
config edge cases, logging PII, tests, type-safety, duplication, a11y regressions.

## 0. Summary

Baseline gates are green: `npx tsc --noEmit` exit 0, `npm run lint` exit 0,
`uvx ruff check backend` "All checks passed!", `cd backend && .venv/bin/python -m pytest -q`
→ **180 passed in 2.23s**. The wave-2 work is substantially sound: the lib contracts are
implemented faithfully, middleware/error envelopes are consistent, and the backend hardening
(validation, upstream normalisation, guard, mock provider, catalog) holds up under reading and
the existing tests. No P0 found. **1 P1, 5 P2, 5 P3** findings: one real cross-workstream
registration break (DR title / mobile prefix), four concrete frontend state/URL bugs in the
results funnel, one asyncio concurrency flaw in `SingleFlight`, plus maintainability/test gaps.

Runtime evidence gathered with throwaway probes under `docs/audit/scratch/wave3-code/`
(`probe.cjs`, `probe2.cjs`, `rsc.txt`, `backend_probe.py`, `title_probe.py`, `date_probe.cjs`,
`contrast.cjs`, `built.css`). No live upstream writes; the only backend probes ran against
in-process TestClient (mock mode) or pure `Settings`/`SingleFlight` objects.

## 1. Verified clean / FIXED from wave 1 & 2

- **`src/lib/api.ts` contract** (read + existing lib tests): 25 s default timeout, caller
  `signal` honoured and removed in `finally`, timeout → `504`/network copy without host:port,
  strict envelope guard (boolean `status` + string `message`), non-envelope/HTML/204 never
  success, `retryAfter` from body or header, POST `no-store`. No `any`/casts in TS.
- **Session/selection storage**: versioned keys (`uddol.session.v1`, `uddol.selection.v2`), guarded
  storage access, corrupt entries removed, deep validation. Runtime probe: tampered
  `uddol.selection.v2` renders "No flight selected yet." with 0 page errors; booking reload and
  session prefill (first/last/email) work after reload.
- **SSR search page**: initial `/flights/search` renders 12 cards in the HTML stream with **0**
  browser API calls (probe), validation/network/API error branches present, 6 s timeout, Dhaka
  "today" used consistently on SSR + backend.
- **BookingView `useSyncExternalStore`**: `getSelectionSnapshot` caches by serialized value, so
  snapshot identity is stable across renders; server snapshot `undefined` avoids hydration
  mismatch (verified load/reload/tamper). *Minor note (not a finding): `subscribeSelection` is a
  no-op, so no live store notifications — not observable in the current single-tab flow.*
- **Backend middleware/headers**: `RequestContextMiddleware` is outermost (added after CORS),
  wraps 404/405/413/415/429/500 with `X-Request-Id`, CORS, `no-store`, `nosniff`; exception
  handlers preserve `Allow`; 500 test confirms no password/email in logs. Request logs contain
  path only (no query string/PII); auth logs use hashed email keys.
- **Upstream normalisation**: 2xx non-envelope/3xx → 502, 4xx/5xx envelope pass-through,
  `status:true` on error HTTP → 502, timeout 504 / connect 502 — matches WS1 contract & tests.
- **Rate limiter / guard**: `SlidingWindowLimiter.allow` has no `await` inside (atomic on the
  asyncio loop); `AttemptGuard.lock` refcount is incremented/decremented without interleaving
  and released on cancellation; expiry/sweep/cumulative attempts behave as tested. (See CR-06
  for the separate `SingleFlight` cancellation issue.)
- **Catalog**: deterministic seeded RNG, unique flight numbers, all four fare families,
  breakdown sums exact, zoneinfo arrival ordering; no unbounded/O(n²) work in the generator
  (only bounded O(n) eviction in limiter/guard capacity paths).
- **Auth availability gating**: live `:8000` `/api/meta` → `loginAvailable:false,
  resetAvailable:false`; login 501; login/forgot forms disable submit and show notices before
  submission (static + note checks; E2E suite not re-run to keep shared RAM free).
- **Config**: mode Literal default `mock`, HTTPS-only base URL, origin/proxy/path parsing,
  bounds, cached settings — only the `/` path gap in CR-07.
- **Focus ring tokens render correctly**: built CSS contains `--color-focus: var(--color-marigold-deep)`
  so the inline `var(--color-focus, var(--color-marigold))` fallback currently resolves to
  `marigold-deep` (4.76:1 on paper); only the duplication/fallback is flagged (CR-08).
  `global-error.tsx`'s hard-coded old clay `#b04e2a` measures 4.66:1 on paper — still AA, not
  reported.

## 2. New issues

| ID | Sev | Label | Title | Evidence (short) | Fix |
|---|---|---|---|---|---|
| CR-01 | P1 | NEW | Signup offers `DR` title and accepts mobile numbers backend rejects | `signup-form.tsx:725` `<option value="DR">`; `schemas.py:41` `Literal["MR","MRS","MS"]` → 422 `title: Input should be 'MR', 'MRS' or 'MS'`; `signup-form.tsx:120` `/^\d{10}$/` vs `schemas.py:29` `^1[3-9]…` → `1000000000` 422 | Remove DR option (or widen Literal only if provider allows), use `^1[3-9]\d{8}$`, add contract test |
| CR-02 | P2 | NEW | `FlightResults` ignores refreshed SSR props; edit-search double-fetches | Probe: submit new query → 1 RSC + 1 browser GET `:8000/api/flights/search`; `flight-results.tsx:214-251` `entry` initialised once | Adopt new `initialEntry` on key change, reset `reloadKey`; skip refetch |
| CR-03 | P2 | NEW | Sort/filter clicks trigger server render + server-side search | Probe: each sort/filter click issues RSC; RSC body (26 KB) contains full `itineraries`; `dynamic="force-dynamic"`, `cache:"no-store"` | Use `history.replaceState` for view-only params (Next syncs `useSearchParams`) or isolate server fetch from filter params |
| CR-04 | P2 | NEW | `SearchWidget` never syncs from `initial`; editor stale after Back | Probe2: submit DAC→BKK then Back to DXB; URL/results DXB, editor shows "Bangkok (BKK)"; `search-widget.tsx:86-101` | `key={apiQuery}` on widget or `useEffect` rehydrate on `initial` change |
| CR-05 | P2 | NEW | Widget uses browser-local today vs Dhaka SSR/backend | `use-today.ts` → `format.ts:147` local Date; `page.tsx:36-46` & `catalog.py:675` Dhaka; at 2026-12-31T01:00+06 NY=Dec30/Dhaka=Dec31 → widget accepts date SSR rejects | Shared `Asia/Dhaka` date helper or pass `initialToday` into widget |
| CR-06 | P2 | NEW | `SingleFlight` cancels coalesced waiters when leader is cancelled | `backend_probe.py`: leader cancelled → waiter raises `CancelledError`; `guard.py:124-148` cancels shared future; used by register/verify routes | Run factory in shielded task; don't cancel shared future on leader cancellation; tests |
| CR-07 | P3 | NEW | Required upstream paths accept `/` | `config.py:13,76-82` `_PATH_RE` matches `/` (probe); `upstream.py:75` `lstrip("/")` → base root; login `/` flips `loginAvailable` true | Require ≥1 segment; reject `/`; tests |
| CR-08 | P3 | NEW | Duplicated guards/constants/focus fallback; unreachable exception handler | `SEARCH_KEYS`/`hasSearchIntent`/`isResultsData`/envelope guard duplicated; 11 arbitrary focus utilities vs `outline-focus`; `main.py:339` handler dead because `main.py:228` catches all | Export shared helpers; use `outline-focus`; remove/reconcile handler |
| CR-09 | P3 | NEW | Booking breakdown always formats BDT | `booking-view.tsx:110-114` `formatBDT` vs `formatMoney(total, currency)` at 321-347 | Pass currency into `BreakdownRows` |
| CR-10 | P3 | NEW | SSR `loadResults` swallows timeout during body read | `page.tsx:85-89` inner catch sets `body=null` → non-retryable "unexpected response" instead of timeout branch (cf. `api.ts:74-76`) | Rethrow on `TimeoutError`/`AbortError` |
| CR-11 | P3 | NEW | Concurrency/cancellation tests missing; meta E2E auto-skips; helper depends on CR-02 | `test_guard.py:75-96` only success path; `meta.spec.ts:26-31` `test.skip`; `page-helpers.ts:3-7` | Add cancellation/exception/concurrent-lock tests; fail instead of skip; revise helper |

## 3. Must-fix list (for the superbrain's final pass)

1. **CR-01 (P1)** — remove the `DR` option and align mobile validation with the backend schema;
   otherwise a legitimate signup choice always fails after the whole form is completed.
2. **CR-02 + CR-03 (P2)** — fix the search results SSR/client sync and stop view-only filter/sort
   changes from re-running the server search; together they currently make every edit/filter
   interaction hit `/api/flights/search` twice or at all when only client state changed.
3. **CR-04 + CR-05 (P2)** — key/sync the search widget on URL changes and unify "today" on
   Asia/Dhaka so the widget cannot produce a query its own results page rejects.
4. **CR-06 (P2)** — make `SingleFlight` cancellation-safe so a dropped leader request does not
   fail coalesced register/verify requests.
5. **CR-07 (P3)** — tighten the upstream path validator (`/`), plus the low-risk cleanups
   CR-08–CR-11 while touching those files (keep CR-11's helper/E2E adjustment coupled with CR-02).

## 4. Verification for the fixes

- CR-01: add a test that iterates the signup `<option>` values and posts each to `RegisterRequest`
  (mock client) expecting 200/not-422; manually select DR in the built app → no 422.
- CR-02: Playwright: initial SSR load has 0 browser `/api/flights/search` calls; editing the search
  should show new cards immediately from the RSC payload with 0 browser search calls.
- CR-03: click sort/filter and assert no RSC request to `/flights/search?...` (only
  `history.replaceState` URL change) and that reload restores `sort=fastest&stops=0`.
- CR-04: Playwright: edit search → Back → editor combobox shows the URL's destination; submit
  returns that destination.
- CR-05: unit-test the shared date helper at a fixed instant with `TZ=America/New_York` and
  `TZ=Asia/Dhaka`; widget validation equals SSR validation.
- CR-06: extend `test_guard.py`: cancel leader and assert waiter receives result (factory continues);
  assert factory exception propagates to waiters and `inflight_count == 0`.
- CR-07: parameterise `test_config.py` with `'/'` for register/verify/login paths.
- Re-run `npx tsc --noEmit`, `npm run lint`, `uvx ruff check backend`,
  `backend/.venv/bin/python -m pytest -q`, and the Playwright suite after the changes.

## 5. Open questions / limits

- E2E suite (28 tests) was **not re-run** by this reviewer; only the two focused Playwright probes
  were executed against the shared `:3200` build, to respect the shared-RAM budget. The probe
  outputs are saved under `docs/audit/scratch/wave3-code/`.
- CR-05 was verified by static code reading plus a timezone date probe (system clock is currently
  before the Dhaka-midnight window for western timezones), not by a live clock-shifted browser.
- CR-06/CR-07 were verified with in-process scripts only; no live backend server state was touched.
- "DR" in the provider contract: if the real provider does accept `DR`, the Literal in
  `schemas.py` is the wrong side to change — confirm with the provider before widening it.
- `docs/audit/scratch/qa/app-copy` was previously reported as breaking `npm run typecheck`; in the
  current tree `npx tsc --noEmit` exits 0, so that stale copy is no longer affecting the check.
