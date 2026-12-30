import { expect, test } from "@playwright/test";

import { SEARCH_PATH, mockApi, searchReply } from "./support/mock-api";
import {
  expectNoHorizontalOverflow,
  refineSearchOnPage,
  selectButtons,
  waitForHomeSearchReady,
} from "./support/page-helpers";

test("home search defaults to round trip and submits both dates", async ({ page }) => {
  const searchRequests: string[] = [];
  await mockApi(page, {
    search: (url) => {
      searchRequests.push(url.search);
      return searchReply(url);
    },
  });

  await page.goto("/");
  await waitForHomeSearchReady(page);

  await expect(page.getByRole("button", { name: "Round trip", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByLabel(/^Return/).first()).toBeVisible();
  await page.getByLabel(/^Departure/).first().fill("2027-03-10");
  await page.getByLabel(/^Return/).first().fill("2027-03-15");
  await page.getByRole("button", { name: /search flights/i }).click();

  await expect(page).toHaveURL(/\/flights\/search\?/);
  const params = new URL(page.url()).searchParams;
  expect(params.get("from")).toBe("DAC");
  expect(params.get("to")).toBe("CXB");
  expect(params.get("tripType")).toBe("round_trip");
  expect(params.get("depart")).toBe("2027-03-10");
  expect(params.get("return")).toBe("2027-03-15");

  await expect(page.getByRole("heading", { name: /outbound/i }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /returning/i }).first()).toBeVisible();

  await refineSearchOnPage(page, "2027-03-11", "2027-03-16");
  await expect(selectButtons(page)).toHaveCount(6);
  expect(searchRequests.some((query) => query.includes("tripType=round_trip"))).toBe(true);
  expect(searchRequests.some((query) => query.includes("depart=2027-03-11"))).toBe(true);
});

test("home search supports one-way and fare type in the query and results header", async ({
  page,
}) => {
  await mockApi(page, { search: (url) => searchReply(url) });
  await page.goto("/");
  await waitForHomeSearchReady(page);

  await page.getByRole("button", { name: "One way", exact: true }).click();
  await expect(page.getByLabel(/^Return/)).toHaveCount(0);
  await page.getByLabel("Fare type").selectOption("umrah");
  await expect(page.getByText(/Umrah fares are for pilgrimage travel/i)).toBeVisible();
  await page.getByLabel(/^Departure/).first().fill("2027-03-10");
  await page.getByRole("button", { name: /search flights/i }).click();

  await expect(page).toHaveURL(/\/flights\/search\?/);
  const params = new URL(page.url()).searchParams;
  expect(params.get("tripType")).toBe("one_way");
  expect(params.get("return")).toBeNull();
  expect(params.get("fareType")).toBe("umrah");

  await refineSearchOnPage(page, "2027-03-11");
  await expect(selectButtons(page)).toHaveCount(4);
  await expect(page.getByText(/Umrah fare/i).first()).toBeVisible();
});

test("multi-city submits two legs and renders each leg section", async ({ page }) => {
  await mockApi(page, { search: (url) => searchReply(url) });
  await page.goto("/");
  await waitForHomeSearchReady(page);

  await page.getByRole("button", { name: /multi city/i }).click();

  const toBoxes = page.getByRole("combobox", { name: "To" });
  await expect(toBoxes).toHaveCount(2);
  await toBoxes.nth(1).click();
  await toBoxes.nth(1).fill("DAC");
  await page.getByRole("option", { name: /DAC/ }).first().click();
  await page.getByRole("button", { name: /search flights/i }).click();

  await expect(page).toHaveURL(/tripType=multi_city/);
  const params = new URL(page.url()).searchParams;
  const legs = params.getAll("leg");
  expect(legs).toHaveLength(2);
  expect(legs[0]).toContain("DAC,CXB,");
  expect(legs[1]).toContain("CXB,DAC,");

  await expect(page.getByRole("heading", { name: /leg 1/i }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: /leg 2/i }).first()).toBeVisible();
  await expect(page.getByText(/Multi-city fares are quoted leg by leg/i)).toBeVisible();
  await expect(selectButtons(page).first()).toBeVisible();
});

test("sort, filters and carrier strip round-trip through the URL and survive reload", async ({
  page,
}) => {
  await mockApi(page, { search: (url) => searchReply(url) });

  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page, "2027-03-11");
  await expect(selectButtons(page)).toHaveCount(4);

  const summary = page.locator('p[role="status"]').filter({ hasText: /Showing/ });
  await expect(summary).toContainText("Showing 4 of 4 flights");
  await expect(summary).toContainText("Sorted by Cheapest");
  await expect(page.getByRole("button", { name: /^Cheapest/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: /^Fastest/i }).click();
  await expect(page).toHaveURL(/[?&]sort=fastest/);
  await expect(summary).toContainText("Sorted by Fastest");

  await page.getByRole("button", { name: /^Non-stop, \d+ flights?/ }).click();
  await expect(page).toHaveURL(/[?&]stops=0/);
  await expect(summary).toContainText("Showing 3 of 4 flights");
  await expect(summary).toContainText("1 filter");
  await expect(selectButtons(page)).toHaveCount(3);

  await page.reload();
  await expect(page).toHaveURL(/sort=fastest/);
  await expect(page).toHaveURL(/stops=0/);
  await expect(page.getByRole("button", { name: /^Fastest/i })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: /^Non-stop,/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const reloadedSummary = page.locator('p[role="status"]').filter({ hasText: /Showing/ });
  await expect(reloadedSummary).toContainText("Sorted by Fastest");
  await expect(reloadedSummary).toContainText("1 filter");
});

test("airline strip narrows the server-rendered results and All carriers resets them", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto(SEARCH_PATH);

  const summary = page.locator('p[role="status"]').filter({ hasText: /Showing/ });
  await expect(summary).toContainText("Showing 10 of 10 flights");
  const allCarriers = page.getByRole("button", { name: "All carriers", exact: true });
  await expect(allCarriers).toHaveAttribute("aria-pressed", "true");

  const carrierChips = page.getByRole("button", { name: /filter by this airline/ });
  await expect(carrierChips.first()).toBeVisible();
  const label = (await carrierChips.first().getAttribute("aria-label")) ?? "";
  const countMatch = label.match(/for (\d+) flights?/);
  expect(countMatch).not.toBeNull();
  const count = Number(countMatch?.[1]);
  const airlineName = label.split(":")[0];
  const chip = page.getByRole("button", { name: new RegExp(`^${airlineName}:`) });
  await chip.click();

  await expect(page).toHaveURL(/[?&]airlines=/);
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(summary).toContainText(`Showing ${count} of 10 flights`);
  await expect(allCarriers).toHaveAttribute("aria-pressed", "false");

  await allCarriers.click();
  await expect(summary).toContainText("Showing 10 of 10 flights");
  await expect(page).not.toHaveURL(/airlines=/);
});

test.describe("mobile 390", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("search widget submits without horizontal overflow", async ({ page }) => {
    await mockApi(page, { search: (url) => searchReply(url) });
    await page.goto("/");
    await waitForHomeSearchReady(page);
    await expectNoHorizontalOverflow(page);

    await page.getByLabel(/^Departure/).first().fill("2027-03-10");
    await page.getByLabel(/^Return/).first().fill("2027-03-15");
    await page.getByRole("button", { name: /search flights/i }).click();
    await expect(page).toHaveURL(/\/flights\/search\?/);
    await refineSearchOnPage(page, "2027-03-11", "2027-03-16");
    await expect(selectButtons(page).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
});
