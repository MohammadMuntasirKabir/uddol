"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { ArrowRightIcon } from "@/components/icons";
import { SearchWidget } from "@/components/search/search-widget";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { apiFetch, type ApiResult } from "@/lib/api";
import {
  formatDateWithWeekday,
  formatMoney,
  pluralize,
  timeOf,
} from "@/lib/format";
import {
  CABIN_OPTIONS,
  parseSearchQuery,
  toApiQuery,
  validateSearchQuery,
} from "@/lib/search-query";
import { readSelection, saveSelection } from "@/lib/selection";
import type { Airline, Itinerary, SearchQuery, SearchResultsData } from "@/lib/types";

import {
  DEFAULT_FILTERS,
  FilterPanel,
  WINDOW_LABELS,
  activeFilterCount,
  type Filters,
  type StopFilter,
  type WindowFilter,
} from "./filter-panel";
import { FlightCard, FlightCardSkeleton } from "./flight-card";

export type ResultsError = {
  kind: "validation" | "api" | "network";
  message: string;
  messages?: string[];
  status?: number;
  retryable: boolean;
  requestId?: string;
};

export type FlightResultsProps = {
  initialQuery: SearchQuery | null;
  initialData: SearchResultsData | null;
  initialError: ResultsError | null;
  initialToday: string;
};

type SortKey = "cheapest" | "fastest" | "best";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "cheapest", label: "Cheapest" },
  { key: "fastest", label: "Fastest" },
  { key: "best", label: "Best value" },
];

const SEARCH_KEYS = [
  "from",
  "to",
  "depart",
  "return",
  "tripType",
  "adults",
  "children",
  "infants",
  "cabin",
];

const EMPTY_ITINERARIES: Itinerary[] = [];

type ParamReader = { get(name: string): string | null };

function hasSearchIntent(params: ParamReader): boolean {
  return SEARCH_KEYS.some((key) => params.get(key) !== null);
}

function parseFilters(params: ParamReader): Filters {
  const stopsRaw = params.get("stops");
  const stops: StopFilter = stopsRaw === "0" || stopsRaw === "1" ? stopsRaw : "any";
  const windowRaw = params.get("window");
  const windowFilter = WINDOW_LABELS.find((option) => option.value === windowRaw)?.value ?? "any";
  const airlines = Array.from(
    new Set(
      (params.get("airlines") ?? "")
        .split(",")
        .map((code) => code.trim().toUpperCase())
        .filter((code) => /^[A-Z0-9]{2}$/.test(code)),
    ),
  ).slice(0, 24);
  return {
    stops,
    window: windowFilter,
    airlines,
    refundableOnly: params.get("refundable") === "1",
  };
}

function parseSort(params: ParamReader): SortKey {
  const value = params.get("sort");
  return value === "fastest" || value === "best" ? value : "cheapest";
}

function isResultsData(value: unknown): value is SearchResultsData {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.itineraries) || !Array.isArray(record.return_itineraries)) return false;
  return Boolean(record.query && typeof record.query === "object");
}

function errorFromResult(res: ApiResult<SearchResultsData>): ResultsError {
  const status = res.httpStatus || res.status_code || 0;
  const retryable =
    res.networkError || res.status_code === 504 || res.httpStatus >= 500 || res.httpStatus === 429;
  return {
    kind: res.networkError || res.httpStatus === 0 ? "network" : "api",
    message: res.message || "We couldn't load flights just now. Please try again.",
    status,
    retryable,
    ...(typeof res.request_id === "string" ? { requestId: res.request_id } : {}),
  };
}

function windowOf(itinerary: Itinerary): WindowFilter {
  const hour = parseInt(itinerary.departure.at.slice(11, 13), 10);
  if (hour < 6) return "early";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function passes(itinerary: Itinerary, filters: Filters): boolean {
  if (filters.stops !== "any" && itinerary.stops !== Number(filters.stops)) return false;
  if (filters.window !== "any" && windowOf(itinerary) !== filters.window) return false;
  if (filters.airlines.length > 0 && !filters.airlines.includes(itinerary.airline.code)) return false;
  if (filters.refundableOnly && !itinerary.refundable) return false;
  return true;
}

function score(itinerary: Itinerary): number {
  return itinerary.price.amount + itinerary.durationMinutes * 55 + itinerary.stops * 1200;
}

function sortItems(items: Itinerary[], sort: SortKey): Itinerary[] {
  return [...items].sort((a, b) => {
    if (sort === "fastest") {
      return a.durationMinutes - b.durationMinutes || a.price.amount - b.price.amount;
    }
    if (sort === "best") {
      return score(a) - score(b);
    }
    return a.price.amount - b.price.amount;
  });
}

function flightLabelOf(itinerary: Itinerary): string {
  return itinerary.flightNumber.toUpperCase().startsWith(itinerary.airline.code.toUpperCase())
    ? itinerary.flightNumber
    : `${itinerary.airline.code} ${itinerary.flightNumber}`;
}

type FetchEntry = {
  key: string;
  reload: number;
  state:
    | { kind: "success"; data: SearchResultsData }
    | { kind: "error"; error: ResultsError };
};

function initialEntry(
  initialQuery: SearchQuery | null,
  initialData: SearchResultsData | null,
  initialError: ResultsError | null,
): FetchEntry | null {
  if (!initialQuery) return null;
  const key = toApiQuery(initialQuery);
  if (!key) return null;
  if (initialData) return { key, reload: 0, state: { kind: "success", data: initialData } };
  if (initialError) return { key, reload: 0, state: { kind: "error", error: initialError } };
  return null;
}

type ViewState =
  | { kind: "empty" }
  | { kind: "invalid"; messages: string[] }
  | { kind: "loading" }
  | { kind: "success"; data: SearchResultsData }
  | { kind: "error"; error: ResultsError };

export function FlightResults({
  initialQuery,
  initialData,
  initialError,
  initialToday,
}: FlightResultsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rawQuery = useMemo(() => new URLSearchParams(searchParams.toString()), [searchParams]);
  const parsed = useMemo(() => parseSearchQuery(rawQuery), [rawQuery]);
  const hasQuery = useMemo(() => hasSearchIntent(rawQuery), [rawQuery]);
  const validationErrors = useMemo(
    () => (hasQuery ? validateSearchQuery(parsed, initialToday) : []),
    [hasQuery, parsed, initialToday],
  );
  const apiQuery = useMemo(
    () => (hasQuery && validationErrors.length === 0 ? toApiQuery(parsed) : ""),
    [hasQuery, validationErrors.length, parsed],
  );

  const [entry, setEntry] = useState<FetchEntry | null>(() =>
    initialEntry(initialQuery, initialData, initialError),
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!apiQuery) return;
    if (entry && entry.key === apiQuery && entry.reload === reloadKey) return;
    let cancelled = false;
    const controller = new AbortController();
    apiFetch<SearchResultsData>(`/api/flights/search?${apiQuery}`, {
      timeoutMs: 12_000,
      signal: controller.signal,
    }).then((res) => {
      if (cancelled) return;
      if (res.status && isResultsData(res.data)) {
        setEntry({
          key: apiQuery,
          reload: reloadKey,
          state: { kind: "success", data: res.data },
        });
        return;
      }
      const error: ResultsError = res.status
        ? {
            kind: "api",
            message: "The server sent an unexpected response. Please try again.",
            status: res.httpStatus,
            retryable: false,
          }
        : errorFromResult(res);
      setEntry({ key: apiQuery, reload: reloadKey, state: { kind: "error", error } });
    });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [apiQuery, entry, reloadKey]);

  const urlKey = searchParams.toString();
  const urlFilters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const urlSort = useMemo(() => parseSort(searchParams), [searchParams]);
  const [localView, setLocalView] = useState<{ key: string; filters: Filters; sort: SortKey }>(
    () => ({ key: urlKey, filters: urlFilters, sort: urlSort }),
  );
  const activeFilters = localView.key === urlKey ? localView.filters : urlFilters;
  const activeSort = localView.key === urlKey ? localView.sort : urlSort;

  const writeViewToUrl = (nextFilters: Filters, nextSort: SortKey) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextSort === "cheapest") params.delete("sort");
    else params.set("sort", nextSort);
    if (nextFilters.stops === "any") params.delete("stops");
    else params.set("stops", nextFilters.stops);
    if (nextFilters.window === "any") params.delete("window");
    else params.set("window", nextFilters.window);
    if (nextFilters.airlines.length === 0) params.delete("airlines");
    else params.set("airlines", nextFilters.airlines.join(","));
    if (nextFilters.refundableOnly) params.set("refundable", "1");
    else params.delete("refundable");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const setFilters = (next: Filters) => {
    setLocalView({ key: urlKey, filters: next, sort: activeSort });
    writeViewToUrl(next, activeSort);
  };

  const setSort = (next: SortKey) => {
    setLocalView({ key: urlKey, filters: activeFilters, sort: next });
    writeViewToUrl(activeFilters, next);
  };

  const resetFilters = () => {
    setLocalView({ key: urlKey, filters: DEFAULT_FILTERS, sort: activeSort });
    writeViewToUrl(DEFAULT_FILTERS, activeSort);
  };

  const currentEntry =
    entry && entry.key === apiQuery && entry.reload === reloadKey ? entry.state : null;

  let state: ViewState;
  if (!hasQuery) {
    state = { kind: "empty" };
  } else if (validationErrors.length > 0) {
    state = { kind: "invalid", messages: validationErrors };
  } else if (currentEntry?.kind === "success") {
    state = { kind: "success", data: currentEntry.data };
  } else if (currentEntry?.kind === "error") {
    if (currentEntry.error.kind === "validation") {
      state = {
        kind: "invalid",
        messages: currentEntry.error.messages?.length
          ? currentEntry.error.messages
          : [currentEntry.error.message],
      };
    } else {
      state = { kind: "error", error: currentEntry.error };
    }
  } else if (!apiQuery) {
    state = { kind: "invalid", messages: ["Check your search details and try again."] };
  } else {
    state = { kind: "loading" };
  }

  const data = state.kind === "success" ? state.data : null;
  const itineraries = data?.itineraries ?? EMPTY_ITINERARIES;
  const returns = data?.return_itineraries ?? EMPTY_ITINERARIES;
  const isRoundTrip = parsed.tripType === "round_trip";
  const roundTripUnavailable = Boolean(data) && isRoundTrip && returns.length === 0;

  const airlineMap = new Map<string, Airline & { count: number }>();
  for (const item of [...itineraries, ...returns]) {
    const existing = airlineMap.get(item.airline.code);
    if (existing) existing.count += 1;
    else airlineMap.set(item.airline.code, { ...item.airline, count: 1 });
  }
  const airlineOptions = [...airlineMap.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );

  const filteredOutbound = sortItems(
    itineraries.filter((item) => passes(item, activeFilters)),
    activeSort,
  );
  const filteredReturn = sortItems(
    returns.filter((item) => passes(item, activeFilters)),
    activeSort,
  );

  const [showEditor, setShowEditor] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersPanelRef = useRef<HTMLElement | null>(null);
  const filtersTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!filtersOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFiltersOpen(false);
        filtersTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => filtersPanelRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filtersOpen]);

  const closeFilters = () => {
    setFiltersOpen(false);
    filtersTriggerRef.current?.focus();
  };

  const [selState, setSelState] = useState<{
    key: string;
    outbound: Itinerary | null;
    returning: Itinerary | null;
  }>({ key: "", outbound: null, returning: null });
  const selection =
    selState.key === apiQuery
      ? selState
      : { key: apiQuery, outbound: null, returning: null };

  useEffect(() => {
    if (!data || !apiQuery || !isRoundTrip) return;
    if (selState.key === apiQuery && (selState.outbound || selState.returning)) return;
    const stored = readSelection();
    if (!stored || !stored.returning) return;
    if (toApiQuery(stored.query) !== apiQuery) return;
    const outbound = data.itineraries.find((item) => item.id === stored.outbound.id) ?? null;
    const returning =
      data.return_itineraries.find((item) => item.id === stored.returning?.id) ?? null;
    if (outbound && returning) {
      const timer = window.setTimeout(() => {
        setSelState((previous) =>
          previous.key === apiQuery && (previous.outbound || previous.returning)
            ? previous
            : { key: apiQuery, outbound, returning },
        );
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [apiQuery, data, isRoundTrip, selState.key, selState.outbound, selState.returning]);

  const paxParts = [
    parsed.adults > 0 && `${parsed.adults} ${pluralize(parsed.adults, "adult")}`,
    parsed.children > 0 && `${parsed.children} ${pluralize(parsed.children, "child", "children")}`,
    parsed.infants > 0 && `${parsed.infants} ${pluralize(parsed.infants, "infant")}`,
  ].filter(Boolean) as string[];
  const paxCount = parsed.adults + parsed.children + parsed.infants;
  const paxNote = paxCount === 1 ? "per traveller" : `total for ${paxParts.join(", ")}`;
  const cabinLabel = CABIN_OPTIONS.find((c) => c.value === parsed.cabin)?.label ?? "Economy";
  const tripLabel =
    parsed.tripType === "round_trip"
      ? "Round trip"
      : parsed.tripType === "multi_city"
        ? "Multi city"
        : "One way";

  const fromCity = itineraries[0]?.departure.city ?? returns[0]?.arrival.city ?? parsed.from;
  const toCity = itineraries[0]?.arrival.city ?? returns[0]?.departure.city ?? parsed.to;

  const selectLeg = (leg: "outbound" | "return", itinerary: Itinerary) => {
    if (!isRoundTrip) {
      saveSelection({ query: parsed, outbound: itinerary, returning: null });
      router.push("/flights/book");
      return;
    }
    setSelState({
      key: apiQuery,
      outbound: leg === "outbound" ? itinerary : selection.outbound,
      returning: leg === "return" ? itinerary : selection.returning,
    });
  };

  const continueRoundTrip = () => {
    if (!selection.outbound || !selection.returning) return;
    saveSelection({ query: parsed, outbound: selection.outbound, returning: selection.returning });
    router.push("/flights/book");
  };

  const totalSelected =
    (selection.outbound?.totalPrice.amount ?? 0) + (selection.returning?.totalPrice.amount ?? 0);
  const selectedCurrency =
    selection.outbound?.totalPrice.currency ?? selection.returning?.totalPrice.currency ?? "BDT";
  const bothSelected = Boolean(selection.outbound && selection.returning);

  const activeFilterTotal = activeFilterCount(activeFilters);
  const filtersActive = activeFilterTotal > 0;
  const visibleCount = filteredOutbound.length + (isRoundTrip ? filteredReturn.length : 0);
  const totalCount = itineraries.length + (isRoundTrip ? returns.length : 0);
  const sortLabel = SORTS.find((option) => option.key === activeSort)?.label ?? "Cheapest";

  if (state.kind === "empty") {
    return (
      <div className="wrap min-h-[calc(100svh-70px)] pt-7 pb-16 md:pt-9">
        <p className="eyebrow text-clay">Flight search</p>
        <h1 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.2rem)] leading-[1.05] tracking-[-0.01em]">
          Start a flight search
        </h1>
        <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-ink-soft">
          Choose your airports and dates to see sample fares for the route.
        </p>
        <div className="mt-6 max-w-5xl">
          <SearchWidget showPopular={false} />
        </div>
      </div>
    );
  }

  if (state.kind === "invalid") {
    const safeTripType =
      parsed.tripType === "round_trip" || parsed.tripType === "multi_city"
        ? parsed.tripType
        : "one_way";
    const widgetInitial: Partial<SearchQuery> = {
      tripType: safeTripType,
      from: parsed.from,
      to: parsed.to,
      depart: parsed.depart,
      returnDate: parsed.returnDate,
      adults: Number.isInteger(parsed.adults) && parsed.adults >= 1 && parsed.adults <= 9 ? parsed.adults : 1,
      children: Number.isInteger(parsed.children) && parsed.children >= 0 && parsed.children <= 8 ? parsed.children : 0,
      infants: Number.isInteger(parsed.infants) && parsed.infants >= 0 && parsed.infants <= 4 ? parsed.infants : 0,
      cabin: CABIN_OPTIONS.some((option) => option.value === parsed.cabin) ? parsed.cabin : "economy",
    };
    return (
      <div className="wrap min-h-[calc(100svh-70px)] pt-7 pb-16 md:pt-9">
        <p className="eyebrow text-clay">Flight search</p>
        <h1 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.2rem)] leading-[1.05] tracking-[-0.01em]">
          Search flights
        </h1>
        <div role="alert" className="mt-5 rounded-2xl border border-clay/40 bg-paper-soft p-5">
          <h2 className="font-display text-[24px] leading-tight">Let&apos;s fix that search.</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-ink-soft">
            {state.messages.map((message, index) => (
              <li key={`${message}-${index}`}>{message}</li>
            ))}
          </ul>
        </div>
        <div className="mt-6 max-w-5xl">
          <SearchWidget initial={widgetInitial} showPopular={false} />
        </div>
        <p className="mt-4">
          <Link href="/" className="text-[13px] font-bold text-ink-soft underline underline-offset-4 hover:text-ink">
            Back to home
          </Link>
        </p>
      </div>
    );
  }

  const filterPanel = (
    <FilterPanel
      filters={activeFilters}
      onChange={setFilters}
      airlines={airlineOptions}
      isActive={filtersActive}
      onReset={resetFilters}
    />
  );

  return (
    <div className={`wrap pt-7 pb-16 md:pt-9 ${data && isRoundTrip ? "pb-44" : ""}`}>
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-paper-soft p-4 md:flex-row md:items-center md:justify-between md:p-5">
        <div className="min-w-0">
          <p className="eyebrow text-clay">Flight search</p>
          <h1 className="mt-1.5 font-display text-[27px] leading-tight tracking-[-0.01em] md:text-[33px]">
            {fromCity} <span className="text-ink-soft">→</span> {toCity}
          </h1>
          <p className="mt-1 text-[13px] text-ink-soft">
            {tripLabel} · {parsed.depart ? formatDateWithWeekday(parsed.depart) : "—"}
            {isRoundTrip && parsed.returnDate
              ? ` – ${formatDateWithWeekday(parsed.returnDate)}`
              : ""}{" "}
            · {paxCount} {pluralize(paxCount, "traveller")} · {cabinLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowEditor((value) => !value)}
          aria-expanded={showEditor}
          aria-controls="search-editor"
          className={`${secondaryButtonClass} shrink-0`}
        >
          {showEditor ? "Close search" : "Edit search"}
        </button>
      </div>

      {showEditor && (
        <div id="search-editor" className="mt-5">
          <SearchWidget initial={parsed} showPopular={false} />
        </div>
      )}

      {data?.sampleData && (
        <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-line-strong bg-marigold-soft/60 p-3.5 text-[13px] leading-relaxed text-ink">
          <span className="mt-0.5 inline-flex h-5 shrink-0 items-center rounded-full border border-ink/30 px-2 text-[10px] font-extrabold tracking-wide uppercase">
            Sample
          </span>
          <p>
            <span className="font-extrabold">Sample fares.</span> Prices are illustrative preview
            inventory — not bookable and not charged.
          </p>
        </div>
      )}

      {state.kind === "error" && (
        <div role="alert" className="mt-5 rounded-2xl border border-clay/40 bg-paper-soft p-6">
          <h2 className="font-display text-2xl">
            {state.error.status === 422 ? "Check the search details." : "We couldn't load flights just now."}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{state.error.message}</p>
          {state.error.requestId && (
            <p className="mt-2 text-[11.5px] text-ink-soft">Reference: {state.error.requestId}</p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {state.error.retryable && (
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className={primaryButtonClass}
              >
                Try again
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowEditor(true)}
              className={state.error.retryable ? secondaryButtonClass : primaryButtonClass}
            >
              Edit search
            </button>
            <Link href="/" className={secondaryButtonClass}>
              Start over
            </Link>
          </div>
        </div>
      )}

      {state.kind === "loading" && (
        <div className="mt-5">
          <p
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="text-[12.5px] font-semibold text-ink-soft"
          >
            Searching flights…
          </p>
          <div className="mt-3 space-y-3" aria-busy="true">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index) => (
              <FlightCardSkeleton key={index} />
            ))}
          </div>
        </div>
      )}

      {state.kind === "success" && data && (
        <>
          <div className="mt-8 grid gap-7 lg:grid-cols-[270px_minmax(0,1fr)]">
            {filtersOpen && (
              <button
                type="button"
                aria-label="Close filters"
                tabIndex={-1}
                onClick={closeFilters}
                className="fixed inset-0 z-40 cursor-default bg-ink/45 lg:hidden"
              />
            )}
            <aside
              id="filters-panel"
              ref={filtersPanelRef}
              tabIndex={-1}
              aria-label="Filters"
              className={
                filtersOpen
                  ? "fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-paper-soft p-4 shadow-[0_-8px_30px_rgba(20,32,25,0.22)] focus:outline-none lg:static lg:z-auto lg:max-h-none lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
                  : "hidden lg:block"
              }
            >
              <div className="lg:sticky lg:top-24">
                {filterPanel}
                <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 border-t border-line bg-paper-soft px-4 py-3 lg:hidden">
                  <button type="button" onClick={closeFilters} className={`${primaryButtonClass} w-full`}>
                    Show {visibleCount} {pluralize(visibleCount, "flight")}
                  </button>
                </div>
              </div>
            </aside>

            <div className="min-w-0">
              <div className="sticky top-[70px] z-20 -mx-5 mt-4 flex items-center gap-2 overflow-x-auto border-y border-line bg-paper/95 px-5 py-2 backdrop-blur md:-mx-8 md:px-8 lg:static lg:mx-0 lg:mt-5 lg:justify-between lg:overflow-visible lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
                <button
                  ref={filtersTriggerRef}
                  type="button"
                  aria-expanded={filtersOpen}
                  aria-controls="filters-panel"
                  onClick={() => setFiltersOpen(true)}
                  className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 text-[12.5px] font-bold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:hidden"
                >
                  Filters
                  {activeFilterTotal > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-[11px] font-bold text-paper">
                      {activeFilterTotal}
                    </span>
                  )}
                </button>

                <div
                  role="group"
                  aria-label="Sort results"
                  className="inline-flex shrink-0 rounded-full border border-line bg-paper-soft p-1"
                >
                  {SORTS.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={activeSort === option.key}
                      onClick={() => setSort(option.key)}
                      className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:h-9 ${
                        activeSort === option.key
                          ? "bg-paper text-ink ring-1 ring-ink"
                          : "text-ink-soft hover:text-ink"
                      }`}
                    >
                      {activeSort === option.key && (
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-marigold" />
                      )}
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <p
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="mt-3 text-[12.5px] font-medium text-ink-soft"
              >
                Showing {visibleCount} of {totalCount} {pluralize(totalCount, "flight")} · Sorted by{" "}
                {sortLabel}
                {activeFilterTotal > 0
                  ? ` · ${activeFilterTotal} ${pluralize(activeFilterTotal, "filter")}`
                  : ""}
              </p>

              <div className="mt-4 space-y-10">
                {roundTripUnavailable && (
                  <div role="alert" className="rounded-2xl border border-clay/40 bg-paper-soft p-5">
                    <h2 className="font-display text-[24px] leading-tight">
                      No return flights for this date.
                    </h2>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                      This round trip can&apos;t be completed without a return leg. Pick another
                      return date to see return flights.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowEditor(true)}
                      className={`${secondaryButtonClass} mt-4`}
                    >
                      Edit search
                    </button>
                  </div>
                )}

                <LegSection
                  heading={isRoundTrip ? "Outbound" : "Departing flights"}
                  dateText={formatDateWithWeekday(parsed.depart)}
                  routeText={`${fromCity} → ${toCity}`}
                  items={filteredOutbound}
                  total={itineraries.length}
                  isRoundTrip={isRoundTrip}
                  selectedId={selection.outbound?.id}
                  paxNote={paxNote}
                  onSelect={(itinerary) => selectLeg("outbound", itinerary)}
                  onResetFilters={resetFilters}
                  filtersActive={filtersActive}
                  onEditSearch={() => setShowEditor(true)}
                  emptyTitle={
                    filtersActive && itineraries.length > 0
                      ? "No flights match these filters."
                      : "No flights found for this route and date."
                  }
                  emptyHint={
                    filtersActive && itineraries.length > 0
                      ? "Loosen a filter or two and the fares will reappear."
                      : "Try a different date or route."
                  }
                  sample={Boolean(data.sampleData)}
                />

                {isRoundTrip && (
                  <LegSection
                    heading="Returning flights"
                    dateText={formatDateWithWeekday(
                      data.query.return ?? parsed.returnDate ?? parsed.depart,
                    )}
                    routeText={`${toCity} → ${fromCity}`}
                    items={filteredReturn}
                    total={returns.length}
                    isRoundTrip={isRoundTrip}
                    selectedId={selection.returning?.id}
                    paxNote={paxNote}
                    onSelect={(itinerary) => selectLeg("return", itinerary)}
                    onResetFilters={resetFilters}
                    filtersActive={filtersActive}
                    onEditSearch={() => setShowEditor(true)}
                    allowEditSearch={!roundTripUnavailable}
                    emptyTitle={
                      roundTripUnavailable
                        ? "No return flights found for this date."
                        : filtersActive && returns.length > 0
                          ? "No flights match these filters."
                          : "No flights found for this route and date."
                    }
                    emptyHint={
                      roundTripUnavailable
                        ? "Pick another return date to complete this round trip."
                        : filtersActive && returns.length > 0
                          ? "Loosen a filter or two and the fares will reappear."
                          : "Try a different date or route."
                    }
                    sample={Boolean(data.sampleData)}
                  />
                )}
              </div>
            </div>
          </div>

          {isRoundTrip && (
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper-soft/95 backdrop-blur">
              <div className="wrap flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="status"
                  aria-live="polite"
                  className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[12.5px]"
                >
                  <span className="text-ink-soft">
                    <span className="font-extrabold text-ink">Outbound</span>{" "}
                    {selection.outbound
                      ? `${flightLabelOf(selection.outbound)} · ${timeOf(selection.outbound.departure.at)}`
                      : "pick a flight"}
                  </span>
                  <span className="text-ink-soft">
                    <span className="font-extrabold text-ink">Return</span>{" "}
                    {selection.returning
                      ? `${flightLabelOf(selection.returning)} · ${timeOf(selection.returning.departure.at)}`
                      : "pick a flight"}
                  </span>
                  <span className="sr-only">
                    {bothSelected
                      ? "Continue is enabled."
                      : roundTripUnavailable
                        ? "Continue stays disabled without a return flight."
                        : "Select both flights to continue."}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <p className="font-display text-[24px] leading-none">
                    {bothSelected ? formatMoney(totalSelected, selectedCurrency) : "—"}
                  </p>
                  <button
                    type="button"
                    disabled={!bothSelected}
                    onClick={continueRoundTrip}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-ink px-6 text-[13.5px] font-bold text-paper transition hover:bg-marigold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Continue
                    <ArrowRightIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function LegSection({
  heading,
  dateText,
  routeText,
  items,
  total,
  isRoundTrip,
  selectedId,
  paxNote,
  onSelect,
  onResetFilters,
  filtersActive,
  onEditSearch,
  allowEditSearch = true,
  emptyTitle,
  emptyHint,
  sample,
}: {
  heading: string;
  dateText: string;
  routeText: string;
  items: Itinerary[];
  total: number;
  isRoundTrip: boolean;
  selectedId?: string;
  paxNote: string;
  onSelect: (itinerary: Itinerary) => void;
  onResetFilters: () => void;
  filtersActive: boolean;
  onEditSearch: () => void;
  allowEditSearch?: boolean;
  emptyTitle: string;
  emptyHint: string;
  sample: boolean;
}) {
  return (
    <section aria-label={heading}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-[26px] leading-none tracking-[-0.01em]">
          {heading}
          <span className="ml-3 font-sans text-[14px] font-semibold text-ink-soft">{routeText}</span>
        </h2>
        <p className="text-[12.5px] font-medium text-ink-soft">{dateText}</p>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-paper-soft p-6 text-center">
          <p className="text-[14px] font-bold">{emptyTitle}</p>
          <p className="mt-1 text-[13px] text-ink-soft">{emptyHint}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {filtersActive && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[13px] font-bold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Reset filters
              </button>
            )}
            {total === 0 && allowEditSearch && (
              <button
                type="button"
                onClick={onEditSearch}
                className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[13px] font-bold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Edit search
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((itinerary) => (
            <FlightCard
              key={itinerary.id}
              itinerary={itinerary}
              selected={isRoundTrip ? selectedId === itinerary.id : false}
              onSelect={onSelect}
              ctaLabel="Select"
              paxNote={paxNote}
              sample={sample}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function ResultsLoading() {
  return (
    <div className="wrap min-h-[calc(100svh-70px)] pt-9 pb-16" aria-busy="true">
      <p
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="text-[13px] font-semibold text-ink-soft"
      >
        Searching flights…
      </p>
      <div aria-hidden="true">
        <div className="skeleton mt-3 h-28 rounded-2xl" />
        <div className="mt-8 grid gap-7 lg:grid-cols-[270px_minmax(0,1fr)]">
          <div className="skeleton hidden h-96 rounded-2xl lg:block" />
          <div className="space-y-3">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((index) => (
              <FlightCardSkeleton key={index} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
