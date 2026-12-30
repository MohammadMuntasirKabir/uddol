# W3-06 — Product honesty, positioning & content cross-review (wave 3)

**Role:** `product-honesty-review` (product manager + copy editor for a BD OTA) · **Date:** 2026-12-30
**Target:** production build at `http://localhost:3200` (HEAD `d031037`, `NEXT_PUBLIC_SITE_URL` unset → intentionally `noindex`), FastAPI live mode at `http://127.0.0.1:8000` (`loginAvailable:false`, `resetAvailable:false`).
**Read-only:** no source/config/doc edits outside this folder; no commits; no server restarts/rebuilds. Probes + screenshots in `docs/audit/scratch/wave3-product-content/` (`walk.cjs` → `walk.json`, `interact.cjs` → `interactions.json`, `edges.cjs` → `edges.json`, `ssr.cjs`, `mobile.cjs` → `mobile-filters.json`, `price_sweep.cjs`, `home-390.jpg`, `signup-390.jpg`).

---

## 0. Executive summary

**9 findings: 1 P0, 2 P1, 5 P2, 1 P3** (all in `findings.json`). No confirmed regressions; the wave-2 honesty sweep is largely real: every surface that shows a price is labelled sample (home chip + note above the widget, "sample from" on destination cards, results banner + per-card `SAMPLE` chips, book banner + footer note, offers "Sample — not redeemable", FAQ "Are the fares on this site real?"), `seats left` is gone from API and UI, refundable families exist on every route/date and the refundable filter works, fare breakdowns reconcile, login/forgot are honestly disabled in live mode, and signup consent now names draft Terms/Privacy.

**Still open / new:** (1) **PH-01 (P0)** live signup still collects NID/passport/licences under placeholder Terms/Privacy — the wave-2 consent line + draft labels shipped, but the P0 acceptance (minimum privacy notice **or** gate the live form) is not met; `/privacy` still says controller/retention are pending. (2) **PH-02 (P1, NEW)** clicking any home destination card lands on a validation error ("Pick a departure date.") because the link omits `depart`. (3) **PH-03 (P1, REMAINING PROD-06)** `/contact` tells visitors "Email is the way to reach the team today" with `hello@uddol.example`, and FAQ/about/legal all funnel there — the only support path is a placeholder.

**Top must-fix:** **PH-01** — gate live registration or publish a minimum privacy notice (controller, categories incl. NID/passport, recipient "booking partner", retention, rights contact). Immediately after: **PH-02** home destination links and **PH-03** support wording.

**Counts:** P0 1 · P1 2 · P2 5 · P3 1 · total 9.

---

## 1. Verified FIXED from wave 1 / wave 2 (runtime evidence)

| Prior finding | Status | Evidence (production build, 1440×900 + 390×844) |
|---|---|---|
| PROD-01 licence/accreditation claim | FIXED (residual PH-04) | `grep -ri 'licensed\|accredited' src` → 0; home trust points are process promises ("The full fare, up front" / "Fare rules in plain words" / "Straight about what's live"); `proofs` slot renders only when populated. Residual "Airline partners" heading → PH-04. |
| PROD-02 legal under live PII | **REMAINING → PH-01 (P0)** | Consent line verified (`signup-form.tsx:1092-1105`: "draft Terms", "draft Privacy Policy", sharing with booking partner, "working drafts"). `/privacy` still "Placeholder draft · final legal text pending"; categories/purpose/retention/contact still "pending". Live `/api/auth/register` still called with NID/passport. |
| PROD-03 consumer positioning | FIXED in page bodies (residual PH-06) | Header + mobile menu CTA "Agency sign-up"; hero blurb "built for travel agencies"; audience line "Agency registration is open today…"; Stays/Holidays/Visa carry `Soon` chips; signup H1 "Open your Uddol desk." + "Register your travel agency"; Individual tab shows "Coming soon". Residual consumer copy in `<title>`/meta and auth sidebar → PH-06. |
| PROD-04 dead-end signup/login | FIXED (residual PH-07) | `/auth/login`: notice "Online sign-in isn't open yet." + `#login-email`/`#login-password` disabled + submit disabled (no POST possible). `/auth/forgot-password` disabled with "Password reset isn't open yet." Signup done step links "Back to home" (no "Go to sign in" when `loginAvailable:false`). Residual `/account` CTA → PH-07. |
| PROD-05 sample-fare labelling | FIXED | Home: "SAMPLE FARES" chip + "Illustrative sample inventory — nothing is bookable or charged yet." above widget at y≈298 (390×844), widget helper "Sample inventory — taxes and fees included."; destination cards "sample from ৳…". Results (390): banner text before Filters, 10/10 cards have `SAMPLE` chip; book: "Sample fare for this preview build — not a ticket and not charged." + "Online booking isn't connected yet" banner; FAQ entry "Are the fares on this site real?" answers No. |
| PROD-06 support / tel link | **PARTIAL → PH-03 (P1)** | No `tel:`/`mailto:` anywhere (DOM sweep all 18 routes, both viewports); phone rendered as plain text with "The phone line is not connected yet"; account "Talk to support" wording removed. Remaining: contact lead/email note still sells email; FAQ/about/legal still route "Talk to us". |
| PROD-07 fare breakdown | FIXED | 2 adults + 1 child DAC→CXB: card aria-label "Select VQ 265, 06:36–09:41, ৳ 13,010 total for 2 adults, 1 child"; `/flights/book` summary itemises "Adults × 2 ৳4,730 each ৳9,460 / Children × 1 ৳3,550 / Total payable ৳13,010" (sums match). |
| PROD-08 fare families / refundable | FIXED within accepted scope | API: all four families (`Saver, Smart, Flex, Premium Flex`) reachable; refundable present on 4 routes × 3 dates (2–5 per result set); `refundable=1` filter → "Showing 5 of 10 flights · 1 filter" (checked box restored from URL). Per-flight family selector still accepted-backlog. |
| PROD-12 fabricated scarcity | FIXED | No `seatsLeft` in API payloads (`hasSeatsLeft:false`), no "seats left" text on results/book/cards (grep + DOM). |
| PROD-13 validation | FIXED (residual PH-09 P3) | Past date → "Let's fix that search. Pick a departure date from today onwards."; multi_city → "Multi-city search is not connected yet."; return<depart → "The return date must be on or after departure."; adults=0 → "Adults must be between 1 and 9."; DAC→DAC → "Departure and destination need to be different airports."; ZZZ → "Unknown airport code…" with Edit search / Start over. H1 still "ZZZ → CXB" → PH-09. |
| PROD-14 offers honesty | FIXED | `/offers`: 3 cards "SAMPLE OFFER" + "Sample — not redeemable"; lead "sample rewards only, marked as not redeemable, and no code can be used at checkout."; codes FIRSTLIFT/WEEKENDER/STEADY and "Use it" absent (DOM). Home section links to `/offers`; CTA "Search flights" → `/#search-ticket`. |
| PROD-15 provider names/internal notes | FIXED | `grep -ri 'flybooking\|farhantrip\|content pack\|final wording\|endpoint' src` → no user-facing hits (only source comments in `src/content/seo.ts:1`, `home.ts:1`, `site.ts:1`); rendered auth/FAQ/home contain "booking partner" only. |
| PROD-09 fare-per-date strip | REMAINING (accepted for now) | Not implemented (accepted in PLAN "Accepted for now"). |
| PROD-10 filters/sort URL; recent searches | PARTIAL | Sort/filter URL sync verified at runtime (`&sort=fastest`, `&refundable=1` restore state/order). Recent searches not built (dropped from PLAN WS5 scope). |

Other wave-2 items checked: Stays/Holidays/Visa widget tabs open an honest "COMING SOON" panel + "Peek at Stays" link; Multi city tagged "Soon" with inline note; legal-page footers mark placeholder text; 404 has two working CTAs; no horizontal overflow on any route at 390 (0 px); no console errors except the intentional 404 resource error.

---

## 2. Findings (see `findings.json` for full evidence/fix)

| ID | Sev | Label | Title | Key evidence | Fix (short) |
|---|---|---|---|---|---|
| PH-01 | **P0** | REMAINING PROD-02 | Live NID/passport signup on placeholder Terms & Privacy | `/privacy` "final text pending"; controller/retention pending; live `/api/auth/register` receives NID/passport (`signup-form.tsx:945,958`); consent line verified (`:1092-1105`) | Gate live registration via meta flag **or** publish minimum privacy notice (controller, categories, purpose, recipient, retention, rights) |
| PH-02 | **P1** | NEW | Home destination cards dead-end on "Pick a departure date." | `page.tsx:158` links lack `depart`; click → `h1 "Search flights"` + alert "Let's fix that search. Pick a departure date." 0 cards; cards advertise "sample from ৳…" | Default missing `depart` to `today+14` + redirect in search server page (or add client-computed date to card hrefs) |
| PH-03 | **P1** | REMAINING PROD-06 | Contact sells an email channel that is a placeholder | `/contact` lead "Email is the way to reach the team today." + "hello@uddol.example — Best for bookings…" vs bottom placeholder note; FAQ "Still stuck? Talk to us", about "Get in touch", legal "Questions? Contact us"; `seo.ts:35` promises hours | Rewrite contact lead/emailNote to say support isn't connected; relabel FAQ/legal links; drop hours from meta description |
| PH-04 | P2 | REMAINING PROD-01 | "Airline partners" heading claims 20 carrier partnerships | Home "AIRLINE PARTNERS" + "Familiar tails, one search." over real airline list; qualifier "Sample carrier list…"; hard-coded `page.tsx:241` | Eyebrow → "Sample carriers"; move copy to `src/content/home.ts` |
| PH-05 | P2 | REMAINING PROD-11 | Home "sample from" prices drift; DXB below real minimum | 2027-01-13 API minima 4,720 / 4,520 / 32,990 / 54,880 vs cards 4,690 / 4,480 / 34,350 / **53,050**; 40-day sweep no match for CXB/BKK/DXB | Derive from generator for a fixed date + consistency test; immediate DXB ≥ 54,880 |
| PH-06 | P2 | REMAINING PROD-03 | Consumer positioning in metadata + auth copy | `<title>` "Uddol — flights, stays and visas from Bangladesh"; about desc "book flights, stays, holidays and visas"; auth sidebar "One account for flights, stays and the paperwork in between."; login CTA "Create an account" | Agency-first titles/descriptions; sidebar "The agency desk, one sign-in."; login CTA "Register an agency" |
| PH-07 | P2 | REMAINING PROD-04 | `/account` leads with "Sign in" while login unavailable | Signed-out `/account` primary "Sign in" → `/auth/login` says "Online sign-in isn't open yet."; no meta fetch; `"traveller"` fallback at `account-view.tsx:57` | Read `/api/meta`; show notice; make "Register an agency" primary; fallback "agency" |
| PH-08 | P2 | NEW | Booking accepts typed PII ("For the e-ticket") though nothing submits | `#book-first/last/email/phone` enabled `disabled:false`, `placeholder="For the e-ticket"`; only disabled "Continue to payment"; form `preventDefault` | Disable/read-only inputs + description, or read-only panel; remove e-ticket placeholder; "Total (sample)" |
| PH-09 | P3 | REMAINING PROD-13 | Invalid code still shows H1 "ZZZ → CXB" | `?from=ZZZ…`: H1 "ZZZ → CXB" despite good "Unknown airport code" alert | Neutral H1 "Search flights" / "Unknown airport" |

---

## 3. New issues (not in wave-1 findings)

- **PH-02 (P1):** home "Where to next" destination cards → `/flights/search` without `depart` → validation error state instead of fares. Confirmed desktop + mobile; affects all four cards. Likely introduced when WS5 made `/flights/search` validate server-side while the cards kept the wave-1 href shape.
- **PH-08 (P2):** `/flights/book` lead-passenger form still accepts typed name/email/mobile under a "For the e-ticket" placeholder although the submit is disabled and nothing is sent — an enabled-looking PII form on a dead step.

No confirmed regressions: the wave-1 claims audited (prices labelled, seats removed, refundable filter, login gates, offers, provider names) are better than the wave-1 baseline. The home price drift (PH-05) is classified REMAINING because the wave notes already flagged that alignment can drift.

## 4. Must-fix list (in order)

1. **PH-01 (P0)** — Gate live agency registration (`meta` flag → paused state, no POST) **or** ship a minimum privacy notice + retention/rights contact in `/privacy` and `/terms`. Do not keep live NID/passport collection behind "pending".
2. **PH-02 (P1)** — Make home destination cards land on results: default `depart` (today+14) + redirect in `/flights/search` server page, or add `depart` to the card href.
3. **PH-03 (P1)** — Stop claiming a working support email until it exists; rewrite contact lead/email note, FAQ "Talk to us", legal "Contact us", and remove the hours clause from the contact meta description.
4. **PH-05 (P2)** — Fix the four "sample from" figures (at minimum DXB ৳53,050 → ≥৳54,880) and derive them or test them against the API.
5. **PH-04 / PH-06 / PH-07 / PH-08 (P2)** — copy/metadata sweep + account meta gate + disable booking inputs. PH-09 (P3) when touching results headings.

## 5. How this was verified / limits

- Read every listed route at 1440×900 and 390×844 with Playwright (Chromium at `/usr/sbin/chromium`; scripts in scratch), captured `innerText`, titles, headings, alerts, disabled controls, anchors and console errors (`walk.json`, `edges.json`, `interactions.json`, `mobile-filters.json`).
- API checked directly on `:8000` (`GET /api/flights/search`, `/api/meta`, 4 routes × 3 dates + 40-day price sweep for the four home destinations). No POST to `/api/auth/register` or `/api/auth/verify-otp` was made (per brief); live signup behaviour after OTP, provider email content and the live login/reset endpoints were not exercised — findings about them rely on source reading + `/api/meta` + wave-2 notes.
- Vision was not used (DOM/text probes only, per shared-RAM guidance). Screen-reader/AT behaviour and visual pixel checks belong to W3 a11y/ui roles.
- Screenshots saved: `docs/audit/scratch/wave3-product-content/home-390.jpg`, `signup-390.jpg` (JPEG, low quality).

## 6. Open questions / risks for the superbrain

1. **Legal decision (PH-01):** the client must choose gate-vs-notice before any public traffic; the current preview is `noindex` but live signup is reachable and calls the real provider.
2. **Support reality (PH-03):** if a staffed inbox exists, set `site.contact.emailHref` and keep the "Email is the way…" copy only then; otherwise the honest state is "support not connected".
3. **Home prices (PH-05):** the destination numbers are static content while the generator is date-dependent — decide whether to derive at request/build time (preferred) or drop numbers.
4. **Agency positioning (PH-06):** meta titles/descriptions are the only remaining consumer-wide claims; they were likely left from WS7 SEO copy and now contradict the agency-first home body. Fix before indexing is turned on.
5. **Recent searches (PROD-10 second half)** remain unbuilt; not material to honesty, noted so it is not mistaken for shipped.
