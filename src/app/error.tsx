"use client";

import Link from "next/link";
import { useEffect } from "react";

import { ArrowRightIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { Wordmark } from "@/components/wordmark";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="wrap flex h-[70px] items-center">
        <Wordmark />
      </header>
      <main id="main" className="wrap flex flex-1 flex-col justify-center py-16">
        <p className="eyebrow text-clay">Something went wrong</p>
        <h1 className="mt-3 max-w-2xl font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02]">
          This page didn&apos;t load.
        </h1>
        <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink-soft">
          The page ran into a problem before it could finish. Try again, and if it keeps
          happening, head back home and start from there.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={reset} className={primaryButtonClass}>
            Try again
          </button>
          <Link href="/" className={secondaryButtonClass}>
            Back to home <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
