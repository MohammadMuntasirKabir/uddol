"use client";

import { useEffect, useRef, useState } from "react";

import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { apiFetch, putJson } from "@/lib/api";
import { formatMoney, pluralize } from "@/lib/format";
import type { Booking, BookingAddOn, BookingPrice } from "@/lib/types";

import { failureOf } from "./api-failure";
import { HonestyStamp, Notice } from "./ui";

function typeLabel(type: string): string {
  if (!type) return "Extra";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function StepAddOns({
  booking,
  onContinue,
  onBack,
  onExpired,
  onAuthRequired,
}: {
  booking: Booking;
  onContinue: (booking: Booking) => void;
  onBack: () => void;
  onExpired: (message?: string) => void;
  onAuthRequired: () => void;
}) {
  const [catalog, setCatalog] = useState<BookingAddOn[] | null>(null);
  const [currency, setCurrency] = useState(booking.price.currency || "BDT");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadToken, setLoadToken] = useState(0);
  const [selected, setSelected] = useState<string[]>(() =>
    (booking.addOns ?? []).map((addOn) => addOn.code),
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (saveError) alertRef.current?.focus();
  }, [saveError]);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ items: BookingAddOn[]; currency: string }>(
      `/api/bookings/${encodeURIComponent(booking.bookingId)}/add-ons`,
    ).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.status && res.data && Array.isArray(res.data.items)) {
        const items = res.data.items;
        setCatalog(items);
        if (res.data.currency) setCurrency(res.data.currency);
        setSelected((previous) =>
          previous.filter((code) => items.some((item) => item.code === code)),
        );
        return;
      }
      const failure = failureOf(res);
      if (failure.kind === "auth") {
        onAuthRequired();
        return;
      }
      if (failure.kind === "expired" || failure.kind === "not_found") {
        onExpired(failure.message);
        return;
      }
      setLoadError(failure.message || "We couldn't load optional extras.");
    });
    return () => {
      cancelled = true;
    };
  }, [booking.bookingId, loadToken, onAuthRequired, onExpired]);

  const toggle = (code: string) => {
    setSelected((previous) =>
      previous.includes(code) ? previous.filter((item) => item !== code) : [...previous, code],
    );
  };

  const selectedTotal = (catalog ?? []).reduce(
    (sum, item) => (selected.includes(item.code) ? sum + item.price : sum),
    0,
  );
  const fareSubtotal =
    booking.price.base + booking.price.tax + booking.price.fees - booking.price.discount;
  const previewTotal = fareSubtotal + selectedTotal;
  const hasSelection = selected.length > 0;

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !catalog) return;
    setSaving(true);
    setSaveError(null);
    const res = await putJson<{ addOns: BookingAddOn[]; price: BookingPrice }>(
      `/api/bookings/${encodeURIComponent(booking.bookingId)}/add-ons`,
      { selections: selected.map((code) => ({ code })) },
    );
    if (!res.status || !res.data) {
      setSaving(false);
      const failure = failureOf(res);
      if (failure.kind === "auth") {
        onAuthRequired();
        return;
      }
      if (
        failure.kind === "expired" ||
        failure.kind === "conflict" ||
        failure.kind === "not_found"
      ) {
        onExpired(failure.message);
        return;
      }
      setSaveError(failure.message);
      return;
    }
    setSaving(false);
    onContinue({
      ...booking,
      addOns: res.data.addOns ?? [],
      price: res.data.price ?? booking.price,
    });
  };

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6"
      >
        <span className="sr-only">Loading optional extras…</span>
        <div aria-hidden="true" className="space-y-3">
          <span className="skeleton block h-4 w-32 rounded" />
          <span className="skeleton block h-16 rounded-xl" />
          <span className="skeleton block h-16 rounded-xl" />
          <span className="skeleton block h-16 rounded-xl" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-clay/40 bg-paper-soft p-5 text-[13px] leading-relaxed text-clay md:p-6"
      >
        <p className="font-extrabold">We couldn&apos;t load optional extras.</p>
        <p className="mt-1">{loadError}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              setLoadToken((token) => token + 1);
            }}
            className={primaryButtonClass}
          >
            Try again
          </button>
          <button type="button" onClick={onBack} className={secondaryButtonClass}>
            <ArrowLeftIcon className="h-4 w-4" /> Back to travellers
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={save} noValidate aria-busy={saving} className="space-y-4">
      {saveError && (
        <div
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] leading-relaxed text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {saveError}
        </div>
      )}

      <Notice tone="info" title="Optional extras">
        Choose only what you need. Extras are priced per selection, saved to your booking, and
        included in the total before payment.
      </Notice>

      <fieldset className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6">
        <legend className="sr-only">Optional extras</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-extrabold">Extras for this booking</h3>
          <HonestyStamp>Optional</HonestyStamp>
        </div>

        {catalog && catalog.length > 0 ? (
          <div className="mt-4 space-y-2.5">
            {catalog.map((item) => {
              const inputId = `addon-${item.code}`;
              const checked = selected.includes(item.code);
              return (
                <label
                  key={item.code}
                  htmlFor={inputId}
                  className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                    checked
                      ? "border-ink bg-paper shadow-[2px_2px_0_0_var(--color-ink)]"
                      : "border-line bg-paper-soft hover:border-line-strong"
                  }`}
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(item.code)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-ink)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold text-ink">{item.label}</span>
                    <span className="block text-[12px] text-ink-soft">
                      {typeLabel(item.type)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold tabular-nums text-ink">
                    {formatMoney(item.price, item.currency || currency)}
                  </span>
                </label>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
            No optional extras are available for this booking. You can continue to payment.
          </p>
        )}
      </fieldset>

      <div className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)]">
        <p className="eyebrow text-ink-soft">Running total</p>
        <dl className="mt-3 space-y-2 text-[13px]">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Fare (base, tax &amp; fees)</dt>
            <dd className="font-semibold tabular-nums">{formatMoney(fareSubtotal, currency)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">
              Extras ({selected.length} {pluralize(selected.length, "item")})
            </dt>
            <dd className="font-semibold tabular-nums">{formatMoney(selectedTotal, currency)}</dd>
          </div>
          <div className="border-t border-line pt-2">
            <div className="flex justify-between gap-3">
              <dt className="font-extrabold text-ink">Updated total</dt>
              <dd className="font-extrabold tabular-nums text-ink">
                {formatMoney(previewTotal, currency)}
              </dd>
            </div>
          </div>
        </dl>
        <p className="mt-2 text-[11.5px] leading-relaxed text-ink-soft">
          The booking service confirms the final total when you save your selections.
        </p>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className={`${secondaryButtonClass} w-full sm:w-auto`}
        >
          <ArrowLeftIcon className="h-4 w-4" /> Back to travellers
        </button>
        <button
          type="submit"
          disabled={saving || !catalog}
          aria-busy={saving || undefined}
          className={`${primaryButtonClass} w-full sm:w-auto`}
        >
          {saving ? "Saving extras…" : hasSelection ? "Save & continue to payment" : "Continue without extras"}
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {saving ? "Saving optional extras." : ""}
      </p>
    </form>
  );
}
