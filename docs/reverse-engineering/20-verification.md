# 20 — Post-fix verification: running app, APIs, CSS/Tailwind fix, regression suite

Verified 2026-12-30 (UTC+06) against the already-running dev stack:
Next.js `http://127.0.0.1:3200` (dev, PID 239586) and FastAPI `http://127.0.0.1:8000`
(`FLYBOOKING_MODE=mock`, PID 175270). No source files were edited, no server was
restarted or killed, no request was sent to the real flybookingbd host, and no browser
automation tool other than local `playwright-core` with `/usr/sbin/chromium` was used.

## Commands & results

| Command | Result |
|---|---|
| `git status --short` | `M .gitignore`, `M src/app/globals.css`, `?? docs/audit/wave3/`, `?? docs/reverse-engineering/`, `?? docs/understanding/` |
| `git diff --stat` | 2 files changed, 22 insertions(+) (`.gitignore` +17, `src/app/globals.css` +5) |
| `git diff --check` | clean (exit 0) |
| `curl -sS http://127.0.0.1:8000/openapi.json` | 9 paths: `/api/health`, `/api/meta`, `/api/catalog/airports`, `/api/catalog/airlines`, `/api/flights/search`, `/api/auth/register`, `/api/auth/verify-otp`, `/api/auth/login`, `/api/auth/forgot-password` |
| `curl` page probes (status + content markers) | all 16 routes 200, missing route 404, metadata routes 200 (details below) |
| Playwright probe (`playwright-core`, Chromium 159, 1440×900) | home/search/book/auth pages rendered; client-only states verified; no console errors beyond the Next smooth-scroll warning (details below) |
| `cd backend && .venv/bin/python -m pytest` | **180 passed in 1.32s** |
| `cd backend && .venv/bin/ruff check .` | **All checks passed!** (exit 0) |
| `cd backend && .venv/bin/ruff format --check .` | **21 files already formatted** (exit 0) |
| `npm run typecheck` | `next typegen` generated types; `tsc --noEmit` clean (exit 0) |
| `npm run lint` | `eslint` clean (exit 0) |
| `E2E_BASE_URL=http://127.0.0.1:3200 PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium npm run test:e2e` | **28 passed (9.9s)** |
| `.next/dev/logs/next-development.log` inspection | 85 lines: 28 WARN (14 duplicates of one smooth-scroll warning), 2 ERROR (one browser/server pair from the intentional E2E abort test); no 500/CSS/Tailwind errors |

## App routes/API status

### Pages (HTTP GET on `127.0.0.1:3200`)

| Route | HTTP | Verified marker / state |
|---|---:|---|
| `/` | 200 | `A little lift for every journey.`, `Search flights`, DAC/CXB comboboxes, stylesheet `/_next/static/chunks/...css` linked |
| `/flights/search?...` | 200 | SSR results render; direct URL shows 10 `Select` buttons; `Sample` notice present |
| `/flights/book` (empty) | 200 | `No flight selected yet.`; no `Continue to payment` button |
| `/flights/book` (after Select) | 200 | `Review your trip.`, outbound itinerary, `Continue to payment` present and `disabled` |
| `/auth/signup` | 200 | `Travel agency` form renders; `Individual` tab (clicked) shows `COMING SOON` and `Individual accounts are on the way.` |
| `/auth/login` | 200 | `Demo mode is on — sign in with an account you verified in this session.` (client-rendered after `/api/meta`) |
| `/auth/forgot-password` | 200 | `Password reset isn't open yet.`; `Send reset instructions` disabled (client-rendered after `/api/meta`) |
| `/account` | 200 | `You're not signed in.`; `Sign in` / `Register an agency` CTAs |
| `/offers` | 200 | sample cards, `not redeemable` copy |
| `/stays` | 200 | `coming soon` |
| `/holidays` | 200 | `coming soon` |
| `/visa` | 200 | `coming soon` |
| `/about` | 200 | Uddol copy renders |
| `/contact` | 200 | `hello@uddol.example` |
| `/faq` | 200 | FAQ content renders |
| `/terms` | 200 | `Placeholder` draft notice |
| `/privacy` | 200 | `Placeholder` draft notice |
| `/definitely-not-a-route` | 404 | custom `Page not found` |
| `/sitemap.xml` | 200 | 110 B, empty `<urlset/>` (dev-gated) |
| `/robots.txt` | 200 | 27 B, `Disallow: /` (dev-gated) |
| `/manifest.webmanifest` | 200 | 381 B, Uddol manifest |

Note: `COMING SOON`, `Demo mode is on`, and `Password reset isn't open yet.` are
client-rendered (not present in the raw SSR HTML); all three were confirmed in the
browser, and the E2E auth specs cover the same states.

### API (live mock backend on `127.0.0.1:8000`)

| Endpoint | Result |
|---|---|
| `GET /api/health` | 200, `data.mode = "mock"` |
| `GET /api/meta` | 200, `name = "Uddol API"`, `mode = "mock"`, `loginAvailable = true`, `resetAvailable = false` |
| `GET /api/catalog/airports` | 200, **26** airports |
| `GET /api/catalog/airports?q=Dhaka` | 200, **1** match (DAC) |
| `GET /api/catalog/airlines` | 200, **20** airlines |
| `GET /api/flights/search` one-way DAC→CXB 2027-01-15 | 200, **10** itineraries, `sampleData: true`, fare names `Saver / Smart / Flex / Premium Flex`, BDT |
| `GET /api/flights/search` round-trip 2027-01-15→2027-01-20 | 200, **10** outbound + **6** return itineraries |
| `GET /api/flights/search` `tripType=multi_city` | 422 `Multi-city search is not connected yet.` |
| `GET /api/flights/search` bad date | 422 `depart: must be a valid date (YYYY-MM-DD)` |
| `POST /api/auth/register` valid 16-field payload | 200 `OTP sent to your email. (demo mode: use 1234)` |
| `POST /api/auth/register` bad mobile | 422 `mobile: Mobile must be a 10-digit Bangladeshi number, e.g. 17XXXXXXXX.` |
| `POST /api/auth/verify-otp` wrong code | 400 `Invalid OTP. Please check the code and try again.` |
| `POST /api/auth/verify-otp` `1234` | 200 OTP verification success |
| `POST /api/auth/login` valid | 200, bearer `demo_...` token + agency profile |
| `POST /api/auth/login` bad password | 401 `Invalid email or password.` |
| `POST /api/auth/forgot-password` | 501 `Password reset is not connected yet.` (by design; meta reports `resetAvailable: false`) |
| `GET /api/nope` | 404 `Not found.` envelope with `request_id` |

Live browser flow: the home widget accepted `DAC` and `CXB` via the airport
autocomplete, submitted to `/flights/search?...`, and rendered **10** result cards
against the real mock backend. Browser calls to `/api/catalog/airports`,
`/api/catalog/airlines`, `/api/meta`, and the search endpoint all returned 200.

## Fix verification (CSS/Tailwind, git status)

- `.gitignore`: adds 17 lines that ignore
  `docs/reverse-engineering/{scratch,raw,shots}/`, `**/raw/`, `**/shots/`, `**/data/`,
  `**/scripts/`, and saved `*.html`, `*.js`, `*.cjs`, `*.json`, `*.jsonl`, `*.txt`
  captures. `git check-ignore -v` confirms `raw/04-auth.json`,
  `shots/01-gozayaan-home`, and `scratch/07-widget.html` are ignored.
- `src/app/globals.css`: adds the explanatory comment and `@source not "../../docs";`
  (5 added lines; only change to the file).
- Home `GET /` is **200** (103,844 B) with no `Internal Server Error` / `__next_error__`.
- Stylesheet link resolves and returns **200 `text/css`**:
  `/_next/static/chunks/%5Broot-of-the-server%5D__1cx4qfh74w6w7._.css` — 78,847 B,
  brace balance 0, contains the Tailwind theme token `--color-paper` and utility
  classes, no `SyntaxError`/`Unexpected` text.
- In the browser: 2 stylesheets loaded, 99 top-level CSS rules readable, computed body
  background `rgb(246, 240, 228)` (`#f6f0e4` = `--color-paper`), font stack starts with
  `Manrope`, and `scrollWidth - clientWidth = 0` on home and search. This confirms the
  Tailwind fix works and styles are actually applied, not merely served.
- Git working tree contains **only** the two expected modified tracked files plus
  untracked docs (`docs/reverse-engineering/`, `docs/understanding/`,
  `docs/audit/wave3/`). The only untracked files under `docs/reverse-engineering` are
  15 markdown reports (01–10 plus 15–19); raw HTML/JS/JSON and capture folders are
  correctly hidden. No source files changed during verification.
- `.next/dev/logs/next-development.log` has zero matches for 500 / Tailwind / CSS
  syntax errors.

## Regression checks (pytest/lint/typecheck/E2E if run)

- **Backend pytest:** 180 passed in 1.32s (mock + live-contract tests).
- **Backend ruff:** `ruff check .` clean; `ruff format --check .` reports 21 files
  already formatted.
- **Frontend typecheck:** `next typegen` succeeded and `tsc --noEmit` exited 0.
- **Frontend lint:** `eslint` exited 0 with no findings.
- **Playwright E2E (existing servers, `E2E_BASE_URL=http://127.0.0.1:3200`,
  `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium`):** 28/28 passed in 9.9s across
  `a11y-smoke`, `auth`, `booking`, `home-search`, `meta`, and `results-states`.
  These specs intercept `/api/*` with `page.route` mocks; the separate live browser
  probe above covered the unmocked backend path.

## Issues found

1. **Remaining dev warning (non-blocking, cosmetic):** on client-side route
   transitions Next logs
   `Detected scroll-behavior: smooth on the <html> element ... add data-scroll-behavior="smooth" to your <html> element`.
   It fired 14 times during the probe/E2E navigation (e.g. results → booking,
   home → search) and is the only warning in the current dev log. The suggested fix
   is adding `data-scroll-behavior="smooth"` to `<html>` in `src/app/layout.tsx`;
   not applied here because source edits were out of scope.
2. **One expected ERROR pair in the dev log:** at the time the E2E
   `results-states` test "an aborted request shows a friendly network error..."
   ran, the browser logged `TypeError: Failed to fetch` for
   `GET /api/flights/search?...depart=2027-03-11...`; the test intentionally aborts
   that request to assert the friendly error state. This is a test artifact, not a
   live API failure (the same URL returns 200 when not aborted).
3. **No home/search 500 and no CSS/Tailwind errors observed.** The `nextjs-portal`
   host exists in the DOM at 0×0 with no text (dev-tools shell; `devIndicators: false`),
   not an error overlay.
4. **Expected limitations (not regressions):** `/auth/forgot-password` is disabled and
   its API returns 501; `/flights/book` is a preview with payment disabled; multi-city
   search returns 422; `/api/auth/register` and verification are mock-only while
   `FLYBOOKING_MODE=mock`.

## Environment notes

- Running processes were untouched (Next dev PID 239586, uvicorn PID 175270). The
  Next dev server log is `.next/dev/logs/next-development.log` (85 lines at
  inspection, mtime 2026-12-30 22:54 +06); it only captured activity from the current
  verification/E2E window.
- A synthetic account (`verify.1798649487@example.com`) was registered and verified
  in the mock backend during API probing; it lives only in the backend's in-memory
  mock provider and disappears on restart. The synthetic `probe` account created by
  the E2E suite is mocked at the browser level and never reached the backend.
- npm commands print a non-project environment warning:
  `mise WARN Failed to resolve tool version list for scala ... timed out after 3.00s`.
  It did not affect typecheck or lint.
- `npm run build` / `next build` was intentionally not run while the dev server was
  serving. No request went to real flybookingbd; all provider traffic stayed in mock
  mode.
