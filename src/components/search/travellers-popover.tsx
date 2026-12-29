"use client";

import { useEffect, useRef, useState } from "react";

import { ChevronDownIcon, UsersIcon } from "@/components/icons";
import { inputClass } from "@/components/ui/styles";
import { CABIN_OPTIONS } from "@/lib/search-query";
import type { CabinClass } from "@/lib/types";

type Pax = { adults: number; children: number; infants: number; cabin: CabinClass };

const ROWS: { key: "adults" | "children" | "infants"; label: string; hint: string; min: number; max: number }[] = [
  { key: "adults", label: "Adults", hint: "12 years and older", min: 1, max: 9 },
  { key: "children", label: "Children", hint: "2–11 years", min: 0, max: 8 },
  { key: "infants", label: "Infants", hint: "Under 2 years", min: 0, max: 4 },
];

export function TravellersPopover({
  value,
  onChange,
}: {
  value: Pax;
  onChange: (patch: Partial<Pax>) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const total = value.adults + value.children + value.infants;
  const cabinLabel = CABIN_OPTIONS.find((c) => c.value === value.cabin)?.label ?? "Economy";

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative w-full min-w-0 sm:flex-1 sm:basis-[200px] lg:w-[226px] lg:flex-none">
      <span className="mb-1.5 block text-[12.5px] font-semibold text-ink-soft">Travellers</span>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`${inputClass} flex items-center gap-2 text-left`}
      >
        <UsersIcon className="h-[18px] w-[18px] shrink-0 text-ink-mute" />
        <span className="min-w-0 flex-1 truncate text-[14px]">
          {total} {total === 1 ? "traveller" : "travellers"} · {cabinLabel}
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-ink-mute transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Travellers and cabin class"
          className="absolute right-0 top-full z-30 mt-2 w-[300px] max-w-[85vw] rounded-2xl border border-line bg-paper-soft p-4 shadow-[0_24px_50px_-20px_rgba(20,32,25,0.45)]"
        >
          <div className="space-y-4">
            {ROWS.map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[14px] font-bold text-ink">{row.label}</p>
                  <p className="text-[12px] text-ink-mute">{row.hint}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label={`Remove one ${row.label.toLowerCase()}`}
                    disabled={value[row.key] <= row.min}
                    onClick={() => onChange({ [row.key]: value[row.key] - 1 })}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-ink/25 text-lg leading-none text-ink transition hover:border-ink hover:bg-paper-deep disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-[14px] font-extrabold tabular-nums">
                    {value[row.key]}
                  </span>
                  <button
                    type="button"
                    aria-label={`Add one ${row.label.toLowerCase()}`}
                    disabled={value[row.key] >= row.max}
                    onClick={() => onChange({ [row.key]: value[row.key] + 1 })}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-ink/25 text-lg leading-none text-ink transition hover:border-ink hover:bg-paper-deep disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-line pt-4">
            <label htmlFor="cabin-select" className="mb-1.5 block text-[12.5px] font-semibold text-ink-soft">
              Cabin class
            </label>
            <select
              id="cabin-select"
              value={value.cabin}
              onChange={(event) => onChange({ cabin: event.target.value as CabinClass })}
              className={`${inputClass} h-11`}
            >
              {CABIN_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-4 h-10 w-full rounded-full bg-ink text-[13px] font-bold text-paper transition hover:bg-marigold hover:text-ink"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}
