# Research synthesis — references → Uddol

Ten parallel read-only teardowns (see `README.md` for the index) covering GoZayaan, ShareTrip,
Firsttrip, TakeoffBD, FlyGhuri and the flybookingbd provider. This file condenses what we learned,
what we adopted, what we deliberately rejected, and what is next. Full evidence lives in each
`NN-*/report.md` + `data/` + `screens/`.

## 1. The five references are one template in five themes

| Site | Primary | Accent | Type | Auth shape |
|---|---|---|---|---|
| GoZayaan | navy `#00026E` | yellow `#FDCC02` | Avenir Next / Gilroy (sans) | in-page overlay, no auth route |
| ShareTrip | azure `#1882FF` | orange `#F27D00` | Murecho + script logo | `/login` `/signup` `/forgot-password` |
| Firsttrip | vermilion `#D93C29` | orange `#FF620A` | Switzer (sans) | `/signin` `/signup`, email/mobile chooser, OTP-first |
| TakeoffBD | navy `#064888` | gold `#D39F0A` | Switzer + Open Sans | `/signin` `/signup`, method chooser → password or OTP |
| FlyGhuri | purple `#572BB4` | orange `#F97316` | Inter | `/auth/signup` (Individual + 4-step Business wizard), `/auth/login` |

Shared house style — **white floating search card on a full-bleed hero, sans-serif only,
`DAC → CXB` premixed, One Way/Round Trip/Multi City, Regular/Student fares, 3-up bank co-branded
offer carousel, airline logo wall, licence-number footer, centred white auth card, trust as
paperwork not people.** Firsttrip and TakeoffBD are nearly interchangeable (same type, same H2,
same auth template). Search is icon-only on 3 of 5.

**Implication:** differentiate by genre, not hue. Uddol's "paper & ink" direction
(recommended by `10-design-distinctiveness`) changes typography (serif display), surface (cream
paper + hard ink outlines/offset shadows) and motif (ticket/ledger/route-line) — none of the five
uses a serif, cream canvas or ticket furniture.

## 2. What Uddol shipped for identity

- Palette: paper `#F6F0E4`, paper-soft `#FBF7EE`, ink `#142019`, ink-soft `#47544C`,
  marigold `#E8922E`, clay `#B04E2A`, moss `#2C5A43`, rule `#CFC1A8`.
- Type: **Instrument Serif** display (prices, headings, wordmark) + **Manrope** UI + **Noto Sans
  Bengali** for the উড়াল mark. (The audit suggested Fraunces + Karla; same family of direction,
  different pairing on purpose.)
- Signatures: ticket-edge search folio with offset ink shadow (`5–7px`), numbered folio sections
  (`01/02/03` in the agency form), stamp badge, dotted route arcs, dashed perforations on cards.
- Auth pages are a 43/57 split (ink panel + paper form) — not the centred white card of the
  references; OTP is four large stamp-like boxes.
- Nothing from the do-not-copy lists (logos, copy, screenshots, CSS, DTOs, palettes) is used.

## 3. Search → results → booking: patterns worth adopting

| Pattern | Seen at | Uddol today | Backlog |
|---|---|---|---|
| Fare-per-date strip / Explore Fares | GoZayaan, Firsttrip | — | P2 |
| Side-by-side fare families with baggage/policy/breakdown | GoZayaan, Firsttrip, TakeoffBD | single fare card fields | P2 |
| Round-trip as paired cards or clear two-leg picker | GoZayaan, ShareTrip | explicit Outbound / Returning picker + sticky summary | done (v1) |
| Skeleton loading with useful copy | all | skeleton cards + count | done (v1) |
| URL-addressable search state | nobody (filters are memory-only everywhere) | search params in URL; filters local | P2 (serialise filters/sort) |
| Filter counts for airlines; stops/time/refundable filters | all | stops, window, airlines (with counts), refundable | done (v1) |
| Airline price strip above sort tabs | ShareTrip | — | P2 |
| Fare-type segmentation (Student/Umrah/Senior) | GoZayaan, Firsttrip, TakeoffBD | only cabin | P2 (needs provider fare types) |
| Age calculator / fare rules drawer | FlyGhuri | — | P3 |
| Progressive filter lists / mobile filter sheet with live count | ShareTrip | mobile `<details>` filter panel | P2 |

Weaknesses we avoided or should beat:

- **No empty state** (GoZayaan blank on zero results) → we ship an explicit empty state with reset.
- **Sponsored cards outranking Cheapest** (ShareTrip) → our Cheapest sort is strictly by price; no pins.
- **Filters/sort lost on reload** (all five) → search is URL-addressable; filters planned for URL too.
- **No guest preview of what booking needs** (GoZayaan/ShareTrip/FlyGhuri log-in walls) → our booking
  page shows the full itinerary + passenger form shape and says exactly which endpoint is missing.
- **Countdown urgency / "price may change"** (ShareTrip/FlyGhuri) → not used.
- **Icon-only search button** (3 of 5) → labelled CTA.
- **Truncated airline names** (ShareTrip) → wider column, two-line wrap, full name in data.
- **12-tab product row overflow** (ShareTrip) → four tabs, one widget.
- **Low-contrast 10px metadata** → ink-soft 11.5–12px metadata pass.
- **Email-OTP-before-submit with 6 boxes** (FlyGhuri) is their backend's flow; our provider's
  flow is register → OTP verify (4 digits in the sample). We follow the provider contract, not
  the reference UX.

## 4. Provider reality (flybookingbd / FarhanTrip)

- Only two public routes exist: `POST /v1/register` and `POST /v1/register/register_otp_verify`.
  Everything else (`/v1/login`, `/v1/airports`, `/v1/flights`, docs, OpenAPI) → CodeIgniter 404.
  The admin panel lives at `flybookingbd.com` (CodeIgniter + Adminty, form POST `/account/process`).
- App-level failures come back as **HTTP 200** with `{status:false, status_code:<small int>}`.
  The gateway passes app envelopes through, maps transport failures to 502/504, never treats app
  codes as HTTP.
- FlyGhuri runs a completely different Django API (`api.flyghuri.com/api/v1`) — used as a pattern
  reference only (Bearer token, `X-Portal-Type`, code 201 = OTP challenge, nested agency DTO).
- Consequence: Uddol's search/booking inventory is our own sample service (`sampleData: true`)
  until the provider supplies search/fare/booking/payment endpoints or a sandbox.

## 5. What the foundation already reflects

- Gateway: exact 16-key wire model (`extra="forbid"`), per-email single-flight, OTP attempt cap,
  per-IP/email rate limits, request IDs, no body logging, CORS without credentials, mock/live
  modes, `501` for login/reset until configured (`09-flybookingbd-api` §9).
- Auth: flyghuri-grade ergonomics (password rule checklist, auto-generate, reveal toggle, inline
  field errors, OTP boxes with paste/advance/resend) on the provider's agency field set — not
  FlyGhuri's DTO or validation semantics.
- Design: distinct direction A with our own tokens; audit checklist applied (contrast, label,
  no orphaned controls, full-width mobile fields, CTA above the 844px fold).
- Honesty states: "sample fares", "booking is not connected yet", "sign-in is not connected yet",
  demo-mode OTP hint, meta endpoint driving availability notices.

## 6. Numbered backlog (next passes)

1. **Login + session** — wire `FLYBOOKING_LOGIN_PATH` once the provider shares the endpoint,
   payload and token/cookie scheme; decide storage (httpOnly cookie preferred over localStorage).
2. **Live flight search / fare rules / booking / payment** — replace the sample catalog adapter
   with provider endpoints; keep the `sampleData` flag until then; add fare-family sheet.
3. **Fare-per-date strip + fare families + airline price strip** on results (P2 patterns above).
4. **URL-serialise filters/sort** and persist selection across reloads.
5. **Fare-type segmentation** (Regular/Student/Umrah) once the provider exposes fare types.
6. **Individual accounts** — confirm whether `/v1/register` accepts individuals or needs a separate endpoint.
7. **Content pack swap** — brand confirmation, copy, media, licences/trust, offers, contacts, legal.
8. **Hotels / holidays / visa**, multi-city, password reset, support contact flows.
9. **SEO programmatic pages** (`/airline/<code>`, route pages) — ShareTrip/Firsttrip treat these as moats.

## 7. Open questions for the client

1. Login endpoint (path, request/response, token or cookie, refresh?) and auth scheme for later calls.
2. Flight search / fare rules / booking / payment / cancellation endpoints; sandbox or test agency?
3. Individual vs agency registration rules (is `/v1/register` agency-only? optional fields?).
4. Password policy, OTP length/TTL/resend/attempt caps, `status_code` catalogue.
5. Brand name confirmation ("Uddol" is a working name), final content pack + media + licences.
6. Should agents use the provider's admin panel, or Uddol only?
