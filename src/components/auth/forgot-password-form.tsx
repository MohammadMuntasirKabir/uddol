"use client";

import Link from "next/link";
import { useState } from "react";

import { ArrowLeftIcon, MailIcon } from "@/components/icons";
import { inputClass, labelClass, primaryButtonClass } from "@/components/ui/styles";
import { postJson } from "@/lib/api";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Enter the email address you registered with.");
      return;
    }
    setError(null);
    setMessage(null);
    setSubmitting(true);
    const res = await postJson<unknown>("/api/auth/forgot-password", { email: trimmed });
    setSubmitting(false);
    if (res.status) {
      setMessage(res.message);
    } else {
      setError(res.message || "We could not start a password reset. Please try again.");
    }
  };

  return (
    <div className="w-full max-w-[440px] py-6 lg:py-0">
      <p className="eyebrow text-clay">Account help</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em]">
        Forgot your password?
      </h1>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
        Pop in the email you registered with and we&apos;ll point you the right way.
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <div>
          <label htmlFor="forgot-email" className={labelClass}>
            Email address
          </label>
          <div className="relative">
            <MailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@agency.com"
              className={`${inputClass} pl-10`}
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-clay/30 bg-clay/10 px-4 py-3 text-[13px] font-semibold text-clay"
          >
            {error}
          </p>
        )}
        {message && (
          <p className="rounded-xl border border-moss/25 bg-moss-soft px-4 py-3 text-[13px] font-semibold text-moss">
            {message}
          </p>
        )}

        <button type="submit" disabled={submitting} className={`${primaryButtonClass} w-full`}>
          {submitting ? "One moment…" : "Send reset instructions"}
        </button>
      </form>

      <Link
        href="/auth/login"
        className="mt-6 inline-flex items-center gap-2 text-[13.5px] font-bold text-ink hover:text-clay"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to sign in
      </Link>
    </div>
  );
}
