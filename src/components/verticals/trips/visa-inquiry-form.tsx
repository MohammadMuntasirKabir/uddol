"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { ErrorSummary, type SummaryError } from "@/components/auth/error-summary";
import {
  ArrowRightIcon,
  CalendarIcon,
  MailIcon,
  PhoneIcon,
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
import { postJson } from "@/lib/api";
import { formatDateLong, isStrictIsoDate, todayISO } from "@/lib/format";

import type { VisaDetail, VisaInquiryReceipt } from "./types";

type FieldKey = "name" | "email" | "mobile" | "travelDate" | "travellers" | "consent";
type FieldErrors = Partial<Record<FieldKey, string>>;

const FIELD_IDS: Record<FieldKey, string> = {
  name: "visa-inquiry-name",
  email: "visa-inquiry-email",
  mobile: "visa-inquiry-mobile",
  travelDate: "visa-inquiry-travel-date",
  travellers: "visa-inquiry-travellers",
  consent: "visa-inquiry-consent",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BD_MOBILE_RE = /^(?:(?:\+|00)?880|0)?1[3-9]\d{8}$/;
const GENERIC_PHONE_RE = /^\+?\d{7,15}$/;

const textareaClass =
  "w-full rounded-xl border border-line-strong bg-paper-soft px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-ink-mute placeholder:opacity-100 transition focus:border-marigold-deep focus:ring-2 focus:ring-marigold-deep/35 disabled:cursor-not-allowed disabled:opacity-60";

function fieldClass(hasError: boolean, extra = ""): string {
  return `${inputClass} ${extra} ${hasError ? "border-clay ring-2 ring-clay/20" : ""}`.trim();
}

function validateInquiry(values: {
  name: string;
  email: string;
  mobile: string;
  travelDate: string;
  travellers: string;
  consent: boolean;
}): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.name.trim()) errors.name = "Enter your full name.";

  const email = values.email.trim();
  if (!email) errors.email = "Enter your email address.";
  else if (!EMAIL_RE.test(email)) errors.email = "Enter an email address like name@example.com.";

  const mobile = values.mobile.trim();
  if (!mobile) {
    errors.mobile = "Enter your mobile number.";
  } else {
    const compact = mobile.replace(/[\s\-()]/g, "");
    if (!BD_MOBILE_RE.test(compact) && !GENERIC_PHONE_RE.test(compact)) {
      errors.mobile = "Enter a mobile number like 01712-345678 or +8801712345678.";
    }
  }

  const travelDate = values.travelDate.trim();
  if (travelDate) {
    if (!isStrictIsoDate(travelDate)) {
      errors.travelDate = "Choose a valid date, or leave this blank.";
    } else if (travelDate < todayISO()) {
      errors.travelDate = "Choose today or a later date, or leave this blank.";
    }
  }

  const travellers = Number(values.travellers);
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 20) {
    errors.travellers = "Enter between 1 and 20 travellers.";
  }

  if (!values.consent) {
    errors.consent = "Please tick the consent box so we can record your inquiry.";
  }

  return errors;
}

export function VisaInquiryForm({ visa }: { visa: VisaDetail }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [travellers, setTravellers] = useState("1");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [summaryToken, setSummaryToken] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<VisaInquiryReceipt | null>(null);
  const formErrorRef = useRef<HTMLParagraphElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const focusAfterReset = useRef(false);

  useEffect(() => {
    if (formError) formErrorRef.current?.focus();
  }, [formError]);

  useEffect(() => {
    if (receipt) successRef.current?.focus();
  }, [receipt]);

  useEffect(() => {
    if (!receipt && focusAfterReset.current) {
      focusAfterReset.current = false;
      nameRef.current?.focus();
    }
  }, [receipt]);

  const clearError = (key: FieldKey) => {
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateInquiry({ name, email, mobile, travelDate, travellers, consent });
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) {
      setSummaryToken((token) => token + 1);
      return;
    }

    const trimmedDate = travelDate.trim();
    setSubmitting(true);
    const res = await postJson<VisaInquiryReceipt>("/api/visa/inquiries", {
      visaId: visa.id,
      name: name.trim(),
      email: email.trim(),
      mobile: mobile.trim(),
      ...(trimmedDate ? { travelDate: trimmedDate } : {}),
      travellers: Number(travellers),
      message: message.trim(),
      consent: true,
    });
    setSubmitting(false);

    if (!res.status) {
      setFormError(res.message || "We couldn't record your inquiry. Please try again.");
      return;
    }

    const data = res.data;
    if (
      !data ||
      typeof data !== "object" ||
      typeof data.inquiryId !== "string" ||
      !data.inquiryId ||
      typeof data.receivedAt !== "string"
    ) {
      setFormError("The server sent an unexpected response. Please try again.");
      return;
    }
    setReceipt(data);
  };

  const resetForm = () => {
    setReceipt(null);
    setName("");
    setEmail("");
    setMobile("");
    setTravelDate("");
    setTravellers("1");
    setMessage("");
    setConsent(false);
    setErrors({});
    setFormError(null);
    setSummaryToken(0);
    focusAfterReset.current = true;
  };

  if (receipt) {
    return (
      <div
        ref={successRef}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-moss/50 bg-paper-soft p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:p-7"
      >
        <p className="eyebrow text-moss">Inquiry recorded · sample</p>
        <h3 className="mt-2 font-display text-[clamp(1.6rem,3vw,2rem)] leading-tight">
          Reference <span className="tabular-nums">{receipt.inquiryId}</span>
        </h3>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
          Your inquiry for <span className="font-bold text-ink">{visa.title}</span> was logged by
          the sample visa service on {formatDateLong(receipt.receivedAt)}.
        </p>
        <div className="mt-4 rounded-xl border border-line bg-paper px-4 py-3 text-[12.5px] leading-relaxed text-ink-soft">
          <span className="font-bold text-ink">This is a mock receipt, not a visa application.</span>{" "}
          No application was filed with any embassy or visa office, no documents were collected, no
          payment was taken and no email was sent. Keep the reference only as a record of this demo.
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={resetForm} className={secondaryButtonClass}>
            Send another inquiry
          </button>
          <Link href="/visa" className={`${textLinkClass} inline-flex min-h-11 items-center`}>
            Back to all visas
          </Link>
        </div>
      </div>
    );
  }

  const summaryErrors: SummaryError[] = (Object.keys(FIELD_IDS) as FieldKey[])
    .filter((key) => Boolean(errors[key]))
    .map((key) => ({ id: FIELD_IDS[key], message: errors[key] as string }));

  const mobileDescribedBy = [errors.mobile ? `${FIELD_IDS.mobile}-error` : "", `${FIELD_IDS.mobile}-hint`]
    .filter(Boolean)
    .join(" ");
  const dateDescribedBy = [
    errors.travelDate ? `${FIELD_IDS.travelDate}-error` : "",
    `${FIELD_IDS.travelDate}-hint`,
  ]
    .filter(Boolean)
    .join(" ");
  const consentDescribedBy = [
    errors.consent ? `${FIELD_IDS.consent}-error` : "",
    `${FIELD_IDS.consent}-hint`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <form onSubmit={submit} noValidate aria-busy={submitting} className="space-y-5">
      <ErrorSummary errors={summaryErrors} focusToken={summaryToken} className="mt-0" />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor={FIELD_IDS.name} className={labelClass}>
            Full name
          </label>
          <input
            ref={nameRef}
            id={FIELD_IDS.name}
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError("name");
            }}
            placeholder="As shown on your passport"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${FIELD_IDS.name}-error` : undefined}
            className={fieldClass(Boolean(errors.name))}
          />
          {errors.name && (
            <p id={`${FIELD_IDS.name}-error`} className={errorTextClass}>
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={FIELD_IDS.email} className={labelClass}>
            Email
          </label>
          <div className="relative">
            <MailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
            <input
              id={FIELD_IDS.email}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError("email");
              }}
              placeholder="you@example.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? `${FIELD_IDS.email}-error` : undefined}
              className={fieldClass(Boolean(errors.email), "pl-10")}
            />
          </div>
          {errors.email && (
            <p id={`${FIELD_IDS.email}-error`} className={errorTextClass}>
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={FIELD_IDS.mobile} className={labelClass}>
            Mobile
          </label>
          <div className="relative">
            <PhoneIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
            <input
              id={FIELD_IDS.mobile}
              name="mobile"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              maxLength={24}
              value={mobile}
              onChange={(event) => {
                setMobile(event.target.value);
                clearError("mobile");
              }}
              placeholder="01712-345678"
              aria-invalid={errors.mobile ? true : undefined}
              aria-describedby={mobileDescribedBy}
              className={fieldClass(Boolean(errors.mobile), "pl-10")}
            />
          </div>
          <p id={`${FIELD_IDS.mobile}-hint`} className="mt-1 text-[12px] text-ink-soft">
            Bangladeshi mobile, or an international number with country code.
          </p>
          {errors.mobile && (
            <p id={`${FIELD_IDS.mobile}-error`} className={errorTextClass}>
              {errors.mobile}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={FIELD_IDS.travelDate} className={labelClass}>
            Travel date <span className="font-medium text-ink-mute">(optional)</span>
          </label>
          <div className="relative">
            <CalendarIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
            <input
              id={FIELD_IDS.travelDate}
              name="travelDate"
              type="date"
              value={travelDate}
              onChange={(event) => {
                setTravelDate(event.target.value);
                clearError("travelDate");
              }}
              aria-invalid={errors.travelDate ? true : undefined}
              aria-describedby={dateDescribedBy}
              className={fieldClass(Boolean(errors.travelDate), "pl-10")}
            />
          </div>
          <p id={`${FIELD_IDS.travelDate}-hint`} className="mt-1 text-[12px] text-ink-soft">
            Leave blank if you haven&apos;t chosen a date.
          </p>
          {errors.travelDate && (
            <p id={`${FIELD_IDS.travelDate}-error`} className={errorTextClass}>
              {errors.travelDate}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={FIELD_IDS.travellers} className={labelClass}>
            Travellers
          </label>
          <div className="relative">
            <UsersIcon className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-ink-mute" />
            <input
              id={FIELD_IDS.travellers}
              name="travellers"
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              step={1}
              required
              value={travellers}
              onChange={(event) => {
                setTravellers(event.target.value);
                clearError("travellers");
              }}
              aria-invalid={errors.travellers ? true : undefined}
              aria-describedby={errors.travellers ? `${FIELD_IDS.travellers}-error` : undefined}
              className={fieldClass(Boolean(errors.travellers), "pl-10")}
            />
          </div>
          {errors.travellers && (
            <p id={`${FIELD_IDS.travellers}-error`} className={errorTextClass}>
              {errors.travellers}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="visa-inquiry-message" className={labelClass}>
            Anything we should know? <span className="font-medium text-ink-mute">(optional)</span>
          </label>
          <textarea
            id="visa-inquiry-message"
            name="message"
            rows={4}
            maxLength={1000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Travel plans, passport questions, or the visa type you need."
            className={textareaClass}
          />
          <p className="mt-1 text-[12px] text-ink-soft">{message.length}/1000 characters</p>
        </div>
      </div>

      <div>
        <label
          htmlFor={FIELD_IDS.consent}
          className="flex cursor-pointer items-start gap-2.5 text-[13px] font-semibold leading-relaxed text-ink-soft"
        >
          <input
            id={FIELD_IDS.consent}
            name="consent"
            type="checkbox"
            checked={consent}
            onChange={(event) => {
              setConsent(event.target.checked);
              clearError("consent");
            }}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={consentDescribedBy}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#142019]"
          />
          <span>
            I agree that Uddol may record these details to respond to this inquiry.
            <span
              id={`${FIELD_IDS.consent}-hint`}
              className="mt-0.5 block text-[12px] font-medium text-ink-soft"
            >
              Records are kept in the sample service only — no email is sent.
            </span>
          </span>
        </label>
        {errors.consent && (
          <p id={`${FIELD_IDS.consent}-error`} className={errorTextClass}>
            {errors.consent}
          </p>
        )}
      </div>

      {formError && (
        <p
          ref={formErrorRef}
          tabIndex={-1}
          role="alert"
          className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] font-semibold text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {formError}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting || undefined}
          className={`${primaryButtonClass} w-full sm:w-auto`}
        >
          {submitting ? "Sending inquiry…" : "Send inquiry"}
          {!submitting && <ArrowRightIcon className="h-4 w-4" />}
        </button>
        <p className="text-[12px] leading-relaxed text-ink-soft">
          Sample service: this records an inquiry reference only. No application is filed and no
          payment is taken.
        </p>
      </div>
    </form>
  );
}
