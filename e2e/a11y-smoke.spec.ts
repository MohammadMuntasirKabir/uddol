import { expect, test, type Page } from "@playwright/test";

import { mockApi } from "./support/mock-api";

async function overflowOf(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test("skip link is the first tab stop and jumps to the main landmark", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => ({
    tag: document.activeElement?.tagName ?? "",
    text: (document.activeElement?.textContent ?? "").trim(),
    href: document.activeElement?.getAttribute("href") ?? "",
  }));
  expect(focused.tag).toBe("A");
  expect(focused.text.toLowerCase()).toContain("skip");
  expect(focused.href).toBe("#main");

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  await expect(page.locator("main#main")).toBeVisible();
});

test("airport combobox selects an option with the keyboard", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  const from = page.getByRole("combobox", { name: "From" });
  await expect(from).toBeVisible();
  await from.click();
  await from.fill("syl");

  const option = page.getByRole("option", { name: /Sylhet/i }).first();
  await expect(option).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(from).toHaveValue(/Sylhet \(ZYL\)/);
  await expect(page.getByRole("listbox")).toBeHidden();
});

test("travellers dialog closes on Escape", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");

  const trigger = page.getByRole("button", { name: /traveller/i }).first();
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

const WALK_ROUTES = [
  { path: "/", footer: true },
  { path: "/flights", footer: true },
  { path: "/flights/search", footer: true },
  { path: "/stays", footer: true },
  { path: "/holidays", footer: true },
  { path: "/visa", footer: true },
  { path: "/offers", footer: true },
  { path: "/help", footer: true },
  { path: "/faq", footer: true },
  { path: "/terms", footer: true },
  { path: "/privacy", footer: true },
  { path: "/policies/cancellation", footer: true },
  { path: "/about", footer: true },
  { path: "/contact", footer: true },
  { path: "/auth/login", footer: false },
  { path: "/auth/signup", footer: false },
  { path: "/account", footer: true },
];

test("key routes expose one h1 and single landmarks without console or page errors", async ({
  page,
}) => {
  const problems: string[] = [];
  let current = "";
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console error on ${current}: ${message.text()}`);
  });
  page.on("pageerror", (error) => {
    problems.push(`page error on ${current}: ${error.message}`);
  });
  await mockApi(page);

  for (const route of WALK_ROUTES) {
    current = route.path;
    const response = await page.goto(route.path);
    expect(response?.status(), `${route.path} status`).toBe(200);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading, `${route.path} h1 count`).toHaveCount(1);
    await expect(heading, `${route.path} h1 visible`).toBeVisible();
    await expect(page.getByRole("main"), `${route.path} main`).toHaveCount(1);
    await expect(page.locator("main#main"), `${route.path} main#main`).toHaveCount(1);
    await expect(page.getByRole("banner"), `${route.path} banner`).toHaveCount(1);
    await expect(
      page.getByRole("contentinfo"),
      `${route.path} contentinfo`,
    ).toHaveCount(route.footer ? 1 : 0);
  }

  // Give late client-side fetches a beat to report before failing on console/page errors.
  await page.waitForTimeout(250);
  expect(problems, problems.join("\n")).toEqual([]);
});

test("skip link is the first tab stop on content, auth, account and not-found layouts", async ({
  page,
}) => {
  await mockApi(page);

  for (const path of [
    "/flights",
    "/stays",
    "/auth/login",
    "/auth/signup",
    "/account",
    "/this-route-is-not-real",
  ]) {
    await page.goto(path);
    await expect(page.locator("main#main")).toBeVisible();

    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => ({
      tag: document.activeElement?.tagName ?? "",
      text: (document.activeElement?.textContent ?? "").trim(),
      href: document.activeElement?.getAttribute("href") ?? "",
    }));
    expect(focused.tag, `${path} first tab tag`).toBe("A");
    expect(focused.text.toLowerCase(), `${path} skip text`).toContain("skip");
    expect(focused.href, `${path} skip href`).toBe("#main");

    await page.keyboard.press("Enter");
    await expect(page, `${path} hash`).toHaveURL(/#main$/);
    await expect(page.locator("main#main")).toBeVisible();
  }
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("mobile menu opens and closes on Escape", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");

    const header = page.locator("header");
    const menuButton = header.getByRole("button", { name: /menu/i }).first();
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await expect(header.getByRole("link", { name: "Offers", exact: true }).first()).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await expect(header.getByRole("link", { name: "Offers", exact: true }).first()).toBeHidden();
  });

  test("travellers sheet closes on Escape", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");

    const trigger = page.getByRole("button", { name: /traveller/i }).first();
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(await overflowOf(page)).toBeLessThanOrEqual(1);
  });
});
