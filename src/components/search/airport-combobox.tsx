"use client";

import { useEffect, useId, useRef, useState } from "react";

import { MapPinIcon } from "@/components/icons";
import { inputClass } from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import type { Airport } from "@/lib/types";

const cache = new Map<string, Airport>();

function labelOf(airport: Airport): string {
  return `${airport.city} (${airport.code})`;
}

export function AirportCombobox({
  id,
  label,
  value,
  onChange,
  placeholder = "City or airport",
  invalid = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (code: string, airport?: Airport) => void;
  placeholder?: string;
  invalid?: boolean;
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

  const cached = value ? cache.get(value) : undefined;
  const selectedLabel = value ? (cached ? labelOf(cached) : (resolved[value] ?? value)) : "";
  const text = draft ?? selectedLabel;
  const query = draft === null ? "" : draft.trim();
  const pending = optionState.query !== query;
  const options = pending ? [] : optionState.items;
  const showLoading = loading || pending;
  const failed = failedQuery === query;

  useEffect(() => {
    if (!value || cache.has(value)) return;
    let cancelled = false;
    apiFetch<{ airports: Airport[] }>(`/api/catalog/airports?q=${encodeURIComponent(value)}`).then(
      (res) => {
        if (cancelled || !res.status || !res.data) return;
        const match = res.data.airports.find((a) => a.code.toUpperCase() === value.toUpperCase());
        if (match) {
          cache.set(match.code, match);
          setResolved((current) => ({ ...current, [match.code]: labelOf(match) }));
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [value]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      const res = await apiFetch<{ airports: Airport[] }>(
        `/api/catalog/airports?q=${encodeURIComponent(query)}`,
      );
      if (cancelled) return;
      setLoading(false);
      if (res.status && res.data) {
        setFailedQuery(null);
        setOptionState({ query, items: res.data.airports });
      } else {
        setFailedQuery(query);
        setOptionState({ query, items: [] });
      }
      setActiveIndex(-1);
    }, 160);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const commit = (airport: Airport) => {
    cache.set(airport.code, airport);
    setResolved((current) => ({ ...current, [airport.code]: labelOf(airport) }));
    setDraft(null);
    setOpen(false);
    onChange(airport.code, airport);
  };

  const handleBlur = () => {
    setOpen(false);
    if (draft === null) return;
    const trimmed = draft.trim();
    if (!trimmed) {
      setDraft(null);
      if (value) onChange("");
      return;
    }
    const lowered = trimmed.toLowerCase();
    const match =
      options.find((a) => a.code.toLowerCase() === lowered) ??
      options.find((a) => labelOf(a).toLowerCase() === lowered || a.city.toLowerCase() === lowered);
    if (match) {
      commit(match);
    } else {
      setDraft(null);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === "Enter") {
      if (open && activeIndex >= 0 && options[activeIndex]) {
        event.preventDefault();
        commit(options[activeIndex]);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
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
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          spellCheck={false}
          value={text}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setDraft(event.target.value);
            setOpen(true);
            if (value) onChange("");
          }}
          onBlur={handleBlur}
          onKeyDown={onKeyDown}
          className={`${inputClass} pl-10 ${invalid ? "border-clay ring-2 ring-clay/20" : ""}`}
        />
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-30 mt-2 max-h-72 w-full min-w-[260px] overflow-auto rounded-2xl border border-line bg-paper-soft p-1.5 shadow-[0_24px_50px_-20px_rgba(20,32,25,0.45)]"
        >
          {showLoading && (
            <li className="px-3 py-3 text-[13px] text-ink-mute">Looking up airports…</li>
          )}
          {!showLoading && failed && (
            <li className="px-3 py-3 text-[13px] text-clay">
              Could not load airports. Is the API running?
            </li>
          )}
          {!showLoading && !failed && options.length === 0 && (
            <li className="px-3 py-3 text-[13px] text-ink-mute">No airports match “{text}”.</li>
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
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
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
