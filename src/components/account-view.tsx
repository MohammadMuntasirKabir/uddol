"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";

import { ErrorSummary, type SummaryError } from "@/components/auth/error-summary";
import {
  ArrowRightIcon,
  ChevronDownIcon,
  PlaneIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/icons";
import {
  errorTextClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
} from "@/components/ui/styles";
import { apiFetch, deleteJson, patchJson, postJson, type ApiResult } from "@/lib/api";
import { formatDateLong, formatDateShort, formatMoney, isStrictIsoDate, todayISO } from "@/lib/format";
import {
  clearSession,
  getSession,
  hasEndedSession,
  subscribeSessionEnded,
  updateSessionUser,
} from "@/lib/session";
import type {
  AccountProfile,
  AuthUser,
  BookingSummary,
  Traveller,
} from "@/lib/types";
import { useSession } from "@/lib/use-session";

const TITLES = [
  { value: "MR", label: "Mr" },
  { value: "MRS", label: "Mrs" },
  { value: "MS", label: "Ms" },
  { value: "DR", label: "Dr" },
] as const;

type TitleValue = (typeof TITLES)[number]["value"];

const TRAVELLER_TYPES = [
  { value: "adult", label: "Adult" },
  { value: "child", label: "Child" },
  { value: "infant", label: "Infant" },
] as const;

type TravellerType = (typeof TRAVELLER_TYPES)[number]["value"];

const GENDERS = [
  { value: "", label: "Not specified" },
  { value: "M", label: "Male" },
  { value: "F", label: "Female" },
  { value: "O", label: "Other" },
  { value: "X", label: "Prefer not to say" },
] as const;

type GenderValue = "" | "M" | "F" | "O" | "X";

type ProfileFormState = {
  title: TitleValue | "";
  firstName: string;
  lastName: string;
  companyName: string;
  phone: string;
  address: string;
};

/** The account endpoint is being extended with a dedicated `phone` field (kept separate from `mobile`). */
type AccountProfileData = AccountProfile & { phone?: string };

type TravellerFormState = {
  type: TravellerType;
  title: TitleValue;
  firstName: string;
  lastName: string;
  gender: GenderValue;
  dateOfBirth: string;
  nationality: string;
  mobile: string;
};

type ProfileFieldErrors = Partial<Record<keyof ProfileFormState, string>>;
type TravellerFieldErrors = Partial<Record<keyof TravellerFormState, string>>;

type LoadPhase = "idle" | "checking" | "loading" | "ready" | "error";
type FormMessage = { tone: "success" | "error" | "info"; text: string };

const PROFILE_FIELDS: (keyof ProfileFormState)[] = [
  "title",
  "firstName",
  "lastName",
  "companyName",
  "phone",
  "address",
];

const TRAVELLER_FIELDS: (keyof TravellerFormState)[] = [
  "type",
  "title",
  "firstName",
  "lastName",
  "dateOfBirth",
  "nationality",
  "gender",
  "mobile",
];

const PHONE_RE = /^\+?[0-9\s()-]{6,24}$/;
const LOAD_FALLBACK = "We couldn't load your account just now. Please try again.";
const SESSION_FALLBACK = "We couldn't confirm your session. Please try again.";

const EMPTY_PROFILE: ProfileFormState = {
  title: "",
  firstName: "",
  lastName: "",
  companyName: "",
  phone: "",
  address: "",
};

const EMPTY_TRAVELLER: TravellerFormState = {
  type: "adult",
  title: "MR",
  firstName: "",
  lastName: "",
  gender: "",
  dateOfBirth: "",
  nationality: "BD",
  mobile: "",
};

const metaTerm = "text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-soft";

// Shared shell keeps the footer from jumping between loading, signed-out and loaded states.
const ACCOUNT_SHELL = "wrap min-h-[70vh] py-12 md:py-16";

function asTitle(value: string | undefined): TitleValue | "" {
  const upper = (value ?? "").toUpperCase();
  return TITLES.some((option) => option.value === upper) ? (upper as TitleValue) : "";
}

function titleLabel(value: string): string {
  if (!value) return "";
  return TITLES.find((option) => option.value === value.toUpperCase())?.label ?? value;
}

function travellerTypeLabel(value: string): string {
  const known = TRAVELLER_TYPES.find((option) => option.value === value.toLowerCase());
  if (known) return known.label;
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "Traveller";
}

function genderLabel(value: string): string {
  return GENDERS.find((option) => option.value === value.toUpperCase())?.label ?? value;
}

function bookingStatusMeta(status: string): { label: string; className: string } {
  const code = (status ?? "").toUpperCase();
  switch (code) {
    case "CONFIRMED":
      return { label: "Confirmed", className: "border-moss/30 bg-moss-soft text-moss" };
    case "AWAITING_PAYMENT":
      return { label: "Awaiting payment", className: "border-marigold-deep/40 bg-marigold-soft text-ink" };
    case "DRAFT":
      return { label: "Draft", className: "border-line bg-paper-deep text-ink-soft" };
    case "CANCELLED":
      return { label: "Cancelled", className: "border-clay/40 bg-clay/5 text-clay" };
    case "FAILED":
      return { label: "Failed", className: "border-clay/40 bg-clay/5 text-clay" };
    case "EXPIRED":
      return { label: "Expired", className: "border-line bg-paper text-ink-soft" };
    default: {
      const cleaned = code.replace(/_/g, " ").toLowerCase();
      const label = cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Unknown";
      return { label, className: "border-line bg-paper-deep text-ink-soft" };
    }
  }
}

function isUnauthorized(res: Pick<ApiResult, "httpStatus" | "status_code">): boolean {
  return res.httpStatus === 401 || res.status_code === 401;
}

function profileToForm(profile: AccountProfileData): ProfileFormState {
  const savedPhone =
    profile.phone !== undefined && profile.phone !== null
      ? profile.phone
      : (profile.mobile ?? "");
  return {
    title: asTitle(profile.user.title),
    firstName: profile.user.firstName ?? "",
    lastName: profile.user.lastName ?? "",
    companyName: profile.user.companyName ?? "",
    phone: savedPhone,
    address: profile.address ?? "",
  };
}

function formatMemberSince(value: string | undefined): string | null {
  if (!value) return null;
  const formatted = formatDateLong(value);
  return formatted === "—" ? null : formatted;
}

function describedBy(id: string, error?: string, hint?: string): string | undefined {
  const ids = [error ? `${id}-error` : "", !error && hint ? `${id}-hint` : ""].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function inputWithError(error?: string): string {
  return error ? `${inputClass} border-clay ring-2 ring-clay/20` : inputClass;
}

function selectWithError(error?: string): string {
  return error ? `${selectClass} border-clay ring-2 ring-clay/20` : selectClass;
}

function summaryFromErrors<K extends string>(
  order: K[],
  prefix: string,
  errors: Partial<Record<K, string>>,
): SummaryError[] {
  return order
    .filter((key) => Boolean(errors[key]))
    .map((key) => ({ id: `${prefix}-${key}`, message: errors[key] as string }));
}

function Field({
  id,
  label,
  error,
  optional = false,
  hint,
  className = "",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  optional?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
        {optional && <span className="ml-1.5 font-medium text-ink-mute">(optional)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={errorTextClass}>
          {error}
        </p>
      )}
    </div>
  );
}

function SelectShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-ink-mute" />
    </div>
  );
}

function AccountLoading({
  label,
  focusOnMount = false,
  user = null,
}: {
  label: string;
  focusOnMount?: boolean;
  user?: AuthUser | null;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);

  return (
    <div className={ACCOUNT_SHELL}>
      <p className="eyebrow text-clay">Your account</p>
      <div
        ref={ref}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="mt-3 rounded-sm outline-none"
      >
        <span className="sr-only">{label}</span>
        {user ? (
          <>
            <h1 className="font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.01em]">
              Welcome back, {user.firstName || "traveller"}.
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">
              Signed in as{" "}
              <span className="font-semibold break-all text-ink">{user.email}</span>.
            </p>
          </>
        ) : (
          <>
            <div
              aria-hidden
              className="h-[clamp(2.4rem,5vw,3.6rem)] w-2/3 max-w-md animate-pulse rounded-xl bg-paper-deep motion-reduce:animate-none"
            />
            <div
              aria-hidden
              className="mt-4 h-12 w-full max-w-xl animate-pulse rounded-lg bg-paper-deep motion-reduce:animate-none"
            />
          </>
        )}
        {user ? (
          <>
            <div aria-hidden className="mt-8 border-y border-line py-3">
              <div className="h-4 w-56 animate-pulse rounded-lg bg-paper-deep motion-reduce:animate-none" />
            </div>
            <div
              aria-hidden
              className="mt-8 h-80 animate-pulse rounded-2xl border border-line bg-paper-soft motion-reduce:animate-none"
            />
            <div
              aria-hidden
              className="mt-6 h-56 animate-pulse rounded-2xl border border-line bg-paper-soft motion-reduce:animate-none"
            />
            <div
              aria-hidden
              className="mt-6 h-72 animate-pulse rounded-2xl border border-line bg-paper-soft motion-reduce:animate-none"
            />
          </>
        ) : (
          <div
            aria-hidden
            className="mt-8 h-64 animate-pulse rounded-2xl border border-line bg-paper-soft motion-reduce:animate-none"
          />
        )}
      </div>
    </div>
  );
}

function AccountSignedOut({ expired }: { expired: boolean }) {
  return (
    <div className={ACCOUNT_SHELL}>
      <div className="max-w-xl">
        <p className="eyebrow text-clay">Your account</p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02]">
          {expired ? "Your session has ended." : "You're not signed in."}
        </h1>
        {expired && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-marigold-deep/40 bg-marigold-soft px-4 py-3 text-[13.5px] font-semibold text-ink"
          >
            Your session has ended. Please sign in again — your saved session is no longer valid.
            Sign in to see your profile, bookings and saved travellers.
          </p>
        )}
        <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          Sign in to view your profile, bookings and saved travellers, or create an account to get
          started.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/auth/login" className={primaryButtonClass}>
            Sign in <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <Link href="/auth/signup" className={secondaryButtonClass}>
            Create an account
          </Link>
        </div>
        <p className="mt-6">
          <Link
            href="/"
            prefetch={false}
            className="rounded-sm text-[13.5px] font-semibold text-ink-soft underline decoration-line-strong decoration-2 underline-offset-4 transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
          >
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}

function buildProfilePayload(
  form: ProfileFormState,
  baseline: ProfileFormState,
): { errors: ProfileFieldErrors; payload: Record<string, string> } {
  const errors: ProfileFieldErrors = {};
  const firstName = form.firstName.trim();
  const lastName = form.lastName.trim();
  const companyName = form.companyName.trim();
  const phone = form.phone.trim();
  const address = form.address.trim();
  const title = form.title;

  if (!firstName) errors.firstName = "Enter your first name.";
  else if (firstName.length > 80) errors.firstName = "First name must be 80 characters or fewer.";

  if (!lastName) errors.lastName = "Enter your last name.";
  else if (lastName.length > 80) errors.lastName = "Last name must be 80 characters or fewer.";

  if (!title && baseline.title) {
    errors.title = "A saved title can't be cleared — choose one.";
  }

  if (companyName.length > 160) {
    errors.companyName = "Company name must be 160 characters or fewer.";
  } else if (!companyName && baseline.companyName.trim()) {
    errors.companyName = "A saved company name can't be removed — enter a new one or reset.";
  }

  const phoneChanged = phone !== baseline.phone.trim();
  if (phone && phoneChanged && !PHONE_RE.test(phone)) {
    errors.phone =
      "Enter a full phone number using digits, spaces, + or - (6–24 characters), or keep the saved one unchanged.";
  }

  if (address.length > 240) {
    errors.address = "Address must be 240 characters or fewer.";
  }

  // Send only what changed: PATCH accepts partial bodies and a no-op save should stay a no-op.
  const payload: Record<string, string> = {};
  if (title && title !== baseline.title) payload.title = title;
  if (firstName && firstName !== baseline.firstName.trim()) payload.firstName = firstName;
  if (lastName && lastName !== baseline.lastName.trim()) payload.lastName = lastName;
  if (companyName && companyName !== baseline.companyName.trim()) {
    payload.companyName = companyName;
  }
  if (phoneChanged) payload.phone = phone;
  if (address !== baseline.address.trim()) payload.address = address;

  return { errors, payload };
}

function validateTraveller(form: TravellerFormState): {
  errors: TravellerFieldErrors;
  payload: Record<string, string> | null;
} {
  const errors: TravellerFieldErrors = {};
  const firstName = form.firstName.trim();
  const lastName = form.lastName.trim();
  const dateOfBirth = form.dateOfBirth.trim();
  const nationality = form.nationality.trim();
  const mobile = form.mobile.trim();

  if (!firstName) errors.firstName = "Enter the traveller's first name.";
  else if (firstName.length > 80) errors.firstName = "First name must be 80 characters or fewer.";

  if (!lastName) errors.lastName = "Enter the traveller's last name.";
  else if (lastName.length > 80) errors.lastName = "Last name must be 80 characters or fewer.";

  if (!dateOfBirth) {
    errors.dateOfBirth = "Enter a date of birth.";
  } else if (!isStrictIsoDate(dateOfBirth)) {
    errors.dateOfBirth = "Enter a valid date of birth.";
  } else if (dateOfBirth > todayISO()) {
    errors.dateOfBirth = "Date of birth can't be in the future.";
  }

  if (!nationality) errors.nationality = "Enter a nationality (for example BD).";
  else if (nationality.length > 56) errors.nationality = "Nationality must be 56 characters or fewer.";

  if (mobile && !PHONE_RE.test(mobile)) {
    errors.mobile = "Enter a mobile number using digits, spaces, + or - (6–24 characters).";
  }

  if (Object.keys(errors).length > 0) return { errors, payload: null };

  const payload: Record<string, string> = {
    type: form.type,
    title: form.title,
    firstName,
    lastName,
    dateOfBirth,
    nationality,
  };
  if (form.gender) payload.gender = form.gender;
  if (mobile) payload.mobile = mobile;

  return { errors, payload };
}

export function AccountView() {
  const router = useRouter();
  const { session, ready } = useSession();
  const token = session?.token ?? null;

  const [phase, setPhase] = useState<LoadPhase>("idle");
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expired, setExpired] = useState(() => hasEndedSession());
  const [reloadKey, setReloadKey] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [profile, setProfile] = useState<AccountProfileData | null>(null);
  const [bookings, setBookings] = useState<BookingSummary[]>([]);
  const [travellers, setTravellers] = useState<Traveller[]>([]);

  const [profileForm, setProfileForm] = useState<ProfileFormState>(EMPTY_PROFILE);
  const [profileErrors, setProfileErrors] = useState<ProfileFieldErrors>({});
  const [profileSummaryToken, setProfileSummaryToken] = useState(0);
  const [profileMessage, setProfileMessage] = useState<FormMessage | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);

  const [travellerForm, setTravellerForm] = useState<TravellerFormState>(EMPTY_TRAVELLER);
  const [travellerErrors, setTravellerErrors] = useState<TravellerFieldErrors>({});
  const [travellerSummaryToken, setTravellerSummaryToken] = useState(0);
  const [travellerMessage, setTravellerMessage] = useState<FormMessage | null>(null);
  const [travellerSaving, setTravellerSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [travellerListMessage, setTravellerListMessage] = useState<string | null>(null);
  const [travellerListError, setTravellerListError] = useState<string | null>(null);
  const travellersHeadingRef = useRef<HTMLHeadingElement>(null);

  // A locally expired or 401-rejected session should explain itself rather than fall back to
  // the generic signed-out copy. getSession() detects an expired stored session and flags it.
  useEffect(() => {
    const sync = () => setExpired(hasEndedSession());
    getSession();
    sync();
    const unsubscribe = subscribeSessionEnded(sync);
    const onExpired = () => setExpired(true);
    window.addEventListener("uddol:session-expired", onExpired);
    return () => {
      unsubscribe();
      window.removeEventListener("uddol:session-expired", onExpired);
    };
  }, []);

  // Adjust state during render when the session token appears or disappears (React's recommended
  // alternative to syncing derived state inside an effect). This clears per-session data before
  // the fetch effect below runs.
  if (ready && token !== activeToken) {
    setActiveToken(token);
    setRetrying(false);
    setProfile(null);
    setBookings([]);
    setTravellers([]);
    setLoadError(null);
    setProfileForm(EMPTY_PROFILE);
    setProfileErrors({});
    setProfileMessage(null);
    setTravellerForm(EMPTY_TRAVELLER);
    setTravellerErrors({});
    setTravellerMessage(null);
    setDeleteTarget(null);
    setTravellerListMessage(null);
    setTravellerListError(null);
    if (token) {
      setExpired(false);
      setPhase("checking");
    } else {
      setPhase("idle");
    }
  }

  useEffect(() => {
    if (!ready || !token) return;

    let cancelled = false;

    const run = async () => {
      const sessionRes = await apiFetch<{ user: AuthUser; expiresAt?: string }>(
        "/api/auth/session",
      );
      if (cancelled) return;
      if (!sessionRes.status || !sessionRes.data?.user) {
        if (isUnauthorized(sessionRes)) {
          setExpired(true);
          clearSession();
          setPhase("idle");
          return;
        }
        setLoadError(sessionRes.message || SESSION_FALLBACK);
        setPhase("error");
        return;
      }

      setPhase("loading");
      const [accountRes, bookingsRes, travellersRes] = await Promise.all([
        apiFetch<AccountProfileData>("/api/account"),
        apiFetch<{ bookings: BookingSummary[]; total: number }>("/api/account/bookings"),
        apiFetch<{ travellers: Traveller[] }>("/api/account/travellers"),
      ]);
      if (cancelled) return;

      if (
        isUnauthorized(accountRes) ||
        isUnauthorized(bookingsRes) ||
        isUnauthorized(travellersRes)
      ) {
        setExpired(true);
        clearSession();
        setPhase("idle");
        return;
      }

      const failed = [accountRes, bookingsRes, travellersRes].find((result) => !result.status);
      if (failed || !accountRes.data?.user || !bookingsRes.data || !travellersRes.data) {
        setLoadError(failed?.message || LOAD_FALLBACK);
        setPhase("error");
        return;
      }

      const nextProfile = accountRes.data;
      setProfile(nextProfile);
      setProfileForm(profileToForm(nextProfile));
      setProfileErrors({});
      setBookings(Array.isArray(bookingsRes.data.bookings) ? bookingsRes.data.bookings : []);
      setTravellers(
        Array.isArray(travellersRes.data.travellers) ? travellersRes.data.travellers : [],
      );
      setRetrying(false);
      setPhase("ready");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [ready, token, reloadKey]);

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      clearSession();
      setSigningOut(false);
      router.push("/");
    }
  };

  const retryLoad = () => {
    setRetrying(true);
    setLoadError(null);
    setPhase("checking");
    setReloadKey((key) => key + 1);
  };

  if (!ready) {
    return <AccountLoading label="Loading your account…" />;
  }

  if (!session) {
    return <AccountSignedOut expired={expired} />;
  }

  if (phase === "error") {
    return (
      <div className={ACCOUNT_SHELL}>
        <div className="max-w-xl">
          <p className="eyebrow text-clay">Your account</p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02]">
            We couldn&apos;t load your account.
          </h1>
          <p
            role="alert"
            className="mt-5 rounded-xl border border-clay/40 bg-paper-soft px-4 py-3 text-[13.5px] font-semibold text-clay"
          >
            {loadError || LOAD_FALLBACK}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" onClick={retryLoad} className={primaryButtonClass}>
              Try again
            </button>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className={secondaryButtonClass}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase !== "ready" || !profile) {
    return (
      <AccountLoading
        label={phase === "loading" ? "Loading your account…" : "Checking your session…"}
        focusOnMount={retrying}
        user={session.user}
      />
    );
  }

  const user = profile.user;
  const email = user.email || session.user.email;
  const greetingName = user.firstName || session.user.firstName || "traveller";
  const accountType =
    user.accountType === "individual"
      ? "Individual"
      : user.accountType === "agency"
        ? "Travel agency"
        : "—";
  const baselineProfile = profileToForm(profile);
  const memberSince = formatMemberSince(profile.createdAt);
  const profileSummaryErrors = summaryFromErrors(
    PROFILE_FIELDS,
    "profile",
    profileErrors,
  );
  const travellerSummaryErrors = summaryFromErrors(
    TRAVELLER_FIELDS,
    "traveller",
    travellerErrors,
  );
  const today = todayISO();
  // The API returns saved phone numbers partly masked (e.g. +880****5678); treat that value as
  // "unchanged" and only validate a phone the person actually typed.
  const phoneIsMasked = baselineProfile.phone.includes("*");
  const phoneHint = phoneIsMasked
    ? "Saved numbers are partly hidden. Enter a new full number to replace it, or clear the field to remove it."
    : "Include the country code, for example +8801XXXXXXXXX.";

  const updateProfileField = <K extends keyof ProfileFormState>(key: K, value: ProfileFormState[K]) => {
    setProfileForm((current) => ({ ...current, [key]: value }));
    if (profileErrors[key]) {
      setProfileErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  const resetProfileForm = () => {
    setProfileForm(baselineProfile);
    setProfileErrors({});
    setProfileMessage(null);
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (profileSaving) return;
    const { errors, payload } = buildProfilePayload(profileForm, baselineProfile);
    setProfileErrors(errors);
    setProfileMessage(null);
    if (Object.keys(errors).length > 0) {
      setProfileSummaryToken((value) => value + 1);
      return;
    }
    if (Object.keys(payload).length === 0) {
      setProfileMessage({ tone: "info", text: "Nothing to save yet — edit a field first." });
      return;
    }
    setProfileSaving(true);
    const submittedPhone = payload.phone;
    const res = await patchJson<AccountProfileData>("/api/account", payload);
    setProfileSaving(false);
    if (isUnauthorized(res)) {
      setExpired(true);
      clearSession();
      return;
    }
    if (!res.status || !res.data || !res.data.user) {
      setProfileMessage({
        tone: "error",
        text: res.message || "We couldn't save your profile. Please try again.",
      });
      return;
    }
    const returned = res.data;
    // Prefer the server-echoed dedicated phone. If an older API hasn't exposed `phone` yet,
    // keep the value we just saved instead of snapping back to the old `mobile` value.
    const nextProfile: AccountProfileData =
      typeof returned.phone === "string"
        ? returned
        : submittedPhone !== undefined
          ? { ...returned, phone: submittedPhone }
          : returned;
    setProfile(nextProfile);
    setProfileForm(profileToForm(nextProfile));
    setProfileErrors({});
    setProfileMessage({ tone: "success", text: "Profile saved." });

    const savedUser = nextProfile.user;
    updateSessionUser({
      email: savedUser.email || session.user.email,
      title: savedUser.title ?? payload.title ?? undefined,
      firstName: savedUser.firstName ?? payload.firstName ?? undefined,
      lastName: savedUser.lastName ?? payload.lastName ?? undefined,
      companyName: savedUser.companyName ?? payload.companyName ?? undefined,
      accountType: savedUser.accountType ?? session.user.accountType,
      emailVerified: savedUser.emailVerified ?? session.user.emailVerified,
    });
  };

  const updateTravellerField = <K extends keyof TravellerFormState>(
    key: K,
    value: TravellerFormState[K],
  ) => {
    setTravellerForm((current) => ({ ...current, [key]: value }));
    if (travellerErrors[key]) {
      setTravellerErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  const addTraveller = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (travellerSaving) return;
    const { errors, payload } = validateTraveller(travellerForm);
    setTravellerErrors(errors);
    setTravellerMessage(null);
    if (!payload) {
      setTravellerSummaryToken((value) => value + 1);
      return;
    }
    setTravellerSaving(true);
    const res = await postJson<Traveller>("/api/account/travellers", payload);
    setTravellerSaving(false);
    if (isUnauthorized(res)) {
      setExpired(true);
      clearSession();
      return;
    }
    if (!res.status || !res.data || !res.data.travellerId) {
      setTravellerMessage({
        tone: "error",
        text: res.message || "We couldn't save this traveller. Please try again.",
      });
      return;
    }
    const saved = res.data;
    setTravellers((current) => [...current, saved]);
    setTravellerForm(EMPTY_TRAVELLER);
    setTravellerErrors({});
    setDeleteTarget(null);
    setTravellerListError(null);
    setTravellerMessage({
      tone: "success",
      text: `${saved.firstName || "Traveller"} saved to your travellers.`,
    });
  };

  const removeTraveller = async (traveller: Traveller) => {
    if (deletingId) return;
    setDeletingId(traveller.travellerId);
    setTravellerListError(null);
    setTravellerListMessage(null);
    const res = await deleteJson<unknown>(
      `/api/account/travellers/${encodeURIComponent(traveller.travellerId)}`,
    );
    setDeletingId(null);
    if (isUnauthorized(res)) {
      setExpired(true);
      clearSession();
      return;
    }
    if (!res.status && res.httpStatus !== 404) {
      setTravellerListError(
        res.message || "We couldn't remove this traveller. Please try again.",
      );
      return;
    }
    setTravellers((current) =>
      current.filter((item) => item.travellerId !== traveller.travellerId),
    );
    setDeleteTarget(null);
    setTravellerListMessage(
      res.httpStatus === 404
        ? "That traveller was already removed."
        : `${traveller.firstName || "Traveller"} removed from your travellers.`,
    );
    travellersHeadingRef.current?.focus();
  };

  return (
    <div className={ACCOUNT_SHELL}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow text-clay">Your account</p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.01em]">
            Welcome back, {greetingName}.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">
            Signed in as <span className="font-semibold break-all text-ink">{email}</span>. Your
            session is confirmed with the server.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-moss/30 bg-moss-soft px-3 py-1 text-[11px] font-bold text-moss">
            Signed in
          </span>
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            aria-busy={signingOut || undefined}
            className={secondaryButtonClass}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>

      <nav aria-label="Account sections" className="mt-8 border-y border-line py-3">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13.5px] font-semibold">
          <li>
            <a
              href="#profile"
              className="rounded-sm text-ink-soft underline decoration-line-strong decoration-2 underline-offset-4 transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
            >
              Profile
            </a>
          </li>
          <li>
            <a
              href="#bookings"
              className="rounded-sm text-ink-soft underline decoration-line-strong decoration-2 underline-offset-4 transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
            >
              Bookings ({bookings.length})
            </a>
          </li>
          <li>
            <a
              href="#travellers"
              className="rounded-sm text-ink-soft underline decoration-line-strong decoration-2 underline-offset-4 transition hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
            >
              Travellers ({travellers.length})
            </a>
          </li>
        </ul>
      </nav>

      {/* Profile */}
      <section
        id="profile"
        aria-labelledby="profile-heading"
        className="mt-8 scroll-mt-28 rounded-2xl border border-line bg-paper-soft p-6 md:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow text-ink-soft">Profile</p>
            <h2 id="profile-heading" className="mt-2 font-display text-[28px] leading-tight">
              Your details
            </h2>
          </div>
        </div>

        <dl
          className={`mt-5 grid gap-x-8 gap-y-4 border-t border-line pt-5 text-[14px] ${
            memberSince ? "sm:grid-cols-3" : "sm:grid-cols-2"
          }`}
        >
          <div>
            <dt className={metaTerm}>Email</dt>
            <dd className="mt-1 font-semibold break-all">{email}</dd>
          </div>
          <div>
            <dt className={metaTerm}>Account type</dt>
            <dd className="mt-1 font-semibold">{accountType}</dd>
          </div>
          {memberSince && (
            <div>
              <dt className={metaTerm}>Member since</dt>
              <dd className="mt-1 font-semibold">{memberSince}</dd>
            </div>
          )}
        </dl>

        <div className="dashed-rule my-6" />

        <form onSubmit={saveProfile} noValidate className="space-y-4">
          <p className="max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Update the name, company and contact details saved on your account. Your email address
            is used to sign in and can&apos;t be changed here.
          </p>

          <ErrorSummary
            errors={profileSummaryErrors}
            focusToken={profileSummaryToken}
            title="Check your profile details"
            className="mt-1"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="profile-title" label="Title" error={profileErrors.title} optional>
              <SelectShell>
                <select
                  id="profile-title"
                  value={profileForm.title}
                  onChange={(event) =>
                    updateProfileField("title", event.target.value as ProfileFormState["title"])
                  }
                  aria-invalid={profileErrors.title ? true : undefined}
                  aria-describedby={describedBy("profile-title", profileErrors.title)}
                  className={selectWithError(profileErrors.title)}
                >
                  <option value="">Not specified</option>
                  {TITLES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </SelectShell>
            </Field>

            <Field id="profile-companyName" label="Company name" error={profileErrors.companyName} optional>
              <input
                id="profile-companyName"
                type="text"
                autoComplete="organization"
                maxLength={160}
                value={profileForm.companyName}
                onChange={(event) => updateProfileField("companyName", event.target.value)}
                aria-invalid={profileErrors.companyName ? true : undefined}
                aria-describedby={describedBy("profile-companyName", profileErrors.companyName)}
                className={inputWithError(profileErrors.companyName)}
              />
            </Field>

            <Field id="profile-firstName" label="First name" error={profileErrors.firstName}>
              <input
                id="profile-firstName"
                type="text"
                autoComplete="given-name"
                maxLength={80}
                required
                value={profileForm.firstName}
                onChange={(event) => updateProfileField("firstName", event.target.value)}
                aria-invalid={profileErrors.firstName ? true : undefined}
                aria-describedby={describedBy("profile-firstName", profileErrors.firstName)}
                className={inputWithError(profileErrors.firstName)}
              />
            </Field>

            <Field id="profile-lastName" label="Last name" error={profileErrors.lastName}>
              <input
                id="profile-lastName"
                type="text"
                autoComplete="family-name"
                maxLength={80}
                required
                value={profileForm.lastName}
                onChange={(event) => updateProfileField("lastName", event.target.value)}
                aria-invalid={profileErrors.lastName ? true : undefined}
                aria-describedby={describedBy("profile-lastName", profileErrors.lastName)}
                className={inputWithError(profileErrors.lastName)}
              />
            </Field>

            <Field id="profile-phone" label="Phone" error={profileErrors.phone} hint={phoneHint} optional>
              <input
                id="profile-phone"
                type="tel"
                autoComplete="tel"
                maxLength={24}
                placeholder="+8801XXXXXXXXX"
                value={profileForm.phone}
                onChange={(event) => updateProfileField("phone", event.target.value)}
                aria-invalid={profileErrors.phone ? true : undefined}
                aria-describedby={describedBy("profile-phone", profileErrors.phone, phoneHint)}
                className={inputWithError(profileErrors.phone)}
              />
            </Field>

            <Field
              id="profile-address"
              label="Address"
              error={profileErrors.address}
              optional
              className="sm:col-span-2"
            >
              <input
                id="profile-address"
                type="text"
                autoComplete="street-address"
                maxLength={240}
                value={profileForm.address}
                onChange={(event) => updateProfileField("address", event.target.value)}
                aria-invalid={profileErrors.address ? true : undefined}
                aria-describedby={describedBy("profile-address", profileErrors.address)}
                className={inputWithError(profileErrors.address)}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={profileSaving}
              aria-busy={profileSaving || undefined}
              className={primaryButtonClass}
            >
              {profileSaving ? "Saving…" : "Save profile"}
            </button>
            <button
              type="button"
              onClick={resetProfileForm}
              disabled={profileSaving}
              className={secondaryButtonClass}
            >
              Reset
            </button>
            {profileMessage && (
              <p
                role={profileMessage.tone === "error" ? "alert" : "status"}
                className={
                  profileMessage.tone === "error"
                    ? "text-[13px] font-semibold text-clay"
                    : profileMessage.tone === "success"
                      ? "text-[13px] font-semibold text-moss"
                      : "text-[13px] font-semibold text-ink-soft"
                }
              >
                {profileMessage.text}
              </p>
            )}
          </div>
        </form>
      </section>

      {/* Bookings */}
      <section
        id="bookings"
        aria-labelledby="bookings-heading"
        className="mt-6 scroll-mt-28 rounded-2xl border border-line bg-paper-soft p-6 md:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow flex items-center gap-2 text-ink-soft">
              <PlaneIcon className="h-4 w-4 text-clay" /> Bookings
            </p>
            <h2 id="bookings-heading" className="mt-2 font-display text-[28px] leading-tight">
              My bookings
            </h2>
          </div>
          {bookings.length > 0 && (
            <p className="text-[13px] font-semibold text-ink-soft">
              {bookings.length} {bookings.length === 1 ? "booking" : "bookings"} on this account
            </p>
          )}
        </div>

        {bookings.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-line bg-paper px-5 py-6">
            <p className="text-[15px] font-extrabold">No bookings yet.</p>
            <p className="mt-1.5 max-w-lg text-[13.5px] leading-relaxed text-ink-soft">
              When you book a flight with this account, its reference, route, status and total
              will appear here.
            </p>
            <Link href="/flights/search" className={`${primaryButtonClass} mt-4`}>
              Search flights <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {bookings.map((booking, index) => {
              const status = bookingStatusMeta(booking.status);
              const carrier = [booking.airline?.name, booking.airline?.code ? `(${booking.airline.code})` : ""]
                .filter(Boolean)
                .join(" ");
              return (
                <li
                  key={booking.bookingId || `${booking.pnr ?? "booking"}-${booking.createdAt}-${index}`}
                  className="grid gap-4 py-4 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_auto] sm:items-center sm:gap-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-[22px] leading-none">
                        {booking.route?.from || "—"}{" "}
                        <span aria-hidden className="text-ink-mute">
                          →
                        </span>
                        <span className="sr-only"> to </span>{" "}
                        {booking.route?.to || "—"}
                      </p>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] font-semibold text-ink-soft">
                      {carrier || "Carrier not stated"}
                    </p>
                    <p className="mt-1 text-[12.5px] text-ink-soft">
                      {booking.pnr ? (
                        <>
                          PNR{" "}
                          <span className="font-bold tracking-[0.08em] text-ink">
                            {booking.pnr}
                          </span>
                        </>
                      ) : (
                        <>
                          Reference{" "}
                          <span className="font-bold break-all text-ink">
                            {booking.bookingId || "—"}
                          </span>
                        </>
                      )}
                      <span aria-hidden> · </span>
                      Booked {booking.createdAt ? formatDateShort(booking.createdAt) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className={metaTerm}>Departs</p>
                    <p className="mt-1 text-[14px] font-semibold">
                      {booking.departAt ? formatDateShort(booking.departAt) : "—"}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className={metaTerm}>Total</p>
                    <p className="mt-1 text-[16px] font-extrabold tabular-nums">
                      {formatMoney(booking.total?.amount ?? 0, booking.total?.currency || "BDT")}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Travellers */}
      <section
        id="travellers"
        aria-labelledby="travellers-heading"
        className="mt-6 scroll-mt-28 rounded-2xl border border-line bg-paper-soft p-6 md:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow flex items-center gap-2 text-ink-soft">
              <UsersIcon className="h-4 w-4 text-clay" /> Travellers
            </p>
            <h2
              id="travellers-heading"
              ref={travellersHeadingRef}
              tabIndex={-1}
              className="mt-2 font-display text-[28px] leading-tight outline-none"
            >
              Saved travellers
            </h2>
          </div>
          {travellers.length > 0 && (
            <p className="text-[13px] font-semibold text-ink-soft">
              {travellers.length} saved {travellers.length === 1 ? "traveller" : "travellers"}
            </p>
          )}
        </div>

        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-ink-soft">
          People you book for often. Saving a traveller stores their details on your account; it
          doesn&apos;t hold a ticket or reserve a seat.
        </p>

        {travellers.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line bg-paper px-5 py-4 text-[13.5px] leading-relaxed text-ink-soft">
            No saved travellers yet. Add the first one below and their details will be ready when
            you book.
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {travellers.map((traveller) => {
              const fullName =
                [titleLabel(traveller.title), traveller.firstName, traveller.lastName]
                  .filter(Boolean)
                  .join(" ") || "Unnamed traveller";
              const confirming = deleteTarget === traveller.travellerId;
              const deleting = deletingId === traveller.travellerId;
              return (
                <li
                  key={traveller.travellerId}
                  className="rounded-xl border border-line bg-paper px-4 py-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[15px] font-extrabold">{fullName}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
                        {travellerTypeLabel(traveller.type)} · Born{" "}
                        {traveller.dateOfBirth ? formatDateShort(traveller.dateOfBirth) : "—"} ·{" "}
                        {traveller.nationality || "Nationality not set"}
                        {traveller.gender ? ` · ${genderLabel(traveller.gender)}` : ""}
                        {traveller.mobile ? ` · ${traveller.mobile}` : ""}
                      </p>
                    </div>
                    {confirming ? (
                      <div
                        role="group"
                        aria-label={`Remove ${fullName}?`}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <span className="text-[12.5px] font-semibold text-clay">
                          Remove {traveller.firstName || "this traveller"}?
                        </span>
                        <button
                          type="button"
                          onClick={() => removeTraveller(traveller)}
                          disabled={deleting}
                          aria-busy={deleting || undefined}
                          className="inline-flex h-9 items-center rounded-full border border-clay bg-clay px-4 text-[12.5px] font-bold text-paper transition hover:bg-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {deleting ? "Removing…" : "Remove"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(null)}
                          disabled={deleting}
                          className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] font-bold text-ink transition hover:border-ink hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(traveller.travellerId);
                          setTravellerListMessage(null);
                          setTravellerListError(null);
                        }}
                        aria-label={`Remove ${fullName}`}
                        className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] font-bold text-ink-soft transition hover:border-clay hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {travellerListMessage && (
          <p role="status" className="mt-3 text-[13px] font-semibold text-moss">
            {travellerListMessage}
          </p>
        )}
        {travellerListError && (
          <p role="alert" className="mt-3 text-[13px] font-semibold text-clay">
            {travellerListError}
          </p>
        )}

        <div className="dashed-rule my-7" />

        <h3 className="text-[15px] font-extrabold">Add a traveller</h3>
        <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
          Enter the details exactly as they appear on the traveller&apos;s ID. Nationality defaults
          to BD and can be changed.
        </p>

        <form onSubmit={addTraveller} noValidate className="mt-4 space-y-4">
          <ErrorSummary
            errors={travellerSummaryErrors}
            focusToken={travellerSummaryToken}
            title="Check the traveller details"
            className="mt-1"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="traveller-type" label="Traveller type" error={travellerErrors.type}>
              <SelectShell>
                <select
                  id="traveller-type"
                  value={travellerForm.type}
                  onChange={(event) =>
                    updateTravellerField("type", event.target.value as TravellerType)
                  }
                  aria-invalid={travellerErrors.type ? true : undefined}
                  aria-describedby={describedBy("traveller-type", travellerErrors.type)}
                  className={selectWithError(travellerErrors.type)}
                >
                  {TRAVELLER_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </SelectShell>
            </Field>

            <Field id="traveller-title" label="Title" error={travellerErrors.title}>
              <SelectShell>
                <select
                  id="traveller-title"
                  value={travellerForm.title}
                  onChange={(event) =>
                    updateTravellerField("title", event.target.value as TitleValue)
                  }
                  aria-invalid={travellerErrors.title ? true : undefined}
                  aria-describedby={describedBy("traveller-title", travellerErrors.title)}
                  className={selectWithError(travellerErrors.title)}
                >
                  {TITLES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </SelectShell>
            </Field>

            <Field id="traveller-firstName" label="First name" error={travellerErrors.firstName}>
              <input
                id="traveller-firstName"
                type="text"
                autoComplete="off"
                maxLength={80}
                required
                value={travellerForm.firstName}
                onChange={(event) => updateTravellerField("firstName", event.target.value)}
                aria-invalid={travellerErrors.firstName ? true : undefined}
                aria-describedby={describedBy("traveller-firstName", travellerErrors.firstName)}
                className={inputWithError(travellerErrors.firstName)}
              />
            </Field>

            <Field id="traveller-lastName" label="Last name" error={travellerErrors.lastName}>
              <input
                id="traveller-lastName"
                type="text"
                autoComplete="off"
                maxLength={80}
                required
                value={travellerForm.lastName}
                onChange={(event) => updateTravellerField("lastName", event.target.value)}
                aria-invalid={travellerErrors.lastName ? true : undefined}
                aria-describedby={describedBy("traveller-lastName", travellerErrors.lastName)}
                className={inputWithError(travellerErrors.lastName)}
              />
            </Field>

            <Field
              id="traveller-dateOfBirth"
              label="Date of birth"
              error={travellerErrors.dateOfBirth}
            >
              <input
                id="traveller-dateOfBirth"
                type="date"
                max={today}
                required
                value={travellerForm.dateOfBirth}
                onChange={(event) => updateTravellerField("dateOfBirth", event.target.value)}
                aria-invalid={travellerErrors.dateOfBirth ? true : undefined}
                aria-describedby={describedBy(
                  "traveller-dateOfBirth",
                  travellerErrors.dateOfBirth,
                )}
                className={inputWithError(travellerErrors.dateOfBirth)}
              />
            </Field>

            <Field
              id="traveller-nationality"
              label="Nationality"
              error={travellerErrors.nationality}
              hint="Two-letter country code (BD) or country name."
            >
              <input
                id="traveller-nationality"
                type="text"
                autoComplete="country"
                maxLength={56}
                required
                value={travellerForm.nationality}
                onChange={(event) => updateTravellerField("nationality", event.target.value)}
                aria-invalid={travellerErrors.nationality ? true : undefined}
                aria-describedby={describedBy(
                  "traveller-nationality",
                  travellerErrors.nationality,
                  "Two-letter country code (BD) or country name.",
                )}
                className={inputWithError(travellerErrors.nationality)}
              />
            </Field>

            <Field id="traveller-gender" label="Gender" error={travellerErrors.gender} optional>
              <SelectShell>
                <select
                  id="traveller-gender"
                  value={travellerForm.gender}
                  onChange={(event) =>
                    updateTravellerField("gender", event.target.value as GenderValue)
                  }
                  aria-invalid={travellerErrors.gender ? true : undefined}
                  aria-describedby={describedBy("traveller-gender", travellerErrors.gender)}
                  className={selectWithError(travellerErrors.gender)}
                >
                  {GENDERS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </SelectShell>
            </Field>

            <Field id="traveller-mobile" label="Mobile" error={travellerErrors.mobile} optional>
              <input
                id="traveller-mobile"
                type="tel"
                autoComplete="off"
                maxLength={24}
                placeholder="+8801XXXXXXXXX"
                value={travellerForm.mobile}
                onChange={(event) => updateTravellerField("mobile", event.target.value)}
                aria-invalid={travellerErrors.mobile ? true : undefined}
                aria-describedby={describedBy("traveller-mobile", travellerErrors.mobile)}
                className={inputWithError(travellerErrors.mobile)}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={travellerSaving}
              aria-busy={travellerSaving || undefined}
              className={primaryButtonClass}
            >
              {travellerSaving ? "Saving traveller…" : "Add traveller"}
            </button>
            {travellerMessage && (
              <p
                role={travellerMessage.tone === "error" ? "alert" : "status"}
                className={
                  travellerMessage.tone === "error"
                    ? "text-[13px] font-semibold text-clay"
                    : "text-[13px] font-semibold text-moss"
                }
              >
                {travellerMessage.text}
              </p>
            )}
          </div>
        </form>
      </section>

      <aside className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-paper p-5">
        <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-moss" />
        <div>
          <p className="text-[14px] font-extrabold">Keep your details safe</p>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Uddol never asks for your password by email or phone. Treat any message that does as a
            red flag and don&apos;t share your details.
          </p>
        </div>
      </aside>
    </div>
  );
}
