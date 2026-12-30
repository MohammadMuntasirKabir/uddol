"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ArrowLeftIcon, ArrowRightIcon, MailIcon } from "@/components/icons";
import {
  errorTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
} from "@/components/ui/styles";
import { postJson } from "@/lib/api";

import { AvailabilityNotice } from "./availability-notice";
import { ErrorSummary, type SummaryError } from "./error-summary";
import { retryAfterSeconds, useCooldown } from "./use-cooldown";
import { isRegistrationPaused, useMeta } from "./use-meta";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_MESSAGE = "If that email is registered, reset instructions are on their way.";

type ForgotPasswordData = {
  resetToken?: string;
  expiresAt?: string;
};

function formatExpiry(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function ForgotPasswordForm({ initialEmail }: { initialEmail?: string }) {
  const meta = useMeta();
  const [email, setEmail] = useState(initialEmail ?? "");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resetExpiresAt, setResetExpiresAt] = useState<string | null>(null);
  const [resetEmail, setResetEmail] = useState("");
  const [summaryToken, setSummaryToken] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const cooldown = useCooldown();

  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  const resetAvailable =
    meta === null ? null : meta.resetAvailable === true || meta.capabilities?.reset === true;
  const unavailable = resetAvailable === false;
  const registrationPaused = isRegistrationPaused(meta);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || unavailable || cooldown.active) return;
    const trimmed = email.trim();
    setMessage(null);
    setResetToken(null);
    setResetExpiresAt(null);
    setFormError(null);
    if (!EMAIL_RE.test(trimmed)) {
      setEmailError("Enter the email address you registered with.");
      setSummaryToken((token) => token + 1);
      return;
    }
    setEmailError(null);
    setSubmitting(true);
    const res = await postJson<ForgotPasswordData>("/api/auth/forgot-password", { email: trimmed });
    setSubmitting(false);
    if (res.status) {
      const data = res.data && typeof res.data === "object" ? res.data : null;
      const token =
        data && typeof data.resetToken === "string" && data.resetToken ? data.resetToken : null;
      const expiresAt =
        data && typeof data.expiresAt === "string" && data.expiresAt ? data.expiresAt : null;
      setResetEmail(trimmed);
      setResetToken(token);
      setResetExpiresAt(expiresAt);
      setMessage(res.message || GENERIC_MESSAGE);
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

  const resetHref = resetToken
    ? `/auth/reset-password?token=${encodeURIComponent(resetToken)}${
        resetEmail ? `&email=${encodeURIComponent(resetEmail)}` : ""
      }`
    : null;
  const expiryLabel = formatExpiry(resetExpiresAt);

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
          {registrationPaused
            ? "Password reset will arrive together with online sign-in. New registrations are paused right now."
            : "Reset will arrive together with online sign-in. Until then, registration and email verification are the live steps."}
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
              maxLength={254}
              disabled={unavailable}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError(null);
                if (message) {
                  setMessage(null);
                  setResetToken(null);
                  setResetExpiresAt(null);
                }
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
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-moss/25 bg-moss-soft px-4 py-3 text-[13px] font-semibold text-moss"
          >
            <p>{message}</p>
            {resetHref && (
              <>
                <p className="mt-2 text-[12px] font-medium leading-relaxed text-ink-soft">
                  Demo mode — no email is sent; the reset link is shown here instead.
                  {expiryLabel ? ` It expires at ${expiryLabel}.` : ""}
                </p>
                <Link href={resetHref} className={`${primaryButtonClass} mt-3 w-full`}>
                  Continue to reset password
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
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
        className="mt-6 inline-flex min-h-6 items-center gap-2 text-[13.5px] font-bold text-ink hover:text-clay"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to sign in
      </Link>
    </div>
  );
}
