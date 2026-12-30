import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { faqs } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("faq");

export default function FaqPage() {
  return (
    <>
      <PageHeader
        eyebrow="FAQ"
        title={
          <>
            Good questions, <em className="italic text-clay">plain answers.</em>
          </>
        }
        lead="Short answers about what works today and what is still being connected."
      />

      <section className="wrap py-14 md:py-20">
        <div className="max-w-3xl">
          {faqs.map((item) => (
            <section
              key={item.id}
              id={item.id}
              className="scroll-mt-28 border-b border-line py-6 first:border-t first:border-line"
            >
              <h2 className="text-[16.5px] font-extrabold tracking-[-0.005em]">{item.q}</h2>
              <p className="mt-2.5 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
                {item.a}
              </p>
            </section>
          ))}

          <p className="mt-10 text-[14px] text-ink-soft">
            Still stuck?{" "}
            <Link
              href="/contact"
              className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
            >
              Talk to us
            </Link>
            .
          </p>
        </div>
      </section>
    </>
  );
}
