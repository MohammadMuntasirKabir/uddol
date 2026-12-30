/**
 * Pure flight-search query helpers: URL/API query serialization, parsing and
 * validation. No browser state, storage or network access.
 *
 * Convention: callers must run {@link validateSearchQuery} on the result of
 * {@link parseSearchQuery} before calling {@link buildSearchParams} or
 * {@link toApiQuery}; the parser intentionally preserves malformed enum/pax
 * values so validation can report them instead of silently coercing the URL.
 */

import { addDays, isStrictIsoDate } from "./format";
import type { CabinClass, FareType, SearchLeg, SearchQuery } from "./types";

/** Maximum number of days ahead of `todayIso` a departure/return may be booked. */
export const SEARCH_HORIZON_DAYS = 330;
/** Maximum number of legs accepted in a multi-city search. */
export const MAX_SEARCH_LEGS = 3;
/** Minimum number of legs required in a multi-city search. */
export const MIN_SEARCH_LEGS = 2;

/** Selectable cabin classes in display order, shared with form controls. */
export const CABIN_OPTIONS: { value: CabinClass; label: string }[] = [
  { value: "economy", label: "Economy" },
  { value: "premium_economy", label: "Premium economy" },
  { value: "business", label: "Business" },
  { value: "first", label: "First" },
];

/** Selectable fare types in display order, shared with form controls. */
export const FARE_TYPE_OPTIONS: { value: FareType; label: string }[] = [
  { value: "regular", label: "Regular" },
  { value: "student", label: "Student" },
  { value: "umrah", label: "Umrah" },
];

const CABINS: CabinClass[] = CABIN_OPTIONS.map((option) => option.value);
const FARE_TYPES: FareType[] = FARE_TYPE_OPTIONS.map((option) => option.value);
const TRIP_TYPES: SearchQuery["tripType"][] = ["one_way", "round_trip", "multi_city"];
const AIRPORT_CODE_RE = /^[A-Z]{3}$/;
const AIRLINE_CODE_RE = /^[A-Z0-9]{2}$/;
const LEG_DATE_FALLBACK = { from: "", to: "", depart: "" };

function isTripType(value: unknown): value is SearchQuery["tripType"] {
  return typeof value === "string" && TRIP_TYPES.some((tripType) => tripType === value);
}

function isFareType(value: unknown): value is FareType {
  return typeof value === "string" && FARE_TYPES.some((fareType) => fareType === value);
}

function isAirportCode(value: unknown): value is string {
  return typeof value === "string" && AIRPORT_CODE_RE.test(value);
}

/**
 * Build a canonical one-way search query with empty routes/dates and one adult,
 * applying any `overrides` on top. No validation is performed here.
 */
export function defaultSearchQuery(overrides: Partial<SearchQuery> = {}): SearchQuery {
  return {
    tripType: "one_way",
    from: "",
    to: "",
    depart: "",
    returnDate: "",
    adults: 1,
    children: 0,
    infants: 0,
    cabin: "economy",
    fareType: "regular",
    ...overrides,
  };
}

function legsOf(q: SearchQuery): SearchLeg[] {
  if (Array.isArray(q.legs) && q.legs.length > 0) return q.legs;
  return [{ from: q.from, to: q.to, depart: q.depart }];
}

/**
 * Serialize a search query into URL search params.
 *
 * Always writes `from`, `to`, `depart`, `tripType`, `adults`, `children`,
 * `infants` and `cabin`. Additionally writes `return` for round trips with a
 * non-empty return date, repeated `leg=FROM,TO,DEPART` entries for multi-city
 * trips, `fareType` when not `"regular"`, and `preferredAirline` when the
 * trimmed/uppercased value is non-empty. Airport codes in `from`/`to`/`leg`
 * are uppercased; dates are expected to be validated ISO strings.
 */
export function buildSearchParams(q: SearchQuery): URLSearchParams {
  const params = new URLSearchParams();
  const multiCity = q.tripType === "multi_city";
  const legs = multiCity ? legsOf(q) : [{ from: q.from, to: q.to, depart: q.depart }];
  const first = legs[0] ?? LEG_DATE_FALLBACK;

  params.set("from", first.from.toUpperCase());
  params.set("to", first.to.toUpperCase());
  params.set("depart", first.depart);
  params.set("tripType", q.tripType);
  if (q.tripType === "round_trip" && q.returnDate) params.set("return", q.returnDate);
  if (multiCity) {
    for (const leg of legs) {
      params.append("leg", `${leg.from.toUpperCase()},${leg.to.toUpperCase()},${leg.depart}`);
    }
  }
  params.set("adults", String(q.adults));
  params.set("children", String(q.children));
  params.set("infants", String(q.infants));
  params.set("cabin", q.cabin);

  const fareType = q.fareType ?? "regular";
  if (fareType !== "regular") params.set("fareType", fareType);
  const airline = (q.preferredAirline ?? "").trim().toUpperCase();
  if (airline) params.set("preferredAirline", airline);
  return params;
}

/**
 * Canonical query string (`from=...&to=...`) used both for navigation URLs and
 * `/api/flights/search` requests. Callers are expected to pass a validated query.
 */
export function toApiQuery(q: SearchQuery): string {
  return buildSearchParams(q).toString();
}

function parseCode(value: string | null): string {
  const code = (value ?? "").trim().toUpperCase();
  return isAirportCode(code) ? code : "";
}

function parseCount(value: string | null, fallback: number): number {
  if (value === null || value.trim() === "") return fallback;
  // Preserve non-numeric/infinite input as NaN/Infinity so validateSearchQuery
  // can report the invalid traveller count instead of silently clamping it.
  return Number(value);
}

function parseFareType(value: string | null): FareType {
  const cleaned = (value ?? "").trim().toLowerCase();
  return FARE_TYPES.find((fareType) => fareType === cleaned) ?? "regular";
}

function parseAirline(value: string | null): string {
  const code = (value ?? "").trim().toUpperCase();
  return AIRLINE_CODE_RE.test(code) ? code : "";
}

function parseLeg(raw: string): SearchLeg {
  const parts = raw.split(",").map((part) => part.trim());
  const depart = parts[2] ?? "";
  return {
    from: parseCode(parts[0] ?? ""),
    to: parseCode(parts[1] ?? ""),
    depart: isStrictIsoDate(depart) ? depart : "",
  };
}

/**
 * Parse URL search params into a {@link SearchQuery}.
 *
 * - Empty/missing `tripType` defaults to `"one_way"`; empty/missing `cabin`
 *   defaults to `"economy"`.
 * - Airport codes are trimmed/uppercased and kept only when 3 letters; strict
 *   ISO dates are kept for `depart`/`return`/legs and invalid dates become `""`.
 * - `adults`/`children`/`infants` default to `1`/`0`/`0` when absent or blank.
 * - `preferredAirline` falls back to the legacy `airline` param when the
 *   former is missing or empty; invalid airline codes are dropped.
 * - Unknown `tripType`/`cabin` and non-numeric counts are preserved verbatim
 *   (typed through the existing `SearchQuery` shape) so
 *   {@link validateSearchQuery} can report them. Callers must validate before
 *   fetching or serializing.
 * - `legs` is returned only for `multi_city`; without `leg` params a single
 *   leg is synthesized from `from`/`to`/`depart` when any of them is present.
 */
export function parseSearchQuery(params: URLSearchParams): SearchQuery {
  const tripTypeRaw = params.get("tripType");
  const cabinRaw = params.get("cabin");
  // Keep malformed enum values as-is for validateSearchQuery to report; the
  // cast is the documented boundary for untrusted URL input.
  const tripType = (tripTypeRaw || "one_way") as SearchQuery["tripType"];
  const departRaw = params.get("depart") ?? "";
  const returnRaw = params.get("return") ?? "";
  const legParams = params
    .getAll("leg")
    .map((raw) => raw.trim())
    .filter((raw) => raw !== "");
  let legs = legParams.map(parseLeg);
  const fallbackDepart = isStrictIsoDate(departRaw) ? departRaw : "";

  if (tripType === "multi_city" && legs.length === 0) {
    const fallbackFrom = parseCode(params.get("from"));
    const fallbackTo = parseCode(params.get("to"));
    if (fallbackFrom || fallbackTo || fallbackDepart) {
      legs = [{ from: fallbackFrom, to: fallbackTo, depart: fallbackDepart }];
    }
  }

  const firstLeg = tripType === "multi_city" && legs.length > 0 ? legs[0] : null;
  const preferredAirline = parseAirline(
    params.get("preferredAirline") || params.get("airline"),
  );

  return {
    tripType,
    from: firstLeg ? firstLeg.from : parseCode(params.get("from")),
    to: firstLeg ? firstLeg.to : parseCode(params.get("to")),
    depart: firstLeg ? firstLeg.depart : fallbackDepart,
    returnDate: isStrictIsoDate(returnRaw) ? returnRaw : "",
    adults: parseCount(params.get("adults"), 1),
    children: parseCount(params.get("children"), 0),
    infants: parseCount(params.get("infants"), 0),
    // Preserve unknown cabins verbatim so validateSearchQuery can flag them.
    cabin: (cabinRaw || "economy") as CabinClass,
    fareType: parseFareType(params.get("fareType")),
    ...(preferredAirline ? { preferredAirline } : {}),
    // Only multi-city searches own legs; stray `leg` params on other trip
    // types must not leak into selections (which validate leg shape).
    ...(tripType === "multi_city" && legs.length > 0 ? { legs } : {}),
  };
}

function validateDate(
  value: string,
  todayIso: string,
  errors: string[],
  messages: { missing: string; invalid: string },
): boolean {
  if (!value) {
    errors.push(messages.missing);
    return false;
  }
  if (!isStrictIsoDate(value)) {
    errors.push(messages.invalid);
    return false;
  }
  if (isStrictIsoDate(todayIso)) {
    if (value < todayIso) {
      errors.push("Pick a departure date from today onwards.");
    } else if (value > addDays(todayIso, SEARCH_HORIZON_DAYS)) {
      errors.push(`Departure dates can be booked up to ${SEARCH_HORIZON_DAYS} days ahead.`);
    }
  }
  return true;
}

function validateAirportPair(from: unknown, to: unknown, errors: string[]): void {
  const fromOk = isAirportCode(from);
  const toOk = isAirportCode(to);
  if (!fromOk) errors.push("Choose a departure airport.");
  if (!toOk) errors.push("Choose a destination airport.");
  if (fromOk && toOk && from === to) {
    errors.push("Departure and destination need to be different airports.");
  }
}

function validateMultiCityLegs(q: SearchQuery, todayIso: string, errors: string[]): void {
  const legs = Array.isArray(q.legs) ? q.legs : [];
  if (legs.length < MIN_SEARCH_LEGS) {
    errors.push("Add at least two legs for a multi-city search.");
  } else if (legs.length > MAX_SEARCH_LEGS) {
    errors.push(`Multi-city search supports up to ${MAX_SEARCH_LEGS} legs.`);
  }

  let previousDepart = "";
  for (const leg of legs) {
    const from = typeof leg?.from === "string" ? leg.from : "";
    const to = typeof leg?.to === "string" ? leg.to : "";
    const depart = typeof leg?.depart === "string" ? leg.depart : "";
    validateAirportPair(from, to, errors);

    const departOk = validateDate(depart, todayIso, errors, {
      missing: "Pick a departure date.",
      invalid: "Enter a valid departure date.",
    });
    if (departOk) {
      if (previousDepart && depart < previousDepart) {
        errors.push("Each leg must depart on or after the previous leg.");
      }
      previousDepart = depart;
    }
  }
}

/**
 * Validate a search query and return human-readable error messages (empty
 * array when valid).
 *
 * Rules include: 3-letter uppercase airport codes on non-multi-city searches,
 * distinct origin/destination, known trip type/cabin/fare type, strict dates
 * with departure and round-trip return within `[todayIso, todayIso + 330d]`,
 * return on/after departure, round-trip return presence, multi-city leg count
 * 2–3 with valid codes/distinct airports/non-decreasing dates, traveller ranges
 * (adults 1–9, children 0–8, infants 0–4), infants ≤ adults, total ≤ 9, and no
 * children/infants on student fares. Calendar-relative checks are skipped when
 * `todayIso` itself is not a strict ISO date (but syntax checks still run).
 */
export function validateSearchQuery(q: SearchQuery, todayIso: string): string[] {
  const errors: string[] = [];
  const isMultiCity = q.tripType === "multi_city";

  if (!isMultiCity) {
    validateAirportPair(q.from, q.to, errors);
  }

  if (!isTripType(q.tripType)) {
    errors.push("Choose a trip type.");
  } else if (isMultiCity) {
    validateMultiCityLegs(q, todayIso, errors);
  }

  const departOk = isStrictIsoDate(q.depart);
  if (!isMultiCity) {
    validateDate(q.depart, todayIso, errors, {
      missing: "Pick a departure date.",
      invalid: "Enter a valid departure date.",
    });
  }

  if (q.tripType === "round_trip") {
    if (!q.returnDate) {
      errors.push("Pick a return date.");
    } else if (!isStrictIsoDate(q.returnDate)) {
      errors.push("Enter a valid return date.");
    } else if (departOk && q.returnDate < q.depart) {
      errors.push("The return date must be on or after departure.");
    } else if (
      isStrictIsoDate(todayIso) &&
      q.returnDate > addDays(todayIso, SEARCH_HORIZON_DAYS)
    ) {
      errors.push(`Return dates can be booked up to ${SEARCH_HORIZON_DAYS} days ahead.`);
    }
  }

  if (!CABINS.includes(q.cabin)) errors.push("Choose a cabin class.");

  const fareType = q.fareType ?? "regular";
  if (!isFareType(fareType)) {
    errors.push("Choose a fare type.");
  }
  const preferredAirline = (q.preferredAirline ?? "").trim().toUpperCase();
  if (preferredAirline && !AIRLINE_CODE_RE.test(preferredAirline)) {
    errors.push("Choose a valid preferred airline.");
  }

  const adultsOk = Number.isInteger(q.adults) && q.adults >= 1 && q.adults <= 9;
  const childrenOk = Number.isInteger(q.children) && q.children >= 0 && q.children <= 8;
  const infantsOk = Number.isInteger(q.infants) && q.infants >= 0 && q.infants <= 4;
  if (!adultsOk) errors.push("Adults must be between 1 and 9.");
  if (!childrenOk) errors.push("Children must be between 0 and 8.");
  if (!infantsOk) errors.push("Infants must be between 0 and 4.");
  if (adultsOk && childrenOk && infantsOk) {
    if (q.infants > q.adults) {
      errors.push("Each infant must travel with an adult.");
    }
    if (q.adults + q.children + q.infants > 9) {
      errors.push("A booking can include up to 9 travellers.");
    }
  }
  if (fareType === "student" && (q.children > 0 || q.infants > 0)) {
    errors.push("Student fare is not available for child or infant travellers.");
  }

  return errors;
}
