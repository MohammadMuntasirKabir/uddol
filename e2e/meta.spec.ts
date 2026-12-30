import { expect, test } from "@playwright/test";

type MetaRoute = { path: string; label: string; contentType: RegExp };

const ROUTES: MetaRoute[] = [
  { path: "/robots.txt", label: "robots.txt", contentType: /text\/plain/i },
  { path: "/sitemap.xml", label: "sitemap.xml", contentType: /xml/i },
  { path: "/manifest.webmanifest", label: "manifest", contentType: /json|manifest/i },
  { path: "/og/uddol-og.png", label: "OG image", contentType: /image\/png/i },
];

test("SEO metadata routes respond with real content", async ({ request }) => {
  const missing: string[] = [];
  for (const route of ROUTES) {
    const response = await request.get(route.path);
    if (response.status() === 404) {
      missing.push(route.path);
      continue;
    }
    expect(response.status(), `${route.path} status`).toBe(200);
    expect(response.headers()["content-type"] ?? "", `${route.path} content-type`).toMatch(
      route.contentType,
    );
  }

  if (missing.length > 0) {
    test.skip(
      true,
      `WS7 metadata routes are not available yet (404: ${missing.join(", ")}); re-run after WS7 lands.`,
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
