import Link from "next/link";

import { ShieldIcon } from "./icons";
import { PageHeader } from "./page-header";

type LegalSection = {
  id: string;
  heading: string;
  body: string;
  points?: string[];
};

type RelatedLink = { label: string; href: string };

export function LegalPage({
  eyebrow,
  title,
  updated,
  sections,
  related = [],
}: {
  eyebrow: string;
  title: string;
  updated: string;
  sections: LegalSection[];
  related?: RelatedLink[];
}) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} lead={updated} />
      <section className="wrap py-14 md:py-20">
        <div
          role="note"
          aria-label="Draft notice"
          className="mb-10 flex items-start gap-3 rounded-2xl border border-dashed border-clay/50 bg-paper-soft p-5"
        >
          <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-clay" aria-hidden />
          <div>
            <p className="text-[13px] font-extrabold text-ink">
              Draft for review — not final legal text
            </p>
            <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-ink-soft">
              This is a plain-language working draft prepared for Uddol. It has not been reviewed
              by a qualified lawyer and does not yet include final company details, statutory
              references or jurisdiction clauses. It will be replaced before live booking or
              payments open.
            </p>
          </div>
        </div>

        <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2">
              <p className="eyebrow text-ink-mute">On this page</p>
              <ul className="mt-3 space-y-2 border-l border-line pl-3">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="block rounded-sm text-[12.5px] leading-snug font-semibold text-ink-soft transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>

          <div className="max-w-2xl space-y-9">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="font-display text-[26px] leading-tight tracking-[-0.005em]">
                  {section.heading}
                </h2>
                <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft">{section.body}</p>
                {section.points && section.points.length > 0 && (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-[14.5px] leading-relaxed text-ink-soft marker:text-marigold-deep">
                    {section.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            {related.length > 0 && (
              <div className="rounded-2xl border border-line bg-paper-soft p-5">
                <p className="eyebrow text-ink-mute">Related documents</p>
                <ul className="mt-3 space-y-2">
                  {related.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-[13.5px] font-semibold text-ink underline decoration-marigold decoration-2 underline-offset-4 transition hover:text-clay"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="border-t border-line pt-6 text-[12.5px] leading-relaxed text-ink-mute">
              Draft document — not legal advice. Questions about what is live today can be checked
              in the{" "}
              <Link
                href="/help"
                className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
              >
                Help centre
              </Link>
              ; support channels are being connected, as shown on the{" "}
              <Link
                href="/contact"
                className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
              >
                Contact page
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
