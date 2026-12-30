import type { Page } from "@playwright/test";

import {
  ADD_ON_CATALOG,
  AIRPORT_MASTER,
  CITIES,
  COUNTRIES,
  DEFAULT_ACCOUNT,
  DEFAULT_CONTACT,
  DEFAULT_PASSENGER,
  DEFAULT_USER,
  GEO_CITIES,
  GEO_COUNTRIES,
  HOME_CONTENT,
  HOTELS,
  MOCK_CAPABILITIES,
  MOCK_CREATED_AT,
  MOCK_OTP,
  MOCK_REFRESH_TOKEN,
  MOCK_RESET_TOKEN,
  MOCK_SEARCH_ID,
  MOCK_TOKEN,
  OFFERS,
  SNAPSHOT_UPDATED_AT,
  SNAPSHOT_VERSION,
  TOURS,
  VISA_LISTINGS,
  accountBookingSummary,
  buildAirportMaster,
  buildBookingPrice,
  buildCalendar,
  buildCityNodes,
  buildConfirmation,
  buildCountryRows,
  buildFareFamilies,
  buildFareRules,
  buildFacets,
  buildLegs,
  buildLoginData,
  buildPaymentIntent,
  buildSegments,
  buildSessionData,
  buildSocialLoginData,
  cloneJson,
  createMockStore,
  filterItineraries,
  futureIso,
  nowIso,
  paginate,
  parseCsv,
  parsePositiveInt,
  sortItineraries,
  verticalDetail,
  type AccountProfile,
  type AddOnCatalogItem,
  type BookingAddOn,
  type BookingFixture,
  type Capabilities,
  type Contact,
  type FareFamily,
  type FareRules,
  type Facets,
  type FlightSegment,
  type ItineraryLeg,
  type ItineraryLike,
  type MockStore,
  type Passenger,
  type PaymentIntent,
  type SearchCriteria,
  type SearchLeg,
  type Traveller,
  type VerticalListing,
} from "./parity-fixtures";

export type MetaPayload = {
  name: string;
  mode: "live" | "mock";
  loginAvailable: boolean;
  resetAvailable: boolean;
  capabilities?: Capabilities;
};

export type AirportPayload = {
  code: string;
  city: string;
  name: string;
  country: string;
  domestic: boolean;
  utcOffsetMinutes: number;
};

export type FareBucket = { count: number; unit: number; subtotal: number };

export type ItineraryPayload = {
  id: string;
  airline: { code: string; name: string; color: string };
  flightNumber: string;
  departure: { airport: string; city: string; at: string };
  arrival: { airport: string; city: string; at: string };
  durationMinutes: number;
  stops: number;
  stopAirports: string[];
  cabin: string;
  fareName: string;
  refundable: boolean;
  baggageKg: number;
  price: { amount: number; currency: string };
  totalPrice: { amount: number; currency: string };
  fareBreakdown: { adults: FareBucket; children: FareBucket; infants: FareBucket };
  segments?: FlightSegment[];
  fareFamilies?: FareFamily[];
  legs?: ItineraryLeg[];
  expiresAt?: string;
  searchId?: string;
  legIndex?: number;
  fareId?: string;
  seatsLeft?: number;
};

export type SearchResultsLeg = {
  from: string;
  to: string;
  depart: string;
  itineraries: ItineraryPayload[];
  return_itineraries: ItineraryPayload[];
  totalCount: number;
};

export type SearchResultsPayload = {
  query: {
    from: string;
    to: string;
    depart: string;
    return: string | null;
    tripType: string;
    adults: number;
    children: number;
    infants: number;
    cabin: string;
    fareType?: string;
    preferredAirline?: string;
    legs?: SearchLeg[];
  };
  currency: string;
  itineraries: ItineraryPayload[];
  return_itineraries: ItineraryPayload[];
  legs?: SearchResultsLeg[];
  sampleData: boolean;
  searchId: string;
  expiresAt: string;
  totalCount: number;
  status: "complete" | "empty";
  filters: Facets;
};

export type Reply = {
  status?: number;
  json?: unknown;
  body?: string;
  contentType?: string;
  headers?: Record<string, string>;
  abort?: "failed" | "aborted" | "connectionrefused";
  delayMs?: number;
};

type BodyHandler = (body: Record<string, unknown>, url: URL) => Reply | Promise<Reply>;

export type ApiConfig = {
  meta?: MetaPayload;
  airports?: AirportPayload[];
  search?: (url: URL) => Reply | Promise<Reply>;
  register?: BodyHandler;
  verifyOtp?: BodyHandler;
  login?: BodyHandler;
  forgotPassword?: BodyHandler;
  /** Optional override for /api/account GET/PATCH; return undefined to fall back to the mock store. */
  account?: (
    method: string,
    body: Record<string, unknown>,
    url: URL,
  ) => Reply | undefined | Promise<Reply | undefined>;
};

export const ok = <T>(data: T, message = "OK") => ({
  status: true,
  status_code: 200,
  message,
  data,
});

export const fail = (statusCode: number, message: string, extra: Record<string, unknown> = {}) => ({
  status: false,
  status_code: statusCode,
  message,
  ...extra,
});

export const AIRPORTS: AirportPayload[] = [
  { code: "DAC", city: "Dhaka", name: "Hazrat Shahjalal International", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "CXB", city: "Cox's Bazar", name: "Cox's Bazar", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "CGP", city: "Chattogram", name: "Shah Amanat International", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "ZYL", city: "Sylhet", name: "Osmani International", country: "Bangladesh", domestic: true, utcOffsetMinutes: 360 },
  { code: "BKK", city: "Bangkok", name: "Suvarnabhumi", country: "Thailand", domestic: false, utcOffsetMinutes: 420 },
  { code: "DXB", city: "Dubai", name: "Dubai International", country: "United Arab Emirates", domestic: false, utcOffsetMinutes: 240 },
];

export const DEFAULT_META: MetaPayload = {
  name: "Uddol",
  mode: "mock",
  loginAvailable: true,
  resetAvailable: true,
  capabilities: MOCK_CAPABILITIES,
};

export const SEARCH_PATH =
  "/flights/search?from=DAC&to=CXB&depart=2027-03-10&tripType=one_way&adults=1&children=0&infants=0&cabin=economy";

export const ROUND_TRIP_PATH =
  "/flights/search?from=DAC&to=CXB&depart=2027-03-10&return=2027-03-15&tripType=round_trip&adults=1&children=0&infants=0&cabin=economy";

type FlightSpec = {
  id: string;
  code: string;
  airline: string;
  color: string;
  flightNumber: string;
  depart: string;
  arrive: string;
  minutes: number;
  stops: number;
  stopAirports: string[];
  fareName: string;
  refundable: boolean;
  baggageKg: number;
  price: number;
};

// Prices ascending: 2A 512 (4150), BG 210 (4690), BG 480 (4890), BS 171 (5200).
// Non-stop: three. Biman (BG): two. Refundable: one. Morning window (06:00-12:00): two.
const OUTBOUND_SPECS: FlightSpec[] = [
  {
    id: "mock-bg210",
    code: "BG",
    airline: "Biman Bangladesh Airlines",
    color: "#1F6F4A",
    flightNumber: "BG 210",
    depart: "08:00",
    arrive: "09:05",
    minutes: 65,
    stops: 0,
    stopAirports: [],
    fareName: "Saver",
    refundable: false,
    baggageKg: 20,
    price: 4690,
  },
  {
    id: "mock-bs171",
    code: "BS",
    airline: "US-Bangla Airlines",
    color: "#C8102E",
    flightNumber: "BS 171",
    depart: "14:30",
    arrive: "15:45",
    minutes: 75,
    stops: 0,
    stopAirports: [],
    fareName: "Flex",
    refundable: true,
    baggageKg: 20,
    price: 5200,
  },
  {
    id: "mock-bg480",
    code: "BG",
    airline: "Biman Bangladesh Airlines",
    color: "#1F6F4A",
    flightNumber: "BG 480",
    depart: "21:10",
    arrive: "22:25",
    minutes: 75,
    stops: 0,
    stopAirports: [],
    fareName: "Smart",
    refundable: false,
    baggageKg: 20,
    price: 4890,
  },
  {
    id: "mock-2a512",
    code: "2A",
    airline: "Air Astra",
    color: "#0B6E4F",
    flightNumber: "2A 512",
    depart: "06:15",
    arrive: "08:25",
    minutes: 130,
    stops: 1,
    stopAirports: ["CGP"],
    fareName: "Saver",
    refundable: false,
    baggageKg: 20,
    price: 4150,
  },
];

const RETURN_SPECS: FlightSpec[] = [
  {
    id: "mock-bg211",
    code: "BG",
    airline: "Biman Bangladesh Airlines",
    color: "#1F6F4A",
    flightNumber: "BG 211",
    depart: "10:00",
    arrive: "11:05",
    minutes: 65,
    stops: 0,
    stopAirports: [],
    fareName: "Flex",
    refundable: true,
    baggageKg: 20,
    price: 4400,
  },
  {
    id: "mock-bs172",
    code: "BS",
    airline: "US-Bangla Airlines",
    color: "#C8102E",
    flightNumber: "BS 172",
    depart: "16:00",
    arrive: "17:15",
    minutes: 75,
    stops: 0,
    stopAirports: [],
    fareName: "Saver",
    refundable: false,
    baggageKg: 20,
    price: 4100,
  },
];

function makeItinerary(
  spec: FlightSpec,
  date: string,
  fromCode: string,
  toCode: string,
): ItineraryPayload {
  const fromCity = AIRPORTS.find((airport) => airport.code === fromCode)?.city ?? fromCode;
  const toCity = AIRPORTS.find((airport) => airport.code === toCode)?.city ?? toCode;
  return {
    id: spec.id,
    airline: { code: spec.code, name: spec.airline, color: spec.color },
    flightNumber: spec.flightNumber,
    departure: { airport: fromCode, city: fromCity, at: `${date}T${spec.depart}:00` },
    arrival: { airport: toCode, city: toCity, at: `${date}T${spec.arrive}:00` },
    durationMinutes: spec.minutes,
    stops: spec.stops,
    stopAirports: spec.stopAirports,
    cabin: "economy",
    fareName: spec.fareName,
    refundable: spec.refundable,
    baggageKg: spec.baggageKg,
    price: { amount: spec.price, currency: "BDT" },
    totalPrice: { amount: spec.price, currency: "BDT" },
    fareBreakdown: {
      adults: { count: 1, unit: spec.price, subtotal: spec.price },
      children: { count: 0, unit: 0, subtotal: 0 },
      infants: { count: 0, unit: 0, subtotal: 0 },
    },
  };
}

function enrichItinerary(
  base: ItineraryPayload,
  searchId: string,
  expiresAt: string,
  legIndex?: number,
): ItineraryPayload {
  const segments = buildSegments(base);
  const enriched: ItineraryPayload = {
    ...base,
    segments,
    fareFamilies: buildFareFamilies(base, expiresAt),
    legs: buildLegs(base, segments),
    expiresAt,
    searchId,
  };
  if (legIndex !== undefined) enriched.legIndex = legIndex;
  return enriched;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function numberValue(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeSearchCriteria(body: Record<string, unknown>): SearchCriteria {
  const rawLegs = Array.isArray(body.legs) ? body.legs : [];
  const legs: SearchLeg[] = rawLegs
    .map(asRecord)
    .filter((leg): leg is Record<string, unknown> => leg !== null)
    .map((leg) => {
      const fromType = stringValue(leg.fromType);
      const toType = stringValue(leg.toType);
      return {
        from: stringValue(leg.from, "DAC").toUpperCase() || "DAC",
        to: stringValue(leg.to, "CXB").toUpperCase() || "CXB",
        depart: stringValue(leg.depart, "2027-03-10") || "2027-03-10",
        ...(fromType === "airport" || fromType === "city" ? { fromType } : {}),
        ...(toType === "airport" || toType === "city" ? { toType } : {}),
      };
    });
  const rawTrip = stringValue(body.tripType).toLowerCase();
  const tripType: SearchCriteria["tripType"] =
    rawTrip === "multi_city" || rawTrip === "multi-city"
      ? "multi_city"
      : rawTrip === "round_trip"
        ? "round_trip"
        : legs.length > 1
          ? "multi_city"
          : "one_way";
  if (legs.length === 0) {
    const from = stringValue(body.from, "DAC").toUpperCase() || "DAC";
    const to = stringValue(body.to, "CXB").toUpperCase() || "CXB";
    const depart = stringValue(body.depart, "2027-03-10") || "2027-03-10";
    legs.push({ from, to, depart });
    const returnDate = stringValue(body.returnDate) || stringValue(body.return);
    if (returnDate && tripType === "round_trip") {
      legs.push({ from: to, to: from, depart: returnDate });
    }
  }
  const returnDate =
    stringValue(body.returnDate) ||
    stringValue(body.return) ||
    (legs.length > 1 && tripType === "round_trip" ? legs[1].depart : "");
  return {
    tripType,
    legs,
    ...(returnDate ? { returnDate } : {}),
    adults: numberValue(body.adults, 1),
    children: numberValue(body.children, 0),
    infants: numberValue(body.infants, 0),
    cabin: stringValue(body.cabin, "economy") || "economy",
    ...(stringValue(body.fareType) ? { fareType: stringValue(body.fareType) } : {}),
    currency: stringValue(body.currency, "BDT") || "BDT",
  };
}

type BuiltItineraries = {
  itineraries: ItineraryPayload[];
  return_itineraries: ItineraryPayload[];
  legs?: SearchResultsLeg[];
};

function buildSearchItineraries(
  criteria: SearchCriteria,
  searchId: string,
  expiresAt: string,
): BuiltItineraries {
  const firstLeg: SearchLeg = criteria.legs[0] ?? { from: "DAC", to: "CXB", depart: "2027-03-10" };
  if (criteria.tripType === "multi_city" && criteria.legs.length > 1) {
    const legs = criteria.legs.map((leg, index) => {
      const itineraries = OUTBOUND_SPECS.map((spec) => {
        const id = index === 0 ? spec.id : `${spec.id}-leg${index + 1}`;
        return enrichItinerary(
          makeItinerary({ ...spec, id }, leg.depart, leg.from, leg.to),
          searchId,
          expiresAt,
          index,
        );
      });
      return {
        from: leg.from,
        to: leg.to,
        depart: leg.depart,
        itineraries,
        return_itineraries: [],
        totalCount: itineraries.length,
      };
    });
    return { itineraries: [], return_itineraries: [], legs };
  }
  const itineraries = OUTBOUND_SPECS.map((spec) =>
    enrichItinerary(makeItinerary(spec, firstLeg.depart, firstLeg.from, firstLeg.to), searchId, expiresAt),
  );
  let returnItineraries: ItineraryPayload[] = [];
  if (criteria.tripType === "round_trip") {
    const returnLeg: SearchLeg = criteria.legs[1] ?? {
      from: firstLeg.to,
      to: firstLeg.from,
      depart: criteria.returnDate ?? firstLeg.depart,
    };
    returnItineraries = RETURN_SPECS.map((spec) =>
      enrichItinerary(
        makeItinerary(spec, returnLeg.depart, returnLeg.from, returnLeg.to),
        searchId,
        expiresAt,
      ),
    );
  }
  return { itineraries, return_itineraries: returnItineraries };
}

export function resultsFor(url: URL, options: { empty?: boolean } = {}): SearchResultsPayload {
  const rawTripType = url.searchParams.get("tripType");
  const isMulti = rawTripType === "multi_city";
  const from = (url.searchParams.get("from") ?? "DAC").toUpperCase();
  const to = (url.searchParams.get("to") ?? "CXB").toUpperCase();
  const depart = url.searchParams.get("depart") || "2027-03-10";
  const tripType =
    rawTripType === "round_trip" ? "round_trip" : isMulti ? "multi_city" : "one_way";
  const returnDate = url.searchParams.get("return");
  const isRound = tripType === "round_trip" && Boolean(returnDate);
  const empty = options.empty ?? false;
  const searchId = MOCK_SEARCH_ID;
  const expiresAt = futureIso(900);
  const adults = Number(url.searchParams.get("adults") ?? "1") || 1;
  const children = Number(url.searchParams.get("children") ?? "0") || 0;
  const infants = Number(url.searchParams.get("infants") ?? "0") || 0;
  const cabin = url.searchParams.get("cabin") ?? "economy";
  const fareType = url.searchParams.get("fareType") ?? "regular";
  const preferredAirline = (url.searchParams.get("preferredAirline") ?? "").trim().toUpperCase();
  let criteria: SearchCriteria;
  let multiLegs: SearchLeg[] = [];
  if (isMulti) {
    multiLegs = url.searchParams
      .getAll("leg")
      .map((raw) => raw.trim())
      .filter(Boolean)
      .map((raw) => {
        const [legFrom = "DAC", legTo = "CXB", legDepart = "2027-03-10"] = raw
          .split(",")
          .map((part) => part.trim());
        return {
          from: (legFrom || "DAC").toUpperCase(),
          to: (legTo || "CXB").toUpperCase(),
          depart: legDepart || "2027-03-10",
        };
      });
    if (multiLegs.length === 0) multiLegs = [{ from, to, depart }];
    criteria = {
      tripType: "multi_city",
      legs: multiLegs,
      adults,
      children,
      infants,
      cabin,
      ...(fareType ? { fareType } : {}),
      currency: "BDT",
    };
  } else {
    criteria = {
      tripType: isRound ? "round_trip" : "one_way",
      legs: isRound
        ? [
            { from, to, depart },
            { from: to, to: from, depart: returnDate ?? depart },
          ]
        : [{ from, to, depart }],
      ...(isRound ? { returnDate } : {}),
      adults,
      children,
      infants,
      cabin,
      ...(fareType ? { fareType } : {}),
      currency: "BDT",
    };
  }
  const built = buildSearchItineraries(criteria, searchId, expiresAt);
  const itineraries = empty ? [] : built.itineraries;
  const returnItineraries = empty ? [] : built.return_itineraries;
  const legs = built.legs?.map((leg) => ({
    from: leg.from,
    to: leg.to,
    depart: leg.depart,
    itineraries: empty ? [] : leg.itineraries,
    return_itineraries: [] as ItineraryPayload[],
    totalCount: empty ? 0 : leg.itineraries.length,
  }));
  const facetItems = legs
    ? legs.flatMap((leg) => leg.itineraries)
    : itineraries;
  const totalCount = legs
    ? legs.reduce((sum, leg) => sum + leg.totalCount, 0)
    : itineraries.length;
  return {
    query: {
      from,
      to,
      depart,
      return: isRound ? returnDate : null,
      tripType,
      adults,
      children,
      infants,
      cabin,
      fareType,
      ...(preferredAirline ? { preferredAirline } : {}),
      ...(isMulti ? { legs: multiLegs } : {}),
    },
    currency: "BDT",
    itineraries,
    return_itineraries: returnItineraries,
    ...(legs ? { legs } : {}),
    sampleData: true,
    searchId,
    expiresAt,
    totalCount,
    status: totalCount === 0 ? "empty" : "complete",
    filters: buildFacets(facetItems),
  };
}

export function searchReply(url: URL, options: { empty?: boolean } = {}): Reply {
  return { json: ok(resultsFor(url, options)) };
}

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization, idempotency-key",
};

/**
 * Intercepts every browser-side /api/** request so specs never touch the real backend.
 * Handles the CORS preflight because the app talks cross-origin to the API base URL.
 */
export async function mockApi(page: Page, config: ApiConfig = {}): Promise<void> {
  const airports = config.airports ?? AIRPORTS;
  const meta = config.meta ?? DEFAULT_META;
  const metaPayload: MetaPayload = meta.capabilities
    ? meta
    : { ...meta, capabilities: DEFAULT_META.capabilities ?? MOCK_CAPABILITIES };
  const store: MockStore = createMockStore();

  const registerItineraries = (items: ItineraryPayload[]): void => {
    for (const itinerary of items) {
      store.itineraries.set(itinerary.id, itinerary);
      for (const family of itinerary.fareFamilies ?? []) {
        store.fares.set(family.fareId, {
          fareId: family.fareId,
          itineraryId: itinerary.id,
          family,
          itinerary,
        });
      }
    }
  };

  const buildForSession = (session: {
    searchId: string;
    criteria: SearchCriteria;
    expiresAt: string;
  }): BuiltItineraries => {
    const built = buildSearchItineraries(session.criteria, session.searchId, session.expiresAt);
    registerItineraries(built.itineraries);
    registerItineraries(built.return_itineraries);
    for (const leg of built.legs ?? []) registerItineraries(leg.itineraries);
    return built;
  };

  const defaultCriteria: SearchCriteria = {
    tripType: "one_way",
    legs: [{ from: "DAC", to: "CXB", depart: "2027-03-10" }],
    adults: 1,
    children: 0,
    infants: 0,
    cabin: "economy",
    currency: "BDT",
  };
  const defaultSession = {
    searchId: MOCK_SEARCH_ID,
    criteria: defaultCriteria,
    body: { ...defaultCriteria } as unknown as Record<string, unknown>,
    createdAt: nowIso(),
    expiresAt: futureIso(900),
  };
  store.sessions.set(MOCK_SEARCH_ID, defaultSession);
  const defaultBuilt = buildForSession(defaultSession);

  const ensureSession = (
    searchId: string,
    body?: Record<string, unknown>,
    criteriaOverride?: SearchCriteria,
  ) => {
    let session = store.sessions.get(searchId);
    if (!session) {
      const criteria = criteriaOverride ?? normalizeSearchCriteria(body ?? {});
      session = {
        searchId,
        criteria,
        body: body ?? (criteria as unknown as Record<string, unknown>),
        createdAt: nowIso(),
        expiresAt: futureIso(900),
      };
      store.sessions.set(searchId, session);
    }
    return { session, built: buildForSession(session) };
  };

  const sessionResponse = (
    session: { searchId: string; criteria: SearchCriteria; body: Record<string, unknown>; expiresAt: string },
    built: BuiltItineraries,
    url: URL,
  ) => {
    const params = url.searchParams;
    const sortBy = params.get("sortBy") ?? params.get("sort");
    const csvParam = (name: string): string | null => {
      const values = params.getAll(name).filter((value) => value.trim() !== "");
      return values.length > 0 ? values.join(",") : null;
    };
    const filterParams = {
      stops: csvParam("stops"),
      airlines: csvParam("airlines"),
      refundable: params.get("refundable"),
      priceMin: params.get("priceMin") ?? params.get("minPrice"),
      priceMax: params.get("priceMax") ?? params.get("maxPrice"),
    };
    const refine = (items: ItineraryPayload[]): ItineraryPayload[] =>
      sortItineraries(filterItineraries(items, filterParams), sortBy);
    const isMulti = Boolean(built.legs?.length);
    const filtered = isMulti ? [] : refine(built.itineraries);
    const paged = paginate(filtered, params.get("page"), params.get("limit"), 20);
    const returnItineraries = refine(built.return_itineraries);
    let facetItems = filtered;
    let totalCount = paged.total;
    let legs: SearchResultsLeg[] | undefined;
    if (built.legs) {
      totalCount = 0;
      facetItems = [];
      legs = built.legs.map((leg) => {
        const legFiltered = refine(leg.itineraries);
        const legPaged = paginate(legFiltered, params.get("page"), params.get("limit"), 20);
        totalCount += legPaged.total;
        facetItems = facetItems.concat(legFiltered);
        return {
          from: leg.from,
          to: leg.to,
          depart: leg.depart,
          itineraries: legPaged.items,
          return_itineraries: [],
          totalCount: legPaged.total,
        };
      });
    }
    return {
      searchId: session.searchId,
      status: totalCount === 0 ? "empty" : "complete",
      progress: 100,
      expiresAt: session.expiresAt,
      currency: session.criteria.currency ?? "BDT",
      criteria: session.body,
      itineraries: isMulti ? [] : paged.items,
      return_itineraries: returnItineraries,
      filters: buildFacets(facetItems),
      totalCount,
      page: paged.page,
      limit: paged.limit,
      sampleData: true,
      ...(legs ? { legs } : {}),
    };
  };

  const defaultItinerary = (): ItineraryPayload =>
    (defaultBuilt.itineraries[0] ?? OUTBOUND_SPECS.map((spec) => makeItinerary(spec, "2027-03-10", "DAC", "CXB"))[0]);

  const resolveItinerary = (itineraryId?: string): ItineraryPayload | undefined => {
    if (itineraryId) {
      const found = store.itineraries.get(itineraryId);
      if (found) return found as ItineraryPayload;
    }
    for (const session of store.sessions.values()) {
      buildForSession(session);
      if (itineraryId) {
        const found = store.itineraries.get(itineraryId);
        if (found) return found as ItineraryPayload;
      }
    }
    if (itineraryId) {
      const built = buildSearchItineraries(
        {
          ...defaultCriteria,
          legs: [{ from: "DAC", to: "CXB", depart: "2027-03-10" }],
        },
        MOCK_SEARCH_ID,
        futureIso(900),
      );
      registerItineraries(built.itineraries);
      const found = store.itineraries.get(itineraryId);
      if (found) return found as ItineraryPayload;
    }
    return store.itineraries.get(defaultItinerary().id) as ItineraryPayload | undefined;
  };

  const resolveFare = (fareId: string) => {
    let stored = store.fares.get(fareId);
    if (stored) return stored;
    for (const session of store.sessions.values()) buildForSession(session);
    stored = store.fares.get(fareId);
    return stored;
  };

  const normalizePassenger = (item: Record<string, unknown>): Passenger => {
    const type: Passenger["type"] =
      item.type === "child" || item.type === "infant" ? item.type : "adult";
    const title: Passenger["title"] =
      item.title === "MRS" || item.title === "MS" || item.title === "DR" ? item.title : "MR";
    const gender: NonNullable<Passenger["gender"]> =
      item.gender === "F" || item.gender === "O" ? item.gender : "M";
    return {
      type,
      title,
      firstName: stringValue(item.firstName, DEFAULT_PASSENGER.firstName) || DEFAULT_PASSENGER.firstName,
      lastName: stringValue(item.lastName, DEFAULT_PASSENGER.lastName) || DEFAULT_PASSENGER.lastName,
      gender,
      dateOfBirth: stringValue(item.dateOfBirth, DEFAULT_PASSENGER.dateOfBirth) || DEFAULT_PASSENGER.dateOfBirth,
      nationality: stringValue(item.nationality, DEFAULT_PASSENGER.nationality) || DEFAULT_PASSENGER.nationality,
      ...(stringValue(item.mobile) ? { mobile: stringValue(item.mobile) } : {}),
      ...(asRecord(item.passport) ? { passport: item.passport as Passenger["passport"] } : {}),
      ...(stringValue(item.frequentFlyer) ? { frequentFlyer: stringValue(item.frequentFlyer) } : {}),
      ...(stringValue(item.meal) ? { meal: stringValue(item.meal) } : {}),
      ...(item.wheelchair === true ? { wheelchair: true } : {}),
      ...(stringValue(item.seatPreference) ? { seatPreference: stringValue(item.seatPreference) } : {}),
    };
  };

  const normalizeContact = (value: unknown, base?: Contact): Contact => {
    const record = asRecord(value);
    if (!record) return base ? { ...base } : { ...DEFAULT_CONTACT };
    return {
      email: stringValue(record.email, base?.email ?? DEFAULT_CONTACT.email) || DEFAULT_CONTACT.email,
      mobile:
        stringValue(record.mobile, stringValue(record.phone, base?.mobile ?? DEFAULT_CONTACT.mobile)) ||
        DEFAULT_CONTACT.mobile,
      countryCode:
        stringValue(
          record.countryCode,
          stringValue(record.phoneCountryCode, base?.countryCode ?? DEFAULT_CONTACT.countryCode),
        ) || DEFAULT_CONTACT.countryCode,
    };
  };

  const addOnFromCode = (code: string): BookingAddOn | null => {
    const item = ADD_ON_CATALOG.find((entry) => entry.code === code);
    if (!item) return null;
    return { code: item.code, label: item.label, type: item.type, price: item.price, currency: item.currency };
  };

  const addOnsFromSelections = (value: unknown): BookingAddOn[] => {
    if (!Array.isArray(value)) return [];
    const result: BookingAddOn[] = [];
    for (const selection of value) {
      if (typeof selection === "string") {
        const item = addOnFromCode(selection);
        if (item) result.push(item);
        continue;
      }
      const record = asRecord(selection);
      if (!record) continue;
      const code = stringValue(record.code);
      const item = addOnFromCode(code);
      if (item) result.push(item);
    }
    return result;
  };

  const selectFare = (itinerary: ItineraryPayload, fareId?: string): ItineraryPayload => {
    if (!fareId) return itinerary;
    const stored = store.fares.get(fareId);
    const family = stored?.family ?? buildFareFamilies(itinerary).find((item) => item.fareId === fareId);
    if (!family) return itinerary;
    return {
      ...itinerary,
      fareId: family.fareId,
      fareName: family.fareName,
      refundable: family.refundable,
      baggageKg: family.baggage.checkedKg,
      price: family.price,
      totalPrice: family.totalPrice,
      fareBreakdown: family.fareBreakdown,
      seatsLeft: family.seatsLeft,
    };
  };

  const createBooking = (body: Record<string, unknown>): BookingFixture => {
    const idempotencyKey = stringValue(body.idempotencyKey) || undefined;
    if (idempotencyKey) {
      const existingId = store.idempotency.get(idempotencyKey);
      if (existingId) {
        const existing = store.bookings.get(existingId);
        if (existing) return existing;
      }
    }
    const legs = Array.isArray(body.legs)
      ? body.legs.map(asRecord).filter((leg): leg is Record<string, unknown> => leg !== null)
      : [];
    const firstLeg = legs[0] ?? {};
    const itineraryId =
      stringValue(firstLeg.itineraryId) || stringValue(body.itineraryId) || defaultItinerary().id;
    const fareId = stringValue(firstLeg.fareId) || stringValue(body.fareId);
    const baseItinerary = resolveItinerary(itineraryId) ?? defaultItinerary();
    const itinerary = selectFare(baseItinerary, fareId);
    // Round-trip support mirrors the backend contract: returnItineraryId picks a
    // return-leg itinerary from the search session and returnFareId picks its fare family.
    const returnItineraryId = stringValue(body.returnItineraryId);
    const requestedReturnFareId = stringValue(body.returnFareId) || undefined;
    let returnItinerary: ItineraryPayload | undefined;
    let resolvedReturnFareId: string | undefined;
    if (returnItineraryId) {
      const baseReturn = resolveItinerary(returnItineraryId);
      if (baseReturn) {
        const selectedReturn = selectFare(baseReturn, requestedReturnFareId);
        returnItinerary = selectedReturn;
        resolvedReturnFareId = selectedReturn.fareId ?? requestedReturnFareId;
      }
    }
    store.counters.booking += 1;
    const sequence = store.counters.booking;
    const bookingId = `mock-booking-${sequence}`;
    const rawPassengers = Array.isArray(body.passengers)
      ? body.passengers.map(asRecord).filter((item): item is Record<string, unknown> => item !== null)
      : [];
    const passengers = rawPassengers.length
      ? rawPassengers.map(normalizePassenger)
      : [cloneJson(DEFAULT_PASSENGER)];
    const addOns = addOnsFromSelections(body.addOns ?? body.addons);
    const contact = normalizeContact(body.contact);
    const now = nowIso();
    const booking: BookingFixture = {
      bookingId,
      status: "DRAFT",
      searchId: stringValue(body.searchId, MOCK_SEARCH_ID) || MOCK_SEARCH_ID,
      itinerary,
      ...(returnItinerary ? { returnItinerary } : {}),
      ...(resolvedReturnFareId ? { returnFareId: resolvedReturnFareId } : {}),
      passengers,
      contact,
      addOns,
      price: buildBookingPrice(
        itinerary.totalPrice.amount + (returnItinerary?.totalPrice.amount ?? 0),
        addOns,
        itinerary.totalPrice.currency,
      ),
      holdExpiresAt: futureIso(1800),
      expiresAt: futureIso(1800),
      createdAt: now,
      updatedAt: now,
      sampleData: true,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    };
    store.bookings.set(bookingId, booking);
    store.bookingOrder.push(bookingId);
    if (idempotencyKey) store.idempotency.set(idempotencyKey, bookingId);
    return booking;
  };

  const recalcBookingPrice = (booking: BookingFixture): void => {
    booking.price = buildBookingPrice(
      booking.itinerary.totalPrice.amount + (booking.returnItinerary?.totalPrice.amount ?? 0),
      booking.addOns,
      booking.itinerary.totalPrice.currency,
    );
    booking.updatedAt = nowIso();
  };

  const confirmBooking = (booking: BookingFixture, method: string, returnUrl?: string): PaymentIntent => {
    store.counters.payment += 1;
    const payment = buildPaymentIntent(booking, method, store.counters.payment, returnUrl);
    store.counters.invoice += 1;
    booking.payment = payment;
    booking.confirmation = buildConfirmation(booking, store.counters.invoice);
    booking.status = "CONFIRMED";
    booking.updatedAt = nowIso();
    return payment;
  };

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (method === "OPTIONS") {
      await route.fulfill({ status: 204, headers: CORS_HEADERS, body: "" });
      return;
    }

    const fulfill = async (reply: Reply) => {
      if (reply.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, reply.delayMs));
      }
      if (reply.abort) {
        await route.abort(reply.abort);
        return;
      }
      if (reply.body !== undefined) {
        await route.fulfill({
          status: reply.status ?? 200,
          contentType: reply.contentType ?? "application/json",
          headers: { ...CORS_HEADERS, ...(reply.headers ?? {}) },
          body: reply.body,
        });
        return;
      }
      await route.fulfill({
        status: reply.status ?? 200,
        contentType: "application/json",
        headers: { ...CORS_HEADERS, ...(reply.headers ?? {}) },
        body: JSON.stringify(reply.json ?? null),
      });
    };

    const readBody = (): Record<string, unknown> => {
      try {
        const parsed: unknown = JSON.parse(request.postData() ?? "{}");
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        // fall through to an empty body
      }
      return {};
    };

    const bearerToken = (): string | null => {
      const headers = request.headers();
      const header = headers["authorization"] ?? headers["Authorization"] ?? "";
      const match = header.match(/^Bearer\s+(.+)$/i);
      const token = match?.[1]?.trim();
      return token ? token : null;
    };

    const requireAuth = async (): Promise<string | null> => {
      const token = bearerToken();
      if (!token) {
        await fulfill({
          status: 401,
          headers: { "WWW-Authenticate": "Bearer" },
          json: fail(401, "Sign in to continue.", { error_code: "AUTH_REQUIRED" }),
        });
        return null;
      }
      return token;
    };

    const needsAuth =
      path === "/api/bookings" ||
      path.startsWith("/api/bookings/") ||
      path === "/api/account" ||
      path.startsWith("/api/account/");
    if (needsAuth) {
      const token = await requireAuth();
      if (!token) return;
    }

    if (path === "/api/meta" && method === "GET") {
      await fulfill({ json: ok(metaPayload) });
      return;
    }

    if (path === "/api/catalog/airlines" && method === "GET") {
      const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const airlineRows = [
        { code: "BG", icao: "BBC", name: "Biman Bangladesh Airlines", color: "#1F6F4A", country: "Bangladesh", countryCode: "BD" },
        { code: "BS", icao: "UBG", name: "US-Bangla Airlines", color: "#C8102E", country: "Bangladesh", countryCode: "BD" },
        { code: "2A", icao: "AWA", name: "Air Astra", color: "#0B6E4F", country: "Bangladesh", countryCode: "BD" },
      ];
      const filtered = query
        ? airlineRows.filter((airline) =>
            [airline.code, airline.name, airline.country].some((field) =>
              field.toLowerCase().includes(query),
            ),
          )
        : airlineRows;
      const paged = paginate(
        filtered,
        url.searchParams.get("page"),
        url.searchParams.get("limit"),
        20,
      );
      await fulfill({
        json: ok({
          airlines: paged.items,
          total: paged.total,
          page: paged.page,
          limit: paged.limit,
          version: SNAPSHOT_VERSION,
        }),
      });
      return;
    }

    // ---- Catalog: legacy lookup, snapshot, detail, cities, countries, geo ----

    if (path === "/api/catalog/airports" && method === "GET") {
      const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const items = query
        ? airports.filter((airport) =>
            [airport.code, airport.city, airport.name, airport.country].some((field) =>
              field.toLowerCase().includes(query),
            ),
          )
        : airports;
      await fulfill({ json: ok({ airports: items }) });
      return;
    }

    if (path === "/api/catalog/airports/snapshot" && method === "GET") {
      const since = (url.searchParams.get("since") ?? "").trim();
      const isCurrent =
        since === SNAPSHOT_VERSION || since === SNAPSHOT_UPDATED_AT || since === "mock-catalog-1";
      const snapshotAirports = isCurrent
        ? []
        : (config.airports ??
          AIRPORT_MASTER.map((airport) => ({
            code: airport.code,
            city: airport.city,
            name: airport.name,
            country: airport.country,
            domestic: airport.domestic,
            utcOffsetMinutes: airport.utcOffsetMinutes,
          }))).map((airport) => buildAirportMaster(airport));
      await fulfill({
        json: ok({
          version: SNAPSHOT_VERSION,
          updatedAt: SNAPSHOT_UPDATED_AT,
          airports: snapshotAirports,
        }),
      });
      return;
    }

    const airportDetailMatch = path.match(/^\/api\/catalog\/airports\/([^/]+)$/);
    if (airportDetailMatch && method === "GET") {
      const code = decodeURIComponent(airportDetailMatch[1]).toUpperCase();
      const base = airports.find((airport) => airport.code.toUpperCase() === code);
      if (!base) {
        await fulfill({
          status: 404,
          json: fail(404, "Airport not found.", { error_code: "NOT_FOUND" }),
        });
        return;
      }
      await fulfill({ json: ok(buildAirportMaster(base)) });
      return;
    }

    if (path === "/api/catalog/cities" && method === "GET") {
      const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const country = (url.searchParams.get("country") ?? "").trim().toLowerCase();
      let cities = buildCityNodes(airports);
      if (country) {
        cities = cities.filter(
          (city) =>
            city.country.toLowerCase().includes(country) || city.countryCode.toLowerCase() === country,
        );
      }
      if (query) {
        cities = cities.filter((city) =>
          [city.id, city.city, city.country, ...city.airportCodes].some((field) =>
            field.toLowerCase().includes(query),
          ),
        );
      }
      await fulfill({ json: ok({ cities, total: cities.length }) });
      return;
    }

    if (path === "/api/catalog/countries" && method === "GET") {
      await fulfill({ json: ok({ countries: buildCountryRows(airports) }) });
      return;
    }

    if (path === "/api/catalog/geo/countries" && method === "GET") {
      const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const countries = query
        ? GEO_COUNTRIES.filter((country) =>
            [country.code, country.name, country.iso3].some((field) =>
              field.toLowerCase().includes(query),
            ),
          )
        : GEO_COUNTRIES;
      await fulfill({ json: ok({ countries }) });
      return;
    }

    if (path === "/api/catalog/geo/cities" && method === "GET") {
      const countryCode = (url.searchParams.get("countryCode") ?? "BD").toUpperCase();
      const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      let cities = GEO_CITIES.filter((city) => city.countryCode === countryCode);
      if (query) {
        cities = cities.filter((city) => city.name.toLowerCase().includes(query));
      }
      await fulfill({ json: ok({ cities }) });
      return;
    }

    // ---- Search sessions, fares, rules, revalidation and calendar ----

    if (path === "/api/flights/search/sessions" && method === "POST") {
      const body = readBody();
      const criteria = normalizeSearchCriteria(body);
      const searchId = MOCK_SEARCH_ID;
      const expiresAt = futureIso(900);
      const session = { searchId, criteria, body, createdAt: nowIso(), expiresAt };
      store.sessions.set(searchId, session);
      buildForSession(session);
      await fulfill({
        json: ok(
          { searchId, status: "complete", progress: 100, expiresAt, criteria: body },
          "Search session created.",
        ),
      });
      return;
    }

    const itineraryFaresMatch = path.match(
      /^\/api\/flights\/search\/sessions\/([^/]+)\/itineraries\/([^/]+)\/fares$/,
    );
    if (itineraryFaresMatch && method === "GET") {
      const searchId = decodeURIComponent(itineraryFaresMatch[1]);
      const itineraryId = decodeURIComponent(itineraryFaresMatch[2]);
      const { built } = ensureSession(searchId);
      const itinerary =
        (store.itineraries.get(itineraryId) as ItineraryPayload | undefined) ??
        built.itineraries.find((item) => item.id === itineraryId) ??
        built.legs?.flatMap((leg) => leg.itineraries).find((item) => item.id === itineraryId);
      if (!itinerary) {
        await fulfill({
          status: 404,
          json: fail(404, "Itinerary not found.", { error_code: "NOT_FOUND" }),
        });
        return;
      }
      const expiresAt = futureIso(600);
      const fareFamilies = buildFareFamilies(itinerary, expiresAt);
      const refreshed = { ...itinerary, fareFamilies, expiresAt };
      registerItineraries([refreshed]);
      await fulfill({
        json: ok({ itineraryId, fareFamilies, expiresAt }, "Fare families loaded."),
      });
      return;
    }

    const fareRulesMatch = path.match(
      /^\/api\/flights\/search\/sessions\/([^/]+)\/fares\/([^/]+)\/rules$/,
    );
    if (fareRulesMatch && method === "GET") {
      const searchId = decodeURIComponent(fareRulesMatch[1]);
      const fareId = decodeURIComponent(fareRulesMatch[2]);
      ensureSession(searchId);
      const stored = resolveFare(fareId);
      if (!stored) {
        await fulfill({
          status: 404,
          json: fail(404, "Fare not found.", { error_code: "NOT_FOUND" }),
        });
        return;
      }
      const rules = buildFareRules(fareId, {
        itineraryId: stored.itineraryId,
        family: stored.family,
        segments: stored.itinerary?.segments?.length ?? 1,
        expiresAt: futureIso(600),
      });
      await fulfill({ json: ok(rules) });
      return;
    }

    const fareRevalidateMatch = path.match(
      /^\/api\/flights\/search\/sessions\/([^/]+)\/fares\/([^/]+)\/revalidate$/,
    );
    if (fareRevalidateMatch && method === "POST") {
      const searchId = decodeURIComponent(fareRevalidateMatch[1]);
      const fareId = decodeURIComponent(fareRevalidateMatch[2]);
      void readBody();
      ensureSession(searchId);
      const stored = resolveFare(fareId);
      if (!stored) {
        await fulfill({
          status: 404,
          json: fail(404, "Fare not found.", { error_code: "NOT_FOUND" }),
        });
        return;
      }
      await fulfill({
        json: ok(
          {
            fareId,
            price: stored.family.price,
            totalPrice: stored.family.totalPrice,
            changed: false,
            expiresAt: futureIso(600),
          },
          "Fare revalidated.",
        ),
      });
      return;
    }

    const sessionMatch = path.match(/^\/api\/flights\/search\/sessions\/([^/]+)$/);
    if (sessionMatch && method === "DELETE") {
      const searchId = decodeURIComponent(sessionMatch[1]);
      store.sessions.delete(searchId);
      await fulfill({ json: ok({}, "Search session released.") });
      return;
    }
    if (sessionMatch && method === "GET") {
      const searchId = decodeURIComponent(sessionMatch[1]);
      const { session, built } = ensureSession(searchId);
      await fulfill({ json: ok(sessionResponse(session, built, url)) });
      return;
    }

    if (path === "/api/flights/calendar" && method === "GET") {
      const calendar = buildCalendar({
        from: (url.searchParams.get("from") ?? "DAC").toUpperCase(),
        to: (url.searchParams.get("to") ?? "CXB").toUpperCase(),
        departStart:
          url.searchParams.get("departStart") ?? url.searchParams.get("depart") ?? "2027-03-10",
        departEnd: url.searchParams.get("departEnd"),
        tripType: url.searchParams.get("tripType") ?? "one_way",
        adults: Number(url.searchParams.get("adults") ?? "1") || 1,
        children: Number(url.searchParams.get("children") ?? "0") || 0,
        infants: Number(url.searchParams.get("infants") ?? "0") || 0,
      });
      await fulfill({ json: ok(calendar) });
      return;
    }

    if (path === "/api/flights/search" && method === "GET") {
      if (config.search) {
        await fulfill(await config.search(url));
        return;
      }
      const payload = resultsFor(url);
      // Register the served itineraries (including return legs) so the fare
      // rules/revalidate and booking endpoints can resolve their fare families.
      registerItineraries(payload.itineraries);
      registerItineraries(payload.return_itineraries);
      for (const leg of payload.legs ?? []) registerItineraries(leg.itineraries);
      await fulfill({ json: ok(payload) });
      return;
    }

    // ---- Auth ----

    if (path === "/api/auth/register" && method === "POST") {
      await fulfill(
        config.register
          ? await config.register(readBody(), url)
          : { json: ok(null, "We sent a 4-digit code to your email.") },
      );
      return;
    }

    if (path === "/api/auth/register/individual" && method === "POST") {
      const body = readBody();
      const email = stringValue(body.email, DEFAULT_USER.email) || DEFAULT_USER.email;
      await fulfill({
        json: ok({ email, otpRequired: true }, "We sent a 4-digit code to your email."),
      });
      return;
    }

    if (path === "/api/auth/verify-otp" && method === "POST") {
      await fulfill(
        config.verifyOtp
          ? await config.verifyOtp(readBody(), url)
          : { json: ok(null, "Email verified.") },
      );
      return;
    }

    if (path === "/api/auth/otp/resend" && method === "POST") {
      void readBody();
      await fulfill({
        json: ok(
          { sentAt: nowIso(), retryAfter: 60 },
          "If the address is pending verification, a new code is on its way.",
        ),
      });
      return;
    }

    if (path === "/api/auth/login" && method === "POST") {
      const body = readBody();
      await fulfill(
        config.login
          ? await config.login(body, url)
          : {
              json: ok(
                buildLoginData({ remember: body.remember === true }),
                "Signed in.",
              ),
            },
      );
      return;
    }

    if (path === "/api/auth/login/verify-otp" && method === "POST") {
      const body = readBody();
      await fulfill({
        json: ok(
          buildLoginData({
            remember: body.rememberDevice === true || body.remember === true,
          }),
          "Signed in.",
        ),
      });
      return;
    }

    const socialMatch = path.match(/^\/api\/auth\/social\/([^/]+)$/);
    if (socialMatch && method === "POST") {
      const provider = decodeURIComponent(socialMatch[1]).toLowerCase();
      void readBody();
      await fulfill({ json: ok(buildSocialLoginData(provider), "Signed in.") });
      return;
    }

    if (path === "/api/auth/forgot-password" && method === "POST") {
      await fulfill(
        config.forgotPassword
          ? await config.forgotPassword(readBody(), url)
          : {
              json: ok(
                { resetToken: MOCK_RESET_TOKEN, expiresAt: futureIso(900) },
                "If that email is registered, reset instructions are on their way.",
              ),
            },
      );
      return;
    }

    if (path === "/api/auth/reset-password" && method === "POST") {
      void readBody();
      await fulfill({ json: ok({}, "Password has been reset. You can sign in now.") });
      return;
    }

    if (path === "/api/auth/session" && method === "GET") {
      const token = await requireAuth();
      if (!token) return;
      await fulfill({ json: ok(buildSessionData(DEFAULT_USER), "Session is valid.") });
      return;
    }

    if (path === "/api/auth/logout" && method === "POST") {
      const token = await requireAuth();
      if (!token) return;
      await fulfill({ json: ok({}, "Signed out.") });
      return;
    }

    if (path === "/api/auth/refresh" && method === "POST") {
      void readBody();
      await fulfill({
        json: ok(
          {
            access_token: MOCK_TOKEN,
            expires_at: futureIso(3600),
            refresh_token: MOCK_REFRESH_TOKEN,
          },
          "Session refreshed.",
        ),
      });
      return;
    }

    // ---- Content ----

    if (path === "/api/content/home" && method === "GET") {
      await fulfill({ json: ok(HOME_CONTENT) });
      return;
    }

    if (path === "/api/content/offers" && method === "GET") {
      const type = (url.searchParams.get("type") ?? "").trim().toLowerCase();
      let offers = OFFERS.slice();
      if (type) offers = offers.filter((offer) => offer.type.toLowerCase() === type);
      const paged = paginate(offers, url.searchParams.get("page"), url.searchParams.get("limit"), 20);
      await fulfill({
        json: ok({
          offers: paged.items,
          total: paged.total,
          page: paged.page,
          limit: paged.limit,
        }),
      });
      return;
    }

    // ---- Verticals: hotels, tours, visa ----

    if (path === "/api/hotels" && method === "GET") {
      const city = (url.searchParams.get("city") ?? "").trim().toLowerCase();
      let items = HOTELS.slice();
      if (city) {
        items = items.filter(
          (item) =>
            (item.city ?? "").toLowerCase().includes(city) ||
            item.country.toLowerCase().includes(city),
        );
      }
      const paged = paginate(items, url.searchParams.get("page"), url.searchParams.get("limit"), 20);
      await fulfill({
        json: ok({
          items: paged.items,
          total: paged.total,
          page: paged.page,
          limit: paged.limit,
          currency: "BDT",
          sampleData: true,
        }),
      });
      return;
    }

    const hotelDetailMatch = path.match(/^\/api\/hotels\/([^/]+)$/);
    if (hotelDetailMatch && method === "GET") {
      const id = decodeURIComponent(hotelDetailMatch[1]);
      const listing = HOTELS.find((item) => item.id === id);
      if (!listing) {
        await fulfill({ status: 404, json: fail(404, "Hotel not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      await fulfill({ json: ok(verticalDetail("hotel", listing)) });
      return;
    }

    if (path === "/api/tours" && method === "GET") {
      const country = (url.searchParams.get("country") ?? "").trim().toLowerCase();
      const nights = (url.searchParams.get("nights") ?? "").trim();
      let items = TOURS.slice();
      if (country) items = items.filter((item) => item.country.toLowerCase().includes(country));
      if (nights) {
        const wanted = Number.parseInt(nights, 10);
        if (Number.isFinite(wanted)) items = items.filter((item) => item.nights === wanted);
      }
      const paged = paginate(items, url.searchParams.get("page"), url.searchParams.get("limit"), 20);
      await fulfill({
        json: ok({
          items: paged.items,
          total: paged.total,
          page: paged.page,
          limit: paged.limit,
          currency: "BDT",
          sampleData: true,
        }),
      });
      return;
    }

    const tourDetailMatch = path.match(/^\/api\/tours\/([^/]+)$/);
    if (tourDetailMatch && method === "GET") {
      const id = decodeURIComponent(tourDetailMatch[1]);
      const listing = TOURS.find((item) => item.id === id);
      if (!listing) {
        await fulfill({ status: 404, json: fail(404, "Tour not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      await fulfill({ json: ok(verticalDetail("tour", listing)) });
      return;
    }

    if (path === "/api/visa/inquiries" && method === "POST") {
      const body = readBody();
      store.counters.inquiry += 1;
      await fulfill({
        json: ok(
          {
            inquiryId: `mock-inquiry-${store.counters.inquiry}`,
            visaId: stringValue(body.visaId),
            status: "received",
            name: stringValue(body.name),
            email: stringValue(body.email),
            country: stringValue(body.country),
            receivedAt: nowIso(),
            sampleData: true,
          },
          "Inquiry received.",
        ),
      });
      return;
    }

    if (path === "/api/visa" && method === "GET") {
      const country = (url.searchParams.get("country") ?? "").trim().toLowerCase();
      const type = (url.searchParams.get("type") ?? "").trim().toLowerCase();
      let items = VISA_LISTINGS.slice();
      if (country) items = items.filter((item) => item.country.toLowerCase().includes(country));
      if (type) {
        items = items.filter(
          (item) =>
            item.tags.some((tag) => tag.toLowerCase().includes(type)) ||
            item.title.toLowerCase().includes(type),
        );
      }
      const paged = paginate(items, url.searchParams.get("page"), url.searchParams.get("limit"), 20);
      await fulfill({
        json: ok({
          items: paged.items,
          total: paged.total,
          page: paged.page,
          limit: paged.limit,
          currency: "BDT",
          sampleData: true,
        }),
      });
      return;
    }

    const visaDetailMatch = path.match(/^\/api\/visa\/([^/]+)$/);
    if (visaDetailMatch && method === "GET") {
      const id = decodeURIComponent(visaDetailMatch[1]);
      const listing = VISA_LISTINGS.find((item) => item.id === id);
      if (!listing) {
        await fulfill({ status: 404, json: fail(404, "Visa not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      await fulfill({ json: ok(verticalDetail("visa", listing)) });
      return;
    }

    // ---- Account ----

    if (path === "/api/account" && (method === "GET" || method === "PATCH")) {
      if (config.account) {
        const override = await config.account(method, method === "PATCH" ? readBody() : {}, url);
        if (override) {
          await fulfill(override);
          return;
        }
      }
    }

    if (path === "/api/account" && method === "GET") {
      await fulfill({ json: ok(store.account) });
      return;
    }

    if (path === "/api/account" && method === "PATCH") {
      const body = readBody();
      const account = store.account;
      const user = account.user;
      if (typeof body.title === "string") user.title = body.title;
      if (typeof body.firstName === "string") user.firstName = body.firstName;
      if (typeof body.lastName === "string") user.lastName = body.lastName;
      if (typeof body.companyName === "string") user.companyName = body.companyName;
      if (typeof body.email === "string" && body.email) user.email = body.email;
      if (typeof body.mobile === "string") account.mobile = body.mobile;
      if (typeof body.phone === "string") account.mobile = body.phone;
      if (typeof body.address === "string") account.address = body.address;
      const geo = asRecord(body.geo);
      if (geo) {
        account.geo = {
          division: stringValue(geo.division, account.geo?.division ?? ""),
          district: stringValue(geo.district, account.geo?.district ?? ""),
          zone: stringValue(geo.zone, account.geo?.zone ?? ""),
          zip: stringValue(geo.zip, account.geo?.zip ?? ""),
        };
      }
      const agency = asRecord(body.agency);
      if (agency) {
        account.agency = {
          tradeLicenseNumber: stringValue(
            agency.tradeLicenseNumber,
            account.agency?.tradeLicenseNumber ?? "",
          ),
          civilAviationLicenseNumber: stringValue(
            agency.civilAviationLicenseNumber,
            account.agency?.civilAviationLicenseNumber ?? "",
          ),
          iataNumber: stringValue(agency.iataNumber, account.agency?.iataNumber ?? ""),
          currency: stringValue(agency.currency, account.agency?.currency ?? "BDT"),
        };
      }
      await fulfill({ json: ok(account, "Profile updated.") });
      return;
    }

    if (path === "/api/account/bookings" && method === "GET") {
      const status = (url.searchParams.get("status") ?? "").trim().toUpperCase();
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      let bookings = store.bookingOrder
        .map((id) => store.bookings.get(id))
        .filter((booking): booking is BookingFixture => Boolean(booking));
      if (status) bookings = bookings.filter((booking) => booking.status === status);
      if (from) bookings = bookings.filter((booking) => booking.createdAt >= from);
      if (to) bookings = bookings.filter((booking) => booking.createdAt <= `${to}T23:59:59.999Z`);
      const paged = paginate(bookings, url.searchParams.get("page"), url.searchParams.get("limit"), 20);
      await fulfill({
        json: ok({
          bookings: paged.items.map((booking) => accountBookingSummary(booking)),
          total: paged.total,
          page: paged.page,
          limit: paged.limit,
        }),
      });
      return;
    }

    if (path === "/api/account/travellers" && method === "GET") {
      await fulfill({ json: ok({ travellers: [...store.travellers.values()] }) });
      return;
    }

    if (path === "/api/account/travellers" && method === "POST") {
      const body = readBody();
      const raw = asRecord(body.traveller) ?? body;
      const passenger = normalizePassenger(raw);
      store.counters.traveller += 1;
      const travellerId = `mock-traveller-${store.counters.traveller}`;
      const traveller: Traveller = { travellerId, ...passenger, createdAt: nowIso() };
      store.travellers.set(travellerId, traveller);
      await fulfill({ json: ok(traveller, "Traveller saved.") });
      return;
    }

    const travellerDeleteMatch = path.match(/^\/api\/account\/travellers\/([^/]+)$/);
    if (travellerDeleteMatch && method === "DELETE") {
      const travellerId = decodeURIComponent(travellerDeleteMatch[1]);
      store.travellers.delete(travellerId);
      await fulfill({ json: ok({}, "Traveller removed.") });
      return;
    }

    // ---- Bookings (auth already enforced above) ----

    if (path === "/api/bookings" && method === "POST") {
      const body = readBody();
      const booking = createBooking(body);
      await fulfill({ json: ok(booking, "Booking draft created.") });
      return;
    }

    if (path === "/api/bookings" && method === "GET") {
      const status = (url.searchParams.get("status") ?? "").trim().toUpperCase();
      let bookings = store.bookingOrder
        .map((id) => store.bookings.get(id))
        .filter((booking): booking is BookingFixture => Boolean(booking));
      if (status) bookings = bookings.filter((booking) => booking.status === status);
      const paged = paginate(bookings, url.searchParams.get("page"), url.searchParams.get("limit"), 20);
      await fulfill({
        json: ok({
          bookings: paged.items.map((booking) => accountBookingSummary(booking)),
          total: paged.total,
          page: paged.page,
          limit: paged.limit,
        }),
      });
      return;
    }

    const bookingPassengersMatch = path.match(/^\/api\/bookings\/([^/]+)\/passengers$/);
    if (bookingPassengersMatch && method === "POST") {
      const booking = store.bookings.get(decodeURIComponent(bookingPassengersMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      const body = readBody();
      const rawPassengers = Array.isArray(body.passengers)
        ? body.passengers.map(asRecord).filter((item): item is Record<string, unknown> => item !== null)
        : [];
      if (rawPassengers.length > 0) {
        booking.passengers = rawPassengers.map(normalizePassenger);
        recalcBookingPrice(booking);
      }
      await fulfill({
        json: ok({ passengers: booking.passengers, price: booking.price }, "Passengers updated."),
      });
      return;
    }

    const bookingAddOnsMatch = path.match(/^\/api\/bookings\/([^/]+)\/add-ons$/);
    if (bookingAddOnsMatch && method === "GET") {
      const booking = store.bookings.get(decodeURIComponent(bookingAddOnsMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      await fulfill({ json: ok({ items: ADD_ON_CATALOG, currency: "BDT" }) });
      return;
    }
    if (bookingAddOnsMatch && method === "PUT") {
      const booking = store.bookings.get(decodeURIComponent(bookingAddOnsMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      const body = readBody();
      booking.addOns = addOnsFromSelections(body.selections);
      recalcBookingPrice(booking);
      await fulfill({
        json: ok({ addOns: booking.addOns, price: booking.price }, "Add-ons updated."),
      });
      return;
    }

    const bookingPaymentMatch = path.match(/^\/api\/bookings\/([^/]+)\/payment$/);
    if (bookingPaymentMatch && method === "POST") {
      const booking = store.bookings.get(decodeURIComponent(bookingPaymentMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      const body = readBody();
      const payment = confirmBooking(
        booking,
        stringValue(body.method, "card") || "card",
        stringValue(body.returnUrl) || undefined,
      );
      await fulfill({
        json: ok({ ...payment, payment, booking }, "Payment initiated."),
      });
      return;
    }
    if (bookingPaymentMatch && method === "GET") {
      const booking = store.bookings.get(decodeURIComponent(bookingPaymentMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      if (!booking.payment) {
        await fulfill({
          status: 404,
          json: fail(404, "No payment has been initiated.", { error_code: "NOT_FOUND" }),
        });
        return;
      }
      await fulfill({ json: ok(booking.payment) });
      return;
    }

    const bookingCancelMatch = path.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
    if (bookingCancelMatch && method === "POST") {
      const booking = store.bookings.get(decodeURIComponent(bookingCancelMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      void readBody();
      booking.status = "CANCELLED";
      booking.updatedAt = nowIso();
      if (booking.payment) booking.payment = { ...booking.payment, status: "CANCELLED" };
      await fulfill({ json: ok(booking, "Booking cancelled.") });
      return;
    }

    const bookingConfirmationMatch = path.match(/^\/api\/bookings\/([^/]+)\/confirmation$/);
    if (bookingConfirmationMatch && method === "GET") {
      const booking = store.bookings.get(decodeURIComponent(bookingConfirmationMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      if (booking.status !== "CONFIRMED") {
        await fulfill({
          status: 409,
          json: fail(409, "Booking is not confirmed yet.", { error_code: "CONFLICT" }),
        });
        return;
      }
      if (!booking.confirmation) {
        store.counters.invoice += 1;
        booking.confirmation = buildConfirmation(booking, store.counters.invoice);
      }
      await fulfill({ json: ok(booking.confirmation) });
      return;
    }

    const bookingMatch = path.match(/^\/api\/bookings\/([^/]+)$/);
    if (bookingMatch && method === "GET") {
      const booking = store.bookings.get(decodeURIComponent(bookingMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      await fulfill({ json: ok(booking) });
      return;
    }
    if (bookingMatch && method === "PATCH") {
      const booking = store.bookings.get(decodeURIComponent(bookingMatch[1]));
      if (!booking) {
        await fulfill({ status: 404, json: fail(404, "Booking not found.", { error_code: "NOT_FOUND" }) });
        return;
      }
      const body = readBody();
      if (asRecord(body.contact)) {
        booking.contact = normalizeContact(body.contact, booking.contact);
      }
      if (Array.isArray(body.addOns)) {
        booking.addOns = addOnsFromSelections(body.addOns);
      }
      if (typeof body.fareId === "string" && body.fareId) {
        booking.itinerary = selectFare(booking.itinerary as ItineraryPayload, body.fareId);
      }
      if (Array.isArray(body.passengers)) {
        const rawPassengers = body.passengers
          .map(asRecord)
          .filter((item): item is Record<string, unknown> => item !== null);
        if (rawPassengers.length > 0) booking.passengers = rawPassengers.map(normalizePassenger);
      }
      recalcBookingPrice(booking);
      booking.updatedAt = nowIso();
      await fulfill({ json: ok(booking, "Booking updated.") });
      return;
    }

    await fulfill({ status: 404, json: fail(404, "Not found.") });
  });
}

export function collectApiRequests(page: Page): string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) calls.push(request.url());
  });
  return calls;
}
