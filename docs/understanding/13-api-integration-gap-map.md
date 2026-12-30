# API integration gap map — client contract vs gateway vs auth forms

## Purpose

Map the client-provided flybookingbd contract (`POST /v1/register`, `POST /v1/register/register_otp_verify`) against the FastAPI gateway and Next.js forms field by field. The exact sample payload was run through `RegisterRequest` offline with the backend venv (no network): **only `mobile` fails**. Other sample values validate, but `zone`, the UI's `DR` option, password rules and OTP width expose drift.

Legend: `schemas.py` = `backend/app/schemas.py`; `signup-form.tsx` = `src/components/auth/signup-form.tsx`.

## Contract matrix (with evidence)

### `POST /v1/register` — 16 fields

Contract source: `docs/api/flybookingbd-auth.md:14-35`. Wire names are identical on all sides (`signup-form.tsx:145-164`; `schemas.py:28-45,85-86`); tests assert exact URL/payload (`backend/tests/test_api.py:29-46`).

| Contract field | Gateway schema (`schemas.py`) | Frontend (`signup-form.tsx`) | Wire | Verdict |
|---|---|---|---|---|
| `email` | `EmailStr`, strip+lowercase `:28,80-83` | regex `^[^\s@]+@[^\s@]+\.[^\s@]+$` `:117-119` | `email` | match |
| `mobile` | str, `^1[3-9][0-9]{8}$`; accepts `+880`/`0` prefix then 10 digits `:29,54-62` | digits-only 10 `:783`, `/^\d{10}$/` `:120`, fixed `+880` `:771-789` | `mobile` | **mismatch** — sample `7488130556` rejected; UI accepts any 10 digits |
| `companyName` | str, 1–160, alias `:30` | non-empty `:129`; no max | `companyName` | match (max unenforced) |
| `password` | str, 8–128, non-blank, no control chars `:31,71-78` | 5 rules: ≥8, upper, lower, digit, symbol `:73-83,123-125`; no max | `password` | mismatch (UI stricter, no max) |
| `tradeLicenseNumber` | str, 1–80, alias `:32` | non-empty `:130`; no max | `tradeLicenseNumber` | match |
| `civilAviationLicenseNumber` | str, 1–80, alias `:33-35` | non-empty `:131-133`; no max | `civilAviationLicenseNumber` | match |
| `NID_Number` | `nid_number`, 1–80, alias `NID_Number` `:36` | `nidNumber`; non-empty, numeric keyboard only `:945-956` | `NID_Number` | match |
| `passportNumber` | str, 1–80 `:37` | non-empty; input uppercased `:964` | `passportNumber` | match (case differs if typed lower) |
| `division` | str, 1–80, no enum/uppercase `:38` | select, 8 uppercase names `src/lib/bd-geo.ts:5-49` | `division` | match (gateway freer) |
| `district` | str, 1–80 `:39` | cascading select `:999-1024` | `district` | match |
| `zone` | str, 1–80 `:40` | cascading select; `ZONES` covers 14 districts, fallback `[district]` `bd-geo.ts:51-74` | `zone` | **mismatch** — sample `DHAKA` not offered under district `DHAKA` |
| `title` | `Literal["MR","MRS","MS"]`, uppercased `:41,64-69` | select `MR/MRS/MS/DR` `:721-726` | `title` | **mismatch** — `DR` selectable, gateway 422 |
| `firstName` | str, 1–80, alias `:42` | non-empty `:115` | `firstName` | match |
| `lastName` | str, 1–80, alias `:43` | non-empty `:116` | `lastName` | match |
| `address` | str, 1–240 `:44` | non-empty `:139`; no max | `address` | match |
| `zip` | str, exactly 4, `^[0-9]{4}$` `:45` | `/^\d{4}$/` `:140`; digits capped at 4 `:1070` | `zip` | match |

Schema is `extra="forbid"` (`schemas.py:26`); the form sends exactly these 16 keys. Offline Pydantic result for the sample: `SAMPLE: INVALID`; sole error `('mobile',) | value_error | Value error, Mobile must be a 10-digit Bangladeshi number, e.g. 17XXXXXXXX.` With `mobile="1748813056"` (also `01748813056`, `+8801748813056`) it validates and dumps the 16 aliases unchanged. Probes: `title="DR"` → “Input should be 'MR', 'MRS' or 'MS'”; `password="abcdefgh"` passes; `zip="12123"` fails; extra `terms` → “Extra inputs are not permitted”; blank company fails. The contract doc itself says 10 digits / `7XXXXXXXXX` (`docs/api/flybookingbd-auth.md:19,39`); `docs/understanding/06-backend-core.md:48` flagged the drift; `docs/understanding/05-auth-frontend.md:31` still claims “All provided fields are used; none missing”; tests mask it with `1700000000` (`backend/tests/helpers.py:15`).

### `POST /v1/register/register_otp_verify`

| Contract field | Gateway (`schemas.py:89-98`) | Frontend (`signup-form.tsx`) | Wire | Verdict |
|---|---|---|---|---|
| `email` | `EmailStr`, lowercase | pending email or form, trimmed `:343` | `email` (lowercased) | match |
| `otp` | str, 4–6 digits, `^[0-9]+$` | exactly 4 boxes `:243,525-548`; `/^\d{4}$/` `:344` | `otp` | match for sample; 6 impossible |

Payload is rebuilt as `{email, otp}` (`backend/app/routers/auth.py:87`), matching `docs/api/flybookingbd-auth.md:43-47`; live test asserts exact URL/body (`backend/tests/test_api.py:49-61`). Success copies the provider envelope verbatim, including “successfull” and “check your mail for login information”: the message is shown at the register step (`signup-form.tsx:327`), the done card uses its own copy (`:465-468`), and only mock's “use 1234” is regex-detected (`:489`).

### Envelope normalisation, status codes, response handling

`normalise_response` (`backend/app/upstream.py:25-49`): 2xx requires a dict with boolean `status`, else 502; 3xx → 502; ≥400 `status:false` envelope passes through at that HTTP status; 4xx with `status:true` → 502; non-envelope `{message}` is wrapped with HTTP `status_code`; else generic 502. So the captured `200 {status:false,status_code:4,...}` (`docs/api/flybookingbd-auth.md:59-62`; HTTP 200 per `docs/research/09-flybookingbd-api/report.md:37`) is **forwarded as HTTP 200** preserving app code `4`, while gateway errors use the HTTP code as `status_code` (`upstream.py:17-18`; `main.py:300-312`; `routers/auth.py:27-35`). `docs/research/09-flybookingbd-api/report.md:389-406` and `docs/understanding/08-research-synthesis.md:87-88` say the gateway must map app errors to real HTTP statuses; code and test keep the pass-through (`backend/tests/test_api.py:64-79`). `status_code` therefore means provider app code when proxied, HTTP code when gateway-generated.

The frontend accepts any object with boolean `status` + string `message`, keeping numeric `status_code` else HTTP (`src/lib/api.ts:19-23,80-89`). Cooldown/429 UI checks `httpStatus===429` only (`signup-form.tsx:333,363,379`; `login-form.tsx:76`; `forgot-password-form.tsx:67`), so an in-band provider 429 would show a message but start no countdown; `retry_after`/`Retry-After` parsing otherwise works (`api.ts:25-37`). Code meanings: 200 success; 4 provider “invalid JSON body”; gateway 422 validation, 429 rate/OTP guard, 501 login/reset stub, 502 upstream/unexpected, 504 timeout, 500 unhandled, 413/415 size/type, 404/405 routing; mock 400 wrong OTP, 401 bad login, 404 no pending, 409 duplicate (`backend/app/mock_provider.py:67,92-94,119`).

### Gateway proxy flow

| Step | `/api/auth/register` (`routers/auth.py:45-77`) | `/api/auth/verify-otp` (`:80-141`) |
|---|---|---|
| Middleware | IP limit 5/h (`config.py:43`; `ratelimit.py:31-36`; `main.py:149-169`); non-JSON 415; >64 KiB 413 (`main.py:30,170-196`); auth responses `no-store` (`main.py:37-44`) | IP limit 20/10 min (`config.py:46`; `ratelimit.py:37-42`); same JSON/size/cache rules |
| Validation | Pydantic before route; 422 shows first error only (`main.py:47-67,300-312`) | same; OTP 4–6 digits |
| Email limit | 3/h after validation (`auth.py:47-50`; `config.py:44`; `ratelimit.py:117-148`) | 10/h (`auth.py:83-85`; `config.py:45`) |
| Guard | `note_otp_sent` only on HTTP 200 + `status:true`, 900 s TTL (`auth.py:62-63`; `guard.py:64-72`); single-flight `register:<sha256(email)[:16]>` (`auth.py:59-61`; `guard.py:13-14`) | per-email lock + single-flight `verify:<key>:<sha256(otp)[:12]>`; 5 attempts/900 s → 429 + `Retry-After` (`auth.py:88-106,136-138`); success clears, ≥500 consumes none, other failures one (`:111-133`); no “OTP sent” precondition |
| Upstream | base `https://api.flybookingbd.com/v1` + `/register`, JSON, 20 s read/5 s connect, no redirects (`config.py:29-34`; `upstream.py:55-66,102-103`) | base + `/register/register_otp_verify`, body exactly `{email, otp}` (`upstream.py:105-106`) |
| Response | provider body verbatim; `request_id` only when `status:false` (`auth.py:38-42`); `X-Request-Id` header always (`main.py:106-111`) | same |

Deviations from the contract doc: mobile rule; OTP width 4–6 vs documented 4; undocumented password/length policy; `DR`/geo vocabularies; `request_id` added to error bodies; gateway HTTP statuses 422/429/501/502/504; resend is a second full `/register` (`signup-form.tsx:369-382`); mock/live error transports differ (HTTP 4xx vs HTTP 200+`status:false`).

## Gaps, risks, inconsistencies

1. **P0 — mobile contradiction breaks the sample.** `7488130556` fails `^1[3-9]\d{8}$` (`schemas.py:8,29,54-62`), yet the contract shows `7…` and the UI accepts `/^\d{10}$/`. Decide the real provider rule; update schema, UI hint/validation, contract doc and tests to use the real sample.
2. **P0 — app-error statuses not mapped.** 200+`status:false` passes through as HTTP 200 (`upstream.py:32-35`; `test_api.py:64-79`), contradicting `08:87-88` / `09:389-406` and defeating the frontend cooldown if the provider throttles in-band. Implement §9.4 mapping or switch the frontend to envelope `status_code`; fix the docs one way or the other.
3. **P0 — title/zone vocabularies.** UI offers `DR` (`signup-form.tsx:725`) but schema allows only MR/MRS/MS (`schemas.py:41`). Sample zone `DHAKA` cannot be selected under district `DHAKA` (`bd-geo.ts:51-52,72-74`); gateway accepts any 1–80 char string (`schemas.py:38-40`). Validate against a client-supplied list or intentionally allow free text.
4. **P1 — password/length parity.** Frontend demands five classes, gateway only 8–128; the UI's complexity is not enforced and its lack of max lengths can produce server 422s. Align with the client's policy; mirror `maxLength`.
5. **P1 — OTP width.** Four boxes (`signup-form.tsx:243,344`) vs gateway 4–6 (`schemas.py:93`). A 6-digit provider OTP is unenterable.
6. **P1 — geo normalisation.** Gateway only strips; lowercase `dhaka` is forwarded as typed. If the provider requires uppercase canonical names, add an uppercase/enum validator.
7. **P1 — no consent record.** The required terms checkbox (`signup-form.tsx:141,1079-1112`) is never sent; `extra="forbid"` rejects `terms`. Record consent server-side if legal needs proof.
8. **P1 — docs drift.** `05:31` implies full compatibility; `09:413-423` describes server-side OTP state (`reg:otp:*`, stage checks) that does not exist; `09` §7.4 still cites `extra="allow"` and borrowed complexity rules already changed.
9. **P2 — provider copy and availability flags.** “successfull” is shown to users; `loginAvailable` is true in mock or for any non-empty `flybooking_login_path` (`main.py:362-375`) and `_PATH_RE` accepts `"/"` (`config.py:13`); frontend meta fetch failure leaves login/forgot enabled (`login-form.tsx:53`; `forgot-password-form.tsx:47`).

## Client dependencies / open questions

**Ask the client (blocking):**

- **Mobile:** is `7488130556` valid? Exact format — `1[3-9]\d{8}` only, any 10 digits, leading `0`/`+880`?
- **OTP:** length (4 vs 6), TTL, whether re-posting `/register` is a safe resend (idempotent? invalidates old OTP?), attempt caps, and the full `status_code` catalogue (duplicate email, wrong/expired OTP, throttle) including whether failures ever use non-200 HTTP.
- **Validation:** provider password policy; required vs optional company/licence fields for individuals (`docs/api/flybookingbd-auth.md:71-73`); max lengths; allowed titles (`DR`?); whether geo fields are free text or a canonical list and whether `DHAKA/DHAKA/DHAKA` is valid; zip/name/licence patterns.
- **Login (not supplied):** endpoint, method, payload (does it accept `remember`?), response shape (`data.access_token` vs `data.token`, expiry/refresh, user fields), auth scheme for later calls (Bearer, cookie, API key?), IP allow-list. Frontend posts `{email,password,remember}` and accepts only `data.access_token`/`data.token` (`login-form.tsx:69-96`); gateway drops `remember` and posts `{email,password}` (`routers/auth.py:150`); no code sends `Authorization` (`api.ts:58-66`).
- **Forgot/reset:** endpoints, payloads, token delivery; no reset-confirmation page exists (`src/app/auth/` has only login, signup, forgot-password).
- Whether `/v1/register` is agency-only, exact register success body, rate limits, sandbox/test agency.

**Gateway work when login/reset arrive:** new reset paths and `meta.resetAvailable` driven by config; map upstream login responses to the UI envelope or issue/relay a token; add auth to future account routes (no dependency exists; `MockProvider.validate_token` unused, `mock_provider.py:146-153`). Cookie-based login cannot just work through this proxy: `allow_credentials=False` (`main.py:380`) and responses return JSON only, so `Set-Cookie` is not relayed or forwarded. Frontend will then need `Authorization` injection and/or cookie handling, a reset-password page, and fail-closed meta handling.

## Files read

- `docs/api/flybookingbd-auth.md`; `docs/understanding/05-auth-frontend.md`, `06-backend-core.md`, `08-research-synthesis.md`; `docs/research/09-flybookingbd-api/report.md` (§7.4, §9.4, §9.10); `README.md`; `backend/.env.example`.
- Backend: `backend/app/schemas.py`, `routers/auth.py`, `upstream.py`, `config.py`, `guard.py`, `ratelimit.py`, `main.py`, `mock_provider.py`; `backend/tests/test_api.py`, `backend/tests/helpers.py`. Offline probe: `/home/rownak/.hermes/cache/scratch/check_register_sample.py`.
- Frontend: `src/components/auth/signup-form.tsx`, `login-form.tsx`, `forgot-password-form.tsx`, `pending-email.ts`, `use-cooldown.ts`; `src/lib/api.ts`, `types.ts`, `bd-geo.ts`, `session.ts`; `src/app/auth/{signup,login,forgot-password}/page.tsx`, `src/app/auth/layout.tsx`; `e2e/auth.spec.ts`.
