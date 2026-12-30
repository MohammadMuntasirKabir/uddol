import { expect, test } from "@playwright/test";

import { mockApi } from "./support/mock-api";

test("help centre search and topic filters narrow the FAQ articles", async ({ page }) => {
  await mockApi(page);
  await page.goto("/help");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /Answers before you ask/i,
  );
  await expect(page.getByText(/Showing \d+ of \d+ articles/i)).toBeVisible();

  const search = page.getByLabel("Search help articles");
  await search.fill("baggage");
  await expect(page.getByText(/Showing \d+ of \d+ articles for .baggage./i)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Baggage", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Clear search" }).click();
  const topics = page.getByRole("group", { name: "Filter by topic" });
  await topics.getByRole("button", { name: /Account/ }).click();
  await expect(page.getByText(/Showing \d+ of \d+ articles in Account/i)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Account", exact: true })).toBeVisible();

  await search.fill("zzzz-no-such-article");
  await expect(page.getByText(/No article matches that search/i)).toBeVisible();
});

test("legal, company and policy content pages render their headings", async ({ page }) => {
  await mockApi(page);
  const legalPages = [
    {
      path: "/terms",
      h1: "Terms & conditions",
      section: "1. About these terms",
    },
    {
      path: "/privacy",
      h1: "Privacy policy",
      section: "1. About this policy",
    },
    {
      path: "/policies/cancellation",
      h1: "Cancellation, refund & rescheduling policy",
      section: "1. About this draft policy",
    },
  ];
  for (const entry of legalPages) {
    await page.goto(entry.path);
    await expect(page.getByRole("heading", { level: 1 }), entry.path).toHaveText(entry.h1);
    await expect(
      page.getByRole("heading", { level: 2, name: entry.section }),
      entry.path,
    ).toBeVisible();
    await expect(page.getByRole("note", { name: "Draft notice" }), entry.path).toBeVisible();
  }

  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "We are building a calmer way to travel.",
  );
  await page.goto("/contact");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The inbox is being set up.");
});

test("FAQ page groups questions and expands answers as an accordion", async ({ page }) => {
  await mockApi(page);
  await page.goto("/faq");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Good questions, plain answers/i);
  await expect(page.getByRole("heading", { name: "Booking", exact: true })).toBeVisible();

  const question = page.getByRole("button", { name: /What works on Uddol today/i });
  await expect(question).toHaveAttribute("aria-expanded", "false");
  await question.click();
  await expect(question).toHaveAttribute("aria-expanded", "true");
  const answer = page.getByRole("region", { name: /What works on Uddol today/i });
  await expect(answer).toBeVisible();
  await expect(answer).toContainText(/sample/i);
});

test("offers page renders the live sample board and filters by type", async ({ page }) => {
  await page.goto("/offers");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /Small things that add up/i,
  );
  await expect(page.getByText(/Sample board/i).first()).toBeVisible();
  await expect(page.getByText(/Showing 10 sample offers/i)).toBeVisible();
  await expect(page.getByText("A softer landing on your first flight")).toBeVisible();

  await page.getByRole("tab", { name: "Flights", exact: true }).click();
  await expect(page).toHaveURL(/[?&]type=flight/);
  await expect(page.getByText(/Showing 4 sample offers in Flights/i)).toBeVisible();
  await expect(page.getByText("A softer landing on your first flight")).toBeVisible();
  await expect(page.getByText("Stay a night longer")).toHaveCount(0);
});
