"use client";

import { useEffect, useRef } from "react";

import { ShieldIcon } from "@/components/icons";
import { formatMoney } from "@/lib/format";
import type { Booking, Itinerary } from "@/lib/types";

import { useHoldCountdown } from "./hold-countdown";
import { ItineraryCard } from "./itinerary-card";
import { PriceLedger } from "./price-ledger";
import { HonestyStamp } from "./ui";

export function BookingSidebar({
  outbound,
  returning,
  booking,
  paxNote,
  confirmed,
  showItinerary = true,
  onHoldExpired,
}: {
  outbound: Itinerary;
  returning?: Itinerary | null;
  booking: Booking;
  paxNote: string;
  confirmed: boolean;
  showItinerary?: boolean;
  onHoldExpired: () => void;
}) {
  const hold = useHoldCountdown(confirmed ? null : booking.holdExpiresAt);
  const notifiedRef = useRef(false);

  useEffect(() => {
    notifiedRef.current = false;
  }, [booking.bookingId]);

  useEffect(() => {
    if (confirmed || !hold.expired || notifiedRef.current) return;
    notifiedRef.current = true;
    onHoldExpired();
  }, [confirmed, hold.expired, onHoldExpired]);

  return (
    <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
      {showItinerary && (
        <>
          <ItineraryCard label="Outbound" itinerary={outbound} />
          {returning && (
            <>
              <ItineraryCard label="Return" itinerary={returning} compact />
              <div className="rounded-xl border border-line bg-paper px-3.5 py-3 text-[12px]">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-ink-soft">Outbound fare</span>
                  <span className="font-semibold tabular-nums text-ink">
                    {formatMoney(outbound.totalPrice.amount, outbound.totalPrice.currency)}
                  </span>
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <span className="text-ink-soft">Return fare</span>
                  <span className="font-semibold tabular-nums text-ink">
                    {formatMoney(returning.totalPrice.amount, returning.totalPrice.currency)}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-dashed border-line pt-2">
                  <span className="font-extrabold text-ink">Round-trip fare</span>
                  <span className="font-extrabold tabular-nums text-ink">
                    {formatMoney(
                      outbound.totalPrice.amount + returning.totalPrice.amount,
                      outbound.totalPrice.currency,
                    )}
                  </span>
                </div>
              </div>
            </>
          )}
        </>
      )}

      <PriceLedger
        price={booking.price}
        addOns={booking.addOns}
        subtitle={paxNote}
        paid={confirmed}
      />

      <div className="rounded-2xl border border-line bg-paper-soft p-5">
        {confirmed ? (
          <>
            <p className="eyebrow text-moss">Confirmed</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">
              Payment accepted in mock mode. Your booking reference is on the confirmation slip.
            </p>
          </>
        ) : (
          <>
            <p className="eyebrow text-ink-soft">Fare hold</p>
            {hold.remainingMs !== null ? (
              <>
                <p
                  role="timer"
                  aria-label={hold.ariaLabel}
                  className={`mt-2 text-[22px] font-semibold leading-none tabular-nums ${
                    hold.expired ? "text-clay" : "text-ink"
                  }`}
                >
                  {hold.label}
                </p>
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-soft">
                  At 00:00 this fare is released and you&apos;ll need to search again. The timer
                  comes from the booking&apos;s server-issued hold.
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                No hold expiry was issued for this booking.
              </p>
            )}
          </>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-[11.5px] leading-relaxed text-ink-soft">
        <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-moss" />
        <span>
          {booking.sampleData === false
            ? "Live fare from the booking service."
            : "Sample fare from Uddol's preview inventory. Payment runs in demo mode — no real charge is made."}{" "}
          <HonestyStamp>{booking.sampleData === false ? "Live" : "Sample"}</HonestyStamp>
        </span>
      </div>
    </aside>
  );
}
