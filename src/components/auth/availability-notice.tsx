export function AvailabilityNotice({
  id,
  title,
  children,
  className = "mt-5",
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      id={id}
      role="note"
      className={`${className} rounded-xl border border-marigold/50 bg-marigold-soft/60 px-4 py-3 text-[12.5px] leading-relaxed text-ink`}
    >
      <p className="font-bold">{title}</p>
      <p className="mt-0.5 text-ink-soft">{children}</p>
    </div>
  );
}
