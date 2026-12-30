"use client";

import { useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import {
  addDays,
  dayOffset,
  formatDateShort,
  formatDateWithWeekday,
  formatMoney,
  isStrictIsoDate,
  weekdayOf,
} from "@/lib/format";
import { CABIN_OPTIONS, SEARCH_HORIZON_DAYS } from "@/lib/search-query";
import type { CabinClass, FareCalendarData, FareType } from "@/lib/types";

const WINDOW_DAYS_EACH_SIDE = 3;
const FETCH_DEBOUNCE_MS = 180;

type NearbyFaresProps = {
  from: string;
  to: string;
  depart: string;
  tripType: "one_way" | "round_trip";
  returnDate: string;
  adults: number;
  childCount: number;
  infants: number;
  cabin: CabinClass;
  fareType: FareType;
  today: string;
  onSelectDate: (date: string) => void;
};

function calendarWindow(
  depart: string,
  today: string,
): { start: string; end: string } | null {
  if (!isStrictIsoDate(depart) || !isStrictIsoDate(today)) return null;
  const max = addDays(today, SEARCH_HORIZON_DAYS);
  if (depart < today || depart > max) return null;
  let start = addDays(depart, -WINDOW_DAYS_EACH_SIDE);
  let end = addDays(depart, WINDOW_DAYS_EACH_SIDE);
  if (start < today) {
    const shift = dayOffset(start, today);
    start = addDays(start, shift);
    end = addDays(end, shift);
  }
  if (end > max) {
    const shift = dayOffset(max, end);
    end = addDays(end, -shift);
    start = addDays(start, -shift);
    if (start < today) start = today;
  }
  return { start, end };
}

function compactDate(iso: string): string {
  return formatDateShort(iso).replace(/\s+\d{4}$/, "");
}

export function NearbyFares({
  from,
  to,
  depart,
  tripType,
  returnDate,
  adults,
  childCount,
  infants,
  cabin,
  fareType,
  today,
  onSelectDate,
}: NearbyFaresProps) {
  const [result, setResult] = useState<{ key: string; data: FareCalendarData | null }>({
    key: "",
    data: null,
  });

  const dateWindow = isStrictIsoDate(today) ? calendarWindow(depart, today) : null;
  const paxOk =
    Number.isInteger(adults) &&
    adults >= 1 &&
    adults <= 9 &&
    Number.isInteger(childCount) &&
    childCount >= 0 &&
    childCount <= 8 &&
    Number.isInteger(infants) &&
    infants >= 0 &&
    infants <= 4 &&
    infants <= adults &&
    adults + childCount + infants <= 9;
  const fareOk = !(fareType === "student" && (childCount > 0 || infants > 0));
  const cabinOk = CABIN_OPTIONS.some((option) => option.value === cabin);
  const routeOk = /^[A-Z]{3}$/.test(from) && /^[A-Z]{3}$/.test(to) && from !== to;

  let nights = 5;
  if (tripType === "round_trip" && isStrictIsoDate(returnDate)) {
    const diff = dayOffset(depart, returnDate);
    if (diff >= 0) nights = Math.min(60, diff);
  }

  let requestUrl = "";
  if (dateWindow && routeOk && paxOk && fareOk && cabinOk) {
    const params = new URLSearchParams({
      from,
      to,
      departStart: dateWindow.start,
      departEnd: dateWindow.end,
      tripType,
      returnNights: String(tripType === "round_trip" ? nights : 0),
      adults: String(adults),
      children: String(childCount),
      infants: String(infants),
      cabin,
      fareType,
    });
    requestUrl = `/api/flights/calendar?${params.toString()}`;
  }

  useEffect(() => {
    if (!requestUrl) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void apiFetch<FareCalendarData>(requestUrl, { signal: controller.signal }).then((res) => {
        if (controller.signal.aborted) return;
        if (res.status && res.data && Array.isArray(res.data.days)) {
          setResult({ key: requestUrl, data: res.data });
        } else {
          setResult({ key: requestUrl, data: null });
        }
      });
    }, FETCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [requestUrl]);

  if (!requestUrl) return null;

  if (result.key !== requestUrl) {
    return (
      <div role="status" className="mt-3 text-[12px] font-medium text-ink-mute">
        Checking nearby sample fares…
      </div>
    );
  }

  const data = result.data;
  if (!data) return null;

  const days = data.days
    .filter((day) => isStrictIsoDate(day.date))
    .slice(0, WINDOW_DAYS_EACH_SIDE * 2 + 1);

  if (days.length === 0) return null;

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="eyebrow text-ink-mute">Nearby fares</span>
        <span className="text-[11.5px] font-medium text-ink-mute">
          Indicative sample prices · tap a day to move your departure
        </span>
      </div>
      <div
        role="group"
        aria-label="Nearby departure dates with indicative sample fares"
        className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1"
      >
        {days.map((day) => {
          const selected = day.date === depart;
          const hasPrice =
            typeof day.minTotal === "number" &&
            Number.isFinite(day.minTotal) &&
            day.minTotal >= 0;
          const available = day.available && hasPrice;
          const priceLabel = hasPrice
            ? formatMoney(day.minTotal as number, data.currency)
            : "No sample fare";
          return (
            <button
              key={day.date}
              type="button"
              aria-pressed={selected}
              aria-label={`${formatDateWithWeekday(day.date)} — ${
                available ? `indicative sample fare ${priceLabel}` : "no sample fare"
              }`}
              disabled={!available}
              onClick={() => {
                if (available && !selected) onSelectDate(day.date);
              }}
              className={`flex min-h-11 min-w-[76px] flex-none flex-col justify-center rounded-xl border px-2.5 py-1.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-55 ${
                selected
                  ? "border-ink bg-ink text-paper"
                  : "border-line bg-paper text-ink hover:border-ink"
              }`}
            >
              <span
                className={`block text-[10px] font-bold uppercase tracking-[0.1em] ${
                  selected ? "text-paper/75" : "text-ink-mute"
                }`}
              >
                {weekdayOf(day.date)}
              </span>
              <span className="block text-[12.5px] font-bold leading-tight">
                {compactDate(day.date)}
              </span>
              <span
                className={`block text-[11.5px] font-semibold tabular-nums leading-snug ${
                  selected ? "text-marigold" : "text-ink-soft"
                }`}
              >
                {hasPrice ? priceLabel : "—"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] leading-snug text-ink-mute">
        Calendar fare hints are sample data, not a quote.
      </p>
    </div>
  );
}
