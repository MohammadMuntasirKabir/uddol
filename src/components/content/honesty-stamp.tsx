import type { ReactNode } from "react";

type Tone = "sample" | "live" | "placeholder" | "not-connected" | "preview";

const TONES: Record<Tone, string> = {
  sample: "border-ink/30 bg-paper text-ink-soft",
  live: "border-moss/40 bg-moss-soft text-moss",
  placeholder: "border-clay/45 bg-paper text-clay",
  "not-connected": "border-clay/45 bg-paper text-clay",
  preview: "border-marigold bg-marigold-soft text-ink",
};

export function HonestyStamp({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em] ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
