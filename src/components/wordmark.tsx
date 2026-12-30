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
          className="font-bengali text-[13px] leading-none opacity-55"
        >
          {site.bengali}
        </span>
      )}
    </Link>
  );
}
