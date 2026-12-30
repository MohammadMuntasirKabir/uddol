# Uddol security review pack

Review date: **2026-12-31** (Asia/Dhaka, UTC+06). Base commit: `d031037`
(`main`), with the working tree as found (several feature modules and routers
are present but still untracked; the review reads the live working tree, while
the secret scan covers tracked files only).

This directory holds the evidence and working detail behind
[`docs/SECURITY.md`](../SECURITY.md). It is an engineering review, not a
pen-test report or compliance certification.

| Document | What it covers |
|---|---|
| [Threat model](threat-model.md) | Assets, actors, trust boundaries, STRIDE table, residual risks. |
| [OWASP Top 10 / ASVS-lite checklist](owasp-checklist.md) | Control-by-control mapping to concrete files, including CSP, CORS, rate limits, schemas, error handling, SSRF, secrets, dependencies, logging and the PH-01 legal gate. |
| [Dependency review](dependency-review.md) | Exact `npm audit` / `pip-audit` commands, versions and results; dev vs runtime; limitations. |
| [Secret scan](secret-scan.md) | Tracked-file scan method and result (no secrets found); example env review. |
| [Findings and hardening plan](findings.md) | Prioritised findings, accepted-risk decisions and the pre-release work plan. |
| [Pre-release checklist](pre-release-checklist.md) | Copy-pasteable release gate checklist. |
| [`evidence/`](evidence/) | Raw audit outputs and lock-derived package lists used by this review. |

## Scope and method

- **In scope:** the Next.js 16.5 web app (`src/`, `next.config.ts`), FastAPI
  gateway (`backend/app/`), mock provider and in-memory stores, auth/session
  handling, booking and mock-payment flow, visa inquiry collection, headers/CSP,
  CORS, rate limiting, logging, dependency manifests/lockfiles, tracked-file
  secret hygiene, and the PH-01 legal gate.
- **Out of scope:** live provider contract testing (no real registrations or
  OTPs were sent), production infrastructure/reverse-proxy configuration,
  penetration testing, load testing, and legal advice.
- **Read-only review:** no application source, tests, or running servers were
  modified. Only `docs/SECURITY.md` and `docs/security/**` were written.
