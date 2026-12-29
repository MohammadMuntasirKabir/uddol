import type { CabinClass, SearchQuery } from "./types";

export const CABIN_OPTIONS: { value: CabinClass; label: string }[] = [
  { value: "economy", label: "Economy" },
  { value: "premium_economy", label: "Premium economy" },
  { value: "business", label: "Business" },
  { value: "first", label: "First" },
];

const CABINS: CabinClass[] = ["economy", "premium_economy", "business", "first"];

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
  const params = buildSearchParams(q);
  params.delete("tripType");
  params.set("tripType", q.tripType);
  return params.toString();
}

function parseIntIn(value: string | null, fallback: number, min: number, max: number): number {
  const n = value ? parseInt(value, 10) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function isIsoDate(value: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseSearchQuery(params: URLSearchParams): SearchQuery {
  const tripTypeRaw = params.get("tripType");
  const tripType = tripTypeRaw === "round_trip" || tripTypeRaw === "multi_city" ? tripTypeRaw : "one_way";
  const cabinRaw = params.get("cabin") as CabinClass | null;
  const cabin = cabinRaw && CABINS.includes(cabinRaw) ? cabinRaw : "economy";
  const depart = isIsoDate(params.get("depart")) ? (params.get("depart") as string) : "";
  const returnRaw = params.get("return");
  return {
    tripType,
    from: (params.get("from") ?? "").toUpperCase().slice(0, 3),
    to: (params.get("to") ?? "").toUpperCase().slice(0, 3),
    depart,
    returnDate: isIsoDate(returnRaw) ? returnRaw : "",
    adults: parseIntIn(params.get("adults"), 1, 1, 9),
    children: parseIntIn(params.get("children"), 0, 0, 8),
    infants: parseIntIn(params.get("infants"), 0, 0, 4),
    cabin,
  };
}
