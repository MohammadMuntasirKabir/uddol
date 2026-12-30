import type { Page } from "@playwright/test";

export type MetaPayload = {
  name: string;
  mode: "live" | "mock";
  loginAvailable: boolean;
  resetAvailable: boolean;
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
  };
  currency: string;
  itineraries: ItineraryPayload[];
  return_itineraries: ItineraryPayload[];
  sampleData: boolean;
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

export function resultsFor(url: URL, options: { empty?: boolean } = {}): SearchResultsPayload {
  const from = (url.searchParams.get("from") ?? "DAC").toUpperCase();
  const to = (url.searchParams.get("to") ?? "CXB").toUpperCase();
  const depart = url.searchParams.get("depart") || "2027-03-10";
  const tripType = url.searchParams.get("tripType") === "round_trip" ? "round_trip" : "one_way";
  const returnDate = url.searchParams.get("return");
  const isRound = tripType === "round_trip" && Boolean(returnDate);
  const empty = options.empty ?? false;
  return {
    query: {
      from,
      to,
      depart,
      return: isRound ? returnDate : null,
      tripType,
      adults: Number(url.searchParams.get("adults") ?? "1") || 1,
      children: Number(url.searchParams.get("children") ?? "0") || 0,
      infants: Number(url.searchParams.get("infants") ?? "0") || 0,
      cabin: url.searchParams.get("cabin") ?? "economy",
    },
    currency: "BDT",
    itineraries: empty ? [] : OUTBOUND_SPECS.map((spec) => makeItinerary(spec, depart, from, to)),
    return_itineraries:
      empty || !isRound
        ? []
        : RETURN_SPECS.map((spec) => makeItinerary(spec, returnDate ?? depart, to, from)),
    sampleData: true,
  };
}

export function searchReply(url: URL, options: { empty?: boolean } = {}): Reply {
  return { json: ok(resultsFor(url, options)) };
}

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept",
};

/**
 * Intercepts every browser-side /api/** request so specs never touch the real backend.
 * Handles the CORS preflight because the app talks cross-origin to the API base URL.
 */
export async function mockApi(page: Page, config: ApiConfig = {}): Promise<void> {
  const airports = config.airports ?? AIRPORTS;
  const meta = config.meta ?? DEFAULT_META;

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

    if (path === "/api/meta" && method === "GET") {
      await fulfill({ json: ok(meta) });
      return;
    }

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

    if (path === "/api/flights/search" && method === "GET") {
      await fulfill(config.search ? await config.search(url) : searchReply(url));
      return;
    }

    if (path === "/api/auth/register" && method === "POST") {
      await fulfill(
        config.register
          ? await config.register(readBody(), url)
          : { json: ok(null, "We sent a 4-digit code to your email.") },
      );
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

    if (path === "/api/auth/login" && method === "POST") {
      await fulfill(
        config.login
          ? await config.login(readBody(), url)
          : {
              json: ok(
                {
                  access_token: "test-token-123",
                  token_type: "bearer",
                  user: {
                    email: "qa.tester@example.com",
                    firstName: "Qa",
                    lastName: "Tester",
                    companyName: "Example Travel",
                  },
                },
                "Signed in.",
              ),
            },
      );
      return;
    }

    if (path === "/api/auth/forgot-password" && method === "POST") {
      await fulfill(
        config.forgotPassword
          ? await config.forgotPassword(readBody(), url)
          : { json: ok(null, "If that email is registered, reset instructions are on their way.") },
      );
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
