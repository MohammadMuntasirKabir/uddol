import Link from "next/link";

import { ArrowRightIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass } from "@/components/ui/styles";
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
            {about.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 32)}>{paragraph}</p>
            ))}
          </div>

          <aside className="h-fit rounded-2xl border border-ink/80 bg-paper-soft p-6 shadow-[4px_4px_0_0_var(--color-ink)]">
            <p className="eyebrow text-ink-mute">At a glance</p>
            <dl className="mt-4 space-y-4 text-[14px]">
              <div>
                <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Based in</dt>
                <dd className="mt-0.5 font-semibold">Dhaka, Bangladesh</dd>
              </div>
              <div>
                <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Open today</dt>
                <dd className="mt-0.5 font-semibold">Sample flight search · agency registration</dd>
              </div>
              <div>
                <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Next</dt>
                <dd className="mt-0.5 font-semibold">Live fares, booking and sign-in</dd>
              </div>
              <div>
                <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Later</dt>
                <dd className="mt-0.5 font-semibold">Stays, holidays and visa support</dd>
              </div>
              <div>
                <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Bengali name</dt>
                <dd className="mt-0.5 font-semibold">
                  <span lang="bn">উড়াল</span> — a taking-off
                </dd>
              </div>
            </dl>
            <Link href="/contact" className={`${primaryButtonClass} mt-6 w-full`}>
              Get in touch <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}
