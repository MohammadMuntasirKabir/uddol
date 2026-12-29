# Uddol — "superbrain" quality pass (collaboration protocol)

A 10-expert audit → synthesis → implementation → cross-review loop to raise Uddol from
"well-built foundation" to "outstanding", without breaking its honesty rules. The parent agent is
the superbrain; each expert sub-agent owns one discipline and writes to a shared, append-only
evidence base.

## Current state (2026-12-29, evening)

- Project: `/home/rownak/Projects/uddol` — git clean at `9b0252c`, two commits on `main`.
- Web: http://127.0.0.1:3200 (Next.js 16.5 App Router, React 19, Tailwind v4, TS) — dev server running.
- API: http://127.0.0.1:8000 (FastAPI 0.170, Python 3.14, venv `backend/.venv`) — **live mode**:
  `/api/auth/register` + `/api/auth/verify-otp` proxy `https://api.flybookingbd.com/v1`;
  `/api/auth/login` returns `501` on purpose; flight search is sample inventory (`sampleData: true`).
- Tests: `cd backend && .venv/bin/python -m pytest -q` → 29 pass. `npm run typecheck`, `npm run lint`,
  `npm run build` clean (20 static routes). No CI, no frontend unit/E2E test suite yet.
- Routes: `/`, `/flights/search`, `/flights/book`, `/auth/signup`, `/auth/login`,
  `/auth/forgot-password`, `/account`, `/offers`, `/stays`, `/holidays`, `/visa`, `/about`,
  `/contact`, `/faq`, `/terms`, `/privacy`, 404.
- Design: "paper & ink" (cream `#F6F0E4`, ink `#142019`, marigold `#E8922E`, clay `#B04E2A`;
  Instrument Serif + Manrope + Noto Sans Bengali). References (GoZayaan, ShareTrip, Firsttrip,
  TakeoffBD, FlyGhuri) are evidence only — see `docs/research/SYNTHESIS.md`.
- Content is placeholder (all in `src/content/`); brand "Uddol" (উড়াল) is a working name.
- Provider reality: only the two registration routes exist publicly; login/search/booking/payment
  endpoints are pending from the client. Individual signup is not wired.

## Non-negotiables

1. **Honesty.** Sample fares stay labelled; unconnected actions stay disabled with the reason;
   never fake a live service, review count, licence number or "secure" claim.
2. **Originality.** No reference logos, copy, assets, palettes, CSS or DTOs. Uddol must never be
   mistakable for any of the five references.
3. **No live writes.** Never POST registration/verify/booking/payment to the real provider; never
   use real personal data. Auth flows may only be exercised against a local mock backend.
4. **Placeholders stay swappable.** New copy goes into `src/content/` where practical; no
   hard-coded marketing claims in components.
5. **Read-only during the audit wave.** No source edits, no `npm install`, no `next build`, no
   stopping/restarting the shared :3200 / :8000 servers, no git commits. Only your own
   `docs/audit/` folder is writable.

## Environment & tooling

- Playwright: `require('/home/rownak/.hermes/cache/scratch/shotkit/node_modules/playwright-core')`,
  `chromium.launch({ executablePath: '/usr/sbin/chromium', headless: true, args: ['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'] })`.
  One browser per agent at a time; close it. Never use `browser_exec` / the Hermes browser profile.
- 10 agents share 15 GB RAM: keep Chromium work light (few tabs, no giant full-page PNGs, JPEG when
  needed). Viewports: 1440×900 desktop, 390×844 mobile (320 px for reflow checks).
- Vision (`vision_analyze`) may rate-limit with 429 — do not loop on it; fall back to DOM /
  computed-style probes and report that limitation.
- Scratch + screenshots: `docs/audit/scratch/<slug>/` (gitignored). Reports are small text files.
- QA agent only: throwaway mock stack allowed on `:8010` (backend mock) + `:3201` (second Next dev
  with `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8010`); kill both when done.

## Wave 1 — audit roles (one folder each)

| # | Folder | Expert lens |
|---|---|---|
| 01 | `wave1/01-product-ota` | Product management / BD OTA domain |
| 02 | `wave1/02-uiux` | UI/UX & visual design critique |
| 03 | `wave1/03-a11y` | Accessibility (WCAG 2.2 AA, axe + keyboard) |
| 04 | `wave1/04-frontend` | Frontend architecture / React / Next.js |
| 05 | `wave1/05-backend` | Backend architecture / FastAPI / tests |
| 06 | `wave1/06-security` | Cybersecurity / threat model |
| 07 | `wave1/07-qa` | QA strategy + exploratory bug hunt |
| 08 | `wave1/08-seo` | Technical SEO / structured data |
| 09 | `wave1/09-performance` | Web performance / Web Vitals |
| 10 | `wave1/10-devops` | DevOps / CI / DX / docs |

Each folder must contain `report.md` and `findings.json`:

```json
{
  "role": "05-backend",
  "findings": [
    {
      "id": "BE-01",
      "severity": "P0 | P1 | P2 | P3",
      "area": "e.g. resilience",
      "title": "short imperative title",
      "evidence": "file:line | URL | command output",
      "fix": "implementation-ready guidance",
      "effort": "S | M | L",
      "files": ["backend/app/..."]
    }
  ]
}
```

`report.md` sections: `0 Executive summary` · `1 What already works (evidence)` ·
`2 Findings (table: ID, severity, title, evidence, fix, effort)` · `3 Quick wins` ·
`4 Verification steps for the fixes` · `5 Open questions / risks`.

Severity ladder: **P0** ship-blocker / security / legal; **P1** major quality, UX, a11y, SEO or
reliability issue that should be fixed in this pass; **P2** valuable improvement; **P3** nice-to-have.
Prefer 8–15 sharp, evidenced findings over 40 vague ones. Final chat answer ≤ 250 words: report
path, top 5 findings (ID + severity + one line), what you could not check.

## Wave 2 — implementation (after synthesis)

The superbrain writes `all/PLAN.md` (prioritised items, owners, file-ownership map). Each
implementation agent works only in its assigned files, reads the relevant wave-1 reports, runs the
targeted checks (`typecheck`, `eslint`, `pytest`, targeted Playwright) and appends a short entry to
`wave2/CHANGELOG.md` (what changed, files, evidence, anything left). No `next build` while the dev
server is running; the superbrain runs integration gates.

## Wave 3 — cross-review (after integration)

Paired experts review each other's domains (security ↔ backend, a11y ↔ UI, QA ↔ frontend, SEO ↔
product, performance ↔ devops) against the shipped state, run the checks themselves and write
`wave3/<reviewer>/report.md` with only blocking / high-value findings. The superbrain applies
final fixes, re-verifies, updates docs and commits.

## Definition of "outstanding"

- Zero broken flows or unlabelled fake states; every state (loading, empty, error, disabled,
  offline, 429) designed and honest.
- WCAG 2.2 AA on the main journeys; keyboard-complete; motion-safe.
- Fast on a mid-range phone (lean client JS, fast LCP, near-zero CLS), clean console.
- Clean production build, automated tests (backend + frontend E2E) and CI that any contributor can
  run from the README.
- Metadata, robots/sitemap, structured data, OG cards and semantic HTML done properly for the pages
  that should be indexed; utility/auth pages correctly kept out.
- Security: hardened headers, rate limits, no PII leakage, dependency hygiene, no secrets.
- Visually unmistakably Uddol — and documented well enough for the client to hand over content and
  endpoints.
