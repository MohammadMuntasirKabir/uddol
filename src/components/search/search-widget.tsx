"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

import { CalendarIcon, CloseIcon, SearchIcon, SwapIcon } from "@/components/icons";
import { inputClass, selectClass } from "@/components/ui/styles";
import { addDays, formatDateShort, formatDateWithWeekday, isStrictIsoDate } from "@/lib/format";
import {
  CABIN_OPTIONS,
  FARE_TYPE_OPTIONS,
  MAX_SEARCH_LEGS,
  MIN_SEARCH_LEGS,
  SEARCH_HORIZON_DAYS,
  buildSearchParams,
} from "@/lib/search-query";
import { useToday } from "@/lib/use-today";
import type { CabinClass, FareType, SearchLeg, SearchQuery } from "@/lib/types";

import { AirlinePreference } from "./airline-preference";
import { AirportCombobox } from "./airport-combobox";
import { NearbyFares } from "./nearby-fares";
import { TravellersPopover } from "./travellers-popover";

type Vertical = "flight" | "stays" | "holidays" | "visa";
type TripType = SearchQuery["tripType"];
type FieldKey = "from" | "to" | "depart" | "return" | "trip" | "pax" | "fare" | "airline" | "legs";
type LegField = "from" | "to" | "depart";
type FormError = {
  message: string;
  field: FieldKey;
  focusId?: string;
  legIndex?: number;
  legField?: LegField;
};
type Pax = { adults: number; children: number; infants: number; cabin: CabinClass };
type LegDraft = { from: string; to: string; depart: string | null };

const TABS: { key: Vertical; label: string }[] = [
  { key: "flight", label: "Flights" },
  { key: "stays", label: "Stays" },
  { key: "holidays", label: "Holidays" },
  { key: "visa", label: "Visa" },
];

const TRIP_TYPES: { value: TripType; label: string }[] = [
  { value: "one_way", label: "One way" },
  { value: "round_trip", label: "Round trip" },
  { value: "multi_city", label: "Multi city" },
];

const FARE_TYPE_HINTS: Record<FareType, string> = {
  regular: "Regular fares — open to every traveller.",
  student: "Student fares are for adults only; child and infant travellers are not eligible.",
  umrah: "Umrah fares are for pilgrimage travel; airline conditions apply.",
};

const QUICK_ROUTES: { from: string; to: string; label: string }[] = [
  { from: "DAC", to: "CXB", label: "Dhaka → Cox's Bazar" },
  { from: "DAC", to: "BKK", label: "Dhaka → Bangkok" },
  { from: "DAC", to: "DXB", label: "Dhaka → Dubai" },
];

const FOCUS_RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function departIssue(value: string, today: string): string | null {
  if (!value) return "Pick a departure date.";
  if (!isStrictIsoDate(value)) return "Enter a valid departure date.";
  if (!today) return null;
  if (value < today) return "Pick a departure date from today onwards.";
  const last = addDays(today, SEARCH_HORIZON_DAYS);
  if (value > last) {
    return `We can search up to ${SEARCH_HORIZON_DAYS} days ahead — choose a departure date on or before ${formatDateShort(last)}.`;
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
  const last = addDays(today, SEARCH_HORIZON_DAYS);
  if (value > last) {
    return `We can search up to ${SEARCH_HORIZON_DAYS} days ahead — choose a return date on or before ${formatDateShort(last)}.`;
  }
  return null;
}

function paxIssue(pax: Pax): string | null {
  if (!Number.isInteger(pax.adults) || pax.adults < 1 || pax.adults > 9) {
    return "Adults must be between 1 and 9.";
  }
  if (!Number.isInteger(pax.children) || pax.children < 0 || pax.children > 8) {
    return "Children must be between 0 and 8.";
  }
  if (!Number.isInteger(pax.infants) || pax.infants < 0 || pax.infants > 4) {
    return "Infants must be between 0 and 4.";
  }
  if (pax.infants > pax.adults) return "Each infant must travel with an adult.";
  if (pax.adults + pax.children + pax.infants > 9) {
    return "A booking can include up to 9 travellers.";
  }
  if (!CABIN_OPTIONS.some((option) => option.value === pax.cabin)) {
    return "Choose a cabin class.";
  }
  return null;
}

function initialLegs(initial?: Partial<SearchQuery>): LegDraft[] {
  const from = initial?.from ?? "DAC";
  const to = initial?.to ?? "CXB";
  const given = (initial?.legs ?? [])
    .slice(0, MAX_SEARCH_LEGS)
    .map((leg) => ({ from: leg.from, to: leg.to, depart: leg.depart || null }));
  if (given.length >= MIN_SEARCH_LEGS) return given;
  if (given.length === 1) {
    return [...given, { from: given[0].to, to: "", depart: null }];
  }
  return [
    { from, to, depart: initial?.depart || null },
    { from: to, to: "", depart: null },
  ];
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
  const [tripType, setTripType] = useState<TripType>(initial?.tripType ?? "round_trip");
  const [from, setFrom] = useState(initial?.from ?? "DAC");
  const [to, setTo] = useState(initial?.to ?? "CXB");
  const [depart, setDepart] = useState<string | null>(initial?.depart ?? null);
  const [returnDate, setReturnDate] = useState<string | null>(initial?.returnDate ?? null);
  const [legs, setLegs] = useState<LegDraft[]>(() => initialLegs(initial));
  const [fareType, setFareType] = useState<FareType>(() =>
    FARE_TYPE_OPTIONS.some((option) => option.value === initial?.fareType)
      ? (initial?.fareType as FareType)
      : "regular",
  );
  const [preferredAirline, setPreferredAirline] = useState(
    (initial?.preferredAirline ?? "").trim().toUpperCase(),
  );
  const [pax, setPax] = useState<Pax>({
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
  const fareId = `${uid}-fare`;
  const fareHintId = `${uid}-fare-hint`;
  const airlineId = `${uid}-airline`;
  const travellersId = `${uid}-travellers`;
  const departCaptionId = `${uid}-depart-caption`;
  const returnCaptionId = `${uid}-return-caption`;
  const errorId = `${uid}-search-error`;
  const panelId = `${uid}-panel`;

  const effectiveDepart = depart ?? (today ? addDays(today, 14) : "");
  const effectiveReturn =
    returnDate ??
    (tripType === "round_trip" && effectiveDepart ? addDays(effectiveDepart, 5) : "");
  const maxDate = today ? addDays(today, SEARCH_HORIZON_DAYS) : undefined;
  const legFallbackDate = (index: number) =>
    effectiveDepart ? addDays(effectiveDepart, index * 7) : "";
  const effectiveLegs: SearchLeg[] = [];
  for (let index = 0; index < legs.length; index += 1) {
    const leg = legs[index];
    const previous = index > 0 ? effectiveLegs[index - 1].depart : "";
    const fallback =
      index === 0
        ? effectiveDepart
        : previous && isStrictIsoDate(previous)
          ? addDays(previous, 7)
          : legFallbackDate(index);
    effectiveLegs.push({
      from: leg.from,
      to: leg.to,
      depart: leg.depart ?? fallback,
    });
  }

  const fromInvalid = error?.field === "from" || (error?.field === "to" && from === to);
  const toInvalid = error?.field === "to";
  const departInvalid = error?.field === "depart";
  const returnInvalid = error?.field === "return";
  const fareInvalid = error?.field === "fare";
  const airlineInvalid = error?.field === "airline";
  const departDescribedBy =
    [departCaptionId, departInvalid ? errorId : null].filter(Boolean).join(" ") || undefined;
  const returnDescribedBy =
    [returnCaptionId, returnInvalid ? errorId : null].filter(Boolean).join(" ") || undefined;
  const fareDescribedBy =
    [fareHintId, fareInvalid ? errorId : null].filter(Boolean).join(" ") || undefined;
  const airlineDescribedBy = airlineInvalid ? errorId : undefined;

  const legFieldInvalid = (index: number, field: LegField) =>
    error?.field === "legs" && error.legIndex === index && error.legField === field;

  const chooseTripType = (next: TripType) => {
    if (next === tripType) return;
    if (next === "multi_city") {
      setLegs((current) => {
        const first: LegDraft = { from, to, depart };
        const rest = current.slice(1, MAX_SEARCH_LEGS);
        const merged = [first, ...rest];
        if (merged.length < MIN_SEARCH_LEGS) {
          merged.push({ from: to, to: "", depart: null });
        }
        return merged;
      });
    } else if (tripType === "multi_city") {
      const first = effectiveLegs[0];
      if (first) {
        setFrom(first.from);
        setTo(first.to);
        setDepart(first.depart);
        if (returnDate && first.depart && returnDate < first.depart) setReturnDate(null);
      }
    }
    setTripType(next);
    setError(null);
  };

  const updateLeg = (index: number, patch: Partial<LegDraft>) => {
    setLegs((current) =>
      current.map((leg, legIndex) => (legIndex === index ? { ...leg, ...patch } : leg)),
    );
    setError(null);
  };

  const addLeg = () => {
    setLegs((current) => {
      if (current.length >= MAX_SEARCH_LEGS) return current;
      const last = current[current.length - 1];
      return [...current, { from: last?.to ?? "", to: "", depart: null }];
    });
    setError(null);
  };

  const removeLeg = (index: number) => {
    if (index <= 0) return;
    setLegs((current) =>
      current.length <= MIN_SEARCH_LEGS
        ? current
        : current.filter((_, legIndex) => legIndex !== index),
    );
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
    if (!TRIP_TYPES.some((option) => option.value === tripType)) {
      return { message: "Choose a trip type.", field: "trip" };
    }

    if (tripType === "multi_city") {
      if (legs.length < MIN_SEARCH_LEGS) {
        return {
          message: `Add at least ${MIN_SEARCH_LEGS} legs for a multi-city search.`,
          field: "legs",
        };
      }
      if (legs.length > MAX_SEARCH_LEGS) {
        return {
          message: `Multi-city search supports up to ${MAX_SEARCH_LEGS} legs.`,
          field: "legs",
        };
      }
      let previousDepart = "";
      for (let index = 0; index < effectiveLegs.length; index += 1) {
        const leg = effectiveLegs[index];
        const prefix = `Leg ${index + 1}: `;
        const legFromId = `${uid}-leg-${index}-from`;
        const legToId = `${uid}-leg-${index}-to`;
        const legDepartId = `${uid}-leg-${index}-depart`;
        if (!/^[A-Z]{3}$/.test(leg.from)) {
          return {
            message: `${prefix}Choose a departure airport.`,
            field: "legs",
            legIndex: index,
            legField: "from",
            focusId: legFromId,
          };
        }
        if (!/^[A-Z]{3}$/.test(leg.to)) {
          return {
            message: `${prefix}Choose a destination airport.`,
            field: "legs",
            legIndex: index,
            legField: "to",
            focusId: legToId,
          };
        }
        if (leg.from === leg.to) {
          return {
            message: `${prefix}Departure and destination need to be different airports.`,
            field: "legs",
            legIndex: index,
            legField: "to",
            focusId: legToId,
          };
        }
        const departProblem = departIssue(leg.depart, today);
        if (departProblem) {
          return {
            message: `${prefix}${departProblem}`,
            field: "legs",
            legIndex: index,
            legField: "depart",
            focusId: legDepartId,
          };
        }
        if (previousDepart && leg.depart < previousDepart) {
          return {
            message: `${prefix}Each leg must depart on or after the previous leg.`,
            field: "legs",
            legIndex: index,
            legField: "depart",
            focusId: legDepartId,
          };
        }
        previousDepart = leg.depart;
      }
    } else {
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
      const departProblem = departIssue(effectiveDepart, today);
      if (departProblem) {
        return { message: departProblem, field: "depart", focusId: departId };
      }
      if (tripType === "round_trip") {
        const returnProblem = returnIssue(effectiveReturn, effectiveDepart, today);
        if (returnProblem) {
          return { message: returnProblem, field: "return", focusId: returnId };
        }
      }
    }

    const paxProblem = paxIssue(pax);
    if (paxProblem) {
      return { message: paxProblem, field: "pax", focusId: travellersId };
    }

    if (!FARE_TYPE_OPTIONS.some((option) => option.value === fareType)) {
      return { message: "Choose a fare type.", field: "fare", focusId: fareId };
    }
    if (fareType === "student" && (pax.children > 0 || pax.infants > 0)) {
      return {
        message: "Student fare is not available for child or infant travellers.",
        field: "fare",
        focusId: fareId,
      };
    }

    const airline = preferredAirline.trim().toUpperCase();
    if (airline && !/^[A-Z0-9]{2}$/.test(airline)) {
      return {
        message: "Choose a valid preferred airline.",
        field: "airline",
        focusId: airlineId,
      };
    }

    return null;
  };

  const go = (override?: Partial<SearchQuery>) => {
    const multi = (override?.tripType ?? tripType) === "multi_city";
    const firstLeg = effectiveLegs[0];
    const airline = preferredAirline.trim().toUpperCase();
    const query: SearchQuery = {
      tripType,
      from: multi ? (firstLeg?.from ?? from) : from,
      to: multi ? (firstLeg?.to ?? to) : to,
      depart: multi ? (firstLeg?.depart ?? "") : effectiveDepart,
      returnDate: tripType === "round_trip" ? effectiveReturn : "",
      ...pax,
      fareType,
      ...(airline ? { preferredAirline: airline } : {}),
      ...(tripType === "multi_city" ? { legs: effectiveLegs } : {}),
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

  const paxField = (
    <TravellersPopover
      triggerId={travellersId}
      value={pax}
      onChange={(patch) => {
        setPax((current) => ({ ...current, ...patch }));
        if (error?.field === "pax") setError(null);
      }}
    />
  );

  const searchButton = (
    <button
      type="submit"
      className={`inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-7 text-[14px] font-bold text-paper transition hover:bg-marigold hover:text-ink lg:w-auto ${FOCUS_RING}`}
    >
      <SearchIcon className="h-[18px] w-[18px]" />
      Search flights
    </button>
  );

  const scheduleGridClass =
    tripType === "round_trip"
      ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(220px,1.15fr)_auto]"
      : "lg:grid-cols-[minmax(0,1fr)_minmax(220px,1.15fr)_auto]";
  const dateFieldsClass =
    tripType === "round_trip"
      ? "grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 lg:contents"
      : "grid grid-cols-1 gap-3 lg:contents";

  return (
    <div className="overflow-visible rounded-[28px] border border-ink/85 bg-paper-soft shadow-[5px_5px_0_0_var(--color-ink)] md:shadow-[7px_7px_0_0_var(--color-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 pt-2 md:px-7 md:pt-3">
        <div
          role="group"
          aria-label="What are you booking?"
          className="flex flex-wrap items-center gap-0.5"
        >
          {TABS.map((item) => {
            if (item.key !== "flight") {
              return (
                <Link
                  key={item.key}
                  href={`/${item.key}`}
                  className={`relative inline-flex min-h-11 items-center px-2 text-[13px] font-bold text-ink-mute transition hover:text-ink sm:px-3.5 sm:text-[14px] md:px-4 ${FOCUS_RING}`}
                >
                  {item.label}
                </Link>
              );
            }
            return (
              <button
                key={item.key}
                id={`${uid}-tab-flight`}
                type="button"
                aria-pressed="true"
                aria-controls={panelId}
                className={`relative inline-flex min-h-11 items-center px-2 text-[13px] font-bold text-ink sm:px-3.5 sm:text-[14px] md:px-4 ${FOCUS_RING}`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-marigold sm:inset-x-3.5 md:inset-x-4"
                />
              </button>
            );
          })}
        </div>
        <p className="hidden pb-3 text-[12px] font-medium text-ink-soft sm:block">
          Sample inventory — taxes and fees included.
        </p>
      </div>

      <div className="p-4 md:p-7">
        <div id={panelId} role="region" aria-labelledby={`${uid}-tab-flight`}>
          <form onSubmit={submit} noValidate>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[auto_minmax(168px,220px)_minmax(240px,300px)] lg:items-end lg:justify-between lg:gap-4">
              <div
                role="group"
                aria-label="Trip type"
                className="inline-flex w-fit max-w-full flex-wrap rounded-full border border-line bg-paper p-1 sm:col-span-2 lg:col-span-1"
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
                      className={`inline-flex h-11 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-bold transition sm:px-3.5 sm:text-[12.5px] md:h-9 md:px-4 ${FOCUS_RING} ${
                        active ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div className="min-w-0">
                <label
                  htmlFor={fareId}
                  className="mb-1.5 block text-[12.5px] font-semibold leading-snug text-ink-soft"
                >
                  Fare type
                </label>
                <select
                  id={fareId}
                  value={fareType}
                  onChange={(event) => {
                    setFareType(event.target.value as FareType);
                    if (error?.field === "fare") setError(null);
                  }}
                  aria-invalid={fareInvalid || undefined}
                  aria-describedby={fareDescribedBy}
                  className={`${selectClass} ${fareInvalid ? "border-clay" : ""}`}
                >
                  {FARE_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <AirlinePreference
                  id={airlineId}
                  value={preferredAirline}
                  onChange={(code) => {
                    setPreferredAirline(code);
                    if (error?.field === "airline") setError(null);
                  }}
                  invalid={airlineInvalid}
                  describedBy={airlineDescribedBy}
                />
              </div>
            </div>
            <p id={fareHintId} className="mt-1.5 text-[12px] leading-snug text-ink-mute">
              {FARE_TYPE_HINTS[fareType]}
            </p>

            {tripType === "multi_city" ? (
                <div className="mt-4">
                  <div className="space-y-3">
                    {effectiveLegs.map((leg, index) => {
                      const legFromId = `${uid}-leg-${index}-from`;
                      const legToId = `${uid}-leg-${index}-to`;
                      const legDepartId = `${uid}-leg-${index}-depart`;
                      const legCaptionId = `${uid}-leg-${index}-caption`;
                      const fromBad = legFieldInvalid(index, "from");
                      const toBad = legFieldInvalid(index, "to");
                      const departBad = legFieldInvalid(index, "depart");
                      return (
                        <fieldset
                          key={index}
                          className="rounded-2xl border border-line bg-paper p-3.5 md:p-4"
                        >
                          <legend className="sr-only">Leg {index + 1}</legend>
                          <div className="mb-2.5 flex items-center justify-between gap-3">
                            <span className="eyebrow text-clay">Leg {index + 1}</span>
                            {index > 0 && (
                              <button
                                type="button"
                                onClick={() => removeLeg(index)}
                                aria-label={`Remove leg ${index + 1}`}
                                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong bg-paper px-3 text-[12px] font-bold text-ink transition hover:border-clay hover:text-clay ${FOCUS_RING}`}
                              >
                                <CloseIcon className="h-3.5 w-3.5" />
                                Remove leg
                              </button>
                            )}
                          </div>
                          <div className="grid gap-3 md:grid-cols-[1fr_1fr_190px]">
                            <AirportCombobox
                              id={legFromId}
                              label="From"
                              value={leg.from}
                              onChange={(code) => updateLeg(index, { from: code })}
                              placeholder="City or airport"
                              invalid={fromBad}
                              describedBy={fromBad ? errorId : undefined}
                            />
                            <AirportCombobox
                              id={legToId}
                              label="To"
                              value={leg.to}
                              onChange={(code) => updateLeg(index, { to: code })}
                              placeholder="City or airport"
                              invalid={toBad}
                              describedBy={toBad ? errorId : undefined}
                            />
                            <div className="min-w-0">
                              <label
                                htmlFor={legDepartId}
                                className="mb-1.5 block whitespace-nowrap text-[12.5px] font-semibold text-ink-soft"
                              >
                                Departure
                              </label>
                              <div className="relative">
                                <CalendarIcon className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
                                <input
                                  id={legDepartId}
                                  type="date"
                                  value={leg.depart}
                                  min={today || undefined}
                                  max={maxDate}
                                  aria-invalid={departBad || undefined}
                                  aria-describedby={
                                    [legCaptionId, departBad ? errorId : null]
                                      .filter(Boolean)
                                      .join(" ") || undefined
                                  }
                                  onChange={(event) =>
                                    updateLeg(index, { depart: event.target.value })
                                  }
                                  className={`${inputClass} pl-10 pr-2.5 ${departBad ? "border-clay" : ""}`}
                                />
                              </div>
                              <p
                                id={legCaptionId}
                                className="mt-1.5 h-[18px] truncate text-[12px] font-medium leading-[18px] text-ink-mute"
                              >
                                {leg.depart && isStrictIsoDate(leg.depart)
                                  ? formatDateWithWeekday(leg.depart)
                                  : "Choose a date"}
                              </p>
                            </div>
                          </div>
                        </fieldset>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                    {legs.length < MAX_SEARCH_LEGS ? (
                      <button
                        type="button"
                        onClick={addLeg}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-dashed border-line-strong bg-paper px-4 text-[13px] font-bold text-ink transition hover:border-ink hover:bg-paper-deep md:min-h-9 ${FOCUS_RING}`}
                      >
                        + Add another flight
                      </button>
                    ) : null}
                    <p className="text-[12px] leading-snug text-ink-mute">
                      {MIN_SEARCH_LEGS}–{MAX_SEARCH_LEGS} legs; each leg departs on or after the
                      previous one.
                    </p>
                  </div>

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="w-full min-w-0 sm:max-w-[226px]">{paxField}</div>
                    {searchButton}
                  </div>
                </div>
              ) : (
                <>
                  <div className="mt-3 flex flex-col gap-3 md:mt-4 md:gap-4">
                    <div className="relative grid min-w-0 gap-3 md:grid-cols-2 md:gap-x-5">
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
                        describedBy={error && fromInvalid ? errorId : undefined}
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
                        describedBy={!!error && toInvalid ? errorId : undefined}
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

                    <div className={`grid gap-3 sm:gap-4 lg:items-end ${scheduleGridClass}`}>
                      <div className={dateFieldsClass}>
                        <div className="min-w-0">
                          <label
                            htmlFor={departId}
                            className="mb-1.5 block text-[12.5px] font-semibold leading-snug text-ink-soft"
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
                          <div className="min-w-0">
                            <label
                              htmlFor={returnId}
                              className="mb-1.5 block text-[12.5px] font-semibold leading-snug text-ink-soft"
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
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:contents">
                        <div className="min-w-0 lg:pb-6">{paxField}</div>
                        <div className="flex min-w-0 items-end lg:pb-6">{searchButton}</div>
                      </div>
                    </div>
                  </div>

                  <NearbyFares
                    from={from}
                    to={to}
                    depart={effectiveDepart}
                    tripType={tripType === "round_trip" ? "round_trip" : "one_way"}
                    returnDate={effectiveReturn}
                    adults={pax.adults}
                    childCount={pax.children}
                    infants={pax.infants}
                    cabin={pax.cabin}
                    fareType={fareType}
                    today={today}
                    onSelectDate={onDepartChange}
                  />
                </>
              )}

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
        </div>
      </div>
    </div>
  );
}
