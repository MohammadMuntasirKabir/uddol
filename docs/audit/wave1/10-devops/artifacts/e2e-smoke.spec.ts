// Copy to `e2e/smoke.spec.ts`. Starter smoke tests only — the QA owner should
// extend this with search -> results -> booking-summary and mock-auth journeys.
// Read-only assertions: no test here submits registration, OTP or login forms.
import { test, expect } from "@playwright/test";

const API = "http://127.0.0.1:8000";

test.describe("Uddol smoke", () => {
  test("API is running in mock mode, not live", async ({ request }) => {
    const res = await request.get(`${API}/api/health`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe(true);
    expect(body.data.mode).toBe("mock");
  });

  test("sample flight search returns deterministic inventory", async ({ request }) => {
    const res = await request.get(`${API}/api/flights/search`, {
      params: {
        from: "DAC",
        to: "CXB",
        depart: "2027-01-15",
        tripType: "one_way",
        adults: 1,
        children: 0,
        infants: 0,
        cabin: "economy",
      },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe(true);
    expect(body.data.sampleData).toBe(true);
    expect(body.data.itineraries.length).toBeGreaterThan(0);
    expect(body.data.itineraries[0].departure.airport).toBe("DAC");
  });

  test("home page renders without console errors or horizontal overflow", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(/Uddol/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflows = await page.evaluate(() => {
      const el = document.documentElement;
      return el.scrollWidth > el.clientWidth + 1;
    });
    expect(overflows).toBe(false);
    expect(pageErrors).toEqual([]);
  });

  test("sign-in page renders and is honest about connection state", async ({ page }) => {
    const res = await page.goto("/auth/login");
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(/Sign in/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Sign in to Uddol");
    // In mock mode login works; the API meta endpoint, not the UI copy, decides.
    // The UI must still show a notice when login is unavailable (live mode) —
    // that branch is covered by unit/E2E tests added in wave 2.
  });
});
