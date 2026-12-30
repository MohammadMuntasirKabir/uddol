"use client";

import { useEffect, useId, useRef, useState } from "react";

import { ChevronDownIcon, CloseIcon, UsersIcon } from "@/components/icons";
import { inputClass } from "@/components/ui/styles";
import { pluralize } from "@/lib/format";
import { CABIN_OPTIONS } from "@/lib/search-query";
import type { CabinClass } from "@/lib/types";

type Pax = { adults: number; children: number; infants: number; cabin: CabinClass };

const ROWS: {
  key: "adults" | "children" | "infants";
  label: string;
  one: string;
  hint: string;
  min: number;
  max: number;
}[] = [
  { key: "adults", label: "Adults", one: "adult", hint: "12 years and older", min: 1, max: 9 },
  { key: "children", label: "Children", one: "child", hint: "2–11 years", min: 0, max: 8 },
  { key: "infants", label: "Infants", one: "infant", hint: "Under 2 years", min: 0, max: 4 },
];

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const SHEET_QUERY = "(max-width: 639px)";
const PANEL_GAP = 10;

export function TravellersPopover({
  value,
  onChange,
  triggerId,
}: {
  value: Pax;
  onChange: (patch: Partial<Pax>) => void;
  triggerId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [placement, setPlacement] = useState<"bottom" | "top">("bottom");
  const [maxHeight, setMaxHeight] = useState<number>();
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const headingId = useId();
  const cabinId = useId();

  const total = value.adults + value.children + value.infants;
  const atTotalCap = total >= 9;
  const canAdd = (key: "adults" | "children" | "infants", max: number): boolean => {
    if (value[key] >= max || atTotalCap) return false;
    if (key === "infants" && value.infants >= value.adults) return false;
    return true;
  };
  const canRemove = (key: "adults" | "children" | "infants", min: number): boolean => {
    if (value[key] <= min) return false;
    if (key === "adults" && value.adults - 1 < value.infants) return false;
    return true;
  };
  const cabinLabel = CABIN_OPTIONS.find((c) => c.value === value.cabin)?.label ?? "Economy";
  const summary = `${value.adults} ${pluralize(value.adults, "adult")}, ${value.children} ${pluralize(
    value.children,
    "child",
    "children",
  )}, ${value.infants} ${pluralize(value.infants, "infant")} · ${cabinLabel}`;

  const close = (restoreFocus = true) => {
    setOpen(false);
    setMaxHeight(undefined);
    if (restoreFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    const media = window.matchMedia(SHEET_QUERY);
    const apply = () => setSheet(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const wrap = wrapRef.current;
    panel?.focus({ preventScroll: true });

    const onPointerDown = (event: MouseEvent) => {
      if (wrap?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !sheet || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), select:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, sheet]);

  useEffect(() => {
    if (!open || sheet) return;
    const measure = () => {
      const panel = panelRef.current;
      const trigger = triggerRef.current;
      if (!panel || !trigger) return;
      const rect = trigger.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - PANEL_GAP;
      const above = rect.top - PANEL_GAP;
      const needed = panel.scrollHeight;
      const next = below >= needed || below >= above ? "bottom" : "top";
      setPlacement(next);
      setMaxHeight(Math.max(160, Math.floor(next === "bottom" ? below : above)));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open, sheet]);

  useEffect(() => {
    if (!open || !sheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open, sheet]);

  const placementClass =
    placement === "top" ? "sm:bottom-full sm:mb-2" : "sm:top-full sm:bottom-auto sm:mt-2";

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <span className="mb-1.5 block text-[12.5px] font-semibold text-ink-soft">Travellers</span>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`${inputClass} flex items-center gap-2 text-left`}
      >
        <UsersIcon className="h-[18px] w-[18px] shrink-0 text-ink-mute" />
        <span className="min-w-0 flex-1 truncate text-[13px] sm:text-[14px]">
          <span className="sr-only">Travellers and cabin class: </span>
          {total} {total === 1 ? "traveller" : "travellers"}
          <span className="hidden sm:inline" aria-hidden="true">
            {" "}
            · {cabinLabel}
          </span>
          <span className="sr-only">, {cabinLabel}</span>
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-ink-mute transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <>
          <div
            aria-hidden="true"
            onClick={() => close()}
            className="fixed inset-0 z-40 bg-ink/45 sm:hidden"
          />
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal={sheet || undefined}
            aria-labelledby={headingId}
            tabIndex={-1}
            style={sheet ? undefined : { maxHeight }}
            className={`fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[24px] border-t border-line-strong bg-paper-soft p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-18px_40px_-20px_rgba(20,32,25,0.45)] outline-none sm:absolute sm:inset-x-auto sm:right-0 sm:z-30 sm:w-[320px] sm:max-w-[calc(100vw-2rem)] sm:overflow-y-auto sm:rounded-2xl sm:border sm:border-line sm:p-4 sm:shadow-[0_24px_50px_-20px_rgba(20,32,25,0.45)] ${placementClass}`}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2
                id={headingId}
                className="font-display text-[24px] leading-none tracking-[-0.01em] text-ink"
              >
                Travellers
              </h2>
              <button
                type="button"
                onClick={() => close()}
                aria-label="Close travellers"
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-paper text-ink transition hover:border-ink hover:bg-paper-deep sm:h-9 sm:w-9 ${FOCUS_RING}`}
              >
                <CloseIcon className="h-[18px] w-[18px]" />
              </button>
            </div>
            <p className="mb-4 text-[12px] leading-snug text-ink-mute">
              Up to 9 travellers in total. Each infant needs an adult beside them.
            </p>

            <p role="status" className="sr-only">
              {summary}
            </p>

            <div className="space-y-4">
              {ROWS.map((row) => (
                <div
                  key={row.key}
                  role="group"
                  aria-label={`${row.label}, ${row.hint}`}
                  className="flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-[14px] font-bold text-ink">{row.label}</p>
                    <p className="text-[12px] text-ink-mute">{row.hint}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Remove one ${row.one}`}
                      disabled={!canRemove(row.key, row.min)}
                      onClick={() => onChange({ [row.key]: value[row.key] - 1 })}
                      className={`flex h-11 w-11 items-center justify-center rounded-full border border-line-strong text-lg leading-none text-ink transition hover:border-ink hover:bg-paper-deep disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
                    >
                      −
                    </button>
                    <span className="w-5 text-center text-[14px] font-extrabold tabular-nums text-ink">
                      {value[row.key]}
                    </span>
                    <button
                      type="button"
                      aria-label={`Add one ${row.one}`}
                      disabled={!canAdd(row.key, row.max)}
                      onClick={() => onChange({ [row.key]: value[row.key] + 1 })}
                      className={`flex h-11 w-11 items-center justify-center rounded-full border border-line-strong text-lg leading-none text-ink transition hover:border-ink hover:bg-paper-deep disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-line pt-4">
              <label
                htmlFor={cabinId}
                className="mb-1.5 block text-[12.5px] font-semibold text-ink-soft"
              >
                Cabin class
              </label>
              <select
                id={cabinId}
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
              onClick={() => close()}
              className={`mt-4 inline-flex h-11 w-full items-center justify-center rounded-full bg-ink text-[13px] font-bold text-paper transition hover:bg-marigold hover:text-ink ${FOCUS_RING}`}
            >
              Done
            </button>
          </div>
        </>
      )}
    </div>
  );
}
