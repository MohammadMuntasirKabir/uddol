import { expect, type Page } from "@playwright/test";

/**
 * The results page renders its first load on the server (see flights/search/page.tsx).
 * Editing the search from the page keeps FlightResults mounted, so the next query is
 * fetched in the browser, where page.route mocks can answer it deterministically.
 *
 * Round-trip searches need a return date on/after the new departure date, so pass one
 * that sits after `nextDepart` (the helper fills it when the Return field is visible).
 */
export async function refineSearchOnPage(
  page: Page,
  nextDepart = "2027-03-11",
  nextReturn = "2027-03-16",
) {
  await page.getByRole("button", { name: /edit search/i }).first().click();
  const departInput = page.getByLabel(/^Departure/).first();
  await expect(departInput).toBeVisible();
  await departInput.fill(nextDepart);
  const returnInput = page.getByLabel(/^Return/).first();
  if (await returnInput.isVisible().catch(() => false)) {
    await returnInput.fill(nextReturn);
  }
  await page.getByRole("button", { name: /search flights/i }).click();
  await expect(page).toHaveURL(new RegExp(`depart=${nextDepart}`));
}

/** Current results cards expose a "View fares" button (plus "Change fare" once picked). */
export function selectButtons(page: Page) {
  return page.getByRole("button", { name: /^View fares/i });
}

/** Wait until the home widget has hydrated and its nearby-fares fetch has settled. */
export async function waitForHomeSearchReady(page: Page) {
  await expect(
    page.getByRole("group", { name: "Nearby departure dates with indicative sample fares" }),
  ).toBeVisible();
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

export const SESSION_KEY = "uddol.session.v1";
export const SELECTION_KEY = "uddol.selection.v3";

/** Seeded session used by account/booking specs. Uses an example.com address only. */
export function testSession() {
  return {
    token: "test-token-123",
    user: {
      email: "qa.tester@example.com",
      title: "MR",
      firstName: "Qa",
      lastName: "Tester",
      companyName: "Example Travel",
      accountType: "agency",
      emailVerified: true,
    },
    expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  };
}

/**
 * Seed the stored session before the first navigation. addInitScript re-runs on every
 * document load, so use this for read-only session flows (not sign-out assertions).
 */
export async function seedSession(page: Page) {
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value));
    },
    { key: SESSION_KEY, value: testSession() },
  );
}
