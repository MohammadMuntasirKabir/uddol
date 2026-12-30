# Pre-release hardening checklist

Use this before any public deployment or capability change. Tick items only
with evidence (command output, URL response, or signed-off document); record
the date and commit. See [findings.md](findings.md) for IDs.

## Release gates (block launch if unchecked)

- [ ] **Mode/config:** `ENVIRONMENT=production`, `FLYBOOKING_MODE=live`,
      `LEGAL_PAGES_FINAL=false` until legal sign-off, exact
      `FRONTEND_ORIGINS`, `RATE_LIMIT_ENABLED=true`.
- [ ] **Single worker:** exactly one uvicorn worker and one API replica; no
      autoscaling while limiter/OTP/stores are in-process.
- [ ] **Proxy trust:** `TRUSTED_PROXIES` equals the proxy IP/CIDR; edge
      overwrites `X-Forwarded-For`; uvicorn runs with `--no-proxy-headers
      --no-server-header`.
- [ ] **Ports/TLS:** only 80/443 published; API/web ports private; HTTPS
      redirect works; HSTS present on HTML *and* `/api/*`.
- [ ] **Headers (production build):** check `CSP`, `X-Content-Type-Options`,
      `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`,
      `Cross-Origin-Opener-Policy` on `/`, `/auth/login`, `/account`; no
      `X-Powered-By`; no CSP violations in the browser console.
- [ ] **API surface:** `/docs`, `/redoc`, `/openapi.json` return `404` in
      production; `/api/health` hides mode; error responses contain no stack
      trace or framework banner.
- [ ] **Mock-mode ban:** starting with `FLYBOOKING_MODE=mock` +
      `ENVIRONMENT=production` fails; no public preview runs mock with real
      data or a public reset-token response (F-06).
- [ ] **Legal (PH-01):** agency registration returns `503
      REGISTRATION_LEGAL_PENDING` while `LEGAL_PAGES_FINAL=false`; signup UI
      shows the paused state; no provider call is made. Visa-inquiry decision
      recorded (gate it or document legal basis) (F-01/F-13).
- [ ] **Terms acceptance:** live registration rejects missing/false
      `termsAccepted` or unknown `termsVersion` once the gate opens (F-05).
- [ ] **Secrets:** no `.env`, keys, tokens, or credentials in repo or images;
      runtime secrets come from the secret store; rotate anything ever pasted
      into CI/chat; confirm `.env*` remains ignored.
- [ ] **Dependencies:** `npm audit --omit=dev --json` and `npm audit --json`
      report 0 high/critical; `uvx pip-audit -r <lock-export>` reports no known
      vulnerabilities; review any new advisory since the last scan.
- [ ] **Supply chain:** GitHub Actions SHA-pinned; `.github/dependabot.yml`
      committed and enabled; CI includes dependency and secret scanning; base
      images/digests reviewed.
- [ ] **Backups/retention:** before live PII, a durable encrypted store,
      retention, deletion/export, access control and audit trail are in place
      (F-07).
- [ ] **Payment:** no card data touches Uddol; provider-hosted/tokenised flow
      only; mock payment cannot be enabled in a public deployment.
- [ ] **Monitoring:** logs shipped centrally; alerts on 429/OTP-failure spikes,
      5xx, upstream 502/504; log pseudonyms use an HMAC secret, not a bare
      deterministic hash (F-12).
- [ ] **Security contact:** real monitored address/process replaces
      `security@uddol.example` in `docs/SECURITY.md` §6.

## Verification commands (read-only)

```bash
# API health / docs gate (replace host)
curl -sI https://<domain>/api/health
curl -s -o /dev/null -w '%{http_code}\n' https://<domain>/docs
curl -s -o /dev/null -w '%{http_code}\n' https://<domain>/redoc
curl -s -o /dev/null -w '%{http_code}\n' https://<domain>/openapi.json

# Security headers (web + API)
curl -sI https://<domain>/ | grep -Ei 'strict-transport|content-security|x-frame|x-content-type|referrer|permissions|cross-origin|x-powered'
curl -sI https://<domain>/api/health | grep -Ei 'strict-transport|content-security|x-frame|x-content-type|referrer|permissions|server'

# Oversized body → 413 envelope (adjust endpoint)
python3 - <<'PY'
import json, urllib.request
body = json.dumps({"email": "a@example.com", "pad": "x" * 70000}).encode()
req = urllib.request.Request("https://<domain>/api/auth/register", data=body,
                             headers={"Content-Type": "application/json"}, method="POST")
try:
    urllib.request.urlopen(req, timeout=10)
except urllib.error.HTTPError as e:
    print(e.code, e.read(200))
PY

# Dependencies (from repo root / backend)
npm audit --omit=dev --json
npm audit --json
cd backend
uv export --frozen --no-hashes --no-emit-project --no-dev -o /tmp/reqs.txt
uvx pip-audit -r /tmp/reqs.txt
```

## Capability-change triggers (re-review required)

- Enabling live login / cookie sessions / refresh tokens → revisit F-02, CSRF,
  cookie flags, token validation and revocation.
- Enabling live booking/payment/account → replace in-memory stores; review
  passenger/payment schemas, ownership, audit and retention (F-07, F-08).
- Adding any third-party script, analytics, embed, or iframe → replace
  `'unsafe-inline'` CSP with nonces/`strict-dynamic` first (F-02).
- Adding an admin/ops surface → new authz design, RBAC, MFA, audit, rate limits
  and threat model; do not reuse customer bearer tokens.
- Adding a second API worker/replica → move limiter/OTP/session/booking state
  to Redis or another shared store first (A-3).
- Changing legal status (`LEGAL_PAGES_FINAL=true`) → counsel sign-off, final
  pages, real contact, DPA/retention confirmed, F-01/F-05 closed.
