import Link from "next/link";

import { ArrowRightIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass } from "@/components/ui/styles";
import { offers } from "@/content/home";

export const metadata = { title: "Offers" };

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
        lead="Launch offers are being finalised. The cards below show the shape they will take — sample rewards only, with no live promotion attached yet."
      />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-5 md:grid-cols-3">
          {offers.map((offer) => (
            <article
              key={offer.code}
              className="flex flex-col rounded-2xl border border-ink/80 bg-paper-soft p-6 shadow-[4px_4px_0_0_var(--color-ink)]"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="eyebrow text-clay">Sample offer</span>
                <span className="rounded-full border border-dashed border-ink/45 px-3 py-1 text-[11px] font-extrabold tracking-[0.14em]">
                  {offer.code}
                </span>
              </div>
              <h2 className="mt-5 font-display text-[27px] leading-[1.1] tracking-[-0.005em]">
                {offer.title}
              </h2>
              <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-ink-soft">{offer.body}</p>
              <div className="dashed-rule my-5" />
              <p className="text-[12px] text-ink-mute">{offer.valid}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-line bg-paper-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="eyebrow text-ink-mute">Ready to look</p>
            <h2 className="mt-2 font-display text-[28px] leading-tight">
              Search fares first, pick an offer later.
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
