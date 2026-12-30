"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { site } from "@/content/site";
import { clearSession } from "@/lib/session";
import { useSession } from "@/lib/use-session";

import { ArrowRightIcon, CloseIcon, MenuIcon } from "./icons";
import { Wordmark } from "./wordmark";

const soonChip =
  "rounded-full border border-line bg-paper-deep px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-ink-soft";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { session, ready } = useSession();
  const [open, setOpen] = useState(false);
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

  const signOut = () => {
    clearSession();
    setOpen(false);
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper">
      <div className="wrap flex h-[70px] items-center justify-between gap-6">
        <div className="flex items-center gap-9">
          <Wordmark />
          <nav aria-label="Primary" className="hidden items-center gap-7 lg:flex">
            {site.nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isCurrentPage(item.href) ? "page" : undefined}
                className={`relative rounded-sm py-1 text-[14px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep ${
                  isActive(item.href) ? "text-ink" : "text-ink-soft hover:text-ink"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {item.label}
                  {item.soon && <span className={soonChip}>Soon</span>}
                </span>
                {isActive(item.href) && (
                  <span className="absolute -bottom-[2px] left-0 h-[2px] w-full rounded-full bg-marigold" />
                )}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-4 lg:flex">
          {!ready ? (
            <span className="h-10 w-40" aria-hidden />
          ) : session ? (
            <>
              <Link
                href="/account"
                className="rounded-sm text-[14px] font-semibold text-ink transition hover:text-clay focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold-deep"
              >
                {session.user.firstName
                  ? `Hello, ${session.user.firstName}`
                  : session.user.email}
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="h-10 rounded-full border border-ink/20 px-4 text-[13px] font-bold text-ink-soft transition hover:border-ink hover:text-ink"
              >
                Sign out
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
              <Link
                href="/auth/signup"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 text-[13.5px] font-bold text-paper transition hover:bg-marigold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-deep"
              >
                Agency sign-up
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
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
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/20 text-ink transition hover:bg-paper-deep lg:hidden"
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
              onClick={() => setOpen(false)}
              aria-current={isCurrentPage(item.href) ? "page" : undefined}
              className="flex items-center justify-between border-b border-line-soft py-3.5 text-[16px] font-semibold text-ink"
            >
              <span className="inline-flex items-center gap-2">
                {item.label}
                {item.soon && <span className={soonChip}>Soon</span>}
              </span>
              <ArrowRightIcon className="h-4 w-4 text-ink-mute" />
            </Link>
          ))}
          <div className="flex flex-col gap-2.5 pt-5 pb-4">
            {ready && session ? (
              <>
                <Link
                  href="/account"
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-center rounded-full bg-ink text-[14px] font-bold text-paper"
                >
                  My account
                </Link>
                <button
                  type="button"
                  onClick={signOut}
                  className="h-12 rounded-full border border-line-strong text-[14px] font-bold text-ink"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-center rounded-full border border-line-strong text-[14px] font-bold text-ink"
                >
                  Sign in
                </Link>
                <Link
                  href="/auth/signup"
                  onClick={() => setOpen(false)}
                  className="flex h-12 items-center justify-center gap-2 rounded-full bg-ink text-[14px] font-bold text-paper"
                >
                  Agency sign-up
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
