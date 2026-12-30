# WS2 — core-lib (`src/lib/*`)

## Findings addressed

FE-03, FE-05, FE-07, FE-08, FE-09, FE-15, QA-02, QA-03, QA-06, QA-08, QA-12, UI-02,
PERF-08, PERF-12, SEC-06, SEC-14.

Scope notes: FE-07/QA-03/QA-08 login-component behaviour, FE-09 countdown UI, FE-15
component currency threading and SEC-14 server-side request-id generation belong to
other workstreams (WS1/WS6/WS5); this workstream supplied the frozen lib contract,
required `LoginData.access_token`, `Envelope.retry_after`/`request_id`, `MetaData.resetAvailable`
and `Itinerary.fareBreakdown`.

## What changed

- `api.ts`: 25 s default timeout with `timeoutMs` override; caller `init.signal` linked and
  distinguished from timeout; per-branch results (timeout 504, network 0, caller abort 0,
  unexpected non-envelope never success); strict envelope guard
  (`typeof status === "boolean"` and `typeof message === "string"`); neutral network/timeout
  copy (no host/port); `retryAfter` from body `retry_after` or `Retry-After` header (seconds or
  HTTP date); GET keeps default HTTP caching, non-GET gets `cache: "no-store"`; dev-only
  `console.error` diagnostic.
- `types.ts`: `FareBucket`/`FareBreakdown`; optional `Itinerary.fareBreakdown`; removed
  `seatsLeft`; `Envelope.retry_after`/`request_id`; `MetaData.resetAvailable`; dedicated
  `SearchResultsQuery`; `LoginData.access_token` required.
- `session.ts`: key `uddol.session.v1`; `isValidSession` shape validation (record shape,
  non-empty capped token/email, allow-listed optional profile strings, rejects non-string
  user); `setSession(session, { persist })` writes localStorage (default/true) or
  sessionStorage (false) and clears the other copy; `getSession` reads local then session,
  sanitises/clones, caches stable snapshots for `useSyncExternalStore`, removes corrupt
  entries; guarded storage access (getters and writes in try/catch); cross-tab storage
  subscription filtered to the session key.
- `selection.ts`: key `uddol.selection.v2`; deep validators for query (codes, strict dates,
  traveller ranges/total/infant rule, cabin), itinerary (id, airline, flight numbers,
  endpoints/local timestamps, stops/stopAirports, baggage, prices, optional fareBreakdown)
  and optional `returning`; corrupt/tampered entries return null and are removed; storage
  failures swallowed.
- `format.ts`: `isStrictIsoDate` (real calendar date via UTC round-trip); shared hoisted
  `Intl.NumberFormat` for BDT plus cached `formatMoney(amount, currency)`; all date/time formatters return
  `"—"` on bad input; `dayOffset` returns 0 on invalid input; `addDays`/`isoDate` guarded;
  `dateParts`/`formatDateLong` kept for compatibility.
- `search-query.ts`: `validateSearchQuery(q, todayIso)` covering invalid/missing codes, same
  airports, trip type (`multi_city` exact message), strict depart validity, past depart,
  +330 day horizon, round-trip return presence/validity/order, cabin validity, per-type
  traveller bounds, infants ≤ adults and total ≤ 9; `parseSearchQuery` no longer truncates
  codes or silently clamps pax/invalid cabin/tripType (so validation can report them), uses
  strict dates; `toApiQuery` simplified; exported `SEARCH_HORIZON_DAYS = 330`.
- `use-session.ts`, `use-today.ts`: reviewed, unchanged (already compatible).

## Files changed

- `src/lib/api.ts`
- `src/lib/types.ts`
- `src/lib/format.ts`
- `src/lib/search-query.ts`
- `src/lib/session.ts`
- `src/lib/selection.ts`
- `docs/audit/wave2/02-core-lib.md` (this file)

Scratch verification artifacts (gitignored): `docs/audit/scratch/02-core-lib/verify.cjs`,
compiled `dist/`, `tsconfig.verify.json`.

## Checks run + exact results

- `cd /home/rownak/Projects/uddol && npx next typegen && npx tsc --noEmit` →
  `next typegen` succeeded; `tsc` exited **2** with 16 errors, all in
  `docs/audit/scratch/qa/app-copy/src/**` (a stale copied app under QA scratch included by
  root tsconfig `**/*.tsx`). Zero errors in `src/**`; the earlier transient
  `src/components/flights/booking-view.tsx` `seatsLeft` error disappeared when WS5 landed.
- `cd /home/rownak/Projects/uddol && npx tsc --noEmit -p docs/audit/scratch/02-core-lib/tsconfig.verify.json`
  (extends root tsconfig but includes only `src/**`, `next-env.d.ts`, `.next/types/**`) →
  **exit 0**.
- `cd /home/rownak/Projects/uddol && npx eslint src/lib` → **exit 0**, no output.
- Runtime harness: `npx tsc` compiled the six lib modules to
  `docs/audit/scratch/02-core-lib/dist` then `node docs/audit/scratch/02-core-lib/verify.cjs` →
  **PASSED 20**, exit 0 (strict dates/format guards, validate rules, session persist/remember
  + corrupt clearing + validation, selection deep validation/fareBreakdown, api envelope
  guard/network/timeout/caller-abort/retryAfter/cache behaviour via mocked fetch). Dev-only
  `[api] ... failed` console lines appear from the intentional failure cases.
- `curl -s -o /dev/null -w "%{http_code}" http://localhost:3200/` and the same for
  `/flights/search?from=DAC&to=CXB&depart=2026-12-29&tripType=one_way&adults=1&children=0&infants=0&cabin=economy`
  → both **200**.

## Deviations / left for superbrain

- `setSession` keeps the frozen `void` signature; storage write failures are swallowed and
  the session-change event is not dispatched on failure. FE-08's "return success booleans"
  is therefore not exposed; callers can verify with `getSession()` if needed.
- Version keys mean pre-existing unversioned `uddol.session` / `uddol.selection` entries are
  not migrated (intentionally invalidated; old keys removed on write/clear).
- `validateSearchQuery` checks 3-letter code syntax, not membership in the backend airport
  table (the frontend has no airport catalog in `src/lib`); unknown-but-well-formed codes are
  left to the backend 422 envelope.
- `parseSearchQuery` deliberately preserves malformed `tripType`/`cabin` and non-numeric pax
  as runtime values (typed via existing `SearchQuery` shape) so `validateSearchQuery` can
  flag them; callers must run validation before fetching/building URLs.
- `formatMoney(amount, currency)` was added for FE-15 but existing components still call
  `formatBDT`; WS5 can adopt it if desired.
- Full `tsc --noEmit` needs `docs/audit/scratch/qa/app-copy/**` removed or excluded from
  tsconfig (not owned by WS2; likely stale QA scratch from wave 1).

## Risks

- `MetaData.resetAvailable` is required by the new type but the still-running old live
  `:8000` backend omits it until the superbrain restarts the API; consumers must treat
  missing as `false`.
- `Itinerary.fareBreakdown` is optional until the new backend is live; WS5 must retain its
  graceful fallback.
- Session validation is shape/size validation only; the token still lives in browser storage
  and is not server-verifiable until provider login lands (documented accepted risk).
- Any caller of `parseSearchQuery` that does not subsequently call `validateSearchQuery` can
  now receive `NaN` pax or invalid cabin/tripType instead of coerced values (WS5 SSR/page is
  expected to validate).
