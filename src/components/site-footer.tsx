import Link from "next/link";

import { site } from "@/content/site";

import { Wordmark } from "./wordmark";

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-");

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
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-paper/70">
              {site.footer.note}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {site.footer.columns.map((column) => {
              const headingId = `footer-${slug(column.title)}`;
              return (
                <div key={column.title}>
                  <p id={headingId} className="eyebrow text-paper/70">
                    {column.title}
                  </p>
                  <ul aria-labelledby={headingId} className="mt-4 space-y-2.5">
                    {column.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          prefetch={false}
                          className="rounded-sm text-[14px] text-paper/80 transition hover:text-marigold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold focus-visible:text-marigold"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            <div className="col-span-2 sm:col-span-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <p id="footer-say-hello" className="eyebrow text-paper/70">
                  {site.footer.contactHeading}
                </p>
                <span className="rounded-full border border-paper/35 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-paper/80">
                  Placeholder details
                </span>
              </div>
              <ul
                aria-labelledby="footer-say-hello"
                className="mt-4 space-y-2 text-[14px] text-paper/80"
              >
                <li>
                  {site.contact.emailHref ? (
                    <a
                      href={site.contact.emailHref}
                      className="rounded-sm transition hover:text-marigold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold focus-visible:text-marigold"
                    >
                      {site.contact.email}
                    </a>
                  ) : (
                    <span>{site.contact.email}</span>
                  )}
                </li>
                <li>{site.contact.phone}</li>
                <li>{site.contact.address}</li>
              </ul>
              <p className="mt-3 max-w-md text-[12.5px] leading-relaxed text-paper/70">
                {site.footer.contactNote}
              </p>
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
                <Link
                  href="/contact"
                  prefetch={false}
                  className="rounded-sm font-semibold text-paper underline decoration-marigold decoration-2 underline-offset-4 transition hover:text-marigold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold"
                >
                  Contact page
                </Link>
                <Link
                  href="/help"
                  prefetch={false}
                  className="rounded-sm font-semibold text-paper underline decoration-marigold decoration-2 underline-offset-4 transition hover:text-marigold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold"
                >
                  Help centre
                </Link>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-paper/15 pt-6 text-[12.5px] text-paper/70 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Uddol. All rights reserved.</p>
          <p>Planned payment methods — not yet active: {site.payments.join(" · ")}.</p>
        </div>
      </div>
    </footer>
  );
}
