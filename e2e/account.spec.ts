import { expect, test, type Page } from "@playwright/test";

import { mockApi } from "./support/mock-api";

const SESSION_KEY = "uddol.session.v1";

async function seedSession(page: Page) {
  const session = {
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
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value));
    },
    { key: SESSION_KEY, value: session },
  );
}

test("account profile update persists and sign out clears the session", async ({ page }) => {
  await mockApi(page);
  // Seed via the page origin so the sign-out navigation does not re-seed storage.
  await page.goto("/");
  const session = {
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
  await page.evaluate((value) => {
    window.localStorage.setItem("uddol.session.v1", JSON.stringify(value));
  }, session);
  await page.goto("/account");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome back, Qa.");
  await page.locator("#profile-firstName").fill("Qadir");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome back, Qadir.");

  const mainSignOut = page.locator("main").getByRole("button", { name: "Sign out" });
  await mainSignOut.click();
  await expect(page).toHaveURL(/\/$/);

  const storage = await page.evaluate(() =>
    [...Object.values(window.localStorage), ...Object.values(window.sessionStorage)].join(" "),
  );
  expect(storage).not.toContain("test-token-123");
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();

  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("You're not signed in.");
  await expect(page.getByRole("main").getByRole("link", { name: "Sign in" })).toBeVisible();
});

test("account loads profile and bookings, saves profile edits and manages travellers", async ({
  page,
}) => {
  await mockApi(page);
  await seedSession(page);
  await page.goto("/account");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome back, Qa.");
  await expect(page.getByText(/Signed in as/i)).toContainText("qa.tester@example.com");
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.getByText("No bookings yet.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved travellers" })).toBeVisible();
  await expect(page.getByText("No saved travellers yet.", { exact: false })).toBeVisible();

  // Profile edit
  await page.locator("#profile-firstName").fill("Qadir");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome back, Qadir.");

  // Add a traveller
  await page.locator("#traveller-firstName").fill("Trav");
  await page.locator("#traveller-lastName").fill("Eller");
  await page.locator("#traveller-dateOfBirth").fill("1990-05-05");
  await page.getByRole("button", { name: "Add traveller" }).click();
  await expect(page.getByText("Trav saved to your travellers.")).toBeVisible();
  await expect(page.getByText("1 saved traveller")).toBeVisible();
  await expect(page.getByText("Mr Trav Eller")).toBeVisible();

  // Remove with confirmation
  await page.getByRole("button", { name: "Remove Mr Trav Eller" }).click();
  const confirmGroup = page.getByRole("group", { name: "Remove Mr Trav Eller?" });
  await expect(confirmGroup).toBeVisible();
  await confirmGroup.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.getByText("Trav removed from your travellers.")).toBeVisible();
  await expect(page.getByText("No saved travellers yet.", { exact: false })).toBeVisible();
});
