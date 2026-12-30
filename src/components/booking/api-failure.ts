import type { ApiResult } from "@/lib/api";

export type FailureKind = "auth" | "expired" | "not_found" | "conflict" | "other";

export type BookingFailure = {
  kind: FailureKind;
  status: number;
  code: string;
  message: string;
};

export function failureOf(res: ApiResult<unknown>): BookingFailure {
  const status =
    typeof res.status_code === "number" && res.status_code > 0 ? res.status_code : res.httpStatus;
  const code = typeof res.error_code === "string" ? res.error_code : "";
  const message =
    typeof res.message === "string" && res.message.trim()
      ? res.message.trim()
      : "Something went wrong. Please try again.";

  if (status === 401 || code === "AUTH_REQUIRED" || code === "AUTH_INVALID") {
    return { kind: "auth", status, code, message };
  }
  if (
    status === 410 ||
    code === "HOLD_EXPIRED" ||
    code === "SEARCH_EXPIRED" ||
    code === "FARE_EXPIRED"
  ) {
    return { kind: "expired", status, code, message };
  }
  if (status === 404 || code === "NOT_FOUND") {
    return { kind: "not_found", status, code, message };
  }
  if (
    status === 409 ||
    code === "CONFLICT" ||
    code === "FARE_CHANGED" ||
    code === "NOT_CONFIRMED"
  ) {
    return { kind: "conflict", status, code, message };
  }
  return { kind: "other", status, code, message };
}
