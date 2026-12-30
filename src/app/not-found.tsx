import type { Metadata } from "next";
import Link from "next/link";

import { SearchIcon } from "@/components/icons";
import { skipLinkClass } from "@/components/ui/styles";
import { Wordmark } from "@/components/wordmark";
import { metadataFor } from "@/lib/seo";

import { HelpfulLinks, NotFoundActions } from "./not-found-actions";

const baseMetadata = metadataFor("notFound");

// Next injects the 404 noindex tag itself; drop the registry's duplicate robots
// and the synthetic /404 og:url so the head carries one robots meta only.
export const metadata: Metadata = {
  ...baseMetadata,
  robots: undefined,
  openGraph: baseMetadata.openGraph
    ? { ...baseMetadata.openGraph, url: undefined }
    : undefined,
};

const footerLinks = [
  { href: "/", label: "Home" },
  { href: "/offers", label: "Offers" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "Help & FAQ" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-paper">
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

      <a href="#main" className={skipLinkClass}>
        Skip to main content
      </a>

      <header className="wrap relative flex h-[70px] items-center justify-between gap-4">
        <Wordmark />
        <Link
          href="/#search-ticket"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[13px] font-bold text-ink-soft transition hover:text-ink"
        >
          <SearchIcon className="h-4 w-4" /> Search flights
        </Link>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="wrap relative flex flex-1 flex-col justify-center py-12 focus:outline-none md:py-16"
      >
        <div
          aria-hidden
          className="ghost-404 aspect-[420/170] w-[min(100%,26rem)]"
        />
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
      </main>

      <footer className="relative border-t border-line bg-paper-soft">
        <div className="wrap flex flex-col gap-4 py-6 text-[12.5px] text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Uddol. All rights reserved.</p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {footerLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    prefetch={false}
                    className="rounded-sm underline-offset-4 transition hover:text-ink hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}
