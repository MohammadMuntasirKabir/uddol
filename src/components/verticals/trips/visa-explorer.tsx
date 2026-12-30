"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";

import { ArrowRightIcon, ChevronDownIcon } from "@/components/icons";
import { labelClass, secondaryButtonClass, selectClass } from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/format";

import { SampleStamp } from "./stamps";
import type { VisaListData, VisaListing } from "./types";

type LoadState = "loading" | "ready" | "error";

const LIST_LIMIT = 50;
const FACET_LIMIT = 100;
const NON_TYPE_TAGS = new Set(["ETA", "eVisa", "e-Visa"]);

function buildFacets(items: VisaListing[]): { countries: string[]; types: string[] } {
  const countries = new Set<string>();
  const types = new Set<string>();
  for (const item of items) {
    if (item.country) countries.add(item.country);
    for (const tag of item.tags) {
      if (NON_TYPE_TAGS.has(tag)) continue;
      if (tag.toLowerCase().includes("entry")) continue;
      types.add(tag);
    }
  }
  return {
    countries: Array.from(countries).sort((a, b) => a.localeCompare(b)),
    types: Array.from(types).sort((a, b) => a.localeCompare(b)),
  };
}

export function VisaExplorer() {
  const [country, setCountry] = useState("");
  const [visaType, setVisaType] = useState("");
  const [items, setItems] = useState<VisaListing[]>([]);
  const [total, setTotal] = useState(0);
  const [facets, setFacets] = useState<{ countries: string[]; types: string[] }>({
    countries: [],
    types: [],
  });
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const errorRef = useRef<HTMLDivElement>(null);

  const filtered = country !== "" || visaType !== "";

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ limit: String(LIST_LIMIT) });
    if (country) query.set("country", country);
    if (visaType) query.set("type", visaType);

    apiFetch<VisaListData>(`/api/visa?${query.toString()}`, { signal: controller.signal }).then(
      (res) => {
        if (controller.signal.aborted) return;
        if (res.status && res.data && Array.isArray(res.data.items)) {
          setItems(res.data.items);
          setTotal(typeof res.data.total === "number" ? res.data.total : res.data.items.length);
          setState("ready");
          return;
        }
        setItems([]);
        setTotal(0);
        setError(res.message || "We couldn't load the visa services. Please try again.");
        setState("error");
      },
    );

    return () => controller.abort();
  }, [country, visaType, reloadKey]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ limit: String(FACET_LIMIT) });
    apiFetch<VisaListData>(`/api/visa?${query.toString()}`, { signal: controller.signal }).then(
      (res) => {
        if (controller.signal.aborted) return;
        if (res.status && res.data && Array.isArray(res.data.items)) {
          setFacets(buildFacets(res.data.items));
        }
      },
    );
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (state === "error") errorRef.current?.focus();
  }, [state]);

  const beginLoad = () => {
    setState("loading");
    setError(null);
  };

  const applyCountry = (value: string) => {
    beginLoad();
    setCountry(value);
  };

  const applyType = (value: string) => {
    beginLoad();
    setVisaType(value);
  };

  const clearFilters = () => {
    beginLoad();
    setCountry("");
    setVisaType("");
  };

  const retry = () => {
    beginLoad();
    setReloadKey((key) => key + 1);
  };

  const countLabel =
    state === "loading"
      ? "Loading visa services…"
      : state === "error"
        ? "Visa services unavailable"
        : total === 0
          ? filtered
            ? "No visa services match your filters"
            : "No visa services in the sample catalogue"
          : `${total} ${total === 1 ? "visa service" : "visa services"} ${
              filtered
                ? `${total === 1 ? "matches" : "match"} your filters`
                : "in the sample catalogue"
            }`;

  return (
    <div>
      <div className="rounded-2xl border border-line bg-paper-soft p-4 md:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="w-full md:w-64">
            <label htmlFor="visa-country" className={labelClass}>
              Destination
            </label>
            <div className="relative">
              <select
                id="visa-country"
                value={country}
                onChange={(event) => applyCountry(event.target.value)}
                className={selectClass}
              >
                <option value="">All destinations</option>
                {facets.countries.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDownIcon
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute"
              />
            </div>
          </div>

          <div className="w-full md:w-48">
            <label htmlFor="visa-type" className={labelClass}>
              Visa type
            </label>
            <div className="relative">
              <select
                id="visa-type"
                value={visaType}
                onChange={(event) => applyType(event.target.value)}
                className={selectClass}
              >
                <option value="">All types</option>
                {facets.types.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <ChevronDownIcon
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute"
              />
            </div>
          </div>

          {filtered && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-12 items-center justify-center rounded-xl border border-line-strong px-4 text-[13px] font-bold text-ink transition hover:border-ink hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:ml-auto"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-ink-mute">Visa catalogue</p>
          <h2 className="mt-1 font-display text-[clamp(1.75rem,3.2vw,2.25rem)] leading-tight">
            Visa services
          </h2>
        </div>
        <p role="status" aria-live="polite" className="text-[13px] font-semibold text-ink-soft">
          {countLabel}
        </p>
      </div>

      {state === "loading" && <LoadingGrid />}

      {state === "error" && (
        <ErrorPanel
          panelRef={errorRef}
          message={error ?? "We couldn't load the visa services. Please try again."}
          onRetry={retry}
        />
      )}

      {state === "ready" && items.length === 0 && (
        <EmptyPanel filtered={filtered} onClear={clearFilters} />
      )}

      {state === "ready" && items.length > 0 && (
        <ul role="list" className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <VisaCard key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function VisaCard({ item }: { item: VisaListing }) {
  return (
    <li className="flex">
      <Link
        href={`/visa/${encodeURIComponent(item.id)}`}
        className="group flex h-full w-full flex-col rounded-2xl border border-line bg-paper-soft p-5 transition hover:border-ink hover:shadow-[4px_4px_0_0_var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow text-clay">{item.country}</p>
          <SampleStamp />
        </div>

        <h3 className="mt-3 font-display text-[24px] leading-[1.12] tracking-[-0.005em] text-ink">
          {item.title}
        </h3>

        {item.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-line bg-paper px-2.5 py-1 text-[11.5px] font-semibold text-ink-soft"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto">
          <div className="dashed-rule my-4" />
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">
                From · per traveller
              </p>
              <p className="mt-1 font-display text-[27px] leading-none text-ink">
                {formatMoney(item.priceFrom.amount, item.priceFrom.currency)}
              </p>
            </div>
            <span className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-bold text-ink group-hover:text-clay">
              View checklist
              <ArrowRightIcon className="h-4 w-4" />
            </span>
          </div>
        </div>
      </Link>
    </li>
  );
}

function LoadingGrid() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="mt-5">
      <span className="sr-only">Loading visa services…</span>
      <div aria-hidden="true" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((key) => (
          <div key={key} className="rounded-2xl border border-line bg-paper-soft p-5">
            <div className="skeleton h-3 w-24 rounded-full" />
            <div className="skeleton mt-4 h-7 w-11/12 rounded" />
            <div className="skeleton mt-4 h-4 w-3/4 rounded" />
            <div className="dashed-rule my-5" />
            <div className="skeleton h-8 w-1/2 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyPanel({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  return (
    <div
      role="status"
      className="mt-5 rounded-2xl border border-dashed border-line-strong bg-paper-soft/70 px-6 py-10 text-center"
    >
      <p className="eyebrow text-ink-mute">No matches</p>
      <h3 className="mt-2 font-display text-[clamp(1.6rem,3vw,2rem)] leading-tight">
        {filtered ? "No visa services for these filters." : "No visa services in the sample catalogue."}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-ink-soft">
        {filtered
          ? "Try another destination or visa type, or clear the filters to see every sample service."
          : "No visa services are loaded right now. Please try again shortly."}
      </p>
      {filtered && (
        <button type="button" onClick={onClear} className={`${secondaryButtonClass} mt-5`}>
          Clear filters
        </button>
      )}
    </div>
  );
}

function ErrorPanel({
  message,
  onRetry,
  panelRef,
}: {
  message: string;
  onRetry: () => void;
  panelRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="alert"
      className="mt-5 rounded-2xl border border-clay/40 bg-paper-soft p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:p-8"
    >
      <p className="eyebrow text-clay">Couldn&apos;t load visa services</p>
      <h3 className="mt-2 font-display text-[clamp(1.6rem,3vw,2rem)] leading-tight">
        The sample catalogue didn&apos;t answer.
      </h3>
      <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-ink-soft">{message}</p>
      <button type="button" onClick={onRetry} className={`${secondaryButtonClass} mt-5`}>
        Try again
      </button>
    </div>
  );
}
