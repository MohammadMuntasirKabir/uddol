import { expect, test } from "@playwright/test";

import { mockApi } from "./support/mock-api";

test("stays explorer lists, filters and searches sample hotels", async ({ page }) => {
  await mockApi(page);
  await page.goto("/stays");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Places to sleep/i);
  await expect(
    page.getByRole("heading", { name: /Sample stays across Bangladesh/i }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample Seaside Resort", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample City Suites", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample Riverside Inn", exact: true })).toBeVisible();
  await expect(page.getByText(/3 sample stays/i).first()).toBeVisible();

  await page.getByRole("button", { name: /Under ৳5,000/ }).click();
  await expect(page.getByText(/Showing 1 of 3 sample stays/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample Riverside Inn", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample Seaside Resort", exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await expect(page.getByText(/3 sample stays/i).first()).toBeVisible();

  await page.getByLabel("Destination").selectOption("Cox's Bazar");
  await page.getByRole("button", { name: /Search stays/i }).click();
  await expect(page.getByRole("heading", { name: /Stays in Cox's Bazar/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample Seaside Resort", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sample City Suites", exact: true })).toHaveCount(0);
});

test("stay detail renders the local API detail with rooms and not-connected booking", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/stays/hotel-sagar-nirmal-bay?checkIn=2027-03-10&checkOut=2027-03-12&guests=2");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Sagar Nirmal Bay Resort");
  await expect(page.getByRole("heading", { name: "About this stay" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Choose a room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deluxe Sea View Room" })).toBeVisible();
  await expect(page.getByText(/Estimated room total/i)).toBeVisible();
  await expect(page.getByText(/Hotel booking is not connected yet/i).first()).toBeVisible();
  const book = page.getByRole("button", { name: "Booking not connected" });
  await expect(book).toBeVisible();
  await expect(book).toBeDisabled();
});

test("holidays and umrah explorers render sample packages and filter by country", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/holidays");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Small-group trips/i);
  await expect(page.getByRole("heading", { name: "Holiday packages" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cox's Bazar 3-night sample package/i })).toBeVisible();
  await expect(page.getByText(/3 packages in the sample catalogue/i)).toBeVisible();

  await page.getByLabel("Country").selectOption("Thailand");
  await expect(page.getByText(/1 package matches your filters/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Bangkok 4-night sample package/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cox's Bazar 3-night sample package/i })).toHaveCount(0);

  await page.goto("/umrah");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Umrah, with the details/i);
  await expect(page.getByRole("heading", { name: "Umrah packages" })).toBeVisible();
  await expect(page.getByText(/3 packages in the sample catalogue/i)).toBeVisible();
});

test("holiday and umrah details render itinerary, inclusions and disabled enquiry", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/holidays/tour-sajek-valley-cloud");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Sajek Valley: Cloud Trail Weekend",
  );
  await expect(page.getByRole("heading", { name: "Itinerary" })).toBeVisible();
  await expect(page.getByText("Overnight bus to Khagrachhari")).toBeVisible();
  await expect(page.getByText(/2 nights in a valley-view cottage/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Enquire about this trip" })).toBeDisabled();
  await expect(page.getByText(/Enquiry submission is not connected yet/i)).toBeVisible();

  await page.goto("/holidays/umrah-economy-9n");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Umrah Economy: Makkah & Madinah",
  );
  await expect(page.getByRole("link", { name: "All Umrah packages" })).toHaveAttribute(
    "href",
    "/umrah",
  );
  await expect(page.getByRole("button", { name: "Enquire about this trip" })).toBeDisabled();
});

test("visa explorer lists sample services and filters by destination", async ({ page }) => {
  await mockApi(page);
  await page.goto("/visa");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Paperwork, without the/i);
  await expect(page.getByText(/3 visa services in the sample catalogue/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Thailand tourist visa \(sample\)/i })).toBeVisible();

  await page.getByLabel("Destination").selectOption("Thailand");
  await expect(page.getByText(/1 visa service matches your filters/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Thailand tourist visa \(sample\)/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /UAE tourist visa \(sample\)/i })).toHaveCount(0);
});

test("visa detail renders checklist and validates and submits the inquiry form", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/visa/visa-thailand-tourist");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Thailand Tourist e-Visa");
  await expect(page.getByRole("heading", { name: "Requirements" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Documents to prepare" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Steps" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Request this visa" })).toBeVisible();

  await page.getByRole("button", { name: /Send inquiry/i }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await expect(page.locator("#visa-inquiry-name-error")).toHaveText("Enter your full name.");

  await page.getByLabel("Full name").fill("Nadia Rahman");
  await page.getByLabel("Email", { exact: true }).fill("nadia@example.com");
  await page.locator("#visa-inquiry-mobile").fill("01712345678");
  await page.locator("#visa-inquiry-consent").check();
  await page.getByRole("button", { name: /Send inquiry/i }).click();

  await expect(page.getByRole("status").filter({ hasText: "mock-inquiry-1" })).toBeVisible();
  await expect(page.getByText(/Inquiry recorded/i)).toBeVisible();
  await expect(page.getByText(/This is a mock receipt, not a visa application/i)).toBeVisible();
});
