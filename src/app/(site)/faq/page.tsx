import Link from "next/link";

import { Accordion } from "@/components/content/accordion";
import { JsonLd, faqPageJsonLd } from "@/components/json-ld";
import { PageHeader } from "@/components/page-header";
import { faqCategories, faqs } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("faq");

const groups = faqCategories.map((category) => ({
  ...category,
  items: faqs.filter((item) => item.category === category.id),
}));

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqPageJsonLd(faqs)} />
      <PageHeader
        eyebrow="FAQ"
        title={
          <>
            Good questions, <em className="italic text-clay">plain answers.</em>
          </>
        }
        lead="Short answers about what works today, what is still being connected and what to expect when booking opens — grouped by topic."
      />

      <section className="wrap py-14 md:py-20">
        <nav aria-label="FAQ topics" className="flex flex-wrap gap-2">
          {faqCategories.map((category) => (
            <a
              key={category.id}
              href={`#topic-${category.id}`}
              className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-paper px-4 text-[13px] font-bold text-ink-soft transition hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {category.label}
            </a>
          ))}
        </nav>

        <div className="mt-10 max-w-3xl space-y-14">
          {groups.map((category) => (
            <section
              key={category.id}
              id={`topic-${category.id}`}
              aria-labelledby={`topic-${category.id}-heading`}
              className="scroll-mt-28"
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2
                  id={`topic-${category.id}-heading`}
                  className="font-display text-[30px] leading-tight tracking-[-0.005em]"
                >
                  {category.label}
                </h2>
                <span className="text-[12px] font-semibold text-ink-mute">
                  {category.items.length} {category.items.length === 1 ? "question" : "questions"}
                </span>
              </div>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-soft">
                {category.blurb}
              </p>
              <div className="mt-5">
                <Accordion
                  items={category.items.map((item) => ({
                    id: item.id,
                    title: item.q,
                    body: item.a,
                  }))}
                />
              </div>
            </section>
          ))}

          <div className="rounded-2xl border border-line bg-paper-soft p-6">
            <p className="eyebrow text-ink-mute">Still stuck?</p>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
              Search the{" "}
              <Link
                href="/help"
                className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
              >
                Help centre
              </Link>{" "}
              for the same answers grouped with search and topic filters, or read the{" "}
              <Link
                href="/contact"
                className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
              >
                Contact page
              </Link>{" "}
              for the honest status of every support channel.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
