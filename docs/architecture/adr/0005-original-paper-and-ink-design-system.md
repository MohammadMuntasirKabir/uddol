# ADR 0005 — Original "paper & ink" design system

- **Status:** Accepted
- **Date:** 2026-12-31
- **Scope:** `src/app/globals.css`, `src/app/layout.tsx`, `src/components/**`, `src/content/**`, `src/app/fonts/`

## Context

The reference study (`docs/research/10-design-distinctiveness.md`,
`docs/reverse-engineering/19-design-adaptation-guide.md`) examined regional OTA
sites (GoZayaan, ShareTrip, FirstTrip, TakeoffBD, FlyGhuri) to learn their
information architecture and booking patterns. Their visual identities are
distinctive brand assets. Copying colours, logos, illustrations or copy would
be both a legal risk and a product risk — Uddol would look like a clone rather
than a Bangladesh-focused alternative with its own voice.

The design also has to carry product honesty: many surfaces are sample or
not-yet-connected, and the UI must say so without looking broken.

## Decision

Build an **original design system** — "paper & ink" — from four primitives:

1. **Tokens in Tailwind v4 `@theme inline`** (`src/app/globals.css`):
   - surfaces: `paper #f6f0e4`, `paper-soft #fbf7ee`, `paper-deep #ece1cc`;
   - ink: `ink #142019`, `ink-soft #47544c`, `ink-mute #5f6b63`;
   - rules: `line #cfc1a8`, `line-soft #e4d8c3`, `line-strong #8c7b65`;
   - accents: `marigold #e8922e`, `marigold-soft #f7d9a8`, `marigold-deep #9c5a12`,
     `clay #a64624`, `moss #2c5a43`, `moss-soft #dbe7dd`;
   - focus ring token `--color-focus` = `marigold-deep`.
2. **Editorial type pairing.** Instrument Serif (display, italic accents) +
   Manrope (UI/body) from Google Fonts via `next/font/google`, plus a local
   subset of Noto Sans Bengali (`src/app/fonts/noto-sans-bengali-subset.woff2`)
   for the wordmark. Font variables are applied on `<html>`; `lang="bn"` marks
   the Bengali glyphs. Latin fallbacks are in the font stacks.
3. **A small set of custom utilities and motifs** instead of a component
   library: `wrap` (max 78rem, responsive padding), `eyebrow` (uppercase
   tracking label), `ticket-edge` (hard offset shadow), `dashed-rule`
   (perforation line), `ghost-404` (CSS-drawn watermark), `rise`/`drift`
   animations, plus rounded cards, stamp-like circular badges and dashed
   dividers. Components compose these classes; there is no global button
   variant system beyond `primaryButtonClass` / `secondaryButtonClass` in
   `src/components/ui/styles.ts` and `skipLinkClass`.
4. **Honesty as a visual primitive.** `HonestyStamp` has explicit tones
   (`sample`, `live`, `placeholder`, `not-connected`, `preview`) rendered as
   small bordered pills. "Sample fares", "Preview inventory", "Not connected
   yet" are visible where the data is, not buried in a footer.

Supporting decisions:

- **Accessibility defaults**: a skip link on `(site)` and `auth` layouts,
  visible `:focus-visible` outline using the focus token, semantic landmarks,
  `aria-label` on icon-only controls, focus-trapped popovers, labelled inputs,
  and `prefers-reduced-motion` that disables `rise`/`drift`/pulse/skeleton
  animations. Colour pairs were checked for contrast during the audit waves.
- **Motion is small and purposeful**: a 14px rise on cards, dashed flight-path
  strokes, no parallax, no auto-carousels.
- **No third-party images or icon fonts.** Icons are inline SVG
  (`src/components/icons.tsx`); photography is represented by gradients,
  typographic cards and abstract paths, because no licensed imagery exists yet.
- **Copy lives in `src/content/*`** (`site.ts`, `home.ts`, `pages.ts`,
  `seo.ts`), so a brand/content swap is a content edit.
- **Tailwind excludes the research tree**: `@source not "../../docs"` keeps
  third-party HTML/JS captures in `docs/` from generating CSS in the dev build.
- **CSP-compatible styling**: the token system is plain CSS variables and
  Tailwind utilities; no runtime CSS-in-JS.

## Consequences

Positive:

- The product has its own recognisable identity (cream paper, pine ink,
  marigold/clay accents, serif display, stamp motifs) that is not a skin of a
  competitor.
- Tokens are semantic, so contrast fixes and brand changes are one-file edits;
  dark mode is explicitly out of scope (`color-scheme: light` in the root).
- Honesty stamps and disabled-with-reason patterns are reusable across
  flights, stays, visa and account surfaces.
- No component-library dependency or CSS-in-JS runtime.

Negative / accepted:

- Bespoke class strings repeat across components; there is no variant API to
  enforce consistency. A typo in a utility class is only caught by review or
  screenshots.
- Two Google Fonts are fetched at build time; an offline build needs them
  migrated to `next/font/local` (documented in the README). Font swap can cause
  a small layout shift.
- The editorial style limits density: tables and filter sidebars need custom
  layouts rather than a stock data-grid.
- The CSP still allows `'unsafe-inline'` for scripts/styles, so style-based
  protections are not a security boundary.
- Imagery is placeholder/abstract until licensed photography exists; the
  homestay/holiday cards are typographic rather than photographic.

## Alternatives considered

- **Replicate the reference sites' look.** Highest familiarity, but an
  IP/legal risk and no differentiation. Rejected explicitly in the research
  synthesis.
- **shadcn/ui or another copy-paste component kit.** Fast for forms and
  dialogs, but the default aesthetic is ubiquitous and would pull in a
  dependency tree for components the project mostly does not use.
- **Material UI / Mantine / Bootstrap.** Heavy runtime, strong default
  identity, harder to make editorial; bundle and theming cost without benefit.
- **A paid travel template.** Fastest visual polish, but the same clone
  problem plus a licence to track; the content and flows would still need to be
  rebuilt.
