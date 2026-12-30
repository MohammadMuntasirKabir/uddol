"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import {
  ArrowRightIcon,
  BuildingIcon,
  CheckIcon,
  ChevronDownIcon,
  UsersIcon,
} from "@/components/icons";
import {
  errorTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  textLinkClass,
} from "@/components/ui/styles";
import { apiFetch, postJson } from "@/lib/api";
import { DIVISIONS, districtsOf, zonesOf } from "@/lib/bd-geo";
import type { MetaData } from "@/lib/types";

import { AvailabilityNotice } from "./availability-notice";
import { ErrorSummary, type SummaryError } from "./error-summary";
import { PasswordField } from "./password-field";
import { clearPendingEmail, usePendingEmail, writePendingEmail } from "./pending-email";
import { retryAfterSeconds, useCooldown } from "./use-cooldown";

type FormState = {
  title: string;
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  password: string;
  confirmPassword: string;
  companyName: string;
  tradeLicenseNumber: string;
  civilAviationLicenseNumber: string;
  nidNumber: string;
  passportNumber: string;
  division: string;
  district: string;
  zone: string;
  address: string;
  zip: string;
  terms: boolean;
};

const EMPTY: FormState = {
  title: "",
  firstName: "",
  lastName: "",
  email: "",
  mobile: "",
  password: "",
  confirmPassword: "",
  companyName: "",
  tradeLicenseNumber: "",
  civilAviationLicenseNumber: "",
  nidNumber: "",
  passportNumber: "",
  division: "",
  district: "",
  zone: "",
  address: "",
  zip: "",
  terms: false,
};

const PASSWORD_CHECKS: { key: string; label: string; test: (value: string) => boolean }[] = [
  { key: "len", label: "8+ characters", test: (value) => value.length >= 8 },
  { key: "upper", label: "Uppercase letter", test: (value) => /[A-Z]/.test(value) },
  { key: "lower", label: "Lowercase letter", test: (value) => /[a-z]/.test(value) },
  { key: "digit", label: "Number", test: (value) => /[0-9]/.test(value) },
  { key: "symbol", label: "Special character", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

function passwordIsStrong(value: string): boolean {
  return PASSWORD_CHECKS.every((check) => check.test(value));
}

function randomIndex(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    const value = buffer[0];
    if (value < limit) return value % max;
  }
}

function generatePassword(): string {
  const sets = [
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "abcdefghijkmnopqrstuvwxyz",
    "23456789",
    "!@#$%&*?",
  ];
  const all = sets.join("");
  const chars = sets.map((set) => set[randomIndex(set.length)]);
  while (chars.length < 16) chars.push(all[randomIndex(all.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

function validate(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.title) errors.title = "Choose a title.";
  if (!form.firstName.trim()) errors.firstName = "First name is required.";
  if (!form.lastName.trim()) errors.lastName = "Last name is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (!/^\d{10}$/.test(form.mobile.trim())) {
    errors.mobile = "Enter the 10-digit number after +880.";
  }
  if (!passwordIsStrong(form.password)) {
    errors.password = "Password does not meet all five rules yet.";
  }
  if (form.confirmPassword !== form.password) {
    errors.confirmPassword = "Passwords do not match.";
  }
  if (!form.companyName.trim()) errors.companyName = "Company name is required.";
  if (!form.tradeLicenseNumber.trim()) errors.tradeLicenseNumber = "Trade licence number is required.";
  if (!form.civilAviationLicenseNumber.trim()) {
    errors.civilAviationLicenseNumber = "Civil aviation licence number is required.";
  }
  if (!form.nidNumber.trim()) errors.nidNumber = "NID number is required.";
  if (!form.passportNumber.trim()) errors.passportNumber = "Passport number is required.";
  if (!form.division) errors.division = "Select a division.";
  if (!form.district) errors.district = "Select a district.";
  if (!form.zone) errors.zone = "Select a zone.";
  if (!form.address.trim()) errors.address = "Address is required.";
  if (!/^\d{4}$/.test(form.zip.trim())) errors.zip = "Enter the 4-digit postcode.";
  if (!form.terms) errors.terms = "Please accept the terms to continue.";
  return errors;
}

function payloadFrom(form: FormState) {
  return {
    email: form.email.trim(),
    mobile: form.mobile.trim(),
    companyName: form.companyName.trim(),
    password: form.password,
    tradeLicenseNumber: form.tradeLicenseNumber.trim(),
    civilAviationLicenseNumber: form.civilAviationLicenseNumber.trim(),
    NID_Number: form.nidNumber.trim(),
    passportNumber: form.passportNumber.trim(),
    division: form.division,
    district: form.district,
    zone: form.zone,
    title: form.title,
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    address: form.address.trim(),
    zip: form.zip.trim(),
  };
}

function fieldErrorId(name: string): string {
  return `signup-${name}-error`;
}

function errorAttrs(name: string, error?: string, extra?: string) {
  const describedBy = [error ? fieldErrorId(name) : "", extra ?? ""].filter(Boolean).join(" ");
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
  };
}

function Field({
  name,
  label,
  error,
  children,
  className = "",
}: {
  name: string;
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={`signup-${name}`} className={labelClass}>
        {label}
      </label>
      {children}
      {error && (
        <p id={fieldErrorId(name)} className={errorTextClass}>
          {error}
        </p>
      )}
    </div>
  );
}

function inputWithError(error?: string): string {
  return `${inputClass} ${error ? "border-clay ring-2 ring-clay/20" : ""}`;
}

function SectionHeading({ step, title, hint }: { step: string; title: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-3 border-b border-line pb-2.5">
      <span className="font-display text-[22px] leading-none text-clay">{step}</span>
      <h2 className="text-[14.5px] font-extrabold tracking-[-0.005em]">{title}</h2>
      {hint && <span className="ml-auto hidden text-[11.5px] text-ink-soft sm:block">{hint}</span>}
    </div>
  );
}

function SelectWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <ChevronDownIcon className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" />
    </div>
  );
}

export function SignupForm() {
  const storedPendingEmail = usePendingEmail();
  const pendingEmail = storedPendingEmail ?? "";
  const [stepState, setStepState] = useState<"form" | "otp" | "done" | null>(null);
  const [accountType, setAccountType] = useState<"agency" | "individual">("agency");
  const [form, setForm] = useState<FormState>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [summaryToken, setSummaryToken] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [hasPayload, setHasPayload] = useState(false);
  const [serverMessage, setServerMessage] = useState("");
  const [otp, setOtp] = useState(["", "", "", ""]);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [meta, setMeta] = useState<MetaData | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [generateNote, setGenerateNote] = useState("");
  const [announcedMetCount, setAnnouncedMetCount] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const previousStep = useRef<"form" | "otp" | "done" | null>(null);
  const cooldown = useCooldown();

  const step = stepState ?? (pendingEmail ? "otp" : "form");

  const metCount = PASSWORD_CHECKS.reduce(
    (count, check) => count + (check.test(form.password) ? 1 : 0),
    0,
  );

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
    if (previousStep.current !== null && previousStep.current !== step && step !== "form") {
      headingRef.current?.focus();
    }
    previousStep.current = step;
  }, [step]);

  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);

  useEffect(() => {
    const timer = window.setTimeout(() => setAnnouncedMetCount(metCount), 400);
    return () => window.clearTimeout(timer);
  }, [metCount]);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "password" && generateNote) setGenerateNote("");
    if (fieldErrors[key]) {
      setFieldErrors((current) => {
        const next = { ...current };
        delete next[key as string];
        return next;
      });
    }
  };

  const focusFirstOtp = () => {
    window.setTimeout(() => {
      otpRefs.current[0]?.focus();
      otpRefs.current[0]?.select();
    }, 0);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || cooldown.active) return;
    setInfoMessage(null);
    setFormError(null);
    const problems = validate(form);
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) {
      setSummaryToken((token) => token + 1);
      return;
    }
    setSubmitting(true);
    const res = await postJson("/api/auth/register", payloadFrom(form));
    setSubmitting(false);
    if (res.status) {
      const email = form.email.trim();
      writePendingEmail(email);
      setHasPayload(true);
      setServerMessage(res.message);
      setOtp(["", "", "", ""]);
      setOtpError(null);
      setInfoMessage(null);
      setStepState("otp");
    } else {
      if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
      setFormError(res.message || "Registration didn't go through. Please try again.");
    }
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (verifying || cooldown.active) return;
    setInfoMessage(null);
    const code = otp.join("");
    const targetEmail = pendingEmail || form.email.trim();
    if (!/^\d{4}$/.test(code)) {
      setOtpError("Enter the 4-digit code from your email.");
      focusFirstOtp();
      return;
    }
    setOtpError(null);
    setVerifying(true);
    const res = await postJson<unknown>("/api/auth/verify-otp", {
      email: targetEmail,
      otp: code,
    });
    setVerifying(false);
    if (res.status) {
      clearPendingEmail();
      setHasPayload(false);
      setInfoMessage(null);
      setServerMessage("");
      setStepState("done");
    } else {
      if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
      setOtpError(res.message || "We could not verify that code. Please try again.");
      focusFirstOtp();
    }
  };

  const resend = async () => {
    if (resending || cooldown.active || !hasPayload) return;
    setResending(true);
    setOtpError(null);
    setInfoMessage(null);
    const res = await postJson<unknown>("/api/auth/register", payloadFrom(form));
    setResending(false);
    if (res.status) {
      setInfoMessage("We sent a fresh code. Check your inbox.");
    } else {
      if (res.httpStatus === 429) cooldown.start(retryAfterSeconds(res));
      setOtpError(res.message || "We could not resend the code. Please try again.");
    }
  };

  const leaveOtp = () => {
    const emailToKeep = pendingEmail || form.email.trim();
    clearPendingEmail();
    setForm((current) => ({ ...current, email: current.email.trim() ? current.email : emailToKeep }));
    setStepState("form");
    setOtp(["", "", "", ""]);
    setOtpError(null);
    setInfoMessage(null);
    setFormError(null);
    setHasPayload(false);
    window.setTimeout(() => document.getElementById("signup-email")?.focus(), 60);
  };

  const handleOtpChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (otpError) setOtpError(null);
    if (!digits) {
      setOtp((current) => current.map((digit, i) => (i === index ? "" : digit)));
      return;
    }
    const next = [...otp];
    if (digits.length > 1) {
      const chars = digits.slice(0, 4 - index).split("");
      chars.forEach((char, offset) => {
        next[index + offset] = char;
      });
      setOtp(next);
      const focusIndex = Math.min(3, index + chars.length);
      window.setTimeout(() => otpRefs.current[focusIndex]?.focus(), 0);
      return;
    }
    next[index] = digits;
    setOtp(next);
    if (index < 3) window.setTimeout(() => otpRefs.current[index + 1]?.focus(), 0);
  };

  const handleOtpKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      event.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 3) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!digits) return;
    event.preventDefault();
    if (otpError) setOtpError(null);
    const next = ["", "", "", ""];
    digits.split("").forEach((char, index) => {
      next[index] = char;
    });
    setOtp(next);
    otpRefs.current[Math.min(3, digits.length - 1)]?.focus();
  };

  const summaryErrors: SummaryError[] = Object.entries(fieldErrors).map(([key, message]) => ({
    id: `signup-${key}`,
    message,
  }));

  const loginAvailable = meta?.loginAvailable === true;

  if (step === "done") {
    return (
      <div className="w-full max-w-[520px] py-6 text-center lg:py-0">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-moss text-paper">
          <CheckIcon className="h-7 w-7" strokeWidth={2.2} />
        </span>
        <p className="eyebrow mt-7 text-clay">Account verified</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] focus:outline-none"
        >
          You&apos;re all set.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-[14.5px] leading-relaxed text-ink-soft">
          {loginAvailable
            ? "Your email is verified. Sign in with the details you registered — and check your inbox for the next step."
            : "Your email is verified. Online sign-in opens here once our booking partner's login service is connected; until then, check your inbox for the next step."}
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          {loginAvailable && (
            <Link href="/auth/login" className={primaryButtonClass}>
              Go to sign in
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          )}
          <Link
            href="/"
            className={loginAvailable ? secondaryButtonClass : primaryButtonClass}
          >
            Back to home
          </Link>
        </div>
      </div>
    );
  }

  if (step === "otp") {
    const demoMatch = /use (\d{4})/i.exec(serverMessage);
    const targetEmail = pendingEmail || form.email.trim();
    const otpButtonDescription = cooldown.active ? "signup-otp-cooldown" : undefined;
    return (
      <div className="w-full max-w-[480px] py-6 lg:py-0">
        <p className="eyebrow text-clay">Step 2 of 2 · Verify email</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em] focus:outline-none"
        >
          Check your inbox.
        </h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft">
          We sent a 4-digit code to <span className="font-bold text-ink">{targetEmail}</span>. Enter it
          below to finish opening your agency account.
        </p>

        {serverMessage && !demoMatch && (
          <p className="mt-4 rounded-xl border border-moss/25 bg-moss-soft px-4 py-3 text-[13px] font-semibold text-moss">
            {serverMessage}
          </p>
        )}
        {demoMatch && (
          <p className="mt-4 rounded-xl border border-marigold/50 bg-marigold-soft/60 px-4 py-3 text-[13px] font-semibold text-ink">
            Demo mode is on — your verification code is{" "}
            <span className="font-display text-[19px] tracking-[0.12em]">{demoMatch[1]}</span>
          </p>
        )}

        <form onSubmit={verify} noValidate className="mt-6">
          <fieldset>
            <legend className="mb-2.5 text-[12.5px] font-semibold text-ink-soft">
              Verification code
            </legend>
            <div className="flex gap-2.5">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(element) => {
                    otpRefs.current[index] = element;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={4}
                  required
                  aria-label={`Digit ${index + 1} of 4`}
                  aria-invalid={otpError ? true : undefined}
                  aria-describedby={otpError ? "signup-otp-error" : undefined}
                  value={digit}
                  onChange={(event) => handleOtpChange(index, event.target.value)}
                  onKeyDown={(event) => handleOtpKeyDown(index, event)}
                  onPaste={handleOtpPaste}
                  onFocus={(event) => event.target.select()}
                  className={`h-16 w-14 rounded-2xl border bg-paper-soft text-center font-display text-[30px] leading-none text-ink outline-none transition focus:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))] ${
                    otpError ? "border-clay ring-2 ring-clay/20" : "border-line"
                  }`}
                />
              ))}
            </div>
          </fieldset>

          {otpError && (
            <p
              id="signup-otp-error"
              role="alert"
              className="mt-4 rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay"
            >
              {otpError}
            </p>
          )}
          {cooldown.active && (
            <p
              id="signup-otp-cooldown"
              role="status"
              aria-live="polite"
              className="mt-4 rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay"
            >
              Too many attempts. Try again in {cooldown.secondsLeft} s.
            </p>
          )}
          {infoMessage && (
            <p
              role="status"
              aria-live="polite"
              className="mt-4 rounded-xl border border-moss/25 bg-moss-soft px-4 py-3 text-[13px] font-semibold text-moss"
            >
              {infoMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={verifying || cooldown.active}
            aria-describedby={otpButtonDescription}
            className={`${primaryButtonClass} mt-6 w-full`}
          >
            {verifying ? "Verifying…" : "Verify & create account"}
            {!verifying && <ArrowRightIcon className="h-4 w-4" />}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[13px]">
          {hasPayload ? (
            <button
              type="button"
              onClick={resend}
              disabled={resending || cooldown.active}
              className="font-bold text-ink underline decoration-marigold decoration-2 underline-offset-4 disabled:opacity-50"
            >
              {resending ? "Sending a fresh code…" : "Send a new code"}
            </button>
          ) : (
            <p className="text-ink-soft">Need a new code? Re-enter your details to send one.</p>
          )}
          <button
            type="button"
            onClick={leaveOtp}
            className="font-semibold text-ink-soft underline decoration-line underline-offset-4 hover:text-ink"
          >
            {hasPayload ? "Use a different email" : "Re-enter details"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[640px]">
      <p className="eyebrow text-clay">Create account</p>
      <h1 className="mt-2 font-display text-[clamp(2.3rem,4.4vw,3rem)] leading-[1.02] tracking-[-0.01em]">
        Open your Uddol desk.
      </h1>
      <p className="mt-2.5 max-w-lg text-[14px] leading-relaxed text-ink-soft">
        Register your travel agency and verify your email. All fields are required.
        {meta?.loginAvailable === false
          ? " Sign-in opens here once our booking partner's login service is connected."
          : " Then sign in when online sign-in opens."}
      </p>

      {meta?.loginAvailable === false && (
        <AvailabilityNotice id="signup-login-unavailable" title="Registration is open; sign-in opens next.">
          Email verification works now. Once our booking partner&apos;s login service is connected,
          you&apos;ll sign in here with the details you registered.
        </AvailabilityNotice>
      )}

      <div
        role="group"
        aria-label="Account type"
        className="mt-6 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-paper p-1"
      >
        <button
          type="button"
          aria-pressed={accountType === "agency"}
          aria-controls="signup-account-panel"
          onClick={() => setAccountType("agency")}
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl text-[13.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))] ${
            accountType === "agency"
              ? "bg-paper-soft text-ink shadow-[0_1px_0_0_var(--color-line)]"
              : "text-ink-soft hover:text-ink"
          }`}
        >
          <BuildingIcon className="h-[18px] w-[18px]" /> Travel agency
        </button>
        <button
          type="button"
          aria-pressed={accountType === "individual"}
          aria-controls="signup-account-panel"
          onClick={() => setAccountType("individual")}
          className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl text-[13.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))] ${
            accountType === "individual"
              ? "bg-paper-soft text-ink shadow-[0_1px_0_0_var(--color-line)]"
              : "text-ink-soft hover:text-ink"
          }`}
        >
          <UsersIcon className="h-[18px] w-[18px]" /> Individual
        </button>
      </div>

      <div
        id="signup-account-panel"
        role="region"
        aria-label={accountType === "agency" ? "Travel agency registration" : "Individual accounts"}
      >
        {accountType === "individual" ? (
          <div className="mt-6 rounded-2xl border border-dashed border-line bg-paper-soft p-6">
            <span className="eyebrow text-clay">Coming soon</span>
            <h2 className="mt-2 font-display text-[30px] leading-[1.08]">
              Individual accounts are on the way.
            </h2>
            <p className="mt-2.5 text-[14px] leading-relaxed text-ink-soft">
              Today&apos;s registration is for travel agencies — company name, trade licence and
              civil aviation licence. Individual traveller accounts open here next.
            </p>
            <button
              type="button"
              onClick={() => setAccountType("agency")}
              className={`${primaryButtonClass} mt-5`}
            >
              Register a travel agency
              <ArrowRightIcon className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-7 space-y-8">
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

            <section className="space-y-4">
              <SectionHeading step="01" title="Who you are" hint="The signatory on the account" />
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-[112px_1fr_1fr]">
                <Field name="title" label="Title" error={fieldErrors.title} className="col-span-2 sm:col-span-1">
                  <SelectWrap>
                    <select
                      id="signup-title"
                      value={form.title}
                      required
                      onChange={(event) => update("title", event.target.value)}
                      {...errorAttrs("title", fieldErrors.title)}
                      className={`${inputWithError(fieldErrors.title)} appearance-none pr-9`}
                    >
                      <option value="">Select</option>
                      <option value="MR">MR</option>
                      <option value="MRS">MRS</option>
                      <option value="MS">MS</option>
                      <option value="DR">DR</option>
                    </select>
                  </SelectWrap>
                </Field>
                <Field name="firstName" label="First name" error={fieldErrors.firstName}>
                  <input
                    id="signup-firstName"
                    type="text"
                    autoComplete="given-name"
                    required
                    value={form.firstName}
                    onChange={(event) => update("firstName", event.target.value)}
                    className={inputWithError(fieldErrors.firstName)}
                    {...errorAttrs("firstName", fieldErrors.firstName)}
                    placeholder="As on your NID"
                  />
                </Field>
                <Field name="lastName" label="Last name" error={fieldErrors.lastName}>
                  <input
                    id="signup-lastName"
                    type="text"
                    autoComplete="family-name"
                    required
                    value={form.lastName}
                    onChange={(event) => update("lastName", event.target.value)}
                    className={inputWithError(fieldErrors.lastName)}
                    {...errorAttrs("lastName", fieldErrors.lastName)}
                    placeholder="Surname"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="email" label="Email address" error={fieldErrors.email}>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={(event) => update("email", event.target.value)}
                    className={inputWithError(fieldErrors.email)}
                    {...errorAttrs("email", fieldErrors.email)}
                    placeholder="you@example.com"
                  />
                </Field>
                <Field name="mobile" label="Mobile number" error={fieldErrors.mobile}>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5 border-r border-line pr-2.5 text-[13px] font-bold text-ink-soft">
                      +880
                    </span>
                    <input
                      id="signup-mobile"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      required
                      value={form.mobile}
                      onChange={(event) => update("mobile", event.target.value.replace(/[^\d]/g, "").slice(0, 10))}
                      className={`${inputWithError(fieldErrors.mobile)} pl-[74px]`}
                      {...errorAttrs("mobile", fieldErrors.mobile)}
                      placeholder="1XXXXXXXXX"
                    />
                  </div>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="password" label="Create password" error={fieldErrors.password}>
                  <PasswordField
                    id="signup-password"
                    value={form.password}
                    onChange={(value) => update("password", value)}
                    placeholder="8+ characters"
                    autoComplete="new-password"
                    required
                    error={fieldErrors.password}
                    describedBy={[fieldErrors.password ? fieldErrorId("password") : "", "signup-password-status"]
                      .filter(Boolean)
                      .join(" ")}
                    visible={passwordVisible}
                    onVisibleChange={setPasswordVisible}
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          const generated = generatePassword();
                          setForm((current) => ({
                            ...current,
                            password: generated,
                            confirmPassword: generated,
                          }));
                          setFieldErrors((current) => {
                            const next = { ...current };
                            delete next.password;
                            delete next.confirmPassword;
                            return next;
                          });
                          setPasswordVisible(true);
                          setConfirmVisible(true);
                          setGenerateNote("Generated a 16-character password, shown in both fields.");
                        }}
                        className="h-9 rounded-full border border-line bg-paper px-3 text-[11px] font-bold text-ink transition hover:border-ink hover:bg-marigold-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus,var(--color-marigold))]"
                      >
                        Auto-generate
                      </button>
                    }
                  />
                </Field>
                <Field name="confirmPassword" label="Confirm password" error={fieldErrors.confirmPassword}>
                  <PasswordField
                    id="signup-confirmPassword"
                    value={form.confirmPassword}
                    onChange={(value) => update("confirmPassword", value)}
                    placeholder="Repeat the password"
                    autoComplete="new-password"
                    required
                    error={fieldErrors.confirmPassword}
                    describedBy={fieldErrors.confirmPassword ? fieldErrorId("confirmPassword") : undefined}
                    visible={confirmVisible}
                    onVisibleChange={setConfirmVisible}
                  />
                </Field>
              </div>

              <ul
                className="grid gap-x-5 gap-y-1.5 rounded-2xl border border-line-soft bg-paper-soft p-4 sm:grid-cols-2"
                aria-label="Password requirements"
              >
                {PASSWORD_CHECKS.map((check) => {
                  const ok = check.test(form.password);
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
                id="signup-password-status"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="text-[12px] font-medium text-ink-soft"
              >
                {announcedMetCount} of {PASSWORD_CHECKS.length} password rules met.
              </p>
              {generateNote && (
                <p role="status" aria-live="polite" className="text-[12px] font-medium text-ink-soft">
                  {generateNote}
                </p>
              )}
            </section>

            <section className="space-y-4">
              <SectionHeading step="02" title="Your agency" hint="As printed on your licences" />
              <Field name="companyName" label="Company name" error={fieldErrors.companyName}>
                <input
                  id="signup-companyName"
                  type="text"
                  autoComplete="organization"
                  required
                  value={form.companyName}
                  onChange={(event) => update("companyName", event.target.value)}
                  className={inputWithError(fieldErrors.companyName)}
                  {...errorAttrs("companyName", fieldErrors.companyName)}
                  placeholder="Legal name of the travel agency"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="tradeLicenseNumber" label="Trade licence number" error={fieldErrors.tradeLicenseNumber}>
                  <input
                    id="signup-tradeLicenseNumber"
                    type="text"
                    required
                    value={form.tradeLicenseNumber}
                    onChange={(event) => update("tradeLicenseNumber", event.target.value)}
                    className={inputWithError(fieldErrors.tradeLicenseNumber)}
                    {...errorAttrs("tradeLicenseNumber", fieldErrors.tradeLicenseNumber)}
                    placeholder="e.g. 87877"
                  />
                </Field>
                <Field
                  name="civilAviationLicenseNumber"
                  label="Civil aviation licence number"
                  error={fieldErrors.civilAviationLicenseNumber}
                >
                  <input
                    id="signup-civilAviationLicenseNumber"
                    type="text"
                    required
                    value={form.civilAviationLicenseNumber}
                    onChange={(event) => update("civilAviationLicenseNumber", event.target.value)}
                    className={inputWithError(fieldErrors.civilAviationLicenseNumber)}
                    {...errorAttrs("civilAviationLicenseNumber", fieldErrors.civilAviationLicenseNumber)}
                    placeholder="e.g. 8787"
                  />
                </Field>
              </div>
            </section>

            <section className="space-y-4">
              <SectionHeading step="03" title="Licence & address" hint="Used to verify your agency" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="nidNumber" label="NID number" error={fieldErrors.nidNumber}>
                  <input
                    id="signup-nidNumber"
                    type="text"
                    inputMode="numeric"
                    required
                    value={form.nidNumber}
                    onChange={(event) => update("nidNumber", event.target.value)}
                    className={inputWithError(fieldErrors.nidNumber)}
                    {...errorAttrs("nidNumber", fieldErrors.nidNumber)}
                    placeholder="National ID number"
                  />
                </Field>
                <Field name="passportNumber" label="Passport number" error={fieldErrors.passportNumber}>
                  <input
                    id="signup-passportNumber"
                    type="text"
                    required
                    value={form.passportNumber}
                    onChange={(event) => update("passportNumber", event.target.value.toUpperCase())}
                    className={inputWithError(fieldErrors.passportNumber)}
                    {...errorAttrs("passportNumber", fieldErrors.passportNumber)}
                    placeholder="e.g. BX1234567"
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field name="division" label="Division" error={fieldErrors.division}>
                  <SelectWrap>
                    <select
                      id="signup-division"
                      value={form.division}
                      required
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          division: event.target.value,
                          district: "",
                          zone: "",
                        }))
                      }
                      {...errorAttrs("division", fieldErrors.division)}
                      className={`${inputWithError(fieldErrors.division)} appearance-none pr-9`}
                    >
                      <option value="">Select</option>
                      {DIVISIONS.map((division) => (
                        <option key={division.name} value={division.name}>
                          {division.name}
                        </option>
                      ))}
                    </select>
                  </SelectWrap>
                </Field>
                <Field name="district" label="District" error={fieldErrors.district}>
                  <SelectWrap>
                    <select
                      id="signup-district"
                      value={form.district}
                      disabled={!form.division}
                      required={Boolean(form.division)}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          district: event.target.value,
                          zone: "",
                        }))
                      }
                      {...errorAttrs("district", fieldErrors.district)}
                      className={`${inputWithError(fieldErrors.district)} appearance-none pr-9`}
                    >
                      <option value="">{form.division ? "Select" : "Pick a division first"}</option>
                      {districtsOf(form.division).map((district) => (
                        <option key={district} value={district}>
                          {district}
                        </option>
                      ))}
                    </select>
                  </SelectWrap>
                </Field>
                <Field name="zone" label="Zone" error={fieldErrors.zone}>
                  <SelectWrap>
                    <select
                      id="signup-zone"
                      value={form.zone}
                      disabled={!form.district}
                      required={Boolean(form.district)}
                      onChange={(event) => update("zone", event.target.value)}
                      {...errorAttrs("zone", fieldErrors.zone)}
                      className={`${inputWithError(fieldErrors.zone)} appearance-none pr-9`}
                    >
                      <option value="">{form.district ? "Select" : "Pick a district first"}</option>
                      {zonesOf(form.district).map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                    </select>
                  </SelectWrap>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                <Field name="address" label="Street address" error={fieldErrors.address}>
                  <input
                    id="signup-address"
                    type="text"
                    autoComplete="street-address"
                    required
                    value={form.address}
                    onChange={(event) => update("address", event.target.value)}
                    className={inputWithError(fieldErrors.address)}
                    {...errorAttrs("address", fieldErrors.address)}
                    placeholder="House, road, area"
                  />
                </Field>
                <Field name="zip" label="Postcode" error={fieldErrors.zip}>
                  <input
                    id="signup-zip"
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    maxLength={4}
                    required
                    value={form.zip}
                    onChange={(event) => update("zip", event.target.value.replace(/[^\d]/g, "").slice(0, 4))}
                    className={inputWithError(fieldErrors.zip)}
                    {...errorAttrs("zip", fieldErrors.zip)}
                    placeholder="1212"
                  />
                </Field>
              </div>
            </section>

            <div>
              <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-relaxed text-ink-soft">
                <input
                  id="signup-terms"
                  type="checkbox"
                  required
                  checked={form.terms}
                  onChange={(event) => update("terms", event.target.checked)}
                  aria-invalid={!!fieldErrors.terms || undefined}
                  aria-describedby={fieldErrors.terms ? fieldErrorId("terms") : "signup-consent-note"}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#142019]"
                />
                <span>
                  I confirm the details above are accurate. I agree to the{" "}
                  <Link href="/terms" className={textLinkClass}>
                    draft Terms
                  </Link>{" "}
                  and{" "}
                  <Link href="/privacy" className={textLinkClass}>
                    draft Privacy Policy
                  </Link>
                  , and I consent to Uddol sharing these registration details with our booking
                  partner to verify my agency.
                </span>
              </label>
              <p id="signup-consent-note" className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
                Terms and Privacy are working drafts while final legal text is prepared.
              </p>
              {fieldErrors.terms && (
                <p id={fieldErrorId("terms")} className={errorTextClass}>
                  {fieldErrors.terms}
                </p>
              )}
            </div>

            <div>
              {cooldown.active && (
                <p
                  id="signup-cooldown"
                  role="status"
                  aria-live="polite"
                  className="mb-4 rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay"
                >
                  Too many attempts. Try again in {cooldown.secondsLeft} s.
                </p>
              )}
              <button
                type="submit"
                disabled={submitting || cooldown.active}
                aria-describedby={cooldown.active ? "signup-cooldown" : undefined}
                className={`${primaryButtonClass} w-full`}
              >
                {submitting ? "Creating your account…" : "Create my account"}
                {!submitting && <ArrowRightIcon className="h-4 w-4" />}
              </button>
              {meta?.loginAvailable === false ? (
                <p className="mt-4 text-center text-[13px] text-ink-soft">
                  Sign-in opens here once our booking partner&apos;s login service is connected.
                </p>
              ) : (
                <p className="mt-4 text-center text-[13px] text-ink-soft">
                  Already have an account?{" "}
                  <Link href="/auth/login" className={textLinkClass}>
                    Sign in
                  </Link>
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
