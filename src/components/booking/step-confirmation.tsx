"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ArrowRightIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import type { Booking, Confirmation, Itinerary } from "@/lib/types";

import { failureOf } from "./api-failure";
import { formatDhakaDateWithWeekday } from "./dhaka-date";
import { ItineraryCard } from "./itinerary-card";
import { paymentMethodLabel } from "./payment-methods";
import { HonestyStamp } from "./ui";

function passengerTypeLabel(type: string): string {
  if (!type) return "Traveller";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function StepConfirmation({
  booking,
  confirmation: confirmationProp,
  returning: returningProp,
  onAuthRequired,
}: {
  booking: Booking;
  confirmation: Confirmation | null;
  returning?: Itinerary | null;
  onAuthRequired: () => void;
}) {
  const initial = confirmationProp ?? booking.confirmation ?? null;
  const [confirmation, setConfirmation] = useState<Confirmation | null>(initial);
  const [state, setState] = useState<"ready" | "loading" | "error">(initial ? "ready" : "loading");
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (confirmation) return;
    let cancelled = false;
    apiFetch<Confirmation>(
      `/api/bookings/${encodeURIComponent(booking.bookingId)}/confirmation`,
    ).then((res) => {
      if (cancelled) return;
      if (res.status && res.data) {
        setConfirmation(res.data);
        setState("ready");
        return;
      }
      const failure = failureOf(res);
      if (failure.kind === "auth") {
        onAuthRequired();
        return;
      }
      setState("error");
      setError(failure.message);
    });
    return () => {
      cancelled = true;
    };
  }, [booking.bookingId, confirmation, retryToken, onAuthRequired]);

  if (state === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6"
      >
        <span className="sr-only">Loading your confirmation…</span>
        <div aria-hidden="true" className="space-y-3">
          <span className="skeleton block h-4 w-32 rounded" />
          <span className="skeleton block h-16 w-64 max-w-full rounded-lg" />
          <span className="skeleton block h-24 rounded-xl" />
        </div>
      </div>
    );
  }

  if (state === "error" || !confirmation) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-clay/40 bg-paper-soft p-5 text-[13px] leading-relaxed text-clay md:p-6"
      >
        <p className="font-extrabold">We couldn&apos;t load your confirmation slip.</p>
        <p className="mt-1">{error || "The booking service didn't return confirmation details."}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setState("loading");
              setError(null);
              setRetryToken((token) => token + 1);
            }}
            className={primaryButtonClass}
          >
            Try again
          </button>
          <Link href="/account" className={secondaryButtonClass}>
            Go to your account
          </Link>
        </div>
      </div>
    );
  }

  const invoice = confirmation.invoice;
  const payment = booking.payment;
  const passengers = confirmation.passengers ?? booking.passengers ?? [];
  const ticketNumbers = confirmation.ticketNumbers ?? [];
  const itinerary = confirmation.itinerary ?? booking.itinerary;
  const returnItinerary =
    confirmation.returnItinerary ?? booking.returnItinerary ?? returningProp ?? null;
  const isSample = booking.sampleData !== false;
  const issuedDate = formatDhakaDateWithWeekday(invoice.issuedAt || null);
  const fareSummary = returnItinerary
    ? `${itinerary.fareName} outbound · ${returnItinerary.fareName} return`
    : itinerary.fareName;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)] md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow text-clay">Booking confirmed</p>
          <div className="flex flex-wrap gap-2">
            <HonestyStamp tone="confirmed">Confirmed</HonestyStamp>
            {isSample && <HonestyStamp tone="demo">Demo booking</HonestyStamp>}
          </div>
        </div>
        <p className="mt-3 text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">
          PNR / booking reference
        </p>
        <p className="font-display text-[clamp(2.5rem,8vw,3.6rem)] leading-none tracking-[0.06em]">
          {confirmation.pnr}
        </p>

        <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-dashed border-line pt-4 text-[13px] sm:grid-cols-3">
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Invoice
            </dt>
            <dd className="mt-1 font-semibold break-all">{invoice.number}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Status
            </dt>
            <dd className="mt-1 font-semibold text-moss">{booking.status}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Total paid
            </dt>
            <dd className="mt-1 font-semibold tabular-nums">
              {formatMoney(invoice.total, invoice.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Issued
            </dt>
            <dd className="mt-1 font-semibold">{issuedDate}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Payment
            </dt>
            <dd className="mt-1 font-semibold">
              {paymentMethodLabel(payment?.method)}
              {payment?.paymentId ? ` · ${payment.paymentId}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
              Fare
            </dt>
            <dd className="mt-1 font-semibold">{fareSummary}</dd>
          </div>
        </dl>

        {isSample && (
          <p className="mt-4 rounded-xl border border-dashed border-line bg-paper px-3.5 py-3 text-[12px] leading-relaxed text-ink-soft">
            <span className="font-bold text-ink">Sample booking.</span> This confirmation was
            produced in Uddol&apos;s mock mode. It isn&apos;t a real ticket, the PNR and invoice
            number are sample records, and no money was charged.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6">
        <h3 className="text-[15px] font-extrabold">Travellers &amp; tickets</h3>
        <ul className="mt-3 divide-y divide-dashed divide-line">
          {passengers.map((passenger, index) => (
            <li
              key={`${passenger.firstName}-${passenger.lastName}-${index}`}
              className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 text-[13px]"
            >
              <span className="font-semibold text-ink">
                {passenger.title} {passenger.firstName} {passenger.lastName}
              </span>
              <span className="text-[12px] text-ink-soft">
                {passengerTypeLabel(passenger.type)} · born {passenger.dateOfBirth}
                {passenger.nationality ? ` · ${passenger.nationality}` : ""}
              </span>
            </li>
          ))}
          {passengers.length === 0 && (
            <li className="py-2 text-[13px] text-ink-soft">
              No traveller details were recorded on this booking.
            </li>
          )}
        </ul>
        {ticketNumbers.length > 0 ? (
          <p className="mt-3 text-[12.5px] text-ink-soft">
            Ticket numbers:{" "}
            <span className="font-semibold text-ink">{ticketNumbers.join(", ")}</span>
          </p>
        ) : (
          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
            Ticket numbers aren&apos;t issued in mock mode. Your PNR is recorded on this booking.
          </p>
        )}
      </section>

      <ItineraryCard
        label={returnItinerary ? "Outbound" : "Itinerary"}
        itinerary={itinerary}
      />
      {returnItinerary && <ItineraryCard label="Return" itinerary={returnItinerary} compact />}

      <div className="flex flex-wrap gap-3">
        <Link href="/account" className={primaryButtonClass}>
          Go to your account <ArrowRightIcon className="h-4 w-4" />
        </Link>
        <Link href="/flights/search" className={secondaryButtonClass}>
          Search another flight
        </Link>
      </div>
    </div>
  );
}
