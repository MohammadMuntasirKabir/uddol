"use client";

import type { ReactNode } from "react";

import type { Airline } from "@/lib/types";

export type StopFilter = "any" | "0" | "1";
export type WindowFilter = "any" | "early" | "morning" | "afternoon" | "evening";

export type Filters = {
  stops: StopFilter;
  window: WindowFilter;
  airlines: string[];
  refundableOnly: boolean;
};

export const DEFAULT_FILTERS: Filters = {
  stops: "any",
  window: "any",
  airlines: [],
  refundableOnly: false,
};

export const WINDOW_LABELS: { value: WindowFilter; label: string }[] = [
  { value: "any", label: "Any time" },
  { value: "early", label: "Before 6am" },
  { value: "morning", label: "6am – noon" },
  { value: "afternoon", label: "Noon – 6pm" },
  { value: "evening", label: "After 6pm" },
];

const STOP_LABELS: { value: StopFilter; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "0", label: "Non-stop" },
  { value: "1", label: "1 stop" },
];

export function activeFilterCount(filters: Filters): number {
  return (
    (filters.stops !== "any" ? 1 : 0) +
    (filters.window !== "any" ? 1 : 0) +
    filters.airlines.length +
    (filters.refundableOnly ? 1 : 0)
  );
}

function Pill({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:h-9 ${
        active
          ? "border-ink bg-paper text-ink shadow-[inset_0_-2px_0_0_var(--color-marigold)]"
          : "border-line-strong bg-paper text-ink-soft hover:border-ink hover:text-ink"
      }`}
    >
      {active && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-marigold" />}
      {children}
    </button>
  );
}

export function FilterPanel({
  filters,
  onChange,
  airlines,
  isActive,
  onReset,
}: {
  filters: Filters;
  onChange: (next: Filters) => void;
  airlines: (Airline & { count: number })[];
  isActive: boolean;
  onReset: () => void;
}) {
  const toggleAirline = (code: string) => {
    const exists = filters.airlines.includes(code);
    onChange({
      ...filters,
      airlines: exists ? filters.airlines.filter((c) => c !== code) : [...filters.airlines, code],
    });
  };
  const activeCount = activeFilterCount(filters);

  return (
    <div className="rounded-2xl border border-line bg-paper-soft p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="filters-heading" className="text-[15px] font-extrabold">
          Filters
          {activeCount > 0 && (
            <span className="ml-2 rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-bold text-ink-soft">
              {activeCount}
            </span>
          )}
        </h2>
        {isActive && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-11 items-center text-[12px] font-bold text-clay underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:min-h-0"
          >
            Reset
          </button>
        )}
      </div>

      <fieldset className="mt-4">
        <legend className="eyebrow text-ink-soft">Stops</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {STOP_LABELS.map((option) => (
            <Pill
              key={option.value}
              active={filters.stops === option.value}
              onClick={() => onChange({ ...filters, stops: option.value })}
            >
              {option.label}
            </Pill>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="eyebrow text-ink-soft">Departure time</legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {WINDOW_LABELS.map((option) => (
            <Pill
              key={option.value}
              active={filters.window === option.value}
              onClick={() => onChange({ ...filters, window: option.value })}
            >
              {option.label}
            </Pill>
          ))}
        </div>
      </fieldset>

      {airlines.length > 0 && (
        <fieldset className="mt-5">
          <legend className="eyebrow text-ink-soft">Airlines</legend>
          <div className="mt-2 max-h-60 space-y-0.5 overflow-auto pr-1">
            {airlines.map((airline) => (
              <label
                key={airline.code}
                className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-1 hover:bg-paper md:min-h-0 md:py-1.5"
              >
                <input
                  type="checkbox"
                  name="airline"
                  value={airline.code}
                  checked={filters.airlines.includes(airline.code)}
                  onChange={() => toggleAirline(airline.code)}
                  className="h-5 w-5 shrink-0 accent-ink"
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink-soft">
                  {airline.name}
                </span>
                <span className="text-[11.5px] font-medium tabular-nums text-ink-soft">{airline.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-line pt-4 text-[13px] font-semibold text-ink-soft">
        <input
          type="checkbox"
          name="refundable"
          checked={filters.refundableOnly}
          onChange={(event) => onChange({ ...filters, refundableOnly: event.target.checked })}
          className="h-5 w-5 shrink-0 accent-ink"
        />
        Refundable fares only
      </label>
    </div>
  );
}
