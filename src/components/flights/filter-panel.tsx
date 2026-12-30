"use client";

import { useId, type ReactNode } from "react";

import { formatMoney } from "@/lib/format";
import type { Itinerary } from "@/lib/types";

export type StopFilter = "any" | "0" | "1" | "2plus";
export type WindowKey = "00-06" | "06-12" | "12-18" | "18-24";
export type WindowFilter = "any" | WindowKey;

export type Filters = {
  stops: StopFilter;
  departWindow: WindowFilter;
  arrivalWindow: WindowFilter;
  priceMin: number | null;
  priceMax: number | null;
  airlines: string[];
  refundableOnly: boolean;
  baggageMin: number | null;
  layover: string | null;
  aircraft: string[];
};

export const DEFAULT_FILTERS: Filters = {
  stops: "any",
  departWindow: "any",
  arrivalWindow: "any",
  priceMin: null,
  priceMax: null,
  airlines: [],
  refundableOnly: false,
  baggageMin: null,
  layover: null,
  aircraft: [],
};

export type FacetWindow = { key: WindowKey; count: number };

export type ResultsFacets = {
  price: { min: number; max: number };
  stops: { value: number; count: number }[];
  airlines: { code: string; name: string; count: number; minPrice: number }[];
  departWindows: FacetWindow[];
  arrivalWindows: FacetWindow[];
  refundable: { value: boolean; count: number }[];
  baggage: { kg: number; count: number }[];
  layover: { key: string; count: number }[];
  aircraft: { code: string; count: number }[];
};

export const WINDOW_KEYS: WindowKey[] = ["00-06", "06-12", "12-18", "18-24"];

export const WINDOW_OPTIONS: { key: WindowKey; label: string }[] = [
  { key: "00-06", label: "Before 6am" },
  { key: "06-12", label: "6am – noon" },
  { key: "12-18", label: "Noon – 6pm" },
  { key: "18-24", label: "After 6pm" },
];

export const LAYOVER_OPTIONS: { key: string; label: string }[] = [
  { key: "0-60", label: "Under 1h" },
  { key: "60-120", label: "1–2h" },
  { key: "120+", label: "2h+" },
];

const STOP_OPTIONS: { value: StopFilter; label: string }[] = [
  { value: "any", label: "Any" },
  { value: "0", label: "Non-stop" },
  { value: "1", label: "1 stop" },
  { value: "2plus", label: "2+ stops" },
];

const LEGACY_WINDOW_MAP: Record<string, WindowKey> = {
  early: "00-06",
  morning: "06-12",
  afternoon: "12-18",
  evening: "18-24",
};

export function timeWindowOf(localIso: string): WindowKey {
  const hour = parseInt(localIso.slice(11, 13), 10);
  if (!Number.isFinite(hour)) return "00-06";
  if (hour < 6) return "00-06";
  if (hour < 12) return "06-12";
  if (hour < 18) return "12-18";
  return "18-24";
}

export function layoverMinutesOf(itinerary: Itinerary): number {
  const segments = itinerary.segments ?? [];
  if (segments.length <= 1) return 0;
  return segments.reduce((max, segment) => {
    const minutes = Number.isFinite(segment.layoverMinutes) ? (segment.layoverMinutes as number) : 0;
    return Math.max(max, minutes);
  }, 0);
}

export function layoverKeyOf(minutes: number): string {
  if (minutes <= 60) return "0-60";
  if (minutes <= 120) return "60-120";
  return "120+";
}

export function layoverLabel(key: string): string {
  const known = LAYOVER_OPTIONS.find((option) => option.key === key);
  if (known) return known.label;
  if (key.endsWith("+")) {
    const min = Number(key.slice(0, -1));
    if (Number.isFinite(min)) return `${Math.floor(min / 60)}h+`;
  }
  const [lower, upper] = key.split("-").map(Number);
  if (Number.isFinite(lower) && Number.isFinite(upper)) {
    const lo = lower % 60 === 0 ? `${lower / 60}h` : `${lower}m`;
    const hi = upper % 60 === 0 ? `${upper / 60}h` : `${upper}m`;
    return `${lo}–${hi}`;
  }
  return key;
}

function windowList(list: { key: string; count: number }[] | undefined, fallback: FacetWindow[]): FacetWindow[] {
  const source = list && list.length > 0 ? list : fallback;
  return WINDOW_KEYS.map((key) => ({
    key,
    count: source.find((item) => item.key === key)?.count ?? 0,
  }));
}

/**
 * Baggage filtering is "at least this many kg", so each facet row carries the
 * number of flights whose checked allowance meets or exceeds that threshold.
 */
function cumulativeBaggage(counts: Map<number, number>): { kg: number; count: number }[] {
  const entries = [...counts.entries()]
    .filter(([kg, count]) => Number.isFinite(kg) && kg >= 0 && Number.isFinite(count) && count > 0)
    .sort((a, b) => a[0] - b[0]);
  const result: { kg: number; count: number }[] = new Array(entries.length);
  let running = 0;
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const [kg, count] = entries[index];
    running += count;
    result[index] = { kg, count: running };
  }
  return result;
}

export function deriveFacets(items: Itinerary[]): ResultsFacets {
  const prices = items.map((item) => item.price.amount).filter((amount) => Number.isFinite(amount));
  const stops = new Map<number, number>();
  const airlines = new Map<string, { code: string; name: string; count: number; minPrice: number }>();
  const departWindows: Record<WindowKey, number> = { "00-06": 0, "06-12": 0, "12-18": 0, "18-24": 0 };
  const arrivalWindows: Record<WindowKey, number> = { "00-06": 0, "06-12": 0, "12-18": 0, "18-24": 0 };
  const refundable = { true: 0, false: 0 };
  const baggage = new Map<number, number>();
  const layover: Record<string, number> = { "0-60": 0, "60-120": 0, "120+": 0 };
  const aircraft = new Map<string, number>();

  for (const item of items) {
    stops.set(item.stops, (stops.get(item.stops) ?? 0) + 1);
    const existing = airlines.get(item.airline.code);
    if (existing) {
      existing.count += 1;
      existing.minPrice = Math.min(existing.minPrice, item.price.amount);
    } else {
      airlines.set(item.airline.code, {
        code: item.airline.code,
        name: item.airline.name,
        count: 1,
        minPrice: item.price.amount,
      });
    }
    departWindows[timeWindowOf(item.departure.at)] += 1;
    arrivalWindows[timeWindowOf(item.arrival.at)] += 1;
    refundable[item.refundable ? "true" : "false"] += 1;
    baggage.set(item.baggageKg, (baggage.get(item.baggageKg) ?? 0) + 1);
    // Non-stops have no layover, so they never belong to a layover bucket.
    if (item.stops > 0) {
      const minutes = layoverMinutesOf(item);
      if (minutes > 0) {
        const key = layoverKeyOf(minutes);
        layover[key] = (layover[key] ?? 0) + 1;
      }
    }
    const primary = item.segments?.[0]?.aircraft;
    if (primary) aircraft.set(primary, (aircraft.get(primary) ?? 0) + 1);
  }

  return {
    price: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : { min: 0, max: 0 },
    stops: [...stops.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([value, count]) => ({ value, count })),
    airlines: [...airlines.values()].sort(
      (a, b) => a.minPrice - b.minPrice || a.code.localeCompare(b.code),
    ),
    departWindows: WINDOW_KEYS.map((key) => ({ key, count: departWindows[key] })),
    arrivalWindows: WINDOW_KEYS.map((key) => ({ key, count: arrivalWindows[key] })),
    refundable: [
      { value: true, count: refundable.true },
      { value: false, count: refundable.false },
    ],
    baggage: cumulativeBaggage(baggage),
    layover: Object.entries(layover).map(([key, count]) => ({ key, count })),
    aircraft: [...aircraft.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([code, count]) => ({ code, count })),
  };
}

function totalOf(list: { count: number }[] | undefined): number | null {
  if (!list || list.length === 0) return null;
  let total = 0;
  for (const item of list) {
    if (typeof item.count !== "number" || !Number.isFinite(item.count)) return null;
    total += item.count;
  }
  return total;
}

export function normalizeFacets(
  facets: Partial<ResultsFacets> | null | undefined,
  items: Itinerary[],
): ResultsFacets {
  const derived = deriveFacets(items);
  if (!facets) return derived;
  // Server facets can cover a different item set (for example outbound only
  // on round trips). Use them when their counts agree with the items the UI
  // filters; otherwise fall back to facets derived from those exact items.
  const matchesItems = (list: { count: number }[] | undefined) =>
    items.length > 0 && totalOf(list) === items.length;
  const serverBaggage =
    facets.baggage && facets.baggage.length > 0
      ? cumulativeBaggage(new Map(facets.baggage.map((item) => [item.kg, item.count])))
      : null;
  return {
    price:
      facets.price &&
      Number.isFinite(facets.price.min) &&
      Number.isFinite(facets.price.max) &&
      facets.price.min === derived.price.min &&
      facets.price.max === derived.price.max
        ? facets.price
        : derived.price,
    stops: matchesItems(facets.stops) ? (facets.stops as ResultsFacets["stops"]) : derived.stops,
    airlines: matchesItems(facets.airlines as { count: number }[] | undefined)
      ? (facets.airlines as ResultsFacets["airlines"])
      : derived.airlines,
    departWindows: matchesItems(facets.departWindows)
      ? windowList(facets.departWindows, derived.departWindows)
      : derived.departWindows,
    arrivalWindows: matchesItems(facets.arrivalWindows)
      ? windowList(facets.arrivalWindows, derived.arrivalWindows)
      : derived.arrivalWindows,
    refundable:
      matchesItems(facets.refundable as { count: number }[] | undefined)
        ? (facets.refundable as ResultsFacets["refundable"])
        : derived.refundable,
    baggage: matchesItems(facets.baggage) && serverBaggage ? serverBaggage : derived.baggage,
    // Layover counts always exclude non-stops, which carry no layover.
    layover: derived.layover,
    aircraft:
      matchesItems(facets.aircraft as { count: number }[] | undefined)
        ? (facets.aircraft as ResultsFacets["aircraft"])
        : derived.aircraft,
  };
}

function parseNonNegative(raw: string | null): number | null {
  if (raw === null) return null;
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

function parseWindow(raw: string | null): WindowFilter {
  const value = (raw ?? "").trim();
  return (WINDOW_KEYS as string[]).includes(value) ? (value as WindowKey) : "any";
}

export function parseFilters(params: { get(name: string): string | null }): Filters {
  const stopsRaw = (params.get("stops") ?? "").trim();
  const stops: StopFilter =
    stopsRaw === "0" ? "0" : stopsRaw === "1" ? "1" : stopsRaw === "2" || stopsRaw === "2plus" ? "2plus" : "any";

  const explicitDepart = parseWindow(params.get("departWindow"));
  const legacyWindow = LEGACY_WINDOW_MAP[(params.get("window") ?? "").trim()] ?? null;
  const departWindow: WindowFilter = explicitDepart !== "any" ? explicitDepart : legacyWindow ?? "any";
  const arrivalWindow = parseWindow(params.get("arrivalWindow"));

  const airlines = Array.from(
    new Set(
      (params.get("airlines") ?? "")
        .split(",")
        .map((code) => code.trim().toUpperCase())
        .filter((code) => /^[A-Z0-9]{2}$/.test(code)),
    ),
  ).slice(0, 24);

  const aircraft = Array.from(
    new Set(
      (params.get("aircraft") ?? "")
        .split(",")
        .map((code) => code.trim().toUpperCase())
        .filter((code) => /^[A-Z0-9]{2,8}$/.test(code)),
    ),
  ).slice(0, 24);

  const layoverRaw = (params.get("layover") ?? "").trim();
  const layover = /^\d+(?:\+|-(\d+))?$/.test(layoverRaw) ? layoverRaw : null;

  return {
    stops,
    departWindow,
    arrivalWindow,
    priceMin: parseNonNegative(params.get("priceMin")),
    priceMax: parseNonNegative(params.get("priceMax")),
    airlines,
    refundableOnly: params.get("refundable") === "1" || params.get("refundable") === "true",
    baggageMin: parseNonNegative(params.get("baggageMin")),
    layover,
    aircraft,
  };
}

export function writeFiltersToParams(params: URLSearchParams, filters: Filters): void {
  params.delete("window");
  if (filters.stops === "any") params.delete("stops");
  else params.set("stops", filters.stops === "2plus" ? "2" : filters.stops);
  if (filters.departWindow === "any") params.delete("departWindow");
  else params.set("departWindow", filters.departWindow);
  if (filters.arrivalWindow === "any") params.delete("arrivalWindow");
  else params.set("arrivalWindow", filters.arrivalWindow);
  if (filters.priceMin === null) params.delete("priceMin");
  else params.set("priceMin", String(filters.priceMin));
  if (filters.priceMax === null) params.delete("priceMax");
  else params.set("priceMax", String(filters.priceMax));
  if (filters.airlines.length === 0) params.delete("airlines");
  else params.set("airlines", filters.airlines.join(","));
  if (filters.refundableOnly) params.set("refundable", "1");
  else params.delete("refundable");
  if (filters.baggageMin === null) params.delete("baggageMin");
  else params.set("baggageMin", String(filters.baggageMin));
  if (filters.layover === null) params.delete("layover");
  else params.set("layover", filters.layover);
  if (filters.aircraft.length === 0) params.delete("aircraft");
  else params.set("aircraft", filters.aircraft.join(","));
}

export function activeFilterCount(filters: Filters): number {
  return (
    (filters.stops !== "any" ? 1 : 0) +
    (filters.departWindow !== "any" ? 1 : 0) +
    (filters.arrivalWindow !== "any" ? 1 : 0) +
    (filters.priceMin !== null || filters.priceMax !== null ? 1 : 0) +
    filters.airlines.length +
    (filters.refundableOnly ? 1 : 0) +
    (filters.baggageMin !== null ? 1 : 0) +
    (filters.layover !== null ? 1 : 0) +
    filters.aircraft.length
  );
}

function Pill({
  active,
  children,
  onClick,
  label,
}: {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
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

function parsePriceInput(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

export function FilterPanel({
  filters,
  onChange,
  facets,
  isActive,
  onReset,
  showHeader = true,
}: {
  filters: Filters;
  onChange: (next: Filters) => void;
  facets: ResultsFacets;
  isActive: boolean;
  onReset: () => void;
  showHeader?: boolean;
}) {
  const uid = useId();
  const activeCount = activeFilterCount(filters);
  const update = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  const toggleAirline = (code: string) => {
    const exists = filters.airlines.includes(code);
    update({
      airlines: exists ? filters.airlines.filter((item) => item !== code) : [...filters.airlines, code],
    });
  };
  const toggleAircraft = (code: string) => {
    const exists = filters.aircraft.includes(code);
    update({
      aircraft: exists ? filters.aircraft.filter((item) => item !== code) : [...filters.aircraft, code],
    });
  };

  const stopCount = (value: StopFilter): number | undefined => {
    if (value === "any") return undefined;
    if (value === "2plus") {
      return facets.stops
        .filter((item) => item.value >= 2)
        .reduce((sum, item) => sum + item.count, 0);
    }
    return facets.stops.find((item) => item.value === Number(value))?.count ?? 0;
  };

  const refundableCount = facets.refundable.find((item) => item.value === true)?.count;
  const priceMin = facets.price.min;
  const priceMax = facets.price.max;

  return (
    <div className="rounded-2xl border border-line bg-paper-soft p-5">
      {showHeader && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-extrabold">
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
      )}

      <fieldset className={showHeader ? "mt-4" : ""}>
        <legend className="eyebrow text-ink-soft">Fare per adult</legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${uid}-price-min`} className="mb-1 block text-[11.5px] font-semibold text-ink-soft">
              Minimum (৳)
            </label>
            <input
              id={`${uid}-price-min`}
              name="priceMin"
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              placeholder={priceMin ? String(priceMin) : "0"}
              value={filters.priceMin === null ? "" : String(filters.priceMin)}
              onChange={(event) => update({ priceMin: parsePriceInput(event.target.value) })}
              className="h-11 w-full rounded-xl border border-line-strong bg-paper px-3 text-[13px] tabular-nums text-ink placeholder:text-ink-mute focus:border-marigold-deep focus:ring-2 focus:ring-marigold-deep/35"
            />
          </div>
          <div>
            <label htmlFor={`${uid}-price-max`} className="mb-1 block text-[11.5px] font-semibold text-ink-soft">
              Maximum (৳)
            </label>
            <input
              id={`${uid}-price-max`}
              name="priceMax"
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              placeholder={priceMax ? String(priceMax) : "Any"}
              value={filters.priceMax === null ? "" : String(filters.priceMax)}
              onChange={(event) => update({ priceMax: parsePriceInput(event.target.value) })}
              className="h-11 w-full rounded-xl border border-line-strong bg-paper px-3 text-[13px] tabular-nums text-ink placeholder:text-ink-mute focus:border-marigold-deep focus:ring-2 focus:ring-marigold-deep/35"
            />
          </div>
        </div>
        {priceMin !== priceMax && (
          <p className="mt-1.5 text-[11px] text-ink-soft">
            Search fares run {formatMoney(priceMin, "BDT")}–{formatMoney(priceMax, "BDT")} per adult.
          </p>
        )}
      </fieldset>

      <fieldset className="mt-5">
        <legend className="eyebrow text-ink-soft">Stops</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {STOP_OPTIONS.map((option) => {
            const count = stopCount(option.value);
            return (
              <Pill
                key={option.value}
                active={filters.stops === option.value}
                onClick={() => update({ stops: option.value })}
                label={count !== undefined ? `${option.label}, ${count} flights` : option.label}
              >
                {option.label}
                {count !== undefined && <span className="font-semibold tabular-nums opacity-70">· {count}</span>}
              </Pill>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="eyebrow text-ink-soft">Departure time</legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {WINDOW_OPTIONS.map((option) => {
            const count = facets.departWindows.find((item) => item.key === option.key)?.count ?? 0;
            return (
              <Pill
                key={option.key}
                active={filters.departWindow === option.key}
                onClick={() =>
                  update({ departWindow: filters.departWindow === option.key ? "any" : option.key })
                }
                label={`Departure ${option.label}, ${count} flights`}
              >
                {option.label}
                <span className="font-semibold tabular-nums opacity-70">· {count}</span>
              </Pill>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="eyebrow text-ink-soft">Arrival time</legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {WINDOW_OPTIONS.map((option) => {
            const count = facets.arrivalWindows.find((item) => item.key === option.key)?.count ?? 0;
            return (
              <Pill
                key={option.key}
                active={filters.arrivalWindow === option.key}
                onClick={() =>
                  update({ arrivalWindow: filters.arrivalWindow === option.key ? "any" : option.key })
                }
                label={`Arrival ${option.label}, ${count} flights`}
              >
                {option.label}
                <span className="font-semibold tabular-nums opacity-70">· {count}</span>
              </Pill>
            );
          })}
        </div>
      </fieldset>

      {facets.airlines.length > 0 && (
        <fieldset className="mt-5">
          <legend className="eyebrow text-ink-soft">Airlines</legend>
          <div className="mt-2 max-h-60 space-y-0.5 overflow-auto pr-1">
            {facets.airlines.map((airline) => (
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
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-ink-soft">{airline.name}</span>
                  <span className="block text-[11px] text-ink-mute">
                    from {formatMoney(airline.minPrice, "BDT")}
                  </span>
                </span>
                <span className="text-[11.5px] font-medium tabular-nums text-ink-soft">{airline.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {facets.baggage.length > 0 && (
        <fieldset className="mt-5">
          <legend className="eyebrow text-ink-soft">Checked baggage</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {facets.baggage.map((option) => (
              <Pill
                key={option.kg}
                active={filters.baggageMin === option.kg}
                onClick={() =>
                  update({ baggageMin: filters.baggageMin === option.kg ? null : option.kg })
                }
                label={`At least ${option.kg} kg checked baggage, ${option.count} flights`}
              >
                At least {option.kg} kg
                <span className="font-semibold tabular-nums opacity-70">· {option.count}</span>
              </Pill>
            ))}
          </div>
        </fieldset>
      )}

      {facets.layover.some((option) => option.count > 0) && (
        <fieldset className="mt-5">
          <legend className="eyebrow text-ink-soft">Layover (connecting flights)</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {facets.layover
              .filter((option) => option.count > 0)
              .map((option) => (
                <Pill
                  key={option.key}
                  active={filters.layover === option.key}
                  onClick={() => update({ layover: filters.layover === option.key ? null : option.key })}
                  label={`Layover ${layoverLabel(option.key)}, ${option.count} flights`}
                >
                  {layoverLabel(option.key)}
                  <span className="font-semibold tabular-nums opacity-70">· {option.count}</span>
                </Pill>
              ))}
          </div>
        </fieldset>
      )}

      {facets.aircraft.length > 0 && (
        <fieldset className="mt-5">
          <legend className="eyebrow text-ink-soft">Aircraft (first segment)</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {facets.aircraft.map((option) => (
              <Pill
                key={option.code}
                active={filters.aircraft.includes(option.code)}
                onClick={() => toggleAircraft(option.code)}
                label={`Aircraft ${option.code}, ${option.count} flights`}
              >
                {option.code}
                <span className="font-semibold tabular-nums opacity-70">· {option.count}</span>
              </Pill>
            ))}
          </div>
        </fieldset>
      )}

      <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-2.5 border-t border-line pt-4 text-[13px] font-semibold text-ink-soft">
        <input
          type="checkbox"
          name="refundable"
          checked={filters.refundableOnly}
          onChange={(event) => update({ refundableOnly: event.target.checked })}
          className="h-5 w-5 shrink-0 accent-ink"
        />
        Refundable fares only
        {refundableCount !== undefined && (
          <span className="ml-auto text-[11.5px] font-medium tabular-nums text-ink-soft">
            {refundableCount}
          </span>
        )}
      </label>

      {!showHeader && isActive && (
        <button
          type="button"
          onClick={onReset}
          className="mt-4 inline-flex min-h-11 items-center text-[12.5px] font-bold text-clay underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Reset all {activeCount} {activeCount === 1 ? "filter" : "filters"}
        </button>
      )}
    </div>
  );
}
