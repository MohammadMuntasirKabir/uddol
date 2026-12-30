"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ArrowLeftIcon, MailIcon } from "@/components/icons";
import {
  errorTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/ui/styles";
import { apiFetch, postJson } from "@/lib/api";
import type { MetaData } from "@/lib/types";

import { AvailabilityNotice } from "./availability-notice";
import { ErrorSummary, type SummaryError } from "./error-summary";
import { retryAfterSeconds, useCooldown } from "./use-cooldown";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [summaryToken, setSummaryToken] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [meta, setMeta] = useState<MetaData | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const cooldown = useCooldown();

  useEffect(() => {
    let cancelled = false;
    apiFetch<MetaData>("/api/meta").then((res) => {
      if (!cancelled && res.status && res.data) setMeta(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  const unavailable = meta !== null && meta.resetAvailable !== true;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || unavailable || cooldown.active) return;
    const trimmed = email.trim();
    setMessage(null);
    setFormError(null);
    if (!EMAIL_RE.test(trimmed)) {
      setEmailError("Enter the email address you registered with.");
      setSummaryToken((token) => token + 1);
      return;
    }
    setEmailError(null);
    setSubmitting(true);
    const res = await postJson<unknown>("/api/auth/forgot-password", { email: trimmed });
    setSubmitting(false);
    if (res.status) {
      setMessage(res.message || "If that email is registered, reset instructions are on their way.");
    } else {
      if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
      setFormError(res.message || "We could not start a password reset. Please try again.");
    }
  };

  const summaryErrors: SummaryError[] = emailError
    ? [{ id: "forgot-email", message: emailError }]
    : [];

  const buttonDescription = [unavailable ? "forgot-unavailable" : "", cooldown.active ? "forgot-cooldown" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="w-full max-w-[440px] py-6 lg:py-0">
      <p className="eyebrow text-clay">Account help</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em]">
        Forgot your password?
      </h1>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
        Enter the email you registered with and we&apos;ll point you the right way.
      </p>

      {unavailable && (
        <AvailabilityNotice id="forgot-unavailable" title="Password reset isn't open yet.">
          Reset will arrive together with online sign-in. Until then, agency registration and
          email verification are the live steps.
        </AvailabilityNotice>
      )}

      <form
        onSubmit={submit}
        noValidate
        className="mt-6 space-y-4"
        aria-describedby={unavailable ? "forgot-unavailable" : undefined}
      >
        <ErrorSummary errors={summaryErrors} focusToken={summaryToken} />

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
              required
              disabled={unavailable}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="you@example.com"
              aria-invalid={!!emailError || undefined}
              aria-describedby={emailError ? "forgot-email-error" : undefined}
              className={`${inputClass} pl-10 ${emailError ? "border-clay ring-2 ring-clay/20" : ""}`}
            />
          </div>
          {emailError && (
            <p id="forgot-email-error" className={errorTextClass}>
              {emailError}
            </p>
          )}
        </div>

        {cooldown.active && (
          <p
            id="forgot-cooldown"
            role="status"
            aria-live="polite"
            className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay"
          >
            Too many attempts. Try again in {cooldown.secondsLeft} s.
          </p>
        )}

        {formError && (
          <p
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))]"
          >
            {formError}
          </p>
        )}
        {message && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-xl border border-moss/25 bg-moss-soft px-4 py-3 text-[13px] font-semibold text-moss"
          >
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || unavailable || cooldown.active}
          aria-describedby={buttonDescription || undefined}
          className={`${primaryButtonClass} w-full`}
        >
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
