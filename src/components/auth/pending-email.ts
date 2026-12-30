"use client";

import { useSyncExternalStore } from "react";

const PENDING_KEY = "uddol.signup.pending";
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedEmail: string | null = null;

export function readPendingEmail(): string | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedEmail;
  cachedRaw = raw;
  cachedEmail = null;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && typeof (parsed as { email?: unknown }).email === "string") {
        cachedEmail = (parsed as { email: string }).email.trim() || null;
      }
    } catch {
      cachedEmail = null;
    }
  }
  return cachedEmail;
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function writePendingEmail(email: string): void {
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ email }));
  } catch {
    // Storage may be unavailable; verification still works in memory.
  }
  cachedRaw = undefined;
  emit();
}

export function clearPendingEmail(): void {
  try {
    window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear.
  }
  cachedRaw = undefined;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function usePendingEmail(): string | null {
  return useSyncExternalStore(subscribe, readPendingEmail, () => null);
}
