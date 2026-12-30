"use client";

import { useEffect, useState } from "react";

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function dhakaClock(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

/**
 * Shows the server-issued quote expiry for the current search session.
 * No timer is invented: when `expiresAt` is missing or unreadable, nothing renders.
 */
export function HoldExpiry({
  expiresAt,
  className = "",
}: {
  expiresAt: string | null | undefined;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  if (!expiresAt) return null;
  const expiry = Date.parse(expiresAt);
  if (!Number.isFinite(expiry)) return null;

  if (now === null) {
    return <span className={className}>Quote valid until {dhakaClock(expiresAt)} (Dhaka)</span>;
  }

  if (expiry - now <= 0) {
    return (
      <span role="status" className={className}>
        Fare quote expired — edit your search to refresh prices.
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 tabular-nums ${className}`}>
      Fare quote valid for <span className="font-bold text-ink">{formatRemaining(expiry - now)}</span>
    </span>
  );
}
