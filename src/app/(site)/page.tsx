import Link from "next/link";

import { AirlineStrip } from "@/components/home/airline-strip";
import { ArrowRightIcon, SparkIcon } from "@/components/icons";
import { SearchWidget } from "@/components/search/search-widget";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { verticals } from "@/content/pages";
import { destinations, hero, offers, trustPoints, type DestinationTone } from "@/content/home";
import { proofs } from "@/content/site";
import { addDays, formatBDT } from "@/lib/format";
import { buildSearchParams, defaultSearchQuery } from "@/lib/search-query";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("home");
export const dynamic = "force-dynamic";

const TONE_CARD: Record<DestinationTone, string> = {
  sun: "from-marigold-soft via-marigold/35 to-paper-deep text-ink",
  moss: "from-moss-soft via-moss/25 to-paper-deep text-ink",
  clay: "from-clay/25 via-marigold-soft/70 to-paper-deep text-ink",
  ink: "from-ink via-ink/85 to-moss text-paper",
};

const VERTICAL_TILES = ["stays", "holidays", "umrah", "visa"] as const;

const UMRAH_TILE = {
  title: "Umrah",
  kicker: "Pilgrimage packages",
} as const;

const VERTICAL_PREVIEWS: Record<(typeof VERTICAL_TILES)[number], string> = {
  stays:
    "Sample stays across Bangladesh with destination filters, room previews and detail pages — sample preview inventory, not bookable yet.",
  holidays:
    "Sample short breaks and longer itineraries with country and nights filters, departures and inclusions — preview inventory only.",
  umrah:
    "Sample Makkah and Madinah packages with itineraries, inclusions and departure dates — preview inventory only, not bookable yet.",
  visa:
    "Sample visa services with document checklists, steps and an inquiry preview — preview inventory only, not an application.",
};

function dhakaTodayIso(): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export default function HomePage() {
  const today = dhakaTodayIso();
  const depart = addDays(today, 14);
  const destinationHref = (code: string) =>
    `/flights/search?${buildSearchParams(
      defaultSearchQuery({
        tripType: "one_way",
        from: "DAC",
        to: code,
        depart,
        returnDate: "",
      }),
    ).toString()}`;

  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 right-[-120px] h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle_at_center,var(--color-marigold-soft),transparent_68%)]"
        />
        <svg
          aria-hidden
          viewBox="0 0 1440 760"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path
            d="M-40 640 C 260 520, 420 300, 760 300 S 1200 160, 1500 60"
            stroke="#142019"
            strokeOpacity="0.2"
            strokeWidth="1.5"
            strokeDasharray="2 9"
            strokeLinecap="round"
          />
          <path
            d="M-60 720 C 300 620, 520 460, 900 470 S 1300 330, 1520 260"
            stroke="#e8922e"
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeDasharray="2 9"
            strokeLinecap="round"
          />
        </svg>

        <div className="wrap relative pt-6 pb-14 md:pt-20 md:pb-24">
          <div className="grid gap-6 lg:grid-cols-[1.5fr_0.6fr] lg:items-end lg:gap-8">
            <div>
              <p className="eyebrow flex items-center gap-2.5 text-ink-soft">
                <span className="inline-block h-[2px] w-8 bg-marigold" />
                {hero.eyebrow}
              </p>
              <h1 className="mt-3 font-display text-[clamp(2.15rem,10.5vw,2.7rem)] leading-[0.98] tracking-[-0.02em] md:mt-4 md:text-[clamp(2.45rem,7.4vw,6.3rem)]">
                {hero.titleLead} <br />
                <em className="italic text-clay">{hero.titleEm}</em>
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-snug text-ink-soft md:mt-5 md:text-[17.5px] md:leading-relaxed">
                {hero.blurb}
              </p>
            </div>

            <div className="hidden justify-end lg:flex">
              <div className="relative flex h-44 w-44 rotate-[-7deg] flex-col items-center justify-center rounded-full border border-ink/70 bg-paper-soft text-center shadow-[3px_3px_0_0_var(--color-ink)]">
                <span className="absolute inset-2 rounded-full border border-dashed border-ink/30" />
                <span lang="bn" className="font-bengali text-[28px] leading-none">
                  {hero.stampTop}
                </span>
                <span className="mt-2 h-px w-14 bg-ink/25" />
                <span className="mt-2 max-w-[110px] text-[10px] font-bold uppercase tracking-[0.18em] text-ink-soft">
                  {hero.stampBottom}
                </span>
              </div>
            </div>
          </div>

          <div id="search-ticket" className="mt-5 scroll-mt-28 md:mt-10">
            <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-marigold bg-marigold-soft px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-ink">
                <SparkIcon className="h-3.5 w-3.5 text-clay" />
                {hero.sampleChip}
              </span>
              <span className="text-[12.5px] font-medium leading-snug text-ink-soft">
                {hero.asideNote}
              </span>
            </p>
            <SearchWidget />
          </div>

          <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12.5px] leading-relaxed text-ink-soft md:mt-5">
            <span>{hero.audienceNote}</span>
            <Link
              href="/auth/signup"
              className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4"
            >
              Register an agency
            </Link>
          </p>
        </div>
      </section>

      <section className="border-y border-line bg-paper-soft">
        <div className="wrap py-14 md:py-16">
          <div className="grid gap-9 md:grid-cols-3 md:gap-12">
            {trustPoints.map((point) => (
              <div key={point.n}>
                <span className="font-display text-[36px] leading-none text-marigold-deep">
                  {point.n}
                </span>
                <h2 className="mt-3 text-[16.5px] font-extrabold tracking-[-0.005em]">
                  {point.title}
                </h2>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{point.body}</p>
              </div>
            ))}
          </div>
          {proofs.length > 0 && (
            <dl className="mt-10 grid gap-4 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-4">
              {proofs.map((proof) => (
                <div key={proof.label}>
                  <dt className="eyebrow text-ink-mute">{proof.label}</dt>
                  <dd className="mt-1 text-[14px] font-semibold">
                    {proof.issuer ? `${proof.value} · ${proof.issuer}` : proof.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      <section className="py-20 md:py-24">
        <div className="wrap">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-clay">Where to next</p>
              <h2 className="mt-3 font-display text-[clamp(2.2rem,4.6vw,3.6rem)] leading-[1.03] tracking-[-0.01em]">
                Four places to start.
              </h2>
            </div>
            <Link href="/#search-ticket" className="group inline-flex items-center gap-2 text-[14px] font-bold text-ink">
              Search all routes
              <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {destinations.map((place) => (
              <Link
                key={place.code}
                href={destinationHref(place.code)}
                className={`group relative flex h-[310px] flex-col justify-between overflow-hidden rounded-[22px] border border-ink/15 bg-gradient-to-br p-5 transition duration-300 hover:-translate-y-1 hover:shadow-[5px_5px_0_0_var(--color-ink)] ${TONE_CARD[place.tone]}`}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-2 -bottom-8 font-display text-[112px] leading-none opacity-10"
                >
                  {place.code}
                </span>
                <span className="inline-flex w-fit items-center rounded-full border border-current/25 px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.16em] opacity-80">
                  {place.code}
                </span>
                <span className="relative">
                  <span className="block font-display text-[30px] leading-[1.05] tracking-[-0.01em]">
                    {place.city}
                  </span>
                  <span className="mt-1.5 block text-[13px] opacity-75">{place.line}</span>
                  <span className="mt-4 flex items-center justify-between border-t border-current/15 pt-3 text-[13px] font-bold">
                    <span>
                      <span className="font-medium opacity-70">sample from </span>
                      {formatBDT(place.from)}
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-current/25 transition group-hover:bg-current">
                      <ArrowRightIcon className="h-4 w-4" />
                    </span>
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-12 border-t border-line pt-8">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="eyebrow text-clay">More ways to travel</p>
                <h3 className="mt-2 font-display text-[clamp(1.7rem,3vw,2.35rem)] leading-[1.05] tracking-[-0.01em]">
                  Stays, holidays, Umrah and visa previews are ready to browse.
                </h3>
              </div>
              <p className="max-w-sm text-[12.5px] leading-relaxed text-ink-mute">
                Sample preview inventory only — browse the searchable catalogues, filters and
                detail pages. Nothing is bookable yet.
              </p>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {VERTICAL_TILES.map((key) => {
                const info = key === "umrah" ? UMRAH_TILE : verticals[key];
                const previewBody = VERTICAL_PREVIEWS[key];
                return (
                  <Link
                    key={key}
                    href={`/${key}`}
                    className="group flex flex-col rounded-2xl border border-line bg-paper-soft p-5 transition hover:-translate-y-0.5 hover:border-ink hover:shadow-[4px_4px_0_0_var(--color-ink)]"
                  >
                    <span className="eyebrow text-clay">Sample preview</span>
                    <span className="mt-2 font-display text-[25px] leading-none tracking-[-0.01em]">
                      {info.title}
                    </span>
                    <span className="mt-1.5 text-[12.5px] font-semibold text-ink-soft">
                      {info.kicker}
                    </span>
                    <span className="mt-2 line-clamp-2 flex-1 text-[12px] leading-relaxed text-ink-mute">
                      {previewBody}
                    </span>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-ink">
                      Open sample preview
                      <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-ink py-20 text-paper md:py-24">
        <div className="wrap">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-marigold">Offers</p>
              <h2 className="mt-3 font-display text-[clamp(2.2rem,4.6vw,3.6rem)] leading-[1.03] tracking-[-0.01em]">
                Small things that <em className="italic text-marigold">add up.</em>
              </h2>
            </div>
            <p className="max-w-sm text-[14px] leading-relaxed text-paper/80">
              Launch offers are still being shaped. The cards below are examples of the shape
              they&apos;ll take — sample rewards only, not redeemable, with no live promotion
              attached.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {offers.map((offer) => (
              <article
                key={offer.id}
                className="flex flex-col rounded-2xl bg-paper p-6 text-ink shadow-[4px_4px_0_0_rgba(0,0,0,0.35)]"
              >
                <span className="eyebrow text-clay">Sample offer</span>
                <h3 className="mt-5 font-display text-[27px] leading-[1.1] tracking-[-0.005em]">
                  {offer.title}
                </h3>
                <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-ink-soft">
                  {offer.body}
                </p>
                <div className="dashed-rule my-5" />
                <p className="text-[12px] font-semibold text-ink-soft">{offer.valid}</p>
              </article>
            ))}
          </div>

          <p className="mt-8 text-[13px] text-paper/80">
            <Link
              href="/offers"
              className="font-bold text-paper underline decoration-marigold decoration-2 underline-offset-4"
            >
              Read how offers will work
            </Link>
          </p>
        </div>
      </section>

      <section className="border-b border-line py-16 md:py-20">
        <div className="wrap">
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow text-clay">Airline partners</p>
              <h2 className="mt-3 font-display text-[clamp(1.9rem,3.6vw,2.8rem)] leading-[1.05]">
                Familiar tails, one search.
              </h2>
            </div>
            <p className="max-w-xs text-[12.5px] leading-relaxed text-ink-mute">
              Sample carrier list — live schedules and fares arrive with the booking partner.
            </p>
          </div>
          <div className="mt-8">
            <AirlineStrip />
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-marigold">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -bottom-28 h-72 w-72 rounded-full border-[26px] border-ink/10"
        />
        <div className="wrap relative flex flex-col items-start gap-7 py-16 md:flex-row md:items-center md:justify-between md:py-20">
          <div>
            <p className="eyebrow text-ink">Ready when you are</p>
            <h2 className="mt-3 max-w-2xl font-display text-[clamp(2.2rem,4.6vw,3.8rem)] leading-[1.02] tracking-[-0.01em]">
              Your next trip starts with a single search.
            </h2>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link href="/#search-ticket" className={primaryButtonClass}>
              Find a flight
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              href="/auth/signup"
              className={`${secondaryButtonClass} border-ink/35 hover:bg-paper-soft`}
            >
              Agency sign-up
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
