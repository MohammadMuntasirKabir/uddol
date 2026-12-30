"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";

import { ArrowRightIcon, ChevronDownIcon, SearchIcon } from "@/components/icons";
import {
  errorTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
} from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import {
  addDays,
  formatDateShort,
  formatMoney,
  isStrictIsoDate,
  pluralize,
} from "@/lib/format";

import { SampleStamp } from "./stamps";
import {
  STAY_MAX_GUESTS,
  defaultStayQuery,
  guestsLabel,
  nightsBetween,
  stayDetailHref,
  stayHorizonEnd,
  staysSearchHref,
} from "./stay-query";
import type { StayListData, StayListing, StayQuery } from "./types";

type SortKey = "recommended" | "price" | "rating";
type FormField = "checkIn" | "checkOut";
type LoadState = "loading" | "ready" | "error";
type FormError = { message: string; field: FormField };

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "recommended", label: "Recommended" },
  { key: "price", label: "Price: low to high" },
  { key: "rating", label: "Guest rating" },
];

const GUEST_OPTIONS = Array.from({ length: STAY_MAX_GUESTS }, (_, index) => index + 1);

function FilterChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
        pressed
          ? "border-ink bg-ink text-paper"
          : "border-line-strong bg-paper-soft text-ink hover:border-ink hover:bg-paper-deep"
      }`}
    >
      {children}
    </button>
  );
}

function StayCard({ item, query }: { item: StayListing; query: StayQuery }) {
  const href = stayDetailHref(item.href, item.id, query);
  const location = [item.city, item.country].filter(Boolean).join(", ");

  return (
    <article className="flex flex-col rounded-2xl border border-line bg-paper-soft p-5 transition hover:border-ink/55 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow text-clay">{location}</p>
        <SampleStamp />
      </div>

      <h3 className="mt-3 font-display text-[27px] leading-[1.08] tracking-[-0.005em]">
        <Link
          href={href}
          className="decoration-marigold-deep decoration-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {item.title}
        </Link>
      </h3>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-soft">
        {typeof item.rating === "number" && Number.isFinite(item.rating) && (
          <span className="inline-flex items-center gap-1.5 font-bold text-ink">
            <span aria-hidden="true" className="text-marigold-deep">
              ★
            </span>
            {item.rating.toFixed(1)}
            <span className="font-medium text-ink-soft">guest rating</span>
          </span>
        )}
        {typeof item.reviewCount === "number" && item.reviewCount > 0 && (
          <span>
            {item.reviewCount} {pluralize(item.reviewCount, "review")}
          </span>
        )}
        {typeof item.nights === "number" && item.nights > 0 && (
          <span>
            {item.nights} {pluralize(item.nights, "night")}
          </span>
        )}
      </div>

      {item.tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={`Highlights at ${item.title}`}>
          {item.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full border border-line bg-paper px-3 py-1 text-[11.5px] font-semibold text-ink-soft"
            >
              {tag}
            </li>
          ))}
        </ul>
      )}

      <div className="dashed-rule my-5" />

      <div className="mt-auto flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-ink-mute">From</p>
          <p className="mt-1 font-display text-[29px] leading-none tracking-[-0.01em]">
            {formatMoney(item.priceFrom.amount, item.priceFrom.currency)}{" "}
            <span className="font-sans text-[12px] font-medium tracking-normal text-ink-soft">
              / night
            </span>
          </p>
        </div>
        <Link
          href={href}
          aria-label={`View rooms at ${item.title}`}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line-strong px-5 text-[13px] font-bold text-ink transition hover:border-ink hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          View rooms <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

function StayCardSkeleton() {
  return (
    <article
      aria-hidden="true"
      className="flex flex-col rounded-2xl border border-line bg-paper-soft p-5 md:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="skeleton h-3 w-24 rounded" />
        <span className="skeleton h-5 w-16 rounded-full" />
      </div>
      <span className="skeleton mt-4 block h-7 w-3/4 rounded" />
      <span className="skeleton mt-2 block h-3 w-32 rounded" />
      <div className="mt-4 flex gap-2">
        <span className="skeleton h-6 w-16 rounded-full" />
        <span className="skeleton h-6 w-20 rounded-full" />
      </div>
      <div className="dashed-rule my-5" />
      <div className="mt-auto flex items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="skeleton block h-2.5 w-10 rounded" />
          <span className="skeleton block h-7 w-28 rounded" />
        </div>
        <span className="skeleton block h-11 w-28 rounded-full" />
      </div>
    </article>
  );
}

function StaysGridSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3"
    >
      <span className="sr-only">Loading sample stays…</span>
      {Array.from({ length: 6 }).map((_, index) => (
        <StayCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function StaysExplorer({
  initialCity,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  today,
}: {
  initialCity: string;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
  today: string;
}) {
  const uid = useId();
  const cityId = `${uid}-city`;
  const checkInId = `${uid}-checkin`;
  const checkOutId = `${uid}-checkout`;
  const guestsId = `${uid}-guests`;
  const errorId = `${uid}-error`;

  const defaults = useMemo(() => defaultStayQuery(today), [today]);
  const horizon = useMemo(() => stayHorizonEnd(today), [today]);

  const [city, setCity] = useState(initialCity);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(initialGuests);
  const [formError, setFormError] = useState<FormError | null>(null);

  const [cities, setCities] = useState<string[]>([]);
  const [state, setState] = useState<LoadState>("loading");
  const [data, setData] = useState<StayListData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<StayQuery>({
    city: initialCity,
    checkIn: initialCheckIn,
    checkOut: initialCheckOut,
    guests: initialGuests,
  });

  const [sort, setSort] = useState<SortKey>("recommended");
  const [underFiveThousand, setUnderFiveThousand] = useState(false);
  const [topRated, setTopRated] = useState(false);

  const checkInRef = useRef<HTMLInputElement>(null);
  const checkOutRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const requestSeq = useRef(0);

  const cityOptions = useMemo(
    () =>
      Array.from(new Set([...cities, ...(initialCity ? [initialCity] : [])])).sort((a, b) =>
        a.localeCompare(b),
      ),
    [cities, initialCity],
  );

  const fetchStays = useCallback(async (query: StayQuery, seq: number) => {
    const params = new URLSearchParams({
      checkIn: query.checkIn,
      checkOut: query.checkOut,
      guests: String(query.guests),
      page: "1",
      limit: "100",
    });
    if (query.city) params.set("city", query.city);

    const res = await apiFetch<StayListData>(`/api/hotels?${params.toString()}`);
    if (seq !== requestSeq.current) return;

    if (res.status && res.data && Array.isArray(res.data.items)) {
      setData(res.data);
      setApplied(query);
      setState("ready");
      return;
    }

    setError(res.message || "We couldn't load stays just now. Please try again.");
    setState("error");
  }, []);

  const runSearch = useCallback(
    (query: StayQuery) => {
      const seq = ++requestSeq.current;
      setState("loading");
      setError(null);
      return fetchStays(query, seq);
    },
    [fetchStays],
  );

  useEffect(() => {
    const seq = ++requestSeq.current;
    void fetchStays(
      {
        city: initialCity,
        checkIn: initialCheckIn,
        checkOut: initialCheckOut,
        guests: initialGuests,
      },
      seq,
    );
  }, [fetchStays, initialCity, initialCheckIn, initialCheckOut, initialGuests]);

  useEffect(() => {
    if (state === "error") errorRef.current?.focus();
  }, [state]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const res = await apiFetch<StayListData>("/api/hotels?limit=100&page=1");
      if (!active || !res.status || !res.data || !Array.isArray(res.data.items)) return;
      const names = Array.from(
        new Set(
          res.data.items
            .map((item) => item.city)
            .filter((name): name is string => typeof name === "string" && name.trim().length > 0),
        ),
      ).sort((a, b) => a.localeCompare(b));
      setCities(names);
    })();
    return () => {
      active = false;
    };
  }, []);

  function writeUrl(url: string) {
    if (typeof window === "undefined") return;
    try {
      window.history.replaceState(window.history.state, "", url);
    } catch {
      // URL sync is a convenience; the search still runs if the browser blocks it.
    }
  }

  function fail(message: string, field: FormField) {
    setFormError({ message, field });
    const target = field === "checkIn" ? checkInRef.current : checkOutRef.current;
    requestAnimationFrame(() => target?.focus());
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!checkIn || !isStrictIsoDate(checkIn)) {
      fail("Pick a check-in date.", "checkIn");
      return;
    }
    if (checkIn < today) {
      fail("Pick a check-in date from today onwards.", "checkIn");
      return;
    }
    if (checkIn > horizon) {
      fail(`Pick a check-in date on or before ${formatDateShort(horizon)}.`, "checkIn");
      return;
    }
    if (!checkOut || !isStrictIsoDate(checkOut)) {
      fail("Pick a check-out date.", "checkOut");
      return;
    }
    if (checkOut <= checkIn) {
      fail("Check-out must be after check-in.", "checkOut");
      return;
    }
    if (checkOut > horizon) {
      fail(`Pick a check-out date on or before ${formatDateShort(horizon)}.`, "checkOut");
      return;
    }

    setFormError(null);
    const query: StayQuery = { city: city.trim(), checkIn, checkOut, guests };
    writeUrl(staysSearchHref(query));
    void runSearch(query);
  }

  function resetSearch() {
    setCity("");
    setCheckIn(defaults.checkIn);
    setCheckOut(defaults.checkOut);
    setGuests(defaults.guests);
    setFormError(null);
    setUnderFiveThousand(false);
    setTopRated(false);
    setSort("recommended");
    writeUrl("/stays");
    void runSearch({
      city: "",
      checkIn: defaults.checkIn,
      checkOut: defaults.checkOut,
      guests: defaults.guests,
    });
  }

  function clearFilters() {
    setUnderFiveThousand(false);
    setTopRated(false);
  }

  const nights = nightsBetween(applied.checkIn, applied.checkOut);
  const chipsActive = underFiveThousand || topRated;

  const visibleItems = useMemo(() => {
    const items = data?.items ?? [];
    const filtered = items.filter((item) => {
      if (underFiveThousand && item.priceFrom.amount >= 5000) return false;
      if (topRated && (item.rating ?? 0) < 4.5) return false;
      return true;
    });
    if (sort === "price") {
      return [...filtered].sort((a, b) => a.priceFrom.amount - b.priceFrom.amount);
    }
    if (sort === "rating") {
      return [...filtered].sort(
        (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.priceFrom.amount - b.priceFrom.amount,
      );
    }
    return filtered;
  }, [data, underFiveThousand, topRated, sort]);

  let heading = "Sample stays across Bangladesh";
  if (applied.city) heading = `Stays in ${applied.city}`;

  let summary = "Searching sample stays…";
  if (state === "error") {
    summary = "Couldn't load sample stays.";
  } else if (state === "ready" && data) {
    const stayCount = `${data.total} sample ${pluralize(data.total, "stay")}`;
    summary = `${chipsActive ? `Showing ${visibleItems.length} of ${data.total} sample ${pluralize(data.total, "stay")}` : stayCount} · ${nights} ${pluralize(nights, "night")} · ${guestsLabel(applied.guests)}`;
  }

  const sample = data?.sampleData !== false;

  return (
    <>
      <section className="wrap pt-8 md:pt-10" aria-labelledby="stay-search-heading">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="ticket-edge rounded-2xl bg-paper-soft p-5 md:p-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow text-clay">Stays search</p>
              <h2
                id="stay-search-heading"
                className="mt-1 font-display text-[clamp(1.7rem,3vw,2.1rem)] leading-tight"
              >
                Where are you sleeping?
              </h2>
            </div>
            {sample && <SampleStamp />}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_0.9fr_auto] lg:items-end">
            <div>
              <label htmlFor={cityId} className={labelClass}>
                Destination
              </label>
              <div className="relative">
                <select
                  id={cityId}
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                  className={selectClass}
                >
                  <option value="">All destinations</option>
                  {cityOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-ink-soft"
                />
              </div>
            </div>

            <div>
              <label htmlFor={checkInId} className={labelClass}>
                Check-in
              </label>
              <input
                ref={checkInRef}
                id={checkInId}
                name="checkIn"
                type="date"
                value={checkIn}
                min={today}
                max={horizon}
                onChange={(event) => {
                  const value = event.target.value;
                  setCheckIn(value);
                  setFormError(null);
                  if (value && isStrictIsoDate(value) && checkOut && checkOut <= value) {
                    setCheckOut(addDays(value, 1) || checkOut);
                  }
                }}
                className={inputClass}
                aria-invalid={formError?.field === "checkIn" ? true : undefined}
                aria-describedby={formError?.field === "checkIn" ? errorId : undefined}
                required
              />
            </div>

            <div>
              <label htmlFor={checkOutId} className={labelClass}>
                Check-out
              </label>
              <input
                ref={checkOutRef}
                id={checkOutId}
                name="checkOut"
                type="date"
                value={checkOut}
                min={isStrictIsoDate(checkIn) ? checkIn : today}
                max={horizon}
                onChange={(event) => {
                  setCheckOut(event.target.value);
                  setFormError(null);
                }}
                className={inputClass}
                aria-invalid={formError?.field === "checkOut" ? true : undefined}
                aria-describedby={formError?.field === "checkOut" ? errorId : undefined}
                required
              />
            </div>

            <div>
              <label htmlFor={guestsId} className={labelClass}>
                Guests
              </label>
              <div className="relative">
                <select
                  id={guestsId}
                  name="guests"
                  value={guests}
                  onChange={(event) => setGuests(Number(event.target.value))}
                  className={selectClass}
                >
                  {GUEST_OPTIONS.map((count) => (
                    <option key={count} value={count}>
                      {guestsLabel(count)}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-ink-soft"
                />
              </div>
            </div>

            <button
              type="submit"
              aria-busy={state === "loading"}
              className={`${primaryButtonClass} w-full lg:w-auto`}
            >
              <SearchIcon className="h-4 w-4" />
              {state === "loading" ? "Searching…" : "Search stays"}
            </button>
          </div>

          {formError && (
            <p id={errorId} role="alert" className={errorTextClass}>
              {formError.message}
            </p>
          )}

          <p className="mt-4 max-w-3xl text-[12.5px] leading-relaxed text-ink-soft">
            Sample inventory — rates are per night and illustrative, and hotel booking is not
            connected yet. Nothing is reserved or charged.
          </p>
        </form>
      </section>

      <section
        className="wrap pb-16 pt-10 md:pb-24 md:pt-14"
        aria-labelledby="stays-results-heading"
        aria-busy={state === "loading"}
      >
        <div className="flex flex-col gap-5">
          <div>
            <p className="eyebrow text-ink-mute">Results</p>
            <h2
              id="stays-results-heading"
              className="mt-1 font-display text-[clamp(1.9rem,3.4vw,2.6rem)] leading-tight"
            >
              {heading}
            </h2>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-[13.5px] font-medium text-ink-soft"
            >
              {summary}
            </p>
          </div>

          {state === "ready" && data && data.items.length > 0 && (
            <div className="flex flex-col gap-4 border-y border-line py-4 lg:flex-row lg:items-center lg:justify-between">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Filter stays"
              >
                <span className="eyebrow mr-1 text-ink-mute">Refine</span>
                <FilterChip
                  pressed={underFiveThousand}
                  onClick={() => setUnderFiveThousand((value) => !value)}
                >
                  Under ৳5,000 / night
                </FilterChip>
                <FilterChip pressed={topRated} onClick={() => setTopRated((value) => !value)}>
                  4.5+ guest rating
                </FilterChip>
                {chipsActive && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="min-h-11 px-2 text-[12.5px] font-semibold text-ink underline decoration-marigold-deep decoration-2 underline-offset-4 hover:text-clay"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort stays">
                <span className="eyebrow mr-1 text-ink-mute">Sort</span>
                {SORT_OPTIONS.map((option) => (
                  <FilterChip
                    key={option.key}
                    pressed={sort === option.key}
                    onClick={() => setSort(option.key)}
                  >
                    {option.label}
                  </FilterChip>
                ))}
              </div>
            </div>
          )}
        </div>

        {state === "loading" && <StaysGridSkeleton />}

        {state === "error" && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="mt-8 rounded-2xl border border-clay/40 bg-paper-soft p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:p-8"
          >
            <p className="eyebrow text-clay">Couldn&apos;t load stays</p>
            <h3 className="mt-2 font-display text-[28px] leading-tight">
              The sample desk didn&apos;t answer.
            </h3>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-ink-soft">
              {error ?? "We couldn't load stays just now. Please try again."}
            </p>
            <button
              type="button"
              onClick={() => void runSearch(applied)}
              className={`${secondaryButtonClass} mt-5`}
            >
              Try again
            </button>
          </div>
        )}

        {state === "ready" && data && visibleItems.length === 0 && (
          <div
            role="status"
            className="mt-8 rounded-2xl border border-dashed border-line-strong bg-paper-soft p-8 text-center md:p-12"
          >
            {data.items.length === 0 ? (
              <>
                <p className="eyebrow text-clay">No stays found</p>
                <h3 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.3rem)] leading-tight">
                  Nothing in the sample set matches this search.
                </h3>
                <p className="mx-auto mt-2 max-w-lg text-[14px] leading-relaxed text-ink-soft">
                  {applied.city
                    ? `There are no sample stays in ${applied.city}`
                    : "Nothing in the sample set matches this search"}{" "}
                  for {nights} {pluralize(nights, "night")} with {guestsLabel(applied.guests)}.
                  Try another destination, dates or guest count.
                </p>
                <button
                  type="button"
                  onClick={resetSearch}
                  className={`${secondaryButtonClass} mt-5`}
                >
                  Clear search
                </button>
              </>
            ) : (
              <>
                <p className="eyebrow text-clay">Filters hide everything</p>
                <h3 className="mt-2 font-display text-[clamp(1.8rem,3vw,2.3rem)] leading-tight">
                  No stays match these filters.
                </h3>
                <p className="mx-auto mt-2 max-w-lg text-[14px] leading-relaxed text-ink-soft">
                  {data.items.length} sample {pluralize(data.items.length, "stay")} matched the
                  search, but none meet the chips you picked.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className={`${secondaryButtonClass} mt-5`}
                >
                  Clear filters
                </button>
              </>
            )}
          </div>
        )}

        {state === "ready" && data && visibleItems.length > 0 && (
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleItems.map((item) => (
              <StayCard key={item.id} item={item} query={applied} />
            ))}
          </div>
        )}

        {state === "ready" && data?.sampleData !== false && (
          <p className="mt-10 text-[12px] leading-relaxed text-ink-soft">
            All stays on this page are sample inventory for preview. Room rates, availability and
            policies are illustrative, and hotel booking is not connected yet.
          </p>
        )}
      </section>
    </>
  );
}
