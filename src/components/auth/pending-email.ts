"use client";

import { useSyncExternalStore } from "react";

const PENDING_KEY = "uddol.signup.pending";
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedPending: PendingSignup | null = null;

export type PendingSignup = {
  email: string;
  accountType?: "agency" | "individual";
};

function parsePending(raw: string | null): PendingSignup | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as { email?: unknown; accountType?: unknown };
    if (typeof record.email !== "string") return null;
    const email = record.email.trim();
    if (!email) return null;
    const pending: PendingSignup = { email };
    if (record.accountType === "agency" || record.accountType === "individual") {
      pending.accountType = record.accountType;
    }
    return pending;
  } catch {
    return null;
  }
}

function readPending(): PendingSignup | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedPending;
  cachedRaw = raw;
  cachedPending = parsePending(raw);
  return cachedPending;
}

export function readPendingSignup(): PendingSignup | null {
  return readPending();
}

export function readPendingEmail(): string | null {
  return readPending()?.email ?? null;
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function writePendingEmail(email: string, accountType?: "agency" | "individual"): void {
  try {
    const payload: PendingSignup = accountType ? { email, accountType } : { email };
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(payload));
  } catch {
    // Storage may be unavailable; verification still works in memory.
  }
  cachedRaw = undefined;
  cachedPending = null;
  emit();
}

export function clearPendingEmail(): void {
  try {
    window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear.
  }
  cachedRaw = undefined;
  cachedPending = null;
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

const serverPending = () => null;

export function usePendingSignup(): PendingSignup | null {
  return useSyncExternalStore(subscribe, readPending, serverPending);
}

export function usePendingEmail(): string | null {
  return useSyncExternalStore(subscribe, readPendingEmail, serverPending) ?? null;
}
