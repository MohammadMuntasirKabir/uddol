# 17 — Consistency audit of the wave-1 understanding reports

## Method

Read all ten reports (15,947 words) at HEAD `d031037` (worktree clean apart from untracked `docs/understanding/` and `docs/audit/wave3/`). Spot-checked >35 numeric/behavioural claims against source using `read_file`, `find`, `grep`, `wc`, `stat` and the existing `.next/` manifests; recomputed JSON finding counts from `docs/audit/**/findings.json` and test-case counts from `@pytest.mark.parametrize` arrays. No server, test, build, install, network call or write other than this file. Claims are citations to report lines; evidence is current file:line.

## Claims verified true (table)

| Claim | Report | Evidence |
|---|---|---|
| 16 `page.tsx` (13 `(site)`, 3 `auth`) | 10 | `find src/app -name page.tsx` = 16 |
| 17 SEO records, 7 `noindex`, 10 sitemap URLs | 10 | `content/seo.ts:12-121` (17 keys; noindex at :78,85,92,99,105,112,119); `sitemap.ts:11-13` |
| `/flights/search` is the only `force-dynamic`; `robots`/`sitemap`/`manifest` are `force-static` | 01/02/04/10 | grep `export const dynamic`; `flights/search/page.tsx:13` |
| 22 prerendered routes | 09 | `.next/prerender-manifest.json` has 22 route keys (prior build artifact) |
| 108 backend test functions, 180 cases | 07/09 | 53+14+13+8+12+8 functions; parametrize arrays give 69+27+38+8+19+19 = 180 |
| 28 effective Playwright tests in 6 specs | 07/09 | 25 `test()` literals, `booking.spec.ts:85-105` expands 4 cases = 28 |
| 724 E2E lines; 6 specs | 01 | `wc -l e2e/*.spec.ts` = 724 |
| 24 `Settings` fields; 23 in `backend/.env.example`; `APP_NAME` absent | 01 | `config.py:21-50`; 23 `^[A-Z][A-Z0-9_]*=` entries; no `APP_NAME` |
| Default mode `mock`; prod refuses mock | 01/06 | `config.py:28`; `main.py:252-253` |
| Mock login works (`demo_` token, `access_token`), live login 501 without path; forgot 501 always; meta `loginAvailable` | 05/06/10 | `auth.py:144-171`; `mock_provider.py:111-139`; `upstream.py:108-112`; `main.py:371-375` |
| Mock OTP `1234`, pending TTL 300 s, token TTL 3600 s; backend OTP 4–6 digits | 05/06 | `mock_provider.py:20-35`; `schemas.py:93`; `docs/api/flybookingbd-auth.md:64` |
| Mock returns 400/401/404/409 vs live 200+`status:false` | 06 | `mock_provider.py:67-130`; `upstream.py:25-49` |
| Rate limits 5/3 register, 20/10 verify, 10/10 login, 5/3 forgot; OTP 5 attempts/900 s/5000 entries | 01/06 | `config.py:37-50` |
| 64 KiB body cap; request-ID regex; catalog cache 300 s; search GET no Cache-Control | 06 | `main.py:29-44,180-191`; `_cache_control:37-44` |
| CSP has `'unsafe-inline'`, dev-only `'unsafe-eval'`/`ws:`, `img-src 'self' data: blob:`, local fallback origins; HSTS prod+https only | 01/02 | `next.config.ts:22-54` |
| Ports: dev 3200, API 8000, container web 3000; `next start -p 3200` binds all interfaces | 01/09 | `package.json:6-8`; `Makefile:16-20`; `Dockerfile.*`; `playwright.config.ts:3` |
| 26 airports, 20 airlines; 10 domestic + 18 intl route prices | 06 | `catalog.py:11` block count; `:300,326,339` |
| Search returns 12/8 intl and 10/6 domestic itineraries; `sampleData:true`; no seats | 04/06 | `catalog.py:707,743,731`; `:735-745` |
| Four fare families; Flex/Premium Flex refundable; baggage 20/25/25/30 & 30/35/35/40 | 04/06 | `catalog.py:360-379` |
| Sort default cheapest; best = price + 55×duration + 1200×stops; airline filter `^[A-Z0-9]{2}$`, cap 24; window 6/12/18 | 04 | `flight-results.tsx:53-59,81-100,127-157` |
| Keys `uddol.selection.v2`, `uddol.session.v1`, legacy `uddol.session`, `uddol.signup.pending` | 04/05/10 | `selection.ts:11`; `session.ts:5-6`; `pending-email.ts:5` |
| Session token ≤8192, email ≤254, names ≤200 | 05 | `session.ts:8-10` |
| Signup payload has exactly 16 fields incl. `NID_Number` | 05 | `signup-form.tsx:145-163`; `schemas.py:25-45` |
| Title `DR` offered but backend `MR/MRS/MS`; client 10-digit mobile vs backend `1[3-9]\d{8}` | 05 | `signup-form.tsx:120,722-725`; `schemas.py:8,29,41` |
| 8 divisions/64 districts; zones for 14 districts; fallback `[district]` | 05 | `bd-geo.ts:5-66`; zones object 14 keys; `:73` |
| 1,212-byte local woff2, weight 500; 3 font loaders | 02 | `stat`; `layout.tsx:11-30` |
| 16 `@theme` colour properties incl. `--color-focus` alias; shipped clay `#a64624` | 02 | `globals.css:4-19` |
| 10 hard-coded fallback airlines | 03 | `airline-strip.tsx:8-19` |
| Search defaults DAC→CXB, +14/+5 days, 330-day horizon, 160 ms debounce | 03 | `search-widget.tsx:46,86-117`; `airport-combobox.tsx:12` |
| E2E fixtures 2027-03-10/11; 6 airports; 4 outbound + 2 return; mock `resetAvailable:true` | 07 | `mock-api.ts:93-113,130-234`; `booking.spec.ts:10` |
| `meta.spec.ts` auto-skips on 404 | 07 | `e2e/meta.spec.ts:26-31` |
| Wave-1 150 findings (2/53/82/13); wave-3 64 (1/9/30/24); reviewer totals 4,7,0,12,9,9,12,11 | 09 | `grep` severity counts; per-directory counts |
| Wave-2 commit 129 files, +12,561/−2,314 | 09 | `git show --stat HEAD` |
| Playwright 45 s, 2 workers, CI retry 1, Chromium only, no `webServer` | 01/07 | `playwright.config.ts:7-38` |
| Root README says no GitHub remote / CI not executed | 01/07 | `README.md:186-187` |

## Claims wrong or overstated (with correction + evidence)

1. **02: "all 17 `page.tsx` under `src/app`"** — there are **16** (13 `(site)` + 3 `auth`), confirmed by `find src/app -name page.tsx | wc -l` and directory tree. 10 has the correct count; 02's own route table also totals 16.
2. **02: "`content/seo.ts` … 16 keys"** — **17** entries (`home` at :12 through `notFound` at :114), of which 7 noindex. The 10-URL sitemap remains correct because 17−7=10.
3. **02: "`icons.tsx` = 19 … SVGs"** — **21** exported `*Icon` functions from `PlaneIcon` (`:18`) to `LuggageIcon` (`:188`), all sharing `base()` with `strokeWidth: 1.7` (`:10`). The count is off by two.
4. **01: "1,752 lines of backend tests (6 files)"** — `wc -l backend/tests/test_*.py` = **1,682**; including `helpers.py` (74) = **1,756**. The E2E half of the same sentence (724) is exact.
5. **10: "`SignupForm` (~1.6k LOC)"** — `wc -l src/components/auth/signup-form.tsx` = **1,152**. The rest of 10's route matrix is accurate.
6. **01: "Frontend env (4)" citing `.env.example:3-13` / `.env.production.example:8-16`** — each example defines **3** variables (`NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL`, `API_INTERNAL_URL`). `NEXT_TELEMETRY_DISABLED` appears only in `README.md:94`; 01's gap #5 itself notes it is absent from both examples, so the key-fact phrasing contradicts its own gap.
7. **09: "`README.md` 'Current state' still describes `9b0252c`/29 tests/no CI/E2E"** — true of **`docs/audit/README.md:8-16`**, not root `README.md`, whose "Current state" (`README.md:9-14`) is provider-coverage copy with no commit/test count. The root README already has the `Tests, E2E & CI` section (`:164-190`). This is a mis-citation, not a wrong fact about the audit index.
8. **09 label arithmetic is only true by primary label** — titles raw-grep as 30 REMAINING, 34 NEW, 2 REGRESSION because one item is `[REMAINING PERF-04 / NEW REGRESSION]` (`wave3/05-seo-perf/findings.json`). Assigned once (to REMAINING) it yields the stated 30/33/1 and 64 total; worth stating when quoting labels.

## Contradictions between reports and resolution

- **Route/metadata counts.** 02 says 16 SEO keys and 17 pages; 10 says 17 SEO entries and 16 pages. Resolution: **10 is right on both**, 02's counts are slips (`content/seo.ts` 17; `find` 16). The sitemap count (10 URLs) and 7 noindex entries in both reports are correct. The "22 routes" baseline in 09 is not a page count: `.next/prerender-manifest.json` enumerates 16 pages + `_not-found`/`_global-error` + favicon/icon/manifest/robots/sitemap, totaling 22.
- **Login "always 501" vs "works in mock".** Resolution: both are live/mock scoped. In `mock` mode `/api/meta` returns `loginAvailable:true`, mock login verifies a registered mock account and returns a `demo_` token (`main.py:371-374`, `mock_provider.py:111-139`); in `live` mode login is 501 unless `FLYBOOKING_LOGIN_PATH` is set (`upstream.py:108-112`). `forgot-password` is 501 in **both** modes (`auth.py:166-171`) and `resetAvailable` is hard-coded false (`main.py:373`). 01/05/10 state this correctly; 09's "live `/api/auth/login` 501" is also correct. README wording at :75-78 and :334-337 is consistent but easy to misread.
- **Test count vs suite size.** Root README does **not** state a test count; only `docs/audit/README.md:15-16` says 29 passing/20 routes (stale audit snapshot). Actual current counts: 108 functions / 180 cases / 28 E2E, and 22 prerender routes. 07/09's numbers are right; 09's "README" reference should be read as the audit README.
- **Clay token.** 08 quotes the research synthesis palette as `#B04E2A` (`docs/research/SYNTHESIS.md:32`), while shipped `--color-clay` is `#a64624` (`globals.css:16`); 02 cites the shipped value. Resolution: 08's list is source/research, not implementation; 02 is correct for code. 08's "slightly shifted" drift note covers it.
- **Signup scope LOC.** 10's 1.6k conflicts with the 1,152-line file; 05's line refs up to ~1112 fit 1,152, so 10's estimate is the outlier.

## Claims not verifiable statically

- "180 passed", "ruff/tsc/lint clean", "Playwright 28 passing" and "CI has never run": test counts were recomputed, but pass/fail and historical CI execution require running or CI logs (no remote: `git remote -v` empty).
- Contrast ratios (3.11:1, 4.05:1), axe failures, CLS/LCP numbers in 02/09 are measurements, not re-run here.
- Live provider behaviour, login/reset contracts, rate-limit/TTL at runtime, Google-font network fetches, and the 2027-03-10 date time-bomb are runtime/future behaviours.
- Wave-1 closure verdicts ("48 of 53 P1 closed", etc.) and per-finding review status are claims in wave-3 reports; I verified counts/severities only.
- `next.config.ts` CSP/HSTS behaviour in a deployed build was not exercised (no build/server); values were read at `:22-54`.
- Root README "CI has not been executed from this environment" is a project assertion; `git remote -v` absence corroborates no remote but not execution history.

## Files read

`docs/understanding/01..10-*.md`; `README.md`; `docs/audit/README.md`; `docs/audit/wave1/*/findings.json`; `docs/audit/wave3/*/findings.json`; `docs/research/SYNTHESIS.md`; `docs/api/flybookingbd-auth.md`; `next.config.ts`; `package.json`; `tsconfig`-adjacent configs not needed; `playwright.config.ts`; `.env.example`; `.env.production.example`; `backend/.env.example`; `backend/pyproject.toml`; `backend/uv.lock` (versions); `backend/app/{config,main,schemas,auth-router,upstream,mock_provider,catalog,guard,ratelimit}.py`; `backend/tests/test_*.py`; `src/app/{layout.tsx,globals.css,robots.ts,sitemap.ts,(site)/flights/search/page.tsx}`; `src/components/{icons.tsx,home/airline-strip.tsx,search/search-widget.tsx,search/airport-combobox.tsx,flights/flight-results.tsx,auth/signup-form.tsx,auth/login-form.tsx,auth/forgot-password-form.tsx,auth/pending-email.ts}`; `src/lib/{seo,selection,session,search-query,api,bd-geo}.ts`; `src/content/{seo,site,pages,home}.ts`; `e2e/*.spec.ts`, `e2e/support/{mock-api.ts,page-helpers.ts}`; `.github/workflows/ci.yml`; `Dockerfile.api`; `Dockerfile.web`; `compose.yaml`; `Makefile`; `.pre-commit-config.yaml`; `.next/app-path-routes-manifest.json`; `.next/prerender-manifest.json`.
