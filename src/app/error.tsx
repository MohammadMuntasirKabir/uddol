"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { ArrowLeftIcon, AlertIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass, skipLinkClass } from "@/components/ui/styles";
import { Wordmark } from "@/components/wordmark";

import { HelpfulLinks } from "./not-found-actions";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-paper">
      <meta name="robots" content="noindex, nofollow" />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 right-[-100px] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle_at_center,var(--color-marigold-soft),transparent_68%)]"
      />
      <svg
        aria-hidden
        viewBox="0 0 800 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        className="pointer-events-none absolute inset-y-0 right-0 hidden h-full w-1/2 md:block"
      >
        <path
          d="M120 760 C 260 620, 360 430, 580 400 S 740 260, 800 120"
          className="stroke-line"
          strokeWidth="1.5"
          strokeDasharray="2 9"
          strokeLinecap="round"
        />
        <circle cx="580" cy="400" r="5" className="fill-clay" />
      </svg>

      <a href="#main" className={skipLinkClass}>
        Skip to main content
      </a>

      <header className="wrap relative flex h-[70px] items-center justify-between gap-4">
        <Wordmark />
        <Link
          href="/faq"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[13px] font-bold text-ink-soft transition hover:text-ink"
        >
          <ArrowLeftIcon className="h-4 w-4" /> Help & FAQ
        </Link>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="wrap relative flex flex-1 flex-col justify-center py-12 focus:outline-none md:py-16"
      >
        <p className="eyebrow flex items-center gap-2 text-clay">
          <AlertIcon className="h-3.5 w-3.5" /> Something went wrong
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-3 max-w-2xl text-balance font-display text-[clamp(2.4rem,5vw,3.8rem)] leading-[1.02] tracking-[-0.01em] focus:outline-none"
        >
          This page didn&apos;t load.
        </h1>
        <p className="mt-4 max-w-lg text-pretty text-[15px] leading-relaxed text-ink-soft">
          The page ran into a problem before it could finish. Try again — if it keeps
          happening, head back home or ask the help desk.
        </p>
        {error.digest && (
          <p className="mt-3 text-[12.5px] text-ink-mute">
            Reference: <span className="font-mono">{error.digest}</span>
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button type="button" onClick={reset} className={primaryButtonClass}>
            Try again
          </button>
          <Link href="/" className={secondaryButtonClass}>
            Back to home
          </Link>
        </div>

        <HelpfulLinks />
      </main>
    </div>
  );
}
