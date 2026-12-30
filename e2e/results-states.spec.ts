import { expect, test } from "@playwright/test";

import { SEARCH_PATH, collectApiRequests, fail, mockApi, ok, resultsFor } from "./support/mock-api";
import { refineSearchOnPage, selectButtons } from "./support/page-helpers";

test("a 500 envelope shows the error state and Try again recovers", async ({ page }) => {
  let mode: "error" | "ok" = "error";
  await mockApi(page, {
    search: (url) =>
      mode === "error"
        ? {
            status: 500,
            json: fail(500, "Our search desk hit a snag. Please try again in a moment.", {
              request_id: "mock-500",
            }),
          }
        : { json: ok(resultsFor(url)) },
  });

  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page);

  const retry = page.getByRole("button", { name: /try again/i });
  await expect(retry).toBeVisible();
  await expect(page.getByText(/search desk hit a snag/i)).toBeVisible();
  await expect(page.getByText(/mock-500/)).toBeVisible();
  await expect(page.getByText(/We couldn.t load flights just now/i)).toBeVisible();
  await expect(selectButtons(page)).toHaveCount(0);

  mode = "ok";
  await retry.click();
  await expect(selectButtons(page)).toHaveCount(4);
});

test("an aborted request shows a friendly network error without dev-host details", async ({
  page,
}) => {
  await mockApi(page, { search: () => ({ abort: "failed" }) });

  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page);

  await expect(page.getByRole("button", { name: /try again/i })).toBeVisible();
  await expect(selectButtons(page)).toHaveCount(0);
  const text = await page.locator("main").innerText();
  expect(text).toMatch(/reach/i);
  expect(text).not.toMatch(/port 8000|fastapi/i);
});

test("invalid search params are rejected before any API request", async ({ page }) => {
  const calls = collectApiRequests(page);
  await mockApi(page, { search: (url) => ({ json: ok(resultsFor(url)) }) });

  await page.goto(
    "/flights/search?from=DAC&to=DAC&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
  );
  await expect(page.locator("main")).toContainText(/different/i);
  await expect(page.getByRole("heading", { name: /Let.s fix that search/i })).toBeVisible();
  await expect(selectButtons(page)).toHaveCount(0);

  await page.goto(
    "/flights/search?from=DAC&to=CXB&depart=2020-01-01&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
  );
  await expect(page.locator("main")).toContainText(/from today onwards|past|before today/i);
  await expect(selectButtons(page)).toHaveCount(0);

  const searchCalls = calls.filter((url) => url.includes("/api/flights/search"));
  expect(searchCalls).toHaveLength(0);
});

test("zero results shows an explicit empty state with no cards", async ({ page }) => {
  await mockApi(page, { search: (url) => ({ json: ok(resultsFor(url, { empty: true })) }) });

  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page);

  await expect(page.getByText(/No flights found for this route and date/i).first()).toBeVisible();
  await expect(selectButtons(page)).toHaveCount(0);
  const text = await page.locator("main").innerText();
  expect(text).toMatch(/0 of 0|no flights/i);
});
