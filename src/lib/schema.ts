/**
 * JSON-LD structured data builders. Pure functions using the canonical site
 * origin from {@link SITE_URL}.
 */

import { SITE_URL } from "@/lib/seo";

/**
 * Return the site-wide Schema.org `@graph` (Organization + WebSite nodes)
 * serialized by the root layout as JSON-LD. Uses absolute URLs rooted at
 * `SITE_URL`.
 */
export function siteGraph(): {
  "@context": "https://schema.org";
  "@graph": Record<string, unknown>[];
} {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Uddol",
        alternateName: "উড়াল",
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/icon.svg`,
        },
        areaServed: {
          "@type": "Country",
          name: "Bangladesh",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "Uddol",
        inLanguage: "en-BD",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}
