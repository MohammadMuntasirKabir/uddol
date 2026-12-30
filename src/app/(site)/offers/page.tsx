import Link from "next/link";

import { ArrowRightIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass } from "@/components/ui/styles";
import { offers } from "@/content/home";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("offers");

export default function OffersPage() {
  return (
    <>
      <PageHeader
        eyebrow="Offers"
        title={
          <>
            Small things that <em className="italic text-clay">add up.</em>
          </>
        }
        lead="Launch offers are still being shaped. The cards below are examples of the shape they could take — sample rewards only, marked as not redeemable, and no code can be used at checkout."
      />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-5 md:grid-cols-3">
          {offers.map((offer) => (
            <article
              key={offer.id}
              className="flex flex-col rounded-2xl border border-ink/80 bg-paper-soft p-6 shadow-[4px_4px_0_0_var(--color-ink)]"
            >
              <span className="eyebrow text-clay">Sample offer</span>
              <h2 className="mt-5 font-display text-[27px] leading-[1.1] tracking-[-0.005em]">
                {offer.title}
              </h2>
              <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-ink-soft">{offer.body}</p>
              <div className="dashed-rule my-5" />
              <p className="text-[12px] font-semibold text-ink-soft">{offer.valid}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-line bg-paper-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="eyebrow text-ink-mute">Ready to look</p>
            <h2 className="mt-2 font-display text-[28px] leading-tight">
              Search sample fares while offers take shape.
            </h2>
          </div>
          <Link href="/#search-ticket" className={primaryButtonClass}>
            Search flights <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
