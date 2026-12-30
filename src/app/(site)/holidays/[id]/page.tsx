import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  CloseIcon,
} from "@/components/icons";
import { JsonLd, breadcrumbJsonLd } from "@/components/json-ld";
import {
  primaryButtonClass,
  secondaryButtonClass,
  textLinkClass,
} from "@/components/ui/styles";
import { SampleStamp } from "@/components/verticals/trips/stamps";
import type { TourDetail } from "@/components/verticals/trips/types";
import { apiFetch } from "@/lib/api";
import { formatDateWithWeekday, formatMoney, pluralize } from "@/lib/format";
import { metadataFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

const getTour = cache(async (id: string) => {
  return apiFetch<TourDetail>(`/api/tours/${encodeURIComponent(id)}`, {
    cache: "no-store",
    timeoutMs: 8000,
  });
});

function tourDescription(tour: TourDetail): string {
  const text = tour.description?.trim();
  if (text) return text.length > 158 ? `${text.slice(0, 155).trimEnd()}…` : text;
  const kind = tour.category === "umrah" ? "Umrah" : "holiday";
  const place = [tour.city, tour.country].filter(Boolean).join(", ");
  return `Sample ${tour.days}-day ${kind} package${place ? ` to ${place}` : ""}. Itinerary, inclusions and sample departure dates.`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const res = await getTour(id);
  const tour = res.status && res.data ? res.data : null;
  if (!tour) {
    if (res.httpStatus === 404) {
      const base = metadataFor("notFound");
      return {
        ...base,
        robots: undefined,
        openGraph: base.openGraph
          ? { ...base.openGraph, url: undefined }
          : undefined,
      };
    }
    return {
      title: "Package unavailable",
      description: "This sample package could not be loaded.",
      robots: { index: false, follow: false },
    };
  }
  const description = tourDescription(tour);
  const ogTitle = `${tour.title} · sample ${tour.category === "umrah" ? "Umrah" : "holiday"} · Uddol`;
  return {
    title: `${tour.title} · sample ${tour.category === "umrah" ? "Umrah" : "holiday"}`,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Uddol",
      locale: "en_BD",
      url: `/holidays/${encodeURIComponent(id)}`,
      title: ogTitle,
      description,
      images: [
        {
          url: "/og/uddol-og.png",
          width: 1200,
          height: 630,
          alt: "Uddol — flights, stays and visas from Bangladesh",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: ["/og/uddol-og.png"],
    },
  };
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="eyebrow text-ink-mute">{label}</dt>
      <dd className="mt-1 text-[14px] font-bold text-ink">{children}</dd>
    </div>
  );
}

export default async function TourDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getTour(id);
  if (res.httpStatus === 404) notFound();
  if (!res.status || !res.data) {
    return <LoadError id={id} message={res.message} />;
  }

  const tour = res.data;
  const isUmrah = tour.category === "umrah";
  const backHref = isUmrah ? "/umrah" : "/holidays";
  const backLabel = isUmrah ? "All Umrah packages" : "All holidays";
  const place = [tour.city, tour.country].filter(Boolean).join(", ");
  const rating = typeof tour.rating === "number" ? tour.rating : null;
  const itinerary = tour.itinerary ?? [];
  const inclusions = tour.inclusions ?? [];
  const exclusions = tour.exclusions ?? [];
  const departures = tour.departures ?? [];
  const currency = tour.priceFrom.currency;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: isUmrah ? "Umrah" : "Holidays", path: backHref },
          { name: tour.title, path: `/holidays/${encodeURIComponent(id)}` },
        ])}
      />
      <header className="border-b border-line bg-paper-soft">
        <div className="wrap py-8 md:py-12">
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-2 text-[13px] font-bold text-ink-soft underline decoration-line-strong decoration-2 underline-offset-4 transition hover:text-ink"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            {backLabel}
          </Link>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <p className="eyebrow text-clay">
              {isUmrah ? "Umrah" : "Holiday"} · {tour.country}
            </p>
            <SampleStamp />
          </div>

          <h1 className="mt-3 max-w-4xl font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.015em]">
            {tour.title}
          </h1>

          {tour.description && (
            <p className="mt-5 max-w-2xl text-[15.5px] leading-relaxed text-ink-soft">
              {tour.description}
            </p>
          )}

          <dl className="mt-7 flex flex-wrap gap-x-9 gap-y-4">
            <Fact label="Where">{place}</Fact>
            <Fact label="Length">
              {tour.nights} {pluralize(tour.nights, "night")} · {tour.days}{" "}
              {pluralize(tour.days, "day")}
            </Fact>
            {rating !== null && (
              <Fact label="Guest rating">
                <span
                  className="inline-flex items-center gap-1.5"
                  aria-label={`Rated ${rating.toFixed(1)} out of 5`}
                >
                  <span aria-hidden="true" className="text-marigold-deep">
                    ★
                  </span>
                  <span aria-hidden="true" className="tabular-nums">
                    {rating.toFixed(1)} / 5
                  </span>
                  {typeof tour.reviewCount === "number" && tour.reviewCount > 0 && (
                    <span aria-hidden="true" className="font-medium text-ink-soft">
                      · {tour.reviewCount} reviews
                    </span>
                  )}
                </span>
              </Fact>
            )}
            <Fact label="From">
              {formatMoney(tour.priceFrom.amount, currency)}{" "}
              <span className="font-medium text-ink-soft">per person</span>
            </Fact>
          </dl>
        </div>
      </header>

      <section className="wrap grid gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
        <div>
          <section aria-labelledby="itinerary-heading">
            <p className="eyebrow text-ink-mute">Day by day</p>
            <h2
              id="itinerary-heading"
              className="mt-2 font-display text-[clamp(1.8rem,3.6vw,2.4rem)] leading-tight"
            >
              Itinerary
            </h2>

            {itinerary.length > 0 ? (
              <ol role="list" className="mt-6">
                {itinerary.map((day, index) => (
                  <li key={`${day.day}-${day.title}`} className="relative flex gap-4 pb-7 last:pb-0">
                    {index < itinerary.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-[22px] top-11 w-px border-l border-dashed border-line-strong"
                      />
                    )}
                    <span className="relative z-10 flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full border border-ink/25 bg-paper-soft leading-none">
                      <span className="text-[8.5px] font-bold uppercase tracking-[0.12em] text-ink-mute">
                        Day
                      </span>
                      <span className="mt-0.5 font-display text-[16px] text-ink">{day.day}</span>
                    </span>
                    <div className="pt-0.5">
                      <h3 className="text-[16px] font-extrabold leading-snug text-ink">
                        {day.title}
                      </h3>
                      <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">
                        {day.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
                The day-by-day plan hasn&apos;t been published for this sample package.
              </p>
            )}
          </section>

          <div className="dashed-rule my-10" />

          <section aria-labelledby="inclusions-heading" className="grid gap-8 sm:grid-cols-2">
            <div>
              <h2 id="inclusions-heading" className="font-display text-[24px] leading-tight">
                What&apos;s included
              </h2>
              {inclusions.length > 0 ? (
                <ul role="list" className="mt-4 space-y-2.5">
                  {inclusions.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[14px] leading-relaxed text-ink-soft"
                    >
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-moss" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-[13.5px] leading-relaxed text-ink-soft">
                  Inclusions haven&apos;t been published for this sample package.
                </p>
              )}
            </div>

            <div>
              <h2 className="font-display text-[24px] leading-tight">Not included</h2>
              {exclusions.length > 0 ? (
                <ul role="list" className="mt-4 space-y-2.5">
                  {exclusions.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[14px] leading-relaxed text-ink-soft"
                    >
                      <CloseIcon className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-[13.5px] leading-relaxed text-ink-soft">
                  Exclusions haven&apos;t been published for this sample package.
                </p>
              )}
            </div>
          </section>
        </div>

        <aside aria-label="Sample departures and enquiry" className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)]">
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow text-ink-mute">Departures</p>
              <SampleStamp />
            </div>

            {departures.length > 0 ? (
              <ul role="list" className="mt-3 divide-y divide-line">
                {departures.map((departure) => (
                  <li
                    key={departure.date}
                    className="flex items-center justify-between gap-3 py-3 text-[13.5px]"
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-ink">
                      <CalendarIcon className="h-4 w-4 shrink-0 text-ink-mute" />
                      {formatDateWithWeekday(departure.date)}
                    </span>
                    <span className="font-bold tabular-nums text-ink">
                      {formatMoney(departure.price, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13.5px] leading-relaxed text-ink-soft">
                No departure dates have been published for this sample package.
              </p>
            )}

            <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
              Sample prices per person. Dates are illustrative and no seats are held.
            </p>

            <div className="dashed-rule my-5" />

            <p className="text-[13px] leading-relaxed text-ink-soft">
              This is a sample package: it cannot be booked, and no payment can be taken.
            </p>

            <button
              type="button"
              disabled
              aria-describedby="tour-enquiry-note"
              className={`${primaryButtonClass} mt-4 w-full`}
            >
              Enquire about this trip
            </button>
            <p
              id="tour-enquiry-note"
              className="mt-2 text-center text-[12px] leading-relaxed text-ink-soft"
            >
              Enquiry submission is not connected yet.
            </p>

            <Link href="/contact" className={`${secondaryButtonClass} mt-3 w-full`}>
              Contact the team
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </section>
    </>
  );
}

function LoadError({ id, message }: { id: string; message: string }) {
  return (
    <section className="wrap py-16 md:py-24">
      <p className="eyebrow text-clay">Package unavailable</p>
      <h1 className="mt-3 max-w-2xl font-display text-[clamp(2rem,4.6vw,3rem)] leading-[1.05]">
        We couldn&apos;t load this package.
      </h1>
      <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-ink-soft">
        {message || "The sample catalogue did not answer. Please try again."}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a href={`/holidays/${encodeURIComponent(id)}`} className={primaryButtonClass}>
          Try again
        </a>
        <Link href="/holidays" className={secondaryButtonClass}>
          Back to holidays
        </Link>
        <Link href="/contact" className={`${textLinkClass} inline-flex min-h-11 items-center`}>
          Contact the team
        </Link>
      </div>
    </section>
  );
}
