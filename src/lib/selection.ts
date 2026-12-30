/**
 * Browser-only flight selection store backed by `sessionStorage`.
 *
 * `saveSelection`/`readSelection` are SSR-safe no-ops (return `void`/`null`
 * when `window` is undefined) and swallow storage access failures. The
 * Validators below are pure and run on untrusted stored JSON before a value is
 * returned as a {@link Selection}.
 */

import { isStrictIsoDate } from "./format";
import { CABIN_OPTIONS, FARE_TYPE_OPTIONS } from "./search-query";
import type { Itinerary, SearchQuery } from "./types";

/**
 * Loose shape of the summary price captured when a fare is selected. Unknown
 * keys are preserved because additive backend fields may appear here.
 */
export type PriceSnapshot = {
  amount?: number;
  currency?: string;
  total?: number;
  totalPrice?: { amount: number; currency: string };
  [key: string]: unknown;
};

/**
 * Flight/fare selection carried from the results page to `/flights/book`.
 *
 * Optional ids are strings; the runtime validator tolerates explicit `null`
 * (consumers access them optionally). `expiresAt` and `priceSnapshot` may be
 * `null`, which callers treat like absent. `expiresAt` is an ISO timestamp or
 * a legacy epoch number; callers decide how to treat expired selections so the
 * booking page can show an expiry-specific recovery state.
 */
export type Selection = {
  query: SearchQuery;
  outbound: Itinerary;
  returning?: Itinerary | null;
  searchId?: string;
  fareId?: string;
  returnFareId?: string;
  expiresAt?: string | number | null;
  priceSnapshot?: PriceSnapshot | null;
};

/** Current sessionStorage key for a selection snapshot. */
const KEY = "uddol.selection.v3";
/** Previous key still read as a migration fallback and removed on save. */
const LEGACY_KEY = "uddol.selection.v2";
const MAX_SHORT_STRING = 120;
const MAX_ID_STRING = 200;
const AIRLINE_CODE_RE = /^[A-Z0-9]{2}$/;
const AIRPORT_CODE_RE = /^[A-Z]{3}$/;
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

function isAirportCode(value: unknown): value is string {
  return typeof value === "string" && AIRPORT_CODE_RE.test(value);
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
  // Additive fields (segments, fareFamilies, searchId, expiresAt, seatsLeft,
  // refundableLabel) are tolerated without narrowing the stored display snapshot.
  return true;
}

function isValidLeg(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!isAirportCode(value.from) || !isAirportCode(value.to)) return false;
  if (value.from === value.to) return false;
  if (typeof value.depart !== "string" || !isStrictIsoDate(value.depart)) return false;
  return true;
}

function isValidQuery(value: unknown): value is SearchQuery {
  if (!isRecord(value)) return false;
  if (value.tripType !== "one_way" && value.tripType !== "round_trip" && value.tripType !== "multi_city") {
    return false;
  }
  const isMultiCity = value.tripType === "multi_city";
  const legs = value.legs;
  let hasValidLegs = false;
  if (legs !== undefined && legs !== null) {
    if (!Array.isArray(legs) || !legs.every(isValidLeg)) return false;
    if (isMultiCity) {
      if (legs.length < 2 || legs.length > 3) return false;
      hasValidLegs = true;
    }
  }

  if (!(isMultiCity && hasValidLegs)) {
    if (!isAirportCode(value.from)) return false;
    if (!isAirportCode(value.to)) return false;
    if (value.from === value.to) return false;
    if (typeof value.depart !== "string" || !isStrictIsoDate(value.depart)) return false;
  }
  if (typeof value.returnDate !== "string") return false;
  if (value.returnDate && !isStrictIsoDate(value.returnDate)) return false;
  if (value.tripType === "round_trip" && !value.returnDate) return false;

  if (value.fareType !== undefined && value.fareType !== null) {
    if (
      typeof value.fareType !== "string" ||
      !FARE_TYPE_OPTIONS.some((option) => option.value === value.fareType)
    ) {
      return false;
    }
  }
  if (value.preferredAirline !== undefined && value.preferredAirline !== null) {
    if (typeof value.preferredAirline !== "string") return false;
    const airline = value.preferredAirline.trim().toUpperCase();
    if (airline && !AIRLINE_CODE_RE.test(airline)) return false;
  }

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

function isValidOptionalId(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.length <= MAX_ID_STRING)
  );
}

function isValidExpiresAt(value: unknown): boolean {
  // Accept legacy epoch numbers (seconds or milliseconds) as well as date strings.
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "string") return false;
  if (!value.trim() || value.length > 64) return false;
  return !Number.isNaN(Date.parse(value));
}

function isValidSelection(value: unknown): value is Selection {
  if (!isRecord(value)) return false;
  if (!isValidQuery(value.query)) return false;
  if (!isValidItinerary(value.outbound)) return false;
  const returning = value.returning;
  if (returning !== undefined && returning !== null && !isValidItinerary(returning)) {
    return false;
  }
  if (!isValidOptionalId(value.searchId)) return false;
  if (!isValidOptionalId(value.fareId)) return false;
  if (!isValidOptionalId(value.returnFareId)) return false;
  if (value.expiresAt !== undefined && value.expiresAt !== null && !isValidExpiresAt(value.expiresAt)) {
    return false;
  }
  if (
    value.priceSnapshot !== undefined &&
    value.priceSnapshot !== null &&
    !isRecord(value.priceSnapshot)
  ) {
    return false;
  }
  return true;
}

/** Return `sessionStorage` when running in the browser and accessible; else null. */
function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function readKey(storage: Storage, key: string): Selection | null {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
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
    storage.removeItem(key);
  } catch {
    // Ignore cleanup failures; the corrupt value is ignored either way.
  }
  return null;
}

/**
 * Validate and persist a selection to `sessionStorage` under the current
 * versioned key, then remove the legacy v2 entry.
 *
 * Side effects: writes/removes `sessionStorage` items. Runs as a no-op during
 * SSR, when the selection fails shape validation, or when storage is blocked
 * (private mode / quota); failures are swallowed and never throw. Not
 * validated for expiry — expired selections remain readable so the booking
 * page can show its recovery state.
 */
export function saveSelection(selection: Selection): void {
  if (typeof window === "undefined") return;
  if (!isValidSelection(selection)) return;
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(KEY, JSON.stringify(selection));
  } catch {
    // Session storage can be unavailable in private modes; the book page handles a missing selection.
    return;
  }
  try {
    storage.removeItem(LEGACY_KEY);
  } catch {
    // Best-effort cleanup of the v2 entry; the v3 entry is already stored.
  }
}

/**
 * Read and validate the stored selection from `sessionStorage`.
 *
 * Returns `null` during SSR, when storage is unavailable, or when both the
 * current v3 key and the legacy v2 fallback fail shape validation. Corrupt
 * entries are removed. Expired selections are still returned; callers inspect
 * `expiresAt` (see `/flights/book`) to show the appropriate expired state.
 *
 * Side effects: may remove corrupt `sessionStorage` entries; otherwise read-only.
 */
export function readSelection(): Selection | null {
  if (typeof window === "undefined") return null;
  const storage = getSessionStorage();
  if (!storage) return null;
  const current = readKey(storage, KEY);
  if (current) return current;
  // Legacy v2 snapshots are still accepted as a read fallback; the next save
  // writes v3 and removes the v2 key.
  return readKey(storage, LEGACY_KEY);
}
