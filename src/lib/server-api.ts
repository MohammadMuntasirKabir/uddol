/**
 * Server-side API origin resolution (SSR fetches and Server Components).
 *
 * Browser code can use an empty `NEXT_PUBLIC_API_BASE_URL` in production to
 * target same-origin `/api/*` routes behind the reverse proxy. Node `fetch`
 * cannot parse relative URLs, so server-side callers need an absolute origin.
 *
 * Chosen behaviour:
 *   1. `API_INTERNAL_URL` (trimmed) when set to an absolute http(s) URL.
 *      Preferred in production (e.g. `http://api:8000` in compose).
 *   2. `NEXT_PUBLIC_API_BASE_URL` (trimmed) only when it is an absolute
 *      http(s) URL. Empty or relative values (`""`, `/api`) are browser-only
 *      and unusable for SSR fetches, so they are ignored here.
 *   3. Development (`NODE_ENV !== "production"`): `http://127.0.0.1:8000`.
 *   4. Production: no implicit localhost fallback. Returns `null` when neither
 *      env var supplies an absolute origin so callers can surface a clear
 *      configuration error. Deriving the origin from request headers is
 *      intentionally not attempted: it needs proxy/header trust and the
 *      documented same-origin topology already requires `API_INTERNAL_URL`.
 *
 * Pure environment reader: no network, storage or clock access.
 */

const DEV_API_FALLBACK_ORIGIN = "http://127.0.0.1:8000";

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

function normalizeHttpOrigin(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }
  return trimTrailingSlashes(trimmed);
}

/**
 * Resolve an absolute http(s) origin (path prefixes preserved, trailing
 * slashes removed) for server-side API fetches.
 *
 * Resolution order: `API_INTERNAL_URL`, then absolute
 * `NEXT_PUBLIC_API_BASE_URL`, then the development fallback
 * `http://127.0.0.1:8000`. Returns `null` in production when no usable
 * absolute origin is configured. No side effects.
 */
export function resolveServerApiBase(): string | null {
  const internal = normalizeHttpOrigin(process.env.API_INTERNAL_URL);
  if (internal) return internal;

  const publicBase = normalizeHttpOrigin(process.env.NEXT_PUBLIC_API_BASE_URL);
  if (publicBase) return publicBase;

  if (process.env.NODE_ENV !== "production") return DEV_API_FALLBACK_ORIGIN;

  return null;
}
