"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArrowLeftIcon, ArrowRightIcon, ShieldIcon } from "@/components/icons";
import { inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { formatBDT, formatDateWithWeekday, formatDuration, pluralize, timeOf } from "@/lib/format";
import { readSelection, type Selection } from "@/lib/selection";
import { useSession } from "@/lib/use-session";
import type { Itinerary } from "@/lib/types";

function ItinerarySummary({ label, itinerary }: { label: string; itinerary: Itinerary }) {
  return (
    <div className="rounded-2xl border border-line bg-paper-soft p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow text-clay">{label}</span>
        <span className="text-[12px] text-ink-mute">
          {formatDateWithWeekday(itinerary.departure.at.slice(0, 10))}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span
          className="flex h-9 w-11 items-center justify-center rounded-lg text-[11px] font-extrabold text-white"
          style={{ backgroundColor: itinerary.airline.color || "#142019" }}
        >
          {itinerary.airline.code}
        </span>
        <div>
          <p className="text-[14px] font-extrabold">{itinerary.airline.name}</p>
          <p className="text-[11.5px] text-ink-mute">
            {itinerary.flightNumber} · {itinerary.fareName}
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-[auto_1fr_auto] items-center gap-3">
        <div>
          <p className="font-display text-[28px] leading-none">{timeOf(itinerary.departure.at)}</p>
          <p className="mt-1 text-[12px] font-bold text-ink-soft">
            {itinerary.departure.airport} · {itinerary.departure.city}
          </p>
        </div>
        <div className="text-center">
          <p className="text-[11px] text-ink-mute">{formatDuration(itinerary.durationMinutes)}</p>
          <div className="dashed-rule my-1.5" />
          <p className="text-[11px] font-bold text-ink-soft">
            {itinerary.stops === 0 ? "Non-stop" : `${itinerary.stops} stop`}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-[28px] leading-none">{timeOf(itinerary.arrival.at)}</p>
          <p className="mt-1 text-[12px] font-bold text-ink-soft">
            {itinerary.arrival.airport} · {itinerary.arrival.city}
          </p>
        </div>
      </div>
      <p className="mt-4 border-t border-dashed border-line pt-3 text-[11.5px] text-ink-mute">
        {itinerary.baggageKg} kg baggage · {itinerary.refundable ? "Refundable" : "Non-refundable"} ·{" "}
        {itinerary.seatsLeft} seats left
      </p>
    </div>
  );
}

export function BookingView() {
  const router = useRouter();
  const { session, ready } = useSession();
  const [selection, setSelection] = useState<Selection | null | undefined>(undefined);

  useEffect(() => {
    const timer = window.setTimeout(() => setSelection(readSelection()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (selection === undefined) {
    return (
      <div className="wrap py-16">
        <div className="h-64 max-w-3xl animate-pulse rounded-2xl border border-line bg-paper-soft" />
      </div>
    );
  }

  if (!selection) {
    return (
      <div className="wrap py-16 md:py-20">
        <div className="max-w-xl">
          <p className="eyebrow text-clay">Booking</p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02]">
            No flight selected yet.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
            Pick a flight from the results page and it will appear here with passenger details
            ready for the next step.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/#search-ticket" className={primaryButtonClass}>
              Search flights <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/" className={secondaryButtonClass}>
              Back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { query, outbound, returning } = selection;
  const paxCount = query.adults + query.children + query.infants;
  const total =
    outbound.totalPrice.amount + (returning ? returning.totalPrice.amount : 0);

  return (
    <div className="wrap py-10 md:py-14">
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex items-center gap-2 text-[13px] font-bold text-ink-soft transition hover:text-ink"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to results
      </button>

      <p className="eyebrow mt-6 text-clay">Passenger details</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.6vw,3.3rem)] leading-[1.02] tracking-[-0.01em]">
        Almost ready for take-off.
      </h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
        Review your flights, then add the lead passenger. Booking and payment switch on once the
        provider&apos;s booking endpoints are connected.
      </p>

      <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <ItinerarySummary label="Outbound" itinerary={outbound} />
          {returning && <ItinerarySummary label="Return" itinerary={returning} />}

          <div className="rounded-2xl border border-marigold/50 bg-marigold-soft/50 p-4 text-[13px] leading-relaxed text-ink">
            <span className="font-extrabold">Booking is not connected yet.</span> The sample fares
            on this build come from Uddol&apos;s own API; passenger details and payment will open
            once flybookingbd&apos;s booking and payment endpoints are supplied.
          </div>

          <form className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6" onSubmit={(event) => event.preventDefault()}>
            <h2 className="text-[15px] font-extrabold">Lead passenger</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="book-first" className={labelClass}>
                  First name
                </label>
                <input
                  id="book-first"
                  type="text"
                  defaultValue={ready ? (session?.user.firstName ?? "") : ""}
                  placeholder="Given name"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="book-last" className={labelClass}>
                  Last name
                </label>
                <input
                  id="book-last"
                  type="text"
                  defaultValue={ready ? (session?.user.lastName ?? "") : ""}
                  placeholder="Surname"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="book-email" className={labelClass}>
                  Email address
                </label>
                <input
                  id="book-email"
                  type="email"
                  defaultValue={ready ? (session?.user.email ?? "") : ""}
                  placeholder="For the e-ticket"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="book-phone" className={labelClass}>
                  Mobile number
                </label>
                <input
                  id="book-phone"
                  type="tel"
                  placeholder="+880 1XXXXXXXXX"
                  className={inputClass}
                />
              </div>
            </div>
            <button
              type="button"
              disabled
              className={`${primaryButtonClass} mt-5 w-full sm:w-auto`}
              title="Booking endpoints are not connected yet"
            >
              Continue to payment
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </form>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)]">
            <p className="eyebrow text-ink-mute">Fare summary</p>
            <p className="mt-2 font-display text-[34px] leading-none">{formatBDT(total)}</p>
            <p className="mt-1.5 text-[12px] text-ink-mute">
              {paxCount} {pluralize(paxCount, "traveller")} · {query.cabin.replace("_", " ")}
            </p>
            <div className="dashed-rule my-4" />
            <dl className="space-y-2 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Outbound</dt>
                <dd className="font-semibold">{formatBDT(outbound.totalPrice.amount)}</dd>
              </div>
              {returning && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">Return</dt>
                  <dd className="font-semibold">{formatBDT(returning.totalPrice.amount)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Taxes &amp; fees</dt>
                <dd className="font-semibold">Included</dd>
              </div>
            </dl>
            <div className="mt-5 flex items-start gap-2 rounded-xl bg-paper p-3 text-[11.5px] leading-relaxed text-ink-soft">
              <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-moss" />
              Sample fare for this preview build — not a ticket and not charged.
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
