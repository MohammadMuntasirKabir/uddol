import { expect, test, type Page } from "@playwright/test";

import { SEARCH_PATH, mockApi } from "./support/mock-api";
import { refineSearchOnPage } from "./support/page-helpers";

async function openMockedResults(page: Page) {
  await mockApi(page);
  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page, "2027-03-11");
  await expect(page.getByRole("button", { name: /^View fares/i })).toHaveCount(4);
}

test("flight details drawer shows the segment timeline and closes on Escape", async ({ page }) => {
  await openMockedResults(page);

  await page.getByRole("button", { name: /^Flight details for 2A 512/i }).click();
  const dialog = page.getByRole("dialog", { name: "Flight details" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Segment timeline" })).toBeVisible();
  await expect(dialog).toContainText("Layover in CGP");
  await expect(dialog).toContainText("ATR72");
  await expect(dialog).toContainText(/Sample schedule for this preview build/i);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("fare selector lists families, loads rules, revalidates and sends selection to the booking gate", async ({
  page,
}) => {
  await openMockedResults(page);

  await page.getByRole("button", { name: /^View fares for 2A 512/i }).click();
  const dialog = page.getByRole("dialog", { name: "Choose a fare family" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("4 options");
  await expect(dialog).toContainText("Saver");
  await expect(dialog).toContainText("Smart");
  await expect(dialog).toContainText("Flex");
  await expect(dialog).toContainText("Premium Flex");

  await dialog.locator('input[type="radio"][value="mock-2a512-flex"]').check();

  await dialog.getByRole("button", { name: "Fare rules" }).nth(2).click();
  await expect(dialog.getByRole("button", { name: "Hide fare rules" })).toBeVisible();
  await expect(dialog).toContainText("Baggage by segment");
  await expect(dialog).toContainText("Cancellation & changes");
  await expect(dialog).toContainText("Fare breakdown");
  await expect(dialog).toContainText("Sample rules from Uddol's preview inventory.");
  await expect(dialog).toContainText("Segment 1 · Adult");

  await dialog.getByRole("button", { name: "Select fare" }).click();

  await expect(page).toHaveURL(/\/flights\/book$/);
  await expect(
    page.getByRole("heading", { name: /Sign in to continue your booking/i }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText("Flex");
  await expect(page.locator("main")).toContainText(/2A 512/);
});

test("fare revalidation failure pauses the selection with a retryable error", async ({ page }) => {
  await mockApi(page);
  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page, "2027-03-11");

  await page.route("**/api/flights/search/sessions/**/fares/**/revalidate", async (route) => {
    await route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        status: false,
        status_code: 409,
        message: "The fare changed. Re-check before continuing.",
        error_code: "FARE_CHANGED",
      }),
    });
  });

  await page.getByRole("button", { name: /^View fares/i }).first().click();
  const dialog = page.getByRole("dialog", { name: "Choose a fare family" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Select fare" }).click();

  await expect(dialog.getByRole("alert")).toContainText(/fare changed/i);
  await expect(page).toHaveURL(/\/flights\/search\?/);
});
