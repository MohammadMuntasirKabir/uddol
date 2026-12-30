# Wave 3 cross-review — 07 devops-docs

Reviewer: DevOps + technical writer (verification mindset) · HEAD `d031037` · read-only audit.
Output: `docs/audit/wave3/07-devops-docs/{report.md,findings.json}` · probes in
`docs/audit/scratch/wave3-devops-docs/`.

## Summary

Delivery quality at HEAD is high: README/DEPLOYMENT/SECURITY/THIRD_PARTY_NOTICES are
substantial, internally cross-linked and mostly match the landed code; CI parses and
references real files/commands; Makefile targets dry-run cleanly; `uv.lock` matches
`pyproject.toml`; pytest, ruff, ESLint and `tsc` pass; the repo is clean of tracked
build/secret artifacts. No fabricated test counts in README (actual: 180 backend tests,
28 Playwright tests in 6 specs).

12 findings: **0 P0, 0 P1, 4 P2, 8 P3** — no ship-blockers, but four P2 gaps are worth
fixing before delivery: HSTS docs overstate the next.config gate, the SSR API-origin
fallback contradicts README for the documented `""` production value, ESLint silently
ignores `e2e/**`, and compose omits the 30 s stop grace period that DEPLOYMENT requires.

## Verified fixed from wave 1/2

| Wave-1/2 claim | Verification at HEAD |
|---|---|
| DVO-01 CI pipeline | `.github/workflows/ci.yml` parses (PyYAML); jobs `backend`/`frontend`/`e2e`; timeouts 10/15/20 min; `e2e` needs both; uv 0.12.9 + Node from `.nvmrc`; Playwright Chromium install; in-step mock API + `npm run dev` with cleanup trap; report upload on failure. Steps reference real files (`backend/uv.lock`, `package-lock.json`, `playwright-report/`). |
| DVO-04 DEPLOYMENT + compose | `DEPLOYMENT.md` present (topology, env matrix, TRUSTED_PROXIES model, release/smoke checklist, build notes); `NEXT_PUBLIC_SITE_URL=https://uddol.example docker compose config` exits 0; HSTS wording caveat in DVO3-01. |
| DVO-06 single-worker constraint | Documented consistently in README.md:268-272, DEPLOYMENT.md §4, docs/SECURITY.md §4.2 and Dockerfile.api:31-37; Dockerfile.api runs one worker with `--no-proxy-headers --no-server-header` (flags exist in uvicorn 0.58). |
| DVO-09 pre-commit + editorconfig | `.pre-commit-config.yaml` and `.editorconfig` parse/present; hygiene + ruff + local eslint hooks (ruff pin drift in DVO3-08, e2e ignore in DVO3-03). |
| DVO-10 Makefile / pins | All 12 targets present; `make -n <target>` exits 0 for every target; `.nvmrc=26`, `.python-version=3.14`; node v26.14.0 / npm 11.21.3 match README prerequisites. |
| DVO-11 env documentation | All 24 `Settings` fields appear in README.md and DEPLOYMENT.md (coverage script: missing=[]); `.env.example` (root) and `.env.production.example` cover the three frontend vars; only `backend/.env.example` misses `APP_NAME` (DVO3-06). |
| DVO-12 containers | Dockerfile.api: python:3.14-slim + uv 0.12.9, `uv sync --frozen --no-dev` (flag valid), non-root 10001, healthcheck on `/api/health`. Dockerfile.web: node:26-slim multi-stage, `NEXT_PUBLIC_*` build args, non-root 10001, healthcheck on `/`, `next start`. next.config.ts loads via bundled SWC (no `typescript` dependency needed at runtime). compose: only `expose`, healthchecks, `depends_on: service_healthy`; ports and docs consistent. |
| DVO-13 third-party notices | `THIRD_PARTY_NOTICES.md` names Instrument Serif, Manrope and Noto Sans Bengali; match `src/app/layout.tsx:2-3` (`next/font/google` for the first two, `next/font/local` for the subset); `src/app/fonts/noto-sans-bengali-subset.woff2` exists; OFL 1.1 text and runtime table present. |
| DVO-14 README accuracy | README claims checked against repo: 47 relative md links across 45 tracked md files → 0 broken; files listed (favicon.ico, icon.svg, `public/og/uddol-og.png`, docs/api, 10 docs/research reports, content/lib files) all exist; npm scripts (7) match package.json; Make targets match Makefile; no invented counts/results; "no GitHub remote" matches empty `git remote -v`. |

Additional checks run: `cd backend && uv lock --check` → exit 0 ("Resolved 34 packages");
`uv sync --frozen --dry-run` → "Would make no changes"; `uv run --frozen pytest` → **180 passed in 1.44s**;
`uv run --frozen pytest --collect-only -q` → 180 collected; `.venv/bin/ruff check .` → "All checks passed!",
`ruff format --check .` → 21 files formatted; `npm run lint` → exit 0; `npx tsc --noEmit` → exit 0;
`npx playwright test --list` → **28 tests in 6 files**; live :3200 headers match README security
list (CSP, nosniff, Referrer-Policy, X-Frame-Options, COOP, Permissions-Policy, X-Robots-Tag;
no HSTS because SITE_URL is unset); `robots.txt` → `Disallow: /`; :8000 `/api/meta` →
`loginAvailable:false, resetAvailable:false`, `/api/health` → mode live (dev server).
Git hygiene: 574 tracked files, no tracked `.env` (only three examples), no `.next`, `test-results`,
`.tsbuildinfo`, `node_modules`, screenshots or cache; largest tracked file `package-lock.json`
236 KB (research JSON ≤ 152 KB, under the pre-commit 512 KB hook); working tree clean.

## Findings (full evidence/fix in findings.json)

| ID | Sev | Status | Title |
|---|---|---|---|
| DVO3-01 | P2 | NEW | HSTS docs claim unconditional production emission; next.config gates on https `NEXT_PUBLIC_SITE_URL` |
| DVO3-02 | P2 | NEW | SSR API-origin fallback uses `??`; `NEXT_PUBLIC_API_BASE_URL=""` does not fall back as README claims |
| DVO3-03 | P2 | NEW | ESLint ignores `e2e/**`; lint gate + pre-commit hook skip all Playwright specs (hook prints ignored-file warning) |
| DVO3-04 | P2 | NEW | DEPLOYMENT requires ≥30 s stop grace period; compose.yaml leaves the 10 s default for the API |
| DVO3-05 | P3 | NEW | DEPLOYMENT attributes CSP/X-Frame-Options to FastAPI middleware; API only sends nosniff + Referrer-Policy |
| DVO3-06 | P3 | NEW | `backend/.env.example` missing `APP_NAME` despite "authoritative list" wording |
| DVO3-07 | P3 | NEW | DEPLOYMENT calls E2E job "optional"; CI runs it unconditionally |
| DVO3-08 | P3 | NEW | pre-commit ruff pin v0.12.0 vs lock ruff 0.17.8 used by CI/Makefile |
| DVO3-09 | P3 | NEW | next.config adds localhost:8000/127.0.0.1:8000 to CSP connect-src on empty-string production builds |
| DVO3-10 | P3 | NEW | compose sets build-time-inlined `NEXT_PUBLIC_SITE_URL` as a web runtime env (misleading without rebuild) |
| DVO3-11 | P3 | NEW | DEPLOYMENT §7 always-noindex list omits `/flights/search` |
| DVO3-12 | P3 | REMAINING | `docs/audit/README.md` "Current state" stale (commit 9b0252c, 29 tests, "No CI, no ... E2E") |

## Must-fix list (ordered)

1. **DVO3-02** — fix `src/app/(site)/flights/search/page.tsx:27-31` to use a truthy fallback
   chain (or fail clearly) and align README.md:93; otherwise the documented same-origin
   production config produces a network-error search page whenever `API_INTERNAL_URL` is missed.
2. **DVO3-01** — qualify HSTS in DEPLOYMENT.md:86-88, DEPLOYMENT.md:238-239 and
   docs/SECURITY.md:22/60 with "production build + https NEXT_PUBLIC_SITE_URL"; reconcile
   whether the proxy or the app emits it.
3. **DVO3-04** — add `stop_grace_period: 30s` to compose `api` (DEPLOYMENT.md:172-173).
4. **DVO3-03** — remove `e2e/**` from `eslint.config.mjs:16` (verified clean with
   `npx eslint --no-ignore e2e/`), or drop e2e from the pre-commit hook.

Quick P3 cleanups: APP_NAME in `.env.example`, "optional job" wording, headers attribution,
pre-commit ruff rev bump, CSP dev-origin gate, compose runtime env cleanup, noindex list,
audit README refresh.

## What was not checked

- No `docker build`, no GitHub Actions execution, no `npm ci`/installs, no `pre-commit` run,
  no `next build` (read-only rule; servers untouched). Dockerfiles/CI judged by static
  inspection + `docker compose config` (exit 0).
- Upstream OFL copyright strings in THIRD_PARTY_NOTICES were not re-fetched from
  google/fonts (network not required for this pass).
- `/api/*` runtime behaviour on the new backend was sampled only for `/api/health` and
  `/api/meta` (QA/backend reviewers own deeper probing).
