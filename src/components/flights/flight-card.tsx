"use client";

import { ArrowRightIcon, CheckIcon, LuggageIcon, PlaneIcon } from "@/components/icons";
import { dayOffset, formatBDT, formatDuration, timeOf } from "@/lib/format";
import type { Itinerary } from "@/lib/types";

function AirlineBadge({ itinerary }: { itinerary: Itinerary }) {
  return (
    <span
      className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold tracking-wide text-white"
      style={{ backgroundColor: itinerary.airline.color || "#142019" }}
    >
      {itinerary.airline.code}
    </span>
  );
}

export function FlightCard({
  itinerary,
  selected = false,
  onSelect,
  ctaLabel = "Select",
  paxNote,
}: {
  itinerary: Itinerary;
  selected?: boolean;
  onSelect: (itinerary: Itinerary) => void;
  ctaLabel?: string;
  paxNote: string;
}) {
  const extraDays = dayOffset(itinerary.departure.at, itinerary.arrival.at);
  const stopText =
    itinerary.stops === 0
      ? "Non-stop"
      : `${itinerary.stops} stop${itinerary.stops > 1 ? "s" : ""}${
          itinerary.stopAirports.length ? ` · ${itinerary.stopAirports.join(", ")}` : ""
        }`;

  return (
    <article
      className={`flex flex-col gap-4 rounded-2xl border bg-paper-soft p-4 transition md:flex-row md:items-center md:gap-5 md:p-5 ${
        selected ? "border-ink shadow-[4px_4px_0_0_var(--color-ink)]" : "border-line hover:border-ink/35"
      }`}
    >
      <div className="flex items-center gap-3 md:w-[196px] md:shrink-0 md:items-start">
        <AirlineBadge itinerary={itinerary} />
        <div className="min-w-0">
          <p className="line-clamp-2 text-[13px] leading-snug font-extrabold text-ink">
            {itinerary.airline.name}
          </p>
          <p className="mt-0.5 text-[11.5px] font-medium text-ink-soft">
            {itinerary.flightNumber} · {itinerary.fareName}
          </p>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="grid grid-cols-[auto_minmax(40px,1fr)_auto] items-center gap-2.5 md:gap-4">
          <div>
            <p className="font-display text-[27px] leading-none tracking-[-0.01em]">
              {timeOf(itinerary.departure.at)}
            </p>
            <p className="mt-1 text-[12px] font-bold text-ink-soft">{itinerary.departure.airport}</p>
          </div>

          <div className="min-w-[64px] text-center">
            <p className="text-[11px] font-semibold text-ink-soft">
              {formatDuration(itinerary.durationMinutes)}
            </p>
            <div className="relative my-1.5 flex items-center">
              <span className="h-1.5 w-1.5 rounded-full border border-ink/55" />
              <span className="dashed-rule flex-1" />
              <PlaneIcon className="h-3.5 w-3.5 shrink-0 text-clay" />
            </div>
            <p className="text-[11px] font-bold text-ink-soft">{stopText}</p>
          </div>

          <div className="text-right">
            <p className="flex items-baseline justify-end gap-1.5 font-display text-[27px] leading-none tracking-[-0.01em]">
              {timeOf(itinerary.arrival.at)}
              {extraDays > 0 && (
                <span className="rounded-full bg-clay/10 px-1.5 py-0.5 font-sans text-[10px] font-extrabold text-clay">
                  +{extraDays}d
                </span>
              )}
            </p>
            <p className="mt-1 text-[12px] font-bold text-ink-soft">{itinerary.arrival.airport}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] font-medium text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <LuggageIcon className="h-3.5 w-3.5" />
            {itinerary.baggageKg} kg
          </span>
          <span>{itinerary.refundable ? "Refundable" : "Non-refundable"}</span>
          <span>{itinerary.seatsLeft} seats left</span>
        </div>
      </div>

      <div className="flex items-end justify-between gap-4 border-t border-dashed border-line pt-3.5 md:w-[176px] md:shrink-0 md:flex-col md:items-end md:border-t-0 md:pt-0">
        <div className="md:text-right">
          <p className="font-display text-[27px] leading-none tracking-[-0.01em]">
            {formatBDT(itinerary.totalPrice.amount)}
          </p>
          <p className="mt-1 text-[11.5px] font-medium text-ink-soft">{paxNote}</p>
        </div>
        <button
          type="button"
          onClick={() => onSelect(itinerary)}
          aria-pressed={selected}
          className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-5 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold ${
            selected
              ? "bg-marigold text-ink"
              : "bg-ink text-paper hover:bg-marigold hover:text-ink"
          }`}
        >
          {selected ? (
            <>
              <CheckIcon className="h-4 w-4" /> Selected
            </>
          ) : (
            <>
              {ctaLabel}
              <ArrowRightIcon className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
    </article>
  );
}

export function FlightCardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-line bg-paper-soft p-5">
      <div className="flex items-center gap-4">
        <div className="h-9 w-11 rounded-lg bg-paper-deep" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-32 rounded bg-paper-deep" />
          <div className="h-2.5 w-20 rounded bg-paper-deep" />
        </div>
        <div className="hidden h-9 w-24 rounded-full bg-paper-deep md:block" />
      </div>
      <div className="mt-4 flex items-center gap-6">
        <div className="h-7 w-16 rounded bg-paper-deep" />
        <div className="h-[2px] flex-1 bg-paper-deep" />
        <div className="h-7 w-16 rounded bg-paper-deep" />
      </div>
    </div>
  );
}
