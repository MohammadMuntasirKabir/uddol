"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { site } from "@/content/site";
import { apiFetch } from "@/lib/api";
import { clearSession } from "@/lib/session";
import { useSession } from "@/lib/use-session";

import { isRegistrationPaused, useMeta } from "./auth/use-meta";
import { ArrowRightIcon, CloseIcon, MenuIcon } from "./icons";
import { Wordmark } from "./wordmark";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { session, ready } = useSession();
  const meta = useMeta();
  const registrationPaused = isRegistrationPaused(meta);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const toggleRef = useRef<HTMLButtonElement>(null);

  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const isActive = (href: string) => {
    if (href.startsWith("/#")) return pathname === "/" || pathname.startsWith("/flights");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isCurrentPage = (href: string) =>
    !href.startsWith("/#") && (pathname === href || pathname.startsWith(`${href}/`));

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      // Revoke the server session first; the local session is cleared either way.
      await apiFetch("/api/auth/logout", { method: "POST" });
    } finally {
      clearSession();
      setSigningOut(false);
      setOpen(false);
      router.push("/");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper">
      <div className="wrap flex h-[70px] items-center justify-between gap-4 xl:gap-6">
        <div className="flex min-w-0 items-center gap-6 xl:gap-9">
          <Wordmark />
          <nav aria-label="Primary" className="hidden items-center gap-5 lg:flex xl:gap-7">
            {site.nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={isCurrentPage(item.href) ? "page" : undefined}
                className={`relative rounded-sm py-1 text-[13.5px] font-semibold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep xl:text-[14px] ${
                  isActive(item.href) ? "text-ink" : "text-ink-soft hover:text-ink"
                }`}
              >
                {item.label}
                {isActive(item.href) && (
                  <span className="absolute -bottom-[2px] left-0 h-[2px] w-full rounded-full bg-marigold" />
                )}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-3 lg:flex xl:gap-4">
          {!ready ? (
            <span className="h-10 w-40" aria-hidden />
          ) : session ? (
            <>
              <Link
                href="/account"
                prefetch={false}
                aria-current={isCurrentPage("/account") ? "page" : undefined}
                className="max-w-[180px] truncate rounded-sm text-[14px] font-semibold text-ink transition hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
              >
                {session.user.firstName
                  ? `Hello, ${session.user.firstName}`
                  : session.user.email}
              </Link>
              <Link
                href="/account#bookings"
                prefetch={false}
                className="rounded-sm px-2 py-1 text-[13.5px] font-semibold text-ink-soft transition hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
              >
                My bookings
              </Link>
              <button
                type="button"
                onClick={signOut}
                disabled={signingOut}
                aria-busy={signingOut || undefined}
                className="h-10 rounded-full border border-ink/20 px-4 text-[13px] font-bold text-ink-soft transition hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep disabled:cursor-not-allowed disabled:opacity-60"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/login"
                className="rounded-sm px-2 py-1 text-[14px] font-semibold text-ink transition hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
              >
                Sign in
              </Link>
              {!registrationPaused && (
                <Link
                  href="/auth/signup"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 text-[13.5px] font-bold whitespace-nowrap text-paper transition hover:bg-marigold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep"
                >
                  Agency sign-up
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              )}
            </>
          )}
        </div>

        <button
          ref={toggleRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/20 text-ink transition hover:bg-paper-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep lg:hidden"
        >
          {open ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>

      <div
        id="mobile-menu"
        className={`border-t border-line bg-paper lg:hidden ${open ? "block" : "hidden"}`}
      >
        <nav aria-label="Mobile" className="wrap flex flex-col py-3">
          {site.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              onClick={() => setOpen(false)}
              aria-current={isCurrentPage(item.href) ? "page" : undefined}
              className="flex items-center justify-between border-b border-line-soft py-3.5 text-[16px] font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep"
            >
              <span className="inline-flex items-center gap-2">{item.label}</span>
              <ArrowRightIcon className="h-4 w-4 text-ink-mute" />
            </Link>
          ))}
          <div className="flex flex-col gap-2.5 pt-5 pb-4">
            {ready && session ? (
              <>
                <Link
                  href="/account"
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-center rounded-full bg-ink text-[14px] font-bold text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep"
                >
                  My account
                </Link>
                <Link
                  href="/account#bookings"
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-center rounded-full border border-line-strong text-[14px] font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep"
                >
                  My bookings
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  disabled={signingOut}
                  aria-busy={signingOut || undefined}
                  className="h-12 rounded-full border border-line-strong text-[14px] font-bold text-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-center rounded-full border border-line-strong text-[14px] font-bold text-ink"
                >
                  Sign in
                </Link>
                {!registrationPaused && (
                  <Link
                    href="/auth/signup"
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-bold text-paper"
                  >
                    Agency sign-up
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                )}
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
