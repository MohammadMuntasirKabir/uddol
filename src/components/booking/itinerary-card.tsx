import { airlineBadgeColors } from "@/components/flights/flight-card";
import { formatDateWithWeekday, formatDuration, formatMoney, pluralize, timeOf } from "@/lib/format";
import { CABIN_OPTIONS } from "@/lib/search-query";
import type { Itinerary } from "@/lib/types";

export function ItineraryCard({
  label,
  itinerary,
  compact = false,
}: {
  label: string;
  itinerary: Itinerary;
  compact?: boolean;
}) {
  const cabinLabel =
    CABIN_OPTIONS.find((option) => option.value === itinerary.cabin)?.label ?? itinerary.cabin;
  const checkedKg =
    typeof itinerary.baggage?.checkedKg === "number" && Number.isFinite(itinerary.baggage.checkedKg)
      ? itinerary.baggage.checkedKg
      : itinerary.baggageKg;
  return (
    <div className={`rounded-2xl border border-line bg-paper-soft ${compact ? "p-4" : "p-5"}`}>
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
        <div className="min-w-0">
          <p className="truncate text-[14px] font-extrabold">{itinerary.airline.name}</p>
          <p className="text-[11.5px] text-ink-soft">
            {itinerary.flightNumber} · {itinerary.fareName} · {cabinLabel}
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
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-dashed border-line pt-3 text-[11.5px] text-ink-soft">
        <span>
          {checkedKg} kg baggage · {itinerary.refundable ? "Refundable" : "Non-refundable"}
        </span>
        <span className="shrink-0 font-semibold tabular-nums text-ink">
          {formatMoney(itinerary.totalPrice.amount, itinerary.totalPrice.currency)}
        </span>
      </div>
    </div>
  );
}
