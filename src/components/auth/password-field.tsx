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
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string;
  autoComplete?: string;
  action?: React.ReactNode;
  onBlur?: () => void;
}) {
  const [visible, setVisible] = useState(false);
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
        aria-invalid={!!error || undefined}
        className={`${inputClass} pl-10 ${action ? "pr-[7.5rem]" : "pr-11"} ${
          error ? "border-clay ring-2 ring-clay/20" : ""
        }`}
      />
      <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
        {action}
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((v) => !v)}
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-mute transition hover:bg-paper-deep hover:text-ink focus-visible:outline-2 focus-visible:outline-marigold"
        >
          {visible ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
