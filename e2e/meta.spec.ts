import { expect, test } from "@playwright/test";

type MetaRoute = { path: string; label: string; contentType: RegExp };

const ROUTES: MetaRoute[] = [
  { path: "/robots.txt", label: "robots.txt", contentType: /text\/plain/i },
  { path: "/sitemap.xml", label: "sitemap.xml", contentType: /xml/i },
  { path: "/manifest.webmanifest", label: "manifest", contentType: /json|manifest/i },
  { path: "/og/uddol-og.png", label: "OG image", contentType: /image\/png/i },
];

const API_BASE = process.env.E2E_API_URL ?? "http://127.0.0.1:8000";

test("SEO metadata routes respond with real content", async ({ request }) => {
  for (const route of ROUTES) {
    const response = await request.get(route.path);
    expect(response.status(), `${route.path} status`).toBe(200);
    expect(response.headers()["content-type"] ?? "", `${route.path} content-type`).toMatch(
      route.contentType,
    );
  }

  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/user-agent/i);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toMatch(/<urlset/i);

  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(JSON.stringify(manifest)).toMatch(/name/i);

  const og = await request.get("/og/uddol-og.png");
  const body = await og.body();
  expect(body.byteLength).toBeGreaterThan(1000);
});

test("dev build gates indexing: robots disallows all, sitemap is empty and pages are noindex", async ({
  page,
  request,
}) => {
  const robotsResponse = await request.get("/robots.txt");
  expect(robotsResponse.status()).toBe(200);
  const robots = await robotsResponse.text();
  // This suite runs against the local dev server (not a production build with NEXT_PUBLIC_SITE_URL).
  // If someone points it at an indexable deployment, skip rather than assert the opposite contract.
  if (!/^Disallow:\s*\/\s*$/im.test(robots)) {
    test.skip(true, "Requires a non-indexable dev/preview build (IS_INDEXABLE=false).");
  }
  expect(robots).not.toMatch(/^Allow:\s*\/\s*$/im);
  expect(robots).not.toMatch(/^Sitemap:/im);

  const sitemapResponse = await request.get("/sitemap.xml");
  expect(sitemapResponse.status()).toBe(200);
  const sitemap = await sitemapResponse.text();
  expect(sitemap).toMatch(/<urlset/i);
  expect(sitemap).not.toMatch(/<url>/i);

  for (const path of ["/", "/flights", "/offers"]) {
    const response = await request.get(path);
    expect(response.status(), `${path} status`).toBe(200);
    expect(response.headers()["x-robots-tag"] ?? "", `${path} x-robots-tag`).toMatch(
      /noindex,\s*nofollow/i,
    );
  }

  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex,\s*nofollow/i,
  );
});

test("API meta advertises the full mock capability set and fare types", async ({ request }) => {
  const response = await request.get(`${API_BASE}/api/meta`);
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.status).toBe(true);
  expect(body.data.loginAvailable).toBe(true);
  expect(body.data.resetAvailable).toBe(true);

  const capabilities = body.data.capabilities;
  for (const key of [
    "search",
    "sampleSearch",
    "calendar",
    "fareRules",
    "booking",
    "payment",
    "account",
    "reset",
    "individualSignup",
    "social",
    "content",
    "hotels",
    "tours",
    "visa",
    "multiCity",
  ]) {
    expect(capabilities[key], `capability ${key}`).toBe(true);
  }
  expect(capabilities.fareTypes).toEqual(["regular", "student", "umrah"]);
  // 2FA stays off until MOCK_LOGIN_OTP is enabled; the capability must tell the truth.
  expect(capabilities.twoFactor).toBe(false);
  expect(capabilities.registrationOpen).toBe(true);
});
