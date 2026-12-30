"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { ArrowRightIcon, MailIcon } from "@/components/icons";
import {
  errorTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  textLinkClass,
} from "@/components/ui/styles";
import { apiFetch, postJson } from "@/lib/api";
import { setSession } from "@/lib/session";
import type { AuthUser, LoginData, MetaData } from "@/lib/types";

import { AvailabilityNotice } from "./availability-notice";
import { ErrorSummary, type SummaryError } from "./error-summary";
import { PasswordField } from "./password-field";
import { retryAfterSeconds, useCooldown } from "./use-cooldown";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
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

  const unavailable = meta !== null && !meta.loginAvailable;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || unavailable || cooldown.active) return;
    const trimmed = email.trim();
    const problems: { email?: string; password?: string } = {};
    if (!EMAIL_RE.test(trimmed)) problems.email = "Enter the email address you registered with.";
    if (!password) problems.password = "Enter your password.";
    setFieldErrors(problems);
    setFormError(null);
    if (Object.keys(problems).length > 0) {
      setSummaryToken((token) => token + 1);
      return;
    }
    setSubmitting(true);
    const res = await postJson<LoginData>("/api/auth/login", {
      email: trimmed,
      password,
      remember,
    });
    setSubmitting(false);
    if (!res.status) {
      if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
      setFormError(res.message || "Sign in failed. Check your details and try again.");
      return;
    }
    const data = res.data && typeof res.data === "object" ? res.data : null;
    const token =
      data && typeof data.access_token === "string" && data.access_token
        ? data.access_token
        : data && typeof data.token === "string" && data.token
          ? data.token
          : null;
    if (!token) {
      setFormError("Sign-in didn't return a session token. Please try again.");
      return;
    }
    const rawUser = data?.user && typeof data.user === "object" ? data.user : null;
    const user: AuthUser = rawUser
      ? { ...rawUser, email: rawUser.email || trimmed }
      : { email: trimmed };
    setSession({ token, user }, { persist: remember });
    router.push("/account");
  };

  const summaryErrors: SummaryError[] = [
    ...(fieldErrors.email ? [{ id: "login-email", message: fieldErrors.email }] : []),
    ...(fieldErrors.password ? [{ id: "login-password", message: fieldErrors.password }] : []),
  ];

  const buttonDescription = [unavailable ? "login-unavailable" : "", cooldown.active ? "login-cooldown" : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="w-full max-w-[440px] py-6 lg:py-0">
      <p className="eyebrow text-clay">Welcome back</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em]">
        Sign in to Uddol.
      </h1>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
        Use the email and password you registered with.
        {meta?.mode === "mock"
          ? " Demo mode is on — sign in with an account you verified in this session."
          : ""}
      </p>

      {unavailable && (
        <AvailabilityNotice id="login-unavailable" title="Online sign-in isn't open yet.">
          Agency registration and email verification already work. Sign-in opens here once our
          booking partner&apos;s login service is connected.
        </AvailabilityNotice>
      )}

      <form onSubmit={submit} noValidate className="mt-6 space-y-4" aria-describedby={unavailable ? "login-unavailable" : undefined}>
        <ErrorSummary errors={summaryErrors} focusToken={summaryToken} />

        <div>
          <label htmlFor="login-email" className={labelClass}>
            Email address
          </label>
          <div className="relative">
            <MailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              disabled={unavailable}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) setFieldErrors((current) => ({ ...current, email: undefined }));
              }}
              placeholder="you@example.com"
              aria-invalid={!!fieldErrors.email || undefined}
              aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
              className={`${inputClass} pl-10 ${fieldErrors.email ? "border-clay ring-2 ring-clay/20" : ""}`}
            />
          </div>
          {fieldErrors.email && (
            <p id="login-email-error" className={errorTextClass}>
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className={labelClass}>
              Password
            </label>
            <Link
              href="/auth/forgot-password"
              className="mb-1.5 text-[12.5px] font-bold text-clay underline decoration-marigold decoration-2 underline-offset-4"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordField
            id="login-password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined }));
            }}
            placeholder="Your password"
            autoComplete="current-password"
            error={fieldErrors.password}
            describedBy={fieldErrors.password ? "login-password-error" : undefined}
            required
            disabled={unavailable}
          />
          {fieldErrors.password && (
            <p id="login-password-error" className={errorTextClass}>
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-[13px] font-semibold text-ink-soft">
            <input
              type="checkbox"
              checked={remember}
              disabled={unavailable}
              onChange={(event) => setRemember(event.target.checked)}
              aria-describedby="login-remember-hint"
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#142019]"
            />
            <span>
              Remember me on this device
              <span id="login-remember-hint" className="block text-[12px] font-medium text-ink-soft">
                Unchecked keeps you signed in for this tab only.
              </span>
            </span>
          </label>
        </div>

        {cooldown.active && (
          <p
            id="login-cooldown"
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

        <button
          type="submit"
          disabled={submitting || unavailable || cooldown.active}
          aria-describedby={buttonDescription || undefined}
          className={`${primaryButtonClass} w-full`}
        >
          {submitting ? "Signing in…" : "Sign in"}
          {!submitting && <ArrowRightIcon className="h-4 w-4" />}
        </button>
      </form>

      <div className="mt-7 flex items-center gap-3">
        <span className="dashed-rule flex-1" />
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute">
          New to Uddol?
        </span>
        <span className="dashed-rule flex-1" />
      </div>

      <Link
        href="/auth/signup"
        className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full border border-line-strong text-[14px] font-bold text-ink transition hover:border-ink hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))]"
      >
        Create an account
      </Link>

      <p className="mt-6 text-center text-[12px] leading-relaxed text-ink-soft">
        By continuing you agree to our{" "}
        <Link href="/terms" className={textLinkClass}>
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={textLinkClass}>
          Privacy Policy
        </Link>{" "}
        — both working drafts until final legal text is ready.
      </p>
    </div>
  );
}
