# 14 — Account, booking management, support & trust (public surfaces)

## Scope & method

Public read-only pass, **30 Dec 2026 22:50–23:30 (+06)**, across GoZayaan, ShareTrip, FirstTrip, TakeoffBD, FlyGhuri. No login/signup/OTP, passenger data, booking, payment or contact-form submission; no CAPTCHA bypass.

Local Node + `playwright-core` (`/usr/sbin/chromium`, headless 1440×900, one context): **24 reference document loads** (2 footer-discovery, 21 page probes, 1 FAQ interaction) plus 4 live server-side fetches via `web_extract` for Cloudflare-challenged GoZayaan/FirstTrip/FlyGhuri pages. Uddol checked live (7 local loads). Artifacts: `raw/14-{discover,pages,ft-faq-answers,uddol}.json`, `scripts/14_*.js`, `shots/14-*.jpg`. Prior evidence: reports 01, 03–08, 10 and `research/03,05,06,08`.

Limits: GoZayaan `/refund-policy`, `/corporatesolutions`, `/about-us` returned **Cloudflare 403** in headless Chromium; their live text came from `web_extract` (live fetch, not archive). No authenticated screens were entered, so post-login booking UIs and mutations are inferred from policy copy, route names and public shells.

## Functional spec (account/Auth surface, booking lookup, support/help/policies, trust & app/partner pages)

### Account/auth shells — no public booking lookup

**None of the five exposes anonymous PNR/manage-booking lookup.** Management is authenticated (web account or app), a 404, or portal-only.

| Site | Probe | Result |
|---|---|---|
| GoZayaan | `/my-bookings` | 200 **soft 404** (“404 / Page not found”). Auth: `/account/signin`, `/account/signup`, `/account/forgot-password` (email/password + Google, prior 01). Refund Policy: cancel/reissue inside app **“My Booking”**. |
| ShareTrip | `/my-bookings` | 200 **soft 404** (“Page Not Found!”, support@sharetrip.net). `/login`, `/signup`, `/forgot-password`; support article: login → profile → “My Reservations”. |
| FirstTrip | `/profile/my-bookings` | Lands on `/signin?callbackUrl=%2Fprofile%2Fmy-bookings`; `/profile`, `/profile/support` gated; same links in nav/mobile bottom bar. |
| TakeoffBD | `/profile/my-bookings` | Lands on `/signin?callbackUrl=%2Fprofile%2Fmy-bookings`; `/profile`, `/profile/support` gated; prior notes 307s and `/profile/my-bookings/{hotel,visa,holiday,umrah,…}` route names. |
| FlyGhuri | no public route | `/auth/login`, `/auth/signup`; portal routes only in bundle (`/reservations`, `/reissue/*`, `/support-ticket`, `/wallet`, `/pnr-import`; prior 08). |

GoZayaan’s indexed `/my-bookings/flight/FB-…` URLs are user-specific, not a lookup form.

### Cancellation / refund / reschedule

- **GoZayaan** (`/refund-policy`): airline cancellation/reissue policy; confirm/execute **48 h before departure** else no-show charge; submit in app **“My Booking”**, processed only after **user confirmation**; standard service charge; EMI charge deducted; refund = remaining after charges, to **original payment channel**; convenience charge on additions. Hotels: **My booking > Cancel**, no date change (cancel + rebook). Tours: `tours@gozayaan.com`; visa non-refundable once submitted.
- **ShareTrip** (`/promotions/Re-issue-Refund`): from **MY BOOKINGS** — **Date Change** (6 steps: Date Change → desired date → new flight → confirm payment → done); **Refund** (5 steps: Refund → passengers → get quotation → confirm & submit); **Void** (4 steps: Void → passengers → void; **same day as booking only**, otherwise refund). Some flights lack auto-refund and show a manual request button. No hold without payment.
- **FirstTrip** (`/faq`, answers opened live): **My Booking > Show More > Refund/Date Change**; fallback `ask@firsttrip.com`. Service charges: domestic refund **BDT 300/adult, 300/child, 0/infant**, reissue **200/200/0**; international refund **1,500/1,500/0**, reissue **500/500/0** (airline charges as per airline). Date change = airline fee + fare difference + service fee.
- **TakeoffBD** (`/refund-policy`, `/rescheduling-policy`, EN/BN): airline policy; airline fee + service fee; confirm **72 h before departure**; refund **3–10 days**; same payment form; MFS refunds incur cash-out fee; same-calendar-date flights excluded from payment void. Reschedule: email `support@takeoffbd.com` or **“support option on your portal”**; only after client approval; fare increases payable; child→adult reissue at adult fare; **Indigo/Air Arabia LCC not subject to void**; check-in closes 1.5 h intl / 1 h domestic; airline rules prevail.
- **FlyGhuri** (`/cancellation-reissue-policy`): airline policy; **48-hour rule**; explicit **user confirmation**; service charge; EMI deduction; refund after airline penalties/taxes/service charge to original channel; convenience charge on reissue payments. T&C §15: delete account via Profile > Manage Data, effective in 72 h; 18+, Bangladesh law (prior 08).

### Support / help / contact

- **GoZayaan**: no help centre; footer “Need Help? We’re here 24/7” (Messenger/call), `info@gozayaan.com`, `+88 09678 332211`, Experience Center locator, social icons; corporate demo form.
- **ShareTrip**: `support.sharetrip.net/en/` (Bangla `/bn/`): search, featured articles, **13 categories** (ST Pay, Stellar Card, Cars, Gift Card, Flights, Shop, Hotels, Visa, Holiday Package, General Information, T&Cs, Mobile Recharge, Pay Bill), article URLs `/en/article/{slug}-{id}/`, category URLs `/en/category/{slug}-{id}/`, search GET `/en/api/v1/articles/search/?search_query=`, chat/email CTA. Contact: `ask@sharetrip.net`, hotline **13701**, WhatsApp `+880 1958 391164`, Dhaka lounge + Chattogram office. `/faq` is a separate 10-tab bilingual (EN/BN) Q&A.
- **FirstTrip**: `/faq` has **31 visible accordion questions** in six groups (Flight 13, Payment 4, Baggage 5, Refund 4, Re-issue 3, Transit 2; prior counted 32). Answers load on click; refund/reissue/contact answers captured. Contact page `/about-us?id=contact_us`: form fields `firstName, lastName, email, phone, subject, message` + reCAPTCHA, GET action, “Send Message” (not submitted); `ask@firsttrip.com`, `09613131415`, Banani address; floating support FAB and gated `/profile/support`.
- **TakeoffBD**: `/faq` 13 Flight Qs only (same template/copy as FirstTrip’s Flight group). Contact page has the same 6-field + reCAPTCHA form. Footer: `support@takeoffbd.com`, `+88 01779999938`, `+88 09647778899`, “Office Hours: 24/7”, Banani address; portal support option referenced in rescheduling policy.
- **FlyGhuri**: `/faq` is a **“Coming Soon” placeholder**; support email `support@flyghuri.com`; `/about-us` phone/address and `/careers` mailto are prior evidence; no public help centre or form.

### Trust, legal, corporate/partner, apps, newsletter

- **GoZayaan**: no IATA/licence badge in footer; About publishes **DBID 819582297**, Singapore + Bangladesh offices, 24/7 channels, Singapore Travel Agents Act compliance. Footer: 11 payment marks (Visa, Amex, Mastercard, UnionPay, Diners, DBBL, TakaPay, bKash, Nagad, Upay, Tap), app deep link `gozayaan.go.link/hT5NR`, cookie notice, Terms/Refund/EMI/Privacy. `/corporatesolutions`: **GoZayaan PRO**, “200+ companies”, logo wall, savings calculator, testimonials, benefits (PRO rates, dedicated manager, policy/spend dashboards, credit, visa, meet & greet), demo form (Full Name, Company, Work Email, Phone +880, Monthly Travel Spend, Primary Travel Need: Domestic/International Flights, Visa, Hotels, Group Tours); reply within 24 h.
- **ShareTrip**: footer **MoCAT 0012432 · IATA 42340012 · DBID 402489389**; 7 accreditation groups (BASIS, e-CAB, PATA, Comodo, Google, IATA, D&B, ISO 9001, PCI DSS, Superbrand); 12 payment marks; iOS/Android badges (`apple.co/2Y0DdLx`, `tinyurl.com/y62lftzl`; IDs in prior 03).
- **FirstTrip**: **MoCAT 0013925 · IATA 42343383 · DBID 815634356**; IATA/Basis/ECAB/DBID/PCI badges; US-Bangla sister-concern lockup; 7 payment methods; app links. T&C 60 sections (refund §57, chargebacks §58, fraud §8, contact §60).
- **TakeoffBD**: **MoCAT 0000972 · IATA 42310273 · DBID 476189542**; Authorized/Verified/Partner/Accredited badge groups; payment marks; 24/7; app page; EN/BN refund/reschedule policies.
- **FlyGhuri**: badge-only **IATA** and **D&B** (profile link), **no licence numbers**; payments bKash/Nagad/Visa/Mastercard/Amex; `/partners` lists Sabre, Galileo, TPConnects, Air Arabia, AirAstra, Emirates, Oman Air, Ethiopian + `info@flyghuri.com`; “Upcoming App” badges link `#`; T&C 19 accordion sections.
- **Newsletter**: none of the five carries a subscribe form (consistent with prior 10); app promos exist on four (FG placeholder).

## Network/API observations

- **GoZayaan**: `GET production.gozayaan.com/api/flight/services/?limit=50` (200) on the soft-404 shell; Cloudflare challenge posts; Adjust attribution; no public account/booking API. `/my-bookings` is a client route rendering 404.
- **ShareTrip**: `api.sharetrip.net/api/v1/global-currency-config`, `/lifestyle/shop/*`, `/ads` (200); no booking API. Support search is a GET form to `/en/api/v1/articles/search/?search_query=`; Freshdesk-style slug+ID URLs.
- **FirstTrip**: NextAuth `GET /api/auth/session`; `b2c-api.firsttrip.com/flight/api/v1/GeneralPurpose/AirportsLastUpdateDate` + `GetAllAirportsForFrontEnd` (401 then 200 handshake); `?_rsc=` prefetch. FAQ answers are in the client/RSC payload — no per-answer API.
- **TakeoffBD**: mirrors FirstTrip (`b2c-api.takeoffbd.com/flight/api/v1/GeneralPurpose/*`, `/api/auth/session`, RSC, Cloudflare RUM). No account endpoint seen.
- **FlyGhuri**: pure RSC static pages, no XHR; prior 08 recorded `api.flyghuri.com/api/v1` and authenticated `wss://api.flyghuri.com/ws/chat/inbox/?token=`, plus `/v1/support-ticket`, `/v1/chat`, `/v1/notifications`.
- **Cross-site**: public account/booking APIs are not exposed. FT/TO reveal auth-session and API host paths; GZ/ST keep booking endpoints behind login/app.

## Uddol comparison (file refs)

Live match to baseline 10: `/account`, `/contact`, `/faq`, `/terms`, `/privacy`, `/about`, `/auth/forgot-password` all 200; `/account` signed-out CTA only; forgot-password disabled.

| Capability | References | Uddol today | Gap |
|---|---|---|---|
| Account shell | All auth-gated; profile menu; callbackUrl | `/account` public SSR+client; preview session `uddol.session.v1`; no protected layout (`account-view.tsx`) | **P1**: protect routes, server session, profile menu |
| Booking list/detail | FT/TO `/profile/my-bookings`; GZ app My Booking; ST My Reservations; FG `/reservations` | “My bookings” is a “Coming next” card (`account-view.tsx:121-131`); no route | **P0**: booking-management domain missing |
| PNR lookup | None public | None | **P2** optional secured lookup |
| Cancel/refund/reissue/void | All five, with steps/fees/rules | Only a sentence in `terms#refunds` (`pages.ts:65-69`) | **P0/P1**: no flow, quote, fees, status |
| Help/support | ST searchable 13-category centre; FT/TO 31/13 Q FAQs; GZ 24/7; FG placeholder | 5 static FAQs (`pages.ts:23-49`); email only; no form/chat/tickets | **P1**: help centre, category FAQ, ticket form |
| Contact | Phone/email/offices/WhatsApp/forms everywhere | `hello@uddol.example`, `+880 1XXX-XXXXXX`, “Dhaka, Bangladesh”; no `mailto:`/`tel:` (`site.ts:15-19`); no form | **P1 (PH-03)**: placeholders |
| Policies | FT 60-section T&C, FG 19, GZ refund/EMI, TO refund/reschedule | Terms 4 sections, Privacy 3, placeholder banner; only `terms#refunds` anchor | **P1**: real refund/cancel/reschedule/EMI, version/effective date |
| Trust | 4/5 publish MoCAT/IATA/DBID + badge walls; payment marks | `proofs = []` (`site.ts:32`); no badges/company data; text “Planned payment methods” (`site-footer.tsx:80`) | **P1 (audit P0 PH-01)**: no verifiable trust |
| Corporate/partner | GZ PRO + lead form; FG partners | None | **P2** |
| Apps | GZ deep link; ST/FT/TO stores; FG placeholder | None | **P3** |

## FastAPI/backend implications

1. **Sessions/protected routes.** Replace `uddol.session.v1` with server session (`httpOnly`, `Secure`, `SameSite`) or bearer+refresh; add `GET /api/auth/session`, `POST /api/auth/logout|refresh`, real forgot/reset (`backend/app/auth.py` forgot is 501), rate limits, 401 → `/auth/login?callbackUrl=…`; decide when `meta.resetAvailable` flips.
2. **Booking model + endpoints.** Tables: `bookings` (reference/PNR, status, channel, currency, totals), `booking_segments`, `passengers`, `payments`, `refunds`, `reissues`, `documents`, `audit_events`. Endpoints: `GET /api/bookings`, `/api/bookings/{id}`, `/ticket|invoice`; `POST /api/bookings/{id}/cancel-quote` → `{airlinePenalty, serviceFee, taxes, emiCharge, refundable}`; `POST …/cancel` (`confirm:true`, idempotency key); `POST …/reissue-quote|reissue`; `POST …/void` (same-day rule); `GET …/refund-status`. Optional `POST /api/bookings/lookup` with reference+last name/OTP, strict rate limit, masked data.
3. **State machine/money.** `pending_payment → ticketed → cancel_requested → refund_pending → refunded`; `reissue_requested → reissued`; `voided`; `no_show`. Persist actor, airline confirmation, amounts, original channel, EMI deduction, service fee, refund ledger; idempotent refunds reconciled with PSP webhooks; rules (48 h/72 h, LCC exclusions) in config; notifications on every transition.
4. **Support/content.** `POST /api/contact` or `/api/support/tickets` (name, email, phone, subject, category, bookingReference?, message, consent) with server validation, CAPTCHA, rate limit, email/CRM handoff and ticket ID. FAQ as data (`GET /api/faq`, `/api/faq/search?q=`) with BN fields if needed. `GET /api/site` for offices, hours, app links, payment methods, credentials; `GET /api/legal/{terms|privacy|refund|cancellation|rescheduling|emi}` with version/effective date. Block signup/render until `proofs` and final text exist.
5. **Corporate + supplier.** `POST /api/corporate/leads` (name, company, work email, phone, monthly spend, needs[], consent) → sales within 24 h. Provider adapters for cancel/reissue quote/execute and void with idempotent request IDs, async polling, retry, audit; integer minor units; no card data (PSP tokens).
6. **Privacy/security.** Mask PII in logs/URLs, encrypt documents, RBAC (agency staff vs traveller), audit export, deletion workflow (72 h target), CSRF on forms, anti-enumeration on lookup.

## Evidence, limits & open questions

**Evidence:** `raw/14-pages.json` (21 pages: status, final URL, headings, text, links, inputs/buttons, XHR), `raw/14-discover.json` (GZ/ST home links/footers), `raw/14-ft-faq-answers.json` (5 answers incl. fee table), `raw/14-uddol.json` (7 Uddol pages), 4 JPEG shots (`14-gz-refund`, `14-st-support`, `14-ft-faq`, `14-to-refund`), 4 scripts. Server-side live extraction: GZ refund/corporate/about, FT FAQ/terms, FG T&C. Prior: 01/03–08/10.

**Limits:** GoZayaan HTML 403’d Cloudflare in Playwright (only home + 404 shell loaded); its policy/corporate/about text lacks screenshots. No authenticated session anywhere, so booking screens, fee percentages and endpoint payloads are unobserved. ST `/faq` text truncated at 6.5k chars; Support Centre articles were not opened. FT: 5 answers expanded; TO FAQ answers not expanded (same template). No form submitted.

**Open questions:** What post-login booking screens/APIs exist (GZ app vs web, ST profile, FT/TO `/profile/support`, FG portal)? Is GZ’s indexed `/my-bookings/flight/{id}` web-accessible after login or app-only? What are real service-fee schedules, refund SLAs and void/EMI rules? Does Uddol target consumers, agencies, or both (determines whether PNR lookup is public or agency-scoped)? Who supplies licence numbers, staffed inbox/phone, office, final legal text and PSPs? Should launch ship account-only bookings + ticket form, or also a secured PNR lookup?
