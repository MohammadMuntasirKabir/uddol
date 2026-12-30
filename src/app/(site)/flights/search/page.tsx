import { Suspense } from "react";

import {
  FlightResults,
  ResultsLoading,
  type ResultsError,
  type ResultsPayload,
} from "@/components/flights/flight-results";
import { parseSearchQuery, toApiQuery, validateSearchQuery } from "@/lib/search-query";
import { metadataFor } from "@/lib/seo";
import { resolveServerApiBase } from "@/lib/server-api";
import type { SearchQuery } from "@/lib/types";

export const metadata = metadataFor("flightsSearch");
export const dynamic = "force-dynamic";

const SEARCH_KEYS = [
  "from",
  "to",
  "depart",
  "return",
  "tripType",
  "adults",
  "children",
  "infants",
  "cabin",
  "fareType",
  "preferredAirline",
  "airline",
  "leg",
];

type RawParams = Record<string, string | string[] | undefined>;
type RawSearchParams = Promise<RawParams>;

function dhakaToday(): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

function toURLSearchParams(raw: RawParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
    else if (Array.isArray(value) && typeof value[0] === "string") params.set(key, value[0]);
  }
  return params;
}

function isEnvelope(value: unknown): value is {
  status: boolean;
  message: string;
  data?: unknown;
  request_id?: unknown;
} {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.status === "boolean" && typeof record.message === "string";
}

function isResultsData(value: unknown): value is ResultsPayload {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const hasFlatLists =
    Array.isArray(record.itineraries) && Array.isArray(record.return_itineraries);
  const hasLegs =
    Array.isArray(record.legs) &&
    record.legs.every(
      (leg) =>
        Boolean(leg) &&
        typeof leg === "object" &&
        Array.isArray((leg as { itineraries?: unknown }).itineraries),
    );
  if (!hasFlatLists && !hasLegs) return false;
  return Boolean(record.query && typeof record.query === "object");
}

async function loadResults(
  apiQuery: string,
): Promise<{ data: ResultsPayload | null; error: ResultsError | null }> {
  const apiBase = resolveServerApiBase();
  if (!apiBase) {
    console.error(
      "[flights/search] Server API base is not configured; set API_INTERNAL_URL for production SSR fetches.",
    );
    return {
      data: null,
      error: {
        kind: "api",
        message:
          "Flight search is unavailable right now because the server API is not configured. Please try again later.",
        status: 503,
        retryable: false,
      },
    };
  }
  try {
    const res = await fetch(`${apiBase}/api/flights/search?${apiQuery}`, {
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

    if (isEnvelope(body)) {
      const requestId =
        typeof body.request_id === "string"
          ? body.request_id
          : (res.headers.get("x-request-id") ?? undefined);
      if (body.status && isResultsData(body.data)) {
        return { data: body.data, error: null };
      }
      if (body.status) {
        return {
          data: null,
          error: {
            kind: "api",
            message: "The server sent an unexpected response. Please try again.",
            status: res.status,
            retryable: false,
            requestId,
          },
        };
      }
      const retryable = res.status >= 500 || res.status === 429;
      return {
        data: null,
        error: {
          kind: "api",
          message: body.message.trim() || "We couldn't load flights just now. Please try again.",
          status: res.status,
          retryable,
          requestId,
        },
      };
    }

    return {
      data: null,
      error: {
        kind: "api",
        message: "The server sent an unexpected response. Please try again.",
        status: res.status,
        retryable: false,
      },
    };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    return {
      data: null,
      error: {
        kind: "network",
        message: timedOut
          ? "This is taking longer than usual — please try again."
          : "We couldn't reach the server. Check your connection and try again.",
        status: 0,
        retryable: true,
      },
    };
  }
}

export default async function FlightSearchPage({
  searchParams,
}: {
  searchParams: RawSearchParams;
}) {
  const params = toURLSearchParams(await searchParams);
  const todayIso = dhakaToday();
  const hasQuery = SEARCH_KEYS.some((key) => params.get(key) !== null);

  if (!hasQuery) {
    return (
      <Suspense fallback={<ResultsLoading />}>
        <FlightResults
          initialQuery={null}
          initialData={null}
          initialError={null}
          initialToday={todayIso}
        />
      </Suspense>
    );
  }

  const parsed: SearchQuery = parseSearchQuery(params);
  const errors = validateSearchQuery(parsed, todayIso);
  if (errors.length > 0) {
    const error: ResultsError = {
      kind: "validation",
      message: errors[0],
      messages: errors,
      retryable: false,
    };
    return (
      <Suspense fallback={<ResultsLoading />}>
        <FlightResults
          initialQuery={parsed}
          initialData={null}
          initialError={error}
          initialToday={todayIso}
        />
      </Suspense>
    );
  }

  const result = await loadResults(toApiQuery(parsed));
  return (
    <Suspense fallback={<ResultsLoading />}>
      <FlightResults
        initialQuery={parsed}
        initialData={result.data}
        initialError={result.error}
        initialToday={todayIso}
        searchId={result.data?.searchId ?? null}
        expiresAt={result.data?.expiresAt ?? null}
        facets={result.data?.filters ?? null}
        fareType={parsed.fareType ?? "regular"}
        legs={result.data?.legs ?? null}
      />
    </Suspense>
  );
}
