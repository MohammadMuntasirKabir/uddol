# Wave 3 · 04 · UI/UX & visual design cross-review

**Reviewer:** W3-04 `uiux-review` (senior product designer) · **Date:** 2026-12-30
**Surface reviewed:** integrated production build at `http://localhost:3200` (HEAD `d031037`, `next start`), live FastAPI at `:8000` (meta `loginAvailable:false`, `resetAvailable:false`).
**Viewports:** 1440×900, 768×1024, 390×844 (+ 375×667 / 360×640 fold checks). **Screenshots + probe JSON:** `docs/audit/scratch/wave3-uiux/` (76 JPEGs; `desktop.json`, `mobile.json`, `misc.json`, `verify.json`, `fold.json`).
**Deliverable:** this report + `findings.json` (12 findings: **3 × P1, 7 × P2, 2 × P3**; 3 NEW, 1 REGRESSION, 8 REMAINING). Read-only; no source edits, no server changes.

## 0 Executive summary

Wave 2 fixed most of the wave-1 P1 cluster and the core shell is in good shape: the auth panel is now a proper sticky 900px split, travellers open as a usable bottom sheet, forgot/login availability gating works, the results skeleton matches desktop card geometry, booking has near-zero CLS (0.0004), the mobile filter sheet has a count + "Show N flights" and a single FilterPanel, and no sampled route overflows horizontally at 320/360/390/768/1440.

Three P1s remain or were introduced:

1. **The search editor never closes after submit** (`UIX-02`, NEW). Editing a search leaves a 479px form open above the results; on mobile the loading status sits at y=796 and the first skeleton at y=827 in an 844px viewport, and the first result lands 499px lower than on the default view. On a 667px phone the user gets no visible feedback at all.
2. **The native date field still shows raw `mm/dd/yyyy`** (`UIX-01`, REMAINING). The formatted caption was added, but the input text itself still reads `01/13/2027` / `03/12/2027` — the wave-1 UI-05 requirement was to hide it.
3. **A contrast regression from the token pass** (`UIX-03`): `text-marigold-deep` was placed on `bg-ink` eyebrows (3.11:1 at 11px) on home Offers and the auth aside. The token team's own table records 3.11:1 on ink; it is only valid for 3:1 focus rings, not text.

P2s are mainly "last mile" items left from wave 1: alpha-text contrast (footer 4.02 / CTA band 3.18 / wordmark Bengali 3.67), airline badge contrast (2.95–4.49 strip, 4.23 card), mobile skeleton height (231 vs 260px), mobile fold (CTA bottom 840 @844; 942 @375×667), type scale (21 sizes on home), FAQ/Terms 89–99 chars/line, mixed pill/12px primary radii, and results-card genericness.

**Verdict:** strong, cohesive "paper & ink" identity on home/auth/static pages; the results list still carries a conventional OTA skeleton and the edit-search state is the one real flow bug. Fix the three P1s + the P2 contrast/fold cluster and this reads as shipped.

## 1 Verified as FIXED from wave 1/2 (runtime evidence)

| Wave-1 item | Status now | Evidence |
|---|---|---|
| UI-01 forgot-password gating | **Fixed** | `/auth/forgot-password` shows "Password reset isn't open yet", submit disabled; `/auth/login` shows "Online sign-in isn't open yet" + `aria-describedby=login-unavailable`, submit disabled (desktop + mobile); mocked `/api/meta` `loginAvailable:true` re-enables login and removes notice (`misc` probe) |
| UI-02 dev copy in error state | **Fixed** | Mocked 500 on results renders "We couldn't load flights just now. Our search desk hit a snag… Reference: W3-MOCK-500" + Try again; no host/port/FastAPI tokens (`results-error-500-m.jpg`) |
| UI-03 travellers off-screen | **Fixed** | 390×844 sheet `{x:0,y:413,w:390,h:431}`, `aria-modal=true`, body scroll locked, focus moved in, all controls 44px; desktop anchored popover `{x:770,y:288,w:320,h:416}` flips above trigger and stays in viewport |
| UI-04 skeleton visibility/geometry | **Mostly fixed** | `.skeleton` bg `rgb(207,193,168)` on paper-soft = 1.66:1, `uddol-shimmer` 1.6s, 10 rows, `aria-busy=true` + "Searching flights…" text; desktop 144 vs 146px loaded; **mobile 231 vs 260px still open (UIX-06)** |
| UI-05 date ambiguity | **Partial** | Label/caption now "Departure" + "Wed, 13 Jan 2027"; native input still shows `01/13/2027` (**UIX-01**) |
| UI-06 contrast tokens | **Partial** | Core tokens verified (ink-mute 4.91/5.21, clay 5.25, marigold-deep 4.76 on paper, placeholders AA, line-strong 3.82); residual failures in UIX-03/04/05 |
| UI-07 mobile fold | **Partial** | 390 CTA bottom moved 937→840 (4px margin); still 942 @375×667, 939 @360×640 (**UIX-07**) |
| UI-08 type scale / line length | **Open** | 21 type sizes on home; FAQ 94–95 & Terms 89–99 chars/line (**UIX-08**) |
| UI-10 mobile filters | **Fixed** | Single `#filters-panel` instance (0 duplicates), bottom sheet `{y:152,h:692}` scrollable, "Show 10 flights" sticky at y=768, focus into panel, Escape restores |
| UI-11 touch targets | **Mostly fixed** | Trip pills/tabs/quick routes/steppers/Select/Filters/sort ≥44 at 390; residuals: Auto-generate 36px, footer inline links 19px (**UIX-10**, report) |
| UI-12 unavailable actions | **Fixed** | Multi city has "Soon" + selected note; offers cards "Sample — not redeemable" with no "Use it"; results SAMPLE banner; book reason beneath disabled CTA (`aria-describedby=booking-unavailable`) |
| UI-13 jargon copy | **Fixed** | Book H1 "Review your trip."; no provider/endpoint/FastAPI strings on customer surfaces; auth copy plain |
| UI-14 signup aside stretch | **Fixed** | Aside `position:sticky; top:0; height:900`; children y=56…844 at 1440; stays y=0 after scrolling form (form 1676px) (`signup-d-top.jpg`, `signup-d-bottom.jpg`) |
| UI-15 auth error states | **Fixed (spot-checked)** | Error summary component present, field-level `aria-invalid`/`aria-describedby` wired; live login fields disabled in live mode |
| wave-1 quick win: password gen overlap | **Fixed** | Input padding-right 172px, content edge x=850 vs buttons x=861 (11px clear); placeholder "8+ characters" fits |
| wave-2 booking CLS | **Fixed** | Layout-shift probe on `/flights/book` with selection in sessionStorage: total **0.0004** (one 0.0004 shift) |

Also verified: 768×1024 switches to hamburger nav (desktop nav `display:none`, toggle `flex`), results single-column 704px, signup aside hidden, no overflow; `/`, `/offers`, `/stays`, `/faq`, `/about`, `/contact`, `/terms`, `/flights/search`, `/flights/book`, `/auth/*`, 404 all `scrollWidth == clientWidth` at 390/768/1440; 404 title "Page not found · Uddol"; mobile menu 7 items 53px rows, Escape closes; combobox listbox in viewport (mobile y=595 h=73, desktop y=793 h=73) and resolves "Cox".

## 2 Findings

Labels: **NEW** = introduced after wave 1; **REGRESSION** = previously passing behaviour broken by wave 2; **REMAINING** = wave-1 item not fully resolved. Full detail in `findings.json`.

| ID | Sev | Label | Title | Evidence (measured) | Fix (short) |
|---|---|---|---|---|---|
| UIX-01 | P1 | REMAINING | Date field still shows raw mm/dd/yyyy | Input `01/13/2027` vs caption "Wed, 13 Jan 2027" (`home-d-fold.jpg`, `home-m-fold.jpg`); results `03/12/2027` (`results-empty-d.jpg`); `search-widget.tsx:333-352` | Overlay formatted date, hide native input text (transparent + span / showPicker button) |
| UIX-02 | P1 | NEW | Edit-search form stays open above results after submit | 390×844: `#search-editor` 479px still mounted; loading status y=796, skeleton y=827 (vh 844); first card y=1121 vs 622 (+499px) after load; `flight-results.tsx:345,536-551`; zero-results desktop shows full form above results | Close editor on successful submit (`useEffect` on `apiQuery` or `onSubmitted`), scroll/focus results |
| UIX-03 | P1 | REGRESSION | `text-marigold-deep` on ink = 3.11:1 at 11px | Home `section.bg-ink p.eyebrow` "Offers" 3.11:1 (`page.tsx:195`); auth aside eyebrow+bn 3.11:1 (`auth/layout.tsx:50-54`); needs 4.5; marigold #E8922E on ink = 6.86:1 | Use `text-marigold` (or paper/soft) on ink; keep marigold-deep for paper only |
| UIX-04 | P2 | REMAINING | Alpha-text contrast residuals | Footer eyebrow `text-paper/45` **4.02:1** @11px (`site-footer.tsx:29,49`); CTA-band eyebrow `text-ink/60` on marigold **3.18:1** @11px (`page.tsx:263`); wordmark bn `opacity-55` **3.67:1** @13px (`wordmark.tsx:27`) | Solid tokens: paper/70, ink/85, full-opacity ink-soft; deliberate bn lockup |
| UIX-05 | P2 | REMAINING | Airline badge text fails AA | Strip white on VQ 2.95, SQ 3.25, GF 3.14, AI 4.49 @11px (`airline-strip.tsx:69`); card helper floors at 4.23 for 2A #0B7FAB (`flight-card.tsx:25-33`, `results-ow-d.jpg`) | Shared helper; when max contrast <4.5 use tinted chip/ink text or paper chip + colour dot |
| UIX-06 | P2 | REMAINING | Mobile skeleton 231 vs 260px loaded cards | 390×844: 10 skeletons 231px; loaded 260px → ~290px shift; desktop 144 vs 146 fixed (`mobile.json`, `desktop.json`) | Extend mobile skeleton price/CTA/airline blocks to 260px; add height assertion |
| UIX-07 | P2 | REMAINING | Mobile CTA at/below fold | 390×844 CTA bottom 840 (4px margin), card bottom 956; 375×667 bottom 942 (275 below fold); 360×640 bottom 939; 2-col field grid only ≥380px (`search-widget.tsx:323`) | Lower 2-col breakpoint to 360px, trim hero/note/ticket ~60px; target ≤780 @390, visible @375 |
| UIX-08 | P2 | REMAINING | Ad-hoc type scale; 89–99 char prose | Home 21 distinct font sizes (9.5→112), results 15, signup 12; `/terms` 89–99 cpl, `/faq` 94–95 cpl at 14.5px/672px (`verify.json`) | Add `--text-*` tokens; prose `max-w-[65ch]`, 15.5px body |
| UIX-09 | P2 | REMAINING | Primary action radius/height mixed | Pills: header CTA (h40), search submit (h48), 404, travellers Done, mobile menu; 12px: `primaryButtonClass` home CTA/signup/book/errors (`styles.ts:11`); popover soft shadow vs card hard shadow | One action radius + height token; unify bespoke solid buttons; document overlay shadow exception |
| UIX-10 | P3 | REMAINING | Signup password block polish | Rules grid `sm:grid-cols-2` over 5 items → 3 left / 2 right (`signup-form.tsx:851`); Auto-generate 104×36 (`signup-form.tsx:820-830`) | 1-col or even rows; Auto-generate h-11 at mobile or link below |
| UIX-11 | P3 | NEW | Filter sheet nests a bordered card of same bg | `#filters-panel` bg rgb(251,247,238) p-16px (`flight-results.tsx:635-646`) + FilterPanel `rounded-2xl border bg-paper-soft p-5` (`filter-panel.tsx:96`); inner border clipped over sticky bar (`results-m-filters-open.jpg`) | Add `embedded` variant (no border/radius/padding/bg) in the sheet |
| UIX-12 | P2 | REMAINING | Results cards still generic OTA; motif thin | Card `rounded-2xl border-line bg-paper-soft` no shadow (`flight-card.tsx:79`), pill Select (164), pill/segmented controls; only dashed divider (147); vision: "structure is still standard OTA… paper metaphor mostly skin-deep" | Perforation/stub tear line between itinerary and price, folio/stamp cue, ticket-edge elevation; keep 146px height |

## 3 Quick wins (beyond the table)

1. **404 finish** (`src/app/not-found.tsx`): still a bare shell (wordmark only, no nav/footer); make "Search flights" the primary action and "Back to home" secondary; add minimal footer links. Visually strong and on-brand (`404-d-fold.jpg`).
2. **Header CTA competition**: the solid ink "Agency sign-up" header button is the highest-contrast element on results/book; consider secondary treatment on funnel pages.
3. **Redundant SAMPLE pills** on every flight card plus the page-level SAMPLE banner; drop the per-card pill to reduce noise and card clutter.
4. **Filter/sort top alignment**: desktop filter card starts at grid top while sort row has `lg:mt-5` (filter panel y≈340 vs sort row y=360); align column starts.
5. **Redundant tab state**: the widget's Stays/Holidays/Visa tabs lack the "Soon" badge shown in the header nav; add it for consistency with the coming-soon panel.
6. **Signup copy redundancy**: availability notice repeats the intro's "sign-in opens once login is connected" sentence.

## 4 Must-fix list (in order)

1. **UIX-02** — close the edit-search form on successful submit; verify at 390×844 that loading status/skeleton are visible without scrolling and first result returns to ~622px.
2. **UIX-01** — hide the native mm/dd/yyyy text; one unambiguous date rendering.
3. **UIX-03** — replace `text-marigold-deep` on ink with `text-marigold` (home Offers eyebrow, auth aside eyebrow).
4. **UIX-04 + UIX-05** — clear the remaining AA contrast failures (footer/CTA eyebrows, wordmark bn, airline badges) so the wave-1 UI-06 claim is true.
5. **UIX-06 + UIX-07** — close the mobile skeleton height gap and the 375px fold regression (2-col breakpoint 360px is the single biggest win).
6. **UIX-08 / UIX-09 / UIX-12** — type tokens + prose measure, primary radius decision, and a real ticket cue on cards if time allows.

## 5 Verification steps for the fixes

- **UIX-01:** at 390/1440, `/`: assert no visible `/^\d{2}\/\d{2}\/\d{4}$/` on the date control; screenshot with day ≤12 (e.g. 2027-03-05) shows only "Fri, 5 Mar 2027" in the box; changing date updates the box + caption; min/max/validation still work.
- **UIX-02:** `/flights/search?...` → Edit search → change Departure → Search flights with `page.route` delaying `/api/flights/search` 2.5s: assert `#search-editor` absent, "Searching flights…" and first skeleton inside the first viewport at 390×844, first loaded card y ≤ ~650; zero-results state shows empty box without an open form.
- **UIX-03/04/05:** computed-contrast script over `p.eyebrow` home offers/auth aside (≥4.5), footer eyebrows, CTA band eyebrow, wordmark bn, airline strip VQ/SQ/GF/AI, card 2A badge, all ≥4.5:1.
- **UIX-06:** mocked slow search at 390: skeleton article height === loaded article height (260px ±2) and count 10; `aria-busy` + status text present; desktop 144/146 unchanged.
- **UIX-07:** measure Search flights bottom at 390×844 (≤780), 375×667 (≤667), 360×640 (ideally visible); assert zero horizontal overflow at 320.
- **UIX-08:** grep distinct `text-[Npx]` ≤8 on home; measured chars/line ≤75 on `/terms`, `/faq`, `/about`.
- **UIX-09:** DOM scan of solid-ink controls shows one borderRadius value and one height scale; selected/primary/outline roles unchanged.
- **UIX-10/11:** signup rules list even; filter sheet has one visible border; `#filters-panel` count = 1.
- **Regression sweep:** all 15 routes at 390/768/1440 no overflow; console clean except expected 404/500 from mocks; zero pageerror.

## 6 Limitations / notes

- `vision_analyze` returned 429 after five reviews; those five covered home desktop, results desktop, filters sheet, mobile home fold, mobile loading, signup desktop, 404 desktop and results empty. Every finding above is primarily anchored in DOM/computed-style measurements and is reproducible from the JSON probes; screenshots are saved for human review.
- OTP step, signup success step, signed-in `/account`, and login success were not re-rendered in live mode (no valid writes sent); they are covered by wave-2 E2E and static read only. `/account` signed-out and `login` mocked-available were reviewed.
- No source/config/doc files changed, no `git` writes, no server restarts, no rebuild. Scratch scripts (`_lib.cjs`, `desktop.cjs`, `mobile.cjs`, `misc.cjs`, `verify.cjs`, `fold.cjs`, `summarize*.cjs`) and 76 screenshots are in `docs/audit/scratch/wave3-uiux/`.
- Visual judgments on pixel-level polish (shadow glyph alignment, icon weight) should be confirmed by the implementer; measurements here are CSS-pixel at DPR 1.
