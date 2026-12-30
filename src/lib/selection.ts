import { isStrictIsoDate } from "./format";
import { CABIN_OPTIONS } from "./search-query";
import type { Itinerary, SearchQuery } from "./types";

export type Selection = {
  query: SearchQuery;
  outbound: Itinerary;
  returning?: Itinerary | null;
};

const KEY = "uddol.selection.v2";
const MAX_SHORT_STRING = 120;
const LOCAL_TIMESTAMP_RE =
  /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function isBoundedString(value: unknown, max = MAX_SHORT_STRING): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

function isLocalTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    LOCAL_TIMESTAMP_RE.test(value) &&
    isStrictIsoDate(value.slice(0, 10))
  );
}

function isValidMoney(value: unknown): boolean {
  return (
    isRecord(value) &&
    isFiniteNumber(value.amount) &&
    value.amount >= 0 &&
    isBoundedString(value.currency, 16)
  );
}

function isValidFareBucket(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { count, unit, subtotal } = value;
  return (
    isFiniteNumber(count) &&
    Number.isInteger(count) &&
    count >= 0 &&
    isFiniteNumber(unit) &&
    unit >= 0 &&
    isFiniteNumber(subtotal) &&
    subtotal >= 0
  );
}

function isValidFareBreakdown(value: unknown): boolean {
  return (
    isRecord(value) &&
    isValidFareBucket(value.adults) &&
    isValidFareBucket(value.children) &&
    isValidFareBucket(value.infants)
  );
}

function isValidAirline(value: unknown): boolean {
  return (
    isRecord(value) &&
    isBoundedString(value.code, 8) &&
    isBoundedString(value.name) &&
    typeof value.color === "string" &&
    value.color.length <= 32
  );
}

function isValidEndpoint(value: unknown): boolean {
  return (
    isRecord(value) &&
    isBoundedString(value.airport, 8) &&
    isBoundedString(value.city) &&
    isLocalTimestamp(value.at)
  );
}

function isValidItinerary(value: unknown): value is Itinerary {
  if (!isRecord(value)) return false;
  if (!isBoundedString(value.id)) return false;
  if (!isValidAirline(value.airline)) return false;
  if (!isBoundedString(value.flightNumber, 24)) return false;
  if (!isValidEndpoint(value.departure) || !isValidEndpoint(value.arrival)) return false;
  if (!isFiniteNumber(value.durationMinutes) || value.durationMinutes < 0) return false;
  if (!isFiniteNumber(value.stops) || !Number.isInteger(value.stops) || value.stops < 0) {
    return false;
  }
  if (
    !Array.isArray(value.stopAirports) ||
    !value.stopAirports.every((code) => typeof code === "string")
  ) {
    return false;
  }
  if (!isBoundedString(value.cabin, 40)) return false;
  if (!isBoundedString(value.fareName, 80)) return false;
  if (typeof value.refundable !== "boolean") return false;
  if (!isFiniteNumber(value.baggageKg) || value.baggageKg < 0) return false;
  if (!isValidMoney(value.price) || !isValidMoney(value.totalPrice)) return false;
  if (
    value.fareBreakdown !== undefined &&
    value.fareBreakdown !== null &&
    !isValidFareBreakdown(value.fareBreakdown)
  ) {
    return false;
  }
  return true;
}

function isValidQuery(value: unknown): value is SearchQuery {
  if (!isRecord(value)) return false;
  if (value.tripType !== "one_way" && value.tripType !== "round_trip" && value.tripType !== "multi_city") {
    return false;
  }
  if (typeof value.from !== "string" || !/^[A-Z]{3}$/.test(value.from)) return false;
  if (typeof value.to !== "string" || !/^[A-Z]{3}$/.test(value.to)) return false;
  if (value.from === value.to) return false;
  if (typeof value.depart !== "string" || !isStrictIsoDate(value.depart)) return false;
  if (typeof value.returnDate !== "string") return false;
  if (value.returnDate && !isStrictIsoDate(value.returnDate)) return false;
  if (value.tripType === "round_trip" && !value.returnDate) return false;

  const adults = value.adults;
  const children = value.children;
  const infants = value.infants;
  if (!isIntegerInRange(adults, 1, 9)) return false;
  if (!isIntegerInRange(children, 0, 8)) return false;
  if (!isIntegerInRange(infants, 0, 4)) return false;
  if (infants > adults) return false;
  if (adults + children + infants > 9) return false;
  if (typeof value.cabin !== "string") return false;
  if (!CABIN_OPTIONS.some((option) => option.value === value.cabin)) return false;
  return true;
}

function isValidSelection(value: unknown): value is Selection {
  if (!isRecord(value)) return false;
  if (!isValidQuery(value.query)) return false;
  if (!isValidItinerary(value.outbound)) return false;
  const returning = value.returning;
  if (returning !== undefined && returning !== null && !isValidItinerary(returning)) {
    return false;
  }
  return true;
}

export function saveSelection(selection: Selection): void {
  if (typeof window === "undefined") return;
  if (!isValidSelection(selection)) return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(selection));
  } catch {
    // Session storage can be unavailable in private modes; the book page handles a missing selection.
  }
}

export function readSelection(): Selection | null {
  if (typeof window === "undefined") return null;
  let raw: string | null;
  try {
    raw = window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidSelection(parsed)) return parsed;
  } catch {
    // Fall through and clear the corrupt entry below.
  }
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Ignore cleanup failures; the corrupt value is ignored either way.
  }
  return null;
}
