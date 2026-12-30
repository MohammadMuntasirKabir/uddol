# 23 — Browser QA: verticals, content pages, mobile & accessibility basics

Date: 2026-12-31 · Read-only QA (no source edits, no server restarts)
Web: `http://127.0.0.1:3200` · API: `http://127.0.0.1:8000` (mock, rate limits off)

Tooling: local Chromium (`/usr/sbin/chromium`, headless, `--no-sandbox`) driven by `playwright-core`.
Viewports: desktop **1440×900**; mobile **390×844** (`isMobile`, `hasTouch`); plus a width sweep **360/390/430/500/600/640/768/900/1024/1280** for the search widget.
Screenshots: `docs/reverse-engineering/qa-shots/verticals/` (70 files: `d-*` desktop, `m-*` mobile, `flow-*` interaction states, `err-*` error panels, `a11y-*`).
Test dates were relative to today (+10…+13 days → 2027-01-10…2027-01-13); default widget dates were Jan 2027.

---

## 1. Executive summary

| # | Severity | Area | Finding | Status |
|---|----------|------|---------|--------|
| QA-01 | **High** | Mobile layout | Flights search widget's **Fare type** and **Preferred airline** controls are crushed/clipped at phone widths; `/flights` scrolls horizontally (84px at 390px, 114px at 360px, 44px at 430px). On `/` the spill is hidden by the hero's `overflow-hidden`. | **Fail** |
| QA-02 | **Medium** | SEO / routing | Unknown stay/holiday/visa detail IDs return **HTTP 200** with the not-found UI (soft 404); the generic unknown route correctly returns 404. | **Fail** |
| QA-03 | Low | Copy | Filter count grammar: “1 package **match** your filters” (`/holidays`), “1 visa service **match** your filters” (`/visa`). | Fail (minor) |
| QA-04 | Low | Content consistency | Home search tabs for Stays/Holidays/Visa still say “Coming soon” / “Peek at …” and the home section says these verticals “are on the bench”, although `/stays`, `/holidays`, `/umrah`, `/visa` are live sample previews. | Fail (minor) |
| QA-05 | Low | A11y / error UX | Error panel focus is inconsistent: `/stays` and `/offers` error cards are `role=alert` but do not receive focus; `/holidays`, `/umrah` and `/visa` panels do. | Fail (minor) |
| QA-06 | Low | A11y / tap target | Signup “Auto-generate” helper button is 36px tall at 390px (below the 44px recommendation). | Fail (minor) |

Everything else requested passed: all verticals load and function with sample data, forms validate and submit, filters/empty states work, error panels render and recover on “Try again”, there are **zero console/JS errors** across all pages and flows, **67/67 unique internal links and anchors resolve**, and structural a11y basics (skip link, focus visibility, single H1, heading order, labels, alt text, contrast) are clean. Full details in §3–§6.

---

## 2. How the scope was exercised

For each route: load with a fresh page, wait for network idle, wait ~0.6 s, capture a full-page screenshot, record `console.error`, `pageerror`, failed requests, HTTP ≥ 400, `scrollWidth - clientWidth`, links, images without `alt`, nameless buttons, unlabeled controls.

Interaction scripts (desktop 1440×900) covered:

- **Stays** — initial results; same-date validation; city/dates/guests search; URL sync; both filter chips; clear filters; price sort; open a card; switch room; unknown ID.
- **Holidays** — country filter; nights filter (empty combo); clear filters; open first card; itinerary/departures/inclusions; unknown ID.
- **Umrah** — listing, filters present, open first card.
- **Visa** — country + type filters; clear; open a detail page; empty submit; invalid submit; valid submit; receipt; send another; unknown ID.
- **Offers** — all six tabs; counts; sample/not-redeemable labels; URL sync; keyboard ArrowRight on tablist; error state by aborting `/api/content/offers` then “Try again”.
- **Help** — initial count; search; no-match; clear; category filter; accordion open/close via Enter.
- **FAQ** — question count and accordion toggle.
- **Content** — `/about`, `/contact`, `/terms`, `/privacy`, `/policies/cancellation`, `/flights` headings, section anchors, in-page links.
- **Error states** — Playwright request interception aborted `**/api/**` on `/stays`, `/holidays`, `/umrah`, `/visa`, then un-routed and clicked “Try again”; `/offers` aborted on tab switch.
- **Keyboard / a11y** — skip link as first Tab stop, Enter target, 12 consecutive Tab stops with computed outline; mobile menu via Enter/Escape.
- **Links** — every internal `href` collected from header, footer and page bodies of 17 routes was requested; every in-page anchor target was checked in the DOM.
- **Mobile** — 22 routes at 390×844 (including `/flights/search?...`, `/flights/book`, `/auth/login`, `/auth/signup`) checked for overflow and targets < 44px.

---

## 3. Defects

### QA-01 — High — Search widget controls crushed/clipped on phones; `/flights` scrolls horizontally

**Where:** `/flights` and `/` (same `SearchWidget`), widths ≤ ~430px.

**Steps to reproduce**
1. Set viewport to 390×844 (also 360×844, 430×844) and open `http://127.0.0.1:3200/flights`.
2. Look at the top-right of the search card: `Fare type` and `Preferred airline (optional)` sit on the same row as the One way / Round trip / Multi city group.
3. Read `document.documentElement.scrollWidth - document.documentElement.clientWidth`.

**Actual**
- `scrollWidth - clientWidth` on `/flights`: **114px @360**, **84px @390**, **44px @430**; 0 @500–1280.
- At 390: the fare/airline wrapper column is **36px wide** (6px @360, 76px @430); the two `<select>`s render at **58px wide** (76px @430) instead of filling the card; the label “Preferred airline (optional)” needs 157px and overhangs the card (`whitespace-nowrap`).
- On `/` the same squeeze occurs (selects 58px), but the hero `<section class="relative overflow-hidden">` clips the 84px spill: no page scroll, and the label/control is simply cut off at the card edge. Users cannot realistically read or operate these two filters on a phone.

**Expected:** the two selects stack full-width beneath the trip-type selector (or wrap to their own row) at `<640px`; no horizontal document overflow.

**Likely files**
- `src/components/search/search-widget.tsx` ~lines 508–576 (row `flex flex-wrap items-end gap-x-4 gap-y-3`; second group `flex min-w-0 flex-1 …` with children `basis-[132px]` / `basis-[188px]`). The `min-w-0 flex-1` group is sharing the row with the trip-type pills and collapsing to 36px instead of wrapping.
- `src/components/search/airline-preference.tsx` ~lines 50–56 (`whitespace-nowrap` label).
- `/` clipping: `src/app/(site)/page.tsx:60` (`overflow-hidden` on hero section).
- `/flights` has no such clip (`src/app/(site)/flights/page.tsx`), hence the page-level scroll.

**Evidence:** `m-home.png`, `m-flights.png`; width sweep in §6.

---

### QA-02 — Medium — Soft 404 (HTTP 200) for unknown stay / holiday / visa IDs

**Steps to reproduce**
```
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3200/stays/not-a-real-stay-qa
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3200/holidays/not-a-real-tour-qa
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3200/visa/not-a-real-visa-qa
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3200/definitely-not-a-real-page-qa
```

**Actual**
| URL | Status | Title | Body |
|-----|--------|-------|------|
| `/stays/not-a-real-stay-qa` | **200** | `Stay not found · Uddol` | global not-found UI (“This page never made it to the gate.”) |
| `/holidays/not-a-real-tour-qa` | **200** | `Package unavailable · Uddol` | global not-found UI |
| `/visa/not-a-real-visa-qa` | **200** | `Visa service unavailable · Uddol` | global not-found UI |
| `/definitely-not-a-real-page-qa` | 404 | `Page not found · Uddol` | global not-found UI |

`notFound()` is called and the correct UI renders, but the HTTP status is 200. Crawlers/uptime checks see a success; metadata titles differ per route instead of the 404 page title.

**Expected:** HTTP 404 for all four.

**Likely files / clue:** `src/app/(site)/stays/[id]/page.tsx:49`, `src/app/(site)/holidays/[id]/page.tsx:74`, `src/app/(site)/visa/[id]/page.tsx:67` call `notFound()` after an async fetch during render. The `(site)` segment has `src/app/(site)/loading.tsx`; a streaming loading boundary is the strong suspect for headers already being flushed before `notFound()` throws (hence 200). Route-level `generateMetadata()` also sets `Stay not found` / `Package unavailable` / `Visa service unavailable` before the throw.

**Evidence:** curl statuses above; Playwright navigations returned `status: 200` for the same three URLs.

---

### QA-03 — Low — Count-label grammar after filtering

**Steps**
1. `/holidays` → Country = **Thailand** → status reads **“1 package match your filters”**.
2. `/visa` → Destination = **Malaysia**, Visa type = **Business** → status reads **“1 visa service match your filters”**.

**Expected:** “1 package matches your filters” / “1 visa service matches your filters”.

**Files:** `src/components/verticals/trips/tour-explorer.tsx` ~126–128 (`${total} ${pluralize(total,"package")}${filtered ? " match your filters" : …}`); `src/components/verticals/trips/visa-explorer.tsx` ~129–131. The stays equivalent avoids this by using “Showing … of …” wording.

**Evidence:** flow logs; `flow-holidays-filtered.png`, `flow-visa-filtered.png`.

---

### QA-04 — Low — “Coming soon” / “on the bench” copy contradicts live vertical previews

**Steps**
1. Open `/`, click the **Stays**, **Holidays** or **Visa** tab in the hero search widget: panel shows eyebrow **“COMING SOON”**, body “Stays are being prepared and are not open…” and a CTA “Peek at Stays” linking to `/stays`.
2. Click through: `/stays`, `/holidays`, `/visa` are complete preview pages with search/filters, sample catalogues and detail pages.
3. Home “More ways to travel” section heading at `src/app/(site)/page.tsx:230`: “Stays, holidays, Umrah and visa files are on the bench.”

**Expected:** preview/“sample” wording consistent with the pages that exist (the kit elsewhere is careful to say “sample inventory for preview”).

**Files:** `src/components/search/search-widget.tsx:884–900` (`VerticalPanel`, hard-coded “Coming soon” + “Peek at …”); `src/app/(site)/page.tsx:230`.

**Evidence:** `flow-home-stays-tab.png`, `d-home.png`, `m-home.png`.

---

### QA-05 — Low — Error-panel focus behaviour is inconsistent

**Steps**
1. With request interception aborting `**/api/**`, load `/stays`: the error card (“Couldn’t load stays” / “The sample desk didn’t answer.”) appears with `role=alert` and a “Try again” button, but `document.activeElement` stays `<body>`.
2. Repeat on `/holidays`, `/umrah`, `/visa`: the equivalent `role=alert` panel is `tabIndex=-1` and receives focus.
3. On `/offers`, abort `/api/content/offers` and switch tabs: error card appears, focus is not moved.

All five recover after “Try again” once the API is reachable again.

**Expected:** one pattern — focus the error panel (or announce and focus the retry) on failure.

**Files:** `src/components/verticals/stays/stays-explorer.tsx` error block ~636–656 (no `tabIndex`/ref); `src/components/content/offers-board.tsx` ~277–297; contrast with `tour-explorer.tsx:359–385` and `visa-explorer.tsx:324–350` (both focusable + focus effect).

**Evidence:** `err-stays.png`, `err-holidays.png`, `err-umrah.png`, `err-visa.png`, `err-offers.png`; focus values in §5.

---

### QA-06 — Low — “Auto-generate” button 36px tall on mobile signup

**Steps:** 390×844 → `/auth/signup`; the “Auto-generate” password helper button measures **104.5 × 36px** (`h-9`).
**Expected:** ≥44px target on mobile (all other measured controls meet 44px; this passes WCAG 2.5.8 AA at 24px, so low).
**File:** `src/components/auth/signup-form.tsx:686` (`className="h-9 …"`).
**Note:** checkboxes (16px) and stay room radios (20px) are inside wrapping `<label>`s whose text/card is the click surface, so they were not counted as failures. Inline/footer text links are 17–19px high but separated by ≥10px and fall under the inline/spacing exceptions.

---

## 4. What passed (evidence-backed)

### 4.1 Routes — desktop 1440×900 and mobile 390×844

All 21 non-404 mobile routes and 18 non-404 desktop routes loaded 200 with **no console errors, no page errors, no failed app requests** beyond benign dev-mode `net::ERR_ABORTED` on the `/holidays`, `/umrah`, `/visa` facet double-fetch (React StrictMode abort; results load fine). The only console message anywhere was Chrome’s own “Failed to load resource: 404” on the real 404 document.

| Route | Desktop | Mobile 390 | Notes |
|---|---|---|---|
| `/` | Pass | Pass* | *QA-01 clipping of widget right-hand controls |
| `/stays`, `/stays/hotel-sagar-nirmal-bay` | Pass | Pass | full search flow below |
| `/holidays`, `/holidays/tour-sajek-valley-cloud` | Pass | Pass | |
| `/umrah`, `/holidays/umrah-economy-9n` | Pass | Pass | Umrah cards link to `/holidays/<id>` by design |
| `/visa`, `/visa/visa-sri-lanka-eta` | Pass | Pass | inquiry submit below |
| `/offers` | Pass | Pass | |
| `/help` | Pass | Pass | |
| `/faq` | Pass | Pass | |
| `/about` | Pass | Pass | |
| `/contact` | Pass | Pass | no form — status/placeholder page by design |
| `/terms`, `/privacy`, `/policies/cancellation` | Pass | Pass | all section anchors exist |
| `/flights` | Pass | **Fail** (QA-01 overflow) | |
| `/flights/search?from=DAC&to=CXB&…` | n/a | Pass | 10 flights, no overflow |
| `/flights/book` | n/a | Pass | auth gate (“Sign in to continue your booking”), no overflow |
| `/auth/login`, `/auth/signup` | n/a | Pass | no overflow; QA-06 small helper button |
| unknown route `/definitely-not-a-real-page-qa` | Pass (404) | Pass | skip link present on 404 page too |
| unknown stay/holiday/visa ID | **Fail** (QA-02) | — | 200 soft 404 |

Mobile width sweep of `/flights` search widget (`overflowX` / fare-select width): 360 → **114px / 58px**, 390 → **84px / 58px**, 430 → **44px / 76px**, 500 → 0 / 146px, 600 → 0 / 246px, 640 → 0 / 168px, 768 → 0 / 143px, 900+ → 0 / 168px.

### 4.2 Stays — PASS

- Initial: heading “Sample stays across Bangladesh”, status “14 sample stays · 1 night · 2 guests”, 14 cards, destination options `All destinations, Bandarban, Chattogram, Cox's Bazar, Dhaka, Kuakata, Sreemangal, Sylhet`, guests 1–8.
- Validation: check-out == check-in → inline alert **“Check-out must be after check-in.”**, focus moved to `checkOut`, `aria-invalid="true"` on check-out.
- Search: Cox's Bazar + 2027-01-10 → 2027-01-13 + 3 guests → heading “Stays in Cox's Bazar”, “4 sample stays · 3 nights · 3 guests”, URL replaced to `/stays?city=Cox%27s+Bazar&checkIn=2027-01-10&checkOut=2027-01-13&guests=3`.
- Filters: “Under ৳5,000 / night” → “Showing 3 of 4”; + “4.5+ guest rating” → “Showing 1 of 4”; Clear filters visible; sort Price low→high returns `[3600, 4200, 4900, 5600]`.
- Empty-filter state: `/stays?city=Bandarban` + Under ৳5,000 → “No stays match these filters.”, status “Showing 0 of 1 sample stay…”, Clear filters works.
- Detail: 3 room radios, room switch works (checked `[false,true,false]`), “Sleeps up to 2” warning for a 3-guest search, “Booking not connected” disabled, disclosures present. Unknown ID → QA-02.

### 4.3 Holidays — PASS (minor QA-03)

- Initial: “10 packages in the sample catalogue”, 10 cards; Country facets `Bangladesh, Bhutan, Malaysia, Maldives, Nepal, Sri Lanka, Thailand, Turkey`; Nights `2,3,4,5,6`.
- Thailand filter → 1 card (Thailand: Bangkok & Pattaya Highlights); + 2 nights → empty panel “No sample packages for these filters.” with Clear filters; clear → 10 cards, both selects reset.
- Detail (`/holidays/tour-sajek-valley-cloud`): Itinerary 3 items, departures 3 (`Fri 8 Jan 2027 ৳12,500`, `Fri 5 Feb 2027 ৳13,200`, `Fri 5 Mar 2027 ৳13,800`), What's included / Not included, disabled “Enquire about this trip” + note “Enquiry submission is not connected yet.”, Contact the team link. Unknown ID → QA-02.
- API down → error panel, “Try again” recovers 10 cards.

### 4.4 Umrah — PASS

- 4 cards (Economy 9n, Family 7n, Premium 6n, Ramadan 10n), country facet only `Saudi Arabia`, prices/ratings/tags correct, cards link to `/holidays/umrah-*`.
- Detail: itinerary 10 items for 9n Economy, 3 departures. API-down error panel recovers 4 cards.

### 4.5 Visa — PASS

- Initial: 10 services; countries 8; types `Business, Tourist, Umrah`.
- Country = Malaysia → 2 services; + type Business → 1 (“Malaysia Business eVisa”); clear → 10. Filters do **not** sync to the URL (stays do, offers/visa don't — not documented as required; noted only).
- Detail (`/visa/visa-sri-lanka-eta`): Requirements 4 items, Documents to prepare, Steps 5, inquiry heading “Request this visa”, form present.
- Empty submit: summary `role=alert` receives focus; 4 errors (name, email, mobile, consent); those four fields get `aria-invalid=true`; mobile/consent `aria-describedby` includes error + hint ids.
- Invalid submit: email/mobile/travellers/consent errors with correct `aria-describedby` wiring (`visa-inquiry-email-error`, `…mobile-error …mobile-hint`, `…travellers-error`, `…consent-error …consent-hint`).
- Valid submit: receipt shown, **Reference VINQ-20261230-0001**, `role=status` focused, mock-receipt disclosure, “Send another inquiry” restores the empty form and focuses `#visa-inquiry-name`.
- Unknown ID → QA-02; API-down panel recovers 10 services.

### 4.6 Offers — PASS

- 10 offers, 6 tabs: All 10, Flights 4, Stays 2, Holidays 1, Visa 1, Banking 2. Every card carries `SAMPLE` + “Not redeemable” (10/10) and promo-code labels render.
- Tab click updates URL (`?type=flight|hotel|tour|visa|bank`, removed for All), `aria-selected`/`tabindex` roving correct, ArrowRight moves focus and selection to Flights.
- Error state on tab switch with API aborted: “Couldn’t load the offer board.” + “Try again” → recovers 4 Flights cards.

### 4.7 Help — PASS

- 20 articles, 6 categories with counts (Booking 5, Payments 4, Changes & refunds 3, Baggage 2, Visa 2, Account 4).
- Search “baggage” → “Showing 4 of 20 articles for ‘baggage’”; nonsense → 0 + “No article matches that search.”; Clear filters restores.
- Category filter works (e.g. 3 articles in Changes & refunds).
- Accordion: buttons have `aria-expanded`, `aria-controls`; panel `role=region`, `aria-labelledby`, `hidden` toggles; Enter opens/closes, focus stays on the trigger.

### 4.8 FAQ — PASS

20 accordion questions under six H2 sections (Booking, Payments, Changes & refunds, Baggage, Visa, Account); first accordion toggles with correct `aria-expanded`/panel visibility.

### 4.9 Content pages — PASS

- `/about` — H1 “We are building a calmer way to travel.”, 2 sections, 2.5k chars, 3 links.
- `/contact` — placeholder/status page (no form by design), 4 H2s, links to /help, /faq, /auth/signup.
- `/terms` — 17 H2 sections, in-page nav ids `about…contact` all resolve.
- `/privacy` — 15 H2 sections, anchors resolve.
- `/policies/cancellation` — 12 H2 sections, anchors resolve.
- `/flights` — H1, search widget, 4 route cards linking to `/flights/search?...`, help/cancellation CTAs.

### 4.10 Home search flow — PASS (desktop)

Default widget → set depart/return, “Search flights” → `/flights/search?from=DAC&to=CXB&depart=2027-01-14&tripType=round_trip&return=2027-01-19&adults=1&children=0&infants=0&cabin=economy`, H1 “Dhaka → Cox's Bazar”, results render (“10 of 10 flights”).

### 4.11 Error states — PASS with QA-05 caveat

| Route | Panel text | Role / recovery |
|---|---|---|
| `/stays` | “Couldn’t load stays” / “The sample desk didn’t answer.” | `role=alert`, Try again → 14 cards; focus **not** moved |
| `/holidays` | “Couldn’t load packages” / “The sample catalogue didn’t answer.” | `role=alert`, focused; Try again → 10 cards |
| `/umrah` | same | `role=alert`, focused; Try again → 4 cards |
| `/visa` | “Couldn’t load visa services” | `role=alert`, focused; Try again → 10 services |
| `/offers` (form switch) | “We couldn’t load the offer board.” | `role=alert`, Try again → 4 cards; focus not moved |

---

## 5. Accessibility, focus, keyboard

- **Skip link:** first Tab on `/` focuses “Skip to main content” — visible 179×44 fixed pill at (12,12), 2px `#9c5a12` outline; Enter navigates to `#main`, which receives focus and sits 70px below the sticky header. The 404 page also ships a skip link. Pass.
- **Focus visibility:** 12 consecutive Tab stops sampled after the skip link (search tabs, trip pills, selects, date inputs, swap, etc.) all rendered a 2px solid outline. Pass. (Computed ring colour is the element's current text colour rather than the brand focus token; still visible, noted as observation.)
- **Focus order:** skip link → header → search widget → page content; no focus traps found. Mobile menu toggle: Enter opens, Escape closes and returns focus to the toggle (`aria-expanded` true→false). Pass.
- **Landmarks/headings:** every tested route has exactly one `H1`, no skipped heading levels, no duplicate `id`s, `lang="en"`. 0 images without `alt` (no `<img>` on these pages), 0 buttons without an accessible name, 0 empty links, 0 unlabeled visible form controls. Pass.
- **Contrast (token math):** ink-soft/paper 7.01, ink-mute/paper 4.91, ink-mute/paper-soft 5.21, clay/paper 5.25, clay/paper-soft 5.58, marigold-deep/paper 4.76, paper/70 on ink ≈7.85, marigold on ink 6.86 — all ≥ 4.5:1. Pass.
- **Tap targets at 390px:** tighter than 44px only for “Auto-generate” (36px, QA-06), inline text links and footer links (17–19px high, spacing ≥10px), and checkboxes/radios that sit inside wrapping labels. Primary controls measured: menu 44×44, search tabs 44, trip pills 44, quick routes 44, nearby-fare tiles 60, inputs/search 48, mobile menu links 53. Pass apart from QA-06.

---

## 6. Console errors, broken links, request notes

- **Console / page errors:** zero app errors on all desktop and mobile routes and all interaction flows. Chrome logs the expected `Failed to load resource: 404` only for the intentional 404 URL. No hydration warnings, no unhandled rejections.
- **Dev-mode aborts:** `/holidays`, `/umrah`, `/visa` emit `net::ERR_ABORTED` for the first facet/list `fetch` pair on load (React StrictMode double-effect cancels the first request). Results still render; not counted as a defect, but worth knowing when reading network logs in dev.
- **Broken links:** 67 unique internal URLs and in-page anchors extracted from header/footer + page bodies of `/`, stays, stay detail, holidays, holiday detail, umrah, visa, visa detail, offers, help, faq, about, contact, terms, privacy, cancellation, flights — **all returned 200**; every `#anchor` (`#main`, `#search-ticket`, `#inquiry`, `#tour-enquiry-note`, legal section ids) resolved in the DOM. No external `<a>` links exist; contact email/phone are intentionally plain text (`hello@uddol.example`, `+880 1XXX-XXXXXX`).
- **API hosts:** client fetches go to `http://localhost:8000` from the 127.0.0.1 origin; CORS is working in Chromium for all tested endpoints.
- **Content checks:** `/help` and `/faq` both expose the same 20 questions; FAQ groups them under six H2s while Help groups by the same six categories — consistent.

---

## 7. Gaps / not tested

- No automated axe-core/WCAG engine run; a11y results are targeted manual/scripted heuristics (skip link, focus, structure, contrast math, labels, target sizes).
- Detail-page **server-rendered** failure states (API down while SSR) were not exercised because stopping the API is out of scope; only client-fetch error panels were simulated via request interception. Unknown-ID 404 paths were exercised.
- Auth, booking and results flows were smoke-checked for mobile layout/console only (the full functional suites are covered in other reports); no account was created or signed in.
- Chromium-only; no WebKit/Firefox or real-device pass. No pixel-diff/visual-regression baseline.
- Performance (LCP/CLS), print styles, reduced-motion and colour-scheme (dark mode is not offered) not assessed.

---

## 8. Screenshot index (`docs/reverse-engineering/qa-shots/verticals/`)

Desktop 1440×900 (`d-name.png`): home, stays, stay-detail, holidays, holiday-detail, umrah, umrah-detail, visa, visa-detail, offers, help, faq, about, contact, terms, privacy, cancellation, flights, not-found.

Mobile 390×844 (`m-name.png`): same set for home (+ `m-home-menu-open`), stays, stay-detail, holidays, holiday-detail, umrah, visa, visa-detail, offers, help, faq, about, contact, terms, privacy, cancellation, flights, search-results, book, login, signup, not-found.

Interaction/evidence: `flow-stays-initial|searched|filtered|empty-filters`, `flow-stay-detail`, `flow-holidays-initial|filtered|empty`, `flow-holiday-detail`, `flow-umrah-initial`, `flow-visa-initial|filtered|detail|inquiry-errors|inquiry-receipt`, `flow-offers-initial|tab`, `flow-help-initial|empty|accordion`, `flow-faq`, `flow-home-stays-tab`, `err-stays|holidays|umrah|visa|offers`, `a11y-skip-link-focused`.

---

## 9. Suggested fix order

1. **QA-01** — search widget: let the fare/airline group take a full row below `sm` (e.g. `basis-full`/`w-full` on its container under `sm`, drop `whitespace-nowrap`, keep `sm:flex-1`), then re-run the 360/390/430 width sweep. This one blocks core search controls on phones.
2. **QA-02** — return a real 404 for unknown dynamic IDs (investigate the `(site)/loading.tsx` streaming boundary vs. `notFound()`; align metadata titles with the 404 page).
3. **QA-03/04** — copy fixes (singular “matches”; replace “Coming soon/on the bench” with preview/sample wording once verticals are live previews).
4. **QA-05/06** — make error panels focusable/consistent and bump the Auto-generate button to 44px.
