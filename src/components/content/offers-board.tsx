"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { ArrowRightIcon, SparkIcon } from "@/components/icons";
import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import { formatDateShort, isStrictIsoDate } from "@/lib/format";

import { HonestyStamp } from "./honesty-stamp";
import {
  OFFER_FILTERS,
  OFFER_TYPE_LABELS,
  normalizeOffersPayload,
  type Offer,
  type OfferFilter,
} from "./offer-types";

type LoadStatus = "ready" | "loading" | "error";

function CtaLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

function OfferCard({ offer }: { offer: Offer }) {
  const hasWindow = Boolean(offer.validFrom || offer.validUntil);
  return (
    <article className="flex h-full flex-col rounded-2xl border border-ink/80 bg-paper-soft p-6 shadow-[4px_4px_0_0_var(--color-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="eyebrow text-clay">{OFFER_TYPE_LABELS[offer.type]}</span>
        <HonestyStamp tone="sample">Sample</HonestyStamp>
      </div>

      <h2 className="mt-4 font-display text-[26px] leading-[1.1] tracking-[-0.005em]">
        {offer.title}
      </h2>
      {offer.body && (
        <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-ink-soft">{offer.body}</p>
      )}

      {offer.promoCode && (
        <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="eyebrow text-ink-mute">Promo code</span>
          <span className="inline-flex items-center rounded-lg border border-dashed border-ink/40 bg-paper px-2.5 py-1 text-[12px] font-extrabold tracking-[0.08em] text-ink">
            {offer.promoCode}
          </span>
          <span className="text-[11.5px] font-semibold text-clay">Not redeemable</span>
        </div>
      )}

      <div className="dashed-rule my-5" />

      <div className="space-y-1 text-[12px] font-semibold text-ink-soft">
        {hasWindow ? (
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            {offer.validFrom && isStrictIsoDate(offer.validFrom) && (
              <span>
                <span className="font-medium text-ink-mute">From </span>
                {formatDateShort(offer.validFrom)}
              </span>
            )}
            {offer.validUntil && isStrictIsoDate(offer.validUntil) && (
              <span>
                <span className="font-medium text-ink-mute">Expires </span>
                {formatDateShort(offer.validUntil)}
              </span>
            )}
          </p>
        ) : (
          <p className="text-ink-mute">Sample window to be confirmed</p>
        )}
      </div>

      {offer.cta?.label && offer.cta.href && (
        <CtaLink href={offer.cta.href} className={`${secondaryButtonClass} mt-5 w-full`}>
          {offer.cta.label}
          <ArrowRightIcon className="h-4 w-4" />
        </CtaLink>
      )}

      {offer.terms && (
        <p className="mt-4 text-[11.5px] leading-relaxed text-ink-mute">{offer.terms}</p>
      )}
    </article>
  );
}

function CardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-paper-soft p-6" aria-hidden>
      <div className="skeleton h-3 w-20 rounded-full" />
      <div className="skeleton mt-6 h-7 w-4/5 rounded-lg" />
      <div className="skeleton mt-3 h-4 w-full rounded" />
      <div className="skeleton mt-2 h-4 w-2/3 rounded" />
      <div className="skeleton mt-8 h-11 w-full rounded-xl" />
    </div>
  );
}

export function OffersBoard({
  initialFilter,
  initialOffers,
  initialTotal,
  initialError,
}: {
  initialFilter: OfferFilter;
  initialOffers: Offer[];
  initialTotal: number;
  initialError: string | null;
}) {
  const uid = useId();
  const [active, setActive] = useState<OfferFilter>(initialFilter);
  const [offers, setOffers] = useState<Offer[]>(initialOffers);
  const [total, setTotal] = useState(initialTotal);
  const [status, setStatus] = useState<LoadStatus>(initialError ? "error" : "ready");
  const [error, setError] = useState<string | null>(initialError);
  const abortRef = useRef<AbortController | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (status === "error") errorRef.current?.focus();
  }, [status]);

  async function load(filter: OfferFilter) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setError(null);

    const typeQuery = filter === "all" ? "" : `&type=${filter}`;
    const result = await apiFetch<unknown>(`/api/content/offers?page=1&limit=50${typeQuery}`, {
      signal: controller.signal,
    });
    if (controller.signal.aborted) return;

    const payload = result.status ? normalizeOffersPayload(result.data) : null;
    if (payload) {
      setOffers(payload.offers);
      setTotal(payload.total);
      setStatus("ready");
      return;
    }

    setOffers([]);
    setTotal(0);
    setStatus("error");
    setError(
      result.status
        ? "The offer service sent an unexpected response. Please try again."
        : result.message || "We couldn't load offers just now. Please try again.",
    );
  }

  function selectFilter(filter: OfferFilter) {
    if (filter === active) return;
    setActive(filter);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (filter === "all") url.searchParams.delete("type");
      else url.searchParams.set("type", filter);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }

    void load(filter);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let target: number | null = null;
    if (event.key === "ArrowRight") target = (index + 1) % OFFER_FILTERS.length;
    else if (event.key === "ArrowLeft") target = (index - 1 + OFFER_FILTERS.length) % OFFER_FILTERS.length;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = OFFER_FILTERS.length - 1;
    if (target === null) return;

    event.preventDefault();
    const next = OFFER_FILTERS[target];
    selectFilter(next.value);
    tabRefs.current[target]?.focus();
  }

  const panelId = `${uid}-panel`;

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
        <div
          role="tablist"
          aria-label="Filter offers by type"
          className="flex flex-wrap gap-2"
        >
          {OFFER_FILTERS.map((filter, index) => {
            const selected = active === filter.value;
            return (
              <button
                key={filter.value}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${filter.value}`}
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectFilter(filter.value)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                  selected
                    ? "border-ink bg-ink text-paper"
                    : "border-line-strong bg-paper text-ink-soft hover:border-ink hover:text-ink"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>

        <p role="status" aria-live="polite" className="text-[12.5px] leading-relaxed text-ink-soft">
          {status === "ready" && (
            <>
              Showing{" "}
              <strong className="font-bold text-ink">
                {offers.length < total ? `${offers.length} of ${total}` : total}
              </strong>{" "}
              {total === 1 ? "sample offer" : "sample offers"}
              {active !== "all" ? ` in ${OFFER_FILTERS.find((f) => f.value === active)?.label}` : ""}.
            </>
          )}
          {status === "loading" && "Loading sample offers…"}
          {status === "error" && "Offers unavailable"}
        </p>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${active}`}
        aria-busy={status === "loading"}
        className="mt-8"
      >
        {status === "loading" && (
          <div aria-busy="true">
            <p role="status" className="sr-only">
              Loading sample offers. Please wait.
            </p>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <CardSkeleton key={index} />
              ))}
            </div>
          </div>
        )}

        {status === "error" && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="rounded-2xl border border-clay/50 bg-paper-soft p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:p-8"
          >
            <p className="eyebrow text-clay">Offers unavailable</p>
            <h2 className="mt-3 font-display text-[28px] leading-tight">
              We couldn&apos;t load the offer board.
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-ink-soft">
              {error ?? "The offer service did not respond. Check your connection and try again."}
            </p>
            <button
              type="button"
              onClick={() => void load(active)}
              className={`${primaryButtonClass} mt-5`}
            >
              Try again
            </button>
          </div>
        )}

        {status === "ready" && offers.length === 0 && (
          <div
            role="status"
            className="rounded-2xl border border-dashed border-line-strong bg-paper-soft p-6 md:p-8"
          >
            <p className="eyebrow flex items-center gap-2 text-ink-mute">
              <SparkIcon className="h-4 w-4 text-marigold-deep" /> Nothing here yet
            </p>
            <h2 className="mt-3 font-display text-[28px] leading-tight">
              {active === "all"
                ? "No sample offers to show yet."
                : "No sample offers in this category."}
            </h2>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-ink-soft">
              {active === "all"
                ? "The board changes as sample offers are added. Search sample flights while offers take shape."
                : "The board changes as sample offers are added. Try another category, or search sample flights while offers take shape."}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              {active !== "all" && (
                <button
                  type="button"
                  onClick={() => selectFilter("all")}
                  className={secondaryButtonClass}
                >
                  Show all offers
                </button>
              )}
              <Link href="/flights" className={primaryButtonClass}>
                Search flights <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}

        {status === "ready" && offers.length > 0 && (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {offers.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
