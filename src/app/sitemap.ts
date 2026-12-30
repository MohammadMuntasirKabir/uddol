import type { MetadataRoute } from "next";

import { seo } from "@/content/seo";
import { IS_INDEXABLE, SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!IS_INDEXABLE) return [];

  // One absolute URL per indexable registry entry. Dedupe by URL so a future
  // registry mistake cannot emit duplicate <url> entries. Paths come from the
  // registry (never query strings); noindex routes are excluded by design.
  const seen = new Set<string>();
  return Object.values(seo)
    .filter((entry) => !entry.noindex)
    .map((entry) => `${SITE_URL}${entry.path}`)
    .filter((url) => {
      if (seen.has(url)) return false;
      seen.add(url);
      return true;
    })
    .map((url) => ({ url }));
}
