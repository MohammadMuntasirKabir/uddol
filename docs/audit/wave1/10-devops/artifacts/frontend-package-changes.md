# Frontend package.json changes (copy-paste into package.json)

Current `scripts` has only `dev`, `build`, `start`, `lint`, `typecheck`.
Replace the scripts block with the object below, then add the `engines` and
`packageManager` fields at the top level of `package.json`:

```json
{
  "engines": {
    "node": ">=26 <27",
    "npm": ">=11"
  },
  "packageManager": "npm@11.21.3",
  "scripts": {
    "dev": "next dev -p 3200",
    "build": "next build",
    "start": "next start -p 3200",
    "lint": "eslint",
    "typecheck": "next typegen && tsc --noEmit",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "api:dev": "cd backend && uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000",
    "api:dev:mock": "cd backend && FLYBOOKING_MODE=mock uv run --frozen uvicorn app.main:app --reload --host 127.0.0.1 --port 8000",
    "api:test": "cd backend && uv run --frozen pytest",
    "api:lint": "cd backend && uv run --frozen ruff check . && uv run --frozen ruff format --check .",
    "check": "npm run typecheck && npm run lint && npm run api:lint && npm run api:test"
  }
}
```

Notes:

- `api:*` scripts assume the backend `pyproject.toml` + `uv.lock` migration
  (`uv run --frozen`). While the repo still uses `requirements-dev.txt`, use
  `cd backend && .venv/bin/python -m pytest -q` / `.venv/bin/uvicorn ...` instead.
- Add the E2E dependency (resolves and pins the current version in
  `package-lock.json`; don't hand-pick a version):

  ```bash
  npm install -D @playwright/test
  npx playwright install chromium
  ```

- `packageManager` makes Corepack pick the exact npm minor used here
  (npm 11.21.3 on Node 26.14.0). Bump it together with `.nvmrc` deliberately.

## Also change `next.config.ts`

Two small additions are needed for the deployment/DX artifacts:

```ts
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Add when using Dockerfile.web (standalone server output):
  // output: "standalone",
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Fail the production build if the browser API base was never decided.
// `""` is valid and means "same-origin /api/*" (Caddy/nginx proxy topology).
// Dev keeps the existing `http://localhost:8000` fallback in src/lib/api.ts.
if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_API_BASE_URL === undefined) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL must be set for production builds (use \"\" for same-origin /api).",
  );
}
```

Alternative if you keep the current fallback: document that every production
build must pass `NEXT_PUBLIC_API_BASE_URL=""` (same-origin) or the public API
URL; otherwise the browser bundle silently calls `http://localhost:8000`.
