import Link from "next/link";

import { PageHeader } from "./page-header";

export function LegalPage({
  eyebrow,
  title,
  updated,
  sections,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  sections: { id: string; heading: string; body: string }[];
}) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} lead={updated} />
      <section className="wrap py-14 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <nav aria-label="On this page" className="hidden lg:block">
            <p className="eyebrow text-ink-mute">On this page</p>
            <ul className="mt-3 space-y-2">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-[13px] font-semibold text-ink-soft transition hover:text-ink"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="max-w-2xl space-y-9">
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="scroll-mt-28">
                <h2 className="font-display text-[26px] leading-tight tracking-[-0.005em]">
                  {section.heading}
                </h2>
                <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft">{section.body}</p>
              </section>
            ))}
            <p className="border-t border-line pt-6 text-[12.5px] leading-relaxed text-ink-mute">
              This is placeholder legal text. Final wording will be supplied before launch.{" "}
              <Link
                href="/contact"
                className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
              >
                Questions? Contact us.
              </Link>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
