import { expect, test, type Page } from "@playwright/test";

import { mockApi } from "./support/mock-api";

const DETAIL_SOFT_404S = [
  "/stays/unknown-stay-id",
  "/holidays/unknown-tour-id",
  "/visa/unknown-visa-id",
];

async function expectSingleNotFoundShell(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "This page never made it to the gate.",
  );
  // The (site) not-found boundary renders content only, so the shell landmarks stay single.
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(page.locator("main#main")).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Helpful links" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Search flights" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to home" }).first()).toBeVisible();
}

test("unknown detail ids return HTTP 404 with a single header, main and footer", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await mockApi(page);

  for (const path of DETAIL_SOFT_404S) {
    const response = await page.goto(path);
    expect(response?.status(), `${path} HTTP status`).toBe(404);
    await expectSingleNotFoundShell(page);
    // The soft-404 must replace the detail shell, not stack a second site frame.
    await expect(page.locator("main")).toContainText(/off the route map/i);
  }

  expect(pageErrors).toEqual([]);
});

test("unknown top-level route returns HTTP 404 with recovery actions and footer", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await mockApi(page);

  const response = await page.goto("/this-route-is-not-real");
  expect(response?.status()).toBe(404);
  await expectSingleNotFoundShell(page);
  await expect(page.getByRole("link", { name: "Back to home" }).first()).toHaveAttribute(
    "href",
    "/",
  );
  await expect(page.getByRole("navigation", { name: "Footer" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Help & FAQ" }).first()).toHaveAttribute(
    "href",
    "/faq",
  );
  expect(pageErrors).toEqual([]);
});
