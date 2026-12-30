import { expect, type Page } from "@playwright/test";

/**
 * The results page renders its first load on the server (see flights/search/page.tsx).
 * Editing the search from the page keeps FlightResults mounted, so the next query is
 * fetched in the browser, where page.route mocks can answer it deterministically.
 */
export async function refineSearchOnPage(page: Page, nextDepart = "2027-03-11") {
  await page.getByRole("button", { name: /edit search/i }).first().click();
  const departInput = page.getByLabel(/^Departure/).first();
  await expect(departInput).toBeVisible();
  await departInput.fill(nextDepart);
  await page.getByRole("button", { name: /search flights/i }).click();
  await expect(page).toHaveURL(new RegExp(`depart=${nextDepart}`));
}

export function selectButtons(page: Page) {
  return page.getByRole("button", { name: /^select/i });
}
