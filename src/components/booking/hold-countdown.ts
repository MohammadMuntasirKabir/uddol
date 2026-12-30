"use client";

import { useEffect, useState } from "react";

export function parseExpiryMillis(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return value < 1e12 ? Math.round(value * 1000) : value;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric)) return null;
    return numeric < 1e12 ? numeric * 1000 : numeric;
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatHoldTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function spokenTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const parts: string[] = [];
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} ${seconds === 1 ? "second" : "seconds"}`);
  return parts.join(" ");
}

export function useHoldCountdown(expiresAt?: string | null): {
  remainingMs: number | null;
  expired: boolean;
  label: string;
  ariaLabel: string;
} {
  const target = parseExpiryMillis(expiresAt);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (target === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [target]);

  if (target === null) {
    return { remainingMs: null, expired: false, label: "", ariaLabel: "" };
  }
  const remainingMs = Math.max(0, target - now);
  const expired = remainingMs <= 0;
  return {
    remainingMs,
    expired,
    label: expired ? "Hold expired" : `Hold expires in ${formatHoldTime(remainingMs)}`,
    ariaLabel: expired ? "Fare hold expired" : `Time left in fare hold: ${spokenTime(remainingMs)}`,
  };
}
