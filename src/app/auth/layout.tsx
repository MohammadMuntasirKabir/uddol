import Link from "next/link";

import { ArrowLeftIcon, CheckIcon } from "@/components/icons";
import { Wordmark } from "@/components/wordmark";

const POINTS = [
  "Search sample fares today — live inventory arrives when booking opens.",
  "Agency and individual registration open here once the server says they are available; email codes verify both.",
  "One account for flights, stays, holidays and visa support as each opens.",
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-ink focus:px-5 focus:text-[14px] focus:font-bold focus:text-paper focus:outline-2 focus:outline-offset-2 focus:outline-marigold-deep"
      >
        Skip to main content
      </a>
      <aside
        aria-label="About Uddol accounts"
        className="relative hidden overflow-hidden bg-ink p-10 text-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[43%] lg:flex-col lg:justify-between lg:self-start xl:p-14"
      >
        <svg
          aria-hidden
          viewBox="0 0 700 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <circle cx="560" cy="150" r="150" fill="#e8922e" fillOpacity="0.16" />
          <path
            d="M-40 720 C 140 600, 260 380, 470 360 S 720 220, 780 80"
            stroke="#f6f0e4"
            strokeOpacity="0.25"
            strokeDasharray="2 9"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M-40 810 C 200 700, 380 560, 620 520 S 760 420, 800 330"
            stroke="#e8922e"
            strokeOpacity="0.55"
            strokeDasharray="2 9"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>

        <div className="relative">
          <Wordmark tone="paper" />
        </div>

        <div className="relative">
          <p className="eyebrow text-marigold">
            <span lang="bn" className="font-bengali">
              উড়াল
            </span>{" "}
            · Uddol travel account
          </p>
          <p className="mt-4 max-w-md font-display text-[clamp(2.4rem,3.6vw,3.4rem)] leading-[1.02] tracking-[-0.01em]">
            One account for flights, stays and the <em className="italic text-marigold">paperwork</em> in
            between.
          </p>
          <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-paper/80">
            Agency accounts carry licence checks; individual accounts keep it to six fields. Both
            verify by email before sign-in.
          </p>
        </div>

        <ul className="relative space-y-3.5">
          {POINTS.map((point) => (
            <li key={point} className="flex items-start gap-3 text-[13.5px] leading-relaxed text-paper/80">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-marigold text-ink">
                <CheckIcon className="h-3 w-3" strokeWidth={2.4} />
              </span>
              {point}
            </li>
          ))}
          <li className="pt-6 text-[11.5px] text-paper/75">© {new Date().getFullYear()} Uddol</li>
        </ul>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header>
          <div className="flex items-center justify-between px-5 py-5 md:px-8 lg:hidden">
            <Wordmark />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[13px] font-bold text-ink-soft hover:text-ink"
            >
              <ArrowLeftIcon className="h-4 w-4" /> Home
            </Link>
          </div>
          <div className="hidden justify-end px-8 pt-7 lg:flex">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-sm text-[13px] font-bold text-ink-soft transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-focus,var(--color-marigold))]"
            >
              <ArrowLeftIcon className="h-4 w-4" /> Back to home
            </Link>
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="flex flex-1 items-start justify-center px-5 pt-2 pb-16 focus:outline-none md:px-8 lg:items-center lg:pt-4 xl:px-14"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
