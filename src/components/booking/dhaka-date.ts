import { formatDateWithWeekday } from "@/lib/format";

const DHAKA_TIME_ZONE = "Asia/Dhaka";

/**
 * Convert a UTC / offset timestamp (or already-local date string) into the
 * calendar date in Asia/Dhaka. API timestamps are UTC, so slicing the ISO
 * string directly shows the previous day for bookings issued after midnight
 * Dhaka time.
 */
export function dhakaIsoDate(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    const raw = trimmed.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
  }
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: DHAKA_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(parsed);
    const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    const iso = `${pick("year")}-${pick("month")}-${pick("day")}`;
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : "";
  } catch {
    const raw = trimmed.slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
  }
}

export function formatDhakaDateWithWeekday(value: string | null | undefined): string {
  const iso = dhakaIsoDate(value);
  return iso ? formatDateWithWeekday(iso) : "—";
}
