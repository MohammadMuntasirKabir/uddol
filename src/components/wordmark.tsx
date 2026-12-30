import Link from "next/link";

import { site } from "@/content/site";

export function Wordmark({
  tone = "ink",
  compact = false,
}: {
  tone?: "ink" | "paper";
  compact?: boolean;
}) {
  const main = tone === "ink" ? "text-ink" : "text-paper";
  // The small Bengali companion used to ride on opacity-55, which dropped to 4.03:1 on paper.
  // Use solid token colours instead: ink-soft on paper (6.95:1) and paper/75 on ink (~9:1).
  const companion = tone === "ink" ? "text-ink-soft" : "text-paper/75";
  return (
    <Link
      href="/"
      prefetch={false}
      aria-label="Uddol — home"
      className={`inline-flex items-baseline gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep ${main}`}
    >
      <span className="font-display text-[30px] leading-none tracking-[-0.01em]">
        uddol<span className="text-marigold">.</span>
      </span>
      {!compact && (
        <span
          lang="bn"
          aria-hidden
          className={`font-bengali text-[13px] leading-none ${companion}`}
        >
          {site.bengali}
        </span>
      )}
    </Link>
  );
}
