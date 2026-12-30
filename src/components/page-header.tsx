export function PageHeader({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string;
  title: React.ReactNode;
  lead?: string;
}) {
  return (
    <header className="border-b border-line bg-paper-soft">
      <div className="wrap py-14 md:py-20">
        <p className="eyebrow text-clay">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-balance font-display text-[clamp(2.4rem,5.4vw,4rem)] leading-[1.0] tracking-[-0.015em]">
          {title}
        </h1>
        {lead && (
          <p className="mt-5 max-w-2xl text-pretty text-[15.5px] leading-relaxed text-ink-soft">
            {lead}
          </p>
        )}
      </div>
    </header>
  );
}
