import Link from "next/link";

import { site } from "@/content/site";

import { Wordmark } from "./wordmark";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-ink text-paper">
      <div className="wrap py-16 md:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1.6fr]">
          <div>
            <Wordmark tone="paper" />
            <p className="mt-7 max-w-sm font-display text-4xl leading-[1.05] tracking-[-0.01em] md:text-5xl">
              {site.footer.statement}
            </p>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-paper/60">
              {site.tagline} A Bangladesh-based travel platform, built for the way people
              actually plan a trip.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {site.footer.columns.map((column) => (
              <div key={column.title}>
                <h2 className="eyebrow text-paper/45">{column.title}</h2>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="rounded-sm text-[14px] text-paper/80 transition hover:text-marigold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="col-span-2 sm:col-span-3">
              <h2 className="eyebrow text-paper/45">Say hello</h2>
              <ul className="mt-4 space-y-2 text-[14px] text-paper/80">
                <li>
                  <a
                    href={`mailto:${site.contact.email}`}
                    className="transition hover:text-marigold"
                  >
                    {site.contact.email}
                  </a>
                </li>
                <li>{site.contact.phone}</li>
                <li>{site.contact.address}</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-paper/15 pt-6 text-[12.5px] text-paper/50 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Uddol. All rights reserved.</p>
          <p>Plan to pay with {site.payments.join(" · ")}.</p>
        </div>
      </div>
    </footer>
  );
}
