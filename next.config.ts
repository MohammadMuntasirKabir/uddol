import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const siteIndexable = isProd && Boolean(process.env.NEXT_PUBLIC_SITE_URL);

const rawApi = process.env.NEXT_PUBLIC_API_BASE_URL || "";
const apiOrigins = new Set<string>();
if (rawApi) {
  try {
    apiOrigins.add(new URL(rawApi).origin);
  } catch {
    // ignore malformed URLs; the app surfaces its own config error
  }
} else if (!isProd) {
  // Dev-only fallback for the default API base in src/lib/api.ts. In production an
  // empty NEXT_PUBLIC_API_BASE_URL means same-origin requests; never widen CSP to localhost.
  apiOrigins.add("http://localhost:8000");
  apiOrigins.add("http://127.0.0.1:8000");
}
const isHttpsSite = (process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://");
const apiConnectSrc = [...apiOrigins].map((origin) => ` ${origin}`).join("");

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${apiConnectSrc}${isProd ? "" : " ws: wss:"}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  isHttpsSite ? "upgrade-insecure-requests" : "",
]
  .filter(Boolean)
  .join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(isProd && isHttpsSite
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
  ...(!siteIndexable ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  poweredByHeader: false,
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
