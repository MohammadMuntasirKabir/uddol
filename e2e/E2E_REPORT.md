# Uddol E2E suite update — report

## Result

- Command: `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium E2E_BASE_URL=http://127.0.0.1:3200 npx playwright test`
- Result: **57 passed, 0 failed** (run twice, ~26s each; 2 workers).
- Typecheck: `npx tsc --noEmit` passes with no `e2e/` errors.
- Coverage documentation: `docs/qa/E2E-COVERAGE.md`.

## Files

Updated:
- `e2e/support/page-helpers.ts` — new results flow (View fares), round-trip aware refine helper, home hydration/nearby-fares wait.
- `e2e/home-search.spec.ts` — round-trip default, one-way + fare type, multi-city legs, sort/filter URL persistence, airline strip, mobile overflow.
- `e2e/results-states.spec.ts` — error/retry, aborted network error, invalid-param rejection, empty state.
- `e2e/auth.spec.ts` — agency signup, individual signup → OTP 1234 → login, forgot → reset → login, remember/unremember login, 429 cooldown, capability/availability gating.
- `e2e/booking.spec.ts` — auth gate + redirect, fare → login → 4-step booking (travellers, add-ons, demo payment, confirmation PNR) → account booking, recovery state.
- `e2e/meta.spec.ts` — SEO routes + full `/api/meta` capability/fareTypes contract.

Added:
- `e2e/flight-fares.spec.ts` — flight details drawer, fare families, rules, revalidation, selection to booking; revalidation error handling.
- `e2e/account.spec.ts` — profile edit, add/remove traveller with confirm, profile update + sign out.
- `e2e/verticals.spec.ts` — stays/holidays/umrah/visa list+filter, SSR detail pages, visa inquiry form.
- `e2e/content.spec.ts` — help search/topic filters, FAQ accordion, offers board + type filter, legal/policy/company headings.
- `e2e/not-found.spec.ts` — detail soft-404s (stays/holidays/visa) and unknown route 404 with single shell landmarks.
- `e2e/responsive.spec.ts` — mobile 390px no horizontal overflow on the 10 required routes.
- `e2e/api-errors.spec.ts` — 422 search/login envelopes and 500 account load + retry.
- `e2e/round-trip.spec.ts` — round-trip search → fares → auth gate → login → full booking preserving both legs.
- `e2e/a11y-smoke.spec.ts` — skip-link layout matrix, 17-route landmark/h1/console-error walk.
- `e2e/meta.spec.ts` — dev-mode indexing gate (robots disallow, empty sitemap, noindex headers/meta).

## App bug found

1. **Stale search facets after client-side search refinement**
   - File: `src/components/flights/flight-results.tsx` (`effectiveFacets = normalizeFacets(facetsProp ?? data?.filters ?? null, ...)`).
   - Repro: open `/flights/search?from=DAC&to=CXB&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy`, click **Edit search**, change departure to `2027-03-11` and search. The list refetches client-side, but the carrier strip/sidebar facet counts/price range stay from the initial SSR result because the server-provided `facets` prop wins over the refreshed `data.filters`.
   - Impact: carrier chip counts, filter counts and price hints can describe the previous query after refining.

## Notes / gaps

- Local mock API search inventory varies between identical requests (observed 10 results with carrier split 6/1/3 on one call and 5/2/3 on another), so carrier-strip coverage derives the count from the rendered chip rather than hard-coding it.
- SSR pages (search initial load, stays/holidays/visa details, offers initial load, meta routes) exercise the real local API; browser-side flows use `page.route` parity mocks.
