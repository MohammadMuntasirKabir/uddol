"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { ArrowRightIcon, ShieldIcon, SparkIcon } from "@/components/icons";
import { primaryButtonClass, secondaryButtonClass } from "@/components/ui/styles";
import { clearSession } from "@/lib/session";
import { useSession } from "@/lib/use-session";

export function AccountView() {
  const router = useRouter();
  const { session, ready } = useSession();

  if (!ready) {
    return (
      <div className="wrap py-16">
        <div className="h-48 max-w-2xl animate-pulse rounded-2xl border border-line bg-paper-soft" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="wrap py-14 md:py-20">
        <div className="max-w-xl">
          <p className="eyebrow text-clay">Your account</p>
          <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02]">
            You&apos;re not signed in.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
            Sign in to see your agency profile and bookings, or open a new travel agency account
            in a couple of minutes.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/auth/login" className={primaryButtonClass}>
              Sign in <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link href="/auth/signup" className={secondaryButtonClass}>
              Create an account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const name = [session.user.title, session.user.firstName, session.user.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="wrap py-12 md:py-16">
      <p className="eyebrow text-clay">Your account</p>
      <h1 className="mt-3 font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.01em]">
        Welcome back, {session.user.firstName || "traveller"}.
      </h1>
      <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-soft">
        Your agency profile is ready. Bookings, saved travellers and invoices will appear here as
        each service is connected.
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-2xl border border-line bg-paper-soft p-6 md:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow text-ink-mute">Agency profile</p>
              <h2 className="mt-2 font-display text-[28px] leading-tight">
                {name || session.user.email}
              </h2>
            </div>
            <span className="rounded-full border border-moss/30 bg-moss-soft px-3 py-1 text-[11px] font-bold text-moss">
              Signed in
            </span>
          </div>

          <dl className="mt-6 grid gap-x-8 gap-y-4 border-t border-line pt-5 text-[14px] sm:grid-cols-2">
            <div>
              <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Email</dt>
              <dd className="mt-1 font-semibold break-all">{session.user.email}</dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Company</dt>
              <dd className="mt-1 font-semibold">{session.user.companyName || "—"}</dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Account type</dt>
              <dd className="mt-1 font-semibold">Travel agency</dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-ink-mute">Session</dt>
              <dd className="mt-1 font-semibold">This browser</dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/#search-ticket" className={primaryButtonClass}>
              Search flights <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                clearSession();
                router.push("/");
              }}
              className={secondaryButtonClass}
            >
              Sign out
            </button>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-2xl border border-dashed border-line bg-paper p-6">
            <p className="eyebrow text-clay">Coming next</p>
            <h2 className="mt-2 font-display text-[26px] leading-tight">My bookings</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
              Ticketed itineraries, pending holds and refund status will live here once the
              provider&apos;s booking endpoints are connected.
            </p>
            <div className="mt-4 flex items-center gap-2 text-[12.5px] font-semibold text-ink-mute">
              <SparkIcon className="h-4 w-4 text-marigold" /> Currently showing sample inventory only
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-paper-soft p-6">
            <div className="flex items-center gap-2.5">
              <ShieldIcon className="h-5 w-5 text-moss" />
              <h2 className="text-[15px] font-extrabold">Keep your details safe</h2>
            </div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Uddol never asks for your password by email or phone. If something looks off, get in
              touch with support before sharing any details.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
