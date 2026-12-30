## Summary

<!-- What changed and why? Link the issue: Closes #123 -->

## Type of change

- [ ] Bug fix
- [ ] Feature
- [ ] Documentation / tooling / CI (no runtime change)
- [ ] Refactor / chore

## Scope and routes affected

<!-- Routes, API endpoints, or "none (docs/tooling)". UI changes: add screenshots. -->

## Verification

<!-- Paste the commands you ran and their result. -->

- [ ] `make verify` (full gate incl. build), or `scripts/verify.sh --skip-build` while `next dev` is running
- [ ] `make verify-e2e` against mock API (`make api-mock`) + web server (`make dev`) when UI/API flows changed
- [ ] `bash -n scripts/*.sh` and `./scripts/repo-hygiene.sh` when scripts/CI/config changed

## Checklist

- [ ] No secrets, real provider credentials, `.env` files, or private keys committed
- [ ] No generated artifacts or large captures added (`.next/`, reports, `qa-shots/`, `docs/**/qa-shots/`)
- [ ] Sample/simulation data remains clearly labelled; no fake live-service claims in copy or UI
- [ ] New env settings are documented in the example files and `DEPLOYMENT.md` where relevant
- [ ] Docs updated (`README.md`, `CONTRIBUTING.md`, `docs/...`) when behaviour, commands, or env changed
- [ ] Backend tests stay offline (mock mode / `httpx.MockTransport`, never the live provider)
- [ ] User-facing copy lives in `src/content/` (or the PR explains why it does not)

## Notes for reviewers

<!-- Risk, rollout notes, follow-ups, or open questions. -->
