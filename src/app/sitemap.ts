import type { MetadataRoute } from "next";

import { seo } from "@/content/seo";
import { IS_INDEXABLE, SITE_URL } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!IS_INDEXABLE) return [];

  return Object.values(seo)
    .filter((entry) => !entry.noindex)
    .map((entry) => ({ url: `${SITE_URL}${entry.path}` }));
}
