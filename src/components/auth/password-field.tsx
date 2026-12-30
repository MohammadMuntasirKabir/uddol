"use client";

import { useState } from "react";

import { EyeIcon, EyeOffIcon, LockIcon } from "@/components/icons";
import { inputClass } from "@/components/ui/styles";

export function PasswordField({
  id,
  value,
  onChange,
  placeholder,
  error,
  autoComplete,
  action,
  onBlur,
  describedBy,
  required,
  disabled,
  maxLength,
  minLength,
  visible: controlledVisible,
  onVisibleChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  autoComplete?: string;
  action?: React.ReactNode;
  onBlur?: () => void;
  describedBy?: string;
  required?: boolean;
  disabled?: boolean;
  maxLength?: number;
  minLength?: number;
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
}) {
  const [internalVisible, setInternalVisible] = useState(false);
  const visible = controlledVisible ?? internalVisible;
  const setVisible = (next: boolean) => {
    if (onVisibleChange) onVisibleChange(next);
    else setInternalVisible(next);
  };

  return (
    <div className="relative">
      <LockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        disabled={disabled}
        maxLength={maxLength}
        minLength={minLength}
        aria-required={required || undefined}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy || undefined}
        className={`${inputClass} pl-10 ${action ? "pr-[10.75rem]" : "pr-12"} ${
          error ? "border-clay ring-2 ring-clay/20" : ""
        }`}
      />
      <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        {action}
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          disabled={disabled}
          onClick={() => setVisible(!visible)}
          className="flex h-11 w-11 items-center justify-center rounded-full text-ink-mute transition hover:bg-paper-deep hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))]"
        >
          {visible ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
