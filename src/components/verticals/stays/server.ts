import { cache } from "react";

import { resolveServerApiBase } from "@/lib/server-api";

import type { StayDetail } from "./types";

export type StayLoadResult = {
  data: StayDetail | null;
  error: string | null;
  notFound: boolean;
};

type EnvelopeLike = {
  status: boolean;
  message: string;
  data?: unknown;
};

function isEnvelope(value: unknown): value is EnvelopeLike {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return typeof record.status === "boolean" && typeof record.message === "string";
}

function isStayDetail(value: unknown): value is StayDetail {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    typeof record.title !== "string" ||
    typeof record.city !== "string" ||
    typeof record.country !== "string"
  ) {
    return false;
  }
  if (typeof record.description !== "string") return false;
  if (!Array.isArray(record.amenities) || !Array.isArray(record.rooms)) return false;
  if (!record.policies || typeof record.policies !== "object") return false;
  const policies = record.policies as Record<string, unknown>;
  if (
    typeof policies.checkIn !== "string" ||
    typeof policies.checkOut !== "string" ||
    typeof policies.cancellation !== "string"
  ) {
    return false;
  }
  return record.rooms.every((room) => {
    if (!room || typeof room !== "object") return false;
    const row = room as Record<string, unknown>;
    return (
      typeof row.id === "string" &&
      typeof row.name === "string" &&
      typeof row.description === "string" &&
      typeof row.price === "object" &&
      row.price !== null
    );
  });
}

export const loadStay = cache(async (id: string): Promise<StayLoadResult> => {
  const apiBase = resolveServerApiBase();
  if (!apiBase) {
    console.error(
      "[stays] Server API base is not configured; set API_INTERNAL_URL for production SSR fetches.",
    );
    return {
      data: null,
      error:
        "This stay is unavailable right now because the server API is not configured. Please try again later.",
      notFound: false,
    };
  }
  try {
    const res = await fetch(`${apiBase}/api/hotels/${encodeURIComponent(id)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });

    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }

    if (res.status === 404) {
      return { data: null, error: "This stay could not be found in the sample inventory.", notFound: true };
    }

    if (isEnvelope(body) && body.status && isStayDetail(body.data)) {
      return { data: body.data, error: null, notFound: false };
    }

    if (isEnvelope(body) && body.message.trim()) {
      return { data: null, error: body.message.trim(), notFound: false };
    }

    return {
      data: null,
      error: "The server sent an unexpected response. Please try again.",
      notFound: false,
    };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    return {
      data: null,
      error: timedOut
        ? "This is taking longer than usual — please try again."
        : "We couldn't reach the server. Check your connection and try again.",
      notFound: false,
    };
  }
});
