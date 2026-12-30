"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ArrowLeftIcon, CheckIcon, LockIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { apiFetch, postJson } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type {
  Booking,
  Confirmation,
  FareRevalidateResult,
  PaymentIntent,
  PaymentMethod,
} from "@/lib/types";

import { failureOf } from "./api-failure";
import { PAYMENT_METHODS, paymentMethodLabel } from "./payment-methods";
import { HonestyStamp, Notice } from "./ui";

type FareCheckState =
  | { kind: "checking" }
  | { kind: "ok"; amount: number; skipped?: boolean }
  | { kind: "changed"; previous: number; next: number | null; message: string }
  | { kind: "error"; message: string };

function extractNewTotal(data: unknown): number | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  for (const key of ["totalPrice", "price", "fare"]) {
    const candidate = record[key];
    if (typeof candidate === "number" && Number.isFinite(candidate)) return candidate;
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const amount = (candidate as Record<string, unknown>).amount;
      if (typeof amount === "number" && Number.isFinite(amount)) return amount;
    }
  }
  return null;
}

export function StepPayment({
  booking,
  resultsHref,
  fareId: fareIdProp,
  onBack,
  onConfirmed,
  onExpired,
  onAuthRequired,
}: {
  booking: Booking;
  resultsHref: string;
  fareId?: string | null;
  onBack: () => void;
  onConfirmed: (booking: Booking, confirmation?: Confirmation) => void;
  onExpired: (message?: string) => void;
  onAuthRequired: () => void;
}) {
  const searchId = booking.searchId;
  const fareId = booking.itinerary?.fareId ?? fareIdProp ?? null;
  const currency = booking.price.currency || "BDT";
  const bookingTotal = Math.round(
    booking.price.base + booking.price.tax + booking.price.fees - booking.price.discount,
  );
  // Revalidation checks the outbound fare family only; on a round trip the
  // booking fare subtotal also includes the return leg, so compare the
  // outbound itinerary total when it is available.
  const itineraryFareTotal = booking.itinerary?.totalPrice?.amount;
  const expectedTotal =
    typeof itineraryFareTotal === "number" && Number.isFinite(itineraryFareTotal)
      ? Math.round(itineraryFareTotal)
      : bookingTotal;

  const [checkState, setCheckState] = useState<FareCheckState>(() =>
    fareId && searchId
      ? { kind: "checking" }
      : { kind: "ok", amount: expectedTotal, skipped: true },
  );
  const [checkToken, setCheckToken] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const recheck = () => {
    setCheckState({ kind: "checking" });
    setCheckToken((token) => token + 1);
  };

  useEffect(() => {
    if (payError) alertRef.current?.focus();
  }, [payError]);

  useEffect(() => {
    let cancelled = false;
    if (!fareId || !searchId) return;
    postJson<FareRevalidateResult>(
      `/api/flights/search/sessions/${encodeURIComponent(searchId)}/fares/${encodeURIComponent(fareId)}/revalidate`,
      { expectedTotal },
    ).then((res) => {
      if (cancelled) return;
      if (res.status && res.data) {
        const data = res.data;
        const amount =
          typeof data.totalPrice?.amount === "number" ? data.totalPrice.amount : expectedTotal;
        if (data.changed) {
          setCheckState({
            kind: "changed",
            previous: expectedTotal,
            next: amount,
            message:
              "The booking service returned a different total for this fare. Fares can change until the ticket is issued.",
          });
          return;
        }
        setCheckState({ kind: "ok", amount: bookingTotal });
        return;
      }
      const status = res.status_code || res.httpStatus;
      const code = res.error_code ?? "";
      if (status === 401 || code === "AUTH_REQUIRED" || code === "AUTH_INVALID") {
        onAuthRequired();
        return;
      }
      if (
        status === 410 ||
        code === "SEARCH_EXPIRED" ||
        code === "FARE_EXPIRED" ||
        code === "HOLD_EXPIRED"
      ) {
        onExpired(res.message || "This search has expired. Search again for current fares.");
        return;
      }
      if (status === 409 || code === "FARE_CHANGED" || code === "CONFLICT") {
        setCheckState({
          kind: "changed",
          previous: expectedTotal,
          next: extractNewTotal(res.data),
          message: res.message || "The fare changed while you were booking.",
        });
        return;
      }
      setCheckState({
        kind: "error",
        message: res.message || "We couldn't re-check this fare just now.",
      });
    });
    return () => {
      cancelled = true;
    };
  }, [booking.bookingId, searchId, fareId, expectedTotal, bookingTotal, checkToken, onAuthRequired, onExpired]);

  const pay = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (paying || checkState.kind !== "ok") return;
    setPaying(true);
    setPayError(null);
    const bookingPath = `/api/bookings/${encodeURIComponent(booking.bookingId)}`;
    const res = await postJson<{ payment: PaymentIntent; booking: Booking }>(
      `${bookingPath}/payment`,
      { method },
    );
    if (res.status && res.data && res.data.booking) {
      setPaying(false);
      const updated = res.data.booking;
      onConfirmed(updated, updated.confirmation);
      return;
    }
    if (res.status) {
      setPaying(false);
      setPayError("The payment didn't return a confirmation. Please check before trying again.");
      return;
    }
    const failure = failureOf(res);
    if (failure.kind === "auth") {
      setPaying(false);
      onAuthRequired();
      return;
    }
    if (failure.kind === "expired") {
      setPaying(false);
      onExpired(failure.message);
      return;
    }
    if (failure.kind === "conflict") {
      const follow = await apiFetch<Booking>(bookingPath);
      setPaying(false);
      if (follow.status && follow.data) {
        if (follow.data.status === "CONFIRMED") {
          onConfirmed(follow.data, follow.data.confirmation);
          return;
        }
        if (follow.data.status === "EXPIRED") {
          onExpired("This fare hold has expired. Search again for current fares.");
          return;
        }
        if (follow.data.status === "CANCELLED") {
          setPayError("This booking was cancelled and can no longer be paid.");
          return;
        }
        setPayError(failure.message || "This booking can't be paid right now.");
        return;
      }
      if (failureOf(follow).kind === "auth") {
        onAuthRequired();
        return;
      }
      setPayError(failure.message);
      return;
    }
    setPaying(false);
    setPayError(failure.message);
  };

  const payLabel = paymentMethodLabel(method);

  return (
    <form onSubmit={pay} noValidate aria-busy={paying} className="space-y-4">
      <div className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-extrabold">Fare check</h3>
          <span className="text-[11.5px] text-ink-soft">Before payment</span>
        </div>

        {checkState.kind === "checking" && (
          <p role="status" className="mt-2 text-[13px] leading-relaxed text-ink-soft">
            Checking this fare is still available…
          </p>
        )}

        {checkState.kind === "ok" && (
          <p className="mt-2 flex items-start gap-2 text-[13px] leading-relaxed text-ink-soft">
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-moss" />
            <span>
              {checkState.skipped
                ? "Fare re-check isn't available for this selection; the booking service validates it when you pay."
                : `Fare re-checked at ${formatMoney(checkState.amount, currency)}. The price is still available.`}
            </span>
          </p>
        )}

        {checkState.kind === "error" && (
          <div role="alert" className="mt-2 rounded-xl border border-clay/40 bg-paper px-4 py-3 text-[13px] leading-relaxed text-clay">
            <p className="font-extrabold">We couldn&apos;t re-check this fare.</p>
            <p className="mt-1">{checkState.message}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={recheck}
                className={secondaryButtonClass}
              >
                Re-check fare
              </button>
              <Link
                href={resultsHref}
                className="inline-flex min-h-11 items-center text-[13px] font-semibold underline decoration-marigold-deep decoration-2 underline-offset-4 hover:text-clay"
              >
                Search again
              </Link>
            </div>
          </div>
        )}

        {checkState.kind === "changed" && (
          <div role="alert" className="mt-2 rounded-xl border border-clay/40 bg-paper px-4 py-3 text-[13px] leading-relaxed text-ink">
            <p className="font-extrabold text-clay">This fare has changed.</p>
            <p className="mt-1 text-ink-soft">{checkState.message}</p>
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
              <div className="flex gap-2">
                <dt className="text-ink-soft">Checked against</dt>
                <dd className="font-semibold tabular-nums">{formatMoney(checkState.previous, currency)}</dd>
              </div>
              {checkState.next !== null && (
                <div className="flex gap-2">
                  <dt className="text-ink-soft">Current total</dt>
                  <dd className="font-semibold tabular-nums">{formatMoney(checkState.next, currency)}</dd>
                </div>
              )}
            </dl>
            <p className="mt-2 text-[12px] text-ink-soft">
              Fares can change until the ticket is issued. Search again to review current prices
              before paying — nothing has been charged.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Link href={resultsHref} className={primaryButtonClass}>
                Search flights again
              </Link>
              <button
                type="button"
                onClick={recheck}
                className={secondaryButtonClass}
              >
                Re-check fare
              </button>
            </div>
          </div>
        )}

        {checkState.kind === "changed" && (
          <button
            type="button"
            onClick={onBack}
            className={`${secondaryButtonClass} mt-4 w-full sm:w-auto`}
          >
            <ArrowLeftIcon className="h-4 w-4" /> Back to add-ons
          </button>
        )}
      </div>

      {checkState.kind !== "changed" && (
        <>
          <Notice id="payment-demo" tone="demo" title="Demo payment — no real charge in mock mode.">
            This preview confirms the booking immediately and doesn&apos;t contact a bank, wallet
            or card network. No card, wallet or bank details are collected anywhere in this flow.
          </Notice>

          <fieldset
            className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6"
            disabled={paying}
          >
            <legend className="sr-only">Payment method</legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-extrabold">Payment method</h3>
              <HonestyStamp tone="demo">Demo</HonestyStamp>
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              Every method completes as an instant demo confirmation in mock mode.
            </p>
            <div className="mt-3 space-y-2">
              {PAYMENT_METHODS.map((option) => {
                const selected = method === option.value;
                const inputId = `payment-method-${option.value}`;
                return (
                  <label
                    key={option.value}
                    htmlFor={inputId}
                    className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                      selected
                        ? "border-ink bg-paper shadow-[2px_2px_0_0_var(--color-ink)]"
                        : "border-line bg-paper-soft hover:border-line-strong"
                    }`}
                  >
                    <input
                      id={inputId}
                      type="radio"
                      name="payment-method"
                      value={option.value}
                      checked={selected}
                      onChange={() => setMethod(option.value)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-ink)]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-bold text-ink">{option.label}</span>
                      <span className="block text-[12px] text-ink-soft">{option.hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {payError && (
            <div
              ref={alertRef}
              tabIndex={-1}
              role="alert"
              className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] leading-relaxed text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {payError}
            </div>
          )}

          <div className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="eyebrow text-ink-soft">Total due</p>
                <p className="mt-1 font-display text-[30px] leading-none">
                  {formatMoney(booking.price.total, currency)}
                </p>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-soft">
                  {booking.price.addOns > 0
                    ? `Includes ${formatMoney(booking.price.addOns, currency)} in extras. `
                    : "No extras added. "}
                  Paying with {payLabel}.
                </p>
              </div>
              <button
                type="submit"
                disabled={paying || checkState.kind !== "ok"}
                aria-busy={paying || undefined}
                aria-describedby="payment-demo payment-status"
                className={`${primaryButtonClass} w-full sm:w-auto`}
              >
                <LockIcon className="h-4 w-4" />
                {paying ? "Confirming payment…" : "Pay & confirm"}
              </button>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onBack}
              disabled={paying}
              className={`${secondaryButtonClass} w-full sm:w-auto`}
            >
              <ArrowLeftIcon className="h-4 w-4" /> Back to add-ons
            </button>
            <p id="payment-status" role="status" className="text-[12px] leading-relaxed text-ink-soft">
              {checkState.kind === "checking"
                ? "Checking the fare before payment…"
                : checkState.kind === "ok"
                  ? "Fare checked. Ready to pay."
                  : checkState.kind === "error"
                    ? "Payment is paused until the fare check succeeds."
                    : ""}
            </p>
          </div>
        </>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {paying ? `Processing demo payment with ${payLabel}.` : ""}
      </p>
    </form>
  );
}
