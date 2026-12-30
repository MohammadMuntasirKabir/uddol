import Link from "next/link";

import { ArrowRightIcon, SparkIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { verticalNotes } from "@/content/pages";

export function VerticalPlaceholder({
  info,
}: {
  info: { title: string; kicker: string; body: string };
}) {
  return (
    <>
      <PageHeader eyebrow={`${info.title} · preview`} title={info.kicker} lead={info.body} />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-8 border-b border-line pb-14 md:grid-cols-3 md:gap-12">
          {verticalNotes.map((note) => (
            <div key={note.n}>
              <span className="font-display text-[34px] leading-none text-marigold-deep">{note.n}</span>
              <h2 className="mt-3 text-[16.5px] font-extrabold">{note.title}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{note.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="eyebrow flex items-center gap-2 text-ink-mute">
              <SparkIcon aria-hidden="true" className="h-4 w-4 text-marigold-deep" /> Sample preview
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
              Agency sign-up
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
