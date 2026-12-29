export type Envelope<T = unknown> = {
  status: boolean;
  status_code: number;
  message: string;
  data?: T;
  [key: string]: unknown;
};

export type Airport = {
  code: string;
  city: string;
  name: string;
  country: string;
  domestic: boolean;
  utcOffsetMinutes: number;
};

export type Airline = { code: string; name: string; color: string };

export type FlightEndpoint = { airport: string; city: string; at: string };

export type Itinerary = {
  id: string;
  airline: Airline;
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
  seatsLeft: number;
  price: { amount: number; currency: string };
  totalPrice: { amount: number; currency: string };
};

export type CabinClass = "economy" | "premium_economy" | "business" | "first";
export type TripType = "one_way" | "round_trip";

export type SearchQuery = {
  tripType: TripType | "multi_city";
  from: string;
  to: string;
  depart: string;
  returnDate: string;
  adults: number;
  children: number;
  infants: number;
  cabin: CabinClass;
};

export type SearchResultsData = {
  query: SearchQuery & { from: string; to: string; depart: string; return: string | null };
  currency: string;
  itineraries: Itinerary[];
  return_itineraries: Itinerary[];
  sampleData?: boolean;
};

export type AuthUser = {
  email: string;
  title?: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
};

export type LoginData = {
  access_token?: string;
  token_type?: string;
  user?: AuthUser;
  [key: string]: unknown;
};

export type MetaData = {
  name: string;
  mode: "live" | "mock";
  loginAvailable: boolean;
};
