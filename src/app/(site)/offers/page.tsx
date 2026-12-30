import Link from "next/link";

import { OffersBoard } from "@/components/content/offers-board";
import { HonestyStamp } from "@/components/content/honesty-stamp";
import { isOfferType, normalizeOffersPayload, type Offer, type OfferFilter } from "@/components/content/offer-types";
import { ArrowRightIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { metadataFor } from "@/lib/seo";
import { resolveServerApiBase } from "@/lib/server-api";

export const metadata = metadataFor("offers");
export const dynamic = "force-dynamic";

type RawValue = string | string[] | undefined;

function parseFilter(value: RawValue): OfferFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw && isOfferType(raw)) return raw;
  return "all";
}

async function loadOffers(
  filter: OfferFilter,
): Promise<{ offers: Offer[]; total: number; error: string | null }> {
  const apiBase = resolveServerApiBase();
  if (!apiBase) {
    return {
      offers: [],
      total: 0,
      error: "Offers are temporarily unavailable. Please try again shortly.",
    };
  }
  const query = filter === "all" ? "" : `&type=${filter}`;
  try {
    const res = await fetch(`${apiBase}/api/content/offers?page=1&limit=50${query}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });

    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }

    if (!body || typeof body !== "object") {
      return {
        offers: [],
        total: 0,
        error: "The offer service sent an unexpected response. Please try again.",
      };
    }

    const record = body as Record<string, unknown>;
    if (record.status === true) {
      const payload = normalizeOffersPayload(record.data);
      if (payload) return { offers: payload.offers, total: payload.total, error: null };
      return {
        offers: [],
        total: 0,
        error: "The offer service sent an unexpected response. Please try again.",
      };
    }

    const message =
      typeof record.message === "string" && record.message.trim()
        ? record.message.trim()
        : "We couldn't load offers just now. Please try again.";
    return { offers: [], total: 0, error: message };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    return {
      offers: [],
      total: 0,
      error: timedOut
        ? "The offer service took too long to respond. Please try again."
        : "We couldn't reach the offer service. Check your connection and try again.",
    };
  }
}

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, RawValue>>;
}) {
  const params = await searchParams;
  const initialFilter = parseFilter(params.type);
  const result = await loadOffers(initialFilter);

  return (
    <>
      <PageHeader
        eyebrow="Offers"
        title={
          <>
            Small things that <em className="italic text-clay">add up.</em>
          </>
        }
        lead="A notice board of demonstration offers, drawn live from Uddol's content service. Every card is sample data: promo codes are not redeemable, no discount is applied, and nothing here can be booked until live booking opens."
      />

      <section className="wrap py-14 md:py-20">
        <div className="mb-8 flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-paper-soft p-5 md:flex-row md:items-start md:gap-4">
          <HonestyStamp tone="sample">Sample board · not redeemable</HonestyStamp>
          <p className="max-w-3xl text-[13px] leading-relaxed text-ink-soft">
            Every offer on this page is a demonstration record served by the live content API, not
            a launch promotion. Promo codes cannot be used at checkout, no discount is applied, and
            no offer creates a booking. Live launch offers will replace this board when booking
            opens.
          </p>
        </div>

        <OffersBoard
          initialFilter={initialFilter}
          initialOffers={result.offers}
          initialTotal={result.total}
          initialError={result.error}
        />

        <div className="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-line bg-paper-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="eyebrow text-ink-mute">Ready to look</p>
            <h2 className="mt-2 font-display text-[28px] leading-tight">
              Search sample fares while offers take shape.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/flights" className={primaryButtonClass}>
              Search flights <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/help" className={secondaryButtonClass}>
              Visit the Help centre
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
