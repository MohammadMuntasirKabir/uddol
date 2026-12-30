import { expect, test, type Page } from "@playwright/test";

import { DEFAULT_META, collectApiRequests, fail, mockApi, ok } from "./support/mock-api";

const TEST_EMAIL = "qa.tester@example.com";
const TEST_PASSWORD = "Str0ng!Passw0rd";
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
  await page.getByLabel("District").selectOption({ index: 1 });
  await page.getByLabel("Zone").selectOption({ index: 1 });
  await page.getByLabel("Street address").fill("12 Test Road, Dhanmondi");
  await page.getByLabel("Postcode").fill("1209");
  const checkboxes = page.locator("form input[type='checkbox']");
  const count = await checkboxes.count();
  for (let index = 0; index < count; index += 1) {
    const box = checkboxes.nth(index);
    if (!(await box.isChecked())) await box.check();
  }
}

async function fillOtp(page: Page, code: string) {
  const digits = page.getByLabel(/digit \d+ of \d+/i);
  if ((await digits.count()) >= code.length) {
    for (let index = 0; index < code.length; index += 1) {
      await digits.nth(index).fill(code[index]);
    }
    return;
  }
  const single = page.locator("input[autocomplete='one-time-code']").first();
  await single.fill(code);
}

function loginMock() {
  return {
    json: ok(
      {
        access_token: TEST_TOKEN,
        token: TEST_TOKEN,
        token_type: "bearer",
        user: {
          email: TEST_EMAIL,
          firstName: "Qa",
          lastName: "Tester",
          companyName: "Example Travel",
        },
      },
      "Signed in.",
    ),
  };
}

test("signup empty submit shows validation errors and never posts to the API", async ({
  page,
}) => {
  const calls = collectApiRequests(page);
  await mockApi(page, { meta: { ...DEFAULT_META, mode: "live" } });
  await page.goto("/auth/signup");

  await submitButton(page).click();

  await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();
  await expect(page.getByText(/required|choose a title|enter a valid/i).first()).toBeVisible();
  expect(calls.filter((url) => url.includes("/api/auth/register"))).toHaveLength(0);
});

test("signup OTP flow rejects a wrong code and completes on the right one", async ({ page }) => {
  await mockApi(page, {
    meta: { ...DEFAULT_META, mode: "mock", loginAvailable: true, resetAvailable: true },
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

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /check your inbox|verify your email/i,
  );
  await expect(await region(page)).toContainText(TEST_EMAIL);

  await fillOtp(page, "0000");
  await submitButton(page).click();
  await expect(page.getByText(/invalid otp|incorrect|check the code/i).first()).toBeVisible();

  await fillOtp(page, "1234");
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /all set|verified|welcome/i,
  );
  const main = await region(page);
  await expect(main.getByRole("link", { name: /sign in/i }).first()).toBeVisible();
});

test("signup success explains login availability honestly when login is not connected", async ({
  page,
}) => {
  await mockApi(page, {
    meta: { ...DEFAULT_META, mode: "live", loginAvailable: false, resetAvailable: false },
    register: () => ({ json: ok({}, `We sent a 4-digit code to ${TEST_EMAIL}.`) }),
    verifyOtp: () => ({ json: ok({}, "Email verified.") }),
  });

  await page.goto("/auth/signup");
  await fillSignupForm(page);
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /check your inbox|verify your email/i,
  );
  await fillOtp(page, "1234");
  await submitButton(page).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /all set|verified|welcome/i,
  );
  const main = await region(page);
  await expect(main.locator("a[href='/auth/login']")).toHaveCount(0);
  await expect(main).toContainText(/email|login|sign in|connected/i);
});

test("login page disables the form and explains when login is unavailable", async ({ page }) => {
  await mockApi(page, {
    meta: { ...DEFAULT_META, mode: "live", loginAvailable: false, resetAvailable: false },
  });
  await page.goto("/auth/login");

  const main = await region(page);
  await expect(main).toContainText(/isn.t open yet|isn.t connected|not connected|not available|unavailable/i);
  await expect(main.locator("form button[type='submit']").first()).toBeDisabled();
});

test("forgot password page explains when password reset is unavailable", async ({ page }) => {
  await mockApi(page, {
    meta: { ...DEFAULT_META, mode: "live", loginAvailable: false, resetAvailable: false },
  });
  await page.goto("/auth/forgot-password");

  const main = await region(page);
  await expect(main).toContainText(/isn.t open yet|isn.t connected|not connected|not available|unavailable/i);
  await expect(main.locator("form button[type='submit']").first()).toBeDisabled();
});

test("mock login with remember-me persists across reload, and sign out clears it", async ({
  page,
}) => {
  await mockApi(page, {
    meta: { ...DEFAULT_META, mode: "mock", loginAvailable: true, resetAvailable: true },
    login: loginMock,
  });
  await page.goto("/auth/login");

  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  const remember = page.getByRole("checkbox", { name: /remember/i });
  await remember.check();
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back/i);
  const main = await region(page);
  await expect(main).toContainText("Qa");

  const storage = await page.evaluate(() => ({
    local: Object.values(window.localStorage).join(" "),
    session: Object.values(window.sessionStorage).join(" "),
  }));
  expect(storage.local).toContain(TEST_TOKEN);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back/i);

  await page.getByRole("button", { name: /sign out|log out/i }).first().click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...Object.values(window.localStorage), ...Object.values(window.sessionStorage)].join(" "),
      ),
    )
    .not.toContain(TEST_TOKEN);

  await page.goto("/account");
  const after = await region(page);
  await expect(after.getByRole("heading", { level: 1 })).toContainText(
    /not signed in|signed out/i,
  );
});

test("mock login without remember-me keeps the session out of localStorage", async ({ page }) => {
  await mockApi(page, {
    meta: { ...DEFAULT_META, mode: "mock", loginAvailable: true, resetAvailable: true },
    login: loginMock,
  });
  await page.goto("/auth/login");

  await page.getByLabel("Email address").fill(TEST_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(TEST_PASSWORD);
  const remember = page.getByRole("checkbox", { name: /remember/i });
  await remember.uncheck();
  await submitButton(page).click();

  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/welcome back/i);

  const storage = await page.evaluate(() => ({
    local: Object.values(window.localStorage).join(" "),
    session: Object.values(window.sessionStorage).join(" "),
  }));
  expect(storage.local).not.toContain(TEST_TOKEN);
  expect(storage.session).toContain(TEST_TOKEN);
});

test("login 429 surfaces the retry-after cooldown and writes no session", async ({ page }) => {
  await mockApi(page, {
    meta: { ...DEFAULT_META, mode: "mock", loginAvailable: true, resetAvailable: true },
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
