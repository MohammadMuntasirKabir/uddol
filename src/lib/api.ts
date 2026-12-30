import type { Envelope } from "./types";

export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

const DEFAULT_TIMEOUT_MS = 25_000;
const TIMEOUT_MESSAGE = "The server took too long to respond. Please try again.";
const NETWORK_MESSAGE = "We couldn't reach the server. Check your connection and try again.";
const UNEXPECTED_MESSAGE = "The server sent an unexpected response. Please try again.";
const CANCELLED_MESSAGE = "The request was cancelled.";

export type ApiResult<T = unknown> = Envelope<T> & {
  httpStatus: number;
  networkError: boolean;
  retryAfter?: number;
};

function isEnvelopeBody(value: unknown): value is Envelope {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return typeof record.status === "boolean" && typeof record.message === "string";
}

function parseRetryAfter(res: Response, body: unknown): number | undefined {
  if (typeof body === "object" && body !== null && !Array.isArray(body)) {
    const value = (body as Record<string, unknown>).retry_after;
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

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<ApiResult<T>> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers, signal, ...rest } = init;
  const controller = new AbortController();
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

  const method = (rest.method ?? "GET").toUpperCase();
  const requestInit: RequestInit = {
    ...rest,
    signal: controller.signal,
    headers: {
      Accept: "application/json",
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(headers ?? {}),
    },
  };
  if (method !== "GET") requestInit.cache = "no-store";

  try {
    const res = await fetch(`${API_BASE}${path}`, requestInit);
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
      const result: ApiResult<T> = {
        ...(body as Envelope<T>),
        status_code: typeof record.status_code === "number" ? record.status_code : res.status,
        httpStatus: res.status,
        networkError: false,
      };
      if (retryAfter !== undefined) result.retryAfter = retryAfter;
      return result;
    }

    const result: ApiResult<T> = {
      status: false,
      status_code: res.status,
      message: UNEXPECTED_MESSAGE,
      httpStatus: res.status,
      networkError: false,
    };
    if (retryAfter !== undefined) result.retryAfter = retryAfter;
    return result;
  } catch (error) {
    if (timedOut) {
      if (process.env.NODE_ENV !== "production") {
        console.error(`[api] ${method} ${path} timed out`, error);
      }
      return {
        status: false,
        status_code: 504,
        message: TIMEOUT_MESSAGE,
        httpStatus: 0,
        networkError: true,
      };
    }
    if (signal?.aborted) {
      return {
        status: false,
        status_code: 0,
        message: CANCELLED_MESSAGE,
        httpStatus: 0,
        networkError: false,
      };
    }
    if (process.env.NODE_ENV !== "production") {
      console.error(`[api] ${method} ${path} failed`, error);
    }
    return {
      status: false,
      status_code: 0,
      message: NETWORK_MESSAGE,
      httpStatus: 0,
      networkError: true,
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export function postJson<T = unknown>(path: string, payload: unknown): Promise<ApiResult<T>> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(payload) });
}
