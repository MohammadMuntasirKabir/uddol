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
