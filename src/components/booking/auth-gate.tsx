"use client";

import Link from "next/link";

import { ArrowLeftIcon, ArrowRightIcon, LockIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import type { Selection } from "@/lib/selection";

import { ItineraryCard } from "./itinerary-card";

export function AuthGate({ selection }: { selection: Selection | null }) {
  return (
    <div className="wrap min-h-[calc(100svh-70px)] py-10 md:py-14">
      <p className="eyebrow text-clay">Booking</p>
      <h1 className="mt-2 min-h-[2.04em] font-display text-[clamp(2.3rem,4.6vw,3.3rem)] leading-[1.02] tracking-[-0.01em]">
        Sign in to continue your booking.
      </h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
        Bookings are tied to your Uddol account so we can hold the fare and send your ticket. Your
        selected flight stays in this browser while you sign in.
      </p>

      <div className="mt-8 grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section
          aria-labelledby="auth-gate-title"
          className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)] md:p-6"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line-strong bg-paper">
              <LockIcon className="h-5 w-5 text-ink" />
            </span>
            <div>
              <h2 id="auth-gate-title" className="text-[16px] font-extrabold">
                Sign-in required
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
                Passenger details, fare holds and payment are only available to signed-in accounts.
                No booking has been started yet.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/auth/login?next=/flights/book" className={primaryButtonClass}>
              Sign in to continue <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/auth/signup" className={secondaryButtonClass}>
              Create an account
            </Link>
          </div>

          <p className="mt-4 border-t border-dashed border-line pt-3 text-[12px] leading-relaxed text-ink-soft">
            Preview build: use an account you verified in this browser. After signing in
            you&apos;ll come back here to your selected flight.
          </p>
        </section>

        {selection && (
          <aside className="space-y-3">
            <p className="eyebrow text-ink-soft">Your selection</p>
            <ItineraryCard label="Outbound" itinerary={selection.outbound} />
            {selection.returning && (
              <ItineraryCard label="Return" itinerary={selection.returning} compact />
            )}
          </aside>
        )}
      </div>

      <Link
        href="/flights/search"
        className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-sm text-[13px] font-bold text-ink-soft transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to search results
      </Link>
    </div>
  );
}
