"use client";

import { useEffect, useId, useRef, useState } from "react";

import { MapPinIcon } from "@/components/icons";
import { inputClass } from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import type { Airport } from "@/lib/types";

const cache = new Map<string, Airport>();
const EXACT_CODE = /^[A-Za-z]{3}$/;
const SEARCH_DEBOUNCE_MS = 160;

function labelOf(airport: Airport): string {
  return `${airport.city} (${airport.code})`;
}

async function lookupAirport(code: string): Promise<Airport | null> {
  const key = code.toUpperCase();
  const hit = cache.get(key);
  if (hit) return hit;
  const res = await apiFetch<{ airports: Airport[] }>(
    `/api/catalog/airports?q=${encodeURIComponent(key)}`,
  );
  if (!res.status || !res.data?.airports) return null;
  const match = res.data.airports.find((airport) => airport.code.toUpperCase() === key);
  if (match) cache.set(match.code, match);
  return match ?? null;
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
  const [optionState, setOptionState] = useState<{ query: string; items: Airport[] }>({
    query: "",
    items: [],
  });
  const [loading, setLoading] = useState(false);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);
  const blurRef = useRef(0);

  const cached = value ? cache.get(value) : undefined;
  const selectedLabel = value ? (cached ? labelOf(cached) : (resolved[value] ?? value)) : "";
  const text = draft ?? selectedLabel;
  const query = draft === null ? "" : draft.trim();
  const pending = optionState.query !== query;
  const options = pending ? [] : optionState.items;
  const showLoading = loading || pending;
  const failed = failedQuery === query;
  const activeOption = open && activeIndex >= 0 ? options[activeIndex] : undefined;

  let statusText = "";
  if (open) {
    if (showLoading) statusText = "Searching airports.";
    else if (failed) statusText = "Could not load airports.";
    else if (options.length === 0) statusText = "No airports found.";
    else statusText = `${options.length} ${options.length === 1 ? "airport" : "airports"} found.`;
  }

  useEffect(() => {
    if (!value || cache.has(value)) return;
    let cancelled = false;
    void lookupAirport(value).then((match) => {
      if (cancelled || !match) return;
      setResolved((current) => ({ ...current, [match.code]: labelOf(match) }));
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
      const res = await apiFetch<{ airports: Airport[] }>(
        `/api/catalog/airports?q=${encodeURIComponent(query)}`,
      );
      if (requestRef.current !== requestId) return;
      setLoading(false);
      setActiveIndex(-1);
      if (res.status && res.data?.airports) {
        setFailedQuery(null);
        setOptionState({ query, items: res.data.airports });
      } else {
        setFailedQuery(query);
        setOptionState({ query, items: [] });
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [open, query]);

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

  const commit = (airport: Airport) => {
    blurRef.current += 1;
    cache.set(airport.code, airport);
    setResolved((current) => ({ ...current, [airport.code]: labelOf(airport) }));
    setDraft(null);
    setOpen(false);
    setActiveIndex(-1);
    onChange(airport.code, airport);
  };

  const resolveTypedCode = (raw: string) => {
    const token = ++blurRef.current;
    void lookupAirport(raw.trim()).then((found) => {
      if (blurRef.current !== token) return;
      if (found) commit(found);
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
      options.find((airport) => airport.code.toLowerCase() === lowered) ??
      options.find(
        (airport) => labelOf(airport).toLowerCase() === lowered || airport.city.toLowerCase() === lowered,
      );
    if (match) {
      commit(match);
      return;
    }
    if (EXACT_CODE.test(trimmed)) {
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
      if (activeOption) {
        commit(activeOption);
      } else if (draft !== null && EXACT_CODE.test(draft.trim())) {
        resolveTypedCode(draft);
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
      setDraft(null);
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
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-2 max-h-[min(18rem,55vh)] w-full min-w-[260px] overflow-auto rounded-2xl border border-line bg-paper-soft p-1.5 shadow-[0_24px_50px_-20px_rgba(20,32,25,0.45)]"
        >
          {showLoading && (
            <li role="presentation" className="px-3 py-3 text-[13px] text-ink-mute">
              Looking up airports…
            </li>
          )}
          {!showLoading && failed && (
            <li role="presentation" className="px-3 py-3 text-[13px] text-clay">
              Could not load airports. Check your connection and try again.
            </li>
          )}
          {!showLoading && !failed && options.length === 0 && (
            <li role="presentation" className="px-3 py-3 text-[13px] text-ink-mute">
              No airports match “{text}”.
            </li>
          )}
          {!showLoading &&
            options.map((airport, index) => (
              <li key={airport.code} role="none">
                <button
                  type="button"
                  id={`${listId}-opt-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => commit(airport)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                    index === activeIndex ? "bg-paper-deep" : "hover:bg-paper-deep/70"
                  }`}
                >
                  <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-[11px] font-extrabold tracking-wide text-ink">
                    {airport.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold text-ink">
                      {airport.city}
                    </span>
                    <span className="block truncate text-[12px] text-ink-mute">
                      {airport.name} · {airport.country}
                    </span>
                  </span>
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
