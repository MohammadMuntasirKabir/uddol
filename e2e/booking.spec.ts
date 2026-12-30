import { expect, test } from "@playwright/test";

import { SEARCH_PATH, collectApiRequests, mockApi } from "./support/mock-api";
import { refineSearchOnPage } from "./support/page-helpers";

const SELECTION_KEY = "uddol.selection.v3";
const SESSION_KEY = "uddol.session.v1";

const VALID_SELECTION = {
  query: {
    tripType: "one_way",
    from: "DAC",
    to: "CXB",
    depart: "2027-03-10",
    returnDate: "",
    adults: 1,
    children: 0,
    infants: 0,
    cabin: "economy",
    fareType: "regular",
  },
  outbound: {
    id: "mock-bg210",
    airline: { code: "BG", name: "Biman Bangladesh Airlines", color: "#1F6F4A" },
    flightNumber: "BG 210",
    departure: { airport: "DAC", city: "Dhaka", at: "2027-03-10T08:00:00" },
    arrival: { airport: "CXB", city: "Cox's Bazar", at: "2027-03-10T09:05:00" },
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
  searchId: "mock-search-1",
  fareId: "mock-bg210-saver",
};

function seededSession() {
  return {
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
}

test("booking auth gate keeps the selection and sends sign-in back to booking", async ({
  page,
}) => {
  const calls = collectApiRequests(page);
  await page.addInitScript(
    ({ key, selection }) => {
      window.sessionStorage.setItem(key, JSON.stringify(selection));
    },
    { key: SELECTION_KEY, selection: VALID_SELECTION },
  );
  await mockApi(page);
  await page.goto("/flights/book");

  await expect(
    page.getByRole("heading", { name: /Sign in to continue your booking/i }),
  ).toBeVisible();
  await expect(page.getByText("Sign-in required")).toBeVisible();
  await expect(page.locator("main")).toContainText("Biman Bangladesh Airlines");
  await expect(page.locator("main")).toContainText("Saver");
  expect(calls.filter((url) => url.includes("/api/bookings"))).toHaveLength(0);

  const signIn = page.getByRole("link", { name: /Sign in to continue/i });
  await expect(signIn).toHaveAttribute("href", "/auth/login?next=/flights/book");
  await signIn.click();
  await expect(page).toHaveURL(/\/auth\/login\?next=/);
});

test("fare selection → login gate → four-step booking → confirmation → account booking", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto(SEARCH_PATH);
  await refineSearchOnPage(page, "2027-03-11");

  const viewFares = page.getByRole("button", { name: /^View fares/i });
  await expect(viewFares).toHaveCount(4);
  await viewFares.first().click();

  const fareDialog = page.getByRole("dialog", { name: "Choose a fare family" });
  await expect(fareDialog).toBeVisible();
  await fareDialog.getByRole("button", { name: "Select fare" }).click();

  await expect(page).toHaveURL(/\/flights\/book$/);
  await expect(
    page.getByRole("heading", { name: /Sign in to continue your booking/i }),
  ).toBeVisible();
  await page.getByRole("link", { name: /Sign in to continue/i }).click();

  await expect(page).toHaveURL(/\/auth\/login\?next=/);
  await page.getByLabel("Email address").fill("qa.tester@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Str0ng!Passw0rd");
  await page.locator("form button[type='submit']").first().click();

  await expect(page).toHaveURL(/\/flights\/book$/);

  // Step 1 — travellers & contact (prefilled from the signed-in profile)
  await expect(page.getByRole("heading", { name: "Travellers & contact" })).toBeVisible();
  await expect(page.locator("#pax-0-firstName")).toHaveValue("Qa");
  await expect(page.locator("#pax-0-lastName")).toHaveValue("Tester");
  await expect(page.locator("#pax-0-gender")).toHaveValue("M");
  await expect(page.locator("#pax-0-dateOfBirth")).toHaveValue("1990-01-01");
  await expect(page.locator("#contact-email")).toHaveValue("qa.tester@example.com");
  await expect(page.locator("#contact-mobile")).toHaveValue("1712345678");
  await page.getByRole("button", { name: /Continue to add-ons/i }).click();

  // Step 2 — add-ons
  await expect(page.getByRole("heading", { name: "Add-ons" })).toBeVisible();
  await expect(page.getByText("Extra 15 kg checked baggage")).toBeVisible();
  await page.locator("#addon-extra_baggage").check();
  await page.getByRole("button", { name: /Save & continue to payment/i }).click();

  // Step 3 — payment (demo)
  await expect(page.getByRole("heading", { name: "Payment", exact: true })).toBeVisible();
  await expect(page.getByText(/Fare re-checked at/i)).toBeVisible();
  await page.getByRole("radio", { name: /bKash/i }).check();
  await page.getByRole("button", { name: /Pay & confirm/i }).click();

  // Step 4 — confirmation with PNR and invoice
  await expect(page.getByRole("heading", { name: "Confirmation", exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 1, name: "Your booking is confirmed." }),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText(/UDD\d{3}/);
  await expect(page.locator("main")).toContainText("INV-MOCK-0001");
  await expect(page.getByText("Demo booking").first()).toBeVisible();
  await expect(page.getByText("MR Qa Tester").first()).toBeVisible();

  // Account shows the confirmed booking
  await page.getByRole("link", { name: /Go to your account/i }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome back, Qa.");
  await expect(page.getByRole("heading", { name: "My bookings" })).toBeVisible();
  await expect(page.getByText(/1 booking on this account/i)).toBeVisible();
  await expect(page.locator("main")).toContainText("DAC");
  await expect(page.locator("main")).toContainText("CXB");
  await expect(page.locator("main")).toContainText(/UDD\d{3}/);
  await expect(page.getByText("Confirmed", { exact: true }).first()).toBeVisible();
});

test("signed-in booking page without a valid selection shows the recovery state", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await mockApi(page);
  await page.addInitScript(
    ({ sessionKey, session, selectionKey }) => {
      window.localStorage.setItem(sessionKey, JSON.stringify(session));
      window.sessionStorage.setItem(selectionKey, "{not json");
    },
    { sessionKey: SESSION_KEY, session: seededSession(), selectionKey: SELECTION_KEY },
  );

  await page.goto("/flights/book");

  await expect(page.getByRole("heading", { name: /No flight selected yet/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Search flights/i }).first()).toBeVisible();
  await expect(page.locator("#booking-step-title")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
