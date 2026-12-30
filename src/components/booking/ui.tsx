"use client";

import type { ReactNode } from "react";

import { errorTextClass, labelClass } from "@/components/ui/styles";

export function HonestyStamp({
  children,
  tone = "sample",
}: {
  children: ReactNode;
  tone?: "sample" | "demo" | "confirmed" | "neutral";
}) {
  const tones: Record<string, string> = {
    sample: "border-ink/30 text-ink-soft",
    demo: "border-marigold-deep text-marigold-deep",
    confirmed: "border-moss/30 bg-moss-soft text-moss",
    neutral: "border-line-strong text-ink-soft",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-5 ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function Notice({
  id,
  title,
  children,
  tone = "info",
  className = "",
}: {
  id?: string;
  title?: string;
  children: ReactNode;
  tone?: "info" | "demo" | "danger" | "success";
  className?: string;
}) {
  const tones: Record<string, string> = {
    info: "border-line bg-paper text-ink-soft",
    demo: "border-marigold-deep/50 bg-marigold-soft/60 text-ink",
    danger: "border-clay/40 bg-paper-soft text-clay",
    success: "border-moss/30 bg-moss-soft/60 text-ink",
  };
  return (
    <div id={id} className={`rounded-xl border p-4 text-[13px] leading-relaxed ${tones[tone]} ${className}`}>
      {title && <p className="font-extrabold">{title}</p>}
      <div className={title ? "mt-1" : undefined}>{children}</div>
    </div>
  );
}

export function FieldShell({
  id,
  label,
  error,
  hint,
  children,
  className = "",
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={errorTextClass}>
          {error}
        </p>
      )}
    </div>
  );
}

export function BookingSkeleton() {
  return (
    <div
      className="wrap min-h-[calc(100svh-70px)] py-10 md:py-14"
      aria-busy="true"
    >
      <p role="status" aria-live="polite" className="sr-only">
        Loading your booking…
      </p>
      {/* Keep the shell close to the final gate/booking layout and reserve
          vertical space so the skeleton → content swap does not shift the page. */}
      <div aria-hidden="true" className="min-h-[560px] md:min-h-[620px]">
        <span className="skeleton block h-4 w-24 rounded" />
        <span
          className="skeleton mt-2 block w-[min(100%,34rem)] rounded-lg"
          style={{ height: "calc(2.04 * clamp(2.3rem, 4.6vw, 3.3rem))" }}
        />
        <span className="skeleton mt-3 block h-4 w-full max-w-2xl rounded" />
        <span className="skeleton mt-1.5 block h-4 w-2/3 max-w-xl rounded" />
        <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
          <span className="skeleton block min-h-[320px] rounded-2xl" />
          <span className="skeleton hidden min-h-[280px] rounded-2xl lg:block" />
        </div>
      </div>
    </div>
  );
}
