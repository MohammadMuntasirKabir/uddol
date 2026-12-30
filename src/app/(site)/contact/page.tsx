import Link from "next/link";

import { HonestyStamp } from "@/components/content/honesty-stamp";
import { ArrowRightIcon, MailIcon, MapPinIcon, PhoneIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { contact } from "@/content/pages";
import { site } from "@/content/site";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("contact");

export default function ContactPage() {
  return (
    <>
      <PageHeader eyebrow="Contact" title={contact.title} lead={contact.lead} />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="rounded-2xl border border-ink/80 bg-paper-soft p-6 shadow-[4px_4px_0_0_var(--color-ink)] md:p-8">
            <HonestyStamp tone="not-connected">Support being connected</HonestyStamp>
            <h2 className="mt-4 max-w-xl font-display text-[clamp(1.9rem,3.4vw,2.6rem)] leading-[1.05] tracking-[-0.01em]">
              {contact.status.title}
            </h2>
            <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-soft">
              {contact.status.body}
            </p>
            <p className="mt-4 max-w-2xl rounded-xl border border-clay/40 bg-paper px-4 py-3 text-[13px] leading-relaxed text-clay">
              {contact.status.note}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/help" className={primaryButtonClass}>
                Open the Help centre <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link href="/faq" className={secondaryButtonClass}>
                Read the FAQ
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-dashed border-clay/50 bg-paper p-6 md:p-8">
            <HonestyStamp tone="placeholder">Placeholder channels</HonestyStamp>
            <h2 className="mt-4 font-display text-[26px] leading-tight">Not live yet</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
              {contact.placeholderNote}
            </p>

            <dl className="mt-6 space-y-5">
              <div className="flex gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper-soft text-ink">
                  <MailIcon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <dt className="eyebrow text-ink-mute">Email · placeholder</dt>
                  <dd className="mt-0.5 text-[14.5px] font-extrabold break-all">
                    {site.contact.email}
                  </dd>
                  <dd className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {contact.channelNotes.email}
                  </dd>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper-soft text-ink">
                  <PhoneIcon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <dt className="eyebrow text-ink-mute">Phone · not connected</dt>
                  <dd className="mt-0.5 text-[14.5px] font-extrabold">{site.contact.phone}</dd>
                  <dd className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {contact.channelNotes.phone}
                  </dd>
                </div>
              </div>

              <div className="flex gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper-soft text-ink">
                  <MapPinIcon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <dt className="eyebrow text-ink-mute">Office · being confirmed</dt>
                  <dd className="mt-0.5 text-[14.5px] font-extrabold">{site.contact.address}</dd>
                  <dd className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                    {contact.channelNotes.office}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-line bg-paper-soft p-6">
            <p className="eyebrow text-ink-mute">Agency registration</p>
            <h2 className="mt-2 font-display text-[26px] leading-tight">{contact.agency.title}</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">{contact.agency.body}</p>
            <Link href="/auth/signup" className={`${secondaryButtonClass} mt-5`}>
              Agency sign-up <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-2xl border border-line bg-paper-soft p-6">
            <p className="eyebrow text-ink-mute">Routes & partnerships</p>
            <h2 className="mt-2 font-display text-[26px] leading-tight">{contact.help.title}</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">{contact.help.body}</p>
            <Link href="/help" className={`${secondaryButtonClass} mt-5`}>
              Browse the Help centre
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
