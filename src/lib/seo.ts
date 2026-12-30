/**
 * SEO metadata helpers. Pure configuration/functions shared by server
 * components, `metadata` exports, robots and sitemap.
 */

import type { Metadata } from "next";

import { seo, type SeoKey } from "@/content/seo";

/** Keys of the content-managed SEO copy map (re-exported for callers). */
export type { SeoKey };

const RAW_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim();

/**
 * Canonical public site origin, with the configured value trimmed and any
 * trailing slashes removed. Falls back to `http://localhost:3200` when
 * `NEXT_PUBLIC_SITE_URL` is unset or blank.
 */
export const SITE_URL = (RAW_SITE_URL || "http://localhost:3200").replace(/\/+$/, "");

/**
 * True only in production builds with a non-blank `NEXT_PUBLIC_SITE_URL`;
 * controls `robots.index`/`robots.follow` for indexable pages.
 */
export const IS_INDEXABLE =
  process.env.NODE_ENV === "production" && RAW_SITE_URL.length > 0;

const OG_IMAGE = {
  url: "/og/uddol-og.png",
  width: 1200,
  height: 630,
  alt: "Uddol — flights, stays and visas from Bangladesh",
};

/**
 * Build Next.js {@link Metadata} for a content-managed page key: title
 * (absolute when configured), description, canonical alternate and robots
 * directives (noindex pages omit the canonical and disallow indexing),
 * Open Graph and Twitter card tags with the shared 1200×630 image.
 */
export function metadataFor(key: SeoKey): Metadata {
  const entry = seo[key];
  const ogTitle = entry.absoluteTitle ? entry.title : `${entry.title} · Uddol`;

  return {
    title: entry.absoluteTitle ? { absolute: entry.title } : entry.title,
    description: entry.description,
    alternates: entry.noindex ? undefined : { canonical: entry.path },
    robots: entry.noindex
      ? { index: false, follow: false }
      : { index: IS_INDEXABLE, follow: IS_INDEXABLE },
    openGraph: {
      type: "website",
      siteName: "Uddol",
      locale: "en_BD",
      url: entry.path,
      title: ogTitle,
      description: entry.description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: entry.description,
      images: [OG_IMAGE.url],
    },
  };
}
