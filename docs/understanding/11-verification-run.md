# 11 — Verification run (actual gates at HEAD `d031037`)

Ground-truth execution of the repo's gates on 2026-12-30 (UTC+06), no source edits and no commits.
Tool versions recorded: Node **v26.14.0**, npm **11.21.3**, Python **3.14.10** (`backend/.venv/bin/python`),
ruff **0.17.8**, Next.js **16.5.3**, Playwright **1.66.1**. Ports 3200/8000 were free before starting
(`ss -ltnp`); no `backend/.env` and no `.env.local` exist, so backend defaults to `FLYBOOKING_MODE=mock`.

## Commands run & results

| Gate | Exact command | Exit | Result | Wall time |
|---|---|---:|---|---|
| Backend tests | `cd backend && .venv/bin/python -m pytest -q` | 0 | **180 passed, 0 failed** (pyproject `addopts="-q"` makes this `-qq`; re-run with `-o addopts="" -q` printed `180 passed in 1.34s`) | 2.33s |
| Ruff lint | `cd backend && .venv/bin/python -m ruff check .` | 0 | `All checks passed!` | — |
| Ruff format | `cd backend && .venv/bin/python -m ruff format --check .` | 0 | `21 files already formatted` | — |
| Typecheck | `npm run typecheck` (`next typegen && tsc --noEmit`) | 0 | `Types generated successfully`; no TS errors | 1.49s |
| ESLint | `npm run lint` (`eslint`) | 0 | no output, no findings | 3.62s |
| Production build | `npm run build` (`next build`, default env) | 0 | `Compiled successfully in 2.6s` (Turbopack); TS 967ms; `Generating static pages (22/22) in 231ms`; **21 route entries** (20 `○` static incl. `/_not-found`, `/icon.svg`, `/manifest.webmanifest`, `/robots.txt`, `/sitemap.xml`; 1 `ƒ` dynamic: `/flights/search`). No per-route size table printed by Next 16. | 4.93s |
| E2E servers | API: `cd backend && FLYBOOKING_MODE=mock ENVIRONMENT=test RATE_LIMIT_ENABLED=false .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8010`; Web: `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8010 API_INTERNAL_URL=http://127.0.0.1:8010 NEXT_TELEMETRY_DISABLED=1 npx next dev -H 127.0.0.1 -p 3201` | — | `/api/health` 200 `{"mode":"mock"}`; `/api/meta` 200 `loginAvailable:true, resetAvailable:false`; `/` 200. API ready <2s, web `Ready in 171ms`. | — |
| E2E (default browser) | `E2E_BASE_URL=http://127.0.0.1:3201 npx playwright test` | 1 | **27 failed, 1 passed** in 3.5s (the pass is `meta.spec.ts`, which only uses `request`). All 27 fail at launch: `browserType.launch: Executable doesn't exist at /home/rownak/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell`. | 3.99s |
| E2E (installed system browser) | `E2E_BASE_URL=http://127.0.0.1:3201 PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium npx playwright test` | 0 | **28 passed** in 9.9s (system Chromium 159.0.8154.112) | 10.28s |

During the E2E run the mock API on `:8010` logged **20 × `/api/flights/search`**, 3 × `/api/health`,
1 × `/api/meta`, and **0** references to `flybookingbd` in either API or Next logs — SSR-first search
loads used the local mock backend and nothing touched the live provider.

## What passes

- Backend: **180/180** pytest cases, `ruff check` clean, `ruff format --check` clean.
- Frontend: `npm run typecheck` clean, `npm run lint` clean, `npm run build` succeeds with all 22
  static pages generated and the `/flights/search` dynamic route present.
- E2E: **28/28** tests in 6 specs pass against mock API (`:8010`) + Next dev (`:3201`) when Playwright
  is given an existing Chromium binary via `PLAYWRIGHT_CHROMIUM_PATH`.
- The four SEO metadata routes (`/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`,
  `/og/uddol-og.png`) exist and `meta.spec.ts` passes **without** taking its auto-skip path.
- Gate counts match wave-1 report 07: 180 backend cases across 6 test modules, 28 Playwright tests
  across 6 specs (a11y 5, auth 8, booking 5, home-search 5, results-states 4, meta 1).

## What fails or is blocked

- **Default Playwright invocation fails** (`exit 1`, 27/28 failed) because `@playwright/test`
  1.66.1 expects browser build `1260`, while `~/.cache/ms-playwright` only holds
  `chromium-1259` / `chromium_headless_shell-1259` / `ffmpeg-1013`. This is an environment gap
  (stale cached browsers), not a test failure. `npx playwright install chromium` was not run.
  Working around it with the README-documented `PLAYWRIGHT_CHROMIUM_PATH=/usr/sbin/chromium`
  makes the suite fully green (28/28); caveat: Chromium 159 vs expected Chrome for Testing 161.
- Nothing else failed or was blocked. The build did **not** hit the Google Fonts failure
  (network reachable: `fonts.googleapis.com` responded in 0.2s); an offline build was not tested.

## README/report drift

- **Wave-1 report 09** states baseline `npm run build` = "22 routes"; the actual build lists **21
  route entries** while generating **22/22 static pages**. The "22" is the static-page generator
  count, not the route-table count (20 static + 1 dynamic routes).
- **Wave-1 report 09** says README's "Current state" "still describes `9b0252c` / 29 tests / no
  CI / E2E". The current README describes the three CI jobs, 28 E2E tests, and the mock/live split;
  that sentence is itself stale relative to the README at HEAD.
- **Wave-1 report 07** open question "Are metadata routes implemented now?": **yes** — all four
  routes respond and `meta.spec` passed (not skipped). The auto-skip code path still exists.
- **README E2E setup note** ("Install Chromium once with `npx playwright install chromium`") is
  correct in principle but the cached browser revision is stale versus installed Playwright, so the
  default command fails today (see above). README's troubleshooting section does cover both install
  and `PLAYWRIGHT_CHROMIUM_PATH`.
- **README build note** ("Build needs network for Instrument Serif and Manrope via Google Fonts"):
  consistent with source and not contradicted here; build passed in 4.9s with network available.
- README prerequisite versions match actuals: Node 26 (`v26.14.0`), npm 11 (`11.21.3`), Python 3.14
  (`3.14.10`); ruff 0.17.8 matches lock/CI.
- `npm run lint` passes with zero findings, but `eslint.config.mjs:16` globally ignores `e2e/**`
  (confirmed in config), so a green lint says nothing about spec files.

## Environment notes

- Repo: `/home/rownak/Projects/uddol`, HEAD `d031037`, **no git remote** (`git remote -v` empty), so
  the CI workflow remains unexecuted.
- `~/.cache/ms-playwright`: `chromium-1259`, `chromium_headless_shell-1259`, `ffmpeg-1013`;
  expected by Playwright 1.66.1: `chromium-1260` / `chromium_headless_shell-1260` / `ffmpeg-1013`.
  System `/usr/sbin/chromium` is Chromium 159.0.8154.112; cached Playwright Chrome for Testing is
  160.0.8195.19 (both report successfully with `--version`).
- Both servers ran on isolated ports only (`:8010`, `:3201`) with `ENVIRONMENT=test` and
  `FLYBOOKING_MODE=mock`; no `.env` file was created or edited.
- Cleanup verified: uvicorn (PID 156556) and next-server (PID 156740, parent 156601) were killed;
  `ss -ltnp` shows **3200, 3201, 8000, 8010 all free**; no `uvicorn app.main:app` or `next dev`
  process remains.
- Side effects: `.next` now contains dev artifacts from `next dev`; Playwright cleared and rewrote
  `test-results/` (only `.last-run.json` with `"status": "passed"` remains); no `playwright-report/`
  was created (local reporter is `list`). `git status --short` shows only the pre-existing untracked
  `docs/audit/wave3/` and `docs/understanding/`; no tracked file changed.
