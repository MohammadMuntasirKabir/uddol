import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ArrowLeftIcon } from "@/components/icons";
import { JsonLd, breadcrumbJsonLd } from "@/components/json-ld";
import { secondaryButtonClass } from "@/components/ui/styles";
import { StayDetailView } from "@/components/verticals/stays/stay-detail-view";
import { loadStay } from "@/components/verticals/stays/server";
import { metadataFor } from "@/lib/seo";
import {
  parseStayDetailParams,
  type RawStayParams,
} from "@/components/verticals/stays/stay-query";

export const dynamic = "force-dynamic";

type StayParams = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: StayParams }): Promise<Metadata> {
  const { id } = await params;
  const result = await loadStay(id);

  if (!result.data) {
    if (result.notFound) {
      const base = metadataFor("notFound");
      return {
        ...base,
        robots: undefined,
        openGraph: base.openGraph
          ? { ...base.openGraph, url: undefined }
          : undefined,
      };
    }
    return {
      title: "Stays",
      description:
        "Sample stays on Uddol. Rates are illustrative and hotel booking is not connected yet.",
      robots: { index: false, follow: false },
    };
  }

  const { title, city, country } = result.data;
  const description = `Sample stay in ${city}, ${country}: room types, amenities and policies. Rates are illustrative and hotel booking is not connected yet.`;
  const ogTitle = `${title} — ${city} · Uddol`;
  return {
    title: `${title} — ${city}`,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Uddol",
      locale: "en_BD",
      url: `/stays/${encodeURIComponent(id)}`,
      title: ogTitle,
      description,
      images: [
        {
          url: "/og/uddol-og.png",
          width: 1200,
          height: 630,
          alt: "Uddol — flights, stays and visas from Bangladesh",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: ["/og/uddol-og.png"],
    },
  };
}

export default async function StayDetailPage({
  params,
  searchParams,
}: {
  params: StayParams;
  searchParams: Promise<RawStayParams>;
}) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  const result = await loadStay(id);

  if (result.notFound) notFound();

  const context = parseStayDetailParams(raw);
  const backParams = new URLSearchParams();
  if (context.city) backParams.set("city", context.city);
  if (context.checkIn && context.checkOut) {
    backParams.set("checkIn", context.checkIn);
    backParams.set("checkOut", context.checkOut);
  }
  if (context.guests !== null) backParams.set("guests", String(context.guests));
  const queryString = backParams.toString();
  const backHref = queryString ? `/stays?${queryString}` : "/stays";

  if (!result.data) {
    return (
      <section className="wrap py-16 md:py-24">
        <p className="eyebrow text-clay">Stay unavailable</p>
        <h1 className="mt-3 max-w-2xl font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.03]">
          Couldn&apos;t load this stay.
        </h1>
        <p role="alert" className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft">
          {result.error ?? "We couldn't load this stay just now. Please try again."}
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href={`/stays/${encodeURIComponent(id)}`} className={secondaryButtonClass}>
            Try again
          </Link>
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold text-ink underline decoration-marigold-deep decoration-2 underline-offset-4 hover:text-clay"
          >
            <ArrowLeftIcon className="h-4 w-4" /> Back to stays
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Stays", path: "/stays" },
          { name: result.data.title, path: `/stays/${encodeURIComponent(id)}` },
        ])}
      />
      <StayDetailView hotel={result.data} context={context} backHref={backHref} />
    </>
  );
}
