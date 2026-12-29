// Copy to repo root as `playwright.config.ts`.
// Prerequisite: `npm install -D @playwright/test && npx playwright install chromium`.
// Design: ALWAYS starts its own API with FLYBOOKING_MODE=mock on 127.0.0.1:8000 and
// its own Next dev server on 127.0.0.1:3200. Existing servers are never reused, so
// the suite can never touch the live registration proxy by accident.
import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  workers: CI ? 2 : undefined,
  reporter: CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3200",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Requires backend/uv.lock + pyproject.toml. Until then replace with:
      // "cd backend && FLYBOOKING_MODE=mock .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000"
      command:
        "cd backend && uv run --frozen uvicorn app.main:app --host 127.0.0.1 --port 8000",
      url: "http://127.0.0.1:8000/api/health",
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        FLYBOOKING_MODE: "mock",
        RATE_LIMIT_ENABLED: "false",
        ENVIRONMENT: "test",
      },
    },
    {
      command: "npm run dev",
      url: "http://127.0.0.1:3200",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NEXT_PUBLIC_API_BASE_URL: "http://127.0.0.1:8000",
      },
    },
  ],
});
