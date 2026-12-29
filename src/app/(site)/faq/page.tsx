import Link from "next/link";

import { ChevronDownIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { faqs } from "@/content/pages";

export const metadata = { title: "FAQ" };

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
        lead="Short answers about this build and what is switching on next. Final FAQ content will replace these entries."
      />

      <section className="wrap py-14 md:py-20">
        <div className="max-w-3xl">
          {faqs.map((item, index) => (
            <details
              key={item.q}
              open={index === 0}
              className="group border-b border-line py-5 first:border-t first:border-line"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-[16px] font-extrabold tracking-[-0.005em] [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDownIcon className="h-4 w-4 shrink-0 text-ink-mute transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">{item.a}</p>
            </details>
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
