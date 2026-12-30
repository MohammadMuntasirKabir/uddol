import Link from "next/link";

import { HelpCentre } from "@/components/content/help-centre";
import { HonestyStamp } from "@/components/content/honesty-stamp";
import { ArrowRightIcon } from "@/components/icons";
import { JsonLd, faqPageJsonLd } from "@/components/json-ld";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { faqCategories, faqs, help } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("help");

const usefulLinks = [
  { label: "Offers board (sample)", href: "/offers" },
  { label: "Cancellation & refund policy (draft)", href: "/policies/cancellation" },
  { label: "Terms & conditions (draft)", href: "/terms" },
  { label: "Privacy policy (draft)", href: "/privacy" },
  { label: "Search sample flights", href: "/flights" },
];

export default function HelpPage() {
  return (
    <>
      <JsonLd data={faqPageJsonLd(faqs)} />
      <PageHeader
        eyebrow={help.eyebrow}
        title={
          <>
            Answers <em className="italic text-clay">before you ask.</em>
          </>
        }
        lead={help.lead}
      />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <HelpCentre categories={faqCategories} articles={faqs} />

          <aside className="space-y-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:pr-1">
            <div className="rounded-2xl border border-ink/80 bg-paper-soft p-6 shadow-[4px_4px_0_0_var(--color-ink)]">
              <HonestyStamp tone="not-connected">Support being connected</HonestyStamp>
              <h2 className="mt-4 font-display text-[26px] leading-tight">
                {help.contactTitle}
              </h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                {help.contactBody}
              </p>
              <div className="mt-5 flex flex-col gap-3">
                <Link href="/contact" className={`${primaryButtonClass} w-full`}>
                  Check contact status <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <Link href="/faq" className={`${secondaryButtonClass} w-full`}>
                  Browse the full FAQ
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-paper-soft p-6">
              <p className="eyebrow text-ink-mute">Useful pages</p>
              <ul className="mt-4 space-y-2.5">
                {usefulLinks.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[13.5px] font-semibold text-ink-soft underline decoration-line-strong decoration-1 underline-offset-4 transition hover:text-ink hover:decoration-marigold"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
