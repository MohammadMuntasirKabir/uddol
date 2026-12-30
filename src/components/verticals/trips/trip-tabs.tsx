import Link from "next/link";

const TABS = [
  { key: "holiday", label: "Holidays", href: "/holidays" },
  { key: "umrah", label: "Umrah", href: "/umrah" },
] as const;

export function TripTabs({ active }: { active: "holiday" | "umrah" }) {
  return (
    <nav aria-label="Trip collections" className="flex flex-wrap items-center gap-x-7 gap-y-1 border-b border-line">
      {TABS.map((tab) => {
        const current = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={current ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-0.5 text-[14px] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              current
                ? "border-ink font-extrabold text-ink"
                : "border-transparent font-semibold text-ink-soft hover:border-line-strong hover:text-ink"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
