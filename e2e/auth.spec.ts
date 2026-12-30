import { expect, test, type Page } from "@playwright/test";

import { DEFAULT_META, collectApiRequests, fail, mockApi, ok } from "./support/mock-api";
import { MOCK_CAPABILITIES } from "./support/parity-fixtures";

const TEST_EMAIL = "qa.tester@example.com";
const TEST_PASSWORD = "Str0ng!Passw0rd";
const NEW_PASSWORD = "NewStr0ng!Pass";
const TEST_TOKEN = "test-token-123";

async function region(page: Page) {
  const main = page.locator("main");
  if ((await main.count()) > 0) return main.first();
  return page.locator("body").first();
}

function submitButton(page: Page) {
  return page.locator("form button[type='submit']").first();
}

async function fillSignupForm(page: Page) {
  await page.getByLabel("Title").selectOption("MR");
  await page.getByLabel("First name").fill("Qa");
  await page.getByLabel("Last name").fill("Tester");
  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Mobile number").fill("1712345678");
  await page.getByLabel("Create password").fill(TEST_PASSWORD);
  await page.getByLabel("Confirm password").fill(TEST_PASSWORD);
  await page.getByLabel("Company name").fill("Example Travel");
  await page.getByLabel("Trade licence number").fill("TL-12345");
  await page.getByLabel("Civil aviation licence number").fill("CA-54321");
  await page.getByLabel("NID number").fill("1234567890");
  await page.getByLabel("Passport number").fill("BX1234567");
  await page.getByLabel("Division").selectOption({ index: 1 });
  const district = page.getByLabel("District");
  await expect(district).toBeEnabled();
  await district.selectOption({ index: 1 });
  const zone = page.getByLabel("Zone");
  await expect(zone).toBeEnabled();
  await zone.selectOption({ index: 1 });
  await page.getByLabel("Street address").fill("12 Test Road, Dhanmondi");
  await page.getByLabel("Postcode").fill("1209");
  await page.locator("#signup-terms").check();
}

async function fillOtp(page: Page, code: string) {
  const first = page.locator("#otp-first");
  await expect(first).toBeVisible();
  await first.fill(code);
}

async function fillIndividualSignup(page: Page, email = TEST_EMAIL) {
  await page.getByRole("tab", { name: /Individual/i }).click();
  await page.getByLabel("First name").fill("Indy");
  await page.getByLabel("Last name").fill("Traveller");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Mobile number").fill("1712345678");
  await page.getByLabel("Create password").fill(TEST_PASSWORD);
  await page.getByLabel("Confirm password").fill(TEST_PASSWORD);
  await page.locator("#signup-terms").check();
}

const liveUnavailableMeta = {
  ...DEFAULT_META,
  mode: "live" as const,
  loginAvailable: false,
  resetAvailable: false,
  capabilities: { ...MOCK_CAPABILITIES, reset: false, individualSignup: false },
};

test("signup empty submit shows validation errors and never posts to the API", async ({
  page,
}) => {
  const calls = collectApiRequests(page);
  await mockApi(page);
  await page.goto("/auth/signup");

  await submitButton(page).click();

  await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();
  await expect(page.locator("#signup-title-error")).toHaveText("Choose a title.");
  await expect(page.locator("#signup-firstName-error")).toHaveText("First name is required.");
  expect(calls.filter((url) => url.includes("/api/auth/register"))).toHaveLength(0);
});

test("agency signup verifies email, rejects a wrong OTP and completes on 1234", async ({
  page,
}) => {
  await mockApi(page, {
    register: () => ({ json: ok({}, `We sent a 4-digit code to ${TEST_EMAIL}.`) }),
    verifyOtp: (body) =>
      body.otp === "1234"
        ? { json: ok({}, "Email verified.") }
        : {
            status: 400,
            json: fail(400, "Invalid OTP. Please check the code and try again."),
          },
  });

  await page.goto("/auth/signup");
  await fillSignupForm(page);
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/check your inbox/i);
  await expect(await region(page)).toContainText(TEST_EMAIL);

  await fillOtp(page, "0000");
  await submitButton(page).click();
  await expect(page.getByText(/invalid otp/i).first()).toBeVisible();

  await fillOtp(page, "1234");
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/all set/i);
  const main = await region(page);
  await expect(main.getByRole("link", { name: /sign in/i }).first()).toBeVisible();
});

test("signup success explains login availability honestly when login is not connected", async ({
  page,
}) => {
  await mockApi(page, {
    meta: liveUnavailableMeta,
    register: () => ({ json: ok({}, `We sent a 4-digit code to ${TEST_EMAIL}.`) }),
    verifyOtp: () => ({ json: ok({}, "Email verified.") }),
  });

  await page.goto("/auth/signup");
  await fillSignupForm(page);
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/check your inbox/i);
  await fillOtp(page, "1234");
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/all set/i);
  const main = await region(page);
  await expect(main.locator("a[href='/auth/login']")).toHaveCount(0);
  await expect(main).toContainText(/email|login|sign in|connected/i);
});

test("login page disables the form and explains when login is unavailable", async ({ page }) => {
  await mockApi(page, { meta: liveUnavailableMeta });
  await page.goto("/auth/login");

  const main = await region(page);
  await expect(main).toContainText(/isn.t open yet/i);
  await expect(main.locator("form button[type='submit']").first()).toBeDisabled();
});

test("forgot password page disables the form when reset is unavailable", async ({ page }) => {
  await mockApi(page, { meta: liveUnavailableMeta });
  await page.goto("/auth/forgot-password");

  const main = await region(page);
  await expect(main).toContainText(/password reset isn.t open yet/i);
  await expect(main.locator("form button[type='submit']").first()).toBeDisabled();
});

test("individual signup shows availability notice when the capability is off", async ({
  page,
}) => {
  await mockApi(page, {
    meta: {
      ...DEFAULT_META,
      mode: "mock",
      capabilities: { ...MOCK_CAPABILITIES, individualSignup: false },
    },
  });
  await page.goto("/auth/signup");

  await page.getByRole("tab", { name: /Individual/i }).click();
  await expect(page.getByText(/Individual accounts aren.t open on this server yet/i)).toBeVisible();
  const backToAgency = page.getByRole("button", { name: /Register a travel agency/i });
  await expect(backToAgency).toBeVisible();
  await backToAgency.click();
  await expect(page.getByLabel("Title")).toBeVisible();
});

test("individual signup completes with OTP 1234 and then signs in", async ({ page }) => {
  await mockApi(page);
  await page.goto("/auth/signup");

  await fillIndividualSignup(page, "individual@example.com");
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/check your inbox/i);
  await expect(await region(page)).toContainText("individual@example.com");
  await expect(page.getByText(/verification code is/i)).toBeVisible();

  await fillOtp(page, "1234");
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/all set/i);
  await page.getByRole("link", { name: /Go to sign in/i }).click();
  await expect(page).toHaveURL(/\/auth\/login/);

  await page.getByLabel("Email address").fill("individual@example.com");
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back/i);
});

test("forgot password → reset password → sign in", async ({ page }) => {
  await mockApi(page);
  await page.goto("/auth/forgot-password");

  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByRole("button", { name: /Send reset instructions/i }).click();

  await expect(page.getByRole("status").filter({ hasText: /reset instructions are on their way/i })).toBeVisible();
  const continueLink = page.getByRole("link", { name: /Continue to reset password/i });
  await expect(continueLink).toBeVisible();
  await continueLink.click();

  await expect(page).toHaveURL(/\/auth\/reset-password\?token=/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/Choose a new password/i);

  await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirm new password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: /Reset password/i }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/set to sign in/i);
  await page.getByRole("link", { name: /^Sign in$/ }).click();

  await expect(page).toHaveURL(/\/auth\/login\?email=/);
  await expect(page.getByLabel("Email address")).toHaveValue(TEST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back/i);
});

test("reset password page explains a missing reset token", async ({ page }) => {
  await mockApi(page);
  await page.goto("/auth/reset-password");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(/reset link is incomplete/i);
  await expect(page.getByRole("link", { name: /Request a new link/i })).toBeVisible();
});

test("mock login with remember-me persists across reload, and sign out clears it", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/auth/login");

  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  const remember = page.getByRole("checkbox", { name: /remember me/i });
  await remember.check();
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back, qa/i);
  const main = await region(page);
  await expect(main).toContainText(TEST_EMAIL);

  const storage = await page.evaluate(() => ({
    local: Object.values(window.localStorage).join(" "),
    session: Object.values(window.sessionStorage).join(" "),
  }));
  expect(storage.local).toContain(TEST_TOKEN);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back, qa/i);

  await page.getByRole("button", { name: /sign out/i }).first().click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...Object.values(window.localStorage), ...Object.values(window.sessionStorage)].join(" "),
      ),
    )
    .not.toContain(TEST_TOKEN);

  await page.goto("/account");
  const after = await region(page);
  await expect(after.getByRole("heading", { level: 1 })).toContainText(/not signed in/i);
});

test("mock login without remember-me keeps the session out of localStorage", async ({ page }) => {
  await mockApi(page);
  await page.goto("/auth/login");

  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  const remember = page.getByRole("checkbox", { name: /remember me/i });
  await remember.uncheck();
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back, qa/i);

  const storage = await page.evaluate(() => ({
    local: Object.values(window.localStorage).join(" "),
    session: Object.values(window.sessionStorage).join(" "),
  }));
  expect(storage.local).not.toContain(TEST_TOKEN);
  expect(storage.session).toContain(TEST_TOKEN);
});

test("login 429 surfaces the retry-after cooldown and writes no session", async ({ page }) => {
  await mockApi(page, {
    login: () => ({
      status: 429,
      headers: { "Retry-After": "30" },
      json: fail(429, "Too many attempts. Please wait a moment and try again.", {
        retry_after: 30,
      }),
    }),
  });
  await page.goto("/auth/login");

  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/auth\/login/);
  const main = await region(page);
  await expect(main).toContainText(/too many/i);
  await expect(main).toContainText(/30/);
  const storage = await page.evaluate(() =>
    [...Object.values(window.localStorage), ...Object.values(window.sessionStorage)].join(" "),
  );
  expect(storage).not.toContain(TEST_TOKEN);
});
