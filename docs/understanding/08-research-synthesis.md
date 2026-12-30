# 08 — Research synthesis: references → requirements

## Purpose

Distil the ten read-only teardowns under `docs/research/` into (a) the product shape the five
reference OTAs actually model and (b) Uddol's explicit reference-vs-build intent — what to
replicate, what to adapt, what to refuse. This is a requirements note, not a build log or
architecture spec. Authoritative pointers: `docs/research/README.md` (corpus index and recon
rules), `docs/research/SYNTHESIS.md` (cross-site condensation and backlog),
`PROJECT_BRIEF.md` (stack, hard rules, design direction). Evidence lives in each folder's
`report.md` plus `data/`, `screens/`, `scripts/`; those raw folders were not re-read here.

## How it works (with evidence)

**Corpus method.** Each `NN-*/report.md` follows the same ten-section schema: snapshot, visual
identity, IA, feature inventory, auth, funnel, API, content, borrow/beat, do-not-copy
(`docs/research/README.md`). Recon was read-only: anonymous UI searches only, stop at
passenger/payment/OTP submit, no fuzzing, ≤60 page loads per site, tokens redacted.

**Reference scope at a glance** (`01`–`08`):

- **GoZayaan** (`01-gozayaan-home`, `02-gozayaan-search`) — Nuxt. Home: four-tab search
  (Flight/Hotel/Tour/Visa), price-on-calendar datepicker from `POST /api/flight/trip-wise-min-fare/`,
  video how-to cards, Hot Deals 23 / Special Offers 35 carousels, Club Limitless, app-install bar;
  *no licence or trust block anywhere*. Results: `POST /api/flight/v4.0/search/` then polled
  `/legs/`, 4-up fare families with a Baggage/Policies/Fare-Breakdown drawer
  (`/legs/fares/`), client-side filter rail (URL never changes), Cheapest/Fastest, fare-per-date
  strip + Explore Fares modal, round trip as paired cards with "Select Flights Individually".
  Auth is a modal/overlay page; zero passenger fields until sign-in, no empty state on
  zero results.
- **ShareTrip** (`03-sharetrip-home`, `04-sharetrip-search`) — Next.js BFF. Home: 12-tab search
  shelf, boarding-pass route fields, fare-type radios (Regular/Student/Umrah), 17 offers,
  airline tiles linking `/airline/<slug>`, route SEO pages, licence footer (MoCAT/IATA/DBID) and
  a 7-group badge wall. Results: `initialize` → poll `available-flights` every 5 s, 30-minute
  `timeRemaining`, airline price strip, Cheapest/Earliest/Fastest server sorts, filters with
  counts and per-airline min fares, paired round-trip cards. No branded-fare UI logged out
  despite `isBrandFareAvailable:true`; `Select` hands off to an auth-gated `/flight-booking`.
- **Firsttrip** (`05-firsttrip`) — US-Bangla sister. Home: 5 mega-tabs, fare calendar,
  Regular/Student tooltip, 12 campaign cards, 16-airline wall. Results: SSE
  `POST /flight/api/v1/Search` returned as 3.3 MB across 6 events; 4 sorts, 8 filter groups,
  ticket-stub cards; branded-fare modal (Economy Lite/Saver/Value) opens a new-tab
  `/flight-booking?flightId=B2C_Url_…` sign-in gate. Auth: `/signin` `/signup` are
  method-chooser → email/mobile → password or OTP, OTP-first signup. Public API is Cloudflare
  `sxsrf`-gated → not a viable dependency.
- **TakeoffBD** (`06-takeoffbd`) — near-clone of Firsttrip (same Switzer, headings, auth
  template). Same search → branded fares (Lite→Flex), 8,515-airport blob on every page, Google
  Calendar holiday hints, Redis `SetUrlData` state key, `/payment` auth gate; invalid state
  surfaces a raw "Redis server down" page.
- **FlyGhuri** (`07-flyghuri-auth`, `08-flyghuri-site`) — Next.js + Django API
  `api.flyghuri.com/api/v1`. Home: 8-param widget, fare chips incl. Senior, preferred airline,
  24-airline wall, Best Flight Deals, age-calculator drawer. Results: URL-addressable,
  20-minute TTL, airline price chips, no fare-family; booking needs `searchId` + `sequenceCode`.
- **Provider** (`09-flybookingbd-api`) — only `POST /v1/register` and
  `POST /v1/register/register_otp_verify` exist; 16-key registration DTO; credentials mailed,
  no token returned. Everything else (`/v1/login`, `/v1/airports`, `/v1/flights`, docs,
  OpenAPI) is CodeIgniter 404; admin panel is `flybookingbd.com` (Adminty, form POST
  `/account/process`). Failures arrive as HTTP 200 with `{status:false, status_code:<app>}`.
  FlyGhuri's Django API is a pattern reference only (Bearer token, `X-Portal-Type: b2c`,
  HTTP 201 = OTP challenge, nested `{agency,user}` registration).
- **Design** (`10-design-distinctiveness`) — the five references are one template in five
  hues: white cards on cool canvases, sans-only type (Gilroy/Avenir, Murecho, Switzer, Inter),
  `DAC→CXB` prefilled, 3-up bank co-brand offer carousels, licence footer, "trust as paperwork,
  not people". Recommends direction **A, Kagoj & Kalam**: cream paper, ink, marigold and
  vermilion, serif display, ticket-stub/ledger/route-line furniture; B (dark "Raat") and C
  ("Rickshaw Pop") documented as alternates.

**FlyGhuri auth variants** (`07` §5). Signup: `Individual` / `Business` tab buttons (plain
buttons, no tab semantics; switching silently loses typed data and verified-email state).
Individual = first/last name, email + inline `Verify` (OTP modal, 6 boxes, 2-minute resend),
phone with 197-country dial-code picker, password + confirm + `Auto Generate`
(`Math.random()`), then `POST /auth/register` with `email_verified_at`. Business = 4-step
wizard: User Information → Company Information (agency name required; IATA, currency, country,
dependent city; only agency name validated) → Upload Documents (NID + trade licence required,
civil aviation/TIN/incorporation optional; 5 immediate `POST /uploads/file` dropzones) → Review
with per-section Edit and a confirm dialog, then `POST /auth/agency-register` with nested
`{agency,user}`. Login: email + password + remember me, Google (implicit + One Tap); HTTP 201
opens a 6-digit OTP modal with "don't ask for 12 hours", then
`POST /auth/validate-login-otp`. Forgot: email → anti-enumeration "If {email} is registered…"
(`POST /auth/forgot-password`). Reset: `?token=` + new/confirm (`POST /auth/reset-password`;
missing token shows an error). Tokens persist in `localStorage["persist:auth"]`; no redirect
param on login. Password hint and rule disagree (only `@$!%*?&` accepted); no
`name`/`required`/`autocomplete`; duplicated Individual/Business form trees.

## Key facts / invariants

1. **Five references, one template.** Differentiation must be genre, not hue
   (`10` §9.3). A Uddol screenshot that could be mistaken for any of them fails the brief.
2. **Provider contract is narrow and exact.** 16 fields, camelCase aliases except
   `NID_Number`; app errors are HTTP 200; gateway must map to real HTTP statuses
   (`09` §9.3–9.4).
3. **Only two provider routes exist.** Login, search, fare rules, booking, payment are unknown;
   `/api/auth/login` returning 501 until configured is deliberate (`docs/api/flybookingbd-auth.md`).
4. **Search/booking runs on Uddol's own contract** with `sampleData: true` until the provider
   supplies endpoints or a sandbox. No scraping ShareTrip/Firsttrip/GoZayaan APIs.
5. **Hard rules** (`PROJECT_BRIEF.md`): no copied logos, names, copy, images, illustrations or
   code; all final copy/media is placeholder in one swap-ready content module; the sample
   registration payload is example data and must never be sent live.
6. **Trust pattern** is factual: three of five publish licence numbers (MoCAT/IATA/DBID);
   badges and payment marks are third-party and not reusable. Uddol shows its own licences
   when supplied, or nothing — no borrowed badge art.
7. **Uddol identity tokens** (`SYNTHESIS.md` §2): paper `#F6F0E4`, paper-soft `#FBF7EE`, ink
   `#142019`, ink-soft `#47544C`, marigold `#E8922E`, clay `#B04E2A`, moss `#2C5A43`, rule
   `#CFC1A8`; Instrument Serif display + Manrope UI + Noto Sans Bengali; ticket-folio search
   with 5–7px offset ink shadow, numbered folios, stamp badge, dotted arcs, perforations;
   auth as 43/57 ink-paper split with four stamp OTP boxes.
8. **Honesty states are product features:** "sample fares", "booking not connected yet",
   "sign-in not connected yet", demo-OTP hint, meta endpoint for availability notices. No fake
   countdowns, strike-through coupon theatre, or sponsored cards in the Cheapest sort.

**Requirements ledger**

| Replicate (own execution) | Adapt, don't clone | Deliberately avoid |
|---|---|---|
| Flight search (one-way/round/multi-city), fare-type segmentation, results filters/sorts/counts, loading skeletons, empty state, fare-per-date strip, fare families with baggage/policy/breakdown, paired round-trip view, URL-addressable state, auth ergonomics (rule checklist, generate, reveal, inline errors, OTP paste/resend), provider gateway with mock/live, route/airline SEO pages (backlog) | FlyGhuri-style Business wizard but defer KYC uploads to post-signup; Firsttrip-style method chooser without the extra tap; ShareTrip trust footer with our own numbers; age calculator as small drawer; airline price strip; mobile "Show N" filter sheet | Reference palettes/typography/logo marks; white floating card over photo hero; 12-tab shelves; icon-only search CTA; 30-min "Time Remaining" urgency; sponsored "Best Deal" pins; FlyGhuri `localStorage` tokens; pre-account document uploads; soft-404 routes; raw infra errors; GoZayaan's zero-result blank |

**Client still owes:** login endpoint + auth scheme + refresh (U1–U3); search / fare-rules /
booking / payment / cancellation endpoints and a sandbox or test agency (U9–U10); individual
vs agency registration rules and optional fields (U4–U5, U7); OTP length/TTL/resend/attempt
caps and the `status_code` catalogue (U6, U8); retry/idempotency and rate-limit guarantees
(U11); whether agents should use the provider admin panel (U12); IP allow-listing (U13);
brand confirmation, final copy/media, licences/trust, offers, contacts, legal pages; which
verticals (hotels/holidays/visa) follow flights.

## Gaps, risks, inconsistencies

- **Provider Unknowns U1–U13** (`09` §9.10) block login, all authenticated adapter calls, and
  every post-login UX decision. There is no sandbox, OpenAPI, changelog, status page or rate
  limit header.
- **Individual vs agency is unresolved:** the captured DTO makes all 16 fields required, but
  nothing proves `/v1/register` is agency-only; FlyGhuri's split is not evidence for
  flybookingbd's rules.
- **Cross-site evidence is inconsistent by design:** hold timers 20/30 min; three different
  envelopes; GoZayaan filters client-side vs ShareTrip server-side; TakeoffBD returns 2,875
  fare fields to anonymous clients; Firsttrip's 3.3 MB SSE. Treat each as a pattern, not a spec.
- **Capture volatility:** prices, counts and offers are Dec 2026–Jan 2027 snapshots; offer
  counts and airline lists change per session.
- **Design drift:** `10` recommends Fraunces + Karla with `#F6EFE2/#15182B/#D98A16`; shipped
  tokens are Instrument Serif + Manrope with a slightly shifted paper/ink/marigold set. Same
  direction, not literal — note which is canonical before more UI lands.
- **Unverified everywhere:** passenger details, add-ons, seats, payment, confirmation — all
  behind auth gates by recon rule. ShareTrip branded fares and GoZayaan multi-city remain
  inferred.
- **Risks:** over-fitting to GoZayaan (richest funnel) and accidentally shipping its layout;
  promising live fares before the provider contract; placeholder/soft-404 pages like
  FlyGhuri's FAQ/Press; copying reference copy (audit lists are evidence, not content).
- Minor: README caps reports/final answers at ~300 words and ~60 loads, but several agents
  exceeded both in raw captures — no functional impact.

## Open questions

1. Login endpoint, payload, token vs cookie, refresh and session lifetime (U1–U3).
2. Search/fare-rule/booking/payment/cancellation contracts; sandbox or test agency (U9–U10).
3. Is `/v1/register` agency-only? Required vs optional fields; mobile format, `title` enum,
   password policy, `zip` format (U4–U5, U7).
4. OTP length (sample is 4), TTL, resend, lockout; full `status_code` catalogue (U6, U8).
5. Retry/idempotency guarantees, provider rate limits, IP allow-list, admin-panel handover
   (U11–U13).
6. Brand confirmation ("Uddol" is working), content pack, real licences/trust, legal pages,
   and the post-flight roadmap (hotels, holidays, visa, multi-city, password reset).
7. Which design token set is canonical, and whether to build Explore Fares / fare families /
   fare-type segmentation now or after the provider exposes fare types.

## Files read

- `PROJECT_BRIEF.md`
- `docs/research/README.md`
- `docs/research/SYNTHESIS.md`
- `docs/research/01-gozayaan-home/report.md` (§3–10)
- `docs/research/02-gozayaan-search/report.md` (§3–10)
- `docs/research/03-sharetrip-home/report.md` (§4–10)
- `docs/research/04-sharetrip-search/report.md` (§4–10)
- `docs/research/05-firsttrip/report.md` (§4–10)
- `docs/research/06-takeoffbd/report.md` (§4–10)
- `docs/research/07-flyghuri-auth/report.md` (§4–10)
- `docs/research/08-flyghuri-site/report.md` (§4–10)
- `docs/research/09-flybookingbd-api/report.md` (§5–10)
- `docs/research/10-design-distinctiveness/report.md` (§2–10)
- Directory listing only: `docs/api/`, `docs/audit/`, `backend/app/`
