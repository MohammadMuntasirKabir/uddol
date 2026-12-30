import { expect, test } from "@playwright/test";

import { mockApi } from "./support/mock-api";
import { expectNoHorizontalOverflow, waitForHomeSearchReady } from "./support/page-helpers";

const MOBILE_ROUTES = [
  "/",
  "/flights",
  "/flights/search",
  "/flights/book",
  "/stays",
  "/holidays",
  "/visa",
  "/offers",
  "/auth/signup",
  "/account",
];

test.describe("mobile 390 layout", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("required routes render their main heading without horizontal overflow", async ({
    page,
  }) => {
    await mockApi(page);

    for (const path of MOBILE_ROUTES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }), `${path} heading`).toBeVisible();
      if (path === "/") {
        await waitForHomeSearchReady(page);
      }
      await expectNoHorizontalOverflow(page);
    }
  });
});
