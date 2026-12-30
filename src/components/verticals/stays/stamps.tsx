export function SampleStamp({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-ink/30 px-2 py-0.5 text-[11px] font-bold tracking-wide text-ink-soft uppercase ${className}`}
    >
      Sample
    </span>
  );
}

export function NotConnectedStamp({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-clay/40 bg-clay/5 px-2 py-0.5 text-[11px] font-bold tracking-wide text-clay uppercase ${className}`}
    >
      Not connected
    </span>
  );
}
