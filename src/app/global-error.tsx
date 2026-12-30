"use client";

import Link from "next/link";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "32px",
          background: "#f6f0e4",
          color: "#142019",
          fontFamily: "Manrope, ui-sans-serif, system-ui, sans-serif",
        }}
      >
        <main style={{ width: "100%", maxWidth: "34rem", margin: "0 auto" }}>
          <p
            style={{
              margin: 0,
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#b04e2a",
            }}
          >
            Something went wrong
          </p>
          <h1
            style={{
              margin: "12px 0 0",
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontWeight: 400,
              fontSize: "clamp(2.2rem, 6vw, 3.2rem)",
              lineHeight: 1.05,
            }}
          >
            Uddol couldn&apos;t load this page.
          </h1>
          <p style={{ margin: "16px 0 0", fontSize: "15px", lineHeight: 1.6, color: "#47544c" }}>
            The app ran into a problem it couldn&apos;t recover from. Try again; if it keeps
            happening, come back in a little while.
          </p>
          <div style={{ marginTop: "28px", display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <button
              type="button"
              onClick={reset}
              style={{
                height: "48px",
                padding: "0 24px",
                borderRadius: "999px",
                border: 0,
                background: "#142019",
                color: "#f6f0e4",
                fontSize: "14px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                height: "48px",
                alignItems: "center",
                padding: "0 24px",
                borderRadius: "999px",
                border: "1px solid rgba(20, 32, 25, 0.25)",
                color: "#142019",
                fontSize: "14px",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              Back to home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
