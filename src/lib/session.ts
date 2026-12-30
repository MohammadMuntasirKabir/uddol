import type { AuthUser } from "./types";

export type Session = { token: string; user: AuthUser };

const KEY = "uddol.session.v1";
const LEGACY_KEY = "uddol.session";
const EVENT = "uddol:session";
const MAX_TOKEN_LENGTH = 8192;
const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 200;

let cachedKey: string | undefined;
let cachedSession: Session | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readName(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string" || value.length > MAX_NAME_LENGTH) return null;
  return value;
}

function sanitizeUser(value: unknown): AuthUser | null {
  if (!isRecord(value)) return null;
  const email = value.email;
  if (typeof email !== "string") return null;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > MAX_EMAIL_LENGTH) return null;

  const fields = {
    title: readName(value.title),
    firstName: readName(value.firstName),
    lastName: readName(value.lastName),
    companyName: readName(value.companyName),
  };
  if (Object.values(fields).some((field) => field === null)) return null;

  const user: AuthUser = { email: trimmed };
  if (typeof fields.title === "string" && fields.title) user.title = fields.title;
  if (typeof fields.firstName === "string" && fields.firstName) user.firstName = fields.firstName;
  if (typeof fields.lastName === "string" && fields.lastName) user.lastName = fields.lastName;
  if (typeof fields.companyName === "string" && fields.companyName) {
    user.companyName = fields.companyName;
  }
  return user;
}

function sanitizeSession(value: unknown): Session | null {
  if (!isRecord(value)) return null;
  const token = value.token;
  if (typeof token !== "string" || !token.trim() || token.length > MAX_TOKEN_LENGTH) return null;
  const user = sanitizeUser(value.user);
  if (!user) return null;
  return { token, user };
}

export function isValidSession(value: unknown): value is Session {
  return sanitizeSession(value) !== null;
}

function getStorage(kind: "local" | "session"): Storage | null {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function readRaw(storage: Storage): string | null {
  try {
    return storage.getItem(KEY);
  } catch {
    return null;
  }
}

function removeKeys(storage: Storage): void {
  try {
    storage.removeItem(KEY);
    storage.removeItem(LEGACY_KEY);
  } catch {
    // Storage can be unavailable or read-only; the in-memory state is cleared regardless.
  }
}

function parseSession(raw: string): Session | null {
  try {
    return sanitizeSession(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const local = getStorage("local");
  const sessionStore = getStorage("session");
  let localRaw = local ? readRaw(local) : null;
  let sessionRaw = sessionStore ? readRaw(sessionStore) : null;

  const initialKey = `${localRaw ?? ""}\u0000${sessionRaw ?? ""}`;
  if (initialKey === cachedKey) return cachedSession;

  let session: Session | null = null;
  if (localRaw !== null) {
    session = parseSession(localRaw);
    if (!session && local) {
      removeKeys(local);
      localRaw = null;
    }
  }
  if (!session && sessionRaw !== null) {
    session = parseSession(sessionRaw);
    if (!session && sessionStore) {
      removeKeys(sessionStore);
      sessionRaw = null;
    }
  }

  cachedKey = `${localRaw ?? ""}\u0000${sessionRaw ?? ""}`;
  cachedSession = session;
  return session;
}

export function setSession(session: Session, opts?: { persist?: boolean }): void {
  if (typeof window === "undefined") return;
  const clean = sanitizeSession(session);
  if (!clean) return;
  const persist = opts?.persist ?? true;
  const target = getStorage(persist ? "local" : "session");
  if (!target) return;
  try {
    target.setItem(KEY, JSON.stringify(clean));
  } catch {
    return;
  }
  const other = getStorage(persist ? "session" : "local");
  try {
    other?.removeItem(KEY);
    target.removeItem(LEGACY_KEY);
    other?.removeItem(LEGACY_KEY);
  } catch {
    // Removing the stale copy is best-effort; the new session is already stored.
  }
  cachedKey = undefined;
  cachedSession = null;
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  for (const kind of ["local", "session"] as const) {
    const storage = getStorage(kind);
    if (storage) removeKeys(storage);
  }
  cachedKey = undefined;
  cachedSession = null;
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeSession(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}
