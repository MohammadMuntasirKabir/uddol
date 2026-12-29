import type { AuthUser } from "./types";

export type Session = { token: string; user: AuthUser };

const KEY = "uddol.session";
const EVENT = "uddol:session";

let cachedRaw: string | null | undefined;
let cachedSession: Session | null = null;

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (raw === cachedRaw) return cachedSession;
  cachedRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as Session) : null;
    cachedSession = parsed && parsed.token && parsed.user ? parsed : null;
  } catch {
    cachedSession = null;
  }
  return cachedSession;
}

export function setSession(session: Session): void {
  window.localStorage.setItem(KEY, JSON.stringify(session));
  cachedRaw = undefined;
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession(): void {
  window.localStorage.removeItem(KEY);
  cachedRaw = undefined;
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeSession(callback: () => void): () => void {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
