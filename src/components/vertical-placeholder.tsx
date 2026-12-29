import Link from "next/link";

import { ArrowRightIcon, SparkIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";

const NOTES = [
  {
    n: "01",
    title: "What opens first",
    body: "Flight search with live fares and booking. Stays, holidays and visa support follow in the same account.",
  },
  {
    n: "02",
    title: "What stays the same",
    body: "Full prices, plain-language fare rules and a real person to call when plans change.",
  },
  {
    n: "03",
    title: "While you wait",
    body: "Agency registration is already live, and flight search is open with sample fares to try.",
  },
];

export function VerticalPlaceholder({
  info,
}: {
  info: { title: string; kicker: string; body: string };
}) {
  return (
    <>
      <PageHeader eyebrow={`${info.title} · coming soon`} title={info.kicker} lead={info.body} />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-8 border-b border-line pb-14 md:grid-cols-3 md:gap-12">
          {NOTES.map((note) => (
            <div key={note.n}>
              <span className="font-display text-[34px] leading-none text-marigold">{note.n}</span>
              <h2 className="mt-3 text-[16.5px] font-extrabold">{note.title}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{note.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="eyebrow flex items-center gap-2 text-ink-mute">
              <SparkIcon className="h-4 w-4 text-marigold" /> In the meantime
            </p>
            <h2 className="mt-2 max-w-xl font-display text-[clamp(2rem,4vw,2.8rem)] leading-[1.05]">
              Flights are open — come try the search.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/#search-ticket" className={primaryButtonClass}>
              Search flights <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/auth/signup" className={secondaryButtonClass}>
              Create an account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
