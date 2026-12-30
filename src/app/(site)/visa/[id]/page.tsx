import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";

import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "@/components/icons";
import { JsonLd, breadcrumbJsonLd } from "@/components/json-ld";
import {
  primaryButtonClass,
  secondaryButtonClass,
  textLinkClass,
} from "@/components/ui/styles";
import { SampleStamp } from "@/components/verticals/trips/stamps";
import type { VisaDetail } from "@/components/verticals/trips/types";
import { VisaInquiryForm } from "@/components/verticals/trips/visa-inquiry-form";
import { apiFetch } from "@/lib/api";
import { formatMoney, pluralize } from "@/lib/format";
import { metadataFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

const getVisa = cache(async (id: string) => {
  return apiFetch<VisaDetail>(`/api/visa/${encodeURIComponent(id)}`, {
    cache: "no-store",
    timeoutMs: 8000,
  });
});

function visaDescription(visa: VisaDetail): string {
  const text = visa.description?.trim();
  if (text) return text.length > 158 ? `${text.slice(0, 155).trimEnd()}…` : text;
  return `${visa.title} for travellers from Bangladesh: requirements, documents, government fee and service charge, processing time and a sample inquiry form.`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const res = await getVisa(id);
  const visa = res.status && res.data ? res.data : null;
  if (!visa) {
    if (res.httpStatus === 404) {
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
      title: "Visa service unavailable",
      description: "This sample visa service could not be loaded.",
      robots: { index: false, follow: false },
    };
  }
  const description = visaDescription(visa);
  const ogTitle = `${visa.title} · sample visa checklist · Uddol`;
  return {
    title: `${visa.title} · sample visa checklist`,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Uddol",
      locale: "en_BD",
      url: `/visa/${encodeURIComponent(id)}`,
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

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="eyebrow text-ink-mute">{label}</dt>
      <dd className="mt-1 text-[14px] font-bold text-ink">{children}</dd>
    </div>
  );
}

export default async function VisaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getVisa(id);
  if (res.httpStatus === 404) notFound();
  if (!res.status || !res.data) {
    return <LoadError id={id} message={res.message} />;
  }

  const visa = res.data;
  const currency = visa.price.currency;
  const requirements = visa.requirements ?? [];
  const documents = visa.documents ?? [];
  const steps = visa.steps ?? [];
  const intro =
    visa.description?.trim() ||
    "Document checklist, steps, fees and processing for this sample visa service. Read the checklist before you enquire.";

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Visa", path: "/visa" },
          { name: visa.title, path: `/visa/${encodeURIComponent(id)}` },
        ])}
      />
      <header className="border-b border-line bg-paper-soft">
        <div className="wrap py-8 md:py-12">
          <Link
            href="/visa"
            className="inline-flex min-h-11 items-center gap-2 text-[13px] font-bold text-ink-soft underline decoration-line-strong decoration-2 underline-offset-4 transition hover:text-ink"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            All visa services
          </Link>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <p className="eyebrow text-clay">
              Visa · {visa.country} ({visa.countryCode})
            </p>
            <SampleStamp />
          </div>

          <h1 className="mt-3 max-w-4xl font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.015em]">
            {visa.title}
          </h1>

          <p className="mt-5 max-w-2xl text-[15.5px] leading-relaxed text-ink-soft">{intro}</p>

          <dl className="mt-7 flex flex-wrap gap-x-9 gap-y-4">
            <Fact label="Visa type">
              {visa.visaType} · {visa.entryType}
            </Fact>
            <Fact label="Processing">
              About {visa.processingDays} working{" "}
              {pluralize(visa.processingDays, "day")}
            </Fact>
            <Fact label="Max stay">
              {visa.stayDays} {pluralize(visa.stayDays, "day")}
            </Fact>
            <Fact label="Validity">
              {visa.validityDays} {pluralize(visa.validityDays, "day")} from issue
            </Fact>
          </dl>
        </div>
      </header>

      <section className="wrap grid gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-14">
        <div>
          <section aria-labelledby="requirements-heading">
            <p className="eyebrow text-ink-mute">Before you apply</p>
            <h2
              id="requirements-heading"
              className="mt-2 font-display text-[clamp(1.8rem,3.6vw,2.4rem)] leading-tight"
            >
              Requirements
            </h2>
            {requirements.length > 0 ? (
              <ul role="list" className="mt-5 space-y-3">
                {requirements.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-[14px] leading-relaxed text-ink-soft"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-clay"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
                Requirements haven&apos;t been published for this sample visa.
              </p>
            )}
          </section>

          <div className="dashed-rule my-10" />

          <section aria-labelledby="documents-heading">
            <p className="eyebrow text-ink-mute">Checklist</p>
            <h2
              id="documents-heading"
              className="mt-2 font-display text-[clamp(1.8rem,3.6vw,2.4rem)] leading-tight"
            >
              Documents to prepare
            </h2>
            {documents.length > 0 ? (
              <ul role="list" className="mt-5 grid gap-3 sm:grid-cols-2">
                {documents.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 rounded-xl border border-line bg-paper-soft px-4 py-3 text-[13.5px] leading-relaxed text-ink"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-strong bg-paper"
                    >
                      <CheckIcon className="h-3.5 w-3.5 text-moss" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
                Documents haven&apos;t been published for this sample visa.
              </p>
            )}
          </section>

          <div className="dashed-rule my-10" />

          <section aria-labelledby="steps-heading">
            <p className="eyebrow text-ink-mute">How it works</p>
            <h2
              id="steps-heading"
              className="mt-2 font-display text-[clamp(1.8rem,3.6vw,2.4rem)] leading-tight"
            >
              Steps
            </h2>
            {steps.length > 0 ? (
              <ol role="list" className="mt-6">
                {steps.map((step, index) => (
                  <li key={`${index}-${step}`} className="relative flex gap-4 pb-7 last:pb-0">
                    {index < steps.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-0 left-[22px] top-11 w-px border-l border-dashed border-line-strong"
                      />
                    )}
                    <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/25 bg-paper-soft font-display text-[17px] text-ink">
                      {index + 1}
                    </span>
                    <p className="pt-1.5 text-[14px] leading-relaxed text-ink-soft">{step}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
                Steps haven&apos;t been published for this sample visa.
              </p>
            )}
          </section>

          <div className="dashed-rule my-10" />

          <section id="inquiry" aria-labelledby="inquiry-heading" className="scroll-mt-24">
            <p className="eyebrow text-ink-mute">Visa inquiry</p>
            <h2
              id="inquiry-heading"
              className="mt-2 font-display text-[clamp(1.8rem,3.6vw,2.4rem)] leading-tight"
            >
              Request this visa
            </h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-ink-soft">
              Send your details and the sample service records an inquiry reference. This is not an
              application: no documents are uploaded, nothing is filed with an embassy or visa
              office, and no payment is taken.
            </p>
            <div className="mt-6">
              <VisaInquiryForm visa={visa} />
            </div>
          </section>
        </div>

        <aside aria-label="Sample pricing" className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-ink/80 bg-paper-soft p-5 shadow-[4px_4px_0_0_var(--color-ink)]">
            <div className="flex items-center justify-between gap-2">
              <p className="eyebrow text-ink-mute">Price per traveller</p>
              <SampleStamp />
            </div>

            <p className="mt-3 font-display text-[38px] leading-none text-ink">
              {formatMoney(visa.price.amount, currency)}
            </p>
            <p className="mt-1.5 text-[12px] text-ink-soft">Total for one traveller.</p>

            <div className="dashed-rule my-4" />

            <dl className="space-y-2.5 text-[13.5px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-soft">Government fee</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {formatMoney(visa.fees.government, currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-soft">Uddol service charge</dt>
                <dd className="font-semibold tabular-nums text-ink">
                  {formatMoney(visa.fees.service, currency)}
                </dd>
              </div>
              <div className="dashed-rule my-1" />
              <div className="flex items-center justify-between gap-3">
                <dt className="font-bold text-ink">Total</dt>
                <dd className="font-bold tabular-nums text-ink">
                  {formatMoney(visa.price.amount, currency)}
                </dd>
              </div>
            </dl>

            <p className="mt-3 text-[12px] leading-relaxed text-ink-soft">
              Sample pricing: fees are illustrative and no payment can be taken.
            </p>

            <a href="#inquiry" className={`${primaryButtonClass} mt-5 w-full`}>
              Start an inquiry
              <ArrowRightIcon className="h-4 w-4" />
            </a>
            <p className="mt-2 text-center text-[12px] leading-relaxed text-ink-soft">
              Inquiry only — this does not file a visa application.
            </p>

            <div className="dashed-rule my-5" />

            <Link
              href="/contact"
              className={`${secondaryButtonClass} w-full`}
            >
              Contact the team
            </Link>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
              <Link href="/visa" className={textLinkClass}>
                All visas
              </Link>
              <Link href="/umrah" className={textLinkClass}>
                Umrah packages
              </Link>
            </p>
          </div>
        </aside>
      </section>
    </>
  );
}

function LoadError({ id, message }: { id: string; message: string }) {
  return (
    <section className="wrap py-16 md:py-24">
      <p className="eyebrow text-clay">Visa service unavailable</p>
      <h1 className="mt-3 max-w-2xl font-display text-[clamp(2rem,4.6vw,3rem)] leading-[1.05]">
        We couldn&apos;t load this visa service.
      </h1>
      <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-ink-soft">
        {message || "The sample catalogue did not answer. Please try again."}
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a href={`/visa/${encodeURIComponent(id)}`} className={primaryButtonClass}>
          Try again
        </a>
        <Link href="/visa" className={secondaryButtonClass}>
          Back to all visas
        </Link>
        <Link href="/contact" className={`${textLinkClass} inline-flex min-h-11 items-center`}>
          Contact the team
        </Link>
      </div>
    </section>
  );
}
