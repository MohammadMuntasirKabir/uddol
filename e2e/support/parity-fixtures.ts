/**
 * Deterministic fixtures for the extended Uddol API parity contract.
 *
 * Contract reference: docs/reverse-engineering/17-fastapi-parity-contract.md.
 * Everything here is small, synthetic and deterministic; no real provider data
 * or reference-site payloads. `mock-api.ts` imports these helpers to serve the
 * new auth, search-session, content, catalog, vertical, account and booking
 * routes without changing the legacy handlers.
 */

export type Money = { amount: number; currency: string };

export type FareBucket = { count: number; unit: number; subtotal: number };

export type FareBreakdown = {
  adults: FareBucket;
  children: FareBucket;
  infants: FareBucket;
};

export type Capabilities = {
  search: boolean;
  sampleSearch: boolean;
  calendar: boolean;
  fareRules: boolean;
  booking: boolean;
  payment: boolean;
  account: boolean;
  reset: boolean;
  individualSignup: boolean;
  twoFactor: boolean;
  social: boolean;
  content: boolean;
  hotels: boolean;
  tours: boolean;
  visa: boolean;
  multiCity: boolean;
  fareTypes: string[];
};

export const MOCK_CAPABILITIES: Capabilities = {
  search: true,
  sampleSearch: true,
  calendar: true,
  fareRules: true,
  booking: true,
  payment: true,
  account: true,
  reset: true,
  individualSignup: true,
  twoFactor: true,
  social: true,
  content: true,
  hotels: true,
  tours: true,
  visa: true,
  multiCity: true,
  fareTypes: ["regular", "student", "umrah"],
};

export const MOCK_TOKEN = "test-token-123";
export const MOCK_REFRESH_TOKEN = "mock-refresh-token";
export const MOCK_RESET_TOKEN = "mock-reset-token";
export const MOCK_SEARCH_ID = "mock-search-1";
export const MOCK_OTP = "1234";
export const MOCK_CREATED_AT = "2026-12-30T00:00:00.000Z";
export const SNAPSHOT_VERSION = "mock-catalog-1";
export const SNAPSHOT_UPDATED_AT = MOCK_CREATED_AT;

export function nowIso(): string {
  return new Date().toISOString();
}

export function futureIso(secondsFromNow = 900): string {
  return new Date(Date.now() + Math.max(0, secondsFromNow) * 1000).toISOString();
}

export function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

// ---------------------------------------------------------------------------
// Airports, cities, countries and signup geo
// ---------------------------------------------------------------------------

export type AirportBase = {
  code: string;
  city: string;
  name: string;
  country: string;
  domestic: boolean;
  utcOffsetMinutes: number;
};

export type AirportMaster = AirportBase & {
  icao: string;
  cityId: string;
  countryCode: string;
  region: string;
  lat: number;
  lon: number;
  timezone: string;
  type: "airport" | "city";
  isSelectable: boolean;
  isPopular: boolean;
  aliases: string[];
  updatedAt: string;
};

type AirportMeta = {
  icao: string;
  cityId: string;
  countryCode: string;
  region: string;
  lat: number;
  lon: number;
  timezone: string;
  aliases: string[];
  isPopular: boolean;
};

const AIRPORT_META: Record<string, AirportMeta> = {
  DAC: {
    icao: "VGHS",
    cityId: "bd-dhaka",
    countryCode: "BD",
    region: "South Asia",
    lat: 23.8433,
    lon: 90.3978,
    timezone: "Asia/Dhaka",
    aliases: ["Dacca", "Zia International"],
    isPopular: true,
  },
  CXB: {
    icao: "VGCB",
    cityId: "bd-coxs-bazar",
    countryCode: "BD",
    region: "South Asia",
    lat: 21.4522,
    lon: 91.9639,
    timezone: "Asia/Dhaka",
    aliases: ["Coxs Bazar"],
    isPopular: true,
  },
  CGP: {
    icao: "VGEG",
    cityId: "bd-chattogram",
    countryCode: "BD",
    region: "South Asia",
    lat: 22.2496,
    lon: 91.8133,
    timezone: "Asia/Dhaka",
    aliases: ["Chittagong"],
    isPopular: true,
  },
  ZYL: {
    icao: "VGSY",
    cityId: "bd-sylhet",
    countryCode: "BD",
    region: "South Asia",
    lat: 24.9632,
    lon: 91.8668,
    timezone: "Asia/Dhaka",
    aliases: [],
    isPopular: true,
  },
  BKK: {
    icao: "VTBS",
    cityId: "th-bangkok",
    countryCode: "TH",
    region: "Southeast Asia",
    lat: 13.69,
    lon: 100.7501,
    timezone: "Asia/Bangkok",
    aliases: ["Bangkok"],
    isPopular: true,
  },
  DXB: {
    icao: "OMDB",
    cityId: "ae-dubai",
    countryCode: "AE",
    region: "Middle East",
    lat: 25.2532,
    lon: 55.3657,
    timezone: "Asia/Dubai",
    aliases: ["Dubai"],
    isPopular: true,
  },
};

const COUNTRY_CODE_BY_NAME: Record<string, string> = {
  Bangladesh: "BD",
  Thailand: "TH",
  "United Arab Emirates": "AE",
  India: "IN",
  "Saudi Arabia": "SA",
  Malaysia: "MY",
  Singapore: "SG",
  "United Kingdom": "GB",
};

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "unknown"
  );
}

export function buildAirportMaster(base: AirportBase): AirportMaster {
  const code = base.code.toUpperCase();
  const meta = AIRPORT_META[code];
  const countryCode = meta?.countryCode ?? COUNTRY_CODE_BY_NAME[base.country] ?? "XX";
  return {
    code,
    name: base.name,
    city: base.city,
    cityId: meta?.cityId ?? `${countryCode.toLowerCase()}-${slugify(base.city)}`,
    country: base.country,
    countryCode,
    region: meta?.region ?? "Other",
    domestic: base.domestic,
    lat: meta?.lat ?? 0,
    lon: meta?.lon ?? 0,
    timezone: meta?.timezone ?? "UTC",
    utcOffsetMinutes: base.utcOffsetMinutes,
    icao: meta?.icao ?? `${code}X`,
    type: "airport",
    isSelectable: true,
    isPopular: meta?.isPopular ?? false,
    aliases: meta?.aliases ?? [],
    updatedAt: SNAPSHOT_UPDATED_AT,
  };
}

const DEFAULT_AIRPORTS: AirportBase[] = [
  { code: "DAC", city: "Dhaka", name: "Hazrat Shahjalal International", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "CXB", city: "Cox's Bazar", name: "Cox's Bazar", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "CGP", city: "Chattogram", name: "Shah Amanat International", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "ZYL", city: "Sylhet", name: "Osmani International", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "BKK", city: "Bangkok", name: "Suvarnabhumi", country: "Thailand", domestic: false, utcOffsetMinutes: 420 },
  { code: "DXB", city: "Dubai", name: "Dubai International", country: "United Arab Emirates", domestic: false, utcOffsetMinutes: 240 },
];

export const AIRPORT_MASTER: AirportMaster[] = DEFAULT_AIRPORTS.map(buildAirportMaster);

export const AIRPORT_MASTER_BY_CODE: Record<string, AirportMaster> = Object.fromEntries(
  AIRPORT_MASTER.map((airport) => [airport.code, airport]),
);

export type CityNode = {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  airportCodes: string[];
  airportCount: number;
  isSelectable: boolean;
};

export function buildCityNodes(airports: AirportBase[]): CityNode[] {
  const byKey = new Map<string, CityNode>();
  for (const base of airports) {
    const master = buildAirportMaster(base);
    const key = `${master.countryCode}:${master.city}`;
    const existing = byKey.get(key);
    if (existing) {
      if (!existing.airportCodes.includes(master.code)) {
        existing.airportCodes.push(master.code);
        existing.airportCount = existing.airportCodes.length;
      }
      continue;
    }
    byKey.set(key, {
      id: master.cityId,
      city: master.city,
      country: master.country,
      countryCode: master.countryCode,
      airportCodes: [master.code],
      airportCount: 1,
      isSelectable: true,
    });
  }
  return [...byKey.values()];
}

export type CountryRow = { code: string; name: string; region: string; airportCount: number };

export function buildCountryRows(airports: AirportBase[]): CountryRow[] {
  const byCode = new Map<string, CountryRow>();
  for (const base of airports) {
    const master = buildAirportMaster(base);
    const existing = byCode.get(master.countryCode);
    if (existing) {
      existing.airportCount += 1;
      continue;
    }
    byCode.set(master.countryCode, {
      code: master.countryCode,
      name: master.country,
      region: master.region,
      airportCount: 1,
    });
  }
  return [...byCode.values()].sort(
    (a, b) => b.airportCount - a.airportCount || a.name.localeCompare(b.name),
  );
}

export const CITIES: CityNode[] = buildCityNodes(AIRPORT_MASTER);
export const COUNTRIES: CountryRow[] = buildCountryRows(AIRPORT_MASTER);

export type GeoCountry = { code: string; name: string; iso3: string; dialCode: string };
export type GeoCity = { id: string; name: string; countryCode: string };

export const GEO_COUNTRIES: GeoCountry[] = [
  { code: "BD", name: "Bangladesh", iso3: "BGD", dialCode: "+880" },
  { code: "TH", name: "Thailand", iso3: "THA", dialCode: "+66" },
  { code: "AE", name: "United Arab Emirates", iso3: "ARE", dialCode: "+971" },
  { code: "IN", name: "India", iso3: "IND", dialCode: "+91" },
  { code: "SA", name: "Saudi Arabia", iso3: "SAU", dialCode: "+966" },
  { code: "MY", name: "Malaysia", iso3: "MYS", dialCode: "+60" },
  { code: "SG", name: "Singapore", iso3: "SGP", dialCode: "+65" },
  { code: "GB", name: "United Kingdom", iso3: "GBR", dialCode: "+44" },
];

export const GEO_CITIES: GeoCity[] = [
  { id: "bd-dhaka", name: "Dhaka", countryCode: "BD" },
  { id: "bd-chattogram", name: "Chattogram", countryCode: "BD" },
  { id: "bd-coxs-bazar", name: "Cox's Bazar", countryCode: "BD" },
  { id: "bd-sylhet", name: "Sylhet", countryCode: "BD" },
  { id: "bd-khulna", name: "Khulna", countryCode: "BD" },
  { id: "bd-rajshahi", name: "Rajshahi", countryCode: "BD" },
  { id: "th-bangkok", name: "Bangkok", countryCode: "TH" },
  { id: "th-phuket", name: "Phuket", countryCode: "TH" },
  { id: "ae-dubai", name: "Dubai", countryCode: "AE" },
  { id: "ae-abu-dhabi", name: "Abu Dhabi", countryCode: "AE" },
  { id: "in-delhi", name: "Delhi", countryCode: "IN" },
  { id: "in-mumbai", name: "Mumbai", countryCode: "IN" },
  { id: "sa-jeddah", name: "Jeddah", countryCode: "SA" },
  { id: "sa-riyadh", name: "Riyadh", countryCode: "SA" },
  { id: "my-kuala-lumpur", name: "Kuala Lumpur", countryCode: "MY" },
  { id: "sg-singapore", name: "Singapore", countryCode: "SG" },
  { id: "gb-london", name: "London", countryCode: "GB" },
];

// ---------------------------------------------------------------------------
// Flight itinerary, fare family and rules helpers
// ---------------------------------------------------------------------------

export type AirlineRef = { code: string; name: string; color: string };

export type FlightEndpoint = { airport: string; city: string; at: string };

export type FlightSegment = {
  carrier: string;
  marketingCarrier: string;
  flightNumber: string;
  aircraft: string;
  from: string;
  to: string;
  departAt: string;
  arriveAt: string;
  terminalFrom?: string;
  terminalTo?: string;
  durationMinutes: number;
  layoverMinutes?: number;
};

export type ItineraryLeg = {
  departure: FlightEndpoint;
  arrival: FlightEndpoint;
  durationMinutes: number;
  stops: number;
  stopAirports: string[];
  segments: FlightSegment[];
};

export type FareFamily = {
  fareId: string;
  brandName: string;
  fareName: string;
  cabin: string;
  bookingCode: string;
  fareBasis: string;
  refundable: boolean;
  changeable: boolean;
  baggage: { carryOnKg: number; checkedKg: number; pieces: number };
  price: Money;
  totalPrice: Money;
  fareBreakdown: FareBreakdown;
  rules: {
    refund: { allowed: boolean; feeFrom: number };
    change: { allowed: boolean; feeFrom: number };
  };
  seatsLeft: number;
  expiresAt: string;
};

export type ItineraryLike = {
  id: string;
  airline: AirlineRef;
  flightNumber: string;
  departure: FlightEndpoint;
  arrival: FlightEndpoint;
  durationMinutes: number;
  stops: number;
  stopAirports: string[];
  cabin: string;
  fareName: string;
  refundable: boolean;
  baggageKg: number;
  price: Money;
  totalPrice: Money;
  fareBreakdown?: FareBreakdown;
  segments?: FlightSegment[];
  fareFamilies?: FareFamily[];
  legs?: ItineraryLeg[];
  expiresAt?: string;
  searchId?: string;
  legIndex?: number;
};

export type SearchLeg = {
  from: string;
  to: string;
  depart: string;
  fromType?: "airport" | "city";
  toType?: "airport" | "city";
};

export type SearchCriteria = {
  tripType: "one_way" | "round_trip" | "multi_city";
  legs: SearchLeg[];
  returnDate?: string | null;
  adults: number;
  children: number;
  infants: number;
  cabin: string;
  fareType?: string;
  currency: string;
};

export type Facets = {
  price: { min: number; max: number };
  stops: { value: number; count: number }[];
  airlines: { code: string; name: string; count: number; minPrice: number }[];
  departWindows: { key: string; count: number }[];
  refundable: { value: boolean; count: number }[];
  baggage: { kg: number; count: number }[];
};

type FareFamilyDef = {
  key: string;
  brandName: string;
  fareName: string;
  offset: number;
  refundable: boolean;
  changeable: boolean;
  cancelFee: number;
  changeFee: number;
  checkedKg: number;
  carryOnKg: number;
  pieces: number;
  bookingCode: string;
  fareBasisPrefix: string;
  seatsLeft: number;
};

export const FARE_FAMILY_DEFS: FareFamilyDef[] = [
  {
    key: "saver",
    brandName: "Saver",
    fareName: "Saver",
    offset: 0,
    refundable: false,
    changeable: false,
    cancelFee: 0,
    changeFee: 0,
    checkedKg: 20,
    carryOnKg: 7,
    pieces: 1,
    bookingCode: "Q",
    fareBasisPrefix: "SVR",
    seatsLeft: 9,
  },
  {
    key: "smart",
    brandName: "Smart",
    fareName: "Smart",
    offset: 450,
    refundable: false,
    changeable: true,
    cancelFee: 0,
    changeFee: 1500,
    checkedKg: 20,
    carryOnKg: 7,
    pieces: 1,
    bookingCode: "M",
    fareBasisPrefix: "SMT",
    seatsLeft: 7,
  },
  {
    key: "flex",
    brandName: "Flex",
    fareName: "Flex",
    offset: 950,
    refundable: true,
    changeable: true,
    cancelFee: 2500,
    changeFee: 1000,
    checkedKg: 30,
    carryOnKg: 7,
    pieces: 2,
    bookingCode: "Y",
    fareBasisPrefix: "FLX",
    seatsLeft: 5,
  },
  {
    key: "premium-flex",
    brandName: "Premium Flex",
    fareName: "Premium Flex",
    offset: 1800,
    refundable: true,
    changeable: true,
    cancelFee: 1500,
    changeFee: 0,
    checkedKg: 40,
    carryOnKg: 10,
    pieces: 2,
    bookingCode: "Y",
    fareBasisPrefix: "PRM",
    seatsLeft: 3,
  },
];

function roundToTen(value: number): number {
  return Math.round(value / 10) * 10;
}

export function fareFamilyKeyFromId(fareId: string): string {
  for (const def of FARE_FAMILY_DEFS) {
    if (fareId.endsWith(`-${def.key}`)) return def.key;
  }
  return "saver";
}

export function fareFamilyDef(key: string): FareFamilyDef {
  return FARE_FAMILY_DEFS.find((def) => def.key === key) ?? FARE_FAMILY_DEFS[0];
}

export function fareBasisFor(itineraryId: string, key: string): string {
  const def = fareFamilyDef(key);
  const compact = itineraryId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  return `${def.fareBasisPrefix}${compact.slice(0, 4).padEnd(4, "X")}`;
}

export function buildFareFamilies(
  itinerary: Pick<ItineraryLike, "id" | "price" | "cabin" | "fareBreakdown">,
  expiresAt = futureIso(600),
): FareFamily[] {
  const currency = itinerary.price.currency;
  const baseAmount = itinerary.price.amount;
  const adultCount = itinerary.fareBreakdown?.adults.count ?? 1;
  return FARE_FAMILY_DEFS.map((def) => {
    const amount = roundToTen(baseAmount + def.offset);
    return {
      fareId: `${itinerary.id}-${def.key}`,
      brandName: def.brandName,
      fareName: def.fareName,
      cabin: itinerary.cabin || "economy",
      bookingCode: def.bookingCode,
      fareBasis: fareBasisFor(itinerary.id, def.key),
      refundable: def.refundable,
      changeable: def.changeable,
      baggage: {
        carryOnKg: def.carryOnKg,
        checkedKg: def.checkedKg,
        pieces: def.pieces,
      },
      price: { amount, currency },
      totalPrice: { amount: roundToTen(amount * Math.max(1, adultCount)), currency },
      fareBreakdown: {
        adults: { count: adultCount, unit: amount, subtotal: amount * adultCount },
        children: { count: 0, unit: 0, subtotal: 0 },
        infants: { count: 0, unit: 0, subtotal: 0 },
      },
      rules: {
        refund: { allowed: def.refundable, feeFrom: def.cancelFee },
        change: { allowed: def.changeable, feeFrom: def.changeFee },
      },
      seatsLeft: def.seatsLeft,
      expiresAt,
    };
  });
}

export type FareRules = {
  fareId: string;
  itineraryId: string;
  fareBasis: string;
  bookingCode: string;
  cabin: string;
  refundable: boolean;
  changeable: boolean;
  baggage: {
    segmentIndex: number;
    paxType: "ADT" | "CHD" | "INF";
    carryOnKg: number;
    checkedKg: number;
    pieces: number;
  }[];
  penalties: {
    paxType: "ADT" | "CHD" | "INF";
    type: "cancel" | "change";
    beforeDeparture: number;
    noShow: number;
    currency: string;
  }[];
  breakdown: { paxType: "ADT" | "CHD" | "INF"; base: number; tax: number; total: number; count: number }[];
  source: "mock" | "provider";
  expiresAt: string;
};

export function buildFareRules(
  fareId: string,
  options: {
    itineraryId?: string;
    price?: Money;
    family?: FareFamily;
    segments?: number;
    expiresAt?: string;
  } = {},
): FareRules {
  const key = options.family ? fareFamilyKeyFromId(options.family.fareId) : fareFamilyKeyFromId(fareId);
  const def = fareFamilyDef(key);
  const suffix = `-${def.key}`;
  const itineraryId =
    options.itineraryId ??
    options.family?.fareId.replace(new RegExp(`${suffix}$`), "") ??
    fareId.replace(new RegExp(`${suffix}$`), "");
  const amount = options.family?.price.amount ?? options.price?.amount ?? roundToTen(4690 + def.offset);
  const currency = options.family?.price.currency ?? options.price?.currency ?? "BDT";
  const refundable = options.family?.refundable ?? def.refundable;
  const changeable = options.family?.changeable ?? def.changeable;
  const baggageDef = options.family?.baggage ?? {
    carryOnKg: def.carryOnKg,
    checkedKg: def.checkedKg,
    pieces: def.pieces,
  };
  const expiry = options.expiresAt ?? futureIso(600);
  const segmentCount = Math.max(1, options.segments ?? 1);
  const paxTypes: ("ADT" | "CHD" | "INF")[] = ["ADT", "CHD", "INF"];
  const baggage = [];
  for (let segmentIndex = 0; segmentIndex < segmentCount; segmentIndex += 1) {
    for (const paxType of paxTypes) {
      baggage.push({
        segmentIndex,
        paxType,
        carryOnKg: baggageDef.carryOnKg,
        checkedKg: baggageDef.checkedKg,
        pieces: baggageDef.pieces,
      });
    }
  }
  const cancelFee = refundable ? def.cancelFee : amount;
  const changeFee = changeable ? def.changeFee : amount;
  const penalties = paxTypes.flatMap((paxType) => {
    const scale = paxType === "ADT" ? 1 : paxType === "CHD" ? 0.75 : 0.1;
    return [
      {
        paxType,
        type: "cancel" as const,
        beforeDeparture: roundToTen(cancelFee * scale),
        noShow: roundToTen((cancelFee + 1000) * scale),
        currency,
      },
      {
        paxType,
        type: "change" as const,
        beforeDeparture: roundToTen(changeFee * scale),
        noShow: roundToTen((changeFee + 1000) * scale),
        currency,
      },
    ];
  });
  const base = roundToTen(amount * 0.85);
  const tax = amount - base;
  return {
    fareId,
    itineraryId,
    fareBasis: options.family?.fareBasis ?? fareBasisFor(itineraryId, key),
    bookingCode: options.family?.bookingCode ?? def.bookingCode,
    cabin: options.family?.cabin ?? "economy",
    refundable,
    changeable,
    baggage,
    penalties,
    breakdown: [
      { paxType: "ADT", base, tax, total: amount, count: 1 },
      { paxType: "CHD", base: 0, tax: 0, total: 0, count: 0 },
      { paxType: "INF", base: 0, tax: 0, total: 0, count: 0 },
    ],
    source: "mock",
    expiresAt: expiry,
  };
}

function parseNaiveDateTime(value: string): number {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return Date.parse(value);
  return Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? "0"),
  );
}

function formatNaiveDateTime(epochMs: number): string {
  const date = new Date(epochMs);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(
    date.getUTCHours(),
  )}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

function aircraftFor(code: string): string {
  if (code === "2A") return "ATR72";
  if (code === "BG" || code === "BS") return "738";
  return "320";
}

export function buildSegments(
  itinerary: Pick<
    ItineraryLike,
    "id" | "airline" | "flightNumber" | "departure" | "arrival" | "durationMinutes" | "stops" | "stopAirports"
  >,
): FlightSegment[] {
  const aircraft = aircraftFor(itinerary.airline.code);
  const stopAirports = itinerary.stops > 0 ? itinerary.stopAirports.slice(0, itinerary.stops) : [];
  const points = [itinerary.departure.airport, ...stopAirports, itinerary.arrival.airport];
  const segmentCount = points.length - 1;
  if (segmentCount <= 1) {
    return [
      {
        carrier: itinerary.airline.code,
        marketingCarrier: itinerary.airline.code,
        flightNumber: itinerary.flightNumber,
        aircraft,
        from: itinerary.departure.airport,
        to: itinerary.arrival.airport,
        departAt: itinerary.departure.at,
        arriveAt: itinerary.arrival.at,
        terminalFrom: "1",
        terminalTo: "1",
        durationMinutes: itinerary.durationMinutes,
      },
    ];
  }
  const layoverMinutes = 35;
  const airMinutes = Math.max(10, itinerary.durationMinutes - layoverMinutes * (segmentCount - 1));
  const baseSegmentMinutes = Math.floor(airMinutes / segmentCount);
  const segments: FlightSegment[] = [];
  let cursor = parseNaiveDateTime(itinerary.departure.at);
  for (let index = 0; index < segmentCount; index += 1) {
    const minutes =
      index === segmentCount - 1
        ? airMinutes - baseSegmentMinutes * (segmentCount - 1)
        : baseSegmentMinutes;
    const depart = cursor;
    const arrive = depart + minutes * 60_000;
    segments.push({
      carrier: itinerary.airline.code,
      marketingCarrier: itinerary.airline.code,
      flightNumber: itinerary.flightNumber,
      aircraft,
      from: points[index],
      to: points[index + 1],
      departAt: formatNaiveDateTime(depart),
      arriveAt: formatNaiveDateTime(arrive),
      terminalFrom: "1",
      terminalTo: "1",
      durationMinutes: minutes,
      ...(index > 0 ? { layoverMinutes } : {}),
    });
    cursor = arrive + layoverMinutes * 60_000;
  }
  return segments;
}

export function buildLegs(itinerary: ItineraryLike, segments = buildSegments(itinerary)): ItineraryLeg[] {
  return [
    {
      departure: itinerary.departure,
      arrival: itinerary.arrival,
      durationMinutes: itinerary.durationMinutes,
      stops: itinerary.stops,
      stopAirports: itinerary.stopAirports,
      segments,
    },
  ];
}

// ---------------------------------------------------------------------------
// Filtering, sorting, facets and calendar
// ---------------------------------------------------------------------------

export function parseCsv(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parsePositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function filterItineraries<T extends ItineraryLike>(
  itineraries: T[],
  params: { stops?: string | null; airlines?: string | null; refundable?: string | null; priceMin?: string | null; priceMax?: string | null },
): T[] {
  let result = itineraries.slice();
  const stops = parseCsv(params.stops ?? null)
    .map((value) => Number.parseInt(value, 10))
    .filter((value) => Number.isFinite(value));
  if (stops.length > 0) {
    result = result.filter((itinerary) =>
      stops.some((stop) => (stop >= 2 ? itinerary.stops >= 2 : itinerary.stops === stop)),
    );
  }
  const airlines = parseCsv(params.airlines ?? null).map((code) => code.toUpperCase());
  if (airlines.length > 0) {
    result = result.filter((itinerary) => airlines.includes(itinerary.airline.code.toUpperCase()));
  }
  if (params.refundable === "true" || params.refundable === "false") {
    const wanted = params.refundable === "true";
    result = result.filter((itinerary) => itinerary.refundable === wanted);
  }
  if (params.priceMin) {
    const min = Number(params.priceMin);
    if (Number.isFinite(min)) result = result.filter((itinerary) => itinerary.price.amount >= min);
  }
  if (params.priceMax) {
    const max = Number(params.priceMax);
    if (Number.isFinite(max)) result = result.filter((itinerary) => itinerary.price.amount <= max);
  }
  return result;
}

export function sortItineraries<T extends ItineraryLike>(itineraries: T[], sortBy?: string | null): T[] {
  const value = (sortBy ?? "").toLowerCase();
  if (!value) return itineraries.slice();
  const byPrice = (a: T, b: T) =>
    a.price.amount - b.price.amount || a.departure.at.localeCompare(b.departure.at);
  if (value === "cheapest") return itineraries.slice().sort(byPrice);
  if (value === "fastest") {
    return itineraries
      .slice()
      .sort(
        (a, b) => a.durationMinutes - b.durationMinutes || byPrice(a, b),
      );
  }
  if (value === "earliest") {
    return itineraries
      .slice()
      .sort((a, b) => a.departure.at.localeCompare(b.departure.at) || byPrice(a, b));
  }
  if (value === "best") {
    const maxPrice = Math.max(1, ...itineraries.map((item) => item.price.amount));
    const maxDuration = Math.max(1, ...itineraries.map((item) => item.durationMinutes));
    const score = (item: T) =>
      0.6 * (item.price.amount / maxPrice) +
      0.3 * (item.durationMinutes / maxDuration) +
      0.1 * (Math.min(2, item.stops) / 2);
    return itineraries.slice().sort((a, b) => score(a) - score(b) || byPrice(a, b));
  }
  return itineraries.slice();
}

export function buildFacets(itineraries: ItineraryLike[]): Facets {
  const prices = itineraries.map((itinerary) => itinerary.price.amount);
  const price = prices.length
    ? { min: Math.min(...prices), max: Math.max(...prices) }
    : { min: 0, max: 0 };
  const stopsMap = new Map<number, number>();
  const airlinesMap = new Map<string, { code: string; name: string; count: number; minPrice: number }>();
  const windows = [
    { key: "00-06", count: 0 },
    { key: "06-12", count: 0 },
    { key: "12-18", count: 0 },
    { key: "18-24", count: 0 },
  ];
  const refundable = [
    { value: true, count: 0 },
    { value: false, count: 0 },
  ];
  const baggageMap = new Map<number, number>();
  for (const itinerary of itineraries) {
    stopsMap.set(itinerary.stops, (stopsMap.get(itinerary.stops) ?? 0) + 1);
    const airline = airlinesMap.get(itinerary.airline.code);
    if (airline) {
      airline.count += 1;
      airline.minPrice = Math.min(airline.minPrice, itinerary.price.amount);
    } else {
      airlinesMap.set(itinerary.airline.code, {
        code: itinerary.airline.code,
        name: itinerary.airline.name,
        count: 1,
        minPrice: itinerary.price.amount,
      });
    }
    const hour = Number((itinerary.departure.at.split("T")[1] ?? "00:00").slice(0, 2));
    const windowIndex = Number.isFinite(hour) ? Math.min(3, Math.max(0, Math.floor(hour / 6))) : 0;
    windows[windowIndex].count += 1;
    const refundableFacet = refundable.find((item) => item.value === itinerary.refundable);
    if (refundableFacet) refundableFacet.count += 1;
    baggageMap.set(itinerary.baggageKg, (baggageMap.get(itinerary.baggageKg) ?? 0) + 1);
  }
  return {
    price,
    stops: [...stopsMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([value, count]) => ({ value, count })),
    airlines: [...airlinesMap.values()].sort(
      (a, b) => a.minPrice - b.minPrice || a.code.localeCompare(b.code),
    ),
    departWindows: windows,
    refundable,
    baggage: [...baggageMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([kg, count]) => ({ kg, count })),
  };
}

export function paginate<T>(
  items: T[],
  pageValue: string | null | undefined,
  limitValue: string | null | undefined,
  defaultLimit = 20,
): { items: T[]; total: number; page: number; limit: number } {
  const page = parsePositiveInt(pageValue ?? null, 1);
  const limit = Math.min(100, parsePositiveInt(limitValue ?? null, defaultLimit));
  const start = (page - 1) * limit;
  return { items: items.slice(start, start + limit), total: items.length, page, limit };
}

function parseIsoDate(value: string): Date {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date(Date.UTC(2027, 2, 10)) : parsed;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

function formatIsoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export type CalendarDay = { date: string; minTotal: number; available: boolean; isHoliday: boolean };

export type FareCalendar = {
  from: string;
  to: string;
  tripType: string;
  currency: string;
  days: CalendarDay[];
  cheapestDate: string | null;
  sampleData: boolean;
};

export function buildCalendar(params: {
  from: string;
  to: string;
  departStart: string;
  departEnd?: string | null;
  tripType?: string;
  adults?: number;
  children?: number;
  infants?: number;
}): FareCalendar {
  const departStart = parseIsoDate(params.departStart);
  const windowStart = addDays(departStart, -3);
  let windowEnd = params.departEnd ? parseIsoDate(params.departEnd) : addDays(departStart, 10);
  windowEnd = addDays(windowStart, 13) < windowEnd ? addDays(windowStart, 13) : windowEnd;
  windowEnd = windowEnd < addDays(windowStart, 6) ? addDays(windowStart, 6) : windowEnd;
  const tripType = params.tripType === "round_trip" ? "round_trip" : "one_way";
  const adults = Math.max(1, params.adults ?? 1);
  const children = Math.max(0, params.children ?? 0);
  const infants = Math.max(0, params.infants ?? 0);
  const baseUnit = tripType === "round_trip" ? 4150 + 4100 : 4150;
  const days: CalendarDay[] = [];
  for (let cursor = windowStart, index = 0; cursor <= windowEnd; cursor = addDays(cursor, 1), index += 1) {
    const date = formatIsoDate(cursor);
    const variation = ((index + 1) * 137 + cursor.getUTCDate() * 29) % 900;
    const unit = roundToTen(baseUnit + variation);
    const minTotal = roundToTen(
      unit * adults + unit * 0.75 * children + unit * 0.1 * infants,
    );
    days.push({ date, minTotal, available: true, isHoliday: false });
  }
  const cheapest = days.reduce(
    (best, day) => (best === null || day.minTotal < best.minTotal ? day : best),
    null as CalendarDay | null,
  );
  return {
    from: params.from.toUpperCase(),
    to: params.to.toUpperCase(),
    tripType,
    currency: "BDT",
    days,
    cheapestDate: cheapest?.date ?? null,
    sampleData: true,
  };
}

// ---------------------------------------------------------------------------
// Auth, account, travellers and booking fixtures
// ---------------------------------------------------------------------------

export type AuthUserFixture = {
  email: string;
  title?: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  accountType?: "agency" | "individual";
  emailVerified?: boolean;
};

export const DEFAULT_USER: AuthUserFixture = {
  email: "qa.tester@example.com",
  title: "MR",
  firstName: "Qa",
  lastName: "Tester",
  companyName: "Example Travel",
  accountType: "agency",
  emailVerified: true,
};

export type AccountProfile = {
  user: AuthUserFixture;
  mobile?: string;
  address?: string;
  geo?: { division: string; district: string; zone: string; zip: string };
  agency?: {
    tradeLicenseNumber: string;
    civilAviationLicenseNumber: string;
    iataNumber?: string;
    currency?: string;
  };
  createdAt?: string;
};

export const DEFAULT_ACCOUNT: AccountProfile = {
  user: DEFAULT_USER,
  mobile: "1712345678",
  address: "12 Test Road, Dhanmondi",
  geo: { division: "DHAKA", district: "DHAKA", zone: "DHANMONDI", zip: "1209" },
  agency: {
    tradeLicenseNumber: "TL-12345",
    civilAviationLicenseNumber: "CA-54321",
    iataNumber: "MOCK-IATA",
    currency: "BDT",
  },
  createdAt: MOCK_CREATED_AT,
};

export function buildLoginData(options: { remember?: boolean; user?: AuthUserFixture } = {}) {
  const remember = Boolean(options.remember);
  return {
    access_token: MOCK_TOKEN,
    token: MOCK_TOKEN,
    token_type: "bearer",
    expires_at: futureIso(remember ? 30 * 24 * 60 * 60 : 3600),
    refresh_token: MOCK_REFRESH_TOKEN,
    remember,
    user: options.user ?? DEFAULT_USER,
  };
}

export function buildSessionData(user: AuthUserFixture = DEFAULT_USER) {
  return {
    user,
    expiresAt: futureIso(3600),
    issuedAt: nowIso(),
  };
}

export function buildSocialLoginData(provider: string) {
  const label = provider.charAt(0).toUpperCase() + provider.slice(1).toLowerCase();
  return {
    access_token: MOCK_TOKEN,
    token: MOCK_TOKEN,
    token_type: "bearer",
    expires_at: futureIso(3600),
    refresh_token: MOCK_REFRESH_TOKEN,
    user: {
      email: `demo.${provider.toLowerCase()}@example.com`,
      firstName: "Demo",
      lastName: label,
      accountType: "individual" as const,
      emailVerified: true,
    },
  };
}

export type Passenger = {
  type: "adult" | "child" | "infant";
  title: "MR" | "MRS" | "MS" | "DR";
  firstName: string;
  lastName: string;
  gender?: "M" | "F" | "O";
  dateOfBirth: string;
  nationality: string;
  mobile?: string;
  passport?: { number: string; expiry: string; issueCountry: string };
  frequentFlyer?: string;
  meal?: string;
  wheelchair?: boolean;
  seatPreference?: string;
};

export type Contact = { email: string; mobile: string; countryCode: string };

export const DEFAULT_PASSENGER: Passenger = {
  type: "adult",
  title: "MR",
  firstName: "Qa",
  lastName: "Tester",
  gender: "M",
  dateOfBirth: "1990-01-01",
  nationality: "BD",
  mobile: "1712345678",
};

export const DEFAULT_CONTACT: Contact = {
  email: "qa.tester@example.com",
  mobile: "1712345678",
  countryCode: "+880",
};

export type Traveller = Passenger & { travellerId: string; createdAt: string };

export const SEED_TRAVELLERS: Traveller[] = [
  {
    travellerId: "mock-traveller-seed",
    ...DEFAULT_PASSENGER,
    createdAt: MOCK_CREATED_AT,
  },
];

// ---------------------------------------------------------------------------
// Content, verticals and add-ons
// ---------------------------------------------------------------------------

export type Offer = {
  id: string;
  slug: string;
  type: "flight" | "hotel" | "tour" | "visa" | "bank";
  title: string;
  body: string;
  promoCode?: string;
  validFrom?: string;
  validUntil?: string;
  imageUrl?: string;
  cta: { label: string; href: string };
  terms?: string;
};

export const OFFERS: Offer[] = [
  {
    id: "offer-flight-sample",
    slug: "flight-sample",
    type: "flight",
    title: "Sample flight offer",
    body: "A deterministic sample offer for flight search fixtures.",
    promoCode: "FLY10",
    validFrom: "2026-12-01",
    validUntil: "2027-12-31",
    imageUrl: "/images/offers/flight-sample.jpg",
    cta: {
      label: "Search flights",
      href: "/flights/search?from=DAC&to=CXB&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
    },
    terms: "Sample data for development and tests only.",
  },
  {
    id: "offer-hotel-sample",
    slug: "hotel-sample",
    type: "hotel",
    title: "Sample stay offer",
    body: "A deterministic sample offer for hotel listing fixtures.",
    promoCode: "STAY15",
    validFrom: "2026-12-01",
    validUntil: "2027-12-31",
    imageUrl: "/images/offers/hotel-sample.jpg",
    cta: { label: "Explore stays", href: "/hotels" },
    terms: "Sample data for development and tests only.",
  },
  {
    id: "offer-visa-sample",
    slug: "visa-sample",
    type: "visa",
    title: "Sample visa offer",
    body: "A deterministic sample offer for visa listing fixtures.",
    promoCode: "VISA5",
    validFrom: "2026-12-01",
    validUntil: "2027-12-31",
    imageUrl: "/images/offers/visa-sample.jpg",
    cta: { label: "View visas", href: "/visa" },
    terms: "Sample data for development and tests only.",
  },
  {
    id: "offer-bank-sample",
    slug: "bank-sample",
    type: "bank",
    title: "Sample bank offer",
    body: "A deterministic sample offer for card and bank promo fixtures.",
    validFrom: "2026-12-01",
    validUntil: "2027-12-31",
    imageUrl: "/images/offers/bank-sample.jpg",
    cta: { label: "See details", href: "/offers/bank-sample" },
    terms: "Sample data for development and tests only.",
  },
];

export type HomeContent = {
  version: string;
  generatedAt: string;
  banners: { id: string; imageUrl: string; targetUrl: string; alt: string; placement: string }[];
  offers: Offer[];
  destinations: {
    code: string;
    city: string;
    country: string;
    fromPrice: number;
    currency: string;
    imageUrl?: string;
    href: string;
  }[];
  topAirlines: { code: string; name: string; logoUrl?: string }[];
  hotDeals: { id: string; title: string; body?: string; cta: { label: string; href: string } }[];
  trust: { licences: { label: string; number: string }[]; paymentMethods: string[] };
  sampleData: boolean;
};

export const HOME_CONTENT: HomeContent = {
  version: "mock-content-1",
  generatedAt: MOCK_CREATED_AT,
  banners: [
    {
      id: "banner-sample-1",
      imageUrl: "/images/banners/sample-1.jpg",
      targetUrl:
        "/flights/search?from=DAC&to=CXB&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
      alt: "Sample flight deals",
      placement: "home-hero",
    },
  ],
  offers: OFFERS,
  destinations: [
    {
      code: "CXB",
      city: "Cox's Bazar",
      country: "Bangladesh",
      fromPrice: 4150,
      currency: "BDT",
      imageUrl: "/images/destinations/cxb.jpg",
      href: "/flights/search?from=DAC&to=CXB&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
    },
    {
      code: "CGP",
      city: "Chattogram",
      country: "Bangladesh",
      fromPrice: 4450,
      currency: "BDT",
      imageUrl: "/images/destinations/cgp.jpg",
      href: "/flights/search?from=DAC&to=CGP&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
    },
    {
      code: "ZYL",
      city: "Sylhet",
      country: "Bangladesh",
      fromPrice: 4690,
      currency: "BDT",
      imageUrl: "/images/destinations/zyl.jpg",
      href: "/flights/search?from=DAC&to=ZYL&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
    },
    {
      code: "BKK",
      city: "Bangkok",
      country: "Thailand",
      fromPrice: 28900,
      currency: "BDT",
      imageUrl: "/images/destinations/bkk.jpg",
      href: "/flights/search?from=DAC&to=BKK&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
    },
  ],
  topAirlines: [
    { code: "BG", name: "Biman Bangladesh Airlines" },
    { code: "BS", name: "US-Bangla Airlines" },
    { code: "2A", name: "Air Astra" },
  ],
  hotDeals: [
    {
      id: "deal-sample-1",
      title: "Dhaka to Cox's Bazar from BDT 4,150",
      body: "Sample one-way fare for the fixture route.",
      cta: {
        label: "View deal",
        href: "/flights/search?from=DAC&to=CXB&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy",
      },
    },
  ],
  trust: {
    licences: [
      { label: "Trade licence", number: "TL-12345" },
      { label: "Civil aviation licence", number: "CA-54321" },
    ],
    paymentMethods: ["bKash", "Nagad", "Rocket", "Visa", "Mastercard"],
  },
  sampleData: true,
};

export type VerticalListing = {
  id: string;
  kind: "hotel" | "tour" | "visa";
  title: string;
  city?: string;
  country: string;
  nights?: number;
  rating?: number;
  priceFrom: Money;
  imageUrl?: string;
  href: string;
  tags: string[];
};

export const HOTELS: VerticalListing[] = [
  {
    id: "mock-hotel-sea",
    kind: "hotel",
    title: "Sample Seaside Resort",
    city: "Cox's Bazar",
    country: "Bangladesh",
    rating: 4.5,
    priceFrom: { amount: 6500, currency: "BDT" },
    imageUrl: "/images/hotels/mock-hotel-sea.jpg",
    href: "/stays/mock-hotel-sea",
    tags: ["Beachfront", "Breakfast included"],
  },
  {
    id: "mock-hotel-city",
    kind: "hotel",
    title: "Sample City Suites",
    city: "Dhaka",
    country: "Bangladesh",
    rating: 4.2,
    priceFrom: { amount: 5400, currency: "BDT" },
    imageUrl: "/images/hotels/mock-hotel-city.jpg",
    href: "/stays/mock-hotel-city",
    tags: ["City centre", "Airport transfer"],
  },
  {
    id: "mock-hotel-river",
    kind: "hotel",
    title: "Sample Riverside Inn",
    city: "Chattogram",
    country: "Bangladesh",
    rating: 4.0,
    priceFrom: { amount: 4800, currency: "BDT" },
    imageUrl: "/images/hotels/mock-hotel-river.jpg",
    href: "/stays/mock-hotel-river",
    tags: ["Family friendly", "Free parking"],
  },
];

export const TOURS: VerticalListing[] = [
  {
    id: "mock-tour-coxs-3n",
    kind: "tour",
    title: "Cox's Bazar 3-night sample package",
    city: "Cox's Bazar",
    country: "Bangladesh",
    nights: 3,
    rating: 4.4,
    priceFrom: { amount: 18500, currency: "BDT" },
    imageUrl: "/images/tours/mock-tour-coxs-3n.jpg",
    href: "/tours/mock-tour-coxs-3n",
    tags: ["Beach", "Breakfast", "Transfer"],
  },
  {
    id: "mock-tour-sylhet-2n",
    kind: "tour",
    title: "Sylhet tea garden 2-night sample package",
    city: "Sylhet",
    country: "Bangladesh",
    nights: 2,
    rating: 4.1,
    priceFrom: { amount: 12900, currency: "BDT" },
    imageUrl: "/images/tours/mock-tour-sylhet-2n.jpg",
    href: "/tours/mock-tour-sylhet-2n",
    tags: ["Nature", "Breakfast"],
  },
  {
    id: "mock-tour-bangkok-4n",
    kind: "tour",
    title: "Bangkok 4-night sample package",
    city: "Bangkok",
    country: "Thailand",
    nights: 4,
    rating: 4.3,
    priceFrom: { amount: 46900, currency: "BDT" },
    imageUrl: "/images/tours/mock-tour-bangkok-4n.jpg",
    href: "/tours/mock-tour-bangkok-4n",
    tags: ["City", "Breakfast", "Transfer"],
  },
];

export const VISA_LISTINGS: VerticalListing[] = [
  {
    id: "mock-visa-thailand-tourist",
    kind: "visa",
    title: "Thailand tourist visa (sample)",
    country: "Thailand",
    rating: 4.3,
    priceFrom: { amount: 4500, currency: "BDT" },
    imageUrl: "/images/visa/mock-visa-thailand-tourist.jpg",
    href: "/visa/mock-visa-thailand-tourist",
    tags: ["tourist", "e-visa"],
  },
  {
    id: "mock-visa-uae-tourist",
    kind: "visa",
    title: "UAE tourist visa (sample)",
    country: "United Arab Emirates",
    rating: 4.2,
    priceFrom: { amount: 6500, currency: "BDT" },
    imageUrl: "/images/visa/mock-visa-uae-tourist.jpg",
    href: "/visa/mock-visa-uae-tourist",
    tags: ["tourist", "30 days"],
  },
  {
    id: "mock-visa-malaysia-tourist",
    kind: "visa",
    title: "Malaysia tourist visa (sample)",
    country: "Malaysia",
    rating: 4.0,
    priceFrom: { amount: 5200, currency: "BDT" },
    imageUrl: "/images/visa/mock-visa-malaysia-tourist.jpg",
    href: "/visa/mock-visa-malaysia-tourist",
    tags: ["tourist", "e-visa"],
  },
];

export function verticalDetail(kind: "hotel" | "tour" | "visa", listing: VerticalListing) {
  const base = {
    ...listing,
    description: `Deterministic sample ${kind} fixture for ${listing.title}.`,
    highlights: listing.tags.slice(),
    sampleData: true,
  };
  if (kind === "hotel") {
    const amenities = ["Free Wi-Fi", "Breakfast", "Airport transfer"];
    return {
      ...base,
      address: listing.city ? `${listing.city}, ${listing.country}` : listing.country,
      starRating: listing.rating,
      guestRating: listing.rating,
      reviewCount: 42,
      distanceKm: 1.2,
      images: listing.imageUrl ? [listing.imageUrl] : [],
      amenities,
      facilities: amenities.slice(),
      policies: { checkIn: "14:00", checkOut: "12:00", cancellation: "Sample policy." },
      checkIn: "14:00",
      checkOut: "12:00",
      rooms: [
        {
          id: `${listing.id}-deluxe`,
          name: "Deluxe room",
          description: "Sample room with breakfast.",
          pricePerNight: listing.priceFrom,
          price: listing.priceFrom,
          maxGuests: 2,
          breakfastIncluded: true,
          refundable: true,
        },
      ],
    };
  }
  if (kind === "tour") {
    const nights = listing.nights ?? 0;
    const inclusions = ["Accommodation", "Breakfast", "Sample transfers"];
    return {
      ...base,
      category: "holiday",
      isUmrah: false,
      nights,
      days: nights + 1,
      durationNights: nights,
      durationDays: nights + 1,
      reviewCount: 24,
      includes: inclusions.slice(),
      inclusions,
      exclusions: ["Personal expenses"],
      itinerary: [
        { day: 1, title: "Arrival and check-in", description: "Sample arrival day." },
        { day: 2, title: "Sample sightseeing day", description: "Sample sightseeing day." },
      ],
      departures: [{ date: "2027-03-15", price: listing.priceFrom.amount, seatsLeft: 12 }],
      maxGuests: 12,
    };
  }
  const requirements = ["Passport copy", "Photograph", "Bank statement"];
  return {
    ...base,
    countryCode: listing.country === "Thailand" ? "TH" : listing.country === "Malaysia" ? "MY" : "AE",
    visaType: "Tourist Visa",
    entryType: "Single Entry",
    stayDays: 30,
    validityDays: 90,
    processingDays: 5,
    price: listing.priceFrom.amount,
    fees: { service: 600, government: listing.priceFrom.amount - 600 },
    requiredDocuments: requirements.slice(),
    requirements,
    documents: requirements.slice(),
    steps: [
      "Choose the visa service and review the checklist.",
      "Complete the application and upload documents.",
      "Pay the fee and receive the sample approval.",
    ],
  };
}

export type AddOnCatalogItem = { code: string; type: string; label: string; price: number; currency: string };

export const ADD_ON_CATALOG: AddOnCatalogItem[] = [
  { code: "extra_baggage", type: "baggage", label: "Extra 15 kg checked baggage", price: 1200, currency: "BDT" },
  { code: "meal", type: "meal", label: "In-flight meal", price: 450, currency: "BDT" },
  { code: "seat", type: "seat", label: "Preferred seat selection", price: 350, currency: "BDT" },
  { code: "insurance", type: "insurance", label: "Travel insurance", price: 700, currency: "BDT" },
];

// ---------------------------------------------------------------------------
// Booking fixtures and state store
// ---------------------------------------------------------------------------

export type BookingStatus =
  | "DRAFT"
  | "AWAITING_PAYMENT"
  | "CONFIRMED"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED";

export type BookingPrice = {
  base: number;
  tax: number;
  addOns: number;
  fees: number;
  discount: number;
  total: number;
  currency: string;
};

export type BookingAddOn = { code: string; label: string; type: string; price: number; currency: string };

export type PaymentIntent = {
  paymentId: string;
  bookingId: string;
  status: "PENDING" | "PAID" | "FAILED" | "CANCELLED";
  method: string;
  amount: number;
  currency: string;
  redirectUrl?: string;
  instructions?: string;
  expiresAt: string;
};

export type Confirmation = {
  pnr: string;
  ticketNumbers: string[];
  invoice: { id: string; number: string; issuedAt: string; total: number; currency: string };
  itinerary: ItineraryLike;
  returnItinerary?: ItineraryLike;
  passengers: Passenger[];
  baggage: { passengerIndex: number; segmentIndex: number; checkedKg: number; pieces: number }[];
};

export type BookingFixture = {
  bookingId: string;
  status: BookingStatus;
  searchId: string;
  itinerary: ItineraryLike;
  returnItinerary?: ItineraryLike | null;
  returnFareId?: string;
  passengers: Passenger[];
  contact: Contact;
  addOns: BookingAddOn[];
  price: BookingPrice;
  holdExpiresAt: string;
  expiresAt: string;
  payment?: PaymentIntent;
  confirmation?: Confirmation;
  createdAt: string;
  updatedAt: string;
  sampleData: boolean;
  idempotencyKey?: string;
};

export function buildBookingPrice(fareAmount: number, addOns: BookingAddOn[], currency = "BDT"): BookingPrice {
  const base = roundToTen(fareAmount * 0.9);
  const tax = fareAmount - base;
  const addOnTotal = addOns.reduce((sum, item) => sum + item.price, 0);
  return {
    base,
    tax,
    addOns: addOnTotal,
    fees: 0,
    discount: 0,
    total: base + tax + addOnTotal,
    currency,
  };
}

export function buildConfirmation(
  booking: Pick<
    BookingFixture,
    "bookingId" | "itinerary" | "returnItinerary" | "passengers" | "price"
  >,
  sequence = 1,
): Confirmation {
  const now = nowIso();
  const segmentCount = Math.max(1, booking.itinerary.segments?.length ?? 1);
  const baggage = booking.passengers.flatMap((_, passengerIndex) =>
    Array.from({ length: segmentCount }, (_, segmentIndex) => ({
      passengerIndex,
      segmentIndex,
      checkedKg: 20,
      pieces: 1,
    })),
  );
  return {
    pnr: `UDD${String(sequence).padStart(3, "0")}`,
    ticketNumbers: booking.passengers.map(
      (_, index) => `MOCK-TKT-${sequence}-${index + 1}`,
    ),
    invoice: {
      id: `mock-invoice-${sequence}`,
      number: `INV-MOCK-${String(sequence).padStart(4, "0")}`,
      issuedAt: now,
      total: booking.price.total,
      currency: booking.price.currency,
    },
    itinerary: booking.itinerary,
    ...(booking.returnItinerary ? { returnItinerary: booking.returnItinerary } : {}),
    passengers: booking.passengers,
    baggage,
  };
}

export function buildPaymentIntent(
  booking: Pick<BookingFixture, "bookingId" | "price">,
  method: string,
  sequence: number,
  returnUrl?: string,
): PaymentIntent {
  const normalizedMethod = method || "card";
  return {
    paymentId: `mock-payment-${sequence}`,
    bookingId: booking.bookingId,
    status: "PAID",
    method: normalizedMethod,
    amount: booking.price.total,
    currency: booking.price.currency,
    ...(returnUrl ? { redirectUrl: returnUrl } : {}),
    instructions: "Mock payment approved instantly.",
    expiresAt: futureIso(900),
  };
}

export type StoredSearchSession = {
  searchId: string;
  criteria: SearchCriteria;
  body: Record<string, unknown>;
  createdAt: string;
  expiresAt: string;
};

export type StoredFare = {
  fareId: string;
  itineraryId: string;
  family: FareFamily;
  itinerary?: ItineraryLike;
};

export type MockStore = {
  sessions: Map<string, StoredSearchSession>;
  itineraries: Map<string, ItineraryLike>;
  fares: Map<string, StoredFare>;
  bookings: Map<string, BookingFixture>;
  bookingOrder: string[];
  idempotency: Map<string, string>;
  account: AccountProfile;
  travellers: Map<string, Traveller>;
  counters: { booking: number; traveller: number; payment: number; invoice: number; inquiry: number };
};

export function createMockStore(): MockStore {
  return {
    sessions: new Map(),
    itineraries: new Map(),
    fares: new Map(),
    bookings: new Map(),
    bookingOrder: [],
    idempotency: new Map(),
    account: cloneJson(DEFAULT_ACCOUNT),
    travellers: new Map(),
    counters: { booking: 0, traveller: 0, payment: 0, invoice: 0, inquiry: 0 },
  };
}

export function accountBookingSummary(booking: BookingFixture) {
  return {
    bookingId: booking.bookingId,
    pnr: booking.confirmation?.pnr,
    status: booking.status,
    route: {
      from: booking.itinerary.departure.airport,
      to: booking.itinerary.arrival.airport,
    },
    departAt: booking.itinerary.departure.at,
    airline: {
      code: booking.itinerary.airline.code,
      name: booking.itinerary.airline.name,
    },
    total: { amount: booking.price.total, currency: booking.price.currency },
    createdAt: booking.createdAt,
  };
}
