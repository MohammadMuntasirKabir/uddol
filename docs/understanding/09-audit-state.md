# 09 — Audit state: what the 10-expert pass found, fixed and still owes

## Purpose

This note consolidates the Uddol "superbrain" audit trail at HEAD `d031037` (`Wave 2: harden backend, libs, a11y, SEO, search/results/auth, tests and docs`): wave-1 findings, wave-2 implementation and explicit deferrals, and the in-progress wave-3 cross-review. Read-only synthesis — no fixes claimed beyond the cited reports — showing how close the repo is to its own definition of "outstanding" (`docs/audit/README.md:113-125`).

## How it works (with evidence)

`docs/audit/README.md` sets the protocol: ten discipline experts write `wave1/<NN>/report.md` + `findings.json` (severity P0–P3, evidence, fix, effort); the superbrain synthesises `PLAN.md`; wave 2 implements under frozen wire/lib/SEO/token contracts with one owner per file set and per-workstream changelogs in `wave2/*.md`; wave 3 pairs reviewers (security↔backend, a11y↔UI, QA↔frontend, SEO↔product, performance↔devops) to re-run checks against the shipped state. Wave 2 landed as one commit, `d031037` (129 files, +12,561/−2,314).

| Wave | Location | Artefacts | Findings |
|---|---|---|---:|
| 1 Audit | `docs/audit/wave1/01..10/` | 10 `report.md` + `findings.json` | 150 (P0 2, P1 53, P2 82, P3 13) |
| 2 Implementation | `docs/audit/wave2/01..10-*.md` | 10 changelogs; no `findings.json` | addresses wave-1 IDs; backlog below |
| 3 Cross-review | `docs/audit/wave3/01..08/` | 7 reports + `findings.json`; `03-qa/` empty; all untracked | 64 (P0 1, P1 9, P2 30, P3 24) |

PLAN.md estimates "~151" wave-1 findings; the JSON totals are 150. Wave-3 findings carry labels in their titles: 30 REMAINING, 33 NEW, 1 REGRESSION. Baselines at HEAD reported by wave 2/3: `pytest` 180 passed, `ruff check` clean, `tsc --noEmit` and `npm run lint` clean, `npm run build` 22 routes, Playwright 28 tests in 6 specs passing.

| Wave-3 reviewer | P0 | P1 | P2 | P3 | Total |
|---|---:|---:|---:|---:|---:|
| 01-security | 0 | 1 | 1 | 2 | 4 |
| 02-a11y | 0 | 2 | 3 | 2 | 7 |
| 03-qa | — | — | — | — | 0 (empty) |
| 04-uiux | 0 | 3 | 7 | 2 | 12 |
| 05-seo-perf | 0 | 0 | 5 | 4 | 9 |
| 06-product-content | 1 | 2 | 5 | 1 | 9 |
| 07-devops-docs | 0 | 0 | 4 | 8 | 12 |
| 08-code-review | 0 | 1 | 5 | 5 | 11 |

**Wave-1 closure (P0/P1).** 1 of 2 P0 and 48 of 53 P1 findings are verified closed; 1 P0 and 5 P1s remain partially or wholly open. Per discipline (wave-3 verdicts in `wave3/*/report.md` §1 unless noted): product 5/6 P1 (PROD-06 partial → PH-03), UI 3/6 P1 (UI-04/05/06 partial), a11y 7/8 P1 (A11Y-04 residual), frontend 3/3, backend 7/7 (WS1 `wave2/01-backend.md`; no code-review regression), security 3/3 P1s (SEC-02/03/04; SEC-01 was P2 and remains partial), QA 4/4, SEO 6/6, performance 3/3, devops 7/7.

**Wave 2 fixed vs deferred.** Highlights (all evidenced in `wave2/*.md`): backend envelopes/rate limits/body cap/upstream normalisation/OTP guard/catalog (`01-backend.md`); typed API client, session/selection validation (`02-core-lib.md`); honesty rewrite, nav breakpoint, error boundaries (`03-shell-content.md`); travellers sheet/combobox ARIA/date validation (`04-search-widget.md`); SSR results, URL filters, booking CLS (`05-results-funnel.md`); availability gates, OTP resume, consent line (`06-auth-account.md`); metadata/robots/sitemap/JSON-LD/CSP (`07-seo-infra.md`); AA tokens and 1,212 B Bengali subset (`08-design-system.md`); Playwright harness (`09-qa-tests.md`); CI/Docker/docs (`10-devops-docs.md`). PLAN.md `Accepted for now` keeps out of scope: real provider login/search/booking/payment, individual signup, password reset; full fare-family selector UI and fare-per-date strip; shared OTP/rate-limit state (single worker, Redis later); Bangla locale/hreflang; nonce CSP; server-emitted "today"; splitting `signup-form.tsx`. Other explicit residuals: SEO-10 index status, SEO-13 `/flights` hub, recent searches, OpenAPI response schemas, mock HTTP-status parity, raster manifest icons, request-ID echo, accepted risks (`docs/SECURITY.md` §4).

## Key facts / invariants

- **One open P0:** PH-01. **Nine open P1s:** SEC3-01, A11Y-01, A11Y-05, UIX-01, UIX-02, UIX-03, PH-02, PH-03, CR-01. All wave-3 P0/P1 items:
- **Definition of "outstanding" is not met** while the P0, the contrast/target-size P1s and the broken flows below stand.
- Non-negotiables still hold where checked: sample fares labelled, `seatsLeft` removed, login/forgot gated in live mode, no live writes in tests, no secrets tracked, no player-facing provider names.

| ID | Sev | Title | Key evidence | Owner area |
|---|---|---|---|---|
| PH-01 | P0 | Live NID/passport agency signup runs on placeholder Terms & Privacy | `/privacy` "final text pending"; `/signup` posts NID/passport/licences to live `/api/auth/register` (`signup-form.tsx:945,958,1092-1105`; `wave3/06-product-content/report.md:48`) | Product/legal + auth frontend/backend (`config/pages.ts`, `signup-form.tsx`, `privacy`/`terms`, `routers/auth.py`) |
| SEC3-01 | P1 | `--no-proxy-headers` only in Docker; default/README/Makefile/CI and live `:8000` trust loopback XFF | `Dockerfile.api:37` has flag; `README.md:53`, `Makefile:17,20`, `ci.yml:135` and live server omit it; rotating XFF gave 6×422 through 5/h IP cap (`wave3/01-security/report.md:56`) | DevOps + backend (README, Makefile, CI, live launch, `net.py`) |
| A11Y-01 | P1 | Residual contrast: footer headings, home eyebrows, auth aside, wordmark | `text-paper/45` 4.04:1; `text-marigold-deep` on ink 3.10–3.11:1; `text-ink/60` 3.16:1; wordmark opacity 3.65:1; axe red on 17/38 states (`wave3/02-a11y/report.md:49`; UIX-03/04) | Frontend shell/auth/design (`site-footer.tsx`, `page.tsx`, `auth/layout.tsx`, `wordmark.tsx`) |
| A11Y-05 | P1 | Signup error-summary links fail WCAG 2.2 AA target size | axe `target-size` ×4: links 136×18 px, 23 px spacing (<24) (`error-summary.tsx:40-52`; `wave3/02-a11y/report.md:53`) | Auth frontend (`error-summary.tsx`) |
| UIX-01 | P1 | Search date inputs still show raw `mm/dd/yyyy` beside formatted caption | `01/13/2027` vs "Wed, 13 Jan 2027" on home/results (`search-widget.tsx:333-352`; `wave3/04-uiux/report.md:51`) | Search widget/frontend (`search-widget.tsx`) |
| UIX-02 | P1 | Edit-search form stays 479 px tall above results after submit | 390×844: loading status y=796, skeleton y=827, first card +499 px; `#search-editor` remains mounted (`flight-results.tsx:345,536-551`; `wave3/04-uiux/report.md:52`) | Results funnel/frontend (`flight-results.tsx`) |
| UIX-03 | P1 | Regression: `text-marigold-deep` on ink = 3.11:1 at 11 px | Home Offers eyebrow (`page.tsx:195`), auth aside (`auth/layout.tsx:50-54`); token is valid only for ≥3:1 focus rings on ink (`wave3/04-uiux/report.md:53`) | Home/auth/design usage (`page.tsx`, `auth/layout.tsx`) |
| PH-02 | P1 | Home destination cards dead-end on "Pick a departure date." | Cards link without `depart` (`page.tsx:158`) → `/flights/search` shows validation alert, 0 cards (`wave3/06-product-content/report.md:49`) | Product/content + search route (`page.tsx`, `flights/search/page.tsx`) |
| PH-03 | P1 | Contact sells an unstaffed placeholder email channel | `/contact` lead "Email is the way…", `hello@uddol.example`, after "placeholders… not staffed" note; FAQ/about/legal funnel there (`pages.ts`, `seo.ts:35`; `wave3/06-product-content/report.md:50`) | Product/content (`pages.ts`, `seo.ts`, FAQ/legal) |
| CR-01 | P1 | Signup offers `DR` title and accepts mobiles backend rejects | `<option value="DR">` (`signup-form.tsx:725`) vs `Literal["MR","MRS","MS"]` (`schemas.py:41`); client `/^\d{10}$/` vs `/^1[3-9]\d{8}$/`; POST DR → 422 (`wave3/08-code-review/report.md:69`) | Auth frontend + backend contract (`signup-form.tsx`, `schemas.py`) |

**Cross-cutting themes.** (1) *Legal/privacy is the only ship-blocker*: gating live registration or publishing a minimum privacy notice is a client/legal decision. (2) *Last-mile contrast*: WS8's token layer is correct (14/14 pairs), but unowned usages and a regression left axe `color-contrast` red. (3) *SSR/client split introduced state bugs*: stale SSR props and filter-triggered refetches (CR-02/03), stale widget (CR-04), local-vs-Dhaka "today" (CR-05), double-fetch helper (CR-11), UIX-02. (4) *Contract drift*: title/mobile rules (CR-01), static prices vs generator (PH-05), empty `NEXT_PUBLIC_API_BASE_URL` not falling back via `??` (DVO3-02), upstream path `/` accepted (CR-07). (5) *Docs vs code*: `SECURITY.md:37` proxy flag (SEC3-01); HSTS gate (DVO3-01); FastAPI credited with CSP (DVO3-05); "optional" E2E (DVO3-07); stale audit README (DVO3-12). (6) *Performance residuals*: signup CLS 0.0941 / login 0.0875 (SEP-03), 15 `?_rsc=` for 7 routes (SEP-01), unused italic 15,984 B (SEP-02), empty SSR dates (SEP-04), 3 catalog calls (SEP-05); core wins hold (results LCP 944 ms, booking CLS ~0, fonts 57.6 KB). (7) *Honesty residues*: PH-02/03/04/05/06/07/08.

## Gaps, risks, inconsistencies

| Area | State at HEAD | Gap / risk |
|---|---|---|
| Honest states | Most labels/gating verified | P0 signup PII, destination dead-end, support email, booking PII inputs (`PH-08`), `/account` "Sign in" (`PH-07`) |
| WCAG 2.2 AA | 14/15 wave-1 a11y fixed; keyboard model complete | Contrast residuals (A11Y-01/02/03) and error-summary target size (A11Y-05) block AA |
| Performance | P1s fixed; mobile results 944 ms, booking CLS ~0 | Auth notice CLS regression (SEP-03); remaining prefetch/font/SSR gaps |
| Build, tests, CI | Build/tests/lint/typecheck pass locally; 180 backend, 28 E2E; CI e2e job unexecuted | `wave3/03-qa` empty → QA↔frontend cross-review not done; `meta.spec.ts` auto-skips; eslint ignores `e2e/**` (DVO3-03); 08 did not re-run E2E |
| SEO / metadata | SEO-01…07 verified on production build; 10 indexable/7 noindex policy works | P3 residuals (duplicate robots meta, manifest PNG icons, SSR H1 on book/account); index policy for thin verticals, `/flights` hub, `follow:false` on search open |
| Security | Headers/CSP, rate limits, envelopes, PII-free logs, dependency audits clean | SEC3-01 P1 launch-command drift; `npm start` binds `*:3200`; CSP `'unsafe-inline'` accepted §4.4; localStorage session §4.1; single-worker state §4.2 |
| Ops/Docker docs | Dockerfile/CI/compose parse; docs cross-linked | Compose lacks 30 s stop grace (DVO3-04); README/Makefile/CI cmd mismatch; `backend/.env.example` missing `APP_NAME`; pre-commit ruff pin drift; HSTS wording |
| Visual identity | Paper & ink coherent on home/auth/static; 404 finish noted | Results cards still generic OTA (UIX-12); 21 type sizes; 89–99 char prose; primary radius/height mix (UIX-08/09); mobile fold (UIX-07) |

**What remains before "outstanding".** Close PH-01 (gate or notice) and the nine P1s; fix the contrast cluster so axe passes; repair the SSR/search state bugs (UIX-02, CR-02…05); resolve the docs/ops P2s (SEC3-01, DVO3-01…04); decide the legal/index/support policies; complete and commit the missing `03-qa` cross-review; re-run all gates and the E2E suite after fixes; refresh the stale audit README snapshot.

## Open questions

- PH-01: gate live registration now, or publish minimum privacy notice (controller, categories incl. NID/passport, recipient, retention, rights contact)? Needs client/legal answer.
- PH-03: does a staffed inbox/phone exist? Until then copy must say support is not connected; `site.contact.emailHref` is the switch.
- CR-01: does the provider accept `DR`? If not, remove the option; if yes, widen the schema and contract-test.
- HSTS: proxy- or app-emitted, and should `preload` stay or start at 6 months?
- Indexing policy: keep placeholder verticals indexable (SEO-10), add an indexable `/flights` hub (SEO-13), and should `/flights/search` be `follow:true`?
- Home prices: derive from the sample generator or drop numeric "from" prices?
- Why is `wave3/03-qa` empty, and who owns the QA↔frontend re-review? Wave-3 files are untracked and uncommitted; `README.md` "Current state" still describes `9b0252c`/29 tests/no CI/E2E.

## Files read

`docs/audit/README.md`; `docs/audit/PLAN.md`; `docs/SECURITY.md`; `docs/audit/wave1/{01-product-ota,02-uiux,03-a11y,04-frontend,05-backend,06-security,07-qa,08-seo,09-performance,10-devops}/{report.md,findings.json}`; `docs/audit/wave2/{01-backend,02-core-lib,03-shell-content,04-search-widget,05-results-funnel,06-auth-account,07-seo-infra,08-design-system,09-qa-tests,10-devops-docs}.md`; `docs/audit/wave3/{01-security,02-a11y,04-uiux,05-seo-perf,06-product-content,07-devops-docs,08-code-review}/{report.md,findings.json}`; `docs/audit/wave3/03-qa/` (empty); `git log`/`git status`/`git show --stat HEAD`.
