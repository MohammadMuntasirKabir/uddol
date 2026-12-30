import { addDays, isStrictIsoDate } from "./format";
import type { CabinClass, SearchQuery } from "./types";

export const SEARCH_HORIZON_DAYS = 330;

export const CABIN_OPTIONS: { value: CabinClass; label: string }[] = [
  { value: "economy", label: "Economy" },
  { value: "premium_economy", label: "Premium economy" },
  { value: "business", label: "Business" },
  { value: "first", label: "First" },
];

const CABINS: CabinClass[] = ["economy", "premium_economy", "business", "first"];
const TRIP_TYPES: SearchQuery["tripType"][] = ["one_way", "round_trip", "multi_city"];

export function buildSearchParams(q: SearchQuery): URLSearchParams {
  const params = new URLSearchParams();
  params.set("from", q.from.toUpperCase());
  params.set("to", q.to.toUpperCase());
  params.set("depart", q.depart);
  params.set("tripType", q.tripType);
  if (q.tripType === "round_trip" && q.returnDate) params.set("return", q.returnDate);
  params.set("adults", String(q.adults));
  params.set("children", String(q.children));
  params.set("infants", String(q.infants));
  params.set("cabin", q.cabin);
  return params;
}

export function toApiQuery(q: SearchQuery): string {
  return buildSearchParams(q).toString();
}

function parseCode(value: string | null): string {
  const code = (value ?? "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : "";
}

function parseCount(value: string | null, fallback: number): number {
  if (value === null || value.trim() === "") return fallback;
  return Number(value);
}

export function parseSearchQuery(params: URLSearchParams): SearchQuery {
  const tripTypeRaw = params.get("tripType");
  const cabinRaw = params.get("cabin");
  const departRaw = params.get("depart") ?? "";
  const returnRaw = params.get("return") ?? "";
  return {
    tripType: (tripTypeRaw || "one_way") as SearchQuery["tripType"],
    from: parseCode(params.get("from")),
    to: parseCode(params.get("to")),
    depart: isStrictIsoDate(departRaw) ? departRaw : "",
    returnDate: isStrictIsoDate(returnRaw) ? returnRaw : "",
    adults: parseCount(params.get("adults"), 1),
    children: parseCount(params.get("children"), 0),
    infants: parseCount(params.get("infants"), 0),
    cabin: (cabinRaw || "economy") as CabinClass,
  };
}

export function validateSearchQuery(q: SearchQuery, todayIso: string): string[] {
  const errors: string[] = [];

  const fromOk = /^[A-Z]{3}$/.test(q.from);
  const toOk = /^[A-Z]{3}$/.test(q.to);
  if (!fromOk) errors.push("Choose a departure airport.");
  if (!toOk) errors.push("Choose a destination airport.");
  if (fromOk && toOk && q.from === q.to) {
    errors.push("Departure and destination need to be different airports.");
  }

  if (!(TRIP_TYPES as string[]).includes(q.tripType)) {
    errors.push("Choose a trip type.");
  } else if (q.tripType === "multi_city") {
    errors.push("Multi-city search is not connected yet.");
  }

  const departOk = isStrictIsoDate(q.depart);
  if (!q.depart) {
    errors.push("Pick a departure date.");
  } else if (!departOk) {
    errors.push("Enter a valid departure date.");
  } else if (isStrictIsoDate(todayIso)) {
    if (q.depart < todayIso) {
      errors.push("Pick a departure date from today onwards.");
    } else if (q.depart > addDays(todayIso, SEARCH_HORIZON_DAYS)) {
      errors.push(`Departure dates can be booked up to ${SEARCH_HORIZON_DAYS} days ahead.`);
    }
  }

  if (q.tripType === "round_trip") {
    if (!q.returnDate) {
      errors.push("Pick a return date.");
    } else if (!isStrictIsoDate(q.returnDate)) {
      errors.push("Enter a valid return date.");
    } else if (departOk && q.returnDate < q.depart) {
      errors.push("The return date must be on or after departure.");
    }
  }

  if (!CABINS.includes(q.cabin)) errors.push("Choose a cabin class.");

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

  return errors;
}
