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
import { addDays, formatDateShort, formatDateWithWeekday, isStrictIsoDate } from "@/lib/format";
import { buildSearchParams } from "@/lib/search-query";
import { useToday } from "@/lib/use-today";
import type { CabinClass, SearchQuery, TripType } from "@/lib/types";

import { AirportCombobox } from "./airport-combobox";
import { TravellersPopover } from "./travellers-popover";

type Vertical = "flight" | "stays" | "holidays" | "visa";
type FieldKey = "from" | "to" | "depart" | "return" | "trip";
type FormError = { message: string; field: FieldKey; focusId?: string };

const TABS: { key: Vertical; label: string }[] = [
  { key: "flight", label: "Flights" },
  { key: "stays", label: "Stays" },
  { key: "holidays", label: "Holidays" },
  { key: "visa", label: "Visa" },
];

const TRIP_TYPES: { value: TripType | "multi_city"; label: string; soon?: boolean }[] = [
  { value: "one_way", label: "One way" },
  { value: "round_trip", label: "Round trip" },
  { value: "multi_city", label: "Multi city", soon: true },
];

const QUICK_ROUTES: { from: string; to: string; label: string }[] = [
  { from: "DAC", to: "CXB", label: "Dhaka → Cox's Bazar" },
  { from: "DAC", to: "BKK", label: "Dhaka → Bangkok" },
  { from: "DAC", to: "DXB", label: "Dhaka → Dubai" },
];

const MAX_HORIZON_DAYS = 330;
const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function departIssue(value: string, today: string): string | null {
  if (!value) return "Pick a departure date.";
  if (!isStrictIsoDate(value)) return "Enter a valid departure date.";
  if (!today) return null;
  if (value < today) return "Pick a departure date from today onwards.";
  const last = addDays(today, MAX_HORIZON_DAYS);
  if (value > last) {
    return `We can search up to ${MAX_HORIZON_DAYS} days ahead — choose a departure date on or before ${formatDateShort(last)}.`;
  }
  return null;
}

function returnIssue(value: string, depart: string, today: string): string | null {
  if (!value) return "Pick a return date.";
  if (!isStrictIsoDate(value)) return "Enter a valid return date.";
  if (depart && isStrictIsoDate(depart) && value < depart) {
    return "The return date must be on or after departure.";
  }
  if (!today) return null;
  if (value < today) return "Pick a return date from today onwards.";
  const last = addDays(today, MAX_HORIZON_DAYS);
  if (value > last) {
    return `We can search up to ${MAX_HORIZON_DAYS} days ahead — choose a return date on or before ${formatDateShort(last)}.`;
  }
  return null;
}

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
  const [error, setError] = useState<FormError | null>(null);

  const departId = `${uid}-depart`;
  const returnId = `${uid}-return`;
  const fromId = `${uid}-from`;
  const toId = `${uid}-to`;
  const departCaptionId = `${uid}-depart-caption`;
  const returnCaptionId = `${uid}-return-caption`;
  const errorId = `${uid}-search-error`;
  const panelId = `${uid}-panel`;

  const effectiveDepart = depart ?? (today ? addDays(today, 14) : "");
  const effectiveReturn =
    returnDate ?? (tripType === "round_trip" && effectiveDepart ? addDays(effectiveDepart, 5) : "");
  const maxDate = today ? addDays(today, MAX_HORIZON_DAYS) : undefined;

  const fromInvalid = error?.field === "from" || (error?.field === "to" && from === to);
  const toInvalid = error?.field === "to";
  const departInvalid = error?.field === "depart";
  const returnInvalid = error?.field === "return";
  const departDescribedBy =
    [departCaptionId, departInvalid ? errorId : null].filter(Boolean).join(" ") || undefined;
  const returnDescribedBy =
    [returnCaptionId, returnInvalid ? errorId : null].filter(Boolean).join(" ") || undefined;

  const chooseTripType = (next: SearchQuery["tripType"]) => {
    setTripType(next);
    setError(null);
  };

  const onDepartChange = (next: string) => {
    setDepart(next);
    if (returnDate && next && returnDate < next) setReturnDate(null);
    const issue = departIssue(next, today);
    setError(issue ? { message: issue, field: "depart" } : null);
  };

  const onReturnChange = (next: string) => {
    setReturnDate(next);
    const issue = returnIssue(next, effectiveDepart, today);
    setError(issue ? { message: issue, field: "return" } : null);
  };

  const validate = (): FormError | null => {
    if (!/^[A-Z]{3}$/.test(from)) {
      return { message: "Choose a departure airport.", field: "from", focusId: fromId };
    }
    if (!/^[A-Z]{3}$/.test(to)) {
      return { message: "Choose a destination airport.", field: "to", focusId: toId };
    }
    if (from === to) {
      return {
        message: "Departure and destination need to be different airports.",
        field: "to",
        focusId: toId,
      };
    }
    if (tripType === "multi_city") {
      return {
        message: "Multi-city search is coming soon — try one way or round trip.",
        field: "trip",
        focusId: `${uid}-trip-multi_city`,
      };
    }
    const departProblem = departIssue(effectiveDepart, today);
    if (departProblem) return { message: departProblem, field: "depart", focusId: departId };
    if (tripType === "round_trip") {
      const returnProblem = returnIssue(effectiveReturn, effectiveDepart, today);
      if (returnProblem) return { message: returnProblem, field: "return", focusId: returnId };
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
      if (problem.focusId) document.getElementById(problem.focusId)?.focus();
      return;
    }
    setError(null);
    go();
  };

  return (
    <div className="overflow-visible rounded-[28px] border border-ink/85 bg-paper-soft shadow-[5px_5px_0_0_var(--color-ink)] md:shadow-[7px_7px_0_0_var(--color-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 pt-2 md:px-7 md:pt-3">
        <div role="group" aria-label="What are you booking?" className="flex items-center gap-0.5">
          {TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                id={`${uid}-tab-${item.key}`}
                type="button"
                aria-pressed={active}
                aria-controls={panelId}
                onClick={() => {
                  setTab(item.key);
                  setError(null);
                }}
                className={`relative inline-flex min-h-11 items-center px-3.5 text-[14px] font-bold transition md:px-4 ${FOCUS_RING} ${
                  active ? "text-ink" : "text-ink-mute hover:text-ink"
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-marigold md:inset-x-4"
                  />
                )}
              </button>
            );
          })}
        </div>
        <p className="hidden pb-3 text-[12px] font-medium text-ink-soft sm:block">
          Sample inventory — taxes and fees included.
        </p>
      </div>

      <div className="p-4 md:p-7">
        <div id={panelId} role="region" aria-labelledby={`${uid}-tab-${tab}`}>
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
                        id={`${uid}-trip-${option.value}`}
                        type="button"
                        aria-pressed={active}
                        aria-describedby={
                          option.value === "multi_city" && error?.field === "trip"
                            ? errorId
                            : undefined
                        }
                        onClick={() => chooseTripType(option.value)}
                        className={`inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition md:h-9 md:px-4 ${FOCUS_RING} ${
                          active ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
                        }`}
                      >
                        {option.label}
                        {option.soon && (
                          <span className="rounded-full border border-line bg-paper px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-ink-soft">
                            Soon
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              {tripType === "multi_city" && (
                <p className="mt-2 text-[12.5px] font-medium text-ink-soft">
                  Multi-city isn’t connected yet — try one way or round trip.
                </p>
              )}

              <div className="mt-3 flex flex-col gap-3 md:mt-4 md:gap-4 lg:flex-row lg:items-end">
                <div className="relative grid min-w-0 flex-1 gap-3 md:grid-cols-2 md:gap-x-5 lg:pb-6">
                  <AirportCombobox
                    id={fromId}
                    label="From"
                    value={from}
                    onChange={(code) => {
                      setFrom(code);
                      setError(null);
                    }}
                    placeholder="City or airport"
                    invalid={!!error && fromInvalid}
                    describedBy={fromInvalid ? errorId : undefined}
                  />
                  <AirportCombobox
                    id={toId}
                    label="To"
                    value={to}
                    onChange={(code) => {
                      setTo(code);
                      setError(null);
                    }}
                    placeholder="City or airport"
                    invalid={!!error && toInvalid}
                    describedBy={toInvalid ? errorId : undefined}
                  />
                  <button
                    type="button"
                    aria-label="Swap departure and destination"
                    onClick={() => {
                      setFrom(to);
                      setTo(from);
                      setError(null);
                    }}
                    className={`absolute left-1/2 top-12 hidden h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-paper-soft text-ink shadow-sm transition hover:border-ink hover:bg-paper-deep md:inline-flex ${FOCUS_RING}`}
                  >
                    <SwapIcon className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:flex sm:flex-row sm:flex-wrap lg:flex-nowrap lg:items-end">
                  <div className="w-full min-w-0 sm:flex-1 sm:basis-[170px] lg:w-[176px] lg:flex-none">
                    <label
                      htmlFor={departId}
                      className="mb-1.5 block whitespace-nowrap text-[12.5px] font-semibold text-ink-soft"
                    >
                      Departure
                    </label>
                    <div className="relative">
                      <CalendarIcon className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
                      <input
                        id={departId}
                        type="date"
                        value={effectiveDepart}
                        min={today || undefined}
                        max={maxDate}
                        aria-invalid={departInvalid || undefined}
                        aria-describedby={departDescribedBy}
                        onChange={(event) => onDepartChange(event.target.value)}
                        className={`${inputClass} pl-10 pr-2.5 ${departInvalid ? "border-clay" : ""}`}
                      />
                    </div>
                    <p
                      id={departCaptionId}
                      className="mt-1.5 h-[18px] truncate text-[12px] font-medium leading-[18px] text-ink-mute"
                    >
                      {effectiveDepart && isStrictIsoDate(effectiveDepart)
                        ? formatDateWithWeekday(effectiveDepart)
                        : "Choose a date"}
                    </p>
                  </div>

                  {tripType === "round_trip" && (
                    <div className="w-full min-w-0 sm:flex-1 sm:basis-[170px] lg:w-[176px] lg:flex-none">
                      <label
                        htmlFor={returnId}
                        className="mb-1.5 block whitespace-nowrap text-[12.5px] font-semibold text-ink-soft"
                      >
                        Return
                      </label>
                      <div className="relative">
                        <CalendarIcon className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
                        <input
                          id={returnId}
                          type="date"
                          value={effectiveReturn}
                          min={
                            effectiveDepart && isStrictIsoDate(effectiveDepart)
                              ? effectiveDepart
                              : today || undefined
                          }
                          max={maxDate}
                          aria-invalid={returnInvalid || undefined}
                          aria-describedby={returnDescribedBy}
                          onChange={(event) => onReturnChange(event.target.value)}
                          className={`${inputClass} pl-10 pr-2.5 ${returnInvalid ? "border-clay" : ""}`}
                        />
                      </div>
                      <p
                        id={returnCaptionId}
                        className="mt-1.5 h-[18px] truncate text-[12px] font-medium leading-[18px] text-ink-mute"
                      >
                        {effectiveReturn && isStrictIsoDate(effectiveReturn)
                          ? formatDateWithWeekday(effectiveReturn)
                          : "Choose a date"}
                      </p>
                    </div>
                  )}

                  <div className="w-full min-w-0 sm:flex-1 sm:basis-[200px] lg:w-[226px] lg:flex-none lg:pb-6">
                    <TravellersPopover
                      value={pax}
                      onChange={(patch) => setPax((p) => ({ ...p, ...patch }))}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className={`inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-7 text-[14px] font-bold text-paper transition hover:bg-marigold hover:text-ink lg:mb-6 lg:w-auto ${FOCUS_RING}`}
                >
                  <SearchIcon className="h-[18px] w-[18px]" />
                  Search flights
                </button>
              </div>

              {error && (
                <p
                  id={errorId}
                  role="alert"
                  className="mt-3 rounded-xl border border-clay/50 bg-paper px-3.5 py-2.5 text-[13px] font-semibold text-clay"
                >
                  {error.message}
                </p>
              )}

              {showPopular && (
                <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[12.5px]">
                  <span className="font-bold text-ink-soft">Quick routes</span>
                  {QUICK_ROUTES.map((route) => {
                    const active = from === route.from && to === route.to;
                    return (
                      <button
                        key={`${route.from}-${route.to}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          const problem = departIssue(effectiveDepart, today);
                          if (problem) {
                            setError({ message: problem, field: "depart", focusId: departId });
                            return;
                          }
                          setFrom(route.from);
                          setTo(route.to);
                          setTripType("one_way");
                          setError(null);
                          go({ from: route.from, to: route.to, tripType: "one_way" });
                        }}
                        className={`inline-flex min-h-11 items-center rounded-full border px-3.5 font-semibold transition md:min-h-9 ${FOCUS_RING} ${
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
    </div>
  );
}

function VerticalPanel({ vertical }: { vertical: Exclude<Vertical, "flight"> }) {
  const info = verticals[vertical];
  return (
    <div className="flex flex-col gap-5 py-2 md:flex-row md:items-center md:justify-between md:gap-10">
      <div>
        <span className="eyebrow text-marigold-deep">Coming soon</span>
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
