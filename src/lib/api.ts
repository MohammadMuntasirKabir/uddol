import type { Envelope } from "./types";

export const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export type ApiResult<T = unknown> = Envelope<T> & {
  httpStatus: number;
  networkError: boolean;
};

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<ApiResult<T>> {
  const { timeoutMs = 15000, headers, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      signal: controller.signal,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(rest.body ? { "Content-Type": "application/json" } : {}),
        ...(headers ?? {}),
      },
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (body && typeof body === "object" && "status" in body && "message" in body) {
      return { ...(body as Envelope<T>), httpStatus: res.status, networkError: false };
    }
    const fallbackMessage = res.ok
      ? "Request successful."
      : `The server returned an unexpected response (${res.status}).`;
    return {
      status: res.ok,
      status_code: res.status,
      message: fallbackMessage,
      httpStatus: res.status,
      networkError: false,
    };
  } catch (error) {
    const aborted = error instanceof DOMException && error.name === "AbortError";
    return {
      status: false,
      status_code: aborted ? 504 : 0,
      message: aborted
        ? "The server took too long to respond. Please try again."
        : "Could not reach the Uddol API. Is the FastAPI backend running on port 8000?",
      httpStatus: 0,
      networkError: true,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function postJson<T = unknown>(path: string, payload: unknown): Promise<ApiResult<T>> {
  return apiFetch<T>(path, { method: "POST", body: JSON.stringify(payload) });
}
