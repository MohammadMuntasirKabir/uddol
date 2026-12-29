"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { ArrowRightIcon } from "@/components/icons";
import { SearchWidget } from "@/components/search/search-widget";
import { secondaryButtonClass } from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import {
  addDays,
  formatBDT,
  formatDateWithWeekday,
  pluralize,
  timeOf,
  todayISO,
} from "@/lib/format";
import { CABIN_OPTIONS, parseSearchQuery, toApiQuery } from "@/lib/search-query";
import { saveSelection } from "@/lib/selection";
import type { Airline, Itinerary, SearchQuery, SearchResultsData } from "@/lib/types";

import { DEFAULT_FILTERS, FilterPanel, type Filters, type WindowFilter } from "./filter-panel";
import { FlightCard, FlightCardSkeleton } from "./flight-card";

type SortKey = "cheapest" | "fastest" | "best";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "cheapest", label: "Cheapest" },
  { key: "fastest", label: "Fastest" },
  { key: "best", label: "Best value" },
];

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

function filtersActive(filters: Filters): boolean {
  return (
    filters.stops !== "any" ||
    filters.window !== "any" ||
    filters.airlines.length > 0 ||
    filters.refundableOnly
  );
}

export function FlightResults() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawQuery = useMemo(() => new URLSearchParams(searchParams.toString()), [searchParams]);
  const parsed = useMemo(() => parseSearchQuery(rawQuery), [rawQuery]);

  const [today, setToday] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setToday(todayISO()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const query: SearchQuery = useMemo(() => {
    const depart = parsed.depart || (today ? addDays(today, 14) : "");
    const returnDate =
      parsed.returnDate ||
      (parsed.tripType === "round_trip" && today ? addDays(depart || addDays(today, 14), 5) : "");
    return { ...parsed, depart, returnDate };
  }, [parsed, today]);

  const apiQuery = useMemo(() => (query.depart ? toApiQuery(query) : ""), [query]);

  const [state, setState] = useState<{
    loading: boolean;
    data: SearchResultsData | null;
    error: string | null;
  }>({ loading: true, data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!apiQuery) return;
    if (!query.from || !query.to) {
      const timer = window.setTimeout(
        () =>
          setState({
            loading: false,
            data: null,
            error: "Choose a departure and destination airport to search.",
          }),
        0,
      );
      return () => window.clearTimeout(timer);
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setState({ loading: true, data: null, error: null });
      apiFetch<SearchResultsData>(`/api/flights/search?${apiQuery}`).then((res) => {
        if (cancelled) return;
        if (res.status && res.data) {
          setState({ loading: false, data: res.data, error: null });
        } else {
          setState({
            loading: false,
            data: null,
            error: res.message || "We could not load flights for this search.",
          });
        }
      });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [apiQuery, query.from, query.to, reloadKey]);

  const [filterState, setFilterState] = useState<{ key: string; filters: Filters }>({
    key: apiQuery,
    filters: DEFAULT_FILTERS,
  });
  const filters = filterState.key === apiQuery ? filterState.filters : DEFAULT_FILTERS;
  const setFilters = (next: Filters) => setFilterState({ key: apiQuery, filters: next });

  const [sort, setSort] = useState<SortKey>("cheapest");
  const [showEditor, setShowEditor] = useState(false);
  const [selState, setSelState] = useState<{
    key: string;
    outbound: Itinerary | null;
    returning: Itinerary | null;
  }>({ key: apiQuery, outbound: null, returning: null });
  const selection = selState.key === apiQuery ? selState : { key: apiQuery, outbound: null, returning: null };

  const data = state.data;
  const itineraries = useMemo(() => data?.itineraries ?? [], [data]);
  const returns = useMemo(() => data?.return_itineraries ?? [], [data]);
  const isRound = data?.query?.tripType === "round_trip" && returns.length > 0;

  const airlineOptions = useMemo<(Airline & { count: number })[]>(() => {
    const map = new Map<string, Airline & { count: number }>();
    for (const item of [...itineraries, ...returns]) {
      const existing = map.get(item.airline.code);
      if (existing) existing.count += 1;
      else map.set(item.airline.code, { ...item.airline, count: 1 });
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [itineraries, returns]);

  const filteredOutbound = useMemo(
    () => sortItems(itineraries.filter((item) => passes(item, filters)), sort),
    [itineraries, filters, sort],
  );
  const filteredReturn = useMemo(
    () => sortItems(returns.filter((item) => passes(item, filters)), sort),
    [returns, filters, sort],
  );

  const paxParts = [
    query.adults > 0 && `${query.adults} ${pluralize(query.adults, "adult")}`,
    query.children > 0 && `${query.children} ${pluralize(query.children, "child", "children")}`,
    query.infants > 0 && `${query.infants} ${pluralize(query.infants, "infant")}`,
  ].filter(Boolean) as string[];
  const paxCount = query.adults + query.children + query.infants;
  const paxNote = paxCount === 1 ? "per traveller" : `total for ${paxParts.join(", ")}`;
  const cabinLabel = CABIN_OPTIONS.find((c) => c.value === query.cabin)?.label ?? "Economy";
  const tripLabel =
    query.tripType === "round_trip"
      ? "Round trip"
      : query.tripType === "multi_city"
        ? "Multi city"
        : "One way";

  const fromCity = itineraries[0]?.departure.city ?? returns[0]?.arrival.city ?? query.from;
  const toCity = itineraries[0]?.arrival.city ?? returns[0]?.departure.city ?? query.to;

  const selectLeg = (leg: "outbound" | "return", itinerary: Itinerary) => {
    if (!isRound) {
      saveSelection({ query, outbound: itinerary, returning: null });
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
    saveSelection({ query, outbound: selection.outbound, returning: selection.returning });
    router.push("/flights/book");
  };

  const totalSelected =
    (selection.outbound?.totalPrice.amount ?? 0) + (selection.returning?.totalPrice.amount ?? 0);

  const filterPanel = (
    <FilterPanel
      filters={filters}
      onChange={setFilters}
      airlines={airlineOptions}
      isActive={filtersActive(filters)}
      onReset={() => setFilters(DEFAULT_FILTERS)}
    />
  );

  return (
    <div className={`wrap pt-7 pb-16 md:pt-9 ${isRound ? "pb-36" : ""}`}>
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-paper-soft p-4 md:flex-row md:items-center md:justify-between md:p-5">
        <div className="min-w-0">
          <p className="eyebrow text-clay">Flight search</p>
          <h1 className="mt-1.5 font-display text-[27px] leading-tight tracking-[-0.01em] md:text-[33px]">
            {fromCity} <span className="text-ink-mute">→</span> {toCity}
          </h1>
          <p className="mt-1 text-[13px] text-ink-soft">
            {tripLabel} · {query.depart ? formatDateWithWeekday(query.depart) : "—"}
            {isRound && query.returnDate ? ` – ${formatDateWithWeekday(query.returnDate)}` : ""} ·{" "}
            {paxCount} {pluralize(paxCount, "traveller")} · {cabinLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowEditor((value) => !value)}
          className={`${secondaryButtonClass} shrink-0`}
        >
          {showEditor ? "Close search" : "Edit search"}
        </button>
      </div>

      {showEditor && (
        <div className="mt-5">
          <SearchWidget initial={query} showPopular={false} />
        </div>
      )}

      <div className="mt-8 grid gap-7 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">{filterPanel}</div>
        </aside>

        <div className="min-w-0">
          <details className="mb-5 rounded-2xl border border-line bg-paper-soft p-4 lg:hidden">
            <summary className="cursor-pointer text-[14px] font-extrabold">
              Filters &amp; sorting
            </summary>
            <div className="mt-3">{filterPanel}</div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Sort results"
              className="inline-flex rounded-full border border-line bg-paper p-1"
            >
              {SORTS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={sort === option.key}
                  onClick={() => setSort(option.key)}
                  className={`h-8 rounded-full px-3.5 text-[12.5px] font-bold transition ${
                    sort === option.key ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {data && (
              <p className="text-[12.5px] font-medium text-ink-soft">
                {filteredOutbound.length + (isRound ? filteredReturn.length : 0)} of{" "}
                {itineraries.length + (isRound ? returns.length : 0)} flights
                {data.sampleData ? " · sample fares" : ""}
              </p>
            )}
          </div>

          {state.loading && (
            <div className="mt-5 space-y-3" aria-busy="true" aria-label="Loading flights">
              {[0, 1, 2, 3, 4].map((index) => (
                <FlightCardSkeleton key={index} />
              ))}
            </div>
          )}

          {!state.loading && state.error && (
            <div className="mt-5 rounded-2xl border border-clay/30 bg-clay/10 p-6">
              <h2 className="font-display text-2xl">We could not fetch these flights.</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{state.error}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setReloadKey((value) => value + 1)}
                  className={secondaryButtonClass}
                >
                  Try again
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditor(true)}
                  className={secondaryButtonClass}
                >
                  Edit search
                </button>
                <Link href="/" className={secondaryButtonClass}>
                  Start over
                </Link>
              </div>
            </div>
          )}

          {!state.loading && data && (
            <div className="mt-5 space-y-10">
              <LegSection
                heading={isRound ? "Outbound" : "Departing flights"}
                dateText={formatDateWithWeekday(query.depart)}
                routeText={`${fromCity} → ${toCity}`}
                items={filteredOutbound}
                total={itineraries.length}
                isRound={isRound}
                selectedId={selection.outbound?.id}
                paxNote={paxNote}
                onSelect={(itinerary) => selectLeg("outbound", itinerary)}
                onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                filtersActive={filtersActive(filters)}
              />

              {isRound && (
                <LegSection
                  heading="Returning flights"
                  dateText={formatDateWithWeekday(
                    data.query.return ?? query.returnDate ?? query.depart,
                  )}
                  routeText={`${toCity} → ${fromCity}`}
                  items={filteredReturn}
                  total={returns.length}
                  isRound={isRound}
                  selectedId={selection.returning?.id}
                  paxNote={paxNote}
                  onSelect={(itinerary) => selectLeg("return", itinerary)}
                  onResetFilters={() => setFilters(DEFAULT_FILTERS)}
                  filtersActive={filtersActive(filters)}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {isRound && data && !state.loading && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper-soft/95 backdrop-blur">
          <div className="wrap flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[12.5px]">
              <span className="text-ink-soft">
                <span className="font-extrabold text-ink">Outbound</span>{" "}
                {selection.outbound
                  ? `${selection.outbound.airline.code} ${selection.outbound.flightNumber.replace(selection.outbound.airline.code, "").trim()} · ${timeOf(selection.outbound.departure.at)}`
                  : "pick a flight"}
              </span>
              <span className="text-ink-soft">
                <span className="font-extrabold text-ink">Return</span>{" "}
                {selection.returning
                  ? `${selection.returning.airline.code} ${selection.returning.flightNumber.replace(selection.returning.airline.code, "").trim()} · ${timeOf(selection.returning.departure.at)}`
                  : "pick a flight"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <p className="font-display text-[24px] leading-none">
                {selection.outbound && selection.returning ? formatBDT(totalSelected) : "—"}
              </p>
              <button
                type="button"
                disabled={!selection.outbound || !selection.returning}
                onClick={continueRoundTrip}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[13.5px] font-bold text-paper transition hover:bg-marigold hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
              >
                Continue
                <ArrowRightIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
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
  isRound,
  selectedId,
  paxNote,
  onSelect,
  onResetFilters,
  filtersActive,
}: {
  heading: string;
  dateText: string;
  routeText: string;
  items: Itinerary[];
  total: number;
  isRound: boolean;
  selectedId?: string;
  paxNote: string;
  onSelect: (itinerary: Itinerary) => void;
  onResetFilters: () => void;
  filtersActive: boolean;
}) {
  return (
    <section aria-label={heading}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-[26px] leading-none tracking-[-0.01em]">
          {heading}
          <span className="ml-3 text-[14px] font-sans font-semibold text-ink-soft">{routeText}</span>
        </h2>
        <p className="text-[12.5px] font-medium text-ink-soft">{dateText}</p>
      </div>

      {items.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-paper-soft p-6 text-center">
          <p className="text-[14px] font-bold">No flights match these filters.</p>
          <p className="mt-1 text-[13px] text-ink-soft">
            {total > 0
              ? "Loosen a filter or two and the fares will reappear."
              : "Try a different date or route."}
          </p>
          {filtersActive && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 inline-flex h-10 items-center rounded-full border border-ink/25 px-5 text-[13px] font-bold transition hover:border-ink"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((itinerary) => (
            <FlightCard
              key={itinerary.id}
              itinerary={itinerary}
              selected={isRound ? selectedId === itinerary.id : false}
              onSelect={onSelect}
              ctaLabel="Select"
              paxNote={paxNote}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function ResultsLoading() {
  return (
    <div className="wrap pt-9 pb-16" aria-busy="true">
      <div className="h-28 animate-pulse rounded-2xl border border-line bg-paper-soft" />
      <div className="mt-8 grid gap-7 lg:grid-cols-[270px_minmax(0,1fr)]">
        <div className="hidden h-96 animate-pulse rounded-2xl bg-paper-soft lg:block" />
        <div className="space-y-3">
          {[0, 1, 2, 3].map((index) => (
            <FlightCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}
