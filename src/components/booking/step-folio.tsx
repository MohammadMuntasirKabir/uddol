"use client";

import { CheckIcon } from "@/components/icons";

export type BookingStep = 1 | 2 | 3 | 4;

const STEPS: { step: BookingStep; label: string }[] = [
  { step: 1, label: "Travellers" },
  { step: 2, label: "Add-ons" },
  { step: 3, label: "Payment" },
  { step: 4, label: "Confirmation" },
];

export function StepFolio({ current }: { current: BookingStep }) {
  return (
    <nav aria-label="Booking steps" className="mt-6">
      <p className="text-[12px] font-bold text-ink-soft md:hidden">
        Step {current} of {STEPS.length} · {STEPS.find((item) => item.step === current)?.label}
      </p>
      <ol className="hidden items-center gap-3 md:flex">
        {STEPS.map((item, index) => {
          const isCurrent = item.step === current;
          const isDone = item.step < current;
          return (
            <li
              key={item.step}
              aria-current={isCurrent ? "step" : undefined}
              className="flex items-center gap-3"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-display text-[15px] leading-none ${
                  isCurrent
                    ? "border-ink bg-ink text-paper"
                    : isDone
                      ? "border-moss/40 bg-moss-soft text-moss"
                      : "border-line-strong text-ink-soft"
                }`}
              >
                {isDone ? <CheckIcon className="h-4 w-4" /> : String(item.step).padStart(2, "0")}
              </span>
              <span
                className={`text-[13px] font-bold ${
                  isCurrent
                    ? "text-ink underline decoration-marigold-deep decoration-2 underline-offset-4"
                    : "text-ink-soft"
                }`}
              >
                {item.label}
              </span>
              {index < STEPS.length - 1 && (
                <span className="dashed-rule hidden w-10 lg:block xl:w-16" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
