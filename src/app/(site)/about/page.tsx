import Link from "next/link";

import { ArrowRightIcon, SparkIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { about } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("about");

export default function AboutPage() {
  return (
    <>
      <PageHeader eyebrow="About Uddol" title={about.title} lead={about.lead} />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="max-w-2xl space-y-5 text-[15.5px] leading-relaxed text-ink-soft">
            {about.paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>

          <aside className="h-fit rounded-2xl border border-ink/80 bg-paper-soft p-6 shadow-[4px_4px_0_0_var(--color-ink)]">
            <p className="eyebrow text-ink-mute">At a glance</p>
            <dl className="mt-4 space-y-4 text-[14px]">
              {about.glance.map((item) => (
                <div key={item.label}>
                  <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 font-semibold">{item.value}</dd>
                </div>
              ))}
              <div>
                <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">
                  {about.bengali.label}
                </dt>
                <dd className="mt-0.5 font-semibold">
                  <span lang="bn" className="font-bengali">
                    {about.bengali.word}
                  </span>{" "}
                  — {about.bengali.meaning}
                </dd>
              </div>
            </dl>
            <Link href="/contact" className={`${primaryButtonClass} mt-6 w-full`}>
              Check contact status <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      </section>

      <section className="border-y border-line bg-paper-soft">
        <div className="wrap py-14 md:py-20">
          <p className="eyebrow flex items-center gap-2 text-clay">
            <SparkIcon className="h-4 w-4" /> How we work
          </p>
          <h2 className="mt-3 max-w-2xl font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-[-0.01em]">
            Three habits we are not willing to drop.
          </h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-12">
            {about.principles.map((principle) => (
              <div key={principle.title}>
                <h3 className="text-[16.5px] font-extrabold tracking-[-0.005em]">
                  {principle.title}
                </h3>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{principle.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap py-14 md:py-20">
        <div className="flex flex-col items-start gap-5 rounded-2xl border border-line bg-paper-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div>
            <p className="eyebrow text-ink-mute">See for yourself</p>
            <h2 className="mt-2 max-w-xl font-display text-[28px] leading-tight">
              Start with the search, or check what is live.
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
