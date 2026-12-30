# Dependency review

- **Review date:** 2026-12-31 (Asia/Dhaka)
- **Toolchain:** Node `v26.14.0`, npm `11.21.3`; Python `3.14.10`, uv `0.12.9`,
  pip-audit `2.10.1` (via `uvx`, not in the project venv)
- **Evidence:** [`evidence/`](evidence/) (raw JSON/text outputs, lock-derived
  requirement lists)

## 1. Commands run and exact results

### Frontend (`/home/rownak/Projects/uddol`)

| Command | Exit | Result |
|---|---|---|
| `npm audit --omit=dev --json` | 0 | `"vulnerabilities": {}`; metadata: total 0, info 0, low 0, moderate 0, high 0, critical 0; dependencies `prod: 20`, `dev: 369`, `optional: 94`, `total: 438` |
| `npm audit --json` (full tree) | 0 | Identical report: 0 vulnerabilities in every severity |
| `npm ls --depth=0 --omit=dev` | 0 | `next@16.5.3`, `react@19.3.1`, `react-dom@19.3.1` |

Raw reports: [`evidence/npm-audit-prod.json`](evidence/npm-audit-prod.json),
[`evidence/npm-audit-all.json`](evidence/npm-audit-all.json).

> The audit is against `package-lock.json` (lockfileVersion 3). npm's
> `prod`/`dev`/`optional` metadata categories are reported verbatim; they are
> not additive (optional packages can overlap). The dev tree is not installed
> in the web runtime image (`npm ci --omit=dev` in `Dockerfile.web`), but it is
> installed in CI and local development.

**Direct frontend dependencies**

| Package | Declared | Locked (runtime) |
|---|---|---|
| `next` | `16.5.3` | `16.5.3` |
| `react` | `19.3.1` | `19.3.1` |
| `react-dom` | `19.3.1` | `19.3.1` |

**Direct dev dependencies (not shipped in the web image)**

`@playwright/test@1.66.1`, `@tailwindcss/turbopack@4.3.3`,
`@types/node@20.19.43`, `@types/react@19.3.4`, `@types/react-dom@19.3.0`,
`eslint@10.17.0`, `eslint-config-next@16.5.3`, `tailwindcss@4.3.3`,
`typescript@5.9.3`.

### Backend (`/home/rownak/Projects/uddol/backend`)

| Command | Exit | Result |
|---|---|---|
| `uv run --frozen pip-audit` | non-zero | **Tool not installed in the project environment:** `error: Failed to spawn: pip-audit` / `No such file or directory` |
| `.venv/bin/python -m pip_audit` | non-zero | **Tool not installed:** `No module named pip_audit` |
| `uv export --frozen --no-hashes --no-emit-project --no-dev -o /tmp/uddol-reqs-runtime.txt` | 0 | 26 runtime packages exported from `uv.lock` |
| `uv export --frozen --no-hashes --no-emit-project -o /tmp/uddol-reqs.txt` | 0 | 33 packages including `dev` group |
| `uvx pip-audit -r /tmp/uddol-reqs-runtime.txt` | 0 | **No known vulnerabilities found** (runtime, 26 packages) |
| `uvx pip-audit -r /tmp/uddol-reqs.txt` | 0 | **No known vulnerabilities found** (including `pytest`/`ruff`, 33 packages) |
| `uvx pip-audit -f json -r /tmp/uddol-reqs-runtime.txt` | 0 | 26 dependencies, `vulns: []` for all |

Because `pip-audit` was not present in the project environment, it was run
through `uvx` (uv's tool runner downloads pip-audit into an isolated tool
environment) against requirements **exported from the frozen `uv.lock`**. The
project itself was not modified and no packages were installed into
`backend/.venv`. Availability logs:
[`evidence/pip-audit-availability.txt`](evidence/pip-audit-availability.txt);
audit output: [`evidence/pip-audit-runtime.txt`](evidence/pip-audit-runtime.txt),
[`evidence/pip-audit-all.txt`](evidence/pip-audit-all.txt),
[`evidence/pip-audit-runtime.json`](evidence/pip-audit-runtime.json).

**Direct backend runtime dependencies**

| Package | Requirement | Locked / audited |
|---|---|---|
| `fastapi` | `>=0.115` | `0.170.3` |
| `uvicorn[standard]` | `>=0.30` | `0.58.0` |
| `httpx` | `>=0.27` | `0.29.0` |
| `pydantic[email]` | `>=2.7` | `2.14.4` (plus `email-validator 2.4.0`) |
| `pydantic-settings` | `>=2.3` | `2.16.4` |

**Runtime transitive packages audited (26):** `annotated-doc 0.0.7`,
`annotated-types 0.9.0`, `anyio 4.16.0`, `certifi 2026.11.20`,
`click 8.5.1`, `dnspython 2.9.2`, `email-validator 2.4.0`,
`fastapi 0.170.3`, `h11 0.16.0`, `httpcore 1.0.9`, `httptools 0.9.0`,
`httpx 0.29.0`, `idna 3.22`, `opentelemetry-api 1.46.2`,
`pydantic 2.14.4`, `pydantic-core 2.50.5`, `pydantic-settings 2.16.4`,
`python-dotenv 1.2.5`, `pyyaml 6.0.5`, `starlette 1.11.2`,
`typing-extensions 4.16.0`, `typing-inspection 0.4.5`, `uvicorn 0.58.0`,
`uvloop 0.24.0` (non-Windows/non-PyPy marker), `watchfiles 1.3.0`,
`websockets 17.4`.

**Dev-only Python packages (not in the API image, excluded by
`uv sync --frozen --no-dev`):** `pytest 9.2.0`, `ruff 0.17.8`, plus
`iniconfig 2.3.1`, `packaging 26.4`, `pluggy 1.7.0`, `pygments 2.21.1`,
`colorama 0.4.6` (Windows marker). The full audit also reported no known
vulnerabilities.

## 2. Interpretation

- **No known advisories at review time.** Both ecosystems returned zero
  vulnerabilities in runtime and full trees. This is a point-in-time result
  from the public advisory sources used by npm and pip-audit, not a guarantee
  that no vulnerability exists.
- **Dependency footprint is small.** The frontend ships only Next.js, React and
  React DOM as direct runtime dependencies; the API has five direct runtime
  dependencies. The dev/test toolchain is large (Playwright, Tailwind,
  TypeScript, ESLint) but excluded from the runtime images.
- **Locking is sound.** `package-lock.json` + `npm ci`, and `backend/uv.lock`
  + `uv sync --frozen` give reproducible installs. Note that `pyproject.toml`
  uses `>=` ranges; the lockfile is the effective pin, so installs must always
  use `--frozen` as all CI/Make/Docker commands do.
- **Process gap:** neither `npm audit` nor `pip-audit` is wired into
  `.github/workflows/ci.yml`. A `.github/dependabot.yml` exists in the working
  tree (weekly npm, uv and GitHub Actions updates, grouped minor/patch) but is
  **untracked** and therefore not active in the repository yet. GitHub Actions
  are pinned by major tag, not commit SHA (`actions/checkout@v4`,
  `actions/setup-node@v4`, `actions/cache@v4`, `astral-sh/setup-uv@v6`).
  Container bases use floating tags (`node:26-slim`, `python:3.14-slim`, uv
  pinned to `0.12.9`). See F-11 and the hardening checklist.
- **Not performed:** `npm outdated` / freshness comparison, license review of
  the full tree, SBOM generation, or a scan of container OS packages. These are
  recommended before launch.

## 3. Reproduction

```bash
# From repo root
npm audit --omit=dev --json
npm audit --json

# From backend/
uv export --frozen --no-hashes --no-emit-project --no-dev -o /tmp/uddol-reqs-runtime.txt
uvx pip-audit -r /tmp/uddol-reqs-runtime.txt
uv export --frozen --no-hashes --no-emit-project -o /tmp/uddol-reqs.txt
uvx pip-audit -r /tmp/uddol-reqs.txt
```
