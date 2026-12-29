"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ArrowRightIcon, MailIcon } from "@/components/icons";
import { inputClass, labelClass, primaryButtonClass, textLinkClass } from "@/components/ui/styles";
import { apiFetch, postJson } from "@/lib/api";
import { setSession } from "@/lib/session";
import type { AuthUser, LoginData, MetaData } from "@/lib/types";

import { PasswordField } from "./password-field";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [meta, setMeta] = useState<MetaData | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<MetaData>("/api/meta").then((res) => {
      if (!cancelled && res.status && res.data) setMeta(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Enter the email address you registered with.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setError(null);
    setSubmitting(true);
    const res = await postJson<LoginData>("/api/auth/login", {
      email: trimmed,
      password,
      remember,
    });
    setSubmitting(false);
    if (!res.status) {
      setError(res.message || "Sign in failed. Check your details and try again.");
      return;
    }
    const data = res.data ?? {};
    const rawUser = data.user && typeof data.user === "object" ? data.user : null;
    const user: AuthUser = rawUser ? { ...rawUser, email: rawUser.email || trimmed } : { email: trimmed };
    const token =
      typeof data.access_token === "string" && data.access_token
        ? data.access_token
        : typeof data.token === "string" && data.token
          ? data.token
          : "session";
    setSession({ token, user });
    router.push("/account");
  };

  return (
    <div className="w-full max-w-[440px] py-6 lg:py-0">
      <p className="eyebrow text-clay">Welcome back</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em]">
        Sign in to Uddol.
      </h1>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
        Use the email and password you registered with.
        {meta?.mode === "mock" ? " Demo mode is on — sign in with an account you verified in this session." : ""}
      </p>

      {meta && !meta.loginAvailable && (
        <div className="mt-5 rounded-xl border border-marigold/50 bg-marigold-soft/60 px-4 py-3 text-[12.5px] leading-relaxed text-ink">
          <span className="font-bold">Sign-in is not connected yet.</span> The provider&apos;s
          login endpoint has not been supplied, so this form will report that until it is
          configured.
        </div>
      )}

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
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
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@agency.com"
              className={`${inputClass} pl-10`}
            />
          </div>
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
            onChange={setPassword}
            placeholder="Your password"
            autoComplete="current-password"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-ink-soft">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="h-4 w-4 accent-[#142019]"
          />
          Remember me on this device
        </label>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-clay/30 bg-clay/10 px-4 py-3 text-[13px] font-semibold text-clay"
          >
            {error}
          </p>
        )}

        <button type="submit" disabled={submitting} className={`${primaryButtonClass} w-full`}>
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
        className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full border border-ink/25 text-[14px] font-bold text-ink transition hover:border-ink hover:bg-paper-deep"
      >
        Create an account
      </Link>

      <p className="mt-6 text-center text-[12px] leading-relaxed text-ink-mute">
        By continuing you agree to our{" "}
        <Link href="/terms" className={textLinkClass}>
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={textLinkClass}>
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
