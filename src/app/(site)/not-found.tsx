import type { Metadata } from "next";

import { HelpfulLinks, NotFoundActions } from "../not-found-actions";
import { metadataFor } from "@/lib/seo";

const baseMetadata = metadataFor("notFound");

// Rendered inside (site)/layout, which already supplies the skip link,
// header, <main id="main"> and footer. Keep this boundary content-only so a
// notFound() thrown by a (site) route never duplicates those landmarks.
// Next injects the 404 noindex tag itself; drop the registry's duplicate
// robots and the synthetic /404 og:url so the head carries one robots meta.
export const metadata: Metadata = {
  ...baseMetadata,
  robots: undefined,
  openGraph: baseMetadata.openGraph
    ? { ...baseMetadata.openGraph, url: undefined }
    : undefined,
};

export default function SiteNotFound() {
  return (
    <div className="wrap relative flex min-h-[60vh] flex-col justify-center overflow-hidden py-12 md:py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 right-[-100px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle_at_center,var(--color-marigold-soft),transparent_68%)]"
      />
      <svg
        aria-hidden
        viewBox="0 0 800 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-1/2 md:block"
      >
        <path
          d="M120 760 C 260 620, 360 430, 580 400 S 740 260, 800 120"
          className="stroke-line"
          strokeWidth="1.5"
          strokeDasharray="2 9"
          strokeLinecap="round"
        />
        <circle cx="580" cy="400" r="5" className="fill-marigold" />
      </svg>

      <div aria-hidden className="ghost-404 aspect-[420/170] w-[min(100%,26rem)]" />
      <p className="eyebrow mt-1 text-clay">Off the route map</p>
      <h1
        id="not-found-heading"
        tabIndex={-1}
        className="mt-3 max-w-2xl text-balance font-display text-[clamp(2.4rem,5vw,3.8rem)] leading-[1.02] tracking-[-0.01em] focus:outline-none"
      >
        This page never made it to the gate.
      </h1>
      <p className="mt-4 max-w-lg text-pretty text-[15px] leading-relaxed text-ink-soft">
        The link may be old, or the page may not be built yet. The search desk is
        open, though.
      </p>

      <NotFoundActions />
      <HelpfulLinks />
    </div>
  );
}
