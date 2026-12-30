/**
 * Browser session store backed by `localStorage` (persistent) and
 * `sessionStorage` (tab-only), plus shape/size validation and expiry helpers.
 *
 * All exported functions are SSR-safe (no-op/null when `window` is undefined)
 * and swallow storage access failures. Module import registers one
 * `uddol:session-expired` window listener when running in the browser so a 401
 * handled by `api.ts` is remembered as an expiry for the account page.
 */

import type { AuthUser } from "./types";

/**
 * Stored authentication session. `expiresAt` accepts an ISO timestamp, epoch
 * seconds, or epoch milliseconds; omitted means no client-side expiry.
 */
export type Session = {
  token: string;
  user: AuthUser;
  expiresAt?: string | number;
  refreshToken?: string;
};

/** Custom window event fired after a 401 clears a session (see `api.ts`). */
export const SESSION_EXPIRED_EVENT = "uddol:session-expired";

const KEY = "uddol.session.v1";
// Unversioned pre-v1 entries are intentionally not read; they are only removed
// on write/clear so stale legacy sessions cannot resurrect.
const LEGACY_KEY = "uddol.session";
const ENDED_KEY = "uddol.session.ended";
const EVENT = "uddol:session";
const ENDED_EVENT = "uddol:session-ended";
const MAX_TOKEN_LENGTH = 8192;
const MAX_EMAIL_LENGTH = 254;
const MAX_NAME_LENGTH = 200;

let cachedKey: string | undefined;
let cachedSession: Session | null = null;
let sessionEnded = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readName(value: unknown): string | null | undefined {
  // undefined/null mean "absent"; null means "present but invalid".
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
  if (value.accountType === "agency" || value.accountType === "individual") {
    user.accountType = value.accountType;
  }
  if (typeof value.emailVerified === "boolean") {
    user.emailVerified = value.emailVerified;
  }
  return user;
}

/**
 * Parse an expiry value into UTC epoch milliseconds. Accepts ISO/date strings,
 * numeric strings, and epoch numbers (values below 1e12 are treated as
 * seconds, otherwise milliseconds). Returns `null` when unparseable.
 */
function parseExpiresAt(value: unknown): number | null {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return value < 1e12 ? value * 1000 : value;
  }
  if (typeof value === "string") {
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
  return null;
}

/**
 * True when a session is expired relative to `now` (epoch milliseconds,
 * defaults to `Date.now()`). A missing expiry is treated as non-expiring; an
 * unparseable expiry is treated as expired (fail-closed).
 */
export function isSessionExpired(
  session: Pick<Session, "expiresAt">,
  now: number = Date.now(),
): boolean {
  const raw = session.expiresAt;
  if (raw === undefined || raw === null) return false;
  const expiresAt = parseExpiresAt(raw);
  if (expiresAt === null) return true;
  return expiresAt <= now;
}

function sanitizeSession(value: unknown): Session | null {
  if (!isRecord(value)) return null;
  const token = value.token;
  if (typeof token !== "string" || !token.trim() || token.length > MAX_TOKEN_LENGTH) return null;
  const user = sanitizeUser(value.user);
  if (!user) return null;

  const session: Session = { token, user };
  const rawExpiresAt = value.expiresAt ?? value.expires_at;
  if (rawExpiresAt !== undefined && rawExpiresAt !== null) {
    if (parseExpiresAt(rawExpiresAt) === null) return null;
    if (typeof rawExpiresAt !== "string" && typeof rawExpiresAt !== "number") return null;
    session.expiresAt = rawExpiresAt;
  }
  const rawRefreshToken = value.refreshToken ?? value.refresh_token;
  if (rawRefreshToken !== undefined && rawRefreshToken !== null) {
    if (
      typeof rawRefreshToken !== "string" ||
      rawRefreshToken.length > MAX_TOKEN_LENGTH
    ) {
      return null;
    }
    if (rawRefreshToken.trim()) session.refreshToken = rawRefreshToken;
  }
  return session;
}

/**
 * Pure runtime type guard: `value` passes shape/size validation (including
 * `user.email` and optional profile fields) and is not expired at `Date.now()`.
 */
export function isValidSession(value: unknown): value is Session {
  const session = sanitizeSession(value);
  return session !== null && !isSessionExpired(session);
}

function getStorage(kind: "local" | "session"): Storage | null {
  if (typeof window === "undefined") return null;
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

function readEndedFlag(): boolean {
  const storage = getStorage("session");
  if (!storage) return false;
  try {
    return storage.getItem(ENDED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeEndedFlag(value: boolean): void {
  const storage = getStorage("session");
  if (!storage) return;
  try {
    if (value) storage.setItem(ENDED_KEY, "1");
    else storage.removeItem(ENDED_KEY);
  } catch {
    // Best-effort only; the in-memory flag still tracks this tab.
  }
}

function dispatchWindowEvent(name: string): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(name));
  } catch {
    // Ignore dispatch failures in restricted environments.
  }
}

function markSessionEnded(notify: boolean): void {
  if (typeof window === "undefined") return;
  const changed = !sessionEnded && !readEndedFlag();
  sessionEnded = true;
  writeEndedFlag(true);
  if (notify && changed) dispatchWindowEvent(ENDED_EVENT);
}

function clearEndedFlag(): void {
  sessionEnded = false;
  writeEndedFlag(false);
}

/**
 * True when an expired/invalid stored session was observed or a 401 cleared
 * the session (persisted in tab `sessionStorage` so a same-tab reload can show
 * the expiry explanation). Returns `false` during SSR.
 */
export function hasEndedSession(): boolean {
  if (typeof window === "undefined") return false;
  return sessionEnded || readEndedFlag();
}

/**
 * Subscribe to `uddol:session-ended` notifications (dispatched when a session
 * expiry is first noticed). Returns an unsubscribe function; no-op during SSR.
 */
export function subscribeSessionEnded(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(ENDED_EVENT, callback);
  return () => window.removeEventListener(ENDED_EVENT, callback);
}

/**
 * Read the current session, preferring `localStorage` over `sessionStorage`.
 *
 * Validates and sanitizes the stored JSON, removes corrupt/expired entries from
 * storage, and updates the in-memory cache. The returned object identity is
 * stable while the raw stored values are unchanged (suitable for
 * `useSyncExternalStore`); expired cached sessions are cleared and flagged as
 * ended. If one store holds an invalid copy but the other holds a valid
 * session, the invalid copy is removed without marking the session as ended.
 * Returns `null` during SSR or when no valid session exists.
 *
 * Side effects: may remove session keys and write the ended-session flag.
 */
export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const local = getStorage("local");
  const sessionStore = getStorage("session");
  let localRaw = local ? readRaw(local) : null;
  let sessionRaw = sessionStore ? readRaw(sessionStore) : null;

  const initialKey = `${localRaw ?? ""}\u0000${sessionRaw ?? ""}`;
  if (initialKey === cachedKey) {
    if (!cachedSession || !isSessionExpired(cachedSession)) return cachedSession;
    // The cached session expired since it was read; clear storage and cache.
    markSessionEnded(false);
    if (local) removeKeys(local);
    if (sessionStore) removeKeys(sessionStore);
    cachedKey = undefined;
    cachedSession = null;
    return null;
  }

  let session: Session | null = null;
  let sawInvalidSession = false;
  if (localRaw !== null) {
    session = parseSession(localRaw);
    if (!session || isSessionExpired(session)) {
      session = null;
      sawInvalidSession = true;
      if (local) {
        removeKeys(local);
        localRaw = null;
      }
    }
  }
  if (!session && sessionRaw !== null) {
    session = parseSession(sessionRaw);
    if (!session || isSessionExpired(session)) {
      session = null;
      sawInvalidSession = true;
      if (sessionStore) {
        removeKeys(sessionStore);
        sessionRaw = null;
      }
    }
  }
  // Only flag the session as ended when no valid fallback session survived;
  // an expired/corrupt copy alongside a valid one is a storage artifact, not an
  // expired login.
  if (!session && sawInvalidSession) markSessionEnded(false);

  cachedKey = `${localRaw ?? ""}\u0000${sessionRaw ?? ""}`;
  cachedSession = session;
  return session;
}

/**
 * Validate and persist a session to `localStorage` when `opts.persist` is true
 * (the default) or `sessionStorage` when false. Removes the same key and the
 * legacy unversioned key from the other storage, clears the ended-session flag,
 * invalidates the cache, and dispatches `uddol:session` on success.
 *
 * No-op during SSR, when validation fails, or when storage is unavailable/
 * unwritable. Does not throw.
 */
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
  clearEndedFlag();
  dispatchWindowEvent(EVENT);
}

/**
 * Remove all session keys (current and legacy) from both `localStorage` and
 * `sessionStorage`, clear cache/ended flags, and dispatch `uddol:session`.
 * No-op during SSR; storage failures are swallowed.
 */
export function clearSession(): void {
  if (typeof window === "undefined") return;
  for (const kind of ["local", "session"] as const) {
    const storage = getStorage(kind);
    if (storage) removeKeys(storage);
  }
  cachedKey = undefined;
  cachedSession = null;
  clearEndedFlag();
  dispatchWindowEvent(EVENT);
}

/**
 * Merge updated profile fields into the stored session user so consumers such as the
 * header greet the account holder immediately, without touching the token or expiry.
 * Writes back to whichever storage currently holds the session (local or tab-only),
 * invalidates the cache, and dispatches `uddol:session`. Returns the updated session,
 * or `null` during SSR, when signed out, when the patched user is invalid, or when
 * storage cannot be written.
 */
export function updateSessionUser(patch: Partial<AuthUser>): Session | null {
  if (typeof window === "undefined") return null;
  const current = getSession();
  if (!current) return null;
  const mergedInput: Record<string, unknown> = { ...current.user };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) mergedInput[key] = value;
  }
  const user = sanitizeUser(mergedInput);
  if (!user) return null;
  const next: Session = { ...current, user };

  const local = getStorage("local");
  const sessionStore = getStorage("session");
  const target =
    local && readRaw(local) !== null
      ? local
      : sessionStore && readRaw(sessionStore) !== null
        ? sessionStore
        : null;
  if (!target) return null;
  try {
    target.setItem(KEY, JSON.stringify(next));
  } catch {
    return null;
  }
  cachedKey = undefined;
  cachedSession = null;
  dispatchWindowEvent(EVENT);
  return next;
}

/**
 * Subscribe to session changes: same-tab `uddol:session` events and cross-tab
 * `storage` events touching the session key (or a full storage clear).
 * Returns an unsubscribe function; no-op during SSR.
 */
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

// api.ts clears the session and then announces a 401 with `uddol:session-expired`.
// Remember that this was an expiry (not an explicit sign-out) so the account page can
// explain what happened, including after a same-tab reload.
if (typeof window !== "undefined") {
  window.addEventListener(SESSION_EXPIRED_EVENT, () => markSessionEnded(true));
}
