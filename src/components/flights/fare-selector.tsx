"use client";

import { useId, useState } from "react";

import { ArrowRightIcon, CheckIcon, LuggageIcon } from "@/components/icons";
import { apiFetch } from "@/lib/api";
import { formatDateShort, formatDuration, formatMoney, pluralize, timeOf } from "@/lib/format";
import type {
  FareBreakdown,
  FareFamily,
  FareRevalidateResult,
  FareRules,
  Itinerary,
  Money,
} from "@/lib/types";

import { airlineBadgeColors } from "./flight-card";
import { SlipDrawer } from "./slip-drawer";

export type FareSelectionMeta = { searchId: string | null; expiresAt: string | null };

export type FareSelectorDrawerProps = {
  open: boolean;
  itinerary: Itinerary | null;
  searchId: string | null;
  paxNote: string;
  legLabel?: string;
  sample?: boolean;
  note?: string;
  onClose: () => void;
  onConfirm: (itinerary: Itinerary, fare: FareFamily, meta: FareSelectionMeta) => void;
};

type RulesState =
  | { status: "loading" }
  | { status: "ok"; data: FareRules }
  | { status: "error"; message: string };

type RevalidationOverride = {
  fareId: string;
  price?: Money;
  totalPrice: Money;
  expiresAt?: string;
};

const PAX_LABELS: Record<string, string> = {
  ADT: "Adult",
  CHD: "Child",
  INF: "Infant",
};

function paxLabel(code: string): string {
  return PAX_LABELS[code.toUpperCase()] ?? code;
}

function fallbackFamily(itinerary: Itinerary): FareFamily {
  const checkedKg = Number.isFinite(itinerary.baggageKg) ? itinerary.baggageKg : 0;
  return {
    fareId: itinerary.fareId ?? "",
    brandName: itinerary.fareName,
    fareName: itinerary.fareName,
    cabin: itinerary.cabin,
    bookingCode: "",
    fareBasis: "",
    refundable: itinerary.refundable,
    changeable: false,
    baggage: { carryOnKg: 0, checkedKg, pieces: checkedKg > 0 ? 1 : 0 },
    price: itinerary.price,
    totalPrice: itinerary.totalPrice,
    fareBreakdown: itinerary.fareBreakdown,
    seatsLeft: itinerary.seatsLeft,
    expiresAt: itinerary.expiresAt,
  };
}

export function applyFareToItinerary(itinerary: Itinerary, fare: FareFamily): Itinerary {
  const enriched: Itinerary = {
    ...itinerary,
    fareName: fare.fareName || fare.brandName || itinerary.fareName,
    cabin: fare.cabin || itinerary.cabin,
    refundable: fare.refundable,
    baggageKg: fare.baggage && Number.isFinite(fare.baggage.checkedKg) ? fare.baggage.checkedKg : itinerary.baggageKg,
    price: fare.price,
    totalPrice: fare.totalPrice,
  };
  if (fare.fareBreakdown) enriched.fareBreakdown = fare.fareBreakdown;
  if (fare.fareId) enriched.fareId = fare.fareId;
  if (typeof fare.seatsLeft === "number") enriched.seatsLeft = fare.seatsLeft;
  if (fare.expiresAt) enriched.expiresAt = fare.expiresAt;
  return enriched;
}

function baggageText(fare: FareFamily): string {
  const checkedKg = fare.baggage?.checkedKg ?? 0;
  const pieces = fare.baggage?.pieces ?? 0;
  const carryOnKg = fare.baggage?.carryOnKg ?? 0;
  const checked =
    checkedKg > 0
      ? `${checkedKg} kg checked${pieces > 0 ? ` · ${pieces} ${pluralize(pieces, "piece")}` : ""}`
      : "No checked bag";
  return carryOnKg > 0 ? `${checked} · ${carryOnKg} kg cabin` : checked;
}

function refundText(fare: FareFamily): string {
  if (!fare.refundable || fare.rules?.refund?.allowed === false) return "Non-refundable";
  const fee = fare.rules?.refund?.feeFrom;
  return typeof fee === "number" && fee > 0
    ? `Refundable · fee from ${formatMoney(fee, fare.price.currency)}`
    : "Refundable";
}

function changeText(fare: FareFamily): string {
  if (!fare.changeable || fare.rules?.change?.allowed === false) return "No changes";
  const fee = fare.rules?.change?.feeFrom;
  return typeof fee === "number" && fee > 0
    ? `Changes allowed · fee from ${formatMoney(fee, fare.price.currency)}`
    : "Changes allowed";
}

function BreakdownRows({ breakdown, currency }: { breakdown: FareBreakdown; currency: string }) {
  const rows: { label: string; count: number; unit: number; subtotal: number }[] = [
    { label: "Adults", ...breakdown.adults },
    { label: "Children", ...breakdown.children },
    { label: "Infants", ...breakdown.infants },
  ];
  const visible = rows.filter((row) => row.count > 0 && Number.isFinite(row.subtotal));
  if (visible.length === 0) return null;
  return (
    <dl className="space-y-1 text-[11.5px]">
      {visible.map((row) => (
        <div key={row.label} className="flex items-baseline justify-between gap-3">
          <dt className="text-ink-soft">
            {row.label} × {row.count}
            {row.count > 1 ? ` · ${formatMoney(row.unit, currency)} each` : ""}
          </dt>
          <dd className="font-semibold tabular-nums text-ink">{formatMoney(row.subtotal, currency)}</dd>
        </div>
      ))}
    </dl>
  );
}

function penaltyText(
  value: number | null | undefined,
  currency: string,
  allowed = true,
): string {
  if (!allowed) return "Not allowed";
  if (value === null || value === undefined) return "Not published";
  if (value <= 0) return "No fee";
  return formatMoney(value, currency);
}

function RulesDetail({ rules }: { rules: FareRules }) {
  const currency = rules.penalties.find((row) => row.currency)?.currency ?? "BDT";

  return (
    <div className="space-y-4 text-[12px]">
      <section>
        <h4 className="eyebrow text-ink-soft">Baggage by segment</h4>
        {rules.baggage.length === 0 ? (
          <p className="mt-1.5 text-ink-soft">No baggage rows were published for this fare.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {rules.baggage.map((row, index) => (
              <li
                key={`${row.segmentIndex}-${row.paxType}-${index}`}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
              >
                <span className="font-semibold text-ink">
                  Segment {row.segmentIndex + 1} · {paxLabel(row.paxType)}
                </span>
                <span className="text-ink-soft">
                  {row.carryOnKg} kg cabin · {row.checkedKg} kg checked · {row.pieces}{" "}
                  {pluralize(row.pieces, "piece")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h4 className="eyebrow text-ink-soft">Cancellation &amp; changes</h4>
        {rules.penalties.length === 0 ? (
          <p className="mt-1.5 text-ink-soft">No penalties were published for this fare.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-[11.5px]">
              <thead>
                <tr className="text-ink-soft">
                  <th className="py-1 pr-2 font-semibold">Traveller</th>
                  <th className="py-1 pr-2 font-semibold">Type</th>
                  <th className="py-1 pr-2 font-semibold">Before departure</th>
                  <th className="py-1 font-semibold">No-show</th>
                </tr>
              </thead>
              <tbody>
                {rules.penalties.map((row, index) => {
                  const allowed = row.type === "cancel" ? rules.refundable : rules.changeable;
                  return (
                    <tr key={`${row.paxType}-${row.type}-${index}`} className="border-t border-dashed border-line">
                      <td className="py-1.5 pr-2 font-semibold text-ink">{paxLabel(row.paxType)}</td>
                      <td className="py-1.5 pr-2 capitalize text-ink-soft">{row.type}</td>
                      <td className="py-1.5 pr-2 tabular-nums text-ink">
                        {penaltyText(row.beforeDeparture, row.currency, allowed)}
                      </td>
                      <td className="py-1.5 tabular-nums text-ink">
                        {penaltyText(row.noShow, row.currency, allowed)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h4 className="eyebrow text-ink-soft">Fare breakdown</h4>
        {rules.breakdown.length === 0 ? (
          <p className="mt-1.5 text-ink-soft">No breakdown was published for this fare.</p>
        ) : (
          <dl className="mt-2 space-y-1.5">
            {rules.breakdown.map((row, index) => (
              <div key={`${row.paxType}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-3">
                <dt className="font-semibold text-ink">
                  {paxLabel(row.paxType)} × {row.count}
                </dt>
                <dd className="text-ink-soft tabular-nums">
                  Base {formatMoney(row.base, currency)} + tax {formatMoney(row.tax, currency)} ={" "}
                  <span className="font-bold text-ink">{formatMoney(row.total, currency)}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <p className="border-t border-dashed border-line pt-2 text-[11px] leading-relaxed text-ink-soft">
        {rules.source === "mock"
          ? "Sample rules from Uddol's preview inventory."
          : "Published by the carrier."}{" "}
        Fares can change until the ticket is issued.
      </p>
    </div>
  );
}

function FareSelectorContent({
  open,
  itinerary,
  searchId,
  paxNote,
  legLabel,
  sample = false,
  note,
  onClose,
  onConfirm,
}: FareSelectorDrawerProps & { itinerary: Itinerary }) {
  const uid = useId();
  const published = Boolean(itinerary.fareFamilies && itinerary.fareFamilies.length > 0);
  const families: FareFamily[] = published ? (itinerary.fareFamilies as FareFamily[]) : [fallbackFamily(itinerary)];
  const effectiveSearchId = searchId ?? itinerary.searchId ?? null;
  const preferredId =
    families.find((family) => family.fareId === itinerary.fareId)?.fareId ??
    families.find((family) => family.fareName === itinerary.fareName)?.fareId ??
    families[0]?.fareId ??
    "";
  const [selectedFareId, setSelectedFareId] = useState(preferredId);
  const [rulesFor, setRulesFor] = useState<string | null>(null);
  const [rulesByFare, setRulesByFare] = useState<Record<string, RulesState>>({});
  const [override, setOverride] = useState<RevalidationOverride | null>(null);
  const [confirmState, setConfirmState] = useState<
    | { kind: "idle" }
    | { kind: "checking" }
    | { kind: "error"; message: string }
    | { kind: "changed"; message: string }
  >({ kind: "idle" });

  const radioName = `${uid}-fare`;
  const selectedFare = families.find((family) => family.fareId === selectedFareId) ?? families[0] ?? null;

  const displayFare = (fare: FareFamily): FareFamily =>
    override && override.fareId === fare.fareId
      ? {
          ...fare,
          price: override.price ?? fare.price,
          totalPrice: override.totalPrice,
          expiresAt: override.expiresAt ?? fare.expiresAt,
        }
      : fare;

  const selectFare = (fareId: string) => {
    setSelectedFareId(fareId);
    setRulesFor(null);
    setOverride(null);
    setConfirmState({ kind: "idle" });
  };

  const loadRules = async (fareId: string) => {
    if (!effectiveSearchId) {
      setRulesByFare((previous) => ({
        ...previous,
        [fareId]: {
          status: "error",
          message: "Fare rules need an active search session. Reload the search to try again.",
        },
      }));
      return;
    }
    setRulesByFare((previous) => ({ ...previous, [fareId]: { status: "loading" } }));
    const res = await apiFetch<FareRules>(
      `/api/flights/search/sessions/${encodeURIComponent(effectiveSearchId)}/fares/${encodeURIComponent(fareId)}/rules`,
      { timeoutMs: 10_000 },
    );
    const data = res.data;
    const valid =
      res.status &&
      Boolean(data) &&
      Array.isArray(data?.baggage) &&
      Array.isArray(data?.penalties) &&
      Array.isArray(data?.breakdown);
    if (valid && data) {
      setRulesByFare((previous) => ({ ...previous, [fareId]: { status: "ok", data } }));
    } else {
      setRulesByFare((previous) => ({
        ...previous,
        [fareId]: {
          status: "error",
          message:
            (res.message && res.message.trim()) || "The carrier hasn't published rules for this fare.",
        },
      }));
    }
  };

  const toggleRules = (fareId: string) => {
    if (rulesFor === fareId) {
      setRulesFor(null);
      return;
    }
    setRulesFor(fareId);
    const current = rulesByFare[fareId];
    if (!current || current.status === "error") void loadRules(fareId);
  };

  const handleConfirm = async () => {
    if (!selectedFare) return;
    const fare = displayFare(selectedFare);
    if (!published || !selectedFare.fareId) {
      onConfirm(applyFareToItinerary(itinerary, fare), fare, {
        searchId: effectiveSearchId,
        expiresAt: fare.expiresAt ?? itinerary.expiresAt ?? null,
      });
      return;
    }
    if (!effectiveSearchId) {
      setConfirmState({
        kind: "error",
        message: "This search session has expired. Reload the search to pick a fare.",
      });
      return;
    }
    setConfirmState({ kind: "checking" });
    const res = await apiFetch<FareRevalidateResult>(
      `/api/flights/search/sessions/${encodeURIComponent(effectiveSearchId)}/fares/${encodeURIComponent(selectedFare.fareId)}/revalidate`,
      {
        method: "POST",
        body: JSON.stringify({ expectedTotal: fare.totalPrice.amount }),
        timeoutMs: 10_000,
      },
    );
    const data = res.data;
    if (!res.status || !data || typeof data.changed !== "boolean") {
      setConfirmState({
        kind: "error",
        message: (res.message && res.message.trim()) || "We couldn't re-check this fare. Try again.",
      });
      return;
    }
    if (data.changed) {
      setOverride({
        fareId: selectedFare.fareId,
        price: data.price,
        totalPrice: data.totalPrice,
        expiresAt: data.expiresAt,
      });
      setConfirmState({
        kind: "changed",
        message: `The fare was re-quoted at ${formatMoney(
          data.totalPrice.amount,
          data.totalPrice.currency,
        )}. Review the new total and select again.`,
      });
      return;
    }
    setConfirmState({ kind: "idle" });
    onConfirm(applyFareToItinerary(itinerary, fare), fare, {
      searchId: effectiveSearchId,
      expiresAt: data.expiresAt ?? fare.expiresAt ?? itinerary.expiresAt ?? null,
    });
  };

  const displayedSelected = selectedFare ? displayFare(selectedFare) : null;

  const segments = itinerary.segments ?? [];
  const stopText =
    itinerary.stops === 0 ? "Non-stop" : `${itinerary.stops} ${pluralize(itinerary.stops, "stop")}`;

  const footer = (
    <div className="space-y-2.5">
      {confirmState.kind === "error" && (
        <p role="alert" className="text-[12px] leading-relaxed text-clay">
          {confirmState.message}
        </p>
      )}
      {confirmState.kind === "changed" && (
        <p role="alert" className="text-[12px] leading-relaxed text-clay">
          {confirmState.message}
        </p>
      )}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow text-ink-soft">
            {displayedSelected ? displayedSelected.brandName || displayedSelected.fareName : "Total"}
          </p>
          <p className="mt-0.5 font-display text-[26px] leading-none text-ink">
            {displayedSelected
              ? formatMoney(displayedSelected.totalPrice.amount, displayedSelected.totalPrice.currency)
              : "—"}
          </p>
          <p className="mt-1 text-[11px] text-ink-soft">
            {paxNote}
            {sample ? " · Sample fare" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleConfirm()}
          disabled={!selectedFare || confirmState.kind === "checking"}
          aria-busy={confirmState.kind === "checking"}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-5 text-[13.5px] font-bold text-paper transition hover:bg-marigold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60"
        >
          {confirmState.kind === "checking" ? "Checking fare…" : "Select fare"}
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>
      <p className="text-[11px] leading-relaxed text-ink-soft">
        {sample ? "Sample fare for this preview build — not a ticket and not charged. " : ""}
        Fares can change until the ticket is issued.
      </p>
    </div>
  );

  return (
    <SlipDrawer
      open={open}
      onClose={onClose}
      eyebrow={legLabel ? `${legLabel} · ${itinerary.airline.name}` : `Fare families · ${itinerary.airline.name}`}
      title="Choose a fare family"
      footer={footer}
    >
      <div className="rounded-2xl border border-line bg-paper-soft p-4">
        <div className="flex items-center gap-3">
          <span
            className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold tracking-wide"
            style={airlineBadgeColors(itinerary.airline.color)}
          >
            {itinerary.airline.code}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-extrabold text-ink">
              {itinerary.airline.name}
              <span className="ml-2 font-semibold text-ink-soft">{itinerary.flightNumber}</span>
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-soft">
              {formatDateShort(itinerary.departure.at.slice(0, 10))} · {stopText} ·{" "}
              {formatDuration(itinerary.durationMinutes)}
            </p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-[auto_minmax(40px,1fr)_auto] items-center gap-2.5">
          <div>
            <p className="font-display text-[24px] leading-none text-ink">{timeOf(itinerary.departure.at)}</p>
            <p className="mt-1 text-[12px] font-bold text-ink-soft">{itinerary.departure.airport}</p>
          </div>
          <div className="dashed-rule" />
          <div className="text-right">
            <p className="font-display text-[24px] leading-none text-ink">{timeOf(itinerary.arrival.at)}</p>
            <p className="mt-1 text-[12px] font-bold text-ink-soft">{itinerary.arrival.airport}</p>
          </div>
        </div>
        {segments.length > 0 && (
          <p className="mt-2.5 border-t border-dashed border-line pt-2 text-[11.5px] text-ink-soft">
            {segments.map((segment) => `${segment.from} → ${segment.to}`).join(" · ")}
          </p>
        )}
      </div>

      {note && (
        <div className="mt-4 rounded-xl border border-marigold-deep/50 bg-marigold-soft/60 p-3.5 text-[12px] leading-relaxed text-ink">
          {note}
        </div>
      )}

      {!published && (
        <p className="mt-4 text-[12px] leading-relaxed text-ink-soft">
          The carrier returned one fare for this flight; extra fare families aren&apos;t available.
        </p>
      )}

      <div className="mt-5 flex items-baseline justify-between gap-3">
        <h3 id={`${uid}-families`} className="text-[13px] font-extrabold text-ink">
          Fare families
        </h3>
        <p className="text-[11.5px] text-ink-soft">{families.length} options</p>
      </div>

      <div role="radiogroup" aria-labelledby={`${uid}-families`} className="mt-2 space-y-3">
        {families.map((rawFare, index) => {
          const fare = displayFare(rawFare);
          const checked = rawFare.fareId === selectedFareId;
          const rulesOpen = rulesFor === rawFare.fareId;
          const rulesId = `${uid}-rules-${index}`;
          const rulesState = rulesByFare[rawFare.fareId];
          return (
            <div
              key={rawFare.fareId || `fallback-${index}`}
              className={`rounded-2xl border bg-paper-soft transition ${
                checked
                  ? "border-ink shadow-[4px_4px_0_0_var(--color-ink)]"
                  : "border-line hover:border-ink/40"
              }`}
            >
              <label className="flex cursor-pointer items-start gap-3 p-4">
                <input
                  type="radio"
                  name={radioName}
                  value={rawFare.fareId}
                  checked={checked}
                  onChange={() => selectFare(rawFare.fareId)}
                  className="mt-1 h-4 w-4 shrink-0 accent-ink"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0">
                      <span className="block font-display text-[21px] leading-tight text-ink">
                        {fare.brandName || fare.fareName}
                      </span>
                      {fare.fareName && fare.fareName !== fare.brandName && (
                        <span className="block text-[11.5px] font-semibold text-ink-soft">{fare.fareName}</span>
                      )}
                    </span>
                    <span className="text-right">
                      <span className="block font-display text-[23px] leading-none text-ink">
                        {formatMoney(fare.totalPrice.amount, fare.totalPrice.currency)}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-medium text-ink-soft">{paxNote}</span>
                    </span>
                  </span>

                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                      <LuggageIcon className="h-3 w-3" />
                      {baggageText(fare)}
                    </span>
                    {fare.refundable ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-moss/40 bg-moss-soft px-2 py-0.5 text-[11px] font-bold text-moss">
                        <CheckIcon className="h-3 w-3" />
                        {refundText(fare)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                        Non-refundable
                      </span>
                    )}
                    <span className="inline-flex items-center rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                      {changeText(fare)}
                    </span>
                    {typeof fare.seatsLeft === "number" && fare.seatsLeft > 0 && (
                      <span className="inline-flex items-center rounded-full border border-line-strong px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                        {fare.seatsLeft} {pluralize(fare.seatsLeft, "seat")} left
                      </span>
                    )}
                  </span>

                  {fare.price.amount !== fare.totalPrice.amount && (
                    <span className="mt-1.5 block text-[11.5px] text-ink-soft">
                      {formatMoney(fare.price.amount, fare.price.currency)} per adult
                    </span>
                  )}
                </span>
              </label>

              <div className="border-t border-dashed border-line px-4 pt-3 pb-4">
                {fare.fareBreakdown && (
                  <BreakdownRows breakdown={fare.fareBreakdown} currency={fare.totalPrice.currency} />
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-ink-soft">
                    {fare.bookingCode ? `Booking code ${fare.bookingCode}` : "Booking code —"}
                    {fare.fareBasis ? ` · ${fare.fareBasis}` : ""}
                    {fare.cabin ? ` · ${fare.cabin.replace(/_/g, " ")}` : ""}
                  </p>
                  {published && rawFare.fareId && (
                    <button
                      type="button"
                      aria-expanded={rulesOpen}
                      aria-controls={rulesId}
                      onClick={() => toggleRules(rawFare.fareId)}
                      className="inline-flex min-h-11 items-center text-[12px] font-bold text-ink underline decoration-marigold-deep decoration-2 underline-offset-4 transition hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:min-h-0"
                    >
                      {rulesOpen ? "Hide fare rules" : "Fare rules"}
                    </button>
                  )}
                </div>

                {rulesOpen && (
                  <div id={rulesId} className="mt-3 rounded-xl border border-line bg-paper p-3.5">
                    {(!rulesState || rulesState.status === "loading") && (
                      <p role="status" className="text-[12px] font-semibold text-ink-soft">
                        Loading fare rules…
                      </p>
                    )}
                    {rulesState?.status === "error" && (
                      <div role="alert">
                        <p className="text-[12.5px] font-bold text-ink">
                          The carrier hasn&apos;t published rules for this fare.
                        </p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-ink-soft">{rulesState.message}</p>
                        <button
                          type="button"
                          onClick={() => void loadRules(rawFare.fareId)}
                          className="mt-2 inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 text-[12px] font-bold text-ink transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:min-h-0 md:py-1.5"
                        >
                          Try again
                        </button>
                      </div>
                    )}
                    {rulesState?.status === "ok" && <RulesDetail rules={rulesState.data} />}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </SlipDrawer>
  );
}

export function FareSelectorDrawer(props: FareSelectorDrawerProps) {
  if (!props.itinerary) return null;
  return <FareSelectorContent key={props.itinerary.id} {...props} itinerary={props.itinerary} />;
}
