"use client";

import { ArrowRightIcon, CheckIcon, LuggageIcon, PlaneIcon } from "@/components/icons";
import { dayOffset, formatDuration, formatMoney, pluralize, timeOf } from "@/lib/format";
import type { Itinerary } from "@/lib/types";

const INK = "#142019";
const PAPER = "#fbf7ee";

function luminanceOf(hex: string): number | null {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: number, b: number): number {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function airlineBadgeColors(rawColor: string): { backgroundColor: string; color: string } {
  const background = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : INK;
  const backgroundLuminance = luminanceOf(background);
  const inkLuminance = luminanceOf(INK) ?? 0;
  const paperLuminance = luminanceOf(PAPER) ?? 1;
  if (backgroundLuminance === null) return { backgroundColor: INK, color: PAPER };
  const useInk = contrast(backgroundLuminance, inkLuminance) >= contrast(backgroundLuminance, paperLuminance);
  return { backgroundColor: background, color: useInk ? INK : PAPER };
}

function AirlineBadge({ itinerary }: { itinerary: Itinerary }) {
  return (
    <span
      className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold tracking-wide"
      style={airlineBadgeColors(itinerary.airline.color)}
    >
      {itinerary.airline.code}
    </span>
  );
}

export function FlightCard({
  itinerary,
  selected = false,
  onViewFares,
  onViewDetails,
  ctaLabel = "View fares",
  paxNote,
  sample = false,
}: {
  itinerary: Itinerary;
  selected?: boolean;
  onViewFares: (itinerary: Itinerary) => void;
  onViewDetails: (itinerary: Itinerary) => void;
  ctaLabel?: string;
  paxNote: string;
  sample?: boolean;
}) {
  const extraDays = dayOffset(itinerary.departure.at, itinerary.arrival.at);
  const stopText =
    itinerary.stops === 0
      ? "Non-stop"
      : `${itinerary.stops} stop${itinerary.stops > 1 ? "s" : ""}${
          itinerary.stopAirports.length ? ` · ${itinerary.stopAirports.join(", ")}` : ""
        }`;
  const flightLabel = itinerary.flightNumber
    .toUpperCase()
    .startsWith(itinerary.airline.code.toUpperCase())
    ? itinerary.flightNumber
    : `${itinerary.airline.code} ${itinerary.flightNumber}`;
  const fareCount = itinerary.fareFamilies?.length ?? 0;
  const seatsLeft = typeof itinerary.seatsLeft === "number" && itinerary.seatsLeft > 0 ? itinerary.seatsLeft : null;
  const faresLabel = `View fares for ${flightLabel}, ${timeOf(itinerary.departure.at)}–${timeOf(
    itinerary.arrival.at,
  )}, from ${formatMoney(itinerary.totalPrice.amount, itinerary.totalPrice.currency)} ${paxNote}`;

  return (
    <article
      className={`flex flex-col gap-4 rounded-2xl border bg-paper-soft p-4 transition md:flex-row md:items-center md:gap-5 md:p-5 ${
        selected ? "border-ink shadow-[4px_4px_0_0_var(--color-ink)]" : "border-line hover:border-ink/35"
      }`}
    >
      <div className="flex items-center gap-3 md:w-[188px] md:shrink-0 md:items-start">
        <AirlineBadge itinerary={itinerary} />
        <div className="min-w-0">
          <p className="line-clamp-2 text-[13px] leading-snug font-extrabold text-ink">
            {itinerary.airline.name}
          </p>
          <p className="mt-0.5 text-[11.5px] font-medium text-ink-soft">
            {itinerary.flightNumber} · {itinerary.fareName}
            {fareCount > 1 ? ` · ${fareCount} fares` : ""}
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

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] font-medium text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <LuggageIcon className="h-3.5 w-3.5" />
            {itinerary.baggageKg} kg
          </span>
          {itinerary.refundable ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-moss/40 bg-moss-soft px-2 py-0.5 text-[11px] font-bold text-moss">
              <CheckIcon className="h-3 w-3" />
              Refundable
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
              Non-refundable
            </span>
          )}
          {seatsLeft !== null && (
            <span className="inline-flex items-center rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
              {seatsLeft} {pluralize(seatsLeft, "seat")} left
            </span>
          )}
          {selected && (
            <span className="inline-flex items-center gap-1 rounded-full border border-moss/40 bg-moss-soft px-2 py-0.5 text-[11px] font-bold text-moss">
              <CheckIcon className="h-3 w-3" />
              Selected
            </span>
          )}
        </div>
      </div>

      <div className="flex items-end justify-between gap-4 border-t border-dashed border-line pt-3.5 md:w-[196px] md:shrink-0 md:flex-col md:items-end md:border-t-0 md:pt-0">
        <div className="md:text-right">
          <p className="flex flex-wrap items-baseline gap-1.5 font-display text-[27px] leading-none tracking-[-0.01em] md:justify-end">
            {formatMoney(itinerary.totalPrice.amount, itinerary.totalPrice.currency)}
            {sample && (
              <span className="rounded-full border border-line-strong px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-wide text-ink-soft uppercase">
                Sample
              </span>
            )}
          </p>
          <p className="mt-1 text-[11.5px] font-medium text-ink-soft">{paxNote}</p>
        </div>
        <div className="flex flex-col items-stretch gap-1 md:items-end">
          <button
            type="button"
            onClick={() => onViewFares(itinerary)}
            aria-label={faresLabel}
            aria-pressed={selected}
            aria-haspopup="dialog"
            className={`inline-flex h-11 shrink-0 scroll-mt-28 scroll-mb-40 items-center justify-center gap-1.5 rounded-full border-2 px-5 text-[13px] font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:h-10 ${
              selected
                ? "border-ink bg-paper text-ink"
                : "border-ink/30 bg-paper text-ink hover:border-ink hover:bg-ink hover:text-paper"
            }`}
          >
            {ctaLabel}
            <ArrowRightIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onViewDetails(itinerary)}
            aria-label={`Flight details for ${flightLabel}`}
            aria-haspopup="dialog"
            className="inline-flex min-h-11 items-center justify-center text-[12px] font-bold text-ink-soft underline decoration-line-strong decoration-1 underline-offset-4 transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:min-h-0"
          >
            Flight details
          </button>
        </div>
      </div>
    </article>
  );
}

export function FlightCardSkeleton() {
  return (
    <article
      aria-hidden="true"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-paper-soft p-4 md:flex-row md:items-center md:gap-5 md:p-5"
    >
      <div className="flex items-center gap-3 md:w-[188px] md:shrink-0 md:items-start">
        <span className="skeleton h-9 w-11 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 space-y-2">
          <span className="skeleton block h-3 w-32 max-w-full rounded" />
          <span className="skeleton block h-2.5 w-24 rounded" />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="grid grid-cols-[auto_minmax(40px,1fr)_auto] items-center gap-2.5 md:gap-4">
          <div className="space-y-1.5">
            <span className="skeleton block h-7 w-14 rounded" />
            <span className="skeleton block h-2.5 w-8 rounded" />
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <span className="skeleton block h-2.5 w-12 rounded" />
            <span className="skeleton block h-[2px] w-full rounded" />
            <span className="skeleton block h-2.5 w-14 rounded" />
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="skeleton block h-7 w-14 rounded" />
            <span className="skeleton block h-2.5 w-8 rounded" />
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="skeleton block h-3 w-16 rounded" />
          <span className="skeleton block h-3 w-24 rounded" />
        </div>
      </div>

      <div className="flex items-end justify-between gap-4 border-t border-dashed border-line pt-3.5 md:w-[196px] md:shrink-0 md:flex-col md:items-end md:border-t-0 md:pt-0">
        <div className="space-y-2 md:flex md:flex-col md:items-end">
          <span className="skeleton block h-7 w-24 rounded" />
          <span className="skeleton block h-2.5 w-28 rounded" />
        </div>
        <span className="skeleton block h-11 w-24 rounded-full md:h-10" />
      </div>
    </article>
  );
}
