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
  secondaryButtonClass,
  textLinkClass,
} from "@/components/ui/styles";
import { postJson } from "@/lib/api";
import { setSession } from "@/lib/session";
import type { AuthUser, LoginChallenge, LoginData } from "@/lib/types";

import { AvailabilityNotice } from "./availability-notice";
import { ErrorSummary, type SummaryError } from "./error-summary";
import { safeNextPath, withNext } from "./next-url";
import { OtpField, OTP_MAX_LENGTH, OTP_MIN_LENGTH } from "./otp-field";
import { PasswordField } from "./password-field";
import { retryAfterSeconds, useCooldown } from "./use-cooldown";
import { isRegistrationPaused, useMeta } from "./use-meta";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm({ next, initialEmail }: { next?: string; initialEmail?: string }) {
  const router = useRouter();
  const meta = useMeta();
  const [email, setEmail] = useState(initialEmail ?? "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [summaryToken, setSummaryToken] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [socialSubmitting, setSocialSubmitting] = useState(false);
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpFocusToken, setOtpFocusToken] = useState(0);
  const [rememberDevice, setRememberDevice] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const previousStep = useRef<string | null>(null);
  const cooldown = useCooldown();

  const loginUnavailable = meta !== null && meta.loginAvailable !== true;
  const registrationPaused = isRegistrationPaused(meta);
  const socialEnabled = meta?.capabilities?.social === true;
  const destination = safeNextPath(next);
  const stepKey = challenge ? "otp" : "credentials";

  useEffect(() => {
    if (previousStep.current !== null && previousStep.current !== stepKey) {
      headingRef.current?.focus();
    }
    previousStep.current = stepKey;
  }, [stepKey]);

  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  const focusFirstOtp = () => {
    setOtpFocusToken((token) => token + 1);
  };

  useEffect(() => {
    if (otpFocusToken === 0 || verifying || cooldown.active) return;
    const timer = window.setTimeout(() => {
      const input = document.getElementById("otp-first") as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [otpFocusToken, verifying, cooldown.active]);

  const applyLoginData = (data: LoginData | null, fallbackEmail: string): boolean => {
    if (!data) return false;
    const token =
      typeof data.access_token === "string" && data.access_token
        ? data.access_token
        : typeof data.token === "string" && data.token
          ? data.token
          : null;
    if (!token) return false;
    const rawUser = data.user && typeof data.user === "object" ? data.user : null;
    const user: AuthUser = rawUser
      ? { ...rawUser, email: rawUser.email || fallbackEmail }
      : { email: fallbackEmail };
    setSession(
      {
        token,
        user,
        expiresAt: data.expires_at,
        refreshToken: data.refresh_token,
      },
      { persist: remember },
    );
    router.push(destination);
    return true;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || socialSubmitting || loginUnavailable || cooldown.active) return;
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
    const nextChallenge =
      data?.challenge && typeof data.challenge.challengeId === "string" && data.challenge.challengeId
        ? data.challenge
        : null;
    if (nextChallenge) {
      setChallenge(nextChallenge);
      setOtp("");
      setOtpError(null);
      setRememberDevice(false);
      setFormError(null);
      return;
    }
    if (!applyLoginData(data, trimmed)) {
      setFormError("Sign-in didn't return a session token. Please try again.");
    }
  };

  const verifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!challenge || verifying || cooldown.active) return;
    if (otp.length < OTP_MIN_LENGTH || otp.length > OTP_MAX_LENGTH) {
      setOtpError("Enter the 4–6 digit code from your email.");
      focusFirstOtp();
      return;
    }
    setOtpError(null);
    setFormError(null);
    setVerifying(true);
    const res = await postJson<LoginData>("/api/auth/login/verify-otp", {
      challengeId: challenge.challengeId,
      otp,
      rememberDevice,
    });
    setVerifying(false);
    if (res.status) {
      const ok = applyLoginData(res.data ?? null, email.trim());
      if (!ok) setFormError("Verification didn't return a session token. Please try again.");
      return;
    }
    if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
    if (res.httpStatus === 401) {
      setChallenge(null);
      setOtp("");
      setOtpError(null);
      setFormError(res.message || "Verification expired. Please sign in again.");
      return;
    }
    setOtpError(res.message || "We could not verify that code. Please try again.");
    focusFirstOtp();
  };

  const socialLogin = async () => {
    if (socialSubmitting || submitting || loginUnavailable || cooldown.active) return;
    setFormError(null);
    setSocialSubmitting(true);
    const res = await postJson<LoginData>("/api/auth/social/google", { idToken: "demo" });
    setSocialSubmitting(false);
    if (!res.status) {
      if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
      setFormError(res.message || "Google sign-in didn't go through. Please try again.");
      return;
    }
    if (!applyLoginData(res.data ?? null, "demo.google@example.com")) {
      setFormError("Google sign-in didn't return a session token. Please try again.");
    }
  };

  const startOver = () => {
    setChallenge(null);
    setOtp("");
    setOtpError(null);
    setFormError(null);
    setPassword("");
    window.setTimeout(() => document.getElementById("login-email")?.focus(), 60);
  };

  const summaryErrors: SummaryError[] = [
    ...(fieldErrors.email ? [{ id: "login-email", message: fieldErrors.email }] : []),
    ...(fieldErrors.password ? [{ id: "login-password", message: fieldErrors.password }] : []),
  ];

  const buttonDescription = [loginUnavailable ? "login-unavailable" : "", cooldown.active ? "login-cooldown" : ""]
    .filter(Boolean)
    .join(" ");

  if (challenge) {
    const demoNote =
      challenge.note?.trim() ||
      (meta?.mode === "mock" ? "Demo mode — your verification code is 1234." : null);
    const challengeEmail = email.trim() || "your email";
    return (
      <div className="w-full max-w-[440px] py-6 lg:py-0">
        <p className="eyebrow text-clay">Step 2 of 2 · Two-step verification</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em] focus:outline-none"
        >
          Enter your code.
        </h1>
        <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
          We sent a 4–6 digit code to <span className="font-bold text-ink">{challengeEmail}</span> to
          finish signing in.
        </p>

        {demoNote && (
          <p className="mt-4 rounded-xl border border-marigold/50 bg-marigold-soft/60 px-4 py-3 text-[13px] font-semibold text-ink">
            {demoNote}
          </p>
        )}

        <form onSubmit={verifyOtp} noValidate className="mt-6 space-y-4">
          <OtpField
            value={otp}
            onChange={(nextCode) => {
              setOtp(nextCode);
              if (otpError) setOtpError(null);
            }}
            error={otpError}
            describedBy={otpError ? "login-otp-error" : undefined}
            disabled={verifying || cooldown.active}
          />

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
          {otpError && (
            <p
              id="login-otp-error"
              role="alert"
              className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay"
            >
              {otpError}
            </p>
          )}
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

          <div>
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px] font-semibold text-ink-soft">
              <input
                type="checkbox"
                checked={rememberDevice}
                disabled={verifying || cooldown.active}
                onChange={(event) => setRememberDevice(event.target.checked)}
                aria-describedby="login-remember-device-hint"
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#142019]"
              />
              <span>
                Remember this device
                <span id="login-remember-device-hint" className="block text-[12px] font-medium text-ink-soft">
                  Only used where the server supports skipping the code later.
                </span>
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={verifying || cooldown.active}
            aria-describedby={cooldown.active ? "login-cooldown" : undefined}
            className={`${primaryButtonClass} w-full`}
          >
            {verifying ? "Verifying…" : "Verify & sign in"}
            {!verifying && <ArrowRightIcon className="h-4 w-4" />}
          </button>
        </form>

        <button
          type="button"
          onClick={startOver}
          className="mt-5 inline-flex min-h-6 items-center text-[13.5px] font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4 hover:text-clay"
        >
          Use a different account
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[440px] py-6 lg:py-0">
      <p className="eyebrow text-clay">Welcome back</p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em] focus:outline-none"
      >
        Sign in to Uddol.
      </h1>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
        Use the email and password you registered with.
        {meta?.mode === "mock"
          ? " Demo mode is on — sign in with an account you verified in this session."
          : ""}
      </p>

      {loginUnavailable && (
        <AvailabilityNotice id="login-unavailable" title="Online sign-in isn't open yet.">
          {registrationPaused
            ? "New agency and individual registration is paused while our legal terms are finalised. Sign-in opens here once our booking partner's login service is connected."
            : "Agency and individual registration and email verification already work. Sign-in opens here once our booking partner's login service is connected."}
        </AvailabilityNotice>
      )}

      <form
        onSubmit={submit}
        noValidate
        className="mt-6 space-y-4"
        aria-describedby={loginUnavailable ? "login-unavailable" : undefined}
      >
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
              maxLength={254}
              disabled={loginUnavailable}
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
              className="mb-1.5 inline-flex min-h-6 items-center text-[12.5px] font-bold text-clay underline decoration-marigold decoration-2 underline-offset-4"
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
            maxLength={128}
            error={fieldErrors.password}
            describedBy={fieldErrors.password ? "login-password-error" : undefined}
            required
            disabled={loginUnavailable}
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
              disabled={loginUnavailable}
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
          disabled={submitting || socialSubmitting || loginUnavailable || cooldown.active}
          aria-describedby={buttonDescription || undefined}
          className={`${primaryButtonClass} w-full`}
        >
          {submitting ? "Signing in…" : "Sign in"}
          {!submitting && <ArrowRightIcon className="h-4 w-4" />}
        </button>
      </form>

      {socialEnabled && (
        <>
          <div className="mt-6 flex items-center gap-3">
            <span className="dashed-rule flex-1" />
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute">or</span>
            <span className="dashed-rule flex-1" />
          </div>
          <button
            type="button"
            onClick={socialLogin}
            disabled={socialSubmitting || submitting || loginUnavailable || cooldown.active}
            aria-describedby={buttonDescription || undefined}
            className={`${secondaryButtonClass} mt-4 w-full`}
          >
            <span
              aria-hidden="true"
              className="flex h-5 w-5 items-center justify-center rounded-full border border-line-strong bg-paper text-[11px] font-bold"
            >
              G
            </span>
            {socialSubmitting ? "Connecting…" : "Continue with Google (demo)"}
          </button>
          <p className="mt-2 text-center text-[11.5px] leading-relaxed text-ink-soft">
            Demo only — signs in as demo.google@example.com; no Google account is contacted.
          </p>
        </>
      )}

      <div className="mt-7 flex items-center gap-3">
        <span className="dashed-rule flex-1" />
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink-mute">
          New to Uddol?
        </span>
        <span className="dashed-rule flex-1" />
      </div>

      <Link
        href={withNext("/auth/signup", next)}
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
