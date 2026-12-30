"use client";

import { useEffect, useId, useRef } from "react";

export type SummaryError = { id: string; message: string };

export function ErrorSummary({
  errors,
  focusToken,
  title = "Check the highlighted fields",
  className = "mt-5",
}: {
  errors: SummaryError[];
  focusToken: number;
  title?: string;
  className?: string;
}) {
  const headingId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusToken > 0) ref.current?.focus();
  }, [focusToken]);

  if (errors.length === 0) return null;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-labelledby={headingId}
      className={`${className} rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))]`}
    >
      <p id={headingId} className="font-bold">
        {title}
      </p>
      <ul className="mt-1.5 list-disc space-y-1 pl-5">
        {errors.map((error) => (
          <li key={error.id}>
            <a
              href={`#${error.id}`}
              onClick={(event) => {
                event.preventDefault();
                const target = document.getElementById(error.id);
                target?.focus();
                target?.scrollIntoView({ block: "center" });
              }}
              className="font-semibold underline decoration-clay/50 underline-offset-2 hover:decoration-clay"
            >
              {error.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
