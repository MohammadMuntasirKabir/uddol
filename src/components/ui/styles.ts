export const inputClass =
  "min-h-12 w-full rounded-xl border border-line-strong bg-paper-soft px-4 text-[15px] text-ink placeholder:text-ink-mute placeholder:opacity-100 transition focus:border-marigold-deep focus:ring-2 focus:ring-marigold-deep/35 disabled:cursor-not-allowed disabled:opacity-60";

export const selectClass = `${inputClass} appearance-none pr-10`;

export const labelClass = "mb-1.5 block text-[13px] font-semibold text-ink-soft";

export const errorTextClass = "mt-1.5 text-[12.5px] font-medium text-clay";

export const primaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ink px-6 py-2 text-[14px] font-bold text-paper transition hover:bg-marigold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line-strong bg-transparent px-6 py-2 text-[14px] font-bold text-ink transition hover:border-ink hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60";

export const textLinkClass =
  "font-semibold text-ink underline decoration-marigold-deep decoration-2 underline-offset-4 transition hover:text-clay";

export const cardClass = "rounded-2xl border border-line bg-paper-soft";

export const focusRingClass =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/* On ink surfaces the marigold-deep ring (3.1:1) is too faint; marigold is 6.9:1. */
export const focusRingOnInkClass =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold";

/* Shared skip link. Ring is marigold-deep because it sits on the paper page. */
export const skipLinkClass =
  "sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-ink focus:px-5 focus:text-[14px] focus:font-bold focus:text-paper focus:outline-2 focus:outline-offset-2 focus:outline-marigold-deep";

/* Approved text pairs: these clear 4.5:1 on paper / paper-soft (and paper/70 on ink). */
export const mutedTextClass = "text-ink-soft";
export const subtleTextClass = "text-ink-mute";
export const successTextClass = "text-moss";
export const dangerTextClass = "text-clay";
export const onInkMutedTextClass = "text-paper/70";
export const eyebrowOnPaperClass = "eyebrow text-clay";
export const eyebrowOnInkClass = "eyebrow text-marigold";
