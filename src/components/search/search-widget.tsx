"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import {
  ArrowRightIcon,
  CalendarIcon,
  SearchIcon,
  SwapIcon,
} from "@/components/icons";
import { inputClass, secondaryButtonClass } from "@/components/ui/styles";
import { verticals } from "@/content/pages";
import { addDays, formatDateShort } from "@/lib/format";
import { buildSearchParams } from "@/lib/search-query";
import { useToday } from "@/lib/use-today";
import type { CabinClass, SearchQuery, TripType } from "@/lib/types";

import { AirportCombobox } from "./airport-combobox";
import { TravellersPopover } from "./travellers-popover";

type Vertical = "flight" | "stays" | "holidays" | "visa";

const TABS: { key: Vertical; label: string }[] = [
  { key: "flight", label: "Flights" },
  { key: "stays", label: "Stays" },
  { key: "holidays", label: "Holidays" },
  { key: "visa", label: "Visa" },
];

const TRIP_TYPES: { value: TripType | "multi_city"; label: string }[] = [
  { value: "one_way", label: "One way" },
  { value: "round_trip", label: "Round trip" },
  { value: "multi_city", label: "Multi city" },
];

const QUICK_ROUTES: { from: string; to: string; label: string }[] = [
  { from: "DAC", to: "CXB", label: "Dhaka → Cox's Bazar" },
  { from: "DAC", to: "BKK", label: "Dhaka → Bangkok" },
  { from: "DAC", to: "DXB", label: "Dhaka → Dubai" },
];

export function SearchWidget({
  initial,
  showPopular = true,
}: {
  initial?: Partial<SearchQuery>;
  showPopular?: boolean;
}) {
  const router = useRouter();
  const uid = useId();
  const [tab, setTab] = useState<Vertical>("flight");
  const [tripType, setTripType] = useState<SearchQuery["tripType"]>(initial?.tripType ?? "one_way");
  const [from, setFrom] = useState(initial?.from ?? "DAC");
  const [to, setTo] = useState(initial?.to ?? "CXB");
  const [depart, setDepart] = useState<string | null>(initial?.depart ?? null);
  const [returnDate, setReturnDate] = useState<string | null>(initial?.returnDate ?? null);
  const [pax, setPax] = useState<{
    adults: number;
    children: number;
    infants: number;
    cabin: CabinClass;
  }>({
    adults: initial?.adults ?? 1,
    children: initial?.children ?? 0,
    infants: initial?.infants ?? 0,
    cabin: initial?.cabin ?? "economy",
  });
  const today = useToday();
  const [error, setError] = useState<string | null>(null);

  const minDate = today;
  const effectiveDepart = depart ?? (today ? addDays(today, 14) : "");
  const effectiveReturn =
    returnDate ?? (tripType === "round_trip" && effectiveDepart ? addDays(effectiveDepart, 5) : "");

  const chooseTripType = (next: SearchQuery["tripType"]) => {
    setTripType(next);
    setError(null);
  };

  const onDepartChange = (next: string) => {
    setDepart(next);
    if (returnDate && returnDate < next) setReturnDate(null);
  };

  const validate = (): string | null => {
    if (!/^[A-Z]{3}$/.test(from)) return "Choose a departure airport.";
    if (!/^[A-Z]{3}$/.test(to)) return "Choose a destination airport.";
    if (from === to) return "Departure and destination need to be different airports.";
    if (!effectiveDepart) return "Pick a departure date.";
    if (tripType === "multi_city") return "Multi-city search is coming soon — try one way or round trip.";
    if (tripType === "round_trip") {
      if (!effectiveReturn) return "Pick a return date.";
      if (effectiveReturn < effectiveDepart) return "The return date must be on or after departure.";
    }
    return null;
  };

  const go = (override?: Partial<SearchQuery>) => {
    const query: SearchQuery = {
      tripType,
      from,
      to,
      depart: effectiveDepart,
      returnDate: tripType === "round_trip" ? effectiveReturn : "",
      ...pax,
      ...override,
    };
    router.push(`/flights/search?${buildSearchParams(query).toString()}`);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    go();
  };

  return (
    <div className="overflow-visible rounded-[28px] border border-ink/85 bg-paper-soft shadow-[5px_5px_0_0_var(--color-ink)] md:shadow-[7px_7px_0_0_var(--color-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 pt-3 md:px-7">
        <div role="tablist" aria-label="What are you booking?" className="flex items-center gap-0.5">
          {TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.key);
                  setError(null);
                }}
                className={`relative px-3.5 pb-3.5 pt-2 text-[14px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold md:px-4 ${
                  active ? "text-ink" : "text-ink-mute hover:text-ink"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-marigold md:inset-x-4" />
                )}
              </button>
            );
          })}
        </div>
        <p className="hidden pb-3 text-[12px] font-medium text-ink-soft sm:block">
          Taxes and fees included in every fare.
        </p>
      </div>

      <div className="p-4 md:p-7">
        {tab === "flight" ? (
          <form onSubmit={submit} noValidate>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <div
                role="group"
                aria-label="Trip type"
                className="inline-flex rounded-full border border-line bg-paper p-1"
              >
                {TRIP_TYPES.map((option) => {
                  const active = tripType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => chooseTripType(option.value)}
                      className={`h-8 rounded-full px-3.5 text-[12.5px] font-bold transition md:px-4 ${
                        active
                          ? "bg-ink text-paper"
                          : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-4 md:mt-4 lg:flex-row lg:items-end">
              <div className="relative grid min-w-0 flex-1 gap-3 md:grid-cols-2 md:gap-x-5">
                <AirportCombobox
                  id={`${uid}-from`}
                  label="From"
                  value={from}
                  onChange={(code) => {
                    setFrom(code);
                    setError(null);
                  }}
                  placeholder="City or airport"
                  invalid={!!error && !/^[A-Z]{3}$/.test(from)}
                />
                <AirportCombobox
                  id={`${uid}-to`}
                  label="To"
                  value={to}
                  onChange={(code) => {
                    setTo(code);
                    setError(null);
                  }}
                  placeholder="City or airport"
                  invalid={!!error && !/^[A-Z]{3}$/.test(to)}
                />
                <button
                  type="button"
                  aria-label="Swap departure and destination"
                  onClick={() => {
                    setFrom(to);
                    setTo(from);
                    setError(null);
                  }}
                  className="absolute left-1/2 top-12 hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-paper-soft text-ink shadow-sm transition hover:border-ink hover:bg-paper-deep md:inline-flex"
                >
                  <SwapIcon className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-nowrap lg:items-end">
                <div className="w-full min-w-0 sm:flex-1 sm:basis-[170px] lg:w-[176px] lg:flex-none">
                  <label
                    htmlFor={`${uid}-depart`}
                    className="mb-1.5 block whitespace-nowrap text-[12.5px] font-semibold text-ink-soft"
                  >
                    Departure
                    {effectiveDepart ? ` · ${formatDateShort(effectiveDepart)}` : ""}
                  </label>
                  <div className="relative">
                    <CalendarIcon className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
                    <input
                      id={`${uid}-depart`}
                      type="date"
                      value={effectiveDepart}
                      min={minDate || undefined}
                      onChange={(event) => onDepartChange(event.target.value)}
                      className={`${inputClass} pl-10 pr-2.5`}
                    />
                  </div>
                </div>

                {tripType === "round_trip" && (
                  <div className="w-full min-w-0 sm:flex-1 sm:basis-[170px] lg:w-[176px] lg:flex-none">
                    <label
                      htmlFor={`${uid}-return`}
                      className="mb-1.5 block whitespace-nowrap text-[12.5px] font-semibold text-ink-soft"
                    >
                      Return
                      {effectiveReturn ? ` · ${formatDateShort(effectiveReturn)}` : ""}
                    </label>
                    <div className="relative">
                      <CalendarIcon className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
                      <input
                        id={`${uid}-return`}
                        type="date"
                        value={effectiveReturn}
                        min={effectiveDepart || minDate || undefined}
                        onChange={(event) => setReturnDate(event.target.value)}
                        className={`${inputClass} pl-10 pr-2.5`}
                      />
                    </div>
                  </div>
                )}

                <TravellersPopover value={pax} onChange={(patch) => setPax((p) => ({ ...p, ...patch }))} />
              </div>

              <button
                type="submit"
                className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-7 text-[14px] font-bold text-paper transition hover:bg-marigold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold lg:w-auto"
              >
                <SearchIcon className="h-[18px] w-[18px]" />
                Search flights
              </button>
            </div>

            <div aria-live="polite">
              {error && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-clay/30 bg-clay/10 px-3.5 py-2.5 text-[13px] font-semibold text-clay"
                >
                  {error}
                </p>
              )}
            </div>

            {showPopular && (
              <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[12.5px]">
                <span className="font-bold text-ink-soft">Popular right now</span>
                {QUICK_ROUTES.map((route) => {
                  const active = from === route.from && to === route.to;
                  return (
                    <button
                      key={`${route.from}-${route.to}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setFrom(route.from);
                        setTo(route.to);
                        setTripType("one_way");
                        setError(null);
                        go({ from: route.from, to: route.to, tripType: "one_way" });
                      }}
                      className={`rounded-full border px-3 py-1.5 font-semibold transition ${
                        active
                          ? "border-ink bg-ink text-paper"
                          : "border-line bg-paper text-ink-soft hover:border-ink hover:text-ink"
                      }`}
                    >
                      {route.label}
                    </button>
                  );
                })}
              </div>
            )}
          </form>
        ) : (
          <VerticalPanel vertical={tab} />
        )}
      </div>
    </div>
  );
}

function VerticalPanel({ vertical }: { vertical: Exclude<Vertical, "flight"> }) {
  const info = verticals[vertical];
  return (
    <div className="flex flex-col gap-5 py-2 md:flex-row md:items-center md:justify-between md:gap-10">
      <div>
        <span className="eyebrow text-clay">Coming soon</span>
        <h3 className="mt-2 font-display text-[30px] leading-tight tracking-[-0.01em]">
          {info.title}
        </h3>
        <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-ink-soft">{info.body}</p>
      </div>
      <Link href={`/${vertical}`} className={`${secondaryButtonClass} shrink-0`}>
        Peek at {info.title}
        <ArrowRightIcon className="h-4 w-4" />
      </Link>
    </div>
  );
}
