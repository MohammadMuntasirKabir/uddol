import { formatMoney } from "@/lib/format";
import type { BookingAddOn, BookingPrice } from "@/lib/types";

import { HonestyStamp } from "./ui";

export function PriceLedger({
  price,
  addOns = [],
  subtitle,
  paid = false,
}: {
  price: BookingPrice;
  addOns?: BookingAddOn[];
  subtitle?: string;
  paid?: boolean;
}) {
  const currency = price.currency;
  return (
    <section
      aria-labelledby="fare-ledger-title"
      className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)]"
    >
      <div className="flex items-start justify-between gap-3">
        <p id="fare-ledger-title" className="eyebrow text-ink-soft">
          Fare summary
        </p>
        {paid && <HonestyStamp tone="confirmed">Paid</HonestyStamp>}
      </div>
      <p className="mt-2 font-display text-[34px] leading-none">
        {formatMoney(price.total, currency)}
      </p>
      {subtitle && <p className="mt-1.5 text-[12px] text-ink-soft">{subtitle}</p>}
      <div className="dashed-rule my-4" />
      <dl className="space-y-2 text-[13px]">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">Base fare</dt>
          <dd className="font-semibold tabular-nums">{formatMoney(price.base, currency)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-ink-soft">Tax</dt>
          <dd className="font-semibold tabular-nums">{formatMoney(price.tax, currency)}</dd>
        </div>
        {price.addOns > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Extras</dt>
            <dd className="font-semibold tabular-nums">{formatMoney(price.addOns, currency)}</dd>
          </div>
        )}
        {price.fees > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Fees</dt>
            <dd className="font-semibold tabular-nums">{formatMoney(price.fees, currency)}</dd>
          </div>
        )}
        {price.discount > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-soft">Discount</dt>
            <dd className="font-semibold tabular-nums text-moss">
              −{formatMoney(price.discount, currency)}
            </dd>
          </div>
        )}
        <div className="border-t border-line pt-2">
          <div className="flex justify-between gap-3">
            <dt className="font-extrabold text-ink">Total payable</dt>
            <dd className="font-extrabold text-ink tabular-nums">
              {formatMoney(price.total, currency)}
            </dd>
          </div>
        </div>
      </dl>
      {addOns.length > 0 && (
        <div className="mt-3 border-t border-dashed border-line pt-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-soft">
            Extras added
          </p>
          <ul className="mt-1.5 space-y-1 text-[12px]">
            {addOns.map((addOn, index) => (
              <li key={`${addOn.code}-${index}`} className="flex justify-between gap-3">
                <span className="text-ink-soft">{addOn.label}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatMoney(addOn.price, addOn.currency || currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
