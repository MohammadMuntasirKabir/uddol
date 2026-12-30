import type { MetadataRoute } from "next";

import { seo } from "@/content/seo";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Uddol",
    short_name: "Uddol",
    description: seo.home.description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f0e4",
    theme_color: "#f6f0e4",
    lang: "en-BD",
    dir: "ltr",
    categories: ["travel"],
    // Only a real asset exists: the 64×64 SVG mark. The 1200×630 OG card is
    // not a square app icon, so it is deliberately not listed as one.
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
