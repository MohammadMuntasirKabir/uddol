export const DEFAULT_NEXT_PATH = "/account";

const MAX_LENGTH = 512;
const SENTINEL_ORIGIN = "https://uddol.invalid";
const CONTROL_OR_BACKSLASH_RE = /[\u0000-\u001f\u007f\\]/;

function firstParam(value: string | string[] | null | undefined): string | undefined {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return typeof value === "string" ? value : undefined;
}

export { firstParam };

/**
 * Only same-origin relative paths are accepted as post-sign-in destinations.
 * Anything else (absolute URLs, protocol-relative, encoded trickery, auth pages
 * that would loop) falls back to the account page.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_NEXT_PATH;
  const value = raw.trim();
  if (!value || value.length > MAX_LENGTH) return DEFAULT_NEXT_PATH;
  if (!value.startsWith("/") || value.startsWith("//")) return DEFAULT_NEXT_PATH;
  if (CONTROL_OR_BACKSLASH_RE.test(value)) return DEFAULT_NEXT_PATH;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return DEFAULT_NEXT_PATH;
  try {
    const url = new URL(value, SENTINEL_ORIGIN);
    if (url.origin !== SENTINEL_ORIGIN) return DEFAULT_NEXT_PATH;
    if (url.pathname === "/auth" || url.pathname.startsWith("/auth/")) return DEFAULT_NEXT_PATH;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_NEXT_PATH;
  }
}

/** Returns the sanitized next path only when the caller supplied one. */
export function optionalNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const safe = safeNextPath(raw);
  return safe === DEFAULT_NEXT_PATH && raw.trim() !== DEFAULT_NEXT_PATH ? null : safe;
}

export function withNext(href: string, next: string | null | undefined): string {
  const safe = optionalNextPath(next);
  if (!safe) return href;
  const separator = href.includes("?") ? "&" : "?";
  return `${href}${separator}next=${encodeURIComponent(safe)}`;
}
