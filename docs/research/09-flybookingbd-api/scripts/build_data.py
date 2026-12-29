#!/usr/bin/env python3
"""Assemble the data/*.json evidence files from data/probes.json + hand-curated facts.
No network access. Run after probe.py / flyghuri_chunks.py."""
import json, re
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
DATA = BASE / "data"
probes = json.loads((DATA / "probes.json").read_text())

# ---------- 1. target inventory ----------
targets = [
    {"host": "api.flybookingbd.com", "url": "https://api.flybookingbd.com/", "ip": "66.116.197.42",
     "tls_issuer": "Let's Encrypt YR1", "server": "Apache", "stack": "PHP + CodeIgniter (PHPSESSID, csrf_cookie_name, CI 404 page)",
     "root_status": 200, "root_title": "Farhantrip || Flight API",
     "role": "API host. /v1/register and /v1/register/register_otp_verify exist; everything else probed 404. Root serves a stock 'coming soon' theme.",
     "notes": ["Landing CSS/JS point at https://api.farhantrip.com/web/... which returns 404 -> page renders unstyled",
               "Landing content is template lorem ipsum; contact e-mail sales@yourwebsite.com, tel 000-0000-0000",
               "GET on the two POST endpoints returns HTTP 200 + JSON error envelope (method not enforced)"]},
    {"host": "flybookingbd.com", "url": "https://flybookingbd.com/", "ip": "66.116.197.42",
     "tls_issuer": "Let's Encrypt YR1 (*.flybookingbd.com)", "server": "Apache", "stack": "PHP + CodeIgniter admin panel",
     "root_status": 200, "root_title": "Admin Login || FarhanTrip",
     "role": "Separate admin panel login (not the JSON API). Form POSTs to https://flybookingbd.com/account/process.",
     "notes": ["www.flybookingbd.com serves the same page with absolute www URLs",
               "No robots.txt / sitemap.xml (CI 404)",
               "/account/process GET -> 302 https://flybookingbd.com/account/login?m=0355",
               "/account/login?m=0355 renders the same login form",
               "Referenced /assets/cloudflare-static/rocket-loader.min.js is 404",
               "favicon.ico is a 410 KB multi-size .ico"]},
    {"host": "api.farhantrip.com", "url": "https://api.farhantrip.com/", "ip": "66.116.197.42",
     "tls_issuer": "Let's Encrypt YR1", "server": "Apache", "stack": "Apache only (no app)",
     "root_status": 200, "root_title": "Index of /",
     "role": "Legacy/abandoned API host. Empty Apache directory index; /web/css/bootstrap.min.css and /web/js/main.js return 404. Assets referenced by api.flybookingbd.com are dead here.",
     "notes": ["All probed /v1/* paths return Apache 404 (355 bytes, ISO-8859-1) - different 404 than the CI app"]},
    {"host": "farhantrip.com", "url": "https://farhantrip.com/", "ip": "66.116.197.42",
     "tls_issuer": "Let's Encrypt YR2", "server": "Apache", "stack": "Static placeholder",
     "root_status": 200, "root_title": "FarhanTrip",
     "role": "124-byte placeholder page. Literal body starts with malformed tag '<thml>'.",
     "notes": ["No robots.txt (Apache 404); www.farhantrip.com identical"]},
]
(DATA / "targets.json").write_text(json.dumps(targets, indent=2))

# ---------- 2. discovery matrix ----------
discovery = []
for g in probes["gets"]:
    if g["name"].startswith("disc_"):
        discovery.append({
            "url": g["url"], "status": g["status"], "content_type": g.get("content_type"),
            "bytes": g.get("bytes"), "title": (g.get("shape") or {}).get("title"),
            "snippet": ((g.get("shape") or {}).get("snippet") or "")[:140],
            "interpretation": "CodeIgniter 404 page" if g["status"] == 404 and "404 Page Not Found" in ((g.get("shape") or {}).get("title") or "")
            else ("same 'coming soon' placeholder as root" if g["status"] == 200 and "coming soon" in ((g.get("shape") or {}).get("snippet") or "").lower()
                  else ("Apache 404 (api.farhantrip.com, different host)" if g["status"] == 404 and "iso-8859-1" in (g.get("content_type") or "").lower() else "")),
        })
(DATA / "discovery.json").write_text(json.dumps(discovery, indent=2))

# ---------- 3. preflights ----------
pre = []
for g in probes["preflights"]:
    pre.append({"url": g["url"], "request_method": g.get("req_method"), "status": g["status"],
                "cors": g.get("cors"), "has_allow_header": bool(g.get("allow")),
                "body_snippet": ((g.get("shape") or {}).get("snippet") or "")[:160]})
(DATA / "preflights.json").write_text(json.dumps(pre, indent=2))

# ---------- 4. admin login form ----------
admin = {
    "page": "https://flybookingbd.com/ (also https://www.flybookingbd.com/ and /account/login?m=0355)",
    "title": "Admin Login || FarhanTrip",
    "form": {
        "action": "https://flybookingbd.com/account/process",
        "method": "POST",
        "enctype": "application/x-www-form-urlencoded (default; none specified)",
        "fields": [
            {"name": "bsUsername", "type": "text", "required_marker": True, "autocomplete": None, "note": "label 'Email Address'"},
            {"name": "password", "type": "password", "required_marker": True, "autocomplete": None,
             "note": "server-rendered value attribute is prefilled with the literal '12345678' - template demo value, not a real credential"},
            {"name": "csrf_test_name", "type": "hidden", "note": "CodeIgniter CSRF token, 32 hex chars, rotates per request"},
            {"name": "lOgin", "type": "submit", "value": "190", "note": "note the mixed case 'lOgin' - must be sent as-is"},
        ],
        "checkboxes": [{"label": "Remember me", "name": None, "note": "no name attribute -> not submitted"}],
        "links": [{"text": "Forgot password?", "href": "#", "note": "dead link"}],
    },
    "csrf": {"cookie": "csrf_cookie_name", "token_field": "csrf_test_name",
             "cookie_attrs": "Max-Age=7200; path=/ (no HttpOnly)"},
    "session_cookie": {"name": "PHPSESSID", "attrs": "Max-Age=7200; path=/; HttpOnly"},
    "after_post": {"observed_without_session": "302 -> https://flybookingbd.com/account/login?m=0355"},
    "html_meta": {"author": "Bhushan", "generator": None, "robots": "index,follow",
                  "og_title": "FarhanTrip Bangladesh | Admin Panel | Flight API | API | Low Fare Flight | Flight Destination"},
    "assets": [
        {"url": "https://flybookingbd.com/loginassets/css/vendor.min.css", "status": 200},
        {"url": "https://flybookingbd.com/loginassets/css/app.min.css", "status": 200, "bytes": 833760},
        {"url": "https://flybookingbd.com/loginassets/js/vendor.min.js", "status": 200, "bytes": 1063193},
        {"url": "https://flybookingbd.com/loginassets/js/app.min.js", "status": 200, "bytes": 27691},
        {"url": "https://flybookingbd.com/loginassets/css/images/cover-dark.jpg", "status": 200},
        {"url": "https://flybookingbd.com/loginassets/css/images/pattern-dark.png", "status": 200},
        {"url": "https://flybookingbd.com/loginassets/webfonts/fa-solid-900.woff2", "status": 200},
        {"url": "https://flybookingbd.com/assets/cloudflare-static/rocket-loader.min.js", "status": 404,
         "note": "Cloudflare Rocket Loader reference, dead; suggests the site was once proxied by Cloudflare"},
    ],
    "js_route_hints": "app.min.js is the Adminty theme bundle (no fetch/XHR/route strings). vendor.min.js is a stock vendor bundle. No API calls fire on page load; login is a classic form POST.",
    "template": "Adminty admin template (data-bs-theme='dark', pace-top, loginassets paths, Chakra Petch font, 'For your protection, please verify your identity.' copy)",
}
(DATA / "admin_login_form.json").write_text(json.dumps(admin, indent=2))

# ---------- 5. captured API contract (from docs/api/flybookingbd-auth.md + live observations) ----------
contract = {
    "base_url": "https://api.flybookingbd.com/v1",
    "content_type": "application/json",
    "source": "docs/api/flybookingbd-auth.md (captured POSTs) + read-only OPTIONS/GET probes 2026-12-29",
    "envelope": {"status": "bool", "status_code": "int (application code, NOT HTTP status)", "message": "string"},
    "endpoints": [
        {"method": "POST", "path": "/v1/register", "purpose": "Register agency/user; triggers OTP e-mail",
         "request": {"email": "user@example.com", "mobile": "7XXXXXXXXX", "companyName": "Example Travels",
                     "password": "ExamplePass1!", "tradeLicenseNumber": "00000", "civilAviationLicenseNumber": "0000",
                     "NID_Number": "0000000000", "passportNumber": "XX0000000", "division": "DHAKA", "district": "DHAKA",
                     "zone": "DHAKA", "title": "MR", "firstName": "FIRST", "lastName": "LAST", "address": "DHAKA-1212", "zip": "1212"},
         "field_notes": ["16 fields; camelCase except NID_Number", "mobile sample 10 digits, local BD format, no +880",
                         "title sample 'MR' (salutation)", "division/district/zone uppercase BD admin units",
                         "all values in this file are EXAMPLE data - never send"],
         "response_seen": "not captured for register success in the brief; envelope expected"},
        {"method": "POST", "path": "/v1/register/register_otp_verify", "purpose": "Verify registration OTP",
         "request": {"email": "user@example.com", "otp": "0000"},
         "response_seen": {"status": True, "status_code": 200,
                           "message": "OTP Verification successfull. Please check your mail for login information."}},
    ],
    "live_observations": {
        "GET /v1/register": {"http": 200, "content_type": "application/json",
                             "body": {"status": False, "status_code": 4, "message": "Invalid JSON data sent in request body."}},
        "GET /v1/register/register_otp_verify": "identical to above (HTTP 200, status_code 4)",
        "GET /v1/register/": "identical (trailing slash tolerated)",
        "OPTIONS /v1/register": {"http": 200,
                                 "cors": {"Access-Control-Allow-Origin": "*",
                                          "Access-Control-Allow-Methods": "GET, POST, OPTIONS, PUT, DELETE",
                                          "Access-Control-Allow-Headers": "Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With"},
                                 "body": {"status": False, "status_code": 4, "message": "Invalid JSON data sent in request body."}},
        "OPTIONS /v1/login": {"http": 404, "note": "no CORS headers; CodeIgniter 404"},
        "OPTIONS /v1/airports": {"http": 404, "note": "no CORS headers; CodeIgniter 404"},
    },
    "quirks": [
        "App-level errors come back with HTTP 200 and status=false - gateways must inspect the body, not the HTTP code",
        "Endpoints are method-agnostic: GET on a POST-only route returns the same JSON 'Invalid JSON data' error",
        "CSRF cookies are set on API responses (csrf_cookie_name) but the captured JSON POSTs succeeded without a CSRF token",
        "No rate-limit, request-id, or version headers observed",
        "Unknown /v1/* paths return a CodeIgniter HTML 404 (not JSON)",
    ],
}
(DATA / "api_contract.json").write_text(json.dumps(contract, indent=2))

# ---------- 6. FlyGhuri pattern reference ----------
fg = {
    "status": "PATTERN REFERENCE ONLY - different backend",
    "why_different": [
        "api.flyghuri.com is a Django app (DEBUG=True technical 404 naming URLconf 'core.urls', patterns: admin/, api/v1/, ^media/...); Next.js front end on nginx/1.24.0",
        "flybookingbd is Apache + PHP/CodeIgniter with a bool/int envelope; FlyGhuri uses a string status + numeric code envelope",
        "No shared hosts, IPs, certificates or response shapes",
    ],
    "frontend": {"framework": "Next.js (App Router, RSC, x-nextjs-cache HIT, X-Powered-By: Next.js)", "pages": ["/auth/signup", "/auth/login"],
                 "session_notes": "Google One Tap / GSI loaded on the signup page; /country fetched anonymously on mount"},
    "api_base": "https://api.flyghuri.com/api/v1",
    "transport": {
        "auth_header": "Authorization: Bearer <token.access>",
        "static_headers": {"Content-Type": "application/json (omitted for FormData)", "X-Portal-Type": "b2c"},
        "credentials": "include (cookies also sent)",
        "token_shape": {"access": "jwt-ish string", "refresh": "string"},
        "token_storage": "Redux store persisted to localStorage; pinia-like theme keys and sessionStorage 'show_promo_popup' also used",
        "refresh_flow": "no refresh-token interceptor found in the 22 inspected chunks",
    },
    "envelope": {"success": {"status": "success", "code": 200, "message": "string", "data": "object"},
                 "otp_challenge": {"code": 201, "meaning": "login accepted but OTP required"},
                 "error_normaliser": "parses 'Details:' payload for keys message|errors|error|detail"},
    "endpoints": [
        {"path": "/auth/login", "method": "POST", "request": {"email": "string", "password": "string", "rememberMe": "bool"},
         "response": "code 200 + data.user + data.token{access,refresh}; code 201 => OTP step"},
        {"path": "/auth/validate-login-otp", "method": "POST", "request": {"email": "string", "otp": "string", "remember_device": "bool"},
         "response": "data.user + data.token"},
        {"path": "/auth/register", "method": "POST", "request": {"first_name": "string", "last_name": "string", "email": "string", "password": "string", "phone_code": "string", "phone_number": "string", "email_verified_at": "string|nullable"},
         "note": "individual signup; email must be OTP-verified first via /auth/send-email-verification + /auth/verify-email-otp"},
        {"path": "/auth/agency-register", "method": "POST",
         "request": {"agency": {"agency_name": "string", "phone_code": "string", "phone_number": "string", "email": "string", "city": 1, "country": 1, "address": "string", "iata_number": "string", "currency": 1, "nid_front_copy": "path", "trade_license_copy": "path", "civilaviation_copy": "path", "tin_copy": "path", "incorporation_certificate_copy": "path", "logo": "path", "refcode": "string"},
                     "user": {"first_name": "string", "last_name": "string", "email": "string", "password": "string", "phone_code": "string", "phone_number": "string", "email_verified_at": "string"},
                     "note": "nested agency/user objects; IDs as numbers; document fields are upload paths"},
         "response": "status=success -> toast + redirect /auth/login (manual approval implied)"},
        {"path": "/auth/send-email-verification", "method": "POST", "request": "email (inferred)"},
        {"path": "/auth/verify-email-otp", "method": "POST", "request": {"email": "string", "otp": "string"}, "response": "data.email_verified_at"},
        {"path": "/auth/verify-email", "method": "POST", "note": "url seen in bundle; payload not inspected"},
        {"path": "/auth/verify-token", "method": "POST", "response": "data.valid + data.user"},
        {"path": "/auth/logout", "method": "POST"},
        {"path": "/auth/forgot-password", "method": "POST", "request": "email (inferred)"},
        {"path": "/auth/reset-password", "method": "POST"},
        {"path": "/auth/google/login", "method": "POST", "request": {"access_token": "Google token"}},
        {"path": "/country", "method": "GET", "note": "public; fired anonymously on /auth/signup load -> 200 JSON"},
        {"path": "/city", "method": "GET", "note": "referenced in signup page (linked to /country)"},
        {"path": "/airline", "method": "GET"}, {"path": "/airport", "method": "GET"},
        {"path": "/bank-list", "method": "GET"}, {"path": "/supplier", "method": "GET"},
        {"path": "/flight/get-ssr/", "method": "GET"}, {"path": "/flight/select-ssr/", "method": "GET"},
        {"path": "/booking/", "method": "GET/POST"}, {"path": "/booking/add-manual-ssr/", "method": "POST"},
        {"path": "/booking/update/traveler/", "method": "POST"}, {"path": "/booking/update/system-ticket-time-limit/", "method": "POST"},
        {"path": "/booking/upload-traveler-document", "method": "POST"},
        {"path": "/uploads/file", "method": "POST"}, {"path": "/uploads/scan-passport", "method": "POST"},
        {"path": "/uploads/scan-ticket", "method": "POST"}, {"path": "/uploads/download/?url=", "method": "GET"},
        {"path": "/profile", "method": "GET"}, {"path": "/profile/agency", "method": "GET/PATCH"}, {"path": "/profile/change-password", "method": "POST"},
        {"path": "/notifications/", "method": "GET"}, {"path": "/notifications/read-all/", "method": "POST"},
        {"path": "/chat/conversations", "method": "GET/POST"}, {"path": "/chat/conversations/", "method": "GET"},
        {"path": "/chat/messages/", "method": "GET"}, {"path": "/chat/messages/search", "method": "GET"}, {"path": "/chat/contacts", "method": "GET"},
        {"path": "/support-ticket", "method": "GET/POST"}, {"path": "/support-ticket/", "method": "GET"},
        {"path": "/pnr-import", "method": "POST"}, {"path": "/cache/clear", "method": "POST"},
    ],
    "client_validation_observed": {"password": "min 8 chars + uppercase + lowercase + digit + special [@$!%*?&]",
                                   "email": "regex ^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
                                   "signup": "requires OTP-verified email; agency signup additionally requires agencyName, NID copy, trade licence copy",
                                   "phone": "libphonenumber validation against /country phone codes"},
    "weaknesses_seen": ["api.flyghuri.com runs Django DEBUG=True: technical 404 exposes URLconf module name and URL prefixes",
                        "X-Portal-Type: b2c is a client-set portal hint, not a security control"],
    "sources": ["data/flyghuri/chunks/*.js (22 chunks, 832 KB)", "data/flyghuri/chunks_manifest.json", "data/flyghuri/api_root_404.html"],
}
(DATA / "flyghuri_patterns.json").write_text(json.dumps(fg, indent=2))

# ---------- 7. unknowns ----------
unknowns = [
    {"id": "U1", "topic": "Login endpoint", "question": "What is the API login endpoint and payload for agency accounts (path, email/password field names, does it return a token, cookie or requires OTP)?", "blocks": "Gateway login route + session strategy", "why": "/v1/login 404s; the verify message only says login info is mailed after OTP"},
    {"id": "U2", "topic": "Auth scheme", "question": "How are subsequent API calls authenticated - Authorization: Bearer, a static api key, session cookie, IP allow-list?", "blocks": "Gateway auth dependency for all non-register calls", "why": "no docs, no OPTIONS on anything but register"},
    {"id": "U3", "topic": "Token lifetime", "question": "Access/refresh token lifetimes and refresh endpoint?", "blocks": "Token storage + refresh design", "why": "unobserved"},
    {"id": "U4", "topic": "Register semantics", "question": "Does POST /v1/register always create the account before OTP, and is it agency-only? Can an individual register with blank company/licence fields?", "blocks": "Request model optionality + duplicate handling", "why": "all 16 fields in the sample; no field spec"},
    {"id": "U5", "topic": "Field rules", "question": "Required vs optional fields, max lengths, mobile format (10 digits? 11 with leading 0? +880 allowed?), title enum, password policy, zip format, whether division/district/zone must match a canonical list.", "blocks": "Pydantic validation rules", "why": "sample values only"},
    {"id": "U6", "topic": "OTP rules", "question": "OTP length (sample 4 digits), validity window, resend endpoint, attempt limit, lockout policy.", "blocks": "OTP step state machine + rate limits", "why": "only one 4-digit sample"},
    {"id": "U7", "topic": "Register response", "question": "Exact JSON body of a successful POST /v1/register (does it include a reference id, masked email, expiry?)", "blocks": "Response model + UI copy", "why": "capture only present for verify"},
    {"id": "U8", "topic": "Error codes", "question": "Full list of status_code values and messages (validation errors, duplicate e-mail, duplicate mobile, expired OTP, wrong OTP, throttled).", "blocks": "Error-envelope mapping", "why": "only status_code 4 and 200 observed"},
    {"id": "U9", "topic": "Search/booking endpoints", "question": "Flight search (one-way/return/multi-city), fare rules, SSR, booking, payment/issuance, cancellation endpoints and payloads.", "blocks": "All post-registration product scope", "why": "all probed guesses 404; provider has no public docs"},
    {"id": "U10", "topic": "Sandbox", "question": "Is there a staging/sandbox base URL, test agency account, or mocked search data for development?", "blocks": "Building search UI before a real booking path exists", "why": "none found"},
    {"id": "U11", "topic": "Rate limits & retries", "question": "Are there provider rate limits or idempotency guarantees on /v1/register and OTP verify? Is it safe to retry after a timeout?", "blocks": "Gateway retry policy", "why": "no headers seen"},
    {"id": "U12", "topic": "Admin/panel access", "question": "Does the user receive agency-panel (flybookingbd.com admin) credentials by mail, and is Uddol expected to surface that panel or only its own UI?", "blocks": "Onboarding UX after registration", "why": "OTP message says login info is mailed"},
    {"id": "U13", "topic": "Whitelisting", "question": "Must Uddol's server IP be whitelisted at the provider before API calls work?", "blocks": "Deployment checklist", "why": "typical for BD travel wholesalers; unverified"},
]
(DATA / "unknowns.json").write_text(json.dumps(unknowns, indent=2))

# ---------- 8. request budget log ----------
budget = {"probe_gets": len(probes["gets"]), "probe_options": len(probes["preflights"]),
          "followup_gets": {"admin_loginassets_assets": 8, "register_get": 3, "account_process_get": 1,
                            "account_login_get": 1, "cookie_attribute_rechecks": 3},
          "flyghuri_gets": {"pages": 2, "robots": 1, "api_root": 1, "api_docs": 1, "chunks": 22},
          "posts": 0, "notes": "No POST/PUT/DELETE anywhere. 7 screenshot page loads (1440x900 / 390x844)."}
(DATA / "request_budget.json").write_text(json.dumps(budget, indent=2))
print("wrote", [p.name for p in sorted(DATA.glob("*.json"))])
