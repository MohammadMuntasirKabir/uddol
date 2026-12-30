import Link from "next/link";
import type { ComponentType } from "react";

import {
  ArrowRightIcon,
  MailIcon,
  SearchIcon,
  SparkIcon,
  type IconProps,
} from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";

type HelpfulLink = {
  href: string;
  label: string;
  detail: string;
  Icon: ComponentType<IconProps>;
};

const helpfulLinks: HelpfulLink[] = [
  {
    href: "/#search-ticket",
    label: "Search flights",
    detail: "Sample fares from Dhaka and Chattogram.",
    Icon: SearchIcon,
  },
  {
    href: "/faq",
    label: "Help & FAQ",
    detail: "Plain answers about search, accounts and refunds.",
    Icon: SparkIcon,
  },
  {
    href: "/contact",
    label: "Contact us",
    detail: "Reach the desk in Dhaka on working days.",
    Icon: MailIcon,
  },
];

export function NotFoundActions() {
  return (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      <Link href="/#search-ticket" className={primaryButtonClass}>
        Search flights <SearchIcon className="h-4 w-4" />
      </Link>
      <Link href="/" className={secondaryButtonClass}>
        Back to home <ArrowRightIcon className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function HelpfulLinks() {
  return (
    <nav
      aria-label="Helpful links"
      className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3"
    >
      {helpfulLinks.map(({ href, label, detail, Icon }) => (
        <Link
          key={href}
          href={href}
          prefetch={false}
          className="group flex flex-col gap-1.5 bg-paper-soft p-5 transition hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
        >
          <span className="eyebrow flex items-center gap-2 text-clay">
            <Icon className="h-3.5 w-3.5" /> {label}
          </span>
          <span className="text-[13.5px] leading-relaxed text-ink-soft">{detail}</span>
        </Link>
      ))}
    </nav>
  );
}
