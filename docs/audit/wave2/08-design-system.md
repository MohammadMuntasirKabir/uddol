# WS8 — design-system (design tokens, shared UI classes, Bengali font subset)

## Findings addressed (IDs)

- **A11Y-04** (token layer): `--color-ink-mute`, `--color-clay`, `--color-marigold-deep`, `--color-focus`,
  `--color-line-strong` added/darkened with measured AA contrast; input placeholder is AA; global
  `:focus-visible` fallback uses `--color-focus`. Component-level usages of `text-marigold`,
  `outline-marigold`, alpha-white/alpha-ink text remain in files owned by WS3/WS6 (see below).
- **A11Y-12**: reduced-motion block now disables `.animate-pulse`, `.rise`, `.drift` and `.skeleton`.
- **UI-04** (CSS part): new `.skeleton` utility visible on paper-soft (1.66:1), shimmer disabled under
  reduced motion.
- **UI-06** (token layer): same contrast token work; `text-ink-mute` is now AA on paper and paper-soft
  everywhere it is used.
- **UI-08** (tokens/minimal utilities part only): colour tokens + skeleton utility; no type-scale
  utilities were added because the frozen Design tokens contract defines none.
- **UI-09** (shared classes part): `primaryButtonClass` / `secondaryButtonClass` now share
  `rounded-xl` (12 px, matching inputs/selects), AA focus colour, 48 px height; `textLinkClass`
  underline uses `marigold-deep`.
- **UI-11** (shared classes part): inputs and both button classes are 48 px tall (`h-12`), ≥44 px.
- **PERF-01** (font asset part): `src/app/fonts/noto-sans-bengali-subset.woff2` created (1,212 B,
  was ~80 KB full Bengali font). WS7 wired `localFont` in `src/app/layout.tsx`; verified loaded at
  1,212 B encoded / 1,512 B transfer on localhost:3200.
- **PERF-06** (font asset part): single 500-weight, five-glyph subset; layout import/preload changes
  are WS7's.
- **PERF-13** (CSS part): reduced-motion disable extended to `.animate-pulse`/`.skeleton`; marquee
  pause/offscreen and header blur are WS3/WS9-owned files.
- **SEC (focus)**: global focus indicator and shared control focus rings now use the focus token.

## What changed

### Measured WCAG contrast table (sRGB, WCAG 2.x relative luminance)

| Pair | Ratio | Requirement | Result |
|---|---|---|---|
| `--color-ink-mute` `#5F6B63` on paper `#F6F0E4` | **4.91:1** | ≥ 4.5:1 | PASS |
| `--color-ink-mute` `#5F6B63` on paper-soft `#FBF7EE` | **5.21:1** | ≥ 4.5:1 | PASS |
| `--color-clay` `#A64624` on paper `#F6F0E4` | **5.25:1** | ≥ 4.5:1 | PASS |
| `--color-clay` `#A64624` on paper-soft `#FBF7EE` | **5.58:1** | ≥ 4.5:1 | PASS |
| `--color-marigold-deep` `#9C5A12` on paper `#F6F0E4` | **4.76:1** | ≥ 4.5:1 | PASS |
| `--color-marigold-deep` `#9C5A12` on paper-soft `#FBF7EE` | **5.06:1** | ≥ 4.5:1 | PASS |
| `--color-marigold-deep` `#9C5A12` on ink `#142019` (focus outline on dark surface) | **3.11:1** | ≥ 3:1 | PASS |
| `--color-line-strong` `#8C7B65` on paper-soft `#FBF7EE` (control borders) | **3.82:1** | ≥ 3:1 | PASS |
| `--color-line-strong` `#8C7B65` on paper `#F6F0E4` | **3.60:1** | ≥ 3:1 | PASS |
| `.skeleton` base (`--color-line` `#CFC1A8`) on paper-soft | **1.66:1** | ≥ 1.5:1 visibility target (UI-04) | PASS |
| `.skeleton` base (`--color-line` `#CFC1A8`) on paper | **1.56:1** | ≥ 1.5:1 visibility target | PASS |
| ink `#142019` on marigold `#E8922E` (primary hover) | **6.86:1** | ≥ 4.5:1 | PASS |
| ink `#142019` on paper `#F6F0E4` (body) | **14.80:1** | ≥ 4.5:1 | PASS |
| `--color-ink-soft` `#47544C` on paper | **7.01:1** | ≥ 4.5:1 | PASS |

Previous values: `ink-mute #7a847d` (3.41 / 3.62), `clay #b04e2a` (4.66 / 4.95), `marigold` text on
paper (2.16 / 2.29) — all replaced by the tokens above. `--color-focus: var(--color-marigold-deep)` is
reused for focus outlines (4.76:1 on paper, 5.06 on paper-soft, 3.11 on ink). `--color-clay` is
darkened for extra margin; `--color-marigold` stays the brand fill colour (not for text on paper).

### `src/app/globals.css`

- Added/changed tokens inside `@theme inline`: `--color-ink-mute: #5f6b63`,
  `--color-clay: #a64624`, `--color-line-strong: #8c7b65`, `--color-marigold-deep: #9c5a12`,
  `--color-focus: var(--color-marigold-deep)`. All existing token/utility names kept (`wrap`,
  `eyebrow`, `ticket-edge`, `dashed-rule`, `font-display`, `font-bengali` untouched).
- `@layer base`: global `:focus-visible { outline: 2px solid var(--color-focus, var(--color-marigold-deep)); outline-offset: 2px; }`.
- New `.skeleton` class: base `--color-line` `#CFC1A8` plus a moving `--color-paper-soft` highlight
  (`uddol-shimmer`, 1.6 s linear infinite). Under reduced motion it becomes static (`animation: none`,
  `background-image: none`).
- `@media (prefers-reduced-motion: reduce)` now disables `.rise`, `.drift`, `.animate-pulse` and
  `.skeleton`; `scroll-behavior: auto` retained.

### `src/components/ui/styles.ts`

- `inputClass`: `border-line-strong`, `placeholder:text-ink-mute placeholder:opacity-100`,
  `focus:border-marigold-deep`, `focus:ring-2 focus:ring-marigold-deep/35`; removed `outline-none`
  so the global `:focus-visible` outline also applies. Height 48 px, radius 12 px.
- `primaryButtonClass`: `rounded-xl`, `h-12`, `focus-visible:outline-focus` (was `outline-marigold`),
  ink text on marigold hover (6.86:1), disabled classes kept.
- `secondaryButtonClass`: `rounded-xl`, `h-12`, `border-line-strong`, `focus-visible:outline-focus`,
  hover border `ink` / `bg-paper-deep`.
- `textLinkClass`: underline `decoration-marigold-deep` (was `decoration-marigold`), hover `text-clay`
  (now 5.25:1); ink link text unchanged.
- `selectClass`, `labelClass`, `errorTextClass`, `cardClass` unchanged (their colours now resolve to
  the new AA tokens).

### Bengali font

- Source: Google Fonts `css2` request `family=Noto Sans Bengali:wght@500&text=উড়াল` with a Chrome 131
  user agent; response CSS unicode-range `U+989, U+9a1, U+9b2, U+9bc, U+9be` (matches the decomposed
  codepoints of "উড়াল" in `src/content/site.ts` and `src/content/home.ts`).
- Downloaded the returned woff2 to `src/app/fonts/noto-sans-bengali-subset.woff2`.
- **Size: 1,212 bytes.** Header magic bytes `77 4f 46 32` (`wOF2`); `file` identifies WOFF2 v1.0,
  TrueType, length 1,212; `woff2_decompress` produces a valid 2,272-byte TrueType font with
  `fc-scan` charset `20 989 9a1 9b2 9bc 9be` and family "Noto Sans Bengali Medium".
- Live check after WS7 switched `layout.tsx` to `localFont`: font served as
  `.../noto_sans_bengali_subset-s.p.02poj6nzx9b-3.woff2`, HTTP 200, encodedBodySize 1,212 B,
  `document.fonts` face `bengali` weight 500 loaded, wordmark renders `উড়াল` at 31.7 px width.

## Files changed

- `src/app/globals.css` (tokens, focus fallback, `.skeleton`, reduced-motion)
- `src/components/ui/styles.ts` (input/button/link shared classes)
- `src/app/fonts/noto-sans-bengali-subset.woff2` (new, 1,212 B)
- `docs/audit/wave2/08-design-system.md` (this file)
- `src/components/icons.tsx`: **unchanged** (no finding required an icon markup change; icons already
  `aria-hidden` + `currentColor`).

Scratch (gitignored): `docs/audit/scratch/ws8/` — `contrast.mjs`, `verify.mjs`, `verify-css.mjs`,
`probe-classes.mjs`, `probe-focus.mjs`, `probe-primary.mjs`, `probe-font-load.mjs`, `font.css`,
`font-check.woff2/.ttf`, `home-desktop.jpg`, `home-mobile.jpg`.

## Checks run + exact results

- `node docs/audit/scratch/ws8/contrast.mjs final` → **14/14 PASS**, exit 0 (all pairs in the table
  above; exact printed lines available in the scratch script output).
- `npx tsc --noEmit` → **exit 2; no errors in WS8-owned files**. Two snapshots during concurrent work:
  - retry 1: 17 errors — 16 in `docs/audit/scratch/qa/app-copy/**` (QA scratch copy of the app is
    being type-checked; `hours`/`code`/`user`/`access_token`/`seatsLeft` property errors) + 1 in
    `src/components/flights/booking-view.tsx(60,20)` (`seatsLeft` removed by WS2, UI not yet updated).
  - retry 2 (final): 28 errors — 17 in `docs/audit/scratch/qa/app-copy/**` (same copy, now also a
    `FlightResultsProps` error) + 11 in src outside WS8: `src/app/(site)/flights/search/page.tsx(10,8)`
    (`FlightResultsProps` missing props) and 10 in `src/components/auth/signup-form.tsx` (import
    conflicts with local `clearPendingEmail`/`writePendingEmail`, 6 duplicate function
    implementations, 2 `revealKey` prop type errors) — WS5/WS6 mid-edit. The earlier
    `login-form.tsx`/`seo.ts` errors from the first run cleared on retry.
  - Zero diagnostics are reported for `src/app/globals.css`, `src/components/ui/styles.ts` or
    `src/app/fonts/**`.
- `npx eslint src/components/ui` → **exit 0**, no output.
- Playwright (Chromium headless, `/usr/sbin/chromium`, `http://localhost:3200/`):
  - desktop 1440×900: HTTP 200, one `<h1>`, `scrollWidth 1440 === clientWidth 1440`, `pageErrors []`;
  - mobile 390×844: HTTP 200, one `<h1>`, `scrollWidth 390 === clientWidth 390`, `pageErrors []`;
  - computed `:root` tokens: `--color-ink-mute #5f6b63`, `--color-clay #a64624`,
    `--color-marigold-deep #9c5a12`, `--color-focus #9c5a12`, `--color-line-strong #8c7b65`;
  - first search input computed: height 48px, border-radius 12px, border `rgb(140, 123, 101)`,
    `::placeholder` `rgb(95, 107, 99)` with opacity 1;
  - global focus fallback on injected button: `:focus-visible` true, outline `rgb(156, 90, 18)`,
    2px solid, offset 2px; generated utility `.focus-visible\:outline-focus:focus-visible` →
    `outline-color: var(--color-marigold-deep)`; real primary CTA focused → `rgb(156, 90, 18)` after
    transition;
  - injected `.skeleton`: background `rgb(207, 193, 168)`, `animationName: uddol-shimmer`,
    `animationDuration: 1.6s`; with `emulateMedia({ reducedMotion: "reduce" })`: `.skeleton`,
    `.animate-pulse`, `.rise`, `.drift` all `animationName: none`; `.skeleton` `backgroundImage: none`;
  - screenshots `docs/audit/scratch/ws8/home-desktop.jpg` / `home-mobile.jpg`; a vision review of the
    desktop capture reported the home page renders cleanly with intact paper-and-ink layout and no
    overlapping/cut-off content;
  - console errors observed (not WS8): CSP `connect-src 'self' ws: wss:` blocks
    `http://localhost:8000/api/catalog/*` fetches on home (12 errors per viewport); WS7 config.

## Deviations / left for superbrain

- **WS7** now imports the subset via `localFont` and the font loads (verified). Perf-06 residual:
  `layout.tsx` still declares/preloads Instrument Serif in both normal and italic styles (4 woff2
  requests on home), which is WS7's PERF-06 layout work, not touched here.
- Component-level contrast cleanup is still pending in other owners' files: at final check
  `grep -rn "outline-marigold\|text-marigold" src --include=*.tsx` returns 17 occurrences across
  `src/app/(site)/layout.tsx`, `src/app/(site)/page.tsx`, `src/app/auth/layout.tsx`,
  `src/components/{account-view,site-header,site-footer,wordmark,vertical-placeholder}.tsx`
  (e.g. home trust numerals `text-marigold` 2.16:1 on paper, focus outlines `outline-marigold`
  2.16:1). Hard-coded low-contrast `border-ink/25` secondary controls also remain in
  `src/app/not-found.tsx` and `src/components/auth/login-form.tsx`. These belong to WS3/WS6;
  re-check after merge. Also WS6 auth files use
  `outline-[var(--color-focus,var(--color-marigold))]`; they resolve to the new focus token now but
  the old fallback literal remains.
- **Dev CSP**: `connect-src` does not allow the dev API origin `http://localhost:8000`, so catalog
  request console errors appear on home (not a WS8 file; likely WS7 `next.config.ts`/env).
- **tsc**: see exact residual errors above (QA scratch copy + WS5 `flights/search/page.tsx` +
  WS6 `signup-form.tsx`). Re-run after all workstreams land; no WS8-owned errors.
- **Button shape**: primary/secondary changed from `rounded-full` to `rounded-xl` to align with
  inputs and reduce pill reliance (UI-09); if product prefers pills, it is a one-token change in
  `styles.ts`. Hard-coded `rounded-full` buttons in other owners' components are unaffected.
- **`.skeleton` is a plain unlayered class** (same pattern as `.rise`/`.drift`), always emitted and
  not a variant-able Tailwind utility; WS5 already uses `skeleton` on block spans. It does not set
  display/size — consumers provide `block h-* w-* rounded*`.
- `icons.tsx` had no applicable finding; left untouched.

## Risks

- `--color-ink-mute` is now 5.21:1 on paper-soft but **3.01:1 on ink**; it must only be used on
  paper/paper-soft surfaces. Any `text-ink-mute` placed on dark ink surfaces will not meet AA (none
  found in the repo at check time; a full audit on all routes was not run).
- Residual `outline-marigold` / `outline-none` utilities in unowned components override the global
  `:focus-visible` fallback (base layer) and can still yield low-contrast focus on those controls
  until their owners migrate them to `outline-focus`.
- Some components append error-state border/ring utilities after `inputClass`; Tailwind's utility
  order (not class-string order) decides the winner for conflicting `border-*`/`ring-*` colours.
  Change from `border-line` to `border-line-strong` and the new focus ring should be spot-checked on
  auth/results error states at integration.
- Skeleton shimmer animates `background-position` on each placeholder block; many skeletons could
  cost paint on low-end devices. Reduced-motion turns it off; real-device perf not measured.
- Font subset covers only the five codepoints in "উড়াল". Any new Bengali copy will fall back to
  Manrope/system until the subset is regenerated (or Google font is reintroduced).
