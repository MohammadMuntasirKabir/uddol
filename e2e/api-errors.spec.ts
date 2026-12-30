import { expect, test } from "@playwright/test";

import { SEARCH_PATH, fail, mockApi } from "./support/mock-api";
import { refineSearchOnPage, seedSession, selectButtons } from "./support/page-helpers";

test("search client fetch surfaces a 422 envelope without a retry action", async ({ page }) => {
  await mockApi(page, {
    search: () => ({
      status: 422,
      json: fail(422, "Departure date is outside the bookable window.", {
        error_code: "VALIDATION_FAILED",
        request_id: "mock-422",
      }),
    }),
  });

  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page);

  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("Check the search details.");
  await expect(alert).toContainText("Departure date is outside the bookable window.");
  await expect(alert).toContainText("Reference: mock-422");
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit search" }).first()).toBeVisible();
  await expect(selectButtons(page)).toHaveCount(0);
});

test("login 422 envelope shows the API message and stores no session", async ({ page }) => {
  await mockApi(page, {
    login: () => ({
      status: 422,
      json: fail(422, "That email and password combination is not valid.", {
        error_code: "VALIDATION_FAILED",
        request_id: "mock-login-422",
      }),
    }),
  });
  await page.goto("/auth/login");

  await page.getByLabel("Email address").fill("qa.tester@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Str0ng!Passw0rd");
  await page.locator("form button[type='submit']").first().click();

  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "That email and password combination is not valid.",
  );
  const storage = await page.evaluate(() =>
    [...Object.values(window.localStorage), ...Object.values(window.sessionStorage)].join(" "),
  );
  expect(storage).not.toContain("test-token-123");
});

test("account load 500 envelope shows the error state and Try again recovers", async ({
  page,
}) => {
  let mode: "error" | "ok" = "error";
  await mockApi(page, {
    account: (method) =>
      method === "GET" && mode === "error"
        ? {
            status: 500,
            json: fail(500, "Account service is temporarily unavailable.", {
              error_code: "INTERNAL_ERROR",
              request_id: "mock-account-500",
            }),
          }
        : undefined,
  });
  await seedSession(page);
  await page.goto("/account");

  await expect(
    page.getByRole("heading", { level: 1, name: "We couldn't load your account." }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Account service is temporarily unavailable.",
  );

  mode = "ok";
  await page.getByRole("button", { name: "Try again" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome back, Qa.");
  await expect(page.getByText(/Signed in as/i)).toContainText("qa.tester@example.com");
});
