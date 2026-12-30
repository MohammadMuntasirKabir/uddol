export function SampleStamp({ label = "Sample" }: { label?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-ink/30 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">
      {label}
    </span>
  );
}
