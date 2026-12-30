"use client";

import { dayOffset, formatDateShort, formatDuration, timeOf } from "@/lib/format";
import type { Itinerary, Segment } from "@/lib/types";

import { airlineBadgeColors } from "./flight-card";
import { SlipDrawer } from "./slip-drawer";

function flightNumberOf(segment: Segment): string {
  const carrier = segment.carrier.toUpperCase();
  return segment.flightNumber.toUpperCase().startsWith(carrier)
    ? segment.flightNumber
    : `${segment.carrier} ${segment.flightNumber}`;
}

function minutesBetween(fromLocalIso: string, toLocalIso: string): number {
  const from = Date.parse(fromLocalIso);
  const to = Date.parse(toLocalIso);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return Math.max(0, Math.round((to - from) / 60_000));
}

function layoverMinutesAfter(segments: Segment[], index: number): number {
  const current = segments[index];
  const next = segments[index + 1];
  if (!current || !next) return 0;
  if (typeof next.layoverMinutes === "number" && Number.isFinite(next.layoverMinutes) && next.layoverMinutes > 0) {
    return next.layoverMinutes;
  }
  return minutesBetween(current.arriveAt, next.departAt);
}

export function FlightDetailsDrawer({
  open,
  itinerary,
  legLabel,
  sample = false,
  onClose,
}: {
  open: boolean;
  itinerary: Itinerary | null;
  legLabel?: string;
  sample?: boolean;
  onClose: () => void;
}) {
  if (!itinerary) return null;
  const segments = itinerary.segments ?? [];
  const stopText =
    itinerary.stops === 0
      ? "Non-stop"
      : `${itinerary.stops} stop${itinerary.stops > 1 ? "s" : ""}${
          itinerary.stopAirports.length ? ` · ${itinerary.stopAirports.join(", ")}` : ""
        }`;

  return (
    <SlipDrawer
      open={open}
      onClose={onClose}
      eyebrow={legLabel ? `${legLabel} · ${itinerary.airline.name}` : itinerary.airline.name}
      title="Flight details"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold tracking-wide"
            style={airlineBadgeColors(itinerary.airline.color)}
          >
            {itinerary.airline.code}
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-extrabold text-ink">{itinerary.airline.name}</p>
            <p className="text-[11.5px] text-ink-soft">
              {formatDateShort(itinerary.departure.at.slice(0, 10))} · {formatDuration(itinerary.durationMinutes)} ·{" "}
              {stopText}
            </p>
          </div>
        </div>
        {sample && (
          <span className="inline-flex h-6 items-center rounded-full border border-ink/30 px-2 text-[10px] font-extrabold tracking-wide text-ink-soft uppercase">
            Sample
          </span>
        )}
      </div>

      <div className="dashed-rule my-5" />

      {segments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper-soft p-5">
          <p className="text-[13.5px] font-bold text-ink">Segment detail isn&apos;t available for this flight.</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
            The carrier returned only the overall times: {timeOf(itinerary.departure.at)}{" "}
            {itinerary.departure.airport} → {timeOf(itinerary.arrival.at)} {itinerary.arrival.airport}.
          </p>
        </div>
      ) : (
        <ol className="space-y-0" aria-label="Segment timeline">
          {segments.map((segment, index) => {
            const extraDays = dayOffset(segment.departAt, segment.arriveAt);
            const layover = layoverMinutesAfter(segments, index);
            const isLast = index === segments.length - 1;
            const marketed =
              segment.marketingCarrier && segment.marketingCarrier !== segment.carrier
                ? ` · marketed as ${segment.marketingCarrier}`
                : "";
            return (
              <li key={`${segment.flightNumber}-${segment.from}-${segment.departAt}-${index}`} className="relative pl-7">
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 left-0 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-ink bg-paper"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-ink" />
                </span>
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="absolute top-5 bottom-0 left-[6px] border-l border-dashed border-line-strong"
                  />
                )}
                <div className={isLast ? "pb-1" : "pb-5"}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <p className="text-[13px] font-extrabold text-ink">
                      {flightNumberOf(segment)}
                      <span className="ml-2 text-[11.5px] font-semibold text-ink-soft">
                        {segment.carrier === itinerary.airline.code ? itinerary.airline.name : segment.carrier}
                        {marketed}
                      </span>
                    </p>
                    <p className="text-[11.5px] font-medium text-ink-soft">
                      {formatDateShort(segment.departAt.slice(0, 10))} ·{" "}
                      {segment.aircraft ? `Aircraft ${segment.aircraft}` : "Aircraft —"}
                    </p>
                  </div>

                  <div className="mt-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-[23px] leading-none text-ink">{timeOf(segment.departAt)}</p>
                      <p className="mt-1 text-[12px] font-bold text-ink-soft">
                        {segment.from}
                        {segment.terminalFrom ? ` · Terminal ${segment.terminalFrom}` : ""}
                      </p>
                    </div>
                    <div className="min-w-[64px] text-center">
                      <p className="text-[10.5px] font-semibold text-ink-soft">
                        {formatDuration(segment.durationMinutes)}
                      </p>
                      <div className="dashed-rule my-1" />
                    </div>
                    <div className="min-w-0 text-right">
                      <p className="flex items-baseline justify-end gap-1.5 font-display text-[23px] leading-none text-ink">
                        {timeOf(segment.arriveAt)}
                        {extraDays > 0 && (
                          <span className="rounded-full bg-clay/10 px-1.5 py-0.5 font-sans text-[10px] font-extrabold text-clay">
                            +{extraDays}d
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-[12px] font-bold text-ink-soft">
                        {segment.to}
                        {segment.terminalTo ? ` · Terminal ${segment.terminalTo}` : ""}
                      </p>
                    </div>
                  </div>

                  {!isLast && (
                    <p className="mt-3 inline-flex items-center rounded-full border border-line-strong bg-paper-soft px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                      Layover in {segment.to}
                      {layover > 0 ? ` · ${formatDuration(layover)}` : ""}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-5 border-t border-dashed border-line pt-3 text-[11.5px] leading-relaxed text-ink-soft">
        Times are local to each airport. Baggage and fare conditions follow the fare you choose
        {sample ? "; sample schedule for this preview build." : "."}
      </p>
    </SlipDrawer>
  );
}
