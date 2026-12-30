"use client";

import { useEffect, useRef, useState } from "react";

import { ErrorSummary, type SummaryError } from "@/components/auth/error-summary";
import { ArrowRightIcon } from "@/components/icons";
import { inputClass, primaryButtonClass, selectClass } from "@/components/ui/styles";
import { patchJson, postJson } from "@/lib/api";
import { isStrictIsoDate, todayISO } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { Booking, BookingPrice, Passenger } from "@/lib/types";

import { failureOf } from "./api-failure";
import { FieldShell } from "./ui";

type PassengerType = Passenger["type"];
type PassengerTitle = Passenger["title"];
type PassengerGender = "M" | "F" | "O";

type PaxForm = {
  title: PassengerTitle;
  firstName: string;
  lastName: string;
  gender: "" | PassengerGender;
  dateOfBirth: string;
  nationality: string;
  passportNumber: string;
  passportExpiry: string;
};

type Slot = {
  key: string;
  type: PassengerType;
  legend: string;
  typeLabel: string;
  form: PaxForm;
};

type ContactForm = { email: string; mobile: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NATIONALITY_RE = /^[A-Z]{2}$/;
const PASSPORT_NUMBER_RE = /^[A-Za-z0-9]{5,20}$/;
const MOBILE_RE = /^1[3-9]\d{8}$/;
const TITLES: { value: PassengerTitle; label: string }[] = [
  { value: "MR", label: "Mr" },
  { value: "MRS", label: "Mrs" },
  { value: "MS", label: "Ms" },
  { value: "DR", label: "Dr" },
];
const GENDERS: { value: PassengerGender; label: string }[] = [
  { value: "M", label: "Male" },
  { value: "F", label: "Female" },
  { value: "O", label: "Other" },
];

function emptyForm(): PaxForm {
  return {
    title: "MR",
    firstName: "",
    lastName: "",
    gender: "",
    dateOfBirth: "",
    nationality: "BD",
    passportNumber: "",
    passportExpiry: "",
  };
}

function formFromPassenger(passenger: Passenger): PaxForm {
  const rawGender = passenger.gender;
  const gender: PaxForm["gender"] =
    rawGender === "M" || rawGender === "F" ? rawGender : rawGender === "O" || rawGender === "X" ? "O" : "";
  return {
    title: passenger.title ?? "MR",
    firstName: passenger.firstName ?? "",
    lastName: passenger.lastName ?? "",
    gender,
    dateOfBirth: passenger.dateOfBirth ?? "",
    nationality: (passenger.nationality ?? "BD").toUpperCase(),
    passportNumber: passenger.passport?.number ?? "",
    passportExpiry: passenger.passport?.expiry ?? "",
  };
}

function normaliseLocalMobile(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("880") && digits.length === 13) digits = digits.slice(3);
  if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  return digits;
}

function buildSlots(
  counts: { adults: number; children: number; infants: number },
  booking: Booking,
  session: Session,
): Slot[] {
  const specs: { type: PassengerType; legend: string; typeLabel: string }[] = [];
  for (let index = 0; index < counts.adults; index += 1) {
    specs.push({ type: "adult", legend: `Adult ${index + 1}`, typeLabel: "12+ years" });
  }
  for (let index = 0; index < counts.children; index += 1) {
    specs.push({ type: "child", legend: `Child ${index + 1}`, typeLabel: "2–11 years" });
  }
  for (let index = 0; index < counts.infants; index += 1) {
    specs.push({ type: "infant", legend: `Infant ${index + 1}`, typeLabel: "Under 2" });
  }
  const existing = Array.isArray(booking.passengers) ? booking.passengers : [];
  return specs.map((spec, index) => {
    const match = existing[index] && existing[index].type === spec.type ? existing[index] : null;
    const form = match ? formFromPassenger(match) : emptyForm();
    if (index === 0 && !match) {
      if (!form.firstName && session.user.firstName) form.firstName = session.user.firstName;
      if (!form.lastName && session.user.lastName) form.lastName = session.user.lastName;
    }
    return {
      key: `${spec.type}-${index}`,
      type: spec.type,
      legend: spec.legend,
      typeLabel: spec.typeLabel,
      form,
    };
  });
}

function buildContact(booking: Booking, session: Session): ContactForm {
  const email = booking.contact?.email || session.user.email || "";
  const mobile = booking.contact?.mobile ? normaliseLocalMobile(booking.contact.mobile) : "";
  return { email, mobile };
}

function isoMinusYears(iso: string, years: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year - years, month - 1, day)).toISOString().slice(0, 10);
}

function dateOfBirthError(type: PassengerType, dob: string, departure: string | null): string | null {
  if (!dob.trim()) return "Enter the date of birth.";
  if (!isStrictIsoDate(dob)) return "Use a valid date in YYYY-MM-DD format.";
  if (dob > todayISO()) return "Date of birth can't be in the future.";
  if (!departure) return null;
  if (type === "adult" && dob > isoMinusYears(departure, 12)) {
    return "Adults must be 12 or older on the departure date.";
  }
  if (
    type === "child" &&
    (dob > isoMinusYears(departure, 2) || dob <= isoMinusYears(departure, 12))
  ) {
    return "Children must be between 2 and 11 on the departure date.";
  }
  if (type === "infant" && (dob <= isoMinusYears(departure, 2) || dob > departure)) {
    return "Infants must be under 2 on the departure date and already born.";
  }
  return null;
}

function fieldId(index: number, field: keyof PaxForm): string {
  return `pax-${index}-${field}`;
}

export function StepTravellers({
  booking,
  session,
  counts,
  onContinue,
  onExpired,
  onAuthRequired,
}: {
  booking: Booking;
  session: Session;
  counts: { adults: number; children: number; infants: number };
  onContinue: (booking: Booking) => void;
  onExpired: (message?: string) => void;
  onAuthRequired: () => void;
}) {
  const [slots, setSlots] = useState<Slot[]>(() => buildSlots(counts, booking, session));
  const [contact, setContact] = useState<ContactForm>(() => buildContact(booking, session));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summaryErrors, setSummaryErrors] = useState<SummaryError[]>([]);
  const [summaryToken, setSummaryToken] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  const departureIso = booking.itinerary?.departure?.at?.slice(0, 10) ?? "";
  const departure = isStrictIsoDate(departureIso) ? departureIso : null;

  useEffect(() => {
    if (formError) alertRef.current?.focus();
  }, [formError]);

  const clearError = (id: string) => {
    setErrors((previous) => {
      if (!(id in previous)) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
    setSummaryErrors((previous) =>
      previous.some((item) => item.id === id)
        ? previous.filter((item) => item.id !== id)
        : previous,
    );
  };

  const updateSlot = (index: number, field: keyof PaxForm, value: string) => {
    setSlots((previous) =>
      previous.map((slot, slotIndex) =>
        slotIndex === index ? { ...slot, form: { ...slot.form, [field]: value } } : slot,
      ),
    );
    if (field === "passportNumber" || field === "passportExpiry") {
      clearError(fieldId(index, "passportNumber"));
      clearError(fieldId(index, "passportExpiry"));
    } else {
      clearError(fieldId(index, field));
    }
  };

  const updateContact = (field: keyof ContactForm, value: string) => {
    setContact((previous) => ({ ...previous, [field]: value }));
    clearError(`contact-${field}`);
  };

  const validate = (): Record<string, string> => {
    const next: Record<string, string> = {};
    slots.forEach((slot, index) => {
      const form = slot.form;
      if (!form.firstName.trim()) {
        next[fieldId(index, "firstName")] = "Enter the given name.";
      } else if (form.firstName.trim().length > 80) {
        next[fieldId(index, "firstName")] = "First name must be 80 characters or fewer.";
      }
      if (!form.lastName.trim()) {
        next[fieldId(index, "lastName")] = "Enter the surname.";
      } else if (form.lastName.trim().length > 80) {
        next[fieldId(index, "lastName")] = "Last name must be 80 characters or fewer.";
      }
      if (!form.gender) {
        next[fieldId(index, "gender")] = "Choose a gender.";
      }
      const dobError = dateOfBirthError(slot.type, form.dateOfBirth, departure);
      if (dobError) next[fieldId(index, "dateOfBirth")] = dobError;
      if (!NATIONALITY_RE.test(form.nationality.trim().toUpperCase())) {
        next[fieldId(index, "nationality")] = "Use a 2-letter country code, e.g. BD.";
      }
      const passportNumber = form.passportNumber.trim();
      const passportExpiry = form.passportExpiry.trim();
      if (passportNumber || passportExpiry) {
        if (!passportNumber) {
          next[fieldId(index, "passportNumber")] =
            "Enter the passport number, or clear the expiry date.";
        } else if (!PASSPORT_NUMBER_RE.test(passportNumber)) {
          next[fieldId(index, "passportNumber")] = "Use 5–20 letters or numbers.";
        }
        if (!passportExpiry) {
          next[fieldId(index, "passportExpiry")] =
            "Enter the passport expiry date, or clear the number.";
        } else if (!isStrictIsoDate(passportExpiry)) {
          next[fieldId(index, "passportExpiry")] = "Use a valid date in YYYY-MM-DD format.";
        } else if (departure && passportExpiry <= departure) {
          next[fieldId(index, "passportExpiry")] = "Passport expiry must be after the departure date.";
        }
      }
    });
    if (!EMAIL_RE.test(contact.email.trim())) {
      next["contact-email"] = "Enter a valid email address.";
    }
    if (!MOBILE_RE.test(normaliseLocalMobile(contact.mobile))) {
      next["contact-mobile"] =
        "Enter a 10-digit mobile number starting with 1 — e.g. 1712345678.";
    }
    return next;
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);
    const nextErrors = validate();
    const entries = Object.entries(nextErrors);
    if (entries.length > 0) {
      setErrors(nextErrors);
      setSummaryErrors(entries.map(([id, message]) => ({ id, message })));
      setSummaryToken((token) => token + 1);
      return;
    }
    setErrors({});
    setSummaryErrors([]);

    const passengers: Passenger[] = slots.map((slot) => {
      const form = slot.form;
      const nationality = form.nationality.trim().toUpperCase();
      const passportNumber = form.passportNumber.trim().toUpperCase();
      const passenger: Passenger = {
        type: slot.type,
        title: form.title,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        gender: form.gender as PassengerGender,
        dateOfBirth: form.dateOfBirth,
        nationality,
      };
      if (passportNumber) {
        passenger.passport = {
          number: passportNumber,
          expiry: form.passportExpiry.trim(),
          issueCountry: nationality,
        };
      }
      return passenger;
    });

    const payloadContact = {
      email: contact.email.trim().toLowerCase(),
      mobile: normaliseLocalMobile(contact.mobile),
      countryCode: "+880",
    };
    const bookingId = encodeURIComponent(booking.bookingId);
    setSubmitting(true);

    const passengersRes = await postJson<{ passengers: Passenger[]; price: BookingPrice }>(
      `/api/bookings/${bookingId}/passengers`,
      { passengers },
    );
    if (!passengersRes.status || !passengersRes.data) {
      setSubmitting(false);
      const failure = failureOf(passengersRes);
      if (failure.kind === "auth") {
        onAuthRequired();
        return;
      }
      if (
        failure.kind === "expired" ||
        failure.kind === "conflict" ||
        failure.kind === "not_found"
      ) {
        onExpired(failure.message);
        return;
      }
      setFormError(failure.message);
      return;
    }

    const contactRes = await patchJson<Booking>(`/api/bookings/${bookingId}`, {
      contact: payloadContact,
    });
    if (!contactRes.status || !contactRes.data) {
      setSubmitting(false);
      const failure = failureOf(contactRes);
      if (failure.kind === "auth") {
        onAuthRequired();
        return;
      }
      if (
        failure.kind === "expired" ||
        failure.kind === "conflict" ||
        failure.kind === "not_found"
      ) {
        onExpired(failure.message);
        return;
      }
      setFormError(`Travellers were saved, but contact details couldn't be updated: ${failure.message}`);
      return;
    }

    setSubmitting(false);
    onContinue(contactRes.data);
  };

  const inputClassFor = (id: string) =>
    `${inputClass} ${errors[id] ? "border-clay ring-2 ring-clay/20" : ""}`;
  const selectClassFor = (id: string) =>
    `${selectClass} ${errors[id] ? "border-clay ring-2 ring-clay/20" : ""}`;
  const describedBy = (id: string, hint?: boolean) =>
    errors[id] ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <form onSubmit={submit} noValidate aria-busy={submitting} className="space-y-4">
      <ErrorSummary errors={summaryErrors} focusToken={summaryToken} className="mt-0" />

      {formError && (
        <div
          ref={alertRef}
          tabIndex={-1}
          role="alert"
          className="rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13px] leading-relaxed text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {formError}
        </div>
      )}

      {slots.map((slot, index) => {
        const form = slot.form;
        const id = (field: keyof PaxForm) => fieldId(index, field);
        return (
          <fieldset key={slot.key} className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6">
            <legend className="sr-only">{slot.legend}</legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-extrabold">{slot.legend}</h3>
              <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-[11px] font-bold text-ink-soft">
                {slot.typeLabel}
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <FieldShell id={id("title")} label="Title">
                <select
                  id={id("title")}
                  value={form.title}
                  onChange={(event) =>
                    updateSlot(index, "title", event.target.value as PassengerTitle)
                  }
                  className={inputClass}
                >
                  {TITLES.map((title) => (
                    <option key={title.value} value={title.value}>
                      {title.label}
                    </option>
                  ))}
                </select>
              </FieldShell>

              <FieldShell id={id("gender")} label="Gender" error={errors[id("gender")]}>
                <select
                  id={id("gender")}
                  value={form.gender}
                  onChange={(event) => updateSlot(index, "gender", event.target.value)}
                  aria-invalid={!!errors[id("gender")] || undefined}
                  aria-describedby={describedBy(id("gender"))}
                  className={selectClassFor(id("gender"))}
                >
                  <option value="">Select gender</option>
                  {GENDERS.map((gender) => (
                    <option key={gender.value} value={gender.value}>
                      {gender.label}
                    </option>
                  ))}
                </select>
              </FieldShell>

              <FieldShell
                id={id("firstName")}
                label="First name"
                error={errors[id("firstName")]}
              >
                <input
                  id={id("firstName")}
                  type="text"
                  autoComplete={index === 0 ? "given-name" : "off"}
                  value={form.firstName}
                  onChange={(event) => updateSlot(index, "firstName", event.target.value)}
                  placeholder="Given name"
                  maxLength={80}
                  aria-invalid={!!errors[id("firstName")] || undefined}
                  aria-describedby={describedBy(id("firstName"))}
                  className={inputClassFor(id("firstName"))}
                />
              </FieldShell>

              <FieldShell id={id("lastName")} label="Last name" error={errors[id("lastName")]}>
                <input
                  id={id("lastName")}
                  type="text"
                  autoComplete={index === 0 ? "family-name" : "off"}
                  value={form.lastName}
                  onChange={(event) => updateSlot(index, "lastName", event.target.value)}
                  placeholder="Surname"
                  maxLength={80}
                  aria-invalid={!!errors[id("lastName")] || undefined}
                  aria-describedby={describedBy(id("lastName"))}
                  className={inputClassFor(id("lastName"))}
                />
              </FieldShell>

              <FieldShell
                id={id("dateOfBirth")}
                label="Date of birth"
                error={errors[id("dateOfBirth")]}
              >
                <input
                  id={id("dateOfBirth")}
                  type="date"
                  autoComplete="bday"
                  value={form.dateOfBirth}
                  onChange={(event) => updateSlot(index, "dateOfBirth", event.target.value)}
                  aria-invalid={!!errors[id("dateOfBirth")] || undefined}
                  aria-describedby={describedBy(id("dateOfBirth"))}
                  className={inputClassFor(id("dateOfBirth"))}
                />
              </FieldShell>

              <FieldShell
                id={id("nationality")}
                label="Nationality"
                error={errors[id("nationality")]}
              >
                <input
                  id={id("nationality")}
                  type="text"
                  value={form.nationality}
                  onChange={(event) =>
                    updateSlot(index, "nationality", event.target.value.toUpperCase())
                  }
                  maxLength={2}
                  placeholder="BD"
                  autoComplete="off"
                  aria-invalid={!!errors[id("nationality")] || undefined}
                  aria-describedby={describedBy(id("nationality"))}
                  className={inputClassFor(id("nationality"))}
                />
              </FieldShell>
            </div>

            <div className="mt-4 border-t border-dashed border-line pt-4">
              <p className="text-[12px] font-bold text-ink-soft">
                Passport <span className="font-normal">(optional)</span>
              </p>
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                <FieldShell
                  id={id("passportNumber")}
                  label="Passport number"
                  error={errors[id("passportNumber")]}
                >
                  <input
                    id={id("passportNumber")}
                    type="text"
                    value={form.passportNumber}
                    onChange={(event) =>
                      updateSlot(index, "passportNumber", event.target.value.toUpperCase())
                    }
                    maxLength={20}
                    autoComplete="off"
                    placeholder="e.g. A1234567"
                    aria-invalid={!!errors[id("passportNumber")] || undefined}
                    aria-describedby={describedBy(id("passportNumber"))}
                    className={inputClassFor(id("passportNumber"))}
                  />
                </FieldShell>

                <FieldShell
                  id={id("passportExpiry")}
                  label="Passport expiry"
                  error={errors[id("passportExpiry")]}
                >
                  <input
                    id={id("passportExpiry")}
                    type="date"
                    value={form.passportExpiry}
                    onChange={(event) => updateSlot(index, "passportExpiry", event.target.value)}
                    aria-invalid={!!errors[id("passportExpiry")] || undefined}
                    aria-describedby={describedBy(id("passportExpiry"))}
                    className={inputClassFor(id("passportExpiry"))}
                  />
                </FieldShell>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink-soft">
                Add passport details only if your fare requires them. Providing one requires both
                the number and the expiry date.
              </p>
            </div>
          </fieldset>
        );
      })}

      <fieldset className="rounded-2xl border border-line bg-paper-soft p-5 md:p-6">
        <legend className="sr-only">Contact details</legend>
        <h3 className="text-[15px] font-extrabold">Contact details</h3>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
          We&apos;ll send the ticket and any schedule changes here.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <FieldShell
            id="contact-email"
            label="Email address"
            error={errors["contact-email"]}
            hint="Used for the e-ticket and booking updates."
          >
            <input
              id="contact-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={contact.email}
              onChange={(event) => updateContact("email", event.target.value)}
              placeholder="you@example.com"
              aria-invalid={!!errors["contact-email"] || undefined}
              aria-describedby={describedBy("contact-email", true)}
              className={inputClassFor("contact-email")}
            />
          </FieldShell>

          <FieldShell
            id="contact-mobile"
            label="Mobile number"
            error={errors["contact-mobile"]}
            hint="Bangladesh (+880) · 10 digits starting with 1."
          >
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-[15px] font-semibold text-ink-soft">
                +880
              </span>
              <input
                id="contact-mobile"
                type="tel"
                autoComplete="tel-national"
                inputMode="tel"
                value={contact.mobile}
                onChange={(event) => updateContact("mobile", event.target.value)}
                placeholder="1712345678"
                aria-invalid={!!errors["contact-mobile"] || undefined}
                aria-describedby={describedBy("contact-mobile", true)}
                className={`${inputClassFor("contact-mobile")} pl-[3.8rem]`}
              />
            </div>
          </FieldShell>
        </div>
      </fieldset>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12px] leading-relaxed text-ink-soft">
          Names must match the traveller&apos;s ID. You can review everything before paying.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting || undefined}
            className={`${primaryButtonClass} w-full sm:w-auto`}
          >
            {submitting ? "Saving travellers…" : "Continue to add-ons"}
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {submitting ? "Saving travellers and contact details." : ""}
      </p>
    </form>
  );
}
