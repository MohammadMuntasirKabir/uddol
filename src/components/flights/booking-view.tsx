"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { AuthGate } from "@/components/booking/auth-gate";
import { failureOf } from "@/components/booking/api-failure";
import { BookingSidebar } from "@/components/booking/booking-sidebar";
import {
  clearBookingDraft,
  readBookingDraft,
  writeBookingDraft,
} from "@/components/booking/draft-storage";
import { parseExpiryMillis } from "@/components/booking/hold-countdown";
import { StepAddOns } from "@/components/booking/step-add-ons";
import { StepConfirmation } from "@/components/booking/step-confirmation";
import { StepFolio, type BookingStep } from "@/components/booking/step-folio";
import { StepPayment } from "@/components/booking/step-payment";
import { StepTravellers } from "@/components/booking/step-travellers";
import { BookingSkeleton } from "@/components/booking/ui";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { apiFetch, postJson } from "@/lib/api";
import { pluralize } from "@/lib/format";
import { CABIN_OPTIONS, buildSearchParams } from "@/lib/search-query";
import { readSelection, type Selection } from "@/lib/selection";
import { clearSession } from "@/lib/session";
import { useSession } from "@/lib/use-session";
import type { Booking, Confirmation, Itinerary } from "@/lib/types";

const STEP_COPY: Record<
  BookingStep,
  { eyebrow: string; title: string; description: string }
> = {
  1: {
    eyebrow: "Step 1 of 4",
    title: "Travellers & contact",
    description:
      "Enter each traveller exactly as it appears on their ID, plus where we should send the ticket.",
  },
  2: {
    eyebrow: "Step 2 of 4",
    title: "Add-ons",
    description: "Optional extras for this booking. Skip anything you don't need.",
  },
  3: {
    eyebrow: "Step 3 of 4",
    title: "Payment",
    description:
      "Choose how to pay. This preview uses a demo payment and takes no real money.",
  },
  4: {
    eyebrow: "Step 4 of 4",
    title: "Confirmation",
    description: "Your booking is confirmed. Keep this slip for your records.",
  },
};

type ViewState =
  | { kind: "booting" }
  | { kind: "ready" }
  | { kind: "error"; message: string }
  | { kind: "expired"; message: string }
  | { kind: "invalid"; message: string };

function subscribeSelection(): () => void {
  return () => {};
}

let cachedSerialized: string | null | undefined;
let cachedSelection: Selection | null = null;

function getSelectionSnapshot(): Selection | null {
  const next = readSelection();
  const serialized = next ? JSON.stringify(next) : null;
  if (cachedSerialized === undefined || serialized !== cachedSerialized) {
    cachedSerialized = serialized;
    cachedSelection = next;
  }
  return cachedSelection;
}

function selectionExpiryMs(selection: Selection): number | null {
  return parseExpiryMillis(selection.expiresAt ?? selection.outbound.expiresAt ?? null);
}

function fareIdForItinerary(itinerary: Itinerary | null | undefined, explicit?: string): string | undefined {
  const direct = explicit?.trim();
  if (direct) return direct;
  if (!itinerary) return undefined;
  const fromItinerary = itinerary.fareId?.trim();
  if (fromItinerary) return fromItinerary;
  const families = Array.isArray(itinerary.fareFamilies) ? itinerary.fareFamilies : [];
  const byName = families.find(
    (family) =>
      family.fareName === itinerary.fareName || family.brandName === itinerary.fareName,
  );
  return byName?.fareId ?? families[0]?.fareId;
}

function resolveFareId(selection: Selection): string | undefined {
  return fareIdForItinerary(selection.outbound, selection.fareId);
}

function resolveReturnFareId(selection: Selection): string | undefined {
  if (!selection.returning) return undefined;
  return fareIdForItinerary(selection.returning, selection.returnFareId);
}

function newIdempotencyKey(searchId: string, itineraryId: string): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `book-${searchId.slice(0, 28)}-${itineraryId.slice(0, 28)}-${random}`.slice(0, 120);
}

function resumeStep(booking: Booking, storedStep?: number): BookingStep {
  if (booking.status === "CONFIRMED") return 4;
  if (!Array.isArray(booking.passengers) || booking.passengers.length === 0) return 1;
  if (storedStep === 3) return 3;
  if (storedStep === 2) return 2;
  return 2;
}

function RecoveryScreen({
  eyebrow = "Booking",
  title,
  children,
  primaryHref = "/flights/search",
  primaryLabel = "Search flights",
  secondaryHref = "/",
  secondaryLabel = "Back to home",
  onRetry,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="wrap min-h-[calc(100svh-70px)] py-12 md:py-16">
      <div className="max-w-xl">
        <p className="eyebrow text-clay">{eyebrow}</p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.01em]">
          {title}
        </h1>
        <div className="mt-4 space-y-2 text-[15px] leading-relaxed text-ink-soft">{children}</div>
        <div className="mt-7 flex flex-wrap gap-3">
          {onRetry && (
            <button type="button" onClick={onRetry} className={primaryButtonClass}>
              Try again
            </button>
          )}
          <Link href={primaryHref} className={onRetry ? secondaryButtonClass : primaryButtonClass}>
            {primaryLabel} <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <Link href={secondaryHref} className={secondaryButtonClass}>
            {secondaryLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function BookingView() {
  const { session, ready } = useSession();
  const selection = useSyncExternalStore<Selection | null | undefined>(
    subscribeSelection,
    getSelectionSnapshot,
    () => undefined,
  );

  const [viewState, setViewState] = useState<ViewState>({ kind: "booting" });
  const [booking, setBooking] = useState<Booking | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [step, setStep] = useState<BookingStep>(1);
  const [retryToken, setRetryToken] = useState(0);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousStepRef = useRef<BookingStep>(1);
  const idempotencyRef = useRef<{ key: string; value: string } | null>(null);

  const outbound = selection?.outbound ?? null;
  const selectedReturning = selection?.returning ?? null;
  const searchId = selection
    ? selection.searchId?.trim() || outbound?.searchId?.trim() || ""
    : "";
  const itineraryId = outbound?.id ?? "";
  const fareId = selection ? resolveFareId(selection) : undefined;
  const explicitFareId = selection
    ? selection.fareId?.trim() || outbound?.fareId?.trim() || undefined
    : undefined;
  const returnItineraryId = selectedReturning?.id ?? "";
  const returnFareId = selection ? resolveReturnFareId(selection) : undefined;
  const explicitReturnFareId = selection
    ? selection.returnFareId?.trim() || selectedReturning?.fareId?.trim() || undefined
    : undefined;
  const selectionExpiryKey = selection
    ? String(selection.expiresAt ?? outbound?.expiresAt ?? "")
    : "";
  const ownerEmail = session?.user.email.trim().toLowerCase() ?? "";
  const bootstrapKey = [
    ready ? "1" : "0",
    session?.token ?? "",
    ownerEmail,
    searchId,
    itineraryId,
    fareId ?? "",
    explicitFareId ?? "",
    returnItineraryId,
    returnFareId ?? "",
    explicitReturnFareId ?? "",
    selectionExpiryKey,
    String(retryToken),
  ].join("|");

  const getCreateIdempotencyKey = useCallback((key: string) => {
    if (idempotencyRef.current?.key === key) return idempotencyRef.current.value;
    const value = newIdempotencyKey(searchId, itineraryId);
    idempotencyRef.current = { key, value };
    return value;
  }, [searchId, itineraryId]);

  useEffect(() => {
    if (!ready || !session || !selection || !outbound) return;
    if (!searchId || !itineraryId) return;
    let cancelled = false;
    const email = session.user.email.trim().toLowerCase();
    const expiry = selectionExpiryMs(selection);
    const expiredAtBoot = expiry !== null && expiry <= Date.now();

    const boot = async () => {
      await Promise.resolve();
      if (cancelled) return;
      setViewState({ kind: "booting" });
      setBooking(null);
      setConfirmation(null);
      setStep(1);
      previousStepRef.current = 1;

      const stored = readBookingDraft();
      const expectedReturnFareId = returnFareId ?? "";
      const matchesCurrent =
        !!stored &&
        stored.searchId === searchId &&
        stored.itineraryId === itineraryId &&
        (!explicitFareId || (stored.fareId ?? "") === explicitFareId) &&
        (stored.returnItineraryId ?? "") === returnItineraryId &&
        (stored.returnFareId ?? "") === expectedReturnFareId &&
        (!stored.ownerEmail || stored.ownerEmail.toLowerCase() === email);
      if (stored && !matchesCurrent) clearBookingDraft();

      if (stored && matchesCurrent) {
        const res = await apiFetch<Booking>(
          `/api/bookings/${encodeURIComponent(stored.bookingId)}`,
        );
        if (cancelled) return;
        if (res.status && res.data) {
          const found = res.data;
          if (found.status === "CONFIRMED") {
            const resolvedFareId = found.itinerary?.fareId ?? stored.fareId ?? fareId;
            const resolvedReturnFareId =
              found.returnFareId ?? stored.returnFareId ?? returnFareId;
            const resolvedReturnId =
              found.returnItinerary?.id ?? stored.returnItineraryId ?? returnItineraryId;
            writeBookingDraft({
              bookingId: found.bookingId,
              searchId,
              itineraryId,
              ...(resolvedFareId ? { fareId: resolvedFareId } : {}),
              ...(resolvedReturnId ? { returnItineraryId: resolvedReturnId } : {}),
              ...(resolvedReturnFareId ? { returnFareId: resolvedReturnFareId } : {}),
              ownerEmail: email,
              step: 4,
              updatedAt: new Date().toISOString(),
            });
            setBooking(found);
            setConfirmation(found.confirmation ?? null);
            setStep(4);
            previousStepRef.current = 4;
            setViewState({ kind: "ready" });
            return;
          }
          if (found.status === "EXPIRED") {
            clearBookingDraft();
            setViewState({
              kind: "expired",
              message: "Your fare hold expired before payment. Search again for current fares.",
            });
            return;
          }
          if (found.status !== "CANCELLED" && found.status !== "FAILED") {
            const holdExpiry = parseExpiryMillis(found.holdExpiresAt);
            if (holdExpiry !== null && holdExpiry <= Date.now()) {
              clearBookingDraft();
              setViewState({
                kind: "expired",
                message: "This fare hold has expired. Search again for current fares.",
              });
              return;
            }
            if (expiredAtBoot) {
              clearBookingDraft();
              setViewState({
                kind: "expired",
                message: "This search has expired. Search again for current fares.",
              });
              return;
            }
            const resolvedStep = resumeStep(found, stored.step);
            const resolvedFareId = found.itinerary?.fareId ?? stored.fareId ?? fareId;
            const resolvedReturnFareId =
              found.returnFareId ?? stored.returnFareId ?? returnFareId;
            const resolvedReturnId =
              found.returnItinerary?.id ?? stored.returnItineraryId ?? returnItineraryId;
            writeBookingDraft({
              bookingId: found.bookingId,
              searchId,
              itineraryId,
              ...(resolvedFareId ? { fareId: resolvedFareId } : {}),
              ...(resolvedReturnId ? { returnItineraryId: resolvedReturnId } : {}),
              ...(resolvedReturnFareId ? { returnFareId: resolvedReturnFareId } : {}),
              ownerEmail: email,
              step: resolvedStep,
              updatedAt: new Date().toISOString(),
            });
            setBooking(found);
            setConfirmation(found.confirmation ?? null);
            setStep(resolvedStep);
            previousStepRef.current = resolvedStep;
            setViewState({ kind: "ready" });
            return;
          }
          clearBookingDraft();
        } else {
          const failure = failureOf(res);
          if (failure.kind === "auth") return;
          if (failure.kind === "expired") {
            clearBookingDraft();
            setViewState({ kind: "expired", message: failure.message });
            return;
          }
          if (failure.kind !== "not_found") {
            setViewState({
              kind: "error",
              message: failure.message || "We couldn't load your saved booking draft.",
            });
            return;
          }
          clearBookingDraft();
        }
      }

      if (expiredAtBoot) {
        clearBookingDraft();
        setViewState({
          kind: "expired",
          message: "This search has expired. Search again for current fares.",
        });
        return;
      }

      const idempotencyKey = getCreateIdempotencyKey(
        `${searchId}|${itineraryId}|${fareId ?? ""}|${returnItineraryId}|${returnFareId ?? ""}`,
      );
      const res = await postJson<Booking>("/api/bookings", {
        searchId,
        itineraryId,
        ...(fareId ? { fareId } : {}),
        ...(returnItineraryId ? { returnItineraryId } : {}),
        ...(returnItineraryId && returnFareId ? { returnFareId } : {}),
        idempotencyKey,
      });
      if (cancelled) return;
      if (res.status && res.data) {
        const created = res.data;
        const resolvedFareId = fareId ?? created.itinerary?.fareId;
        const resolvedReturnFareId = created.returnFareId ?? returnFareId;
        const resolvedReturnId =
          created.returnItinerary?.id ?? returnItineraryId;
        writeBookingDraft({
          bookingId: created.bookingId,
          searchId,
          itineraryId,
          ...(resolvedFareId ? { fareId: resolvedFareId } : {}),
          ...(resolvedReturnId ? { returnItineraryId: resolvedReturnId } : {}),
          ...(resolvedReturnFareId ? { returnFareId: resolvedReturnFareId } : {}),
          ownerEmail: email,
          step: 1,
          updatedAt: new Date().toISOString(),
        });
        setBooking(created);
        setConfirmation(created.confirmation ?? null);
        setStep(1);
        previousStepRef.current = 1;
        setViewState({ kind: "ready" });
        return;
      }
      const failure = failureOf(res);
      if (failure.kind === "auth") return;
      if (failure.kind === "expired") {
        clearBookingDraft();
        setViewState({ kind: "expired", message: failure.message });
        return;
      }
      if (failure.kind === "not_found") {
        clearBookingDraft();
        setViewState({ kind: "invalid", message: failure.message });
        return;
      }
      setViewState({
        kind: "error",
        message: failure.message || "We couldn't start your booking draft. Please try again.",
      });
    };

    void boot();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootstrapKey]);

  useEffect(() => {
    if (!booking || !session) return;
    const stored = readBookingDraft();
    if (!stored || stored.bookingId !== booking.bookingId) return;
    if (stored.step === step) return;
    writeBookingDraft({
      ...stored,
      step,
      updatedAt: new Date().toISOString(),
    });
  }, [booking, step, session]);

  useEffect(() => {
    if (viewState.kind !== "ready") return;
    if (previousStepRef.current === step) return;
    previousStepRef.current = step;
    stepHeadingRef.current?.focus();
  }, [step, viewState.kind]);

  const handleAuthRequired = useCallback(() => {
    clearSession();
    setBooking(null);
    setConfirmation(null);
    setViewState({ kind: "booting" });
  }, []);

  const handleExpired = useCallback((message?: string) => {
    clearBookingDraft();
    setBooking(null);
    setConfirmation(null);
    setStep(1);
    previousStepRef.current = 1;
    setViewState({
      kind: "expired",
      message:
        message && message.trim()
          ? message.trim()
          : "This booking hold has expired. Search again for current fares.",
    });
  }, []);

  const handleHoldExpired = useCallback(() => {
    handleExpired("This fare hold has expired. Search again to pick up current fares.");
  }, [handleExpired]);

  const handleTravellersSaved = useCallback((updated: Booking) => {
    setBooking(updated);
    setConfirmation(updated.confirmation ?? null);
    setStep(2);
  }, []);

  const handleAddOnsSaved = useCallback((updated: Booking) => {
    setBooking(updated);
    setStep(3);
  }, []);

  const handleConfirmed = useCallback((updated: Booking, confirmed?: Confirmation) => {
    setBooking(updated);
    setConfirmation(confirmed ?? updated.confirmation ?? null);
    setStep(4);
    setViewState({ kind: "ready" });
  }, []);

  const handleRetry = useCallback(() => {
    setViewState({ kind: "booting" });
    setBooking(null);
    setConfirmation(null);
    setStep(1);
    previousStepRef.current = 1;
    setRetryToken((token) => token + 1);
  }, []);

  const backToTravellers = useCallback(() => setStep(1), []);
  const backToAddOns = useCallback(() => setStep(2), []);

  if (!ready || selection === undefined) {
    return <BookingSkeleton />;
  }

  if (!session) {
    return <AuthGate selection={selection} />;
  }

  if (!selection) {
    return (
      <RecoveryScreen title="No flight selected yet." primaryLabel="Search flights">
        <p>
          Pick a flight from the search results and it will appear here for booking.
        </p>
      </RecoveryScreen>
    );
  }

  const readyOutbound = selection.outbound;
  const readySearchId = selection.searchId?.trim() || readyOutbound.searchId?.trim() || "";
  if (!readyOutbound || !readySearchId) {
    return (
      <RecoveryScreen title="This selection can't be booked." primaryLabel="Choose a flight">
        <p>
          The saved flight is missing its search reference. Open the flight again from search
          results so we can attach it to a live search session.
        </p>
      </RecoveryScreen>
    );
  }

  if (viewState.kind === "expired") {
    return (
      <RecoveryScreen title="This fare is no longer held." primaryLabel="Search flights again">
        <p>{viewState.message}</p>
        <p>
          Fares are held only while the search session and hold timer are live. Search again to
          pick up current prices.
        </p>
      </RecoveryScreen>
    );
  }

  if (viewState.kind === "invalid") {
    return (
      <RecoveryScreen title="This flight is no longer available." primaryLabel="Search flights again">
        <p>{viewState.message}</p>
      </RecoveryScreen>
    );
  }

  if (viewState.kind === "error") {
    return (
      <RecoveryScreen
        title="We couldn't start your booking."
        onRetry={handleRetry}
        primaryLabel="Search flights"
      >
        <p>{viewState.message}</p>
        <p>Your selected flight is still saved in this browser while you retry.</p>
      </RecoveryScreen>
    );
  }

  if (viewState.kind === "booting" || !booking) {
    return <BookingSkeleton />;
  }

  const returning = booking.returnItinerary ?? selection.returning ?? null;
  const counts = {
    adults: selection.query.adults,
    children: selection.query.children,
    infants: selection.query.infants,
  };
  const paxCount = counts.adults + counts.children + counts.infants;
  const cabinLabel =
    CABIN_OPTIONS.find((option) => option.value === selection.query.cabin)?.label ?? "Economy";
  const paxNote = `${paxCount} ${pluralize(paxCount, "traveller")} · ${cabinLabel}`;
  const resultsHref = `/flights/search?${buildSearchParams(selection.query).toString()}`;
  const displayName =
    [session.user.title, session.user.firstName, session.user.lastName]
      .filter(Boolean)
      .join(" ") || session.user.email;
  const isConfirmedBooking = booking.status === "CONFIRMED";
  const copy = STEP_COPY[step];

  return (
    <div className="wrap min-h-[calc(100svh-70px)] py-10 md:py-14">
      <Link
        href={resultsHref}
        className="inline-flex min-h-11 items-center gap-2 rounded-sm text-[13px] font-bold text-ink-soft transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to results
      </Link>

      <p className="eyebrow mt-5 text-clay">Booking</p>
      <h1 className="mt-2 min-h-[2.04em] font-display text-[clamp(2.3rem,4.6vw,3.3rem)] leading-[1.02] tracking-[-0.01em]">
        {isConfirmedBooking ? "Your booking is confirmed." : "Complete your booking."}
      </h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
        Booking as <span className="font-bold text-ink">{displayName}</span>.{" "}
        {isConfirmedBooking
          ? "Keep your PNR and invoice for your records."
          : booking.sampleData === false
            ? "Fares are issued by the booking service; payment runs through the selected method."
            : "Sample inventory from Uddol's preview build — payment runs in demo mode and takes no real money."}
      </p>

      <StepFolio current={step} />

      <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="booking-step-title" className="min-w-0">
          <div className="mb-5">
            <p className="eyebrow text-clay">{copy.eyebrow}</p>
            <h2
              id="booking-step-title"
              ref={stepHeadingRef}
              tabIndex={-1}
              className="mt-2 font-display text-[clamp(1.8rem,3.4vw,2.4rem)] leading-[1.05] focus:outline-none"
            >
              {copy.title}
            </h2>
            <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
              {copy.description}
            </p>
          </div>

          {step === 1 && (
            <StepTravellers
              booking={booking}
              session={session}
              counts={counts}
              onContinue={handleTravellersSaved}
              onExpired={handleExpired}
              onAuthRequired={handleAuthRequired}
            />
          )}
          {step === 2 && (
            <StepAddOns
              booking={booking}
              onContinue={handleAddOnsSaved}
              onBack={backToTravellers}
              onExpired={handleExpired}
              onAuthRequired={handleAuthRequired}
            />
          )}
          {step === 3 && (
            <StepPayment
              booking={booking}
              resultsHref={resultsHref}
              fareId={fareId ?? null}
              onBack={backToAddOns}
              onConfirmed={handleConfirmed}
              onExpired={handleExpired}
              onAuthRequired={handleAuthRequired}
            />
          )}
          {step === 4 && (
            <StepConfirmation
              booking={booking}
              confirmation={confirmation}
              returning={returning}
              onAuthRequired={handleAuthRequired}
            />
          )}
        </section>

        <BookingSidebar
          outbound={readyOutbound}
          returning={returning}
          booking={booking}
          paxNote={paxNote}
          confirmed={isConfirmedBooking}
          showItinerary={step !== 4}
          onHoldExpired={handleHoldExpired}
        />
      </div>
    </div>
  );
}
