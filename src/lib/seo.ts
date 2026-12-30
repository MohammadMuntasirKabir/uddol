import type { Metadata } from "next";

import { seo, type SeoKey } from "@/content/seo";

export type { SeoKey };

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3200").replace(
  /\/$/,
  "",
);

export const IS_INDEXABLE =
  process.env.NODE_ENV === "production" && Boolean(process.env.NEXT_PUBLIC_SITE_URL);

const OG_IMAGE = {
  url: "/og/uddol-og.png",
  width: 1200,
  height: 630,
  alt: "Uddol — flights, stays and visas from Bangladesh",
};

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
