/**
 * Fetch wrapper for browser and SSR API calls.
 *
 * Normalizes network/timeout/cancellation failures into an {@link ApiResult}
 * envelope, attaches the stored bearer token when available, and notifies
 * session listeners (clearing the session) on a 401 response.
 */

import { resolveServerApiBase } from "./server-api";
import { clearSession, getSession, SESSION_EXPIRED_EVENT } from "./session";
import type { Envelope } from "./types";

function normalizeApiBase(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/\/+$/, "");
}

/**
 * Browser-facing API base, evaluated once at module load.
 *
 * - A configured `NEXT_PUBLIC_API_BASE_URL` is used as-is (trimmed, no trailing
 *   slash), producing absolute URLs such as `https://api.example/api/...`.
 * - When it is empty/unset, development targets `http://localhost:8000`, while
 *   production uses `""` so requests stay same-origin (`/api/...`) behind the
 *   reverse proxy. Production CSP only allows `'self'`, so falling back to
 *   localhost there would be blocked.
 */
export const API_BASE =
  normalizeApiBase(process.env.NEXT_PUBLIC_API_BASE_URL) ||
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:8000");

function withApiBase(base: string, path: string): string {
  if (!base) return path;
  if (!path) return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

const DEFAULT_TIMEOUT_MS = 25_000;
const TIMEOUT_MESSAGE = "The server took too long to respond. Please try again.";
const NETWORK_MESSAGE = "We couldn't reach the server. Check your connection and try again.";
const UNEXPECTED_MESSAGE = "The server sent an unexpected response. Please try again.";
const CANCELLED_MESSAGE = "The request was cancelled.";

/**
 * Result of {@link apiFetch}. Extends the API {@link Envelope} with HTTP status
 * (`httpStatus`, `0` for network/timeout/cancellation), whether the failure was
 * transport-level (`networkError`), and optional `retryAfter` seconds parsed
 * from the body or `Retry-After` header.
 */
export type ApiResult<T = unknown> = Envelope<T> & {
  httpStatus: number;
  networkError: boolean;
  retryAfter?: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEnvelopeBody(value: unknown): value is Envelope {
  if (!isRecord(value)) return false;
  return typeof value.status === "boolean" && typeof value.message === "string";
}

function parseRetryAfter(res: Response, body: unknown): number | undefined {
  if (isRecord(body)) {
    const value = body.retry_after;
    if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, value);
  }
  const header = res.headers.get("Retry-After");
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const timestamp = Date.parse(header);
  if (!Number.isNaN(timestamp)) return Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
  return undefined;
}

function failureResult<T>(
  message: string,
  statusCode: number,
  networkError: boolean,
  httpStatus = 0,
): ApiResult<T> {
  return {
    status: false,
    status_code: statusCode,
    message,
    httpStatus,
    networkError,
  };
}

/**
 * Return the bearer token from the stored session, or `null` when signed out,
 * during SSR, or when storage is unreadable. Never throws.
 */
export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return getSession()?.token ?? null;
  } catch {
    return null;
  }
}

function notifySessionExpired(): void {
  try {
    clearSession();
  } catch {
    // Clearing storage is best-effort; still notify listeners below.
  }
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    } catch {
      // Ignore dispatch failures in restricted environments.
    }
  }
}

/**
 * Fetch `path` with timeout, cancellation and session-expiry handling.
 *
 * `init.timeoutMs` defaults to 25 s. Caller `init.signal` aborts are reported
 * as cancelled (`status_code: 0`), timeouts as `status_code: 504`, and transport
 * failures as `networkError: true`; none of those reject. Response bodies must
 * be JSON envelopes with boolean `status` and string `message`; any other body
 * yields a neutral failure result (`networkError: false`). Adds `Accept:
 * application/json`, a JSON `Content-Type` when a body is set, and the stored
 * `Authorization: Bearer` header unless the caller supplies one. Non-GET
 * requests use `cache: "no-store"`. In the browser (or dev SSR) `API_BASE` is
 * used; production SSR resolves an absolute origin via
 * {@link resolveServerApiBase}. A 401 (HTTP status or envelope `status_code`)
 * clears the session and dispatches `uddol:session-expired` once per request.
 */
export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<ApiResult<T>> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers, signal, ...rest } = init;
  const controller = new AbortController();

  const method = (rest.method ?? "GET").toUpperCase();
  const requestHeaders = new Headers();
  requestHeaders.set("Accept", "application/json");
  if (rest.body) requestHeaders.set("Content-Type", "application/json");
  if (headers) {
    new Headers(headers).forEach((value, key) => requestHeaders.set(key, value));
  }
  const storedToken = getStoredToken();
  if (storedToken && !requestHeaders.has("authorization")) {
    requestHeaders.set("Authorization", `Bearer ${storedToken}`);
  }

  const requestInit: RequestInit = {
    ...rest,
    signal: controller.signal,
    headers: requestHeaders,
  };
  if (method !== "GET") requestInit.cache = "no-store";

  // On the server, an empty production API_BASE (relative `/api/...`) is not a
  // valid fetch URL. Prefer the absolute server-side origin there; in the
  // browser API_BASE is authoritative (relative same-origin URLs work).
  const base =
    typeof window === "undefined" ? (resolveServerApiBase() ?? API_BASE) : API_BASE;

  // Start the timeout/abort wiring only after request setup succeeds so an
  // invalid header value cannot leave a pending timer or abort listener behind.
  let timedOut = false;
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(withApiBase(base, path), requestInit);
    let expiredNotified = false;
    const handleUnauthorized = (statusCode: number) => {
      if (statusCode === 401 && storedToken && !expiredNotified) {
        expiredNotified = true;
        notifySessionExpired();
      }
    };
    handleUnauthorized(res.status);

    let body: unknown = null;
    try {
      body = await res.json();
    } catch (error) {
      if (timedOut || signal?.aborted) throw error;
      body = null;
    }

    const retryAfter = parseRetryAfter(res, body);
    if (isEnvelopeBody(body)) {
      const record = body as Record<string, unknown>;
      if (typeof record.status_code === "number") handleUnauthorized(record.status_code);
      // The envelope guard only validates the common fields; the caller's
      // generic T describes `data` (untrusted at runtime, validated by callers).
      const result: ApiResult<T> = {
        ...(body as Envelope<T>),
        status_code: typeof record.status_code === "number" ? record.status_code : res.status,
        httpStatus: res.status,
        networkError: false,
      };
      if (retryAfter !== undefined) result.retryAfter = retryAfter;
      return result;
    }

    const result = failureResult<T>(
      UNEXPECTED_MESSAGE,
      res.status,
      false,
      res.status,
    );
    if (retryAfter !== undefined) result.retryAfter = retryAfter;
    return result;
  } catch (error) {
    if (timedOut) {
      if (process.env.NODE_ENV !== "production") {
        console.error(`[api] ${method} ${path} timed out`, error);
      }
      return failureResult<T>(TIMEOUT_MESSAGE, 504, true);
    }
    if (signal?.aborted) {
      return failureResult<T>(CANCELLED_MESSAGE, 0, false);
    }
    if (process.env.NODE_ENV !== "production") {
      console.error(`[api] ${method} ${path} failed`, error);
    }
    return failureResult<T>(NETWORK_MESSAGE, 0, true);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Send a JSON `POST` via {@link apiFetch}. The payload is serialized with
 * `JSON.stringify`; network/timeout failures resolve as failure results.
 */
export function postJson<T = unknown>(path: string, payload: unknown): Promise<ApiResult<T>> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(payload) });
}

/**
 * Send a JSON `PUT` via {@link apiFetch}. The payload is serialized with
 * `JSON.stringify`; network/timeout failures resolve as failure results.
 */
export function putJson<T = unknown>(path: string, payload: unknown): Promise<ApiResult<T>> {
  return apiFetch<T>(path, { method: "PUT", body: JSON.stringify(payload) });
}

/**
 * Send a JSON `PATCH` via {@link apiFetch}. The payload is serialized with
 * `JSON.stringify`; network/timeout failures resolve as failure results.
 */
export function patchJson<T = unknown>(path: string, payload: unknown): Promise<ApiResult<T>> {
  return apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(payload) });
}

/**
 * Send a `DELETE` via {@link apiFetch}, optionally with a JSON body serialized
 * with `JSON.stringify` when `payload` is not `undefined`.
 */
export function deleteJson<T = unknown>(path: string, payload?: unknown): Promise<ApiResult<T>> {
  const init: RequestInit = { method: "DELETE" };
  if (payload !== undefined) init.body = JSON.stringify(payload);
  return apiFetch<T>(path, init);
}
