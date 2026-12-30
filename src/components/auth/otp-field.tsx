"use client";

import { useEffect, useRef } from "react";

export const OTP_MIN_LENGTH = 4;
export const OTP_MAX_LENGTH = 6;

/**
 * Six-box code field that accepts the server's 4–6 digit codes.
 * Supports auto-advance, paste/autofill spreading, arrow keys and backspace.
 */
export function OtpField({
  value,
  onChange,
  length = OTP_MAX_LENGTH,
  error,
  describedBy,
  disabled,
  autoFocus,
  legend = "Verification code",
  hintId,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  error?: string | null;
  describedBy?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  legend?: string;
  hintId?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");

  const focusIndex = (index: number) => {
    window.setTimeout(() => {
      const input = refs.current[Math.max(0, Math.min(length - 1, index))];
      input?.focus();
      input?.select();
    }, 0);
  };

  useEffect(() => {
    if (!autoFocus) return;
    const timer = window.setTimeout(() => {
      refs.current[0]?.focus();
      refs.current[0]?.select();
    }, 50);
    return () => window.clearTimeout(timer);
  }, [autoFocus]);

  const commit = (index: number, raw: string, moveFocus: boolean) => {
    const incoming = raw.replace(/\D/g, "");
    const next = [...digits];
    if (!incoming) {
      next[index] = "";
      onChange(next.join("").replace(/\s+/g, ""));
      return;
    }
    const clipped = incoming.slice(0, length - index);
    clipped.split("").forEach((char, offset) => {
      next[index + offset] = char;
    });
    // Compact any gaps so the parent always receives a contiguous code.
    const joined = next.filter(Boolean).join("").slice(0, length);
    onChange(joined);
    if (moveFocus) focusIndex(index + clipped.length);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < length - 1) {
      event.preventDefault();
      refs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (index: number, event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, length - index);
    if (!pasted) return;
    event.preventDefault();
    const next = [...digits];
    pasted.split("").forEach((char, offset) => {
      next[index + offset] = char;
    });
    onChange(next.filter(Boolean).join("").slice(0, length));
    focusIndex(index + pasted.length);
  };

  const describedByIds = [describedBy, hintId].filter(Boolean).join(" ");

  return (
    <fieldset>
      <legend className="mb-2.5 text-[12.5px] font-semibold text-ink-soft">{legend}</legend>
      <div className="flex gap-1.5 sm:gap-2.5">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              refs.current[index] = element;
            }}
            id={index === 0 ? "otp-first" : undefined}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={length}
            required={index === 0}
            disabled={disabled}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedByIds || undefined}
            value={digit}
            onChange={(event) => {
              const raw = event.target.value;
              const nativeType = (event.nativeEvent as InputEvent).inputType;
              const isDeletion = typeof nativeType === "string" && nativeType.startsWith("delete");
              commit(index, raw, !isDeletion);
            }}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
            onFocus={(event) => event.target.select()}
            className={`h-14 w-10 rounded-xl border bg-paper-soft text-center font-display text-[24px] leading-none text-ink outline-none transition focus:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))] disabled:cursor-not-allowed disabled:opacity-60 sm:h-16 sm:w-14 sm:rounded-2xl sm:text-[30px] ${
              error ? "border-clay ring-2 ring-clay/20" : "border-line"
            }`}
          />
        ))}
      </div>
    </fieldset>
  );
}
