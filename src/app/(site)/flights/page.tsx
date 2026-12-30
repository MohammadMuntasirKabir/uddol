import Link from "next/link";

import { HonestyStamp } from "@/components/content/honesty-stamp";
import { ArrowRightIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { SearchWidget } from "@/components/search/search-widget";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { flightsHub } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("flights");

export default function FlightsPage() {
  return (
    <>
      <PageHeader
        eyebrow={flightsHub.eyebrow}
        title={
          <>
            Flights, with the <em className="italic text-clay">fine print</em> up front.
          </>
        }
        lead={flightsHub.lead}
      />

      <section className="wrap pt-8 pb-14 md:pt-10 md:pb-20">
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <HonestyStamp tone="sample">Sample fares</HonestyStamp>
          <p className="text-[12.5px] leading-snug text-ink-soft">{flightsHub.sampleNote}</p>
        </div>
        <div id="search-ticket" className="scroll-mt-28">
          <SearchWidget />
        </div>
      </section>

      <section className="border-y border-line bg-paper-soft">
        <div className="wrap py-14 md:py-20">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-clay">Where to start</p>
              <h2 className="mt-3 font-display text-[clamp(2rem,4.2vw,3.2rem)] leading-[1.05] tracking-[-0.01em]">
                Four routes to try.
              </h2>
            </div>
            <Link
              href="/flights/search"
              className="group inline-flex items-center gap-2 text-[14px] font-bold text-ink"
            >
              Open full search
              <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {flightsHub.routes.map((route) => (
              <Link
                key={route.code}
                href={`/flights/search?from=DAC&to=${route.code}&tripType=one_way&adults=1`}
                className="group flex flex-col justify-between rounded-2xl border border-ink/20 bg-paper p-5 transition duration-300 hover:-translate-y-0.5 hover:border-ink hover:shadow-[4px_4px_0_0_var(--color-ink)]"
              >
                <div>
                  <span className="eyebrow text-ink-mute">{route.code}</span>
                  <h3 className="mt-2 font-display text-[26px] leading-[1.05] tracking-[-0.005em]">
                    {route.city}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{route.note}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 border-t border-ink/15 pt-3 text-[12.5px] font-bold text-ink">
                  Search sample fares
                  <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-8 md:grid-cols-3 md:gap-12">
          {flightsHub.points.map((point) => (
            <div key={point.title}>
              <h2 className="text-[16.5px] font-extrabold tracking-[-0.005em]">{point.title}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{point.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start gap-5 rounded-2xl border border-line bg-paper-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="eyebrow text-ink-mute">Need the rules?</p>
            <h2 className="mt-2 max-w-xl font-display text-[28px] leading-tight">
              Baggage, changes and refunds — in plain words, marked as draft.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/help" className={primaryButtonClass}>
              Visit the Help centre <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/policies/cancellation" className={secondaryButtonClass}>
              Cancellation policy (draft)
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
