"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { ArrowRightIcon } from "@/components/icons";
import { SearchWidget } from "@/components/search/search-widget";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { apiFetch, type ApiResult } from "@/lib/api";
import { formatDateWithWeekday, formatMoney, pluralize, timeOf } from "@/lib/format";
import {
  CABIN_OPTIONS,
  parseSearchQuery,
  toApiQuery,
  validateSearchQuery,
} from "@/lib/search-query";
import { readSelection, saveSelection, type Selection } from "@/lib/selection";
import type { FareFamily, FareType, Itinerary, SearchQuery, SearchResultsData, SortBy } from "@/lib/types";

import {
  DEFAULT_FILTERS,
  FilterPanel,
  activeFilterCount,
  layoverKeyOf,
  layoverMinutesOf,
  normalizeFacets,
  parseFilters,
  timeWindowOf,
  writeFiltersToParams,
  type Filters,
  type ResultsFacets,
} from "./filter-panel";
import { FareSelectorDrawer, type FareSelectionMeta } from "./fare-selector";
import { FlightCard, FlightCardSkeleton } from "./flight-card";
import { FlightDetailsDrawer } from "./flight-details";
import { HoldExpiry } from "./hold-expiry";
import { SlipDrawer } from "./slip-drawer";

export type ResultsError = {
  kind: "validation" | "api" | "network";
  message: string;
  messages?: string[];
  status?: number;
  retryable: boolean;
  requestId?: string;
};

export type MultiCityLeg = {
  from: string;
  to: string;
  depart: string;
  itineraries: Itinerary[];
  return_itineraries?: Itinerary[];
  totalCount?: number;
};

export type ResultsPayload = Omit<SearchResultsData, "filters" | "legs"> & {
  filters?: ResultsFacets;
  legs?: MultiCityLeg[];
};

export type FlightResultsProps = {
  initialQuery: SearchQuery | null;
  initialData: ResultsPayload | null;
  initialError: ResultsError | null;
  initialToday: string;
  searchId?: string | null;
  expiresAt?: string | null;
  facets?: ResultsFacets | null;
  fareType?: FareType;
  legs?: MultiCityLeg[] | null;
};

const SORTS: { key: SortBy; label: string }[] = [
  { key: "cheapest", label: "Cheapest" },
  { key: "fastest", label: "Fastest" },
  { key: "earliest", label: "Earliest" },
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
  "fareType",
  "preferredAirline",
  "airline",
  "leg",
];

const EMPTY_ITINERARIES: Itinerary[] = [];
const EMPTY_LEGS: MultiCityLeg[] = [];

type ParamReader = { get(name: string): string | null };

function hasSearchIntent(params: ParamReader): boolean {
  return SEARCH_KEYS.some((key) => params.get(key) !== null);
}

function parseSort(params: ParamReader): SortBy {
  const value = params.get("sort");
  if (value === "fastest" || value === "earliest" || value === "best" || value === "cheapest") {
    return value;
  }
  return "cheapest";
}

function isResultsData(value: unknown): value is ResultsPayload {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const hasFlatLists =
    Array.isArray(record.itineraries) && Array.isArray(record.return_itineraries);
  const hasLegs =
    Array.isArray(record.legs) &&
    record.legs.every(
      (leg) =>
        Boolean(leg) &&
        typeof leg === "object" &&
        Array.isArray((leg as { itineraries?: unknown }).itineraries),
    );
  if (!hasFlatLists && !hasLegs) return false;
  return Boolean(record.query && typeof record.query === "object");
}

function errorFromResult(res: ApiResult<ResultsPayload>): ResultsError {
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

function passesFilters(itinerary: Itinerary, filters: Filters): boolean {
  if (filters.stops !== "any") {
    if (filters.stops === "2plus") {
      if (itinerary.stops < 2) return false;
    } else if (itinerary.stops !== Number(filters.stops)) {
      return false;
    }
  }
  if (filters.departWindow !== "any" && timeWindowOf(itinerary.departure.at) !== filters.departWindow) {
    return false;
  }
  if (filters.arrivalWindow !== "any" && timeWindowOf(itinerary.arrival.at) !== filters.arrivalWindow) {
    return false;
  }
  if (filters.priceMin !== null && itinerary.price.amount < filters.priceMin) return false;
  if (filters.priceMax !== null && itinerary.price.amount > filters.priceMax) return false;
  if (
    filters.airlines.length > 0 &&
    !filters.airlines.includes(itinerary.airline.code.toUpperCase())
  ) {
    return false;
  }
  if (filters.refundableOnly && !itinerary.refundable) return false;
  if (filters.baggageMin !== null && itinerary.baggageKg < filters.baggageMin) return false;
  if (filters.layover !== null) {
    const layoverMinutes = layoverMinutesOf(itinerary);
    // Non-stops have no layover; they never match a layover bucket.
    if (itinerary.stops <= 0 || layoverMinutes <= 0) return false;
    if (layoverKeyOf(layoverMinutes) !== filters.layover) return false;
  }
  if (filters.aircraft.length > 0) {
    const primary = itinerary.segments?.[0]?.aircraft?.toUpperCase();
    if (!primary || !filters.aircraft.includes(primary)) return false;
  }
  return true;
}

function sortItems(items: Itinerary[], sort: SortBy): Itinerary[] {
  return [...items].sort((a, b) => {
    const byPrice =
      a.price.amount - b.price.amount ||
      a.departure.at.localeCompare(b.departure.at) ||
      a.id.localeCompare(b.id);
    if (sort === "fastest") {
      return a.durationMinutes - b.durationMinutes || byPrice;
    }
    if (sort === "earliest") {
      return (
        a.departure.at.localeCompare(b.departure.at) ||
        a.price.amount - b.price.amount ||
        a.id.localeCompare(b.id)
      );
    }
    if (sort === "best") {
      const scoreA = a.price.amount + a.durationMinutes * 40 + a.stops * 2500;
      const scoreB = b.price.amount + b.durationMinutes * 40 + b.stops * 2500;
      return scoreA - scoreB || byPrice;
    }
    return byPrice;
  });
}

function flightLabelOf(itinerary: Itinerary): string {
  return itinerary.flightNumber.toUpperCase().startsWith(itinerary.airline.code.toUpperCase())
    ? itinerary.flightNumber
    : `${itinerary.airline.code} ${itinerary.flightNumber}`;
}

function fareIdOf(itinerary: Itinerary): string | undefined {
  const direct = itinerary.fareId?.trim();
  if (direct) return direct;
  const families = Array.isArray(itinerary.fareFamilies) ? itinerary.fareFamilies : [];
  const byName = families.find(
    (family) =>
      family.fareName === itinerary.fareName || family.brandName === itinerary.fareName,
  );
  return byName?.fareId ?? (families.length === 1 ? families[0].fareId : undefined);
}

type FetchEntry = {
  key: string;
  reload: number;
  state:
    | { kind: "success"; data: ResultsPayload }
    | { kind: "error"; error: ResultsError };
};

function initialEntry(
  initialQuery: SearchQuery | null,
  initialData: ResultsPayload | null,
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
  | { kind: "success"; data: ResultsPayload }
  | { kind: "error"; error: ResultsError };

function airlineChipClass(active: boolean): string {
  return `inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border bg-paper-soft px-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:h-10 ${
    active
      ? "border-ink shadow-[inset_0_-2px_0_0_var(--color-marigold)]"
      : "border-line-strong hover:border-ink"
  }`;
}

export function FlightResults({
  initialQuery,
  initialData,
  initialError,
  initialToday,
  searchId: searchIdProp = null,
  expiresAt: expiresAtProp = null,
  facets: facetsProp = null,
  fareType: fareTypeProp,
  legs: legsProp = null,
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
    apiFetch<ResultsPayload>(`/api/flights/search?${apiQuery}`, {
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
  const [localView, setLocalView] = useState<{ key: string; filters: Filters; sort: SortBy }>(
    () => ({ key: urlKey, filters: urlFilters, sort: urlSort }),
  );
  const viewMatchesUrl = localView.key === urlKey;
  const activeFilters = viewMatchesUrl ? localView.filters : urlFilters;
  const activeSort = viewMatchesUrl ? localView.sort : urlSort;

  const writeViewToUrl = (nextFilters: Filters, nextSort: SortBy) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (nextSort === "cheapest") params.delete("sort");
    else params.set("sort", nextSort);
    writeFiltersToParams(params, nextFilters);
    const qs = params.toString();
    const hash = window.location.hash;
    const nextUrl = qs ? `${pathname}?${qs}${hash}` : `${pathname}${hash}`;
    window.history.replaceState(window.history.state, "", nextUrl);
  };

  const setFilters = (next: Filters) => {
    setLocalView({ key: urlKey, filters: next, sort: activeSort });
    writeViewToUrl(next, activeSort);
  };

  const setSort = (next: SortBy) => {
    setLocalView({ key: urlKey, filters: activeFilters, sort: next });
    writeViewToUrl(activeFilters, next);
  };

  const resetFilters = () => {
    setLocalView({ key: urlKey, filters: DEFAULT_FILTERS, sort: activeSort });
    writeViewToUrl(DEFAULT_FILTERS, activeSort);
  };

  const toggleAirline = (code: string) => {
    setFilters({
      ...activeFilters,
      airlines: activeFilters.airlines.includes(code)
        ? activeFilters.airlines.filter((item) => item !== code)
        : [...activeFilters.airlines, code],
    });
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
  const multiCityLegs: MultiCityLeg[] = legsProp ?? data?.legs ?? EMPTY_LEGS;
  const isMultiCity = parsed.tripType === "multi_city" || multiCityLegs.length > 0;
  const roundTripUnavailable = Boolean(data) && isRoundTrip && returns.length === 0;

  const facetSourceItems = !data
    ? EMPTY_ITINERARIES
    : multiCityLegs.length > 0
      ? multiCityLegs.flatMap((leg) => leg.itineraries ?? [])
      : [...data.itineraries, ...(data.return_itineraries ?? [])];
  // Prefer the facets from the latest payload; the server-rendered prop can be
  // stale after the client refetches results for a refined search.
  const effectiveFacets = normalizeFacets(data?.filters ?? facetsProp ?? null, facetSourceItems);

  const effectiveSearchId = data?.searchId ?? searchIdProp ?? null;
  const effectiveExpiresAt = data?.expiresAt ?? expiresAtProp ?? null;

  const filteredOutbound = sortItems(
    itineraries.filter((item) => passesFilters(item, activeFilters)),
    activeSort,
  );
  const filteredReturn = sortItems(
    returns.filter((item) => passesFilters(item, activeFilters)),
    activeSort,
  );
  const legViews = multiCityLegs.map((leg, index) => ({
    leg,
    index,
    items: sortItems(
      (leg.itineraries ?? []).filter((item) => passesFilters(item, activeFilters)),
      activeSort,
    ),
  }));

  const [editorFor, setEditorFor] = useState<string | null>(null);
  const showEditor = editorFor === apiQuery;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [picker, setPicker] = useState<{ leg: "outbound" | "return" | "multi"; itinerary: Itinerary } | null>(
    null,
  );
  const [detailsFor, setDetailsFor] = useState<{ itinerary: Itinerary; legLabel?: string } | null>(null);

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
    // Keep the stored (fare-enriched) itineraries when the live results still
    // contain those flights, so the previously chosen fare family survives a
    // reload instead of falling back to the base fare.
    const hasOutbound = data.itineraries.some((item) => item.id === stored.outbound.id);
    const hasReturning = data.return_itineraries.some(
      (item) => item.id === stored.returning?.id,
    );
    const outbound = hasOutbound ? stored.outbound : null;
    const returning = hasReturning && stored.returning ? stored.returning : null;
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
  const fareType: FareType = fareTypeProp ?? parsed.fareType ?? "regular";
  const fareTypeLabel =
    fareType === "student" ? "Student fare" : fareType === "umrah" ? "Umrah fare" : null;

  const fromCity = itineraries[0]?.departure.city ?? returns[0]?.arrival.city ?? parsed.from;
  const toCity = itineraries[0]?.arrival.city ?? returns[0]?.departure.city ?? parsed.to;
  const routeHeading =
    isMultiCity && multiCityLegs.length > 0
      ? [multiCityLegs[0].from, ...multiCityLegs.map((leg) => leg.to)].join(" → ")
      : `${fromCity} → ${toCity}`;
  const dateText =
    isMultiCity && multiCityLegs.length > 0
      ? multiCityLegs.map((leg) => formatDateWithWeekday(leg.depart)).join(" · ")
      : `${parsed.depart ? formatDateWithWeekday(parsed.depart) : "—"}${
          isRoundTrip && parsed.returnDate ? ` – ${formatDateWithWeekday(parsed.returnDate)}` : ""
        }`;

  const selectionQuery: SearchQuery =
    isMultiCity && multiCityLegs.length >= 2
      ? {
          ...parsed,
          tripType: "multi_city",
          legs: multiCityLegs.slice(0, 3).map((leg) => ({
            from: leg.from,
            to: leg.to,
            depart: leg.depart,
          })),
        }
      : parsed;

  const openFares = (leg: "outbound" | "return" | "multi", itinerary: Itinerary) => {
    const current =
      isRoundTrip && leg !== "multi" ? (leg === "return" ? selection.returning : selection.outbound) : null;
    setPicker({ leg, itinerary: current && current.id === itinerary.id ? current : itinerary });
  };
  const openDetails = (itinerary: Itinerary, legLabel?: string) => {
    setDetailsFor({ itinerary, legLabel });
  };

  const handleFareConfirm = (itinerary: Itinerary, fare: FareFamily, meta: FareSelectionMeta) => {
    if (!picker) return;
    const leg = picker.leg;
    const sid = meta.searchId ?? effectiveSearchId;
    const exp = meta.expiresAt ?? effectiveExpiresAt;
    const fareId = fare.fareId || itinerary.fareId;

    if (isRoundTrip && leg !== "multi") {
      setSelState((previous) => {
        const base =
          previous.key === apiQuery ? previous : { key: apiQuery, outbound: null, returning: null };
        return {
          key: apiQuery,
          outbound: leg === "outbound" ? itinerary : base.outbound,
          returning: leg === "return" ? itinerary : base.returning,
        };
      });
      setPicker(null);
      return;
    }

    const selectionPayload: Selection = {
      query: selectionQuery,
      outbound: itinerary,
      returning: null,
      ...(sid ? { searchId: sid } : {}),
      ...(fareId ? { fareId } : {}),
      ...(exp ? { expiresAt: exp } : {}),
      priceSnapshot: {
        amount: fare.price.amount,
        currency: fare.totalPrice.currency,
        total: fare.totalPrice.amount,
        totalPrice: fare.totalPrice,
      },
    };
    saveSelection(selectionPayload);
    setPicker(null);
    router.push("/flights/book");
  };

  const continueRoundTrip = () => {
    if (!selection.outbound || !selection.returning) return;
    const outbound = selection.outbound;
    const returning = selection.returning;
    const selectedTotal = outbound.totalPrice.amount + returning.totalPrice.amount;
    const currency = outbound.totalPrice.currency;
    const outboundFareId = fareIdOf(outbound);
    const returnFareId = fareIdOf(returning);
    saveSelection({
      query: selectionQuery,
      outbound,
      returning,
      ...(effectiveSearchId ? { searchId: effectiveSearchId } : {}),
      ...(outboundFareId ? { fareId: outboundFareId } : {}),
      ...(returnFareId ? { returnFareId } : {}),
      ...(effectiveExpiresAt ? { expiresAt: effectiveExpiresAt } : {}),
      priceSnapshot: {
        amount: selectedTotal,
        currency,
        total: selectedTotal,
        totalPrice: { amount: selectedTotal, currency },
        outbound: outbound.totalPrice,
        returning: returning.totalPrice,
      },
    });
    router.push("/flights/book");
  };

  const totalSelected =
    (selection.outbound?.totalPrice.amount ?? 0) + (selection.returning?.totalPrice.amount ?? 0);
  const selectedCurrency =
    selection.outbound?.totalPrice.currency ?? selection.returning?.totalPrice.currency ?? "BDT";
  const bothSelected = Boolean(selection.outbound && selection.returning);

  const activeFilterTotal = activeFilterCount(activeFilters);
  const filtersActive = activeFilterTotal > 0;
  const hasLegSections = isMultiCity && multiCityLegs.length > 0;
  const visibleCount = hasLegSections
    ? legViews.reduce((sum, view) => sum + view.items.length, 0)
    : filteredOutbound.length + (isRoundTrip ? filteredReturn.length : 0);
  const totalCount = hasLegSections
    ? multiCityLegs.reduce((sum, leg) => sum + (leg.itineraries?.length ?? 0), 0)
    : itineraries.length + (isRoundTrip ? returns.length : 0);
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
      children:
        Number.isInteger(parsed.children) && parsed.children >= 0 && parsed.children <= 8
          ? parsed.children
          : 0,
      infants:
        Number.isInteger(parsed.infants) && parsed.infants >= 0 && parsed.infants <= 4
          ? parsed.infants
          : 0,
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
      facets={effectiveFacets}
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
            {routeHeading}
          </h1>
          <p className="mt-1 text-[13px] text-ink-soft">
            {tripLabel} · {dateText} · {paxCount} {pluralize(paxCount, "traveller")} · {cabinLabel}
            {fareTypeLabel ? ` · ${fareTypeLabel}` : ""}
          </p>
          {effectiveExpiresAt && (
            <p className="mt-1 text-[12px] font-medium text-ink-soft">
              <HoldExpiry expiresAt={effectiveExpiresAt} />
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setEditorFor((value) => (value === apiQuery ? null : apiQuery))}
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
              onClick={() => setEditorFor(apiQuery)}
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
          {effectiveFacets.airlines.length > 0 && (
            <div className="mt-5" aria-label="Airlines in these results">
              <p className="eyebrow text-ink-soft">Carriers · tap to narrow results</p>
              <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:px-0">
                <button
                  type="button"
                  aria-pressed={activeFilters.airlines.length === 0}
                  onClick={() => setFilters({ ...activeFilters, airlines: [] })}
                  className={`inline-flex h-11 shrink-0 items-center rounded-xl border px-3 text-[12px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:h-10 ${
                    activeFilters.airlines.length === 0
                      ? "border-ink bg-paper-soft text-ink shadow-[inset_0_-2px_0_0_var(--color-marigold)]"
                      : "border-line-strong text-ink-soft hover:border-ink hover:text-ink"
                  }`}
                >
                  All carriers
                </button>
                {effectiveFacets.airlines.map((airline) => {
                  const active = activeFilters.airlines.includes(airline.code);
                  return (
                    <button
                      key={airline.code}
                      type="button"
                      aria-pressed={active}
                      aria-label={`${airline.name}: from ${formatMoney(airline.minPrice, "BDT")} for ${airline.count} ${pluralize(airline.count, "flight")}${active ? ", filter on" : ", filter by this airline"}`}
                      onClick={() => toggleAirline(airline.code)}
                      className={airlineChipClass(active)}
                    >
                      <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md border border-ink/25 text-[11px] font-extrabold tracking-wide text-ink">
                        {airline.code}
                      </span>
                      <span className="leading-tight">
                        <span className="block text-[11.5px] font-bold whitespace-nowrap text-ink">
                          from {formatMoney(airline.minPrice, "BDT")}
                        </span>
                        <span className="block text-[10.5px] font-medium text-ink-soft">
                          {airline.count} {pluralize(airline.count, "flight")}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-7 lg:grid-cols-[270px_minmax(0,1fr)]">
            <aside aria-label="Filters" className="hidden lg:block">
              <div className="lg:sticky lg:top-24">{filterPanel}</div>
            </aside>

            <div className="min-w-0">
              <div className="sticky top-[70px] z-20 -mx-5 mt-2 flex items-center gap-2 overflow-x-auto border-y border-line bg-paper/95 px-5 py-2 backdrop-blur md:-mx-8 md:px-8 lg:static lg:mx-0 lg:mt-0 lg:justify-between lg:overflow-visible lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={filtersOpen}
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
                {hasLegSections ? (
                  <>
                    <div className="rounded-2xl border border-line-strong bg-paper-soft p-4 text-[12.5px] leading-relaxed text-ink">
                      <span className="font-extrabold">Multi-city fares are quoted leg by leg.</span>{" "}
                      Each leg is searched and priced separately. Online booking isn&apos;t connected
                      yet, and combined multi-city ticketing isn&apos;t supported — the next step
                      reviews one selected leg only.
                    </div>
                    {legViews.map(({ leg, index, items }) => {
                      const legTotal = leg.itineraries?.length ?? 0;
                      return (
                        <LegSection
                          key={`${leg.from}-${leg.to}-${leg.depart}-${index}`}
                          heading={`Leg ${index + 1}`}
                          dateText={formatDateWithWeekday(leg.depart)}
                          routeText={`${leg.from} → ${leg.to}`}
                          items={items}
                          total={legTotal}
                          selected={null}
                          paxNote={paxNote}
                          onViewFares={(itinerary) => openFares("multi", itinerary)}
                          onViewDetails={(itinerary) => openDetails(itinerary, `Leg ${index + 1}`)}
                          onResetFilters={resetFilters}
                          filtersActive={filtersActive}
                          onEditSearch={() => setEditorFor(apiQuery)}
                          emptyTitle={
                            filtersActive && legTotal > 0
                              ? "No flights match these filters."
                              : "No flights found for this leg."
                          }
                          emptyHint={
                            filtersActive && legTotal > 0
                              ? "Loosen a filter or two and the fares will reappear."
                              : "Try a different date or route."
                          }
                          sample={Boolean(data.sampleData)}
                        />
                      );
                    })}
                  </>
                ) : (
                  <>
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
                          onClick={() => setEditorFor(apiQuery)}
                          className={`${secondaryButtonClass} mt-4`}
                        >
                          Edit search
                        </button>
                      </div>
                    )}

                    <LegSection
                      heading={isRoundTrip ? "Outbound" : isMultiCity ? "Leg 1" : "Departing flights"}
                      dateText={
                        formatDateWithWeekday(parsed.depart)
                      }
                      routeText={`${fromCity} → ${toCity}`}
                      items={filteredOutbound}
                      total={itineraries.length}
                      selected={selection.outbound}
                      paxNote={paxNote}
                      onViewFares={(itinerary) => openFares("outbound", itinerary)}
                      onViewDetails={(itinerary) =>
                        openDetails(itinerary, isRoundTrip ? "Outbound" : undefined)
                      }
                      onResetFilters={resetFilters}
                      filtersActive={filtersActive}
                      onEditSearch={() => setEditorFor(apiQuery)}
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
                        selected={selection.returning}
                        paxNote={paxNote}
                        onViewFares={(itinerary) => openFares("return", itinerary)}
                        onViewDetails={(itinerary) => openDetails(itinerary, "Returning")}
                        onResetFilters={resetFilters}
                        filtersActive={filtersActive}
                        onEditSearch={() => setEditorFor(apiQuery)}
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
                  </>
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
                      ? `${flightLabelOf(selection.outbound)} · ${timeOf(selection.outbound.departure.at)} · ${selection.outbound.fareName}`
                      : "pick a flight and fare"}
                  </span>
                  <span className="text-ink-soft">
                    <span className="font-extrabold text-ink">Return</span>{" "}
                    {selection.returning
                      ? `${flightLabelOf(selection.returning)} · ${timeOf(selection.returning.departure.at)} · ${selection.returning.fareName}`
                      : "pick a flight and fare"}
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

          {filtersOpen && (
            <SlipDrawer
              open={filtersOpen}
              onClose={() => setFiltersOpen(false)}
              eyebrow="Refine results"
              title="Filters"
              footer={
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  className={`${primaryButtonClass} w-full`}
                >
                  Show {visibleCount} {pluralize(visibleCount, "flight")}
                </button>
              }
            >
              <FilterPanel
                filters={activeFilters}
                onChange={setFilters}
                facets={effectiveFacets}
                isActive={filtersActive}
                onReset={resetFilters}
                showHeader={false}
              />
            </SlipDrawer>
          )}

          {picker && (
            <FareSelectorDrawer
              open
              itinerary={picker.itinerary}
              searchId={effectiveSearchId}
              paxNote={paxNote}
              legLabel={
                picker.leg === "return"
                  ? "Returning flight"
                  : picker.leg === "multi"
                    ? "Multi-city leg"
                    : isRoundTrip
                      ? "Outbound flight"
                      : undefined
              }
              sample={Boolean(data.sampleData)}
              note={
                isMultiCity
                  ? "Multi-city booking isn't connected yet. The next step reviews this selected leg only; combined multi-city ticketing isn't supported."
                  : undefined
              }
              onClose={() => setPicker(null)}
              onConfirm={handleFareConfirm}
            />
          )}

          {detailsFor && (
            <FlightDetailsDrawer
              open
              itinerary={detailsFor.itinerary}
              legLabel={detailsFor.legLabel}
              sample={Boolean(data.sampleData)}
              onClose={() => setDetailsFor(null)}
            />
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
  selected,
  paxNote,
  onViewFares,
  onViewDetails,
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
  selected?: Itinerary | null;
  paxNote: string;
  onViewFares: (itinerary: Itinerary) => void;
  onViewDetails: (itinerary: Itinerary) => void;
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
        <p className="text-[12.5px] font-medium text-ink-soft">
          {dateText} · {items.length} of {total} {pluralize(total, "flight")}
        </p>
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
                Clear filters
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
          {items.map((itinerary) => {
            // Use the selected, fare-enriched itinerary for the chosen card so
            // it shows the fare family the traveller actually picked.
            const isSelected = selected?.id === itinerary.id;
            const displayItinerary = isSelected && selected ? selected : itinerary;
            return (
              <FlightCard
                key={itinerary.id}
                itinerary={displayItinerary}
                selected={isSelected}
                onViewFares={onViewFares}
                onViewDetails={onViewDetails}
                ctaLabel={isSelected ? "Change fare" : "View fares"}
                paxNote={paxNote}
                sample={sample}
              />
            );
          })}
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
