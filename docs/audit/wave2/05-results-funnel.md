# WS5 — results-funnel (implementation note)

**Status:** the builder agent was interrupted (delegation owner exited) just before writing this note; its code
changes had already landed and were verified by the superbrain during integration. Findings below are from reading
the landed code + running the gates, not from the agent's own report.

## Findings addressed (from docs/audit/PLAN.md)

- **PERF-03** — `/flights/search` is now a dynamic server component (`export const dynamic = "force-dynamic"`): reads
  `await searchParams`, validates via `parseSearchQuery` + `validateSearchQuery`, fetches the API server-side
  (`API_INTERNAL_URL ?? NEXT_PUBLIC_API_BASE_URL ?? http://localhost:8000`, 6 s timeout) and passes
  `initialQuery / initialData / initialError` into the client `FlightResults`. Verified: direct SSR request returns
  10 `Select` buttons in the HTML stream (no hydration waterfall).
- **PERF-02** — booking page reserves `min-h-[calc(100svh-70px)]` in both loading and loaded states.
- **UI-02 / QA-12 / FE-06 / QA-06** — distinct states for invalid/empty query ("Start a flight search" + inline widget),
  backend 422 message, network error (friendly copy from `lib/api`, no host/port), retry shown only when retryable;
  `QA-14` shows the request id when present.
- **QA-04** — round-trip with zero return itineraries renders an explicit "No return flights for this date." state;
  the Select flow can no longer silently book a one-way when a return leg is required.
- **PROD-10 / QA-10** — sort (`sort`) and filters (`stops`, `airlines`, `window`, `refundable`) round-trip through the
  URL with `router.replace(..., { scroll: false })`; verified by E2E "sort and filters round-trip through the URL and
  survive reload".
- **A11Y-02 / A11Y-03 / A11Y-12 / A11Y-14** — flight-specific Select names (`Select BG 210, 08:00–09:05, ৳ 4,690`),
  `role="status" aria-live="polite"` regions for loading/results/filters/sort, `aria-busy` on the loading container,
  `scroll-mt-28 scroll-mb-40` on Select so the sticky bar never hides focus, reduced-motion skeletons, booking
  passengers get `autoComplete` + `name`.
- **UI-04 / UI-10 / UI-11** — skeleton matches loaded card geometry (5-row desktop list / stacked mobile cards, `.skeleton`
  blocks), mobile filter panel has active count + "Show N flights", sticky sort row under the sticky header, touch
  targets ≥ 44 px, single H1 and one Filters heading.
- **PROD-07 / PROD-08 / PROD-12** — cards drop `seatsLeft`, show refundable chips from data; booking renders the
  `fareBreakdown` rows (adults / children / infants with unit × count and subtotal) with a graceful fallback for the
  older API shape.
- **QA-02 / QA-09** — booking reads the selection through the validated `readSelection()` (null-safe empty state; E2E
  covers 4 tampered-storage cases) and "Back to results" is a real `Link` to `/flights/search?<query>`.
- **PROD-05 / SEO-08** — visible "SAMPLE — Sample fares. Prices are illustrative preview inventory — not bookable and
  not charged." banner on results and in the booking view; loading state has real heading text instead of `→`.

## Files changed

`src/app/(site)/flights/search/page.tsx`, `src/app/(site)/flights/book/page.tsx`,
`src/components/flights/flight-results.tsx`, `flight-card.tsx`, `filter-panel.tsx`, `booking-view.tsx`
(plus superbrain integration edits: `metadataFor` exports on both pages).

## Checks run (superbrain, after integration)

- `npx tsc --noEmit` → exit 0; `npm run lint` → exit 0.
- `npm run build` → exit 0; `/flights/search` listed as `ƒ` dynamic; 22 routes generated.
- Playwright suite (28 tests, production build): `booking.spec.ts` 5/5 passed, `results-states.spec.ts` 4/4 passed,
  `home-search.spec.ts` 5/5 passed (sort/filter URL sync, round trip both legs, zero-result empty state, aborted request
  copy, invalid-param rejection without API calls).
- Live backend smoke: `GET /api/flights/search` returns `fareBreakdown` whose subtotals sum to `totalPrice`
  (2 adults + 1 child: 9,460 + 3,550 = 13,010), no `seatsLeft`, refundable true/false present, four fare families.

## Deviations / left for superbrain / risks

- Route-level `metadata` exports were added by the superbrain (`metadataFor("flightsSearch")`, `metadataFor("flightsBook")`).
- E2E specs that need deterministic data edit the search from the results page, which keeps `FlightResults` mounted and
  triggers the client fetch that `page.route` can mock; the first SSR load always calls the real API.
- Filter/sort changes call `router.replace`, which on a dynamic route performs a soft navigation; the client keeps
  local state in sync from searchParams (verified by reload test).
- "Fare families" remain one labelled fare per itinerary (no per-flight family selector) — accepted in PLAN as backlog.
