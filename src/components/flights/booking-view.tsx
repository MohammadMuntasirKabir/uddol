"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import { ArrowLeftIcon, ArrowRightIcon, ShieldIcon } from "@/components/icons";
import { inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import {
  formatBDT,
  formatDateWithWeekday,
  formatDuration,
  formatMoney,
  pluralize,
  timeOf,
} from "@/lib/format";
import { CABIN_OPTIONS, buildSearchParams } from "@/lib/search-query";
import { readSelection, type Selection } from "@/lib/selection";
import { useSession } from "@/lib/use-session";
import type { FareBreakdown, Itinerary } from "@/lib/types";

import { airlineBadgeColors } from "./flight-card";

const BUCKETS: { key: keyof FareBreakdown; label: string }[] = [
  { key: "adults", label: "Adults" },
  { key: "children", label: "Children" },
  { key: "infants", label: "Infants" },
];

function validBreakdown(itinerary: Itinerary): FareBreakdown | null {
  const value = itinerary.fareBreakdown;
  if (!value) return null;
  const ok = BUCKETS.every(({ key }) => {
    const bucket = value[key];
    return (
      bucket &&
      Number.isFinite(bucket.count) &&
      Number.isFinite(bucket.unit) &&
      Number.isFinite(bucket.subtotal)
    );
  });
  return ok ? value : null;
}

function ItinerarySummary({ label, itinerary }: { label: string; itinerary: Itinerary }) {
  return (
    <div className="rounded-2xl border border-line bg-paper-soft p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow text-clay">{label}</span>
        <span className="text-[12px] text-ink-soft">
          {formatDateWithWeekday(itinerary.departure.at.slice(0, 10))}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span
          className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold"
          style={airlineBadgeColors(itinerary.airline.color)}
        >
          {itinerary.airline.code}
        </span>
        <div>
          <p className="text-[14px] font-extrabold">{itinerary.airline.name}</p>
          <p className="text-[11.5px] text-ink-soft">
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
          <p className="text-[11px] text-ink-soft">{formatDuration(itinerary.durationMinutes)}</p>
          <div className="dashed-rule my-1.5" />
          <p className="text-[11px] font-bold text-ink-soft">
            {itinerary.stops === 0
              ? "Non-stop"
              : `${itinerary.stops} ${pluralize(itinerary.stops, "stop")}`}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-[28px] leading-none">{timeOf(itinerary.arrival.at)}</p>
          <p className="mt-1 text-[12px] font-bold text-ink-soft">
            {itinerary.arrival.airport} · {itinerary.arrival.city}
          </p>
        </div>
      </div>
      <p className="mt-4 border-t border-dashed border-line pt-3 text-[11.5px] text-ink-soft">
        {itinerary.baggageKg} kg baggage · {itinerary.refundable ? "Refundable" : "Non-refundable"}
      </p>
    </div>
  );
}

function BreakdownRows({ breakdown }: { breakdown: FareBreakdown }) {
  return (
    <>
      {BUCKETS.map(({ key, label }) => {
        const bucket = breakdown[key];
        if (!bucket || bucket.count <= 0) return null;
        return (
          <div key={key} className="flex items-baseline justify-between gap-3 pl-3">
            <dt className="text-[12px] text-ink-soft">
              {label} × {bucket.count}
            </dt>
            <dd className="text-right text-[12px] text-ink-soft">
              {bucket.count === 1 ? (
                <span className="font-semibold text-ink">{formatBDT(bucket.subtotal)}</span>
              ) : (
                <>
                  {formatBDT(bucket.unit)} each
                  <span className="ml-2 font-semibold text-ink">{formatBDT(bucket.subtotal)}</span>
                </>
              )}
            </dd>
          </div>
        );
      })}
    </>
  );
}

function subscribeSelection(): () => void {
  return () => {};
}

let cachedSerialized: string | null | undefined;
let cachedSelection: Selection | null = null;

function getSelectionSnapshot(): Selection | null {
  const next = readSelection();
  const serialized = next ? JSON.stringify(next) : null;
  if (cachedSerialized === undefined || serialized !== cachedSerialized) {
    cachedSerialized = serialized;
    cachedSelection = next;
  }
  return cachedSelection;
}

export function BookingView() {
  const { session, ready } = useSession();
  const selection = useSyncExternalStore<Selection | null | undefined>(
    subscribeSelection,
    getSelectionSnapshot,
    () => undefined,
  );

  if (selection === undefined) {
    return (
      <div className="wrap min-h-[calc(100svh-70px)] py-10 md:py-14" aria-busy="true">
        <p role="status" className="sr-only">
          Loading your selected flight…
        </p>
        <div aria-hidden="true">
          <span className="skeleton block h-4 w-32 rounded" />
          <span className="skeleton mt-6 block h-4 w-24 rounded" />
          <span className="skeleton mt-3 block h-12 w-72 max-w-full rounded-lg" />
          <span className="skeleton mt-3 block h-4 w-full max-w-xl rounded" />
          <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-4">
              <span className="skeleton block h-64 rounded-2xl" />
              <span className="skeleton block h-28 rounded-2xl" />
              <span className="skeleton block h-[420px] rounded-2xl" />
            </div>
            <span className="skeleton block h-80 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!selection) {
    return (
      <div className="wrap min-h-[calc(100svh-70px)] py-16 md:py-20">
        <div className="max-w-xl">
          <p className="eyebrow text-clay">Booking</p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02]">
            No flight selected yet.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
            Pick a flight from the results page and it will appear here for review.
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
  const cabinLabel = CABIN_OPTIONS.find((option) => option.value === query.cabin)?.label ?? "Economy";
  const total = outbound.totalPrice.amount + (returning ? returning.totalPrice.amount : 0);
  const currency = outbound.totalPrice.currency;
  const outboundBreakdown = validBreakdown(outbound);
  const returnBreakdown = returning ? validBreakdown(returning) : null;
  const missingBreakdown =
    !outboundBreakdown || (Boolean(returning) && !returnBreakdown);
  const resultsHref = `/flights/search?${buildSearchParams(query).toString()}`;

  return (
    <div className="wrap min-h-[calc(100svh-70px)] py-10 md:py-14">
      <Link
        href={resultsHref}
        className="inline-flex min-h-11 items-center gap-2 rounded-sm text-[13px] font-bold text-ink-soft transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to results
      </Link>

      <p className="eyebrow mt-5 text-clay">Passenger details</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.6vw,3.3rem)] leading-[1.02] tracking-[-0.01em]">
        Review your trip.
      </h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
        Check the flights you picked, then add the lead passenger. Online booking and payment
        aren&apos;t open yet, so nothing is submitted or charged in this preview.
      </p>

      <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <ItinerarySummary label="Outbound" itinerary={outbound} />
          {returning && <ItinerarySummary label="Return" itinerary={returning} />}

          <div className="rounded-2xl border border-marigold-deep/50 bg-marigold-soft/60 p-4 text-[13px] leading-relaxed text-ink">
            <span className="font-extrabold">Online booking isn&apos;t connected yet.</span> These
            are sample fares from Uddol&apos;s preview inventory; passenger details and payment will
            open once online booking is live.
          </div>

          <form
            className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6"
            onSubmit={(event) => event.preventDefault()}
          >
            <h2 className="text-[15px] font-extrabold">Lead passenger</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="book-first" className={labelClass}>
                  First name
                </label>
                <input
                  id="book-first"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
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
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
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
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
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
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+880 1XXXXXXXXX"
                  className={inputClass}
                />
              </div>
            </div>
            <button
              type="button"
              disabled
              aria-describedby="booking-unavailable"
              className={`${primaryButtonClass} mt-5 w-full sm:w-auto`}
            >
              Continue to payment
              <ArrowRightIcon className="h-4 w-4" />
            </button>
            <p id="booking-unavailable" className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              Online booking isn&apos;t open yet. This preview cannot take payment or issue tickets.
            </p>
          </form>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)]">
            <p className="eyebrow text-ink-soft">Fare summary</p>
            <p className="mt-2 font-display text-[34px] leading-none">
              {formatMoney(total, currency)}
            </p>
            <p className="mt-1.5 text-[12px] text-ink-soft">
              {paxCount} {pluralize(paxCount, "traveller")} · {cabinLabel}
            </p>
            <div className="dashed-rule my-4" />
            <dl className="space-y-2 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-soft">Outbound</dt>
                <dd className="font-semibold">
                  {formatMoney(outbound.totalPrice.amount, currency)}
                </dd>
              </div>
              {outboundBreakdown && <BreakdownRows breakdown={outboundBreakdown} />}
              {returning && (
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">Return</dt>
                  <dd className="font-semibold">
                    {formatMoney(returning.totalPrice.amount, currency)}
                  </dd>
                </div>
              )}
              {returning && returnBreakdown && <BreakdownRows breakdown={returnBreakdown} />}
              <div className="border-t border-line pt-2">
                <div className="flex justify-between gap-3">
                  <dt className="font-extrabold text-ink">Total payable</dt>
                  <dd className="font-extrabold text-ink">{formatMoney(total, currency)}</dd>
                </div>
              </div>
            </dl>
            {missingBreakdown && (
              <p className="mt-3 text-[11.5px] leading-relaxed text-ink-soft">
                Per-passenger breakdown isn&apos;t available for{" "}
                {outboundBreakdown || returnBreakdown ? "every fare" : "these fares"}.
              </p>
            )}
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
