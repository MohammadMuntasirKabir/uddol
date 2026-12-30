# User journeys, state coverage and honesty audit

Read-only code review of shipped frontend journeys against its own copy. Severity: **S1** blocks a visible journey, **S2** loses data or misleads, **S3** polish/edge.

## Journey map 1: search -> results -> booking

**Entry points.** Home ticket (`page.tsx:84-94`), Quick routes (`search-widget.tsx:419-452`), four destination cards (`page.tsx:155-185`), `/#search-ticket` links in header/footer/offers/verticals/about/account/404, and direct `/flights/search` (empty state with widget, `flight-results.tsx:451-465`).

**Happy path.** The widget holds tab (Flights/Stays/Holidays/Visa), trip type, airports, dates, travellers, cabin; defaults one-way DAC→CXB, 1 adult, depart today+14 (`search-widget.tsx:85-117`). Round trip derives return = depart+5 and clears a return earlier than a new departure (`133-138`). Submit validates codes, from≠to, multi-city and dates, then pushes a canonical URL (`146-198`, `search-query.ts:16-28`). The server page parses with Dhaka-today, renders "Let's fix that search." plus a prefilled widget on validation failure, otherwise does a 6 s fetch (`flights/search/page.tsx:36-46,79-83,150-203`). The client skips a duplicate fetch for server data and refetches only on query change or retry, with a 12 s timeout (`flight-results.tsx:214-251`).

Results states: empty, invalid, loading skeleton, success, error. Success labels sample inventory (`553-563`; per-card chips at `flight-card.tsx:151-155`). Sort (Cheapest/Fastest/Best value) and filters (stops, window, airline, refundable) are client-side and written to the URL via `router.replace` without refetch (`262-291`), so refresh/Back restores them. Airline options come from returned itineraries (`326-334`). Round-trip selects outbound then return in component state; a fixed bar enables Continue only when both exist (`371-437,790-834`). "Edit search" mounts `SearchWidget initial={parsed}` (`536-551`). There is no success-state refresh; recovery is a new search or error retry, which recovers the query from the URL.

Selecting a one-way fare writes `uddol.selection.v2` to `sessionStorage` and pushes `/flights/book` (`selection.ts:159-189`). Book renders loading, "No flight selected yet" chooser (`booking-view.tsx:174-196`), or the review: itineraries, lead-passenger fields, fare summary, and a disabled "Continue to payment" with explicit notices (`booking-view.tsx:209-363`). Copy is candid: booking not connected (`232-236`), cannot take payment or issue tickets (`311-313`), sample fare not charged (`357-360`). The form prevents default (`238-241`).

**Breaks.**
- **S1 — All four destination cards dead-end.** Hrefs omit `depart` (`page.tsx:158`), so each lands on "Pick a departure date." (`search-query.ts:79-81`), not results. "Search all routes" only scrolls (`page.tsx:148`).
- **S2 — Widget accepts travellers the server rejects.** Row caps permit 21 total and infants > adults (`travellers-popover.tsx:21-23`); widget `validate()` ignores pax (`search-widget.tsx:146-174`) while server validation enforces ranges (`search-query.ts:104-116`), ending a plausible search on the error page. Quick routes bypass full validation, force one-way and drop pax/round-trip context without moving focus (`429-440`).
- **S2 — Round-trip selection ignores filters.** `selState` keys only to the query (`371-379`); a filter can hide the chosen fare while Continue stays enabled and the total includes it (`336-343,433-437`). Retrying the same query can also retain old itinerary objects.
- **S2 — Booking handoff has no fallback.** `saveSelection` swallows storage failures (`selection.ts:159-166`); private mode or a new tab reaches "No flight selected yet" after Select. Round-trip restore requires both stored ids (`flight-results.tsx:381-400`).
- **S3 — Booking prefill likely fails.** Inputs get `defaultValue` after `ready` flips (`booking-view.tsx:253,267,282`); first render has `ready=false` (`use-session.ts:12-15`), and React does not revise uncontrolled values when `defaultValue` changes. Typed passenger data is discarded on submit; the disabled button is unfocusable, so its `aria-describedby` (`302-313`) is unreachable by keyboard.
- **S3 — Stale edit widget (verify).** `SearchWidget` reads `initial` only at mount (`search-widget.tsx:86-101`); if `FlightResults` survives an in-place URL change with `showEditor` open, the editor may display the old query.
- **S3 — Multi-city is selectable though marked "Soon".** Chip `search-widget.tsx:37`, blocked at submit `160-166`, rejected by server as "not connected yet" `search-query.ts:75-77`; three wordings, no leg editor. Return horizon differs (widget caps 330 days, server does not, `search-query.ts:92-100`). SSR timeout 6 s vs client 12 s yields different messages for the same slow backend (`flights/search/page.tsx:82`, `flight-results.tsx:225`).

## Journey map 2: signup -> OTP -> login -> account

**Entry points.** Header "Agency sign-up"/"Create an account" (`site-header.tsx:112-118,183-190`), home links (`page.tsx:99-104,273-278`). `/auth/*` sits outside `(site)`: no header/footer, only wordmark and "Back to home" (`auth/layout.tsx:12-107`).

**Happy path.** Signup toggles Agency/Individual; Individual shows "Coming soon" (`signup-form.tsx:675-693`). The 18-field agency form validates all fields, shows five password rules, reveal toggles and auto-generate (`112-143,792-892`). Submit POSTs `/api/auth/register`; success stores the email in `sessionStorage` (`pending-email.ts:38-46`) and switches to OTP (`309-336`). Mock says "use 1234"; the OTP screen extracts and displays that code (`489,512-517`). Four paste-aware boxes verify email+code; success clears pending email and shows "You're all set" with "Go to sign in" only when `meta.loginAvailable` (`338-367,451-486`). Failures show the server message, refocus box 1, and apply 429 cooldowns. "Send a new code" re-posts the registration payload; "Use a different email" clears pending and returns to the form (`369-395`).

Login reads `/api/meta`; `loginAvailable` is true in mock or when a live login path is configured, false otherwise (`main.py:362-375`). False disables the form behind a clear notice (`login-form.tsx:53,121-126`). Enabled login validates, handles 429 and error focus, remembers session in localStorage by default else sessionStorage (`session.ts:127-150`), saves token+user and pushes `/account` (`login-form.tsx:55-97`). Mock checks an in-memory user table (`mock_provider.py:111-144`). Account renders loading, signed-out chooser, or profile with "Preview session" disclaimer, bookings placeholder and sign-out (`account-view.tsx:15-146`). Sign-out clears both storages and pushes home (`session.ts:152-161`; `site-header.tsx:50-54`).

Forgot password is always unavailable: `resetAvailable` is hard-coded false (`main.py:373`), the form disables with a notice (`forgot-password-form.tsx:47,116,168`), backend always returns 501 (`routers/auth.py:166-171`). Login still links to it (`login-form.tsx:166-171`), leaving a page whose only working control is Back.

**Breaks.**
- **S2 — OTP reload strands the user.** After refresh, `step` derives from stored email (`signup-form.tsx:257`) but the 18-field form, `hasPayload` and `serverMessage` are gone. The demo code hint disappears, resend is replaced by "Re-enter your details" (`593-604`), and re-entering opens an empty form while a pending OTP still exists. The UI forces the most expensive recovery.
- **S2 — Resend is a second registration.** It re-POSTs `/api/auth/register` (`369-375`); mock overwrites the pending record with the same OTP. No resend endpoint exists; live duplicate-email behaviour is unverified.
- **S2 — Mock mode promises email it never sends.** Done copy says "check your inbox for the next step" (`466-469`); mock verification says check mail for login information (`mock_provider.py:105-109`); FAQ repeats it (`pages.ts:37`). No mail is sent; the code was only the transient hint.
- **S2 — Demo accounts vanish on restart.** Mock users/tokens are process memory (`mock_provider.py:26-29`); after restart login returns 401, yet stored browser sessions still render "Signed in" (`account-view.tsx:53-82`). The preview label is honest; the login error is not.
- **S3 — Availability fails open.** If `/api/meta` errors, both forms stay enabled (`login-form.tsx:53`, `forgot-password-form.tsx:47`); live login then fails 501 only after typing (`upstream.py:108-111`). Signup's `=== false` check shows "Already have an account?" while meta is null (`signup-form.tsx:1134-1145`), even in plain live mode.
- **S3 — Auth pages ignore existing sessions.** No redirect when signed in; login always lands on `/account` (`login-form.tsx:96`), so signing in from a search/booking intent has no return path. Sign-out from results also dumps home. The 18-field form has no draft persistence.

## Journey map 3: header/footer/verticals/errors

**Header.** Five nav links, no About/Contact/FAQ (`site.ts:21-27`); Stays/Holidays/Visa carry "Soon" chips (`site-header.tsx:73,151`). "Flights" anchors to the home ticket, stays active on `/flights*`, and no `/flights` hub exists (`42-45`). Signed-in desktop shows "Hello, …" + Sign out; mobile shows My account/Sign out (`86-103,157-173`). Mobile disclosure closes on route change and Escape with focus restore (`25-40`) but has no focus trap, outside-click close or scroll lock. Before the client session resolves, desktop reserves an empty slot (`84-85`) while mobile shows Sign in then swaps to My account (`157`) — a visible flash.

**Footer.** Brand, three columns, contact block (`site-footer.tsx:11-83`). Contact is plain text plus placeholder disclaimer (`site.ts:13-19`); "Cancellation & refunds" targets `/terms#refunds`, which exists (`legal-page.tsx:38-45`). Footer is About/Contact/FAQ's only discovery path. Payments are labelled "Planned".

**Verticals/content.** Stays/Holidays/Visa render `VerticalPlaceholder`: "coming soon", three notes, search/signup CTAs (`vertical-placeholder.tsx:15,38-44`); widget tabs embed the same panel (`search-widget.tsx:463-479`). Offers are three static "Sample offer" cards with no redemption plus a search CTA (`offers/page.tsx:26-51`). About, Contact and FAQ are static and mostly candid; the one false note is FAQ's email-login claim. Terms/Privacy are marked "Placeholder draft" (`legal-page.tsx:46-54`). No local state is lost here.

**404/errors.** Root `not-found.tsx` ("Off the route map") and `error.tsx` use wordmark-only chrome with no header nav or footer (`9-46`, `21-45`); `global-error.tsx` is an inline fallback. None show a digest/reference. A signed-in user on a bad URL loses all navigation except home/search.

## Dead ends, leaks & honesty gaps

- **Dead ends (S1/S2):** destination cards → validation; OTP refresh → no resend/demo hint/empty form; booking without `sessionStorage`; resend re-registers; filtered-out round-trip fare still selectable via Continue; forgot-password page has no working action.
- **State leaks:** round-trip selection survives filter changes; old selections survive identical-query retry; mock sessions survive backend restart while logins do not; signup form state (including passwords, in memory) vanishes on refresh; `serverMessage` drives the demo hint and is lost on reload.
- **Honesty labels present:** home sample chip, "Sample offer" cards and "not redeemable", results sample banner and card chips, booking "not connected/cannot take payment", account "Preview session", auth availability notices, "coming soon" verticals, contact placeholders, legal draft labels.
- **Honesty gaps:** mock "check your inbox"/FAQ email claim; sample labels depend entirely on `data.sampleData` with no fallback (`flight-results.tsx:553`, `flight-card.tsx:151`); signup promises "Already have an account?" when meta is missing; live-mode meta failure lets users type into a 501 login; booking inputs look actionable but do nothing.

## Unimplemented reference capabilities (prioritized)

1. **P0 — Booking/payment submit:** passenger validation, persistence, seats/bags, PNR, payment (`booking-view.tsx:238-313`).
2. **P0 — Live login and server-checked sessions:** live 501 until login path configured (`upstream.py:108-111`); tokens are never validated or expired.
3. **P1 — Password reset:** 501 and permanently unavailable.
4. **P1 — Real resend endpoint and signup draft persistence:** required to make OTP recoverable; FAQ's email-login promise needs delivery.
5. **P1 — Search entry fixes:** default dates for cards/shared links, pax validation parity, a `/flights` search hub.
6. **P1 — Live inventory/fare rules/booking integration:** `sampleData` is the current stand-in.
7. **P2 — Multi-city:** remove or build.
8. **P2 — Account features:** bookings, saved travellers, invoices, individual accounts (`account-view.tsx:121-131`).
9. **P2 — Stays/holidays/visa, offers mechanics, final contact channels and legal text.**

## Files read

- `src/app/(site)/page.tsx`; `src/app/(site)/flights/{search,book}/page.tsx`; `src/app/(site)/{offers,about,contact,faq,terms,stays}/page.tsx`; `src/app/(site)/account/page.tsx`; `src/app/(site)/layout.tsx`; `src/app/auth/{login/page.tsx,layout.tsx}`; `src/app/{not-found,error,global-error}.tsx`
- `src/components/search/{search-widget,travellers-popover}.tsx`; `src/components/flights/{flight-results,flight-card,booking-view}.tsx`; `src/components/{site-header,site-footer,vertical-placeholder,legal-page,account-view}.tsx`; `src/components/auth/{signup-form,login-form,forgot-password-form,use-cooldown,pending-email}.tsx`
- `src/content/{site,pages}.ts`; `src/lib/{search-query,selection,session,use-session,api}.ts`
- `backend/app/{main,upstream (grep),mock_provider}.py`; `backend/app/routers/auth.py`
- `docs/understanding/03-home-search.md`
