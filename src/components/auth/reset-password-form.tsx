"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "@/components/icons";
import {
  errorTextClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/ui/styles";
import { postJson } from "@/lib/api";

import { ErrorSummary, type SummaryError } from "./error-summary";
import { PasswordField } from "./password-field";
import { PASSWORD_CHECKS, PASSWORD_MAX_LENGTH, passwordIsStrong } from "./password-rules";
import { retryAfterSeconds, useCooldown } from "./use-cooldown";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const email = (searchParams.get("email") ?? "").trim();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [summaryToken, setSummaryToken] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [tokenInvalid, setTokenInvalid] = useState(false);
  const [announcedMetCount, setAnnouncedMetCount] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const cooldown = useCooldown();

  const metCount = PASSWORD_CHECKS.reduce(
    (count, check) => count + (check.test(password) ? 1 : 0),
    0,
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setAnnouncedMetCount(metCount), 400);
    return () => window.clearTimeout(timer);
  }, [metCount]);

  useEffect(() => {
    if (done || tokenInvalid) headingRef.current?.focus();
  }, [done, tokenInvalid]);

  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  const loginHref = email ? `/auth/login?email=${encodeURIComponent(email)}` : "/auth/login";
  const forgotHref = email
    ? `/auth/forgot-password?email=${encodeURIComponent(email)}`
    : "/auth/forgot-password";

  const missingToken = token.length === 0;
  const blockedToken = missingToken || token.length > 256 || tokenInvalid;

  if (blockedToken) {
    const title = missingToken ? "This reset link is incomplete." : "This reset link has expired.";
    return (
      <div className="w-full max-w-[440px] py-6 lg:py-0">
        <p className="eyebrow text-clay">Account help</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em] focus:outline-none"
        >
          {title}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
          {missingToken
            ? "This link is missing its reset token. Request a new link and we'll start the reset again."
            : "The reset token in this link is invalid or has already expired. Request a new link to choose a new password."}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link href={forgotHref} className={`${primaryButtonClass} w-full`}>
            Request a new link
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <Link href="/auth/login" className={`${secondaryButtonClass} w-full`}>
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="w-full max-w-[440px] py-6 text-center lg:py-0">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-moss text-paper">
          <CheckIcon className="h-7 w-7" strokeWidth={2.2} />
        </span>
        <p className="eyebrow mt-7 text-clay">Password updated</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] focus:outline-none"
        >
          You&apos;re set to sign in.
        </h1>
        <p className="mx-auto mt-4 max-w-sm text-[14.5px] leading-relaxed text-ink-soft">
          Your password has been changed. Sign in with your new password
          {email ? (
            <>
              {" "}
              for <span className="font-bold text-ink">{email}</span>
            </>
          ) : null}
          .
        </p>
        <Link href={loginHref} className={`${primaryButtonClass} mt-7 w-full`}>
          Sign in
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const summaryErrors: SummaryError[] = Object.entries(fieldErrors).map(([key, message]) => ({
    id: `reset-${key}`,
    message,
  }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || cooldown.active) return;
    setFormError(null);
    const problems: Record<string, string> = {};
    if (!password) {
      problems.password = "Create a password.";
    } else if (password.length > PASSWORD_MAX_LENGTH) {
      problems.password = `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`;
    } else if (!passwordIsStrong(password)) {
      problems.password = "Password does not meet all five rules yet.";
    }
    if (confirmPassword !== password) problems.confirmPassword = "Passwords do not match.";
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) {
      setSummaryToken((count) => count + 1);
      return;
    }
    setSubmitting(true);
    const res = await postJson<unknown>("/api/auth/reset-password", {
      token,
      password,
      confirmPassword,
    });
    setSubmitting(false);
    if (res.status) {
      setFormError(null);
      setDone(true);
      return;
    }
    if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
    const invalidToken =
      res.error_code === "INVALID_TOKEN" ||
      (res.status_code === 400 && /token|expired/i.test(res.message)) ||
      res.httpStatus === 404;
    if (invalidToken) {
      setFormError(null);
      setTokenInvalid(true);
      return;
    }
    setFormError(res.message || "We could not reset your password. Please try again.");
  };

  return (
    <div className="w-full max-w-[440px] py-6 lg:py-0">
      <p className="eyebrow text-clay">Account help</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em]">
        Choose a new password.
      </h1>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
        Set a new password
        {email ? (
          <>
            {" "}
            for <span className="font-bold text-ink">{email}</span>
          </>
        ) : null}
        . You&apos;ll sign in with it next.
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <ErrorSummary errors={summaryErrors} focusToken={summaryToken} />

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

        <div>
          <label htmlFor="reset-password" className={labelClass}>
            New password
          </label>
          <PasswordField
            id="reset-password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              if (fieldErrors.password) {
                setFieldErrors((current) => {
                  const next = { ...current };
                  delete next.password;
                  return next;
                });
              }
            }}
            placeholder="8+ characters"
            autoComplete="new-password"
            required
            maxLength={PASSWORD_MAX_LENGTH}
            minLength={8}
            error={fieldErrors.password}
            describedBy={[fieldErrors.password ? "reset-password-error" : "", "reset-password-status"]
              .filter(Boolean)
              .join(" ")}
            visible={passwordVisible}
            onVisibleChange={setPasswordVisible}
          />
          {fieldErrors.password && (
            <p id="reset-password-error" className={errorTextClass}>
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reset-confirmPassword" className={labelClass}>
            Confirm new password
          </label>
          <PasswordField
            id="reset-confirmPassword"
            value={confirmPassword}
            onChange={(value) => {
              setConfirmPassword(value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((current) => {
                  const next = { ...current };
                  delete next.confirmPassword;
                  return next;
                });
              }
            }}
            placeholder="Repeat the password"
            autoComplete="new-password"
            required
            maxLength={PASSWORD_MAX_LENGTH}
            minLength={8}
            error={fieldErrors.confirmPassword}
            describedBy={fieldErrors.confirmPassword ? "reset-confirmPassword-error" : undefined}
            visible={confirmVisible}
            onVisibleChange={setConfirmVisible}
          />
          {fieldErrors.confirmPassword && (
            <p id="reset-confirmPassword-error" className={errorTextClass}>
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <ul
          className="grid gap-x-5 gap-y-1.5 rounded-2xl border border-line-soft bg-paper-soft p-4"
          aria-label="Password requirements"
        >
          {PASSWORD_CHECKS.map((check) => {
            const ok = check.test(password);
            return (
              <li
                key={check.key}
                className={`flex items-center justify-between gap-2 text-[12.5px] font-semibold transition ${
                  ok ? "text-moss" : "text-ink-soft"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      ok ? "border-moss bg-moss text-paper" : "border-line bg-paper"
                    }`}
                  >
                    {ok && <CheckIcon className="h-2.5 w-2.5" strokeWidth={2.6} />}
                  </span>
                  {check.label}
                </span>
                <span className={ok ? "text-moss" : "text-ink-soft"}>{ok ? "Met" : "Not met"}</span>
              </li>
            );
          })}
        </ul>
        <p
          id="reset-password-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="text-[12px] font-medium text-ink-soft"
        >
          {announcedMetCount} of {PASSWORD_CHECKS.length} password rules met.
        </p>

        {cooldown.active && (
          <p
            id="reset-cooldown"
            role="status"
            aria-live="polite"
            className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay"
          >
            Too many attempts. Try again in {cooldown.secondsLeft} s.
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || cooldown.active}
          aria-describedby={cooldown.active ? "reset-cooldown" : undefined}
          className={`${primaryButtonClass} w-full`}
        >
          {submitting ? "Updating password…" : "Reset password"}
          {!submitting && <ArrowRightIcon className="h-4 w-4" />}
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
