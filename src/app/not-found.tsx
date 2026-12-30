import Link from "next/link";

import { ArrowRightIcon } from "@/components/icons";
import { Wordmark } from "@/components/wordmark";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("notFound");

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 right-[-100px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle_at_center,var(--color-marigold-soft),transparent_68%)]"
      />
      <header className="wrap relative flex h-[70px] items-center">
        <Wordmark />
      </header>
      <main id="main" className="wrap relative flex flex-1 flex-col justify-center py-16">
        <p className="font-display text-[clamp(5rem,16vw,11rem)] leading-none tracking-[-0.03em] text-ink/[0.08]">
          404
        </p>
        <p className="eyebrow mt-2 text-clay">Off the route map</p>
        <h1 className="mt-3 max-w-2xl font-display text-[clamp(2.4rem,5vw,3.8rem)] leading-[1.02]">
          This page never made it to the gate.
        </h1>
        <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink-soft">
          The link may be old, or the page may not be built yet. The search desk is open, though.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-[14px] font-bold text-paper transition hover:bg-marigold hover:text-ink"
          >
            Back to home <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <Link
            href="/#search-ticket"
            className="inline-flex h-12 items-center justify-center rounded-full border border-line-strong px-6 text-[14px] font-bold transition hover:border-ink hover:bg-paper-deep"
          >
            Search flights
          </Link>
        </div>
      </main>
    </div>
  );
}
