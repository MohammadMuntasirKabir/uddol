import { expect, test } from "@playwright/test";

import { SEARCH_PATH, mockApi, searchReply } from "./support/mock-api";
import { refineSearchOnPage, selectButtons } from "./support/page-helpers";

const VALID_QUERY = {
  tripType: "one_way",
  from: "DAC",
  to: "CXB",
  depart: "2027-03-11",
  returnDate: "",
  adults: 1,
  children: 0,
  infants: 0,
  cabin: "economy",
};

test("selecting a flight shows the booking summary, disabled payment, and a results back link", async ({
  page,
}) => {
  await mockApi(page, { search: (url) => searchReply(url) });
  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page);

  const firstSelect = selectButtons(page).first();
  await expect(firstSelect).toBeVisible();
  await firstSelect.click();

  await expect(page).toHaveURL(/\/flights\/book/);
  await expect(page.getByText(/outbound/i).first()).toBeVisible();
  await expect(
    page.getByText(/isn.t connected|not connected|isn.t open yet|not open yet/i).first(),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /continue to payment/i })).toBeDisabled();
  await expect(page.locator("main")).toContainText(/৳/);

  const back = page.getByRole("link", { name: /back to results/i });
  await expect(back).toBeVisible();
  const href = await back.getAttribute("href");
  expect(href).toContain("/flights/search?");
  expect(href).toContain("from=DAC");
  expect(href).toContain("to=CXB");
  expect(href).toContain("tripType=one_way");

  await back.click();
  await expect(page).toHaveURL(/\/flights\/search\?/);
  await expect(
    page.getByRole("button", { name: /^(select|try again)/i }).first(),
  ).toBeVisible();
});

test.describe("tampered sessionStorage", () => {
  const cases: { name: string; raw: string }[] = [
    { name: "invalid JSON", raw: "{not json" },
    { name: "empty query and outbound", raw: JSON.stringify({ query: {}, outbound: {} }) },
    {
      name: "outbound missing itinerary fields",
      raw: JSON.stringify({ query: VALID_QUERY, outbound: { id: "broken" } }),
    },
    {
      name: "returning missing itinerary fields",
      raw: JSON.stringify({
        query: { ...VALID_QUERY, tripType: "round_trip", returnDate: "2027-03-16" },
        outbound: {
          id: "ok-outbound",
          airline: { code: "BG", name: "Biman", color: "#000000" },
          flightNumber: "BG 210",
          departure: { airport: "DAC", city: "Dhaka", at: "2027-03-11T08:00:00" },
          arrival: { airport: "CXB", city: "Cox's Bazar", at: "2027-03-11T09:05:00" },
          durationMinutes: 65,
          stops: 0,
          stopAirports: [],
          cabin: "economy",
          fareName: "Saver",
          refundable: false,
          baggageKg: 20,
          price: { amount: 4690, currency: "BDT" },
          totalPrice: { amount: 4690, currency: "BDT" },
        },
        returning: {},
      }),
    },
  ];

  for (const item of cases) {
    test(`renders the empty state without crashing: ${item.name}`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      await mockApi(page);

      await page.addInitScript((raw) => {
        try {
          window.sessionStorage.setItem("uddol.selection", raw);
        } catch {
          // storage can be unavailable; the page must still work
        }
      }, item.raw);

      await page.goto("/flights/book");

      await expect(page.getByRole("heading", { name: /no flight selected/i })).toBeVisible();
      await expect(page.getByRole("button", { name: /continue to payment/i })).toHaveCount(0);
      expect(pageErrors).toEqual([]);
    });
  }
});
