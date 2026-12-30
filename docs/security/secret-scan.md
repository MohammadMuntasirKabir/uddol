# Secret scanning report

- **Review date:** 2026-12-31 (Asia/Dhaka)
- **Scope:** tracked files only (`git ls-files`), 574 files at review time
- **Result:** **0 secret hits** — no credentials, keys, tokens or passwords
  were found in tracked files. No secret values were printed or stored during
  the scan.
- **Not in scope:** git history, untracked working-tree files, CI variables,
  deployment secret stores, or committed build artifacts outside git tracking.
  This is a hygiene check, not proof that no secret has ever existed.

## 1. Method

1. Enumerated every tracked path with `git ls-files -z` and read its bytes.
2. Scanned text files line by line with the rules below. Binary media were
   skipped; the four tracked gzip research captures were decompressed and
   scanned in memory.
3. De-duplicated hits by `(file, rule)`; only path/line/rule and a redacted
   prefix would have been reported — **no values were emitted**. The hit list
   was empty.
4. Cross-checked the three tracked env templates by reading them directly.

### Files covered

| Type | Count | Handling |
|---|---:|---|
| Text files | 567 | Scanned line-by-line |
| Gzip HTML research captures (`docs/research/03-sharetrip-home/data/*.gz`) | 4 | Decompressed in memory and scanned |
| Binary media (`public/og/uddol-og.png`, `src/app/favicon.ico`, `src/app/fonts/noto-sans-bengali-subset.woff2`) | 3 | Skipped (no meaningful text; image/font metadata not a credential channel) |
| **Total tracked** | **574** | |

### Patterns used

- Private key blocks: `-----BEGIN … PRIVATE KEY-----`
- AWS access key IDs (`AKIA…`)
- GitHub tokens (`ghp_`/`gho_`/`ghu_`/`ghs_`/`ghr_`, `github_pat_`)
- Stripe live keys (`sk_live_`, `rk_live_`)
- Google API keys (`AIza…`)
- Slack tokens (`xox[baprs]-…`)
- SendGrid keys (`SG.…`), OpenAI-style keys (`sk-…`), npm tokens (`npm_…`)
- JWT-shaped strings (`eyJ….….…`)
- Literal `Authorization: Bearer …` values
- Generic `password` / `passwd` / `pwd` / `secret` / `api_key` /
  `access_token` / `auth_token` / `client_secret` / `refresh_token`
  assignments with a quoted value of 8+ characters
- Database URIs with embedded `user:pass@` credentials
- HTTP(S) URLs with embedded `user:pass@` basic auth

## 2. Findings

**None.** Zero matches across all rules and all scanned files.

Notes on files that look secret-adjacent but are not:

- `.env.example`, `.env.production.example`, `backend/.env.example` — the only
  tracked env files. They contain non-sensitive configuration and placeholders:
  localhost/example origins, `FLYBOOKING_MODE=mock`, blank optional upstream
  paths, `LEGAL_PAGES_FINAL=false`, rate-limit numbers, trusted-proxy blank,
  and commented guidance. No API keys, passwords, tokens, or real hostnames
  beyond the public provider base URL (`https://api.flybookingbd.com/v1`).
- `backend/.env.example` documents the mock OTP `1234`; that is a deliberate
  demo constant for mock mode, not a credential, and production refuses mock
  mode (`ENVIRONMENT=production` + `FLYBOOKING_MODE=mock` raises at startup).
- `docs/research/**` and `docs/reverse-engineering/**` contain captured
  third-party HTML/JSON. Decompressed gzip captures were checked; only
  ordinary form labels/HTML (the word "password" in markup) appeared.
- `.gitignore` ignores `.env*` except the three example templates. At review
  time `.env`, `.env.local`, `.env.production` and `backend/.env` were absent
  from the working tree.

## 3. Existing controls and gaps

- `scripts/repo-hygiene.sh` (run in CI) fails on tracked `.env` files other
  than the three templates, tracked `.pem/.key/.p12/.pfx`, merge markers, a
  narrow set of credential patterns, and private-key blocks. `git grep` is
  used, so it scans tracked text.
- `.pre-commit-config.yaml` includes `detect-private-key`, YAML/JSON checks and
  large-file limits; it does not include a dedicated secret scanner (e.g.
  gitleaks/trufflehog).
- CI does not run a full secret scanner or scan git history. Recommend adding
  gitleaks (with history) and enabling GitHub secret scanning/push protection
  before the repository becomes public or gains real credentials.

Reproduce the tracked-content scan with any secret scanner of choice, for
example `gitleaks detect --no-git --redact` from the repo root, or the regex
list above over `git ls-files`.
