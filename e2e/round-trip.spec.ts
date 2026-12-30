import { expect, test, type Page } from "@playwright/test";

import { ROUND_TRIP_PATH, mockApi } from "./support/mock-api";
import { refineSearchOnPage, selectButtons } from "./support/page-helpers";

const SESSION_TOKEN = "test-token-123";

async function pickFare(page: Page, flightPattern: RegExp, fareValue: string) {
  await page.getByRole("button", { name: flightPattern }).click();
  const dialog = page.getByRole("dialog", { name: "Choose a fare family" });
  await expect(dialog).toBeVisible();
  await dialog.locator(`input[type="radio"][value="${fareValue}"]`).check();
  await dialog.getByRole("button", { name: "Select fare" }).click();
  await expect(dialog).toBeHidden();
}

function roundTripStatus(page: Page) {
  return page.getByRole("status").filter({ hasText: "Outbound" });
}

test("round-trip search → fares → auth gate → login → full booking preserves both legs", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto(ROUND_TRIP_PATH);
  await refineSearchOnPage(page, "2027-03-11", "2027-03-16");

  // 4 outbound mock itineraries + 2 return mock itineraries.
  await expect(selectButtons(page)).toHaveCount(6);
  await expect(page.getByRole("region", { name: "Outbound" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Returning flights" })).toBeVisible();

  const continueButton = page.getByRole("button", { name: "Continue", exact: true });
  await expect(continueButton).toBeDisabled();

  // Pick outbound 2A 512 Flex, then return BG 211 Flex.
  await pickFare(page, /^View fares for 2A 512/, "mock-2a512-flex");
  await expect(roundTripStatus(page)).toContainText("Outbound 2A 512");
  await expect(roundTripStatus(page)).toContainText("Flex");
  await expect(roundTripStatus(page)).toContainText("pick a flight and fare");
  await expect(continueButton).toBeDisabled();

  await pickFare(page, /^View fares for BG 211/, "mock-bg211-flex");
  await expect(roundTripStatus(page)).toContainText("Return BG 211");
  await expect(roundTripStatus(page)).not.toContainText("pick a flight and fare");
  await expect(continueButton).toBeEnabled();

  await continueButton.click();
  await expect(page).toHaveURL(/\/flights\/book$/);

  // Auth gate keeps both selected legs visible and stored for the return trip.
  await expect(
    page.getByRole("heading", { name: /Sign in to continue your booking/i }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText("2A 512");
  await expect(page.locator("main")).toContainText("BG 211");
  await expect(page.locator("main")).toContainText("Outbound");
  await expect(page.locator("main")).toContainText("Return");

  const storedBeforeLogin = await page.evaluate(() => window.sessionStorage.getItem("uddol.selection.v3"));
  expect(storedBeforeLogin).not.toBeNull();
  const before = JSON.parse(storedBeforeLogin as string);
  expect(before.query.tripType).toBe("round_trip");
  expect(before.query.returnDate).toBe("2027-03-16");
  expect(before.outbound.id).toBe("mock-2a512");
  expect(before.returning.id).toBe("mock-bg211");
  expect(before.returnFareId).toBe("mock-bg211-flex");

  await page.getByRole("link", { name: /Sign in to continue/i }).click();
  await expect(page).toHaveURL(/\/auth\/login\?next=/);
  await page.getByLabel("Email address").fill("qa.tester@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Str0ng!Passw0rd");
  await page.locator("form button[type='submit']").first().click();

  // Back on booking with the selection intact, now authenticated.
  await expect(page).toHaveURL(/\/flights\/book$/);
  await expect(page.getByRole("heading", { name: "Travellers & contact" })).toBeVisible();
  await expect(page.locator("main")).toContainText("2A 512");
  await expect(page.locator("main")).toContainText("BG 211");
  await expect(page.locator("main")).toContainText("Round-trip fare");
  const storedAfterLogin = await page.evaluate(() => window.sessionStorage.getItem("uddol.selection.v3"));
  expect(JSON.parse(storedAfterLogin as string).returning.id).toBe("mock-bg211");

  await page.getByRole("button", { name: /Continue to add-ons/i }).click();
  await expect(page.getByRole("heading", { name: "Add-ons" })).toBeVisible();
  await expect(page.locator("main")).toContainText("10,450");
  await page.getByRole("button", { name: "Continue without extras" }).click();

  await expect(page.getByRole("heading", { name: "Payment", exact: true })).toBeVisible();
  await page.getByRole("radio", { name: /bKash/i }).check();
  await page.getByRole("button", { name: /Pay & confirm/i }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Your booking is confirmed." })).toBeVisible();
  await expect(page.locator("main")).toContainText(/UDD\d{3}/);
  await expect(page.locator("main")).toContainText("INV-MOCK-0001");
  await expect(page.getByText("Flex outbound · Flex return")).toBeVisible();
  await expect(page.locator("main")).toContainText("2A 512");
  await expect(page.locator("main")).toContainText("BG 211");
  // Outbound Flex 5,100 + return Flex 5,350 = 10,450 (mock fixture total).
  await expect(page.locator("main")).toContainText(/10,450/);

  await page.getByRole("link", { name: /Go to your account/i }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome back, Qa.");
  await expect(page.getByText(/1 booking on this account/i)).toBeVisible();
  await expect(page.locator("main")).toContainText("DAC");
  await expect(page.locator("main")).toContainText("CXB");
  await expect(page.locator("main")).toContainText(/UDD\d{3}/);
  await expect(page.getByText("Confirmed", { exact: true }).first()).toBeVisible();

  // The mock login stored the session token for the account page.
  const storage = await page.evaluate(() => ({ local: JSON.stringify(window.localStorage), session: JSON.stringify(window.sessionStorage) }));
  expect(`${storage.local}${storage.session}`).toContain(SESSION_TOKEN);
});
