# Wave 2 — WS9 `qa-tests` (Playwright E2E harness + scripts)

## Findings addressed

- **QA-13** (P2) — automated frontend/E2E test suite: Playwright harness + 6 route-mocked spec files (28 tests),
  npm scripts, ESLint ignores, gitignore for reports.
- **DVO-07** (P1) — Playwright config + `test:e2e` script + e2e CI compatibility (CI job owned by WS10 starts mock API
  + `npm run dev`; config honours `E2E_BASE_URL`/`PLAYWRIGHT_CHROMIUM_PATH` and falls back to bundled Chromium).
- **DVO-10** (P2, scripts part) — `dev`/`lint`/`typecheck`/`build`/`start` retained, `test:e2e` + `test:e2e:headed` added.
- **SEC-10** (P2) — `dev` script now `next dev -H 127.0.0.1 -p 3200` (loopback only). `start` unchanged (container/reverse-proxy needs `0.0.0.0`).
- **QA-11** (doc/test side) — test baseURL defaults to `http://localhost:3200`, override with `E2E_BASE_URL`
  (`allowedDevOrigins` itself is WS7's `next.config.ts` change).

## What changed

- Installed `@playwright/test` (`^1.66.1`) as a devDependency (package.json + package-lock.json).
- New `playwright.config.ts`: `testDir: ./e2e`, `outputDir: ./test-results`, baseURL from `E2E_BASE_URL`
  (default `http://localhost:3200`), single `chromium` project, `launchOptions.executablePath` from
  `PLAYWRIGHT_CHROMIUM_PATH` (bundled browser when unset), `trace: "on-first-retry"`, reporters `list` locally and
  `list` + `html` (`open: "never"`, `playwright-report/`) only when `CI` is set, timeout 45 s, expect 8 s, 2 workers,
  screenshots on failure, retries 1 in CI only.
- New `e2e/support/mock-api.ts`: intercepts every browser-side `/api/**` request and answers the envelope contract
  (`/api/meta`, `/api/catalog/airports`, `/api/flights/search`, `/api/auth/{register,verify-otp,login,forgot-password}`),
  including CORS `OPTIONS` preflight handling because the app calls a cross-origin API base. Fixture set: 4 outbound
  flights (prices 4,150 / 4,690 / 4,890 / 5,200; 3 non-stop; 2 Biman; 1 refundable; 2 morning) + 2 return flights,
  `fareBreakdown` included, `seatsLeft` absent, `sampleData: true`.
- New `e2e/support/page-helpers.ts`: `refineSearchOnPage()` + `selectButtons()`. Because WS5 made `/flights/search`
  render and fetch on the server, `page.route` cannot intercept the first result load while a backend is reachable.
  The helper opens "Edit search" on the results page, moves the departure date to `2027-03-11` and submits;
  `FlightResults` stays mounted, so the new query is fetched in the browser and the mock controls it (works both
  with a backend up and with no backend at all).
- Specs:
  - `home-search.spec.ts` — one-way search from the home widget (combobox pick → URL params → mocked 4 results),
    round-trip with return date + Outbound/Returning sections (6 cards), multi-city stays on page with alert,
    sort/filter URL sync (`sort=fastest`, `stops=0`, `3 of 4 flights`, survives reload with buttons still pressed),
    mobile 390 submit with no horizontal overflow.
  - `results-states.spec.ts` — 500 envelope shows message + `request_id` reference, Try again recovers to 4 cards;
    aborted request shows friendly copy without `port 8000`/`FastAPI`; same-airport and past-date params rejected
    with zero `/api/flights/search` requests; zero results shows explicit empty state and 0 cards.
  - `booking.spec.ts` — select → `/flights/book` shows Outbound, unconnected notice, disabled Continue to payment,
    ৳ total; "Back to results" is a link to `/flights/search?...` with the original from/to/tripType and works;
    4 tampered `uddol.selection` fixtures (bad JSON, empty query/outbound, missing outbound fields, missing returning
    fields) render "No flight selected yet." with zero `pageerror`s.
  - `auth.spec.ts` — empty signup submit → `aria-invalid` + error text, no register POST; signup → OTP with mocked
    register/verify: wrong code rejected, `1234` succeeds, sign-in link shown when `loginAvailable: true`; success
    step with `loginAvailable: false` has no `/auth/login` link in main and explains login/email; login with
    `loginAvailable: false` shows notice + disabled submit; forgot-password with `resetAvailable: false` shows notice +
    disabled submit; mocked login with remember-me stores token in localStorage and survives reload, sign out clears
    both stores and `/account` shows signed out; remember unchecked stores token only in sessionStorage; 429 renders
    "too many attempts" + `30` cooldown text and writes no session.
  - `a11y-smoke.spec.ts` — first Tab focuses a "Skip …" link with `href="#main"` and Enter lands on `/ #main` with
    `main#main`; combobox keyboard (`syl` → ArrowDown → Enter → "Sylhet (ZYL)"); travellers dialog Escape at desktop
    and mobile; mobile 390 menu opens and Escape closes it (`aria-expanded=false`, Offers link hidden).
  - `meta.spec.ts` — `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/og/uddol-og.png` return 200 with
    expected content types and basic body checks; if any 404 it calls `test.skip` with a note saying WS7 routes are
    not available yet (kept for late integration; WS7 has landed, so it ran and passed).
- `eslint.config.mjs`: ignores `e2e/**`, `test-results/**`, `playwright-report/**`.
- `.gitignore`: adds `/test-results/` and `/playwright-report/` (only those two entries).
- `package.json` scripts: `dev` (`next dev -H 127.0.0.1 -p 3200`), `build`, `start` (unchanged), `lint`, `typecheck`,
  `test:e2e` (`playwright test`), `test:e2e:headed`.

## Files changed

- `package.json`, `package-lock.json`
- `playwright.config.ts` (new)
- `e2e/support/mock-api.ts`, `e2e/support/page-helpers.ts` (new)
- `e2e/home-search.spec.ts`, `e2e/results-states.spec.ts`, `e2e/booking.spec.ts`, `e2e/auth.spec.ts`,
  `e2e/a11y-smoke.spec.ts`, `e2e/meta.spec.ts` (new)
- `eslint.config.mjs`, `.gitignore`
- `docs/audit/wave2/09-qa-tests.md` (this file)

## Checks run + exact results

- `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium npx playwright test --reporter=list` → **28 passed (10.0s)** (exit 0),
  run twice back-to-back after workstreams landed. Logs: `docs/audit/scratch/09-qa-tests/e2e-run-2.log`,
  `e2e-run.log` (28 passed, 10.9s via `npm run test:e2e -- --reporter=list`).
- `npm run lint` → exit 0 (no output beyond the npm banner).
- `npx tsc --noEmit` → 0 errors in `e2e/**`, `playwright.config.ts`, and all tracked `src/**`; 17 errors remain only in
  `docs/audit/scratch/qa/app-copy/**` (wave-1 QA scratch copy, gitignored) — see below.
- `e2e/meta.spec.ts` ran (not skipped): WS7 metadata routes already landed while this work was in progress.
- Mid-wave snapshot (before WS5/WS6/WS7 finished): 23/28 passed; the 5 failures were expected pre-fix gaps
  (sort/filter URL sync, invalid-param validation, booking back link/copy, login + forgot unlimited notices).
  After those landed, one assertion needed a copy update (`Fastest sort` → `Sorted by Fastest`); reran 28/28.

## Deviations / left for superbrain

- **Search mocks vs SSR**: WS5's `/flights/search/page.tsx` fetches server-side with `API_INTERNAL_URL ?? NEXT_PUBLIC_API_BASE_URL
  ?? http://localhost:8000`. Browser `page.route` cannot intercept that first render. Specs use
  `refineSearchOnPage()` (client-side refetch via Edit search → change date → submit) so mocks control results/states.
  Verified with :8000 up; the no-backend path (SSR network error → Edit search → mocked client fetch) is inferred from
  the code, not directly executed, because the shared servers must not be stopped.
- **`npm run typecheck` fails from `docs/audit/scratch/qa/app-copy/**`**: the gitignored wave-1 QA app copy is matched
  by `tsconfig.json`'s `**/*.ts` include and is stale against the new types (`seatsLeft`, `FlightResultsProps`,
  `contact.hours`, `offer.code`, auth `data` shape). Not in WS9 ownership. Fix: delete `docs/audit/scratch/qa/app-copy`
  (scratch) or add `"docs"` to tsconfig `exclude`. Without that folder, `npx tsc --noEmit` reports 0 errors.
- `dev` is now loopback-only (`-H 127.0.0.1`); CI's `curl http://127.0.0.1:3200/` and `E2E_BASE_URL=http://127.0.0.1:3200`
  match. `start` left as `next start -p 3200` for container/reverse-proxy use.
- No `webServer` block in `playwright.config.ts`: specs target an already-running server (`E2E_BASE_URL`) so shared
  dev servers are never restarted; CI job starts API + `npm run dev` itself. DVO-07 suggested a webServer block —
  deliberate deviation.
- `test:e2e:ui` not added (PLAN only asked for `test:e2e` / optional headed); headed mode not executed (no display).
- No `api:*`/`check` npm scripts added; PLAN limits WS9 scripts to the ones above (Makefile targets call the existing
  ones).

## Risks

- Route-mocked search specs depend on `FlightResults` staying mounted when Edit search navigates to a new query; if a
  future refactor remounts it (or if a backend-less CI run makes Suspense replace the tree), the first load would show
  the SSR error/real data instead of the mock. Current code keeps it mounted and locally verified.
- Specs are copy-tolerant via regexes/roles, but three assertions still encode near-exact strings from the new UI:
  "Showing N of M flights", "Sorted by Fastest / Fastest sort", "0 of 0 | no flights". Copy edits in WS5 will need
  matching regex updates.
- The auto-skip in `meta.spec.ts` hides missing WS7 routes rather than failing; CI should treat a skip on that test
  as a regression once WS7 has shipped.
- `docs/audit/scratch/qa/app-copy` keeps `npm run typecheck` red until removed/excluded (see above).
