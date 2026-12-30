import Link from "next/link";
import type { ReactNode } from "react";

import { ArrowRightIcon, MailIcon, MapPinIcon, PhoneIcon } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { primaryButtonClass } from "@/components/ui/styles";
import { contact } from "@/content/pages";
import { site } from "@/content/site";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("contact");

function Channel({ href, children }: { href?: string; children: ReactNode }) {
  const shell = "block rounded-2xl border border-line bg-paper-soft p-6";
  if (href) {
    return (
      <a
        href={href}
        className={`${shell} transition hover:border-ink hover:shadow-[4px_4px_0_0_var(--color-ink)]`}
      >
        {children}
      </a>
    );
  }
  return <div className={shell}>{children}</div>;
}

export default function ContactPage() {
  return (
    <>
      <PageHeader eyebrow="Contact" title={contact.title} lead={contact.lead} />

      <section className="wrap py-14 md:py-20">
        <div className="grid gap-5 md:grid-cols-3">
          <Channel href={site.contact.emailHref}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-paper text-ink">
              <MailIcon className="h-5 w-5" />
            </span>
            <p className="eyebrow mt-5 text-ink-mute">Email</p>
            <p className="mt-1.5 text-[16px] font-extrabold break-all">{site.contact.email}</p>
            <p className="mt-2 text-[13px] text-ink-soft">{contact.emailNote}</p>
          </Channel>

          <Channel href={site.contact.phoneHref}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-paper text-ink">
              <PhoneIcon className="h-5 w-5" />
            </span>
            <p className="eyebrow mt-5 text-ink-mute">Phone</p>
            <p className="mt-1.5 text-[16px] font-extrabold">{site.contact.phone}</p>
            <p className="mt-2 text-[13px] text-ink-soft">{contact.phoneNote}</p>
          </Channel>

          <div className="rounded-2xl border border-line bg-paper-soft p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-paper text-ink">
              <MapPinIcon className="h-5 w-5" />
            </span>
            <p className="eyebrow mt-5 text-ink-mute">Office</p>
            <p className="mt-1.5 text-[16px] font-extrabold">{site.contact.address}</p>
            <p className="mt-2 text-[13px] text-ink-soft">{contact.officeNote}</p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start gap-4 rounded-2xl border border-dashed border-line bg-paper p-6 text-[13px] leading-relaxed text-ink-soft md:flex-row md:items-center md:justify-between">
          <p className="max-w-xl">{contact.placeholderNote}</p>
          <Link href="/faq" className={primaryButtonClass}>
            Read the FAQ <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </>
  );
}
