"use client";

// Hard navigations on purpose: global-error renders after the root layout has
// failed, so next/link's router cannot be trusted to remount the app.
/* eslint-disable @next/next/no-html-link-for-pages */

import { useEffect, useRef } from "react";

const helpfulLinks = [
  {
    href: "/#search-ticket",
    label: "Search flights",
    detail: "Sample fares from Dhaka and Chattogram.",
  },
  {
    href: "/faq",
    label: "Help & FAQ",
    detail: "Plain answers about search, accounts and refunds.",
  },
  {
    href: "/contact",
    label: "Contact us",
    detail: "Reach the desk in Dhaka on working days.",
  },
];

const footerLinks = [
  { href: "/", label: "Home" },
  { href: "/offers", label: "Offers" },
  { href: "/faq", label: "Help & FAQ" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

const css = `
  .gx-page {
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    overflow: hidden;
    background-color: #f6f0e4;
  }
  .gx-glow {
    position: absolute;
    top: -6rem;
    right: -6rem;
    width: 26rem;
    height: 26rem;
    border-radius: 999px;
    background: radial-gradient(circle at center, #f7d9a8, transparent 68%);
    pointer-events: none;
  }
  .gx-wrap {
    position: relative;
    width: 100%;
    max-width: 78rem;
    margin: 0 auto;
    padding-left: 1.25rem;
    padding-right: 1.25rem;
  }
  @media (min-width: 48rem) {
    .gx-wrap { padding-left: 2rem; padding-right: 2rem; }
  }
  .gx-skip {
    position: fixed;
    top: 12px;
    left: 12px;
    z-index: 50;
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    padding: 0 20px;
    border-radius: 999px;
    background-color: #142019;
    color: #f6f0e4;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
    transform: translateY(-200%);
  }
  .gx-skip:focus { transform: none; }
  .gx-header {
    display: flex;
    height: 70px;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .gx-brand {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
    color: #142019;
    font-family: Georgia, "Times New Roman", serif;
    font-size: 30px;
    line-height: 1;
    letter-spacing: -0.01em;
    text-decoration: none;
    border-radius: 2px;
  }
  .gx-brand-dot { color: #e8922e; }
  .gx-brand:focus-visible,
  .gx-link:focus-visible,
  .gx-skip:focus-visible {
    outline: 2px solid #9c5a12;
    outline-offset: 3px;
  }
  .gx-header-link {
    display: inline-flex;
    min-height: 44px;
    align-items: center;
    font-size: 13px;
    font-weight: 700;
    border-radius: 2px;
  }
  .gx-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding-top: 3rem;
    padding-bottom: 3rem;
    outline: none;
  }
  .gx-eyebrow {
    margin: 0;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #a64624;
  }
  .gx-h1 {
    margin: 12px 0 0;
    max-width: 42rem;
    font-family: Georgia, "Times New Roman", serif;
    font-weight: 400;
    font-size: clamp(2.4rem, 5vw, 3.8rem);
    line-height: 1.02;
    letter-spacing: -0.01em;
    text-wrap: balance;
    outline: none;
  }
  .gx-lead {
    margin: 16px 0 0;
    max-width: 34rem;
    font-size: 15px;
    line-height: 1.6;
    color: #47544c;
    text-wrap: pretty;
  }
  .gx-actions {
    margin-top: 2rem;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .gx-btn {
    display: inline-flex;
    min-height: 48px;
    align-items: center;
    justify-content: center;
    padding: 8px 24px;
    border-radius: 12px;
    font-family: inherit;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }
  .gx-btn-primary {
    border: 0;
    background-color: #142019;
    color: #f6f0e4;
  }
  .gx-btn-primary:hover {
    background-color: #e8922e;
    color: #142019;
  }
  .gx-btn-secondary {
    border: 1px solid #8c7b65;
    background-color: transparent;
    color: #142019;
  }
  .gx-btn-secondary:hover {
    border-color: #142019;
    background-color: #ece1cc;
  }
  .gx-btn:focus-visible {
    outline: 2px solid #9c5a12;
    outline-offset: 2px;
  }
  .gx-links {
    margin-top: 2.5rem;
    display: grid;
    gap: 1px;
    overflow: hidden;
    border: 1px solid #cfc1a8;
    border-radius: 16px;
    background-color: #cfc1a8;
  }
  @media (min-width: 40rem) {
    .gx-links { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  .gx-link-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 20px;
    background-color: #fbf7ee;
    color: #142019;
    text-decoration: none;
  }
  .gx-link-card:hover { background-color: #ece1cc; }
  .gx-link-card:focus-visible {
    outline: 2px solid #9c5a12;
    outline-offset: -2px;
  }
  .gx-link-label {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #a64624;
  }
  .gx-link-detail {
    font-size: 13.5px;
    line-height: 1.6;
    color: #47544c;
  }
  .gx-footer {
    border-top: 1px solid #cfc1a8;
    background-color: #fbf7ee;
  }
  .gx-footer-inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 20px;
    padding-bottom: 20px;
    font-size: 12.5px;
    color: #47544c;
  }
  .gx-footer-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 20px;
  }
  .gx-link {
    display: inline-flex;
    min-height: 24px;
    align-items: center;
    color: #47544c;
    text-decoration: none;
    border-radius: 2px;
  }
  .gx-link:hover {
    color: #142019;
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  @media (prefers-reduced-motion: reduce) {
    .gx-btn { transition: none; }
  }
`;

const bodyStyle = {
  margin: 0,
  minHeight: "100vh",
  backgroundColor: "#f6f0e4",
  color: "#142019",
  fontFamily: 'Manrope, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  fontSize: "16px",
  lineHeight: 1.5,
  WebkitTextSizeAdjust: "100%",
} as const;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#f6f0e4" />
        <meta name="robots" content="noindex, nofollow" />
        <title>Something went wrong · Uddol</title>
        <style>{css}</style>
      </head>
      <body style={bodyStyle}>
        <div className="gx-page">
          <div aria-hidden className="gx-glow" />

          <a href="#main" className="gx-skip">
            Skip to main content
          </a>

          <header className="gx-wrap gx-header">
            <a href="/" aria-label="Uddol — home" className="gx-brand">
              uddol<span className="gx-brand-dot">.</span>
            </a>
            <a href="/faq" className="gx-link gx-header-link">
              Help &amp; FAQ
            </a>
          </header>

          <main id="main" tabIndex={-1} className="gx-wrap gx-main">
            <p className="gx-eyebrow">Something went wrong</p>
            <h1 ref={headingRef} tabIndex={-1} className="gx-h1">
              Uddol couldn&apos;t load this page.
            </h1>
            <p className="gx-lead">
              The app ran into a problem it couldn&apos;t recover from. Try again; if it
              keeps happening, come back in a little while.
            </p>

            <div className="gx-actions">
              <button type="button" onClick={reset} className="gx-btn gx-btn-primary">
                Try again
              </button>
              <a href="/" className="gx-btn gx-btn-secondary">
                Back to home
              </a>
            </div>

            <nav aria-label="Helpful links" className="gx-links">
              {helpfulLinks.map((link) => (
                <a key={link.href} href={link.href} className="gx-link-card">
                  <span className="gx-link-label">{link.label}</span>
                  <span className="gx-link-detail">{link.detail}</span>
                </a>
              ))}
            </nav>
          </main>

          <footer className="gx-footer">
            <div className="gx-wrap gx-footer-inner">
              <p style={{ margin: 0 }}>
                © {new Date().getFullYear()} Uddol. All rights reserved.
              </p>
              <nav aria-label="Footer">
                <div className="gx-footer-nav">
                  {footerLinks.map((link) => (
                    <a key={link.href} href={link.href} className="gx-link">
                      {link.label}
                    </a>
                  ))}
                </div>
              </nav>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
