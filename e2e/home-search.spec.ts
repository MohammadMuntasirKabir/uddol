import { expect, test } from "@playwright/test";

import { SEARCH_PATH, mockApi, searchReply } from "./support/mock-api";
import { refineSearchOnPage, selectButtons } from "./support/page-helpers";

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

test("home search widget submits a one-way search and renders mocked results", async ({ page }) => {
  const searchRequests: string[] = [];
  await mockApi(page, {
    search: (url) => {
      searchRequests.push(url.search);
      return searchReply(url);
    },
  });

  await page.goto("/");

  const from = page.getByRole("combobox", { name: "From" });
  await from.click();
  await from.fill("DAC");
  await page.getByRole("option", { name: /DAC/ }).first().click();

  const to = page.getByRole("combobox", { name: "To" });
  await to.click();
  await to.fill("CXB");
  await page.getByRole("option", { name: /CXB/ }).first().click();

  await page.getByRole("button", { name: /search flights/i }).click();

  await expect(page).toHaveURL(/\/flights\/search\?/);
  const params = new URL(page.url()).searchParams;
  expect(params.get("from")).toBe("DAC");
  expect(params.get("to")).toBe("CXB");
  expect(params.get("tripType")).toBe("one_way");
  expect(params.get("depart")).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await refineSearchOnPage(page);
  await expect(selectButtons(page)).toHaveCount(4);
  await expect(page.getByText(/4 of 4 flights/i).first()).toBeVisible();
  expect(searchRequests.length).toBeGreaterThan(0);
});

test("round trip adds a return date and shows both legs", async ({ page }) => {
  await mockApi(page, { search: (url) => searchReply(url) });

  await page.goto("/");
  await page.getByRole("button", { name: "Round trip", exact: true }).click();
  await expect(page.getByLabel(/^Return/).first()).toBeVisible();

  await page.getByRole("button", { name: /search flights/i }).click();

  await expect(page).toHaveURL(/\/flights\/search\?/);
  const params = new URL(page.url()).searchParams;
  expect(params.get("tripType")).toBe("round_trip");
  const depart = params.get("depart") ?? "";
  const returnDate = params.get("return") ?? "";
  expect(depart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(returnDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(returnDate >= depart).toBe(true);

  await refineSearchOnPage(page);
  await expect(page.getByRole("heading", { name: /outbound/i }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /returning/i }).first()).toBeVisible();
  await expect(selectButtons(page)).toHaveCount(6);
});

test("multi-city stays on the page with an inline explanation", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await page.getByRole("button", { name: /multi city/i }).click();
  await page.getByRole("button", { name: /search flights/i }).click();

  expect(new URL(page.url()).pathname).toBe("/");
  const main = page.locator("main");
  await expect(main.getByRole("alert").first()).toContainText(/multi[- ]city/i);
});

test("sort and filters round-trip through the URL and survive reload", async ({ page }) => {
  await mockApi(page, { search: (url) => searchReply(url) });

  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page);
  await expect(selectButtons(page)).toHaveCount(4);
  await expect(page.getByRole("button", { name: /^cheapest/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText(/4 of 4 flights/i).first()).toBeVisible();

  await page.getByRole("button", { name: /^fastest/i }).click();
  await expect(page).toHaveURL(/[?&]sort=fastest/);

  await page.getByRole("button", { name: "Non-stop", exact: true }).first().click();
  await expect(page).toHaveURL(/[?&]stops=0/);
  await expect(page.getByText(/3 of 4 flights/i).first()).toBeVisible();
  await expect(selectButtons(page)).toHaveCount(3);

  await page.reload();
  await expect(page).toHaveURL(/sort=fastest/);
  await expect(page).toHaveURL(/stops=0/);
  await expect(page.getByRole("button", { name: /^fastest/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "Non-stop", exact: true }).first(),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/Sorted by Fastest|Fastest sort/i).first()).toBeVisible();
  await expect(page.getByText(/1 filter/i).first()).toBeVisible();
});

test.describe("mobile 390", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("search widget submits without horizontal overflow", async ({ page }) => {
    await mockApi(page, { search: (url) => searchReply(url) });
    await page.goto("/");
    await expectNoHorizontalOverflow(page);

    await page.getByRole("button", { name: /search flights/i }).click();
    await expect(page).toHaveURL(/\/flights\/search\?/);
    await refineSearchOnPage(page);
    await expect(selectButtons(page).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
});
