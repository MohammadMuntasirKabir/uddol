#!/usr/bin/env python3
"""Assemble data/design-tokens.json from harvested computed-style JSON + manual audit notes."""
import json, os, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')

def load(name):
    with open(os.path.join(DATA, name)) as f:
        return json.load(f)

tokens = {
    "meta": {
        "project": "Uddol — design distinctiveness audit",
        "generated": "2026-12-29T20:55:00+06:00",
        "method": "Headless Chromium (Playwright 1.66.1, /usr/sbin/chromium 159) at 1440x900 and 390x844; computed styles sampled from DOM; palette histogram from visible elements; manual visual review of screenshots.",
        "preferred_source": "computed-<site>-home.json / computed-<site>-auth*.json (measured); values marked 'observed' come from screenshot review.",
        "disclaimer": "Read-only recon. No signup, login, booking, payment, or form submission was performed. Tokens describe public pages only."
    },
    "sites": {},
    "shared_house_style": None,
}

G = {
    "url": "https://gozayaan.com/?search=flight",
    "title": "GoZayaan",
    "framework_signals": ["Nuxt (_nuxt chunks)", "cdn.gozayaan.com base-v1.1.0.css", "imagekit.io media"],
    "logo": {
        "mark": "Solid navy bird/wing silhouette (rounded, friendly)",
        "wordmark": "lowercase 'gozayaan' in navy, geometric sans",
        "tagline": None,
        "vibe": "calm, minimal, 'super-app'"
    },
    "fonts": {
        "display": "Gilroy (600/700)",
        "body": "Avenir Next (400/500/600)",
        "google_fonts": False,
        "notes": "Both are licensed/webfont families loaded from own CDN; fallback Helvetica/Arial. No serif anywhere."
    },
    "colors": {
        "primary": "#00026E",
        "primary_text": "#FFFFFF",
        "accent": "#FDCC02",
        "accent_text": "#00026E",
        "background": "#EBF0F4",
        "background_alt": "#ECF3FE",
        "surface": "#FFFFFF",
        "text": "#00026E",
        "text_body": "#22292F",
        "muted": "#6E6B7B",
        "border": "#E3E8EF (observed)",
        "header_bg": "transparent over hero",
        "footer_bg": "#00026E (observed; deep navy)"
    },
    "shape": {
        "radius_control": "5px",
        "radius_button": "5px (nav) / 8px (offer CTA) / 10px (Search)",
        "radius_card": "10px",
        "radius_pill": "100px",
        "shadow_card": "rgba(0,0,0,0.04) 0 10px 10px 3px",
        "shadow_soft": "rgba(24,33,77,0.05) 0 20px 100px 10px",
        "border_style": "1px hairline light grey; low-contrast outlines"
    },
    "buttons": {
        "primary_cta": {"label": "Search", "bg": "#FDCC02", "fg": "#00026E", "radius": "10px", "font": "Gilroy 18/700", "padding": "15px 50px"},
        "auth": {"label": "Sign In", "bg": "#00026E", "fg": "#FFFFFF", "radius": "5px", "font": "Avenir Next 14/600"},
        "ghost": "Support: navy text + circular headset icon, no fill",
        "icon_button": "navy rounded-square hamburger (white bars)"
    },
    "nav": {
        "desktop": "Transparent header over hero: bird mark + wordmark left; Support, Sign In, hamburger right. No inline product links; product tabs live inside the search widget.",
        "mobile": "Dark app-install strip ('Get the app for a smoother experience' + yellow 'Use App' pill) above a white header: logo, support icon, Sign In, hamburger.",
        "sticky": "Sticky white bar with product links appears after scroll (observed in full-page capture)."
    },
    "hero": {
        "type": "full-bleed destination photograph",
        "subject": "turquoise sea + small green island, pale sky",
        "height": "650px desktop",
        "headline_on_hero": None,
        "treatment": "photo darkened only by the card's shadow; white tab bar + card float over horizon"
    },
    "search_widget": {
        "pattern": "floating white tab bar (4 tabs) + white card, overlapping hero bottom",
        "tabs": ["Flight", "Hotel", "Tour", "Visa"],
        "trip_types": ["One Way", "Round Way", "Multi City"],
        "fields": ["FROM (city + airport)", "TO (city + airport)", "swap circle", "DEPARTURE DATE", "RETURN DATE", "TRAVELER, CLASS"],
        "fare_types": "none visible in card (differentiator vs others)",
        "cta": "yellow 'Search' button centered, overlapping card bottom edge",
        "mobile": "product tab strip above card; FROM/TO side by side; dates 2-col; CTA centered full-width-ish"
    },
    "cards": {
        "offers": "white cards, 10px radius, left navy panel with partner logo + right copy + coupon code pill + yellow 'Learn More'; horizontal carousel",
        "how_to": "white cards with phone photo + Bengali heading + yellow label",
        "campaign": "full-width photo banner ('GO LIMITLESS') + two promo tiles (Gift Cards, Club Limitless)"
    },
    "imagery": {
        "style": "bright destination photography; phone-in-hand lifestyle; bank/partner branded offer panels; Bengali how-to content",
        "illustration": "almost none on home except icons; 53 inline SVG icons",
        "color_treatment": "saturated turquoise + golden yellow highlights"
    },
    "tone": {
        "voice": "practical, service-led, transactional",
        "evidence": ["Support", "Save more on return flight", "কিভাবে ফ্লাইট বুক করবেন?", "Club Limitless", "I Understand"],
        "localization": "English UI + Bengali how-to card headings"
    },
    "trust": {
        "on_home": ["24/7 support cue", "payment logo grid in footer", "Experience Center locator", "Club Limitless (loyalty)"],
        "licences": "none visible in footer (no MoCAT/IATA row)",
        "social_proof": "none above the fold; no ratings/review counts"
    },
    "auth": {
        "route": "No /login,/signin,/auth route (404). Opens in-page overlay (`div.auth-page > div.auth-card`) from header Sign In.",
        "layout": "centered white card over pale blue page, header + footer remain visible",
        "title": "Login with Google / Sign in with Google / OR / Sign In",
        "fields": ["Email", "Password"],
        "social": ["Google"],
        "cta": "navy 'Sign In' (5px radius)",
        "helpers": ["Forgot Password?", "Don't have an Account? Sign Up"],
        "notes": "Most utilitarian auth surface of the five; no OTP, no tabs, no illustration."
    },
    "signature_moves": ["navy + golden-yellow identity", "photo hero with no headline", "multi-product tab bar attached to search card", "coupon-code offer cards", "Club Limitless / Gift Card upsells"],
    "weaknesses_observed": ["transparent header contrast depends on image", "dense horizontal form at 1440", "cookie banner covers how-to cards", "no visible trust markers near CTA", "no Apple social login"]
}

S = {
    "url": "https://sharetrip.net/",
    "title": "ShareTrip: Book Air Tickets, Hotels, Packages Online",
    "framework_signals": ["Next.js-like B2C web bundle", "assets.sharetrip.net images", "Google Identity iframe"],
    "logo": {
        "mark": "Blue circular 'ST' monogram",
        "wordmark": "italic/script 'ShareTrip' in azure blue",
        "tagline": None,
        "vibe": "marketplace/fintech, energetic"
    },
    "fonts": {
        "display": "Murecho 600",
        "body": "Murecho 400/475/525",
        "google_fonts": True,
        "notes": "Single family for everything; Murecho is a Google Font. Weights used unusually (475/525) for subtle hierarchy."
    },
    "colors": {
        "primary": "#1882FF",
        "primary_text": "#FFFFFF",
        "accent": "#F27D00",
        "accent_text": "#FFFFFF",
        "background": "#F5F7FA",
        "background_alt": "#E8F3FF",
        "surface": "#FFFFFF",
        "text": "#1A2A3D",
        "text_body": "#3E4957",
        "muted": "#5A6573",
        "border": "#D8E1EB",
        "header_bg": "#FFFFFF",
        "footer_bg": "#FFFFFF"
    },
    "shape": {
        "radius_control": "4px / 8px",
        "radius_button": "32px (pill) header; 8px form; 4px tabs",
        "radius_card": "12px",
        "radius_pill": "32px",
        "shadow_card": "rgba(0,0,0,0.12) 0 16px 32px -16px",
        "shadow_small": "rgba(16,24,40,0.08) 0 2px 12px",
        "border_style": "1px #D8E1EB on inputs; mostly borderless cards"
    },
    "buttons": {
        "primary_cta": {"label": "Search Flight (icon-only magnifier on desktop)", "bg": "#F27D00", "fg": "#FFFFFF", "radius": "8px"},
        "auth": {"label": "Login", "bg": "#1882FF", "fg": "#FFFFFF", "radius": "32px", "font": "Murecho 14/525"},
        "secondary": "pale-blue filled dropdown pills (1 Traveller / Economy)",
        "tertiary": "text links with 4px active underline in orange"
    },
    "nav": {
        "desktop": "White header, ~1120px rail: logo left; 8 links (Flight, Hotel, Shop, Holiday, Gift Card, Visa, Others, D3 Trophy in gold); BD flag + BDT; blue Login pill. No visible active underline.",
        "mobile": "White header: hamburger left, centred logo, BD flag + BDT right; product tabs scroll horizontally inside the card.",
        "sticky": "White; no shadow"
    },
    "hero": {
        "type": "shallow dark photographic band (aerial water/storms) with white heading top-left",
        "headline": "Find Flights, Hotels, Visa & Holidays",
        "headline_style": "Murecho 40px/400 white",
        "treatment": "mostly covered by the search card; no hero CTA"
    },
    "search_widget": {
        "pattern": "oversized white card (12px radius, wide soft shadow) overlapping dark hero",
        "tabs": ["Flight", "Hotel", "Holiday", "Umrah (New)", "Lounge (New)", "Visa", "eSIM (New)", "Shop", "Airport Transfer", "Medical", "Recharge", "Pay Bill"],
        "trip_types": ["One Way", "Round Trip", "Multi City"],
        "fields": ["DAC airport code + city + country", "CXB airport code + city + country", "swap", "day/month/year dates", "1 Traveller / Economy pale pills"],
        "fare_types": ["Regular Fare", "Student Fare", "Umrah Fare"],
        "cta": "icon-only orange square magnifier at right of field row",
        "mobile": "stacked full-width From/To rows, 2-col dates, orange full-width 'Search Flight', fare radios below"
    },
    "cards": {
        "offers": "3-up 2:1 full-bleed ad creatives (bank/fintech art), 12px radius, no captions; pagination dots; 400+ px gaps between sections",
        "sections": ["Exclusive Offers", "Hot Deals", "Best Hotels", "Search Top Airlines", "Most Popular Destinations", "Explore Bangladesh", "Tour Packages", "ShareTrip Shop", "Top Routes", "App promo"]
    },
    "imagery": {
        "style": "co-branded bank/MFS campaign art mixed with hotel/resort photography and destination tiles; inconsistent creative styles inside one carousel",
        "illustration": "small flat line icons; 141 inline SVGs (most are decorative/icons)",
        "color_treatment": "navy/blue-dominated ads; occasional green/red brand cameos"
    },
    "tone": {
        "voice": "promotional e-commerce: deals, cashback, coupons, 'Shop', loyalty ('D3 Trophy')",
        "evidence": ["Exclusive Offers", "Hot Deals", "BKASHSTAY coupon", "Grow Your Business with ShareTrip Shop", "Your all-in-one Travel App"],
        "localization": "English UI; Bengali ad creative text (bKash) mixed in"
    },
    "trust": {
        "on_home": ["footer licence block", "7 trust badge groups", "two office addresses", "hotline 12301", "WhatsApp"],
        "licences": ["MoCAT Certificate No.: 0012432", "IATA Certificate No.: 42340012", "DBID License No.: 402489389"],
        "social_proof": "hotel review counts deeper in page (e.g. '5 (431 reviews)'); no homepage testimonials"
    },
    "auth": {
        "route": "https://sharetrip.net/login and /signup",
        "layout": "white header; pale blue line-art travel illustration behind centered white card; 12px radius",
        "title": "Please Sign in — You need to Sign in first to continue",
        "fields": ["Email", "Password"],
        "signup_fields": ["Email", "Mobile Number (+880, placeholder 01812-345678)", "Password"],
        "social": ["Google", "Facebook"] ,
        "cta": "blue 'Sign In' / 'Sign Up' (8px radius, 16px)",
        "helpers": ["Forgot Password?", "Don't have an account? Sign Up", "By Signing up you agree to the Terms and Conditions"],
        "notes": "OTP not on first screen; Google/Facebook 2-up above the email form; signup adds mobile only."
    },
    "signature_moves": ["blue + orange dual accent", "oversized search card with 12 scrollable products", "airport-code-first fields (DAC/CXB)", "bank co-branded offer carousel", "licence + badge-heavy white footer"],
    "weaknesses_observed": ["clipped product tabs (Airport Tra…)", "unlabeled icon-only search button", "date metadata reads 'Wednesday, 2026'", "offer creatives clash with product UI", "no trust/social proof near CTA"]
}

F = {
    "url": "https://firsttrip.com/",
    "title": "Firsttrip | Flights, Hotels, Holidays, Visa, Umrah, & More",
    "framework_signals": ["Next.js App Router (image?url= CDN optimizer)", "cdn.firsttrip.com assets"],
    "logo": {
        "mark": "Red-orange infinity/ribbon loop",
        "wordmark": "'Firsttrip.com' dark teal/navy",
        "tagline": "A Concern of US-Bangla Airlines (red, under wordmark)",
        "vibe": "warm, family/consumer app, airline-backed"
    },
    "fonts": {
        "display": "Switzer 700 (hero h1 48px)",
        "body": "Switzer 400/500/600/800",
        "google_fonts": False,
        "notes": "Fontshare family, single family; h2 32px/600 #333; pill buttons 16px/600."
    },
    "colors": {
        "primary": "#D93C29",
        "primary_text": "#FFFFFF",
        "accent": "#FF620A",
        "accent_text": "#FFFFFF",
        "background": "#EEF4FA",
        "background_alt": "#F8FBFE",
        "surface": "#FFFFFF",
        "text": "#0C141D",
        "text_body": "#333333",
        "muted": "#767676",
        "border": "#E5E7EB",
        "header_bg": "#FFFFFF",
        "footer_bg": "#263340 (dark slate, observed)"
    },
    "shape": {
        "radius_control": "8px",
        "radius_button": "9999px (pills) / 8px (OTP send)",
        "radius_card": "16px; 24px auth card",
        "radius_pill": "9999px",
        "shadow_card": "rgba(16,24,40,0.08) 0 8px 40px",
        "border_style": "1px #E5E7EB inputs; soft shadow cards"
    },
    "buttons": {
        "primary_cta": {"label": "Search (icon-only magnifier, red)", "bg": "#D93C29", "fg": "#FFFFFF", "radius": "8px"},
        "auth": {"label": "Sign In", "bg": "#D93C29", "fg": "#FFFFFF", "radius": "9999px", "font": "Switzer 16/600"},
        "secondary": "Sign Up: white pill, 1px red border, red text",
        "support": "floating red circle with white headset"
    },
    "nav": {
        "desktop": "White header: logo + US-Bangla tagline; 8 icon-above-label links (Flight, Hotel, Holiday, Visa, Umrah, Promotions, Business Class, FT Club); Sign In / Sign Up pills. Active red underline on Flight.",
        "mobile": "White header: hamburger left, logo + US-Bangla tagline, Sign In / Sign Up pills right; product tabs scroll inside the card.",
        "sticky": "Yes, white"
    },
    "hero": {
        "type": "full-bleed aerial beach photograph",
        "headline": "Create A New Story With Every Trip",
        "subhead": "Flight, Hotel, Holiday, Visa & Umrah at your fingertips",
        "headline_style": "Switzer 48px/700 white, left-aligned",
        "treatment": "headline sits directly on photo, left; search card overlaps bottom; below it a 5:1 promo banner ('Trip মানে Firsttrip' + 'WATCH HERE')"
    },
    "search_widget": {
        "pattern": "white 16px card with attached tab bar (5 tabs: Flight, Hotel, Holiday, Visa, Umrah)",
        "trip_types": ["One Way", "Round Trip", "Multi City"],
        "fields": ["From (Dhaka/DAC)", "To (Cox's Bazar/CXB)", "swap", "Departure date", "Return date", "Traveller, Class"],
        "fare_types": ["Regular Fare", "Student Fare"],
        "cta": "red rounded-square icon-only Search at far right",
        "mobile": "stacked; fare radios below traveller; red full-width-ish Search"
    },
    "cards": {
        "offers": "3-up dark-teal promo image cards with co-brand logos (citytouch, GPStar, Orange), big % numbers in yellow; 16px radius; filter pills All/Flight/Hotel",
        "sections": ["Save Big with Limited-Time Travel Offers", "Popular Holiday Packages (Male, Kuala Lumpur, Bangkok, Singapore from BDT …)", "Trusted Airline Partners", "Your Ultimate Travel App", "Top Domestic Routes", "Top International Routes"]
    },
    "imagery": {
        "style": "photo + poster graphics: aerial beaches, smiling multi-generational travelers, airplane cabins; bright tropical colors; Bengali/English hero lockup",
        "illustration": "inline icon set above nav labels (airplane, umbrella, Kaaba, megaphone, coin), 14 SVGs total",
        "color_treatment": "red primary + dark teal promo cards + yellow/orange accents"
    },
    "tone": {
        "voice": "warm, story-led, family/deal-oriented",
        "evidence": ["Create A New Story With Every Trip", "Trip মানে Firsttrip", "Save Big with Limited-Time Travel Offers", "Travel Beyond Expectations with Our Trusted Airline Partners"],
        "localization": "bilingual Bengali/English hero campaign; English UI"
    },
    "trust": {
        "on_home": ["US-Bangla Airlines tagline", "16-carrier airline wall", "licence block in footer", "Authorized by / Verified by badges", "payment logos"],
        "licences": ["MoCAT Certificate No: 0013925", "IATA Certificate No: 42343383", "DBID License No: 815634356"],
        "social_proof": "none above the fold"
    },
    "auth": {
        "route": "https://firsttrip.com/signin and /signup",
        "layout": "full-bleed flat-vector road-trip/airport illustration (red car, luggage, waving traveler, teal/coral shapes) with centered white 24px card; white header",
        "login_title": "Sign In — Sign in to your account",
        "login_controls": ["Email Address (method button)", "Mobile Number (method button)", "Or Sign In with: Google, Facebook, Apple", "Don't have an account? Sign up!"],
        "signup_title": "Sign up — Create an account",
        "signup_fields": ["Email*", "Mobile Number (+880, xxxx-xxxxxxx)", "Send OTP"],
        "social": ["Google", "Facebook", "Apple"],
        "cta": "red pill 'Sign Up' / method buttons",
        "helpers": ["Already have an account? Sign in", "By signing up you agree to our Terms & Conditions and Privacy Policy."],
        "notes": "Sign-in is a 2-step method chooser (email or mobile), not a password form on screen 1. Signup is OTP-based, no password field."
    },
    "signature_moves": ["red + teal + yellow palette", "icon-per-nav-item header", "illustrated full-bleed auth background", "poster-style Bengali/English hero banner", "16-airline logo wall"],
    "weaknesses_observed": ["nav is dense and icon-heavy", "sign-in needs 2 taps before any input", "bottom-right chat FAB competes with CTAs", "carousel ads mix styles", "hero photo + white 48px text contrast is borderline"]
}

T = {
    "url": "https://takeoffbd.com/",
    "title": "Takeoff | Flights",
    "framework_signals": ["Next.js App Router (image?url=)", "cdn.takeoffbd.com assets"],
    "logo": {
        "mark": "Gold wing/airplane swoosh",
        "wordmark": "'TakeOff' white with small 'TRAVELS' beneath; tiny tagline",
        "tagline": None,
        "vibe": "corporate airline/travel agency"
    },
    "fonts": {
        "display": "Open Sans 300 (hero h1 only)",
        "body": "Switzer 400/500/600",
        "google_fonts": "Open Sans is Google; Switzer is Fontshare",
        "notes": "Same design system as Firsttrip; Open Sans only for the hero heading."
    },
    "colors": {
        "primary": "#D39F0A",
        "primary_text": "#FFFFFF",
        "accent": "#064888",
        "accent_text": "#FFFFFF",
        "background": "#EAF2FA",
        "background_alt": "#FFFCF5",
        "surface": "#FFFFFF",
        "text": "#263340",
        "text_body": "#333333",
        "muted": "#767676",
        "border": "#E5E7EB",
        "hero_headline": "#5B2900",
        "header_bg": "#064888",
        "footer_bg": "#FFFFFF"
    },
    "shape": {
        "radius_control": "8px",
        "radius_button": "9999px (pills)",
        "radius_card": "16px; 24px auth card",
        "radius_pill": "9999px",
        "shadow_card": "rgba(23,54,83,0.06) 0 8px 40px",
        "border_style": "1px #E5E7EB; soft shadows"
    },
    "buttons": {
        "primary_cta": {"label": "Search (icon-only, gold)", "bg": "#D39F0A", "fg": "#FFFFFF", "radius": "8px"},
        "auth": {"label": "Sign In", "bg": "#D39F0A", "fg": "#FFFFFF", "radius": "9999px", "font": "Switzer 16/600"},
        "secondary": "Sign Up: white pill, gold border/text",
        "support": "floating gold/orange circle with chat icon"
    },
    "nav": {
        "desktop": "Solid navy (#064888) bar: gold mark + white wordmark; 3 icon+label links (Flight, Promotions, Business Class) with gold icons; gold Sign In + white Sign Up pills.",
        "mobile": "Navy bar: hamburger left, logo, Sign In / Sign Up pills right; no product tabs in the card.",
        "sticky": "Yes; a navy logo/Log In strip repeats above the airline wall"
    },
    "hero": {
        "type": "full-bleed aviation photograph (jet in blue sky, warm peach/gold horizon)",
        "headline": "It's Time to Take Off / Explore The World",
        "headline_style": "Open Sans 300/700, #5B2900, centered",
        "treatment": "photo fades to pale page; white search card overlaps bottom; no hero CTA"
    },
    "search_widget": {
        "pattern": "white 16px card, centered, 3 radio rows + field row",
        "trip_types": ["One Way", "Round Trip", "Multi City"],
        "fields": ["From", "To", "swap (orange circle)", "Departure", "Return (clear ×)", "Traveller, Class"],
        "fare_types": ["Regular Fare", "Student Fare"],
        "cta": "orange square icon-only Search at right",
        "mobile": "stacked, 2-col dates, orange Search; fare radios"
    },
    "cards": {
        "offers": "3-up photo/poster offer cards (China Southern 16%, Canton Fair, Student Deal 10% + 23KG), 16px radius, single 'All' pill",
        "sections": ["Save Big with Limited-Time Travel Offers", "airline logo wall (10 carriers)", "footer"]
    },
    "imagery": {
        "style": "aviation photography with warm gold/peach grade; partner airline campaign art; one student traveler photo",
        "illustration": "1 inline SVG; icons are raster images",
        "color_treatment": "navy + gold + peach"
    },
    "tone": {
        "voice": "aspirational + deal-led, short",
        "evidence": ["It's Time to Take Off", "Explore The World", "Save Big with Limited-Time Travel Offers"],
        "localization": "English only"
    },
    "trust": {
        "on_home": ["airline logo wall", "footer licence block", "Authorized by / Verified by / Partner by / Accredited Member badges", "payment logos", "24/7 office hours"],
        "licences": ["MoCAT Certificate No: 0000972", "IATA Certificate No: 42310273", "DBID License No: 476189542"],
        "social_proof": "none"
    },
    "auth": {
        "route": "https://takeoffbd.com/signin and /signup",
        "layout": "same template as Firsttrip: full-bleed dark navy illustrated travel scene (Eiffel/Liberty/pagoda/plane/balloon in gold line art) + centered white 24px card; navy header",
        "login_title": "Sign In — Sign in to your account",
        "login_controls": ["Email Address (gold method button)", "Mobile Number", "Or Sign In with: Google, Apple", "Don't have an account? Sign up!"],
        "signup_title": "Sign up — Create an account",
        "signup_fields": ["Email*", "Mobile Number (+880, xxxx-xxxxxxx)", "Send OTP"],
        "social": ["Google", "Apple"],
        "cta": "gold pill 'Sign Up'",
        "helpers": ["Already have an account? Sign in", "Terms & Conditions / Privacy Policy"],
        "notes": "Structurally identical to Firsttrip sign-in/sign-up; only theme + one social option differ."
    },
    "signature_moves": ["navy + gold airline palette", "airline logo wall immediately above footer", "same Switzer/16px/pill system as Firsttrip", "last page in the set — only 1,940px tall"],
    "weaknesses_observed": ["no primary nav depth (3 links only)", "no app section", "gold-on-white low contrast for some small text", "hero headline brown on peach can look muddy", "no social proof"]
}

Y = {
    "url": "https://flyghuri.com/",
    "title": "Flyghuri - Find Your Perfect Flight",
    "framework_signals": ["Next.js App Router (_next/static)", "Next font loader for Inter", "AI-generated promo images (alt text 'ChatGPT Image …')"],
    "logo": {
        "mark": "None; wordmark-only, lowercase 'flyghuri' — 'fly' orange, 'ghuri' purple, orange dot on the i",
        "wordmark": "split-color lowercase",
        "tagline": None,
        "vibe": "young, playful, startup"
    },
    "fonts": {
        "display": "Inter 900 (hero h1)",
        "body": "Inter 400/500/600/700",
        "google_fonts": True,
        "notes": "Single family, loaded via next/font; h1 30px/900 #361B70; section h2 24–30px/900."
    },
    "colors": {
        "primary": "#572BB4",
        "primary_deep": "#472394",
        "primary_ink": "#361B70",
        "primary_text": "#FFFFFF",
        "accent": "#F97316",
        "accent_secondary": "#22C55E",
        "lavender": "#E2DBF2",
        "lavender_light": "#F2EEF9",
        "background": "#F3F4F6",
        "surface": "#FFFFFF",
        "text": "#111827",
        "text_body": "#1F2937",
        "muted": "#6B7280",
        "border": "#D1D5DB",
        "header_bg": "transparent on home / #572BB4 on auth & footer band",
        "footer_bg": "#F2EEF9"
    },
    "shape": {
        "radius_control": "8px",
        "radius_button": "12px (product toggle/CTA) / 9999px (pills)",
        "radius_card": "16px (auth card); 12–16px promos",
        "radius_pill": "9999px",
        "shadow_card": "soft 0 8px ~30px rgba(0,0,0,0.08) (class names/harvest partial)",
        "border_style": "1px #D1D5DB inputs; rounded blocks"
    },
    "buttons": {
        "primary_cta": {"label": "SEARCH", "bg": "#572BB4", "fg": "#FFFFFF", "radius": "12px", "font": "Inter 14/600 uppercase+icon"},
        "auth": {"label": "Sign In", "bg": "#572BB4", "fg": "#FFFFFF", "radius": "12px"},
        "secondary": "Sign Up: white pill with purple text; hotel/flight toggle 12px stacked pills",
        "support": "purple square FAB (airplane icon) + side calculator tab"
    },
    "nav": {
        "desktop": "No menu at all: wordmark left; Sign In (outlined) + Sign Up (solid purple) right, over hero gradient. Auth pages: solid purple bar with white logo.",
        "mobile": "Rounded-square hamburger left, centered logo, two purple square account icons right (from mobile capture).",
        "sticky": "Not observed"
    },
    "hero": {
        "type": "custom vector/gradient illustration: peach→lavender gradient, halftone dotted world map, dashed flight arcs with nodes, city silhouettes, two flat planes",
        "headline": "Find Your Perfect Flight",
        "subhead": "Search, compare, and book flights to anywhere in the world",
        "headline_style": "Inter 30px/900, #361B70, centered",
        "treatment": "centered stack; Flight/Hotel toggle pill above the card; only site whose hero is illustration-first"
    },
    "search_widget": {
        "pattern": "large white rounded card with 3 tiers, overlapping hero bottom",
        "tabs": ["Flight", "Hotel (pill toggle above card)"],
        "trip_types": ["One Way", "Round Trip", "Multi City"],
        "fields": ["Dhaka + DAC airport hint", "Cox's Bazar + CXB hint", "swap circle", "departure big day + month", "return big day + month", "1 Traveler / 1 Adult"],
        "fare_types": ["Regular", "Student", "Senior", "Umrah"],
        "extras": ["Preferred Airline select", "Economy select"],
        "cta": "purple 'SEARCH' with magnifier, right-aligned in bottom tier",
        "mobile": "tallest card of the five; route stacked in one bordered block; chips; full-width SEARCH"
    },
    "cards": {
        "offers": "3 photo promo cards (Senior Citizen Fare; Thailand from BDT 15,600; SalamAir now live) with rounded corners; then bank banner; then 2-col deal tiles; destination cards with price + Popular/New badges",
        "sections": ["Best Flight Deals (2x2 fare tiles)", "Qatar Business banner", "Most Popular Places", "Top Airlines", "24-tile airline grid", "footer"]
    },
    "imagery": {
        "style": "mix of custom flat-vector hero + stock/AI lifestyle photos (older couple, Thailand boat, traveler) + airline campaign art + local bank banner",
        "illustration": "hero illustration (dotted map, silhouettes, planes); 53 SVGs",
        "color_treatment": "purple/lavender base with orange + green accents; warm peach gradients"
    },
    "tone": {
        "voice": "friendly, plain-language, low-jargon; niche fare types (senior/student/Umrah)",
        "evidence": ["Find Your Perfect Flight", "Search, compare, and book flights to anywhere in the world", "Top low-price flights picked for you — book before seats run out", "Age Calculator"],
        "localization": "English only; BDT fares + BDT 15,600 promo"
    },
    "trust": {
        "on_home": ["APPROVED BY / REGISTERED AT badges + WE ACCEPT payment logos in footer", "Top Airlines row", "support email", "app badges ('Upcoming App')"],
        "licences": "none visible",
        "social_proof": "Popular/New badges on destinations; no reviews"
    },
    "auth": {
        "route": "https://flyghuri.com/auth/login and /auth/signup",
        "layout": "solid purple header; pale #F3F4F6 page; centered white 16px card; logo above title; footer visible below",
        "login_title": "Welcome back — Sign in to continue your journey",
        "fields": ["Email Address", "Password"],
        "signup_fields": ["Individual/Business segmented", "First Name", "Last Name", "Email Address + Verify", "Create Password + Auto Generate", "Confirm Password (rule: 8+ chars, upper, lower, number, special)", "Mobile (+880, 10 digits) + Verify"],
        "social": ["Google (login only)"],
        "cta": "purple full-width 'Sign In →' / 'Create My Account →'",
        "helpers": ["Remember me", "Forgot password?", "Don't have an account? Create a new travel profile", "Already have an account? Sign In", "BY CONTINUING, YOU AGREE TO OUR TERMS AND PRIVACY."],
        "trust_strip": ["SECURE ENCRYPTION", "INSTANT CONFIRMATION", "24/7 SUPPORT"] ,
        "notes": "Only site with a dedicated auth route pair + password rules + auto-generate + verification buttons; signup has no social; 3 trust chips under the card."
    },
    "signature_moves": ["orange→purple gradient + split-color wordmark", "flat illustrated flight-map hero", "fare-type chips (Senior/Student/Umrah)", "3 trust chips under auth card", "24-airline tile wall"],
    "weaknesses_observed": ["hero CTA both 12px and pill shapes (mixed radii)", "promo imagery mixes AI-generated photos and vector hero", "search card is very tall on mobile — no offers in first viewport", "no menu links, limited information architecture", "floating side tab + FAB overlap content"]
}

tokens['sites'] = {
    "gozayaan": G,
    "sharetrip": S,
    "firsttrip": F,
    "takeoffbd": T,
    "flyghuri": Y,
}

tokens['shared_house_style'] = {
    "summary": "Five different brands, one interchangeable skeleton: saturated primary + warm accent, full-bleed photo (or gradient) hero, a large white floating search card with the same 3-row form, a 3-up promotional card carousel, an airline/payment logo wall, and a licence-heavy footer.",
    "signatures": [
        {"id": "S1", "name": "Saturated primary + one warm accent", "evidence": "navy+gold (GoZayaan, Takeoff), blue+orange (ShareTrip), red+orange (Firsttrip), purple+orange (Flyghuri). No muted, earthy or paper tones anywhere."},
        {"id": "S2", "name": "White floating search card on a full-bleed hero", "evidence": "All five. 12–16px radius, wide soft shadow, overlaps hero bottom; always the largest object above the fold."},
        {"id": "S3", "name": "Identical search vocabulary", "evidence": "One Way/Round Trip/Multi City; From/To with DAC + CXB prefilled; Departure/Return; '1 Traveller' + 'Economy'; Regular/Student/(Umrah) fare radios; magnifier or SEARCH at right."},
        {"id": "S4", "name": "Sans-serif only, compressed weight range", "evidence": "Avenir Next/Gilroy, Murecho, Switzer x2, Inter. No serif, no editorial display; 400–600 body, 600–900 headings."},
        {"id": "S5", "name": "3-up offer carousel with bank/MFS co-branding", "evidence": "GoZayaan 'Hot Deals' (Amex, bKash, EBL, UCB), ShareTrip 'Exclusive Offers' (Eastern Bank, bKash, Southeast Bank), Firsttrip (Citytouch, GPStar, Orange), Takeoff (China Southern), Flyghuri (SalamAir, Standard Chartered/Visa)."},
        {"id": "S6", "name": "Airline logo wall", "evidence": "Firsttrip 16 carriers; Takeoff 10; Flyghuri 24 tiles; ShareTrip 'Search Top Airlines'; GoZayaan uses partner banks instead."},
        {"id": "S7", "name": "Licence-block footer + payment logos", "evidence": "MoCAT/IATA/DBID numbers on ShareTrip, Firsttrip, Takeoff; 'Authorized by / Verified by' badge rows; payment logo strip on all five. Only GoZayaan omits licence numbers."},
        {"id": "S8", "name": "Same auth skeleton", "evidence": "Centered white card (or full-bleed illustration behind it), email+mobile option, Google/Facebook (Apple on Firsttrip), OTP signup on 3 of 5, forgot-password link, no magic link/passkey."},
        {"id": "S9", "name": "Same nav archetypes", "evidence": "Minimal (GoZayaan, Flyghuri: logo + auth + hamburger) or dense icon/category nav (ShareTrip 8 links, Firsttrip 8 icon links, Takeoff 3). Mobile collapses to logo + pills."},
        {"id": "S10", "name": "Trust is paperwork, not people", "evidence": "Licence numbers, IATA/ATAB/DBID badges, 'Verified by Google', payment logos, 24/7 phone. Almost no reviews, ratings, testimonials or traveller counts above the fold."}
    ],
    "interchangeability_test": "Swap the logo and accent hex of any two of Firsttrip/TakeoffBD and a user would not notice: identical Switzer font, 16px radius, 8 40px shadow, 'Save Big with Limited-Time Travel Offers' H2, same 3-card carousel, same auth templates. ShareTrip and GoZayaan are more product-complete but share the same search-card skeleton; Flyghuri swaps in an illustration hero yet still uses the white card + purple pill system.",
    "template_evidence": "Firsttrip and TakeoffBD share: Switzer, 16px cards, 9999px pills, 24px auth card, hero/search field order, offer section H2, full-bleed illustrated auth with centered card and account-method buttons, footer column structure, licence block format. This is the same white-label design system with a theme swap (red vs gold) and a different illustration/photo."
}

tokens['comparison_matrix'] = [
    {"axis": "Primary / accent", "gozayaan": "#00026E / #FDCC02", "sharetrip": "#1882FF / #F27D00", "firsttrip": "#D93C29 / #FF620A", "takeoffbd": "#D39F0A / #064888", "flyghuri": "#572BB4 / #F97316"},
    {"axis": "Canvas", "gozayaan": "#EBF0F4", "sharetrip": "#F5F7FA", "firsttrip": "#EEF4FA", "takeoffbd": "#EAF2FA", "flyghuri": "#F3F4F6"},
    {"axis": "Type family", "gozayaan": "Avenir Next / Gilroy", "sharetrip": "Murecho", "firsttrip": "Switzer", "takeoffbd": "Switzer / Open Sans", "flyghuri": "Inter"},
    {"axis": "Hero type", "gozayaan": "photo, no headline", "sharetrip": "dark photo + 40px white heading", "firsttrip": "photo + 48px white headline", "takeoffbd": "photo + Open Sans 300 headline", "flyghuri": "vector gradient + 30px/900 centered headline"},
    {"axis": "Search tabs", "gozayaan": "4 (Flight/Hotel/Tour/Visa)", "sharetrip": "12 scrollable", "firsttrip": "5", "takeoffbd": "1 (Flight)", "flyghuri": "2 toggle"},
    {"axis": "Fare types", "gozayaan": "none in card", "sharetrip": "Regular/Student/Umrah", "firsttrip": "Regular/Student", "takeoffbd": "Regular/Student", "flyghuri": "Regular/Student/Senior/Umrah"},
    {"axis": "Search CTA", "gozayaan": "yellow text 'Search'", "sharetrip": "orange icon-only", "firsttrip": "red icon-only", "takeoffbd": "gold icon-only", "flyghuri": "purple 'SEARCH' text"},
    {"axis": "Radius norm", "gozayaan": "5–10px", "sharetrip": "8–12px, 32px pills", "firsttrip": "16px, 9999px pills", "takeoffbd": "16px, 9999px pills", "flyghuri": "8–12px, 9999px chips"},
    {"axis": "Header", "gozayaan": "transparent, Support + Sign In + hamburger", "sharetrip": "white, 8 links + BDT + Login", "firsttrip": "white, 8 icon links + 2 pills", "takeoffbd": "navy, 3 icon links + 2 pills", "flyghuri": "transparent, Sign In/Sign Up only"},
    {"axis": "Auth surface", "gozayaan": "in-page modal, email/password + Google", "sharetrip": "route /login + /signup, Google/Facebook + email", "firsttrip": "route, illustrated, method chooser + 3 socials; OTP signup", "takeoffbd": "route, illustrated, method chooser + 2 socials; OTP signup", "flyghuri": "route, centered card, password rules + Verify + Google"},
    {"axis": "Footer", "gozayaan": "deep navy, 4 cols, payments", "sharetrip": "white, licence + 7 badge groups + 2 offices", "firsttrip": "dark slate, licence + badges + payments", "takeoffbd": "white, licence + badges + payments + airline wall above", "flyghuri": "lavender, app badges + 24-airline grid above"},
    {"axis": "Distinctiveness (1–5)", "gozayaan": "3 (strongest brand colors)", "sharetrip": "2 (generic marketplace)", "firsttrip": "2 (template)", "takeoffbd": "2 (template twin)", "flyghuri": "4 (only illustrated hero)"}
]

with open(os.path.join(DATA, 'design-tokens.json'), 'w') as f:
    json.dump(tokens, f, indent=1)
print('wrote design-tokens.json', os.path.getsize(os.path.join(DATA, 'design-tokens.json')))
