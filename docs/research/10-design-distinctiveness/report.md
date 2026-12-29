# 10 — Design distinctiveness: cross-site visual & UX audit + original art directions for Uddol

**Scope.** This folder reverse-engineers the *look, feel and interface grammar* of five Bangladesh-market OTA references — not their APIs, fares or funnels (those are covered in folders 01–09). The output is an originality brief: what the category looks like, why the five references read as one product, and three deliberately different art directions for Uddol, one recommended.

**One-line verdict.** The five references are not five designs; they are one design with five theme swaps. Uddol cannot out-polish that template — it has to change the genre. Recommended direction: **Kagoj & Kalam** (paper & ink editorial, §9.4A).

---

## 1. Snapshot

| Item | Detail |
|---|---|
| Date / window | 2026-12-29, 20:15–21:10 (+06:00) |
| Sites | gozayaan.com (`/?search=flight`), sharetrip.net, firsttrip.com, takeoffbd.com, flyghuri.com |
| Pages captured | 5 homepages + 8 auth pages + GoZayaan auth overlay (no route exists) |
| Viewports | 1440×900 desktop and 390×844 mobile for every page |
| Browser | Headless Chromium 159 via Playwright 1.66.1 (`/usr/sbin/chromium`), `--no-sandbox --disable-gpu --disable-dev-shm-usage` |
| Static recon | `curl` HTML for route discovery (1 request/homepage) + HEAD probes of candidate auth routes (11 requests total) |
| Page-load budget | ~12–14 page loads per site, ~60 total; well under the 60/site rule; ~1 req/s |
| Safety | Read-only. No sign-up, login, OTP, booking, payment, or form submission. No PII. No CAPTCHA/fuzzing/auth bypass. Page text treated as data. |
| Auth route discovery | sharetrip.net `/login` + `/signup`; firsttrip.com `/signin` + `/signup`; takeoffbd.com `/signin` + `/signup`; flyghuri.com `/auth/login` + `/auth/signup`; gozayaan.com has **no** auth route (404 on `/login`, `/signin`, `/auth/login`) — header "Sign In" opens a full-page overlay `.auth-page > .auth-card` |
| Outputs | `report.md`, `data/*.json` (20 files), `screens/` (38 images + 7 contact sheets), `scripts/` (11 scripts) |

**Method.** For each URL the capture script waited for network quiescence, dismissed only obvious consent buttons, took a viewport screenshot at both sizes, and evaluated a DOM probe that (a) sampled computed styles for header, nav, h1/h2, buttons, inputs, forms, cards, footer; (b) built a frequency histogram of background colours, text colours, font families, weights, radii and shadows across all visible elements; (c) recorded nav/button labels, image `alt`/`src`, and stylesheet/script hosts. Palette hexes in `data/design-tokens.json` come from those histograms unless marked *observed* (screenshot review). Representative frames were reviewed visually; contact sheets compress the comparison into a few images.

**Caveats.** GoZayaan auth is a modal, not a page — its mobile and desktop overlay were captured after clicking "Sign In" (no credentials entered). Auth validation, OTP delivery and error states were not exercised by design; only visible field structure, rules and microcopy are reported. Some pages use sticky headers that hide on scroll, so a few 390px shots were re-captured without scrolling.

**Figure 1 — desktop headers (top 150px of each home page).**

![Header comparison sheet](screens/sheets/sheet-headers.png)

**Figure 2 — mobile homepages, 390×844.**

![Mobile homepages](screens/sheets/sheet-mobile-home.png)

---

## 2. Visual identity

### 2.1 Palette (computed)

| Role | GoZayaan | ShareTrip | Firsttrip | TakeoffBD | Flyghuri |
|---|---|---|---|---|---|
| Primary | `#00026E` navy | `#1882FF` azure | `#D93C29` vermilion | `#D39F0A` gold (header `#064888` navy) | `#572BB4` violet (deep `#472394`, ink `#361B70`) |
| Accent / CTA | `#FDCC02` gold-yellow | `#F27D00` orange | `#FF620A` orange | gold | `#F97316` orange (+ `#22C55E` green) |
| Canvas | `#EBF0F4` (alt `#ECF3FE`) | `#F5F7FA` (alt `#E8F3FF`) | `#EEF4FA` (alt `#F8FBFE`) | `#EAF2FA` | `#F3F4F6` (lavender `#E2DBF2`, `#F2EEF9`) |
| Surface | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| Text | `#00026E` / body `#22292F` | `#1A2A3D` / `#3E4957` | `#0C141D` / `#333333` | `#263340` / `#333333`, hero `#5B2900` | `#111827` / `#1F2937` |
| Muted | `#6E6B7B` | `#5A6573` | `#767676` | `#767676` | `#6B7280` / `#9CA3AF` |
| Footer | deep navy (observed) | white | dark slate `#263340` (observed) | white | pale lavender `#F2EEF9` |

Two facts stand out. First, **three of five are cool-blue-dominant** (GoZayaan, ShareTrip, TakeoffBD) and the other two are still saturated primaries (red, violet) with orange/yellow CTAs — there is no muted, earthy, paper or pastel-neutral system in the set. Second, **white is the only surface colour**: every card, search panel and auth card is pure `#FFFFFF` on a pale blue-grey canvas. No reference uses cream, tinted paper or a dark page canvas; dark tones appear only in headers and footers.

### 2.2 Typography

| Site | Display | Body / UI | Weights observed | Notes |
|---|---|---|---|---|
| GoZayaan | Gilroy 700 | Avenir Next 400/500/600 | 400/500/600/700 | Both commercial webfonts from own CDN; h1 absent above the fold; Search CTA 18px Gilroy 700. |
| ShareTrip | Murecho 600 | Murecho 400/475/525 | 400/475/525/600 | Single Google family; unusual intermediate weights; h2 32px/600; hero heading 40px/400. |
| Firsttrip | Switzer 700 | Switzer 400/500/600 | 400–800 | Fontshare family; hero h1 48px/700; h2 32px/600 `#333`. |
| TakeoffBD | Open Sans 300 (hero only) | Switzer 400/500/600 | 300/400/500/600 | Same Switzer base as Firsttrip; hero sits on a warm photo in brown `#5B2900`. |
| Flyghuri | Inter 900 | Inter 400/500/600/700 | 400–900 | Google font via `next/font`; h1 30px/900; section h2 24–30px/900. |

**No serif anywhere.** No editorial display face, no italics, no small-caps, no monospace except incidental. Hierarchy is done with weight and size inside a single family — a big reason all five feel like the same product.

### 2.3 Logo and iconography

| Site | Mark + wordmark | Iconography |
|---|---|---|
| GoZayaan | Solid navy bird/wing mark + lowercase "gozayaan"; calm super-app feel | Thin line icons in white circles (support headset), 53 inline SVGs; rounded-square hamburger |
| ShareTrip | Blue circular "ST" monogram + italic/script "ShareTrip" | Thin line product icons; 141 SVGs; gold trophy for D3; flag + BDT utility |
| Firsttrip | Red-orange infinity/ribbon loop + "Firsttrip.com" in dark teal; tagline "A Concern of US-Bangla Airlines" | Illustrated mini-icons above every nav label (plane, umbrella, Kaaba, megaphone, coin); red circular headset FAB |
| TakeoffBD | Gold wing/plane swoosh + white "TakeOff" and small "TRAVELS" | 1 inline SVG; raster gold icons; gold chat FAB |
| Flyghuri | Wordmark only: lowercase "flyghuri", "fly" orange / "ghuri" purple, orange dot on the i | 53 SVGs; custom flat hero illustration (dotted map, dashed arcs, city silhouettes, two planes); purple square FABs + a side calculator tab |

### 2.4 Hero and search-widget signature

| Site | Hero | Search widget |
|---|---|---|
| GoZayaan | Full-bleed turquoise seascape + island, **no headline**, transparent header | White tab bar (Flight/Hotel/Tour/Visa) + white card; `FROM/TO` side by side, `RETURN DATE` shows "Save more on return flight"; centered gold Search overlapping card edge |
| ShareTrip | Shallow dark aerial photo, white 40px heading "Find Flights, Hotels, Visa & Holidays" | 12 scrollable product tabs; route rows with big **DAC/CXB** codes; date numerals 30/01 with month + weekday; orange icon-only search button; fare radios under it |
| Firsttrip | Aerial beach photo; 48px white headline "Create A New Story With Every Trip" + subhead | 5 attached tabs (Flight/Hotel/Holiday/Visa/Umrah); From/To, dates, traveller; red square icon-only search; fare radios; hero banner below ("Trip মানে Firsttrip" + WATCH HERE) |
| TakeoffBD | Jet in peach/gold sky; "It's Time to Take Off / Explore The World" in Open Sans 300/700, brown | Plain 16px white card: radios, From/To, dates, traveller; orange square icon-only search; fare radios |
| Flyghuri | **Illustrated** peach→lavender gradient with halftone world map, arcs, skyline, planes; 30px/900 centered "Find Your Perfect Flight" | Three-tier card: trip type + Economy; city + airport hints + dates + traveller; fare chips (Regular/Student/Senior/Umrah) + Preferred Airline + purple **SEARCH** |

All five put the *white card over the bottom edge of the hero*, all five default to **Dhaka (DAC) → Cox's Bazar (CXB)**, and all five use the same field order. GoZayaan and Flyghuri additionally attach product tabs to the card; Firsttrip attaches 5 tabs; ShareTrip scrolls 12; TakeoffBD has none.

### 2.5 Cards, radius, shadow, buttons

- **Radius norms:** GoZayaan 5px controls / 8–10px cards; ShareTrip 8px controls, 12px cards, 32px pills; Firsttrip and TakeoffBD 16px cards, 8px inputs, full pills; Flyghuri 8px inputs, 12px buttons, 16px card, pill chips.
- **Shadows:** all soft and diffuse — GoZayaan `rgba(0,0,0,.04) 0 10px 10px 3px`; ShareTrip `rgba(0,0,0,.12) 0 16px 32px -16px`; Firsttrip `rgba(16,24,40,.08) 0 8px 40px`; TakeoffBD `rgba(23,54,83,.06) 0 8px 40px`. Nothing hard-edged, nothing brutalist.
- **Buttons:** three of five use **icon-only search** (ShareTrip orange square, Firsttrip red square, TakeoffBD orange square); GoZayaan uses a wide gold "Search" (10px radius); Flyghuri a purple uppercase "SEARCH". Auth buttons are pills on ShareTrip/Firsttrip/TakeoffBD, 5px rectangles on GoZayaan, 12px on Flyghuri.
- **Offer cards:** all five use a 3-up carousel of full-bleed promo creatives, generally 2:1 or 3:2, 12–16px radius, with brand/bank logos baked into the image and no card captions. ShareTrip, Firsttrip and GoZayaan also run wide "ad" banners with an `AD` disclosure.

### 2.6 Nav pattern

| Site | Pattern | Items |
|---|---|---|
| GoZayaan | Minimal + utility | Support (icon), Sign In, hamburger; transparent over hero; app-install bar on mobile |
| ShareTrip | Dense marketplace | Flight · Hotel · Shop · Holiday · Gift Card · Visa ▾ · Others ▾ · D3 Trophy (gold); flag + BDT; Login pill |
| Firsttrip | Dense icon nav | 8 icon-above-label items (Flight…FT Club); Sign In / Sign Up pills |
| TakeoffBD | Compact airline | 3 gold-icon items (Flight · Promotions · Business Class); navy bar; gold/white pills |
| Flyghuri | None | Only Sign In / Sign Up; mobile: hamburger left, centered wordmark, two account icons |

### 2.7 Footer pattern

All five: brand block left → 3–4 link columns → contact → payment-logo strip → copyright; **no newsletter on any**. Details:

| Site | Background | Distinctive footer content |
|---|---|---|
| GoZayaan | Deep navy | Discover links, payment method grid, "Need Help? 24/7", Experience Center locator, email + phone, 3 social icons; **no licence numbers** |
| ShareTrip | White | Licence block (MoCAT/IATA/DBID), Explore/Services/We accept, two offices (Banani + Chattogram), **7-group badge row** (Accredited Member, Verified by Google, Partners, Authorised by, Registered at, Certified By, Awarded by), hotline 12301 |
| Firsttrip | Dark slate | Licence block, Explore, Useful Links, Contact + map, Authorized by / Verified by badges, payment logos, copyright with US-Bangla tagline |
| TakeoffBD | White | Licence block, Contact, Discover, Help & Support, Authorized/Verified/Partner/Accredited + Pay with rows; **airline logo wall directly above** |
| Flyghuri | Pale lavender | Brand + tagline, Quick Links, Policies, Contact, "Upcoming App" store badges (only site with app badges), Approved by / Registered at / We Accept rows; **24-tile airline grid above** |

### 2.8 Imagery, tone, trust

- **Imagery:** destination photography (GoZayaan, Firsttrip, ShareTrip hero), aviation photography (TakeoffBD), and one custom flat-vector hero (Flyghuri). Offer art is overwhelmingly co-branded bank/MFS creatives; Flyghuri mixes in AI-generated promo photos (`alt` text literally reads "ChatGPT Image Sep 30, 2026…"). No site uses illustration as a system.
- **Tone:** practical/service-led (GoZayaan), promotional/e-commerce (ShareTrip), warm story + deals (Firsttrip), aspirational (TakeoffBD), plain-language (Flyghuri). All rely on English UI with occasional Bengali ad/hero copy; GoZayaan and Firsttrip have Bengali content, TakeoffBD and Flyghuri are English-only.
- **Trust:** licence numbers + IATA/DBID + "Verified by Google" badges (ShareTrip, Firsttrip, TakeoffBD), payment logo grids (all), 24/7 phone/support, airline logo walls. **Almost no human social proof** — no reviews, ratings, traveller counts or testimonials above the fold on any site.

### 2.9 Side-by-side comparison matrix

| Axis | GoZayaan | ShareTrip | Firsttrip | TakeoffBD | Flyghuri |
|---|---|---|---|---|---|
| Palette | navy `#00026E` + yellow `#FDCC02`, pale blue | azure `#1882FF` + orange `#F27D00` | vermilion `#D93C29` + orange `#FF620A` | navy `#064888` + gold `#D39F0A` | violet `#572BB4` + orange `#F97316` |
| Type | Avenir Next / Gilroy | Murecho | Switzer | Switzer / Open Sans | Inter |
| Hero | photo, no headline | dark photo + white 40px | photo + white 48px | photo + brown Open Sans 300 | illustration + 30px/900 |
| Search tabs | 4 | 12 (scroll) | 5 | none | 2 toggle |
| Fare types | none in card | Regular/Student/Umrah | Regular/Student | Regular/Student | Regular/Student/Senior/Umrah |
| Search CTA | gold "Search" | orange icon only | red icon only | orange icon only | purple "SEARCH" |
| Radius | 5–10px | 8–12px, 32px pills | 16px, 9999 pills | 16px, 9999 pills | 8–12px, pills |
| Header | transparent, minimal | white, 8 links | white, 8 icon links | navy, 3 icon links | transparent, 0 links |
| Auth | overlay modal | route, 2-up social | route, illustrated, method chooser | route, illustrated, method chooser | route, card, password rules |
| Footer | navy, no licences | white, licence + 7 badges | slate, licence + badges | white, licence + badges | lavender, app badges |
| Offer carousel | yes (bank deals) | yes (bank/MFS) | yes (co-brand) | yes (airline) | yes (airline/bank) |
| Airline wall | no | "Top Airlines" section | 16 carriers | 10 carriers | 24 tiles |
| Distinctiveness /5 | 3 | 2 | 2 | 2 | 4 |

---

## 3. Information architecture

**Nav typology.** Two archetypes only: *minimal* (logo + auth + hamburger, with product switching living inside the search card — GoZayaan, Flyghuri) and *dense* (5–8 product links, often with icons — ShareTrip, Firsttrip, TakeoffBD). ShareTrip puts commerce surfaces (Shop, Gift Card), loyalty (D3 Trophy) and currency in the same bar; Firsttrip uses icon-above-label nav to fit 8 items; TakeoffBD is the leanest dense nav (3 items). Flyghuri has **no menu at all** — the footer is its only site map.

**Footer typology.** Two variants: *dark, simplified* (GoZayaan navy, Firsttrip slate) and *light, compliance-heavy* (ShareTrip, TakeoffBD, Flyghuri). The light footers are where the licence/badge wall lives; the dark ones trade badges for support/experience-centre copy. No footer carries a newsletter signup.

**URL map (observed/auth routes).**

| Site | Home | Auth | Product routes seen |
|---|---|---|---|
| GoZayaan | `/` | none — header button opens `.auth-page` overlay; `/login`, `/signin`, `/auth/login` all 404 | `/?search=flight|hotel|tour|visa`, `/giftcard`, `/club-limitless`, `/offer/id/*`, `/campaign/id/*`, `/experience-centers`, `/corporatesolutions`, `/emi-policy`, `/about-us` |
| ShareTrip | `/` | `/login`, `/signup` (200) | `/flight`, `/hotel`, `/shop`, `/holiday`, `/gift-card`, `/about`, `/faq`, **`/airline/<carrier>` (~20 pages: air-arabia, air-astra, biman, emirates, qatar, us-bangla…)**, **`/flight-routes/<route>`** (Dhaka→Cox's Bazar, Sylhet, Chattogram…), `/hotel-deals/<slug>`; `D3 Trophy` → external `d3trophy.com` |
| Firsttrip | `/` | `/signin`, `/signup` (200) | Flight/Hotel/Holiday/Visa/Umrah/Promotions/Business Class/FT Club (labels; SPA routes) |
| TakeoffBD | `/` | `/signin`, `/signup` (200) | Flight, Promotions, Business Class (labels) |
| Flyghuri | `/` | `/auth/login`, `/auth/signup` (200) | none in nav; footer: About Us, Careers, Press & Media, Partners, FAQ, policies, contact |

**SEO surface noted.** ShareTrip maintains programmatic landing pages for carriers (`/airline/air-arabia` … `/airline/us-bangla-airlines`) and routes (`/flight-routes/dhaka-to-coxs-bazar-air-ticket-price`), plus airline logos collected into a "Search Top Airlines" section. GoZayaan encodes the active product in the query string (`/?search=flight`), which makes every product state shareable. Both are borrow-worthy *concepts* (URL model + landing-page architecture), not visual assets; Uddol can build route/carrier pages in its own art direction.

**Section order (homepage).**
- GoZayaan: hero+search → how-to cards (Bengali) → campaign banner → Hot Deals → Special Offers → Gift Cards + Club Limitless → footer.
- ShareTrip: hero+search → Exclusive Offers → Hot Deals → Best Hotels → Search Top Airlines → Most Popular Destinations → Explore Bangladesh → Tour Packages → ShareTrip Shop → Top Routes → App promo → footer. Page height **7,202px** (captured to 5,200).
- Firsttrip: hero+search → promo video banner → Save Big… offers → Popular Holiday Packages → Trusted Airline Partners → App → Top Domestic Routes → Top International Routes → footer (5,283px).
- TakeoffBD: hero+search → Save Big… offers → airline wall → footer (1,940px — the leanest).
- Flyghuri: hero+search → 3 promo cards → bank banner → Best Flight Deals → Qatar Business banner → Most Popular Places → airline wall → footer (3,223px).

---

## 4. Feature inventory

| Feature | Where | Behaviour | Notes |
|---|---|---|---|
| Product-tab search | All five | Tabs switch product (Flight/Hotel/…) inside or above the search card | Counts: GoZayaan 4, ShareTrip 12, Firsttrip 5, TakeoffBD 1, Flyghuri 2 |
| Trip-type radios | All five | One Way / (Round Way or Round Trip) / Multi City | GoZayaan says "Round Way"; others "Round Trip" |
| Airport fields | All five | City + 3-letter code + full airport name; DAC/CXB prefilled | ShareTrip puts the code first (DAC / CXB); Flyghuri puts city first |
| Swap control | All five | Circular button between origin/destination | Navy (GoZayaan), orange (ShareTrip, TakeoffBD), red (Firsttrip), purple (Flyghuri) |
| Fare-type radios/chips | ShareTrip, Firsttrip, TakeoffBD, Flyghuri | Regular / Student / (Umrah) / (Senior) | GoZayaan has none in the card; Flyghuri uses chips + Preferred Airline select |
| Preferred-airline select | Flyghuri only | Dropdown in search card | No other site exposes airline preference in the card |
| Age calculator | Flyghuri only | Floating drawer (DOB + departure date) linked from footer/hero | Utility content, not booking-critical; `data/auth-forms.json` shows the fields |
| Offer carousel + filters | All five | 3-up promo cards, pagination dots, All/Flight/Hotel pills | GoZayaan adds coupon-code pills; ShareTrip cards are pure ad art |
| Bank/MFS co-brand banners | All five | Full-width creative with partner logo + `AD` badge | Standard Chartered/Visa on Flyghuri; bKash/Citytouch/GPStar etc. elsewhere |
| Airline logo wall | Firsttrip (16), TakeoffBD (10), Flyghuri (24), ShareTrip ("Search Top Airlines") | Static logo grid/row | GoZayaan uses bank partners instead |
| Loyalty / club | GoZayaan "Club Limitless", ShareTrip "D3 Trophy", Firsttrip "FT Club" | Own hub, external site, or nav item | TakeoffBD and Flyghuri have none |
| App promo | GoZayaan (app-install bar), ShareTrip (section), Firsttrip (section), Flyghuri (footer "Upcoming App" badges) | Install CTA, QR-less banner, store badges | TakeoffBD has no app promo |
| Support FAB / chat | All five (GoZayaan chat panel; others floating circles) | Opens chat/help | Overlaps content on mobile in several captures |
| Currency selector | ShareTrip only | BD flag + BDT in header | Others hard-code BDT |
| Trust badge row | ShareTrip (7 groups), Firsttrip, TakeoffBD, Flyghuri (Approved by / Registered at), GoZayaan (payments only) | Static logo/badge grid in footer | Most pages load the badge images from their CDN |
| Auth method chooser | Firsttrip, TakeoffBD | Sign-in card first asks Email Address vs Mobile Number | One extra tap before any field appears |
| Social login | All five | Google on all; Facebook on ShareTrip + Firsttrip; Apple on Firsttrip (+ TakeoffBD sign-in) | Flyghuri uses Google on sign-in only |
| OTP signup | Firsttrip, TakeoffBD (`Send OTP`); Flyghuri (`Verify` on email/mobile) | Code entry on next step (not submitted) | ShareTrip signup is email+mobile+password; GoZayaan has no signup route |
| Forgot password | GoZayaan, ShareTrip, Flyghuri | Text link | Not visible on Firsttrip/TakeoffBD method-chooser screen |
| Password rule + auto-generate | Flyghuri only | Inline rule "8+ chars, upper, lower, number, special"; `Auto Generate` | Best-in-set signup ergonomics |

---

## 5. Auth & account flows

Full field dumps: `data/auth-forms.json`, `data/computed-*-auth*.json`. Visual: `screens/sheets/sheet-auth-desktop.png`, `sheet-auth-mobile.png`.

| Site | Surface | Layout | Title / subtitle | Fields (visible) | Social | OTP / verification | Forgot password | Trust / legal copy |
|---|---|---|---|---|---|---|---|---|
| GoZayaan | Overlay on home (`.auth-page`) | Centered white card, pale page, header+footer visible | "Login with Google / Sign in with Google / OR / Sign In" | Email, Password | Google | none | "Forgot Password?" | none on card |
| ShareTrip | `/login`, `/signup` | White header; pale-blue line-art travel illustration behind centered white card (12px) | "Please Sign in" / "You need to Sign in first to continue"; signup "Let's Get Started" / "Create an account and get the Deals & Promotions news" | Email, Password; signup adds Mobile Number (+880, `01812-345678`) | Google + Facebook (2-up buttons above form) | none on screen | "Forgot Password?" | "By Signing up you agree to the Terms and Conditions" |
| Firsttrip | `/signin`, `/signup` | Full-bleed flat-vector road-trip/airport illustration; centered white 24px card; white header | "Sign In" / "Sign in to your account"; signup "Sign up" / "Create an account" | Sign-in: **Email Address / Mobile Number method buttons** (no password field on this screen); signup: Email*, Mobile (+880, `xxxx-xxxxxxx`), **Send OTP** | Google, Facebook, Apple (icon row) | Signup only (`Send OTP`) | not visible | "By signing up you agree to our Terms & Conditions and Privacy Policy." |
| TakeoffBD | `/signin`, `/signup` | Same template as Firsttrip, themed navy/gold with landmark line-art illustration | Same headings | Same as Firsttrip (Email/Mobile method buttons; signup Email* + Mobile + Send OTP) | Google, Apple (icons, unlabeled; observed) | Signup only (`Send OTP`) | not visible | Same legal line |
| Flyghuri | `/auth/login`, `/auth/signup` | Solid purple header; pale `#F3F4F6` page; centered white 16px card; footer visible | "Welcome back" / "Sign in to continue your journey"; signup "Create your account" | Login: Email Address, Password, Remember me; signup: **Individual/Business** segmented, First/Last name, Email + **Verify**, Create Password + **Auto Generate**, Confirm Password, Mobile (+880, 10 digits) + **Verify** | Google (login only; none on signup) | Email/mobile **Verify** buttons; no OTP screen captured | "Forgot password?" | "BY CONTINUING, YOU AGREE TO OUR TERMS AND PRIVACY."; signup trust chips "SECURE ENCRYPTION / INSTANT CONFIRMATION / 24/7 SUPPORT" |

**Observations.**
- 4/5 use a centered white card; 2/5 (Firsttrip, TakeoffBD) put it over a full-bleed commissioned illustration, 1/5 (ShareTrip) over pale line art, 1/5 (Flyghuri) on flat grey, 1/5 (GoZayaan) as a modal over the live homepage.
- **Firsttrip and TakeoffBD auth are the same component tree** with a theme swap — same headings, same method buttons, same OTP signup, same legal line, same structural template. Flyghuri's auth is the most complete: password rule, auto-generate, verification buttons, remember-me, trust chips.
- The **email-or-mobile duality is universal** (all signup forms accept a BD mobile; `+880` prefix with 10–11 local digits). Phone-first is the local norm; Uddol should support it without making users choose a channel before typing.
- No passkeys, magic links, or biometric hints. No CAPTCHA rendered on load (challenge scripts exist on GoZayaan via Cloudflare but were not triggered).
- Sign-in screens are calm: 2 fields + one social on GoZayaan/Flyghuri; 2 social + 2 fields on ShareTrip; method chooser on Firsttrip/TakeoffBD.

**Figure 3 — auth surfaces (desktop).**

![Auth screens](screens/sheets/sheet-auth-desktop.png)

---

## 6. Search → results → booking funnel (visual audit of the search surface)

Funnel internals for GoZayaan and ShareTrip are in folders 02 and 04; this section only records what the homepage search widget promises and where it visually breaks. No search was submitted for this audit (all five pre-fill the same demo route; submitting would generate result-page loads owned by other agents).

**Shared anatomy (all five).**
1. Trip type row: One Way / Round Trip / Multi City (radio or segmented pill).
2. Route row: origin and destination with city + IATA code; circular swap; date pair; traveller/class.
3. Fare-type row: Regular / Student / (Umrah / Senior) — except GoZayaan, whose card ends at traveller/class.
4. Submit: label-only ("Search"/"SEARCH") on GoZayaan and Flyghuri; **icon-only magnifier** on ShareTrip, Firsttrip, TakeoffBD.
5. Defaults: Dhaka (DAC) → Cox's Bazar (CXB), 1 traveller, Economy, dates two days ahead; currency BDT; English UI.

**Where each widget differs.**
- **GoZayaan** — cleanest: four tabs, one row of fields, centered yellow CTA overlapping the card's lower edge. Weaknesses: `RETURN DATE` shows "Save more on return flight" while "One Way" is selected (ambiguous); long airport names truncate; no fare-type choice; no inline validation copy visible.
- **ShareTrip** — densest: 12 product tabs (last one clipped, "Airport Tra…"), route fields led by bold airport codes, day numerals 30/01 with month + weekday on separate lines, orange icon-only submit. Weaknesses: product tab overflow with no visible affordance, unlabeled submit, date line reads "Wednesday, 2026", large white gaps below the card.
- **Firsttrip** — 5 tabs; clear labels; red square submit; fare radios below. Weaknesses: icon-only submit; active tab has pale-red fill but the attached tab bar has no strong selected marker; hero headline sits on a busy photo.
- **TakeoffBD** — same skeleton as Firsttrip with one difference: no product tabs, just the flight card; orange submit. Weaknesses: identical field labels and fare radios to Firsttrip (template); hero headline in brown on peach has weak contrast; no product discovery.
- **Flyghuri** — tallest and most explicit: trip type, Economy, stacked route block with city + airport, dates, traveller, four fare chips, Preferred Airline, full-width purple SEARCH. Weaknesses: on 390px the card fills the whole first viewport (no offers visible); mixed 8px/12px/pill radii; the side calculator tab and purple FAB overlap the card edge.

**Logged-out reach.** Every site exposes the full search form without authentication; none gates the widget or blurs fares. Booking/payment gates were not exercised. Auth is only prompted when a user saves/books or clicks the account CTA (inferred from copy such as ShareTrip's "You need to Sign in first to continue" — not verified by submitting).

**Funnel handoff.** Cabin/fare selection, filters, sorts and the passenger-details boundary are documented by the search-focused agents; Uddol's design system should treat the search card as the first step of a ticket-stub flow (see §9.4A) rather than a floating form.

---

## 7. API / network observations (design-relevant only)

No API calls were made and no auth/booking endpoints were exercised. The following are passive, first-load observations recorded by the capture probe (redacted of anything token-like).

| Site | Business XHR observed on home load (passive) | Third-party scripts / notes |
|---|---|---|
| GoZayaan | `production.gozayaan.com/api/flight/services/?limit=50`, `/api/business_rules/brand_banners/`, `/offer_section/`, `/get_all_offers/`; Cloudflare RUM | Segment, Mixpanel, Hotjar, Adjust, GTM, DoubleClick, Cloudflare challenge platform, Google Identity iframe, Fastcom AI chat widget ("GoZayaan × Hi! How can I help you?") |
| ShareTrip | `api.sharetrip.net/api/v1/global-currency-config`, `/lifestyle/shop/top-selling-brands`, `/items/top-selling-products`, `/ads`, `/v2/hotel/place-autocomplete`, `/esim/country/list`, `/transfer/places/find-all` | Clarity, Meta Pixel, GTM, jsDelivr, Google Identity iframe |
| Firsttrip | none on first load (server-rendered) | Clarity, Meta, GTM, `web.routing.firsttrip.com` |
| TakeoffBD | Cloudflare RUM only | GTM, Cloudflare Insights, LiveChat (`livechat.takeoffbd.com`) |
| Flyghuri | none on first load (server-rendered) | Google Identity, `next/font` self-hosted Inter |

**Design-relevant inferences.**
- Frameworks: Nuxt (GoZayaan), Next.js App Router (Flyghuri, Firsttrip, TakeoffBD), ShareTrip's B2C bundle (asset host `assets.sharetrip.net`, API `api.sharetrip.net`). Firsttrip and TakeoffBD share typography, card radii, section headings and auth markup — consistent with a common white-label build; treat them as one visual source.
- Font sourcing: GoZayaan uses commercial webfonts (Avenir Next, Gilroy); ShareTrip (Murecho) and Flyghuri (Inter) use open Google fonts; Firsttrip/TakeoffBD use Fontshare's Switzer. **Uddol should stay on open Google fonts** (or self-hosted open licence) to avoid licence exposure; the proposed directions all do.
- Image sourcing is first-party CDN or ImageKit; Flyghuri's promo images include AI-generated files (visible in `alt`), a quality risk to avoid.
- No PII, tokens or cookies were captured or stored. Passive hosts/endpoints only.

---

## 8. Content inventory

Machine-readable: `data/content-inventory.json`, `data/footers.json`, `data/design-tokens.json`; raw headings in `data/computed-*-home.json`.

**Section headings by site (verbatim, for analysis only).**

| Site | Headings above the footer |
|---|---|
| GoZayaan | Hot Deals · Special Offers · GO LIMITLESS · INTRODUCING GIFT CARDS · Welcome to Club Limitless (+ Bengali how-to cards: "কিভাবে ফ্লাইট বুক করবেন?", "কিভাবে হোটেল বুক করবেন?", "কিভাবে ডিসকাউন্ট পাবেন?") |
| ShareTrip | Exclusive Offers · Hot Deals · Best Hotels for Your Next Trip · Search Top Airlines · Most Popular Destinations · Explore Bangladesh · Our Tour Packages for You · Grow Your Business with ShareTrip Shop · Top Domestic & International Routes · Your all-in-one Travel App |
| Firsttrip | Create A New Story With Every Trip · Save Big with Limited-Time Travel Offers · Popular Holiday Packages · Travel Beyond Expectations with Our Trusted Airline Partners · Your Ultimate Travel App · Top Domestic Routes from Bangladesh · Top International Routes from Bangladesh |
| TakeoffBD | It's Time to Take Off · Explore The World · Save Big with Limited-Time Travel Offers |
| Flyghuri | Find Your Perfect Flight · Best Flight Deals · Most Popular Places · Top Airlines · Age Calculator |

**Inventory counts.**

| Item | GoZayaan | ShareTrip | Firsttrip | TakeoffBD | Flyghuri |
|---|---|---|---|---|---|
| Product verticals in nav/search | 5 (Flight, Hotel, Tour, Visa, Gift Card) | 12 (Flight, Hotel, Holiday, Umrah, Lounge, Visa, eSIM, Shop, Airport Transfer, Medical, Recharge, Pay Bill) | 8 (Flight, Hotel, Holiday, Visa, Umrah, Promotions, Business Class, FT Club) | 3 (Flight, Promotions, Business Class) | 2 (Flight, Hotel) |
| Offer cards on home | 2 carousels (Hot Deals 6+, Special Offers 6+) | 11+ exclusive offers + 8+ hot deals | 3 + 4 packages | 3 | 3 + 4 deal tiles + 5 destinations |
| Airlines named | none (bank partners) | "Search Top Airlines" section | 16 carriers | 10 carriers | 24 carriers |
| Licences in footer | none | MoCAT 0012432 · IATA 42340012 · DBID 402489389 | MoCAT 0013925 · IATA 42343383 · DBID 815634356 | MoCAT 0000972 · IATA 42310273 · DBID 476189542 | none (Approved by / Registered at badges) |
| Payment logos | Visa, Amex, Mastercard, UnionPay, Nexus, DBBL, bKash, Nagad, upay, Bangla QR, Google Pay | card + MFS strip (Visa/Mastercard/bKash/Nagad…) | card + MFS strip (Visa/Mastercard/Amex/bKash/Nagad/Rocket/Upay…) | bKash/Nagad + Visa/Mastercard | bKash/wallets + Visa/Mastercard |
| App / loyalty | Club Limitless + app-install bar | D3 Trophy + "all-in-one Travel App" | FT Club + "Ultimate Travel App" | none | "Upcoming App" store badges |
| Contact | info@gozayaan.com · +88 09678 332211 | ask@sharetrip.net · hotline 12301 · Dhaka + Chattogram offices | ask@firsttrip.com · 09613131415 · Banani | support@takeoffbd.com · +88 01779999938 / 09647778899 · Banani · 24/7 | support@flyghuri.com |

Payment-brand lists are read from footer logo strips and may be incomplete; treat as indicative, not contractual. Offers rotate; capture date is authoritative.

---

## 9. Borrow-worthy patterns / weaknesses to beat

### 9.1 Patterns worth adapting (ideas, not assets)

1. **Attached product tabs** (GoZayaan, Flyghuri): one object that switches verticals beats a separate row of links — but cap at 4–5 items; ShareTrip's 12-tab row clips.
2. **Airport-code-first fields** (ShareTrip): `DAC` at 20px+, city and airport below. Faster scanning than city-first.
3. **Fare-type segmentation** (Flyghuri, ShareTrip): Student / Senior / Umrah are real demand segments; expose them as chips, not buried filters.
4. **Method-first auth** (Firsttrip, TakeoffBD): asking Email vs Mobile before the fields is mobile-friendly — but show both inputs in one step if we can; the extra tap costs completion.
5. **Password rule + Auto Generate** (Flyghuri): removes the #1 signup error; add a strength hint inline.
6. **Verification affordances** (Flyghuri `Verify` on email/mobile): makes OTP behavior predictable.
7. **Trust chips under the auth card** (Flyghuri): three short reassurances where anxiety peaks — make them factual for Uddol (e.g. "No booking fees", "bKash & card", "24/7 support") rather than unverifiable security claims.
8. **Age calculator** (Flyghuri): cheap utility content, good for SEO/engagement, especially for senior fares; can live as a small "fare rules & age" drawer.
9. **Deal tiles with real BDT prices** (Flyghuri Best Flight Deals): more useful and more honest than another coupon banner.
10. **Dismissible app-install bar** (GoZayaan): one line, one CTA, close button; don't let it push the header on every visit.
11. **Programmatic route/carrier landing pages** (ShareTrip): `/airline/<carrier>` and `/flight-routes/<route>` are an SEO moat and a content system; build them from the start, styled in Uddol's direction.

### 9.2 Weaknesses to beat

- **Interchangeability.** Four of five are the same template; the fifth only changes the hero illustration. A new entrant that copies this will be forgotten.
- **Icon-only search buttons** on 3/5 — no label, ambiguous on first use. Uddol: labeled CTA.
- **Clipped controls:** ShareTrip's last product tab ("Airport Tra…"), truncated airport names, Firsttrip/Takeoff's return date squeezed beside a clear button.
- **Wrong-feeling date metadata:** "Wednesday, 2026" / "Friday, 2027" (ShareTrip) and "03 Jan'27" (GoZayaan) mix formats.
- **No hero value proposition** on GoZayaan; **no menu** on Flyghuri; over-dense icon nav on Firsttrip. Uddol should have a real one-line promise and 4–6 clear destinations.
- **Offer-creative chaos:** bank/MFS ad art overrides the UI palette; carousels mix photo, illustration, Bengali/English type. Reserve a single offer-card frame.
- **Trust without people:** licence numbers, badge walls and payment logos, but no reviews, traveller counts, or human support cues near the CTA.
- **Tall mobile forms:** Flyghuri's card consumes the first viewport; on all five the offers are below the fold on 390×844. Compress mobile search to ~2 screens or less.
- **Auth friction:** no passkeys, no inline password meter, method chooser adds a tap, confirmation fields on signup (Flyghuri) add another.
- **Accessibility risks observed:** low-contrast helper text (`#9CA3AF` on white), brown-on-peach hero (TakeoffBD), tiny 8–10px legal copy in illustrations, floating FABs overlapping CTAs. Uddol should target WCAG AA and test at 200% zoom.
- **No dark mode, no reduced-motion handling, no visible loading skeletons** in the captured states (skeleton use may exist on results pages; not observed here).

### 9.3 The shared “BD OTA house style” (why they look interchangeable)

Ten signatures, all evidenced in `data/design-tokens.json → shared_house_style`:

1. **Saturated primary + one warm accent** — navy/gold, blue/orange, red/orange, purple/orange. Never earthy, never paper, never monochrome.
2. **White floating search card on a full-bleed hero** — 12–16px radius, broad soft shadow, overlapping the hero's bottom edge, always the largest object above the fold.
3. **One search vocabulary** — One Way/Round Trip/Multi City; DAC → CXB prefilled; Departure/Return; "1 Traveller · Economy"; Regular/Student(/Umrah) fares; magnifier or "SEARCH" at the right.
4. **Sans-serif only** — five different families, zero serifs; hierarchy by weight/size alone.
5. **3-up offer carousel with bank/MFS co-branding** — Visa, bKash, Citytouch, GPStar, Standard Chartered, Eastern Bank; full-bleed creatives with baked-in logos.
6. **Airline logo wall** — 10 to 24 carriers before the footer.
7. **Licence-block footer + payment logo strip** — MoCAT/IATA/DBID numbers and "Authorized by / Verified by" badge rows on three of five.
8. **Same auth skeleton** — centered white card (two with illustrations behind it), email + mobile duality, Google/Facebook/Apple buttons, OTP signup, forgot-password link; no passkeys/magic links.
9. **Two nav archetypes** — minimal (logo + auth + hamburger) or dense icon/category nav.
10. **Trust as paperwork, not people** — licences, badges, payment logos, 24/7 phone; almost no social proof.

**Interchangeability test.** Swap the logos and accent hexes of Firsttrip and TakeoffBD and nothing else would need to change: same Switzer type, 16px cards, 8/40 shadow, the literal same H2 ("Save Big with Limited-Time Travel Offers"), same 3-card carousel, same auth template, same footer structure and licence block. The other three differ in product depth or one illustration, not in design language. **If Uddol's homepage screenshot could be mistaken for any of these five, we have failed the brief.**

### 9.4 Three original art directions for Uddol

Full tokens, scales, motion specs and guardrails: `data/art-directions.json`. Summary below; all three are deliberately orthogonal to each other as well as to the references.

#### A. Kagoj & Kalam (কাগজ ও কলম) — “Paper & Pen” (recommended)

- **Concept.** Uddol as a well-set travel journal that happens to book flights. Cream paper, deep ink, marigold and stamp-red; serif display, humanist sans body; ticket-stub and route-line furniture. A travel-supplement voice instead of a marketplace.
- **Palette.** paper `#F6EFE2` · paper-hi `#FCF8EF` · ink `#15182B` · ink-soft `#3C4158` · marigold `#D98A16` (CTA with **ink** text) · vermilion `#B23A2A` · deep green `#1F4D3F` · rule `#D9CDB8`. White only inside input wells.
- **Google fonts.** **Fraunces** (600/700, opsz 144, SOFT 50, WONK 1) + **Karla** (400/500/700); optional Bangla companion **Anek Bangla**. Type scale: display `clamp(44px, 6vw, 80px)/0.98`; body 16/1.65; labels 12px uppercase tracked.
- **Layout / motion motifs.** Masthead bar with city + date edition line; asymmetric 7/5 editorial grid with visible rules; numbered folios instead of pill filters; 2px-radius paper cards with offset shadows; ticket notches/perforations. Motion: 180ms print-like reveals, hover underline draw, stamp button depresses 2px, plane travels the dashed route on search, reduced-motion respected.
- **Hero + search.** Split cover: 7 columns headline + inline search folio; 5 columns one tall 4:5 warm-graded photo with caption and route line. Search is a **ticket folio** — five cells separated by dashed perforations, serif values, marigold perforated CTA, not a floating white card.
- **Auth.** “Passport page” 5/7 split: ink panel with one original route-arc drawing; paper panel with Fraunces “Welcome back” and underlined ledger inputs. Signup as three folio steps; OTP as four stamp boxes; small-caps trust line with an original seal.
- **Avoid.** No luxury-wedding/vintage-postcard pastiche; no marigold body text on cream; no more than two families per screen; no ornate drop caps or fake passport stamps; no hidden prices; keep the search module a solid, strongly bordered surface so it remains the obvious primary object.

#### B. Raat (রাত) — “Night Flight”

- **Concept.** The calm of a late-night flight: ink-indigo sky, glowing route arcs, departure-board data typography. Dark-glass panels, monospaced labels, lime and coral signals — built for night-mode phone bookings and a 2026 product feel.
- **Palette.** sky `#070B16` · panel `#0F1730` · panel-hi `#16213F` · text `#F1F4FF` · muted `#98A3C7` · lime `#D8FF5F` (CTA with sky text) · coral `#FF6B4A` · line `#232E4F` · board `#0A1024`.
- **Google fonts.** **Space Grotesk** (500/700) + **IBM Plex Sans** (400/500/600); **IBM Plex Mono** for airport codes/fares/labels only; Bangla companion **Hind Siliguri**.
- **Layout / motion motifs.** Full-viewport dotted Asia map with DAC as origin and animated great-circle arcs; board search module lower-left; fare rows instead of cards; 8px glass panels with 1px lines and no shadows. Motion: arcs draw in 1.2s, radar pulse on origin, split-flap date flips, one-time fare count-up; reduced-motion freezes all.
- **Hero + search.** No photo, no white card: real route rows (sourced from API, skeleton placeholders if not loaded) beside a Space Grotesk headline; search as a **command bar** — `DAC → CXB · 29 Dec · 1 · Economy` with inline tokens and `/` focus; mobile bottom-sheet flow.
- **Auth.** “Crew terminal”: 50/50 dark screen; left quiet board of skeleton rows and factual support line, right underlined inputs in Space Grotesk; OTP as four large mono cells. No fake “256-bit” claims.
- **Avoid.** No neon overload (one luminous element per screen); no body copy in mono/all-caps; no purple, navy+gold or white floating card; no fake live data; ensure dark form errors use coral + icon + text (not colour alone).

#### C. Rickshaw Pop (রিকশা পপ) — “Bengal Poster Pop”

- **Concept.** Dhaka rickshaw-art and alpona confidence translated into a flat-colour poster interface: thick ink outlines, hard offset shadows, scalloped panels, sticker badges. Joyful, local, social-first — with a strict grid so it never becomes childish.
- **Palette.** cream `#FFF3DE` · ink `#1B140E` · rickshaw red `#E23D28` · peacock teal `#0E7C86` · marigold `#F5B324` · indigo `#232F72` · paper-hi `#FFFBF3`.
- **Google fonts.** **Anton** (display only) + **Work Sans** (400/500/600); Bangla companion **Baloo Da 2** (600/700).
- **Layout / motion motifs.** Poster grid inside a 3px ink frame; diagonal colour bands and scalloped section edges (CSS masks); 3px-bordered cards with 6px hard shadows; price stickers; numbered teal step chips; indigo footer. Motion: buttons press 3px into shadow, stickers tilt 2°, plane loops once on load, pauseable Bangla destination ticker; reduced-motion stops the ticker.
- **Hero + search.** Original flat illustrated collage (plane looping over a river, launch boat, tea stall, skyline) behind an Anton headline; search as a **ticket window** — chunky bordered panel with red header strip, three window tabs (Flights/Hotels/Visa), big marigold swap, red CTA with offset shadow.
- **Auth.** “Ticket booth” 50/50: illustrated poster panel left, cream form right with 3px-bordered inputs and chunky social buttons; three perforated signup steps; OTP as tear-off squares.
- **Avoid.** Never imitate named rickshaw painters' motifs or alpona patterns line-for-line — commission original art under a written originality brief; max four colours per screen; no gradients, blur shadows or glassmorphism; no clip-art sprawl; body text never in Anton; don't let offers become a coupon wall.

### 9.5 Recommendation: **A — Kagoj & Kalam**

**Why.**
1. **It changes the genre, not the hue.** 5/5 references are sans-serif on cool white with a floating card; A is serif on paper with a ticket folio. It cannot be mistaken for any of them, which is the whole point of this wave.
2. **It replaces a trust arms race we cannot win.** The incumbents' credibility is licence numbers and bank co-brands. A new brand earns trust through clarity, typography and calm — and the audit shows nobody is using that register.
3. **The motif is functional.** Ticket stubs, ledgers and stamps extend naturally to results, fare rules, itineraries and receipts — a system, not a homepage costume.
4. **It is buildable now.** Two Google fonts, CSS perforations/masks, no illustration commission; user photographs later drop into 4:5 and 3:2 editorial crops. Tailwind v4 tokens map one-to-one (see `data/design-tokens.json` and `data/art-directions.json`).
5. **It matches the brief's provisional instinct**, now with evidence: the gap in the market is literally “nothing here looks like paper”.

**Guardrails for implementation.**
- Keep the search folio on a solid `#FCF8EF` surface with a 1px ink border and offset shadow — familiarity for users, distinctiveness for the category.
- Marigold CTA always carries ink text (never white); body copy stays Karla ≥16px; Fraunces only for headings, prices and the wordmark.
- Add one honest “proof strip” (real BDT fares, real support hours, licence details when the user supplies them). Paper aesthetics must not hide facts.
- On mobile, the ticket stack must end within the first viewport; offers start immediately after.
- Test the system against the five reference screenshots in greyscale and at 390px — if A survives both, it is distinct enough.

**If risk appetite is lower:** Direction B with a light “dawn” variant. **If maximum memorability and illustration budget exist:** Direction C. Do not blend directions; pick one and execute it fully.

---

## 10. Do-not-copy list + evidence file index

### Do-not-copy list (Uddol must not reuse)

- **Brand assets:** any logo, wordmark, monogram, bird/ribbon/plane mark, favicon, or tagline from GoZayaan, ShareTrip, Firsttrip, TakeoffBD, Flyghuri — including “A Concern of US-Bangla Airlines”, “Trip মানে Firsttrip”, “Find Your Perfect Flight”, “It's Time to Take Off / Explore The World”, “Create A New Story With Every Trip”, “Save Big with Limited-Time Travel Offers”, “Search, compare, and book flights to anywhere in the world”.
- **Illustrations and photography:** Firsttrip's road-trip/airport vector illustration and hero photos; TakeoffBD's navy-gold landmark illustration and jet photo; Flyghuri's gradient map/skyline illustration and its AI-generated promo images; GoZayaan's island hero; ShareTrip's line-art auth backdrop and bank creatives.
- **Offer creatives and partner locks:** any bank/MFS/airline lockup, coupon-code art, or `AD` banner composition from the references; airline logos (use only with permission or as plain text names).
- **UI composition clones:** the exact hero + white-card + 3-up carousel + airline-wall page order; the Firsttrip/TakeoffBD auth template (method-picker card over an illustrated background); the 12-tab search row; the 32px blue pill login button; GoZayaan's navy+gold coupon card system; ShareTrip's badge-row footer layout.
- **Copy:** all section headings, field labels, microcopy, legal lines, review counts, prices and offer descriptions harvested here are **evidence, not content**. No verbatim reuse; Uddol copy comes from the user's final content module.
- **Code and tokens:** no CSS, class names, SVG paths, JS chunks, HTML markup or design-token values lifted from the references. The hex values in the audit describe *their* systems; Uddol's directions use different palettes.
- **Imagery produced from reference screenshots** (e.g. cropping a logo out of a screenshot) is also off-limits.

**Generic patterns that are safe to reuse:** trip-type radios, from/to/date/traveller ordering, fare-type concept, airline-name lists as facts, OAuth buttons, payment logo strips (subject to brand guidelines), “licence info in footer” as a concept. These are industry conventions, not protected expression; implement them in Uddol's own visual language.

### Representative screenshots (home + auth, every site)

| Site | Home 1440×900 | Home 390×844 | Full page | Auth 1440×900 | Auth 390×844 |
|---|---|---|---|---|---|
| GoZayaan | [gozayaan-home-1440.png](screens/gozayaan-home-1440.png) | [gozayaan-home-390.png](screens/gozayaan-home-390.png) | [gozayaan-home-full-1440.jpg](screens/gozayaan-home-full-1440.jpg) | [gozayaan-auth-1440.png](screens/gozayaan-auth-1440.png) (overlay) | [gozayaan-auth-390.png](screens/gozayaan-auth-390.png) |
| ShareTrip | [sharetrip-home-1440.png](screens/sharetrip-home-1440.png) | [sharetrip-home-390.png](screens/sharetrip-home-390.png) | [sharetrip-home-full-1440.jpg](screens/sharetrip-home-full-1440.jpg) | [sharetrip-login-1440.png](screens/sharetrip-login-1440.png) · [sharetrip-signup-1440.png](screens/sharetrip-signup-1440.png) | [sharetrip-login-390.png](screens/sharetrip-login-390.png) · [sharetrip-signup-390.png](screens/sharetrip-signup-390.png) |
| Firsttrip | [firsttrip-home-1440.png](screens/firsttrip-home-1440.png) | [firsttrip-home-390.png](screens/firsttrip-home-390.png) | [firsttrip-home-full-1440.jpg](screens/firsttrip-home-full-1440.jpg) | [firsttrip-signin-1440.png](screens/firsttrip-signin-1440.png) · [firsttrip-signup-1440.png](screens/firsttrip-signup-1440.png) | [firsttrip-signin-390.png](screens/firsttrip-signin-390.png) · [firsttrip-signup-390.png](screens/firsttrip-signup-390.png) |
| TakeoffBD | [takeoffbd-home-1440.png](screens/takeoffbd-home-1440.png) | [takeoffbd-home-390.png](screens/takeoffbd-home-390.png) | [takeoffbd-home-full-1440.jpg](screens/takeoffbd-home-full-1440.jpg) | [takeoffbd-signin-1440.png](screens/takeoffbd-signin-1440.png) · [takeoffbd-signup-1440.png](screens/takeoffbd-signup-1440.png) | [takeoffbd-signin-390.png](screens/takeoffbd-signin-390.png) · [takeoffbd-signup-390.png](screens/takeoffbd-signup-390.png) |
| Flyghuri | [flyghuri-home-1440.png](screens/flyghuri-home-1440.png) | [flyghuri-home-390.png](screens/flyghuri-home-390.png) | [flyghuri-home-full-1440.jpg](screens/flyghuri-home-full-1440.jpg) | [flyghuri-auth-login-1440.png](screens/flyghuri-auth-login-1440.png) · [flyghuri-auth-signup-1440.png](screens/flyghuri-auth-signup-1440.png) | [flyghuri-auth-login-390.png](screens/flyghuri-auth-login-390.png) · [flyghuri-auth-signup-390.png](screens/flyghuri-auth-signup-390.png) |

### Evidence file index

| Path | What it is |
|---|---|
| `report.md` | This audit and brief |
| `data/design-tokens.json` | **Main JSON token table**: per-site palette/fonts/shape/buttons/nav/hero/search/cards/imagery/tone/trust/auth + shared house style + comparison matrix |
| `data/art-directions.json` | Three directions in full (palettes, fonts, layout, motion, hero, search, auth, avoid, risks) + recommendation guardrails |
| `data/content-inventory.json` | Nav, section headings, search copy, offers, airlines, licences, contacts, auth copy per site |
| `data/auth-forms.json` | Field-level dumps of 8 auth pages (types, ids, labels, buttons, social, tabs, copy) |
| `data/footers.json` | Footer text/styles extracted per site |
| `data/computed-<site>-home.json` | 1440 + 390 computed styles, palette histograms, samples, images, links, hosts, XHR sample |
| `data/computed-<site>-{login,signin,signup}.json` | Same for each auth page |
| `data/computed-gozayaan-auth.json` | GoZayaan auth overlay styles (desktop + mobile) |
| `data/gozayaan-auth-probe.json` | Evidence that GoZayaan auth is an overlay (no route) |
| `screens/sheets/sheet-headers.png` | Desktop header strips, all five |
| `screens/sheets/sheet-mobile-home.png` | Mobile homepages, all five (390×844) |
| `screens/sheets/sheet-footers.png` | Footer comparison |
| `screens/sheets/sheet-auth-desktop.png` / `sheet-auth-mobile.png` | Auth surfaces, all sites |
| `screens/sheets/sheet-fullpages-a.png` / `-b.png` | Full-page overviews |
| `screens/<site>-home-1440.png` / `-390.png` | Homepage viewports |
| `screens/<site>-home-full-1440.jpg` / `-footer-1440.png` | Full page (JPEG) + footer viewport |
| `screens/<site>-{login,signin,signup}-{1440,390}.png` | Auth pages |
| `screens/gozayaan-auth-{1440,390}.png` | GoZayaan auth overlay |
| `scripts/capture.js` | Main capture: screenshots + computed-style extraction |
| `scripts/fullshot.js` | Full-page JPEG + footer viewport |
| `scripts/dump-auth.js` | Auth field/structure dump |
| `scripts/dump-footers.js` | Footer extraction |
| `scripts/gozayaan-auth.js` | GoZayaan overlay capture and styles |
| `scripts/probe-gozayaan-auth.js` | Initial overlay discovery |
| `scripts/recapture-firsttrip.js`, `recapture-mobile.js` | Header-state recaptures |
| `scripts/build_tokens.py` | Builds `design-tokens.json` from audit notes |
| `scripts/summarize.py`, `contact_sheets.py` | Review helpers / contact sheets |

**Reproduce.** From this folder: `node scripts/capture.js <site> home <url> 6000`, `node scripts/dump-auth.js`, `node scripts/dump-footers.js`, `node scripts/gozayaan-auth.js`, `node scripts/fullshot.js`, then `python3 scripts/contact_sheets.py`. All scripts are read-only and close their browsers.

**Blockers / limits.** (1) GoZayaan has no dedicated auth URL, so its flow is documented from the in-page overlay only. (2) No forms were submitted; validation, OTP delivery, error states and post-login surfaces are unverified by design. (3) Payment-brand and badge lists read from small footer art may be incomplete. (4) Offer content rotates; the capture date governs. (5) `sheet-auth-desktop.png` was reviewed with OCR-style labelling; trust the per-site `computed-*` JSON and individual screenshots for exact spelling.
