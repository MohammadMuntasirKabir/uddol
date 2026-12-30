"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { MapPinIcon } from "@/components/icons";
import { inputClass } from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import type { Airport } from "@/lib/types";

type CityAirport = {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  airportCodes: string[];
  airportCount?: number;
  isSelectable?: boolean;
  isPopular?: boolean;
  airports?: Airport[];
};

type CityOption = {
  key: string;
  code: string;
  city: string;
  country: string;
  countryCode: string;
  name: string;
  isCityEntry: boolean;
  airport?: Airport;
};

type CityGroup = {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  airportCount: number;
  isPopular: boolean;
  items: { option: CityOption; index: number }[];
};

const CODE_RE = /^[A-Z]{3}$/;
const TYPED_CODE_RE = /^[A-Za-z]{3}$/;
const SEARCH_DEBOUNCE_MS = 160;

const labelCache = new Map<string, string>();

function labelOf(city: string, code: string): string {
  return `${city} (${code})`;
}

async function lookupCityLabel(code: string): Promise<string | null> {
  const key = code.toUpperCase();
  const hit = labelCache.get(key);
  if (hit) return hit;
  const res = await apiFetch<{ cities: CityAirport[] }>(
    `/api/catalog/cities?q=${encodeURIComponent(key)}`,
  );
  if (!res.status || !Array.isArray(res.data?.cities)) return null;
  const city =
    res.data.cities.find((item) =>
      (item.airportCodes ?? []).some((itemCode) => itemCode.toUpperCase() === key),
    ) ??
    res.data.cities.find((item) =>
      (item.airports ?? []).some((airport) => airport.code.toUpperCase() === key),
    );
  if (!city) return null;
  const label = labelOf(city.city, key);
  labelCache.set(key, label);
  return label;
}

function buildGroups(cities: CityAirport[]): { groups: CityGroup[]; options: CityOption[] } {
  const groups: CityGroup[] = [];
  const options: CityOption[] = [];

  for (const city of cities) {
    const airports = Array.isArray(city.airports) ? city.airports : [];
    const codes = (city.airportCodes ?? [])
      .map((code) => code.toUpperCase())
      .filter((code) => CODE_RE.test(code));
    const primaryCode = codes[0] ?? (airports[0]?.code ?? "").toUpperCase();
    if (!CODE_RE.test(primaryCode)) continue;
    const primaryAirport =
      airports.find((airport) => airport.code.toUpperCase() === primaryCode) ?? airports[0];

    const items: { option: CityOption; index: number }[] = [];
    const push = (option: CityOption) => {
      items.push({ option, index: options.length });
      options.push(option);
    };

    push({
      key: `${city.id}:${primaryCode}`,
      code: primaryCode,
      city: city.city,
      country: city.country,
      countryCode: city.countryCode,
      name: primaryAirport?.name ?? city.city,
      isCityEntry: true,
      airport: primaryAirport,
    });

    for (const airport of airports) {
      const code = airport.code.toUpperCase();
      if (!CODE_RE.test(code) || code === primaryCode) continue;
      push({
        key: `${city.id}:${code}`,
        code,
        city: airport.city || city.city,
        country: city.country,
        countryCode: city.countryCode,
        name: airport.name,
        isCityEntry: false,
        airport,
      });
    }

    if (items.length === 0) continue;
    groups.push({
      id: city.id,
      city: city.city,
      country: city.country,
      countryCode: city.countryCode,
      airportCount: city.airportCount ?? codes.length,
      isPopular: Boolean(city.isPopular),
      items,
    });
  }

  return { groups, options };
}

export function AirportCombobox({
  id,
  label,
  value,
  onChange,
  placeholder = "City or airport",
  invalid = false,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (code: string, airport?: Airport) => void;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const listId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [resolved, setResolved] = useState<Record<string, string>>({});
  const [optionState, setOptionState] = useState<{ query: string | null; cities: CityAirport[] }>({
    query: null,
    cities: [],
  });
  const [loading, setLoading] = useState(false);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);
  const blurRef = useRef(0);
  const previousValueRef = useRef(value);

  const cachedLabel = value ? labelCache.get(value) : undefined;
  const selectedLabel = value
    ? (cachedLabel ?? resolved[value] ?? value)
    : "";
  const text = draft ?? selectedLabel;
  const query = draft === null ? "" : draft.trim();
  const pending = optionState.query !== query;
  const showLoading = loading || pending;
  const failed = !pending && failedQuery === query;

  const { groups, options } = useMemo(() => {
    if (pending) return { groups: [] as CityGroup[], options: [] as CityOption[] };
    return buildGroups(optionState.cities);
  }, [optionState.cities, pending]);

  const activeOption = open && activeIndex >= 0 ? options[activeIndex] : undefined;

  let statusText = "";
  if (open) {
    if (showLoading) statusText = "Searching cities.";
    else if (failed) statusText = "Could not load cities.";
    else if (groups.length === 0) statusText = "No cities found.";
    else statusText = `${groups.length} ${groups.length === 1 ? "city" : "cities"} found.`;
  }

  useEffect(() => {
    if (!value) return;
    previousValueRef.current = value;
    if (labelCache.has(value)) return;
    let cancelled = false;
    void lookupCityLabel(value).then((label) => {
      if (cancelled || !label) return;
      setResolved((current) => ({ ...current, [value]: label }));
    });
    return () => {
      cancelled = true;
    };
  }, [value]);

  useEffect(() => {
    const requestId = ++requestRef.current;
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      const res = await apiFetch<{ cities: CityAirport[] }>(
        `/api/catalog/cities?q=${encodeURIComponent(query)}`,
      );
      if (requestRef.current !== requestId) return;
      setLoading(false);
      setActiveIndex(-1);
      if (res.status && Array.isArray(res.data?.cities)) {
        setFailedQuery(null);
        setOptionState({ query, cities: res.data.cities });
      } else {
        setFailedQuery(query);
        setOptionState({ query, cities: [] });
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, query, retryToken]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const selectCode = (code: string, labelText: string, airport?: Airport) => {
    blurRef.current += 1;
    labelCache.set(code, labelText);
    setResolved((current) => ({ ...current, [code]: labelText }));
    setDraft(null);
    setOpen(false);
    setActiveIndex(-1);
    onChange(code, airport);
  };

  const commit = (option: CityOption) => {
    selectCode(option.code, labelOf(option.city, option.code), option.airport);
  };

  const resolveTypedCode = (raw: string) => {
    const token = ++blurRef.current;
    const code = raw.trim().toUpperCase();
    void lookupCityLabel(code).then((label) => {
      if (blurRef.current !== token) return;
      if (label) selectCode(code, label);
      else setDraft(null);
    });
  };

  const handleBlur = () => {
    setOpen(false);
    setActiveIndex(-1);
    if (draft === null) return;
    const trimmed = draft.trim();
    if (!trimmed) {
      setDraft(null);
      if (value) onChange("");
      return;
    }
    const lowered = trimmed.toLowerCase();
    const match =
      options.find((option) => option.code.toLowerCase() === lowered) ??
      options.find(
        (option) =>
          labelOf(option.city, option.code).toLowerCase() === lowered ||
          option.city.toLowerCase() === lowered,
      );
    if (match) {
      commit(match);
      return;
    }
    if (TYPED_CODE_RE.test(trimmed)) {
      resolveTypedCode(trimmed);
      return;
    }
    setDraft(null);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (options.length === 0) return;
      setActiveIndex((index) => (index < 0 ? 0 : Math.min(options.length - 1, index + 1)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (options.length === 0) return;
      setActiveIndex((index) => (index <= 0 ? options.length - 1 : index - 1));
    } else if (event.key === "Home" && open && options.length > 0) {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End" && open && options.length > 0) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    } else if (event.key === "Enter") {
      if (!open) return;
      event.preventDefault();
      if (failed) {
        setRetryToken((token) => token + 1);
        return;
      }
      if (activeOption) {
        commit(activeOption);
      } else if (draft !== null) {
        const trimmed = draft.trim();
        const lowered = trimmed.toLowerCase();
        const match = options.find(
          (option) =>
            option.code.toLowerCase() === lowered ||
            labelOf(option.city, option.code).toLowerCase() === lowered ||
            option.city.toLowerCase() === lowered,
        );
        if (match) commit(match);
        else if (TYPED_CODE_RE.test(trimmed)) resolveTypedCode(trimmed);
        else {
          setOpen(false);
          setActiveIndex(-1);
        }
      } else {
        setOpen(false);
        setActiveIndex(-1);
      }
    } else if (event.key === "Escape") {
      if (!open && draft === null) return;
      event.preventDefault();
      blurRef.current += 1;
      setOpen(false);
      setActiveIndex(-1);
      if (draft !== null) {
        setDraft(null);
        if (!value && previousValueRef.current) onChange(previousValueRef.current);
      }
    }
  };

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-[12.5px] font-semibold text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <MapPinIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-mute" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-haspopup="listbox"
          aria-autocomplete="list"
          aria-activedescendant={activeOption ? `${listId}-opt-${activeIndex}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          spellCheck={false}
          value={text}
          placeholder={placeholder}
          onFocus={() => {
            blurRef.current += 1;
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            blurRef.current += 1;
            setDraft(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
            if (value) onChange("");
          }}
          onBlur={handleBlur}
          onKeyDown={onKeyDown}
          className={`${inputClass} pl-10 ${invalid ? "border-clay ring-2 ring-clay/20" : ""}`}
        />
      </div>

      <p role="status" className="sr-only">
        {statusText}
      </p>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-2 max-h-[min(18rem,55vh)] w-full min-w-[260px] overflow-auto rounded-2xl border border-line bg-paper-soft p-1.5 shadow-[0_24px_50px_-20px_rgba(20,32,25,0.45)]"
        >
          {showLoading && (
            <div role="presentation" className="px-3 py-3 text-[13px] text-ink-mute">
              Looking up cities…
            </div>
          )}
          {!showLoading && failed && (
            <div role="presentation" className="px-3 py-3 text-[13px] text-clay">
              Could not load cities.{" "}
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setRetryToken((token) => token + 1)}
                className="font-bold underline underline-offset-2"
              >
                Retry
              </button>
            </div>
          )}
          {!showLoading && !failed && groups.length === 0 && (
            <div role="presentation" className="px-3 py-3 text-[13px] text-ink-mute">
              No cities match “{text}”.
            </div>
          )}
          {!showLoading &&
            !failed &&
            groups.map((group, groupIndex) => {
              const headerId = `${listId}-city-${groupIndex}`;
              return (
                <div
                  key={group.id}
                  role="group"
                  aria-labelledby={headerId}
                  className="pb-0.5"
                >
                  <div
                    id={headerId}
                    className="flex items-baseline justify-between gap-2 px-3 pt-2 pb-1"
                  >
                    <span className="eyebrow text-ink-mute">{group.city}</span>
                    <span className="text-[10px] font-bold tracking-[0.08em] text-ink-mute">
                      {group.countryCode}
                    </span>
                  </div>
                  {group.items.map(({ option, index }) => {
                    const active = index === activeIndex;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        id={`${listId}-opt-${index}`}
                        role="option"
                        aria-selected={active}
                        tabIndex={-1}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => commit(option)}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                          active ? "bg-paper-deep" : "hover:bg-paper-deep/70"
                        }`}
                      >
                        <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-[11px] font-extrabold tracking-wide text-ink">
                          {option.code}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-bold text-ink">
                            {option.isCityEntry ? option.city : option.name}
                          </span>
                          <span className="block truncate text-[12px] text-ink-mute">
                            {option.isCityEntry
                              ? group.airportCount > 1
                                ? `All ${group.city} airports · ${option.country}`
                                : `${option.name} · ${option.country}`
                              : `${option.city} · ${option.country}`}
                          </span>
                        </span>
                        {option.isCityEntry && group.isPopular && (
                          <span className="hidden shrink-0 rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-bold text-ink-soft sm:inline">
                            Popular
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
