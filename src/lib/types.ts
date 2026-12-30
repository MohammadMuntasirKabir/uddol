/**
 * Shared TypeScript contracts for API payloads, form inputs and stored
 * snapshots. Type-only module: no runtime code or side effects.
 */

/** Standard JSON API envelope. `status` is true only for successful calls; `status_code` mirrors the HTTP/domain status code; `message` is user-facing copy. `data` is typed per endpoint; `retry_after` is seconds (e.g. for 429 responses); `request_id` and `error_code` support diagnostics when supplied. */
export type Envelope<T = unknown> = {
  status: boolean;
  status_code: number;
  message: string;
  data?: T;
  retry_after?: number;
  request_id?: string;
  error_code?: string;
  [key: string]: unknown;
};

/** Monetary amount in major units plus ISO 4217 currency code (for example `BDT`). */
export type Money = { amount: number; currency: string };

/** Airport/city master record. `utcOffsetMinutes` is minutes east of UTC; additive fields are optional and may be absent on older APIs. */
export type Airport = {
  code: string;
  city: string;
  name: string;
  country: string;
  domestic: boolean;
  utcOffsetMinutes: number;
  // Additive master-data fields from the parity contract.
  icao?: string;
  cityId?: string;
  cityCode?: string;
  countryCode?: string;
  region?: string;
  aliases?: string[];
  isPopular?: boolean;
  lat?: number;
  lon?: number;
  timezone?: string;
  type?: "airport" | "city";
  isSelectable?: boolean;
  updatedAt?: string;
};

/** Airline display record; `color` is a CSS colour string used for badges. */
export type Airline = {
  code: string;
  name: string;
  color: string;
  iata?: string;
  icao?: string;
  logoUrl?: string;
  country?: string;
  countryCode?: string;
  slug?: string;
  isPopular?: boolean;
};

/** One end of an itinerary leg. `at` is a local ISO timestamp (`YYYY-MM-DDTHH:MM[:SS]`) without a timezone offset. */
export type FlightEndpoint = { airport: string; city: string; at: string };

/** Per-passenger-type fare math: `count` travellers, `unit` fare and `subtotal` in major currency units. */
export type FareBucket = { count: number; unit: number; subtotal: number };

/** Fare buckets for adults, children and infants. */
export type FareBreakdown = {
  adults: FareBucket;
  children: FareBucket;
  infants: FareBucket;
};

/** Supported fare families. */
export type FareType = "regular" | "student" | "umrah";

/** Result sort keys. */
export type SortBy = "cheapest" | "fastest" | "best" | "earliest";

/** One leg of a multi-city (or derived) search; codes are uppercase 3-letter airport codes and `depart` is a strict `YYYY-MM-DD` date. */
export type SearchLeg = {
  from: string;
  to: string;
  depart: string;
  fromType?: "airport" | "city";
  toType?: "airport" | "city";
};

/** Operated flight segment within an itinerary; times are local ISO timestamps and durations/layovers are in minutes. */
export type Segment = {
  carrier: string;
  marketingCarrier?: string;
  flightNumber: string;
  aircraft?: string;
  from: string;
  to: string;
  departAt: string;
  arriveAt: string;
  terminalFrom?: string;
  terminalTo?: string;
  durationMinutes: number;
  layoverMinutes?: number;
};

/** A leg grouping one or more segments from departure to arrival; durations are minutes and `stops` counts intermediate stops (not the destination). */
export type ItineraryLeg = {
  departure: FlightEndpoint;
  arrival: FlightEndpoint;
  durationMinutes: number;
  stops: number;
  stopAirports: string[];
  segments?: Segment[];
};

/** Refund/change rules; `feeFrom` is in major currency units and `null` means no charge or unknown per provider. */
export type FareFamilyRules = {
  refund?: { allowed: boolean; feeFrom?: number | null };
  change?: { allowed: boolean; feeFrom?: number | null };
};

/** Baggage allowances: kilograms and piece counts. */
export type FareFamilyBaggage = {
  carryOnKg: number;
  checkedKg: number;
  pieces: number;
};

/** Bookable fare family returned on an itinerary; `seatsLeft`/`expiresAt` are optional live hints. */
export type FareFamily = {
  fareId: string;
  brandName: string;
  fareName: string;
  cabin: string;
  bookingCode: string;
  fareBasis: string;
  refundable: boolean;
  changeable: boolean;
  baggage: FareFamilyBaggage;
  price: Money;
  totalPrice: Money;
  fareBreakdown?: FareBreakdown;
  rules?: FareFamilyRules;
  seatsLeft?: number;
  expiresAt?: string;
};

/** Detailed fare rules response; penalties are in major currency units at/before departure or on no-show, and `expiresAt` is an ISO timestamp. */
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
    paxType: string;
    type: "cancel" | "change";
    beforeDeparture?: number | null;
    noShow?: number | null;
    currency: string;
  }[];
  breakdown: { paxType: string; base: number; tax: number; total: number; count: number }[];
  source: "mock" | "provider";
  expiresAt: string;
};

/** Generic facet bucket count. */
export type FacetCount = { value: number | string | boolean; count: number };

/** Result filter facets: price bounds, stop counts, airline counts/min prices, departure windows, refundability and baggage weights. */
export type Facets = {
  price: { min: number; max: number };
  stops: { value: number; count: number }[];
  airlines: { code: string; name: string; count: number; minPrice: number }[];
  departWindows: { key: "00-06" | "06-12" | "12-18" | "18-24"; count: number }[];
  refundable: { value: boolean; count: number }[];
  baggage: { kg: number; count: number }[];
};

/** Lifecycle status of an asynchronous flight search session. */
export type SearchSessionStatus =
  | "pending"
  | "partial"
  | "complete"
  | "empty"
  | "failed"
  | "expired";

/** Normalized search criteria echoed by search sessions; `legs` includes the derived return leg for round trips and `currency` is an optional ISO code. */
export type SearchCriteria = {
  tripType: SearchQuery["tripType"];
  legs: SearchLeg[];
  returnDate?: string;
  adults: number;
  children: number;
  infants: number;
  cabin: CabinClass;
  fareType?: FareType;
  currency?: string;
  directOnly?: boolean;
};

/** Flight search session payload. `progress` is a percentage (0–100), `expiresAt` is an ISO timestamp, and counts/itineraries reflect results so far. */
export type SearchSessionData = {
  searchId: string;
  status: SearchSessionStatus;
  progress: number;
  expiresAt: string;
  criteria?: SearchCriteria;
  currency: string;
  itineraries: Itinerary[];
  return_itineraries?: Itinerary[];
  filters: Facets;
  totalCount: number;
  sampleData?: boolean;
};

/** Alias of `SearchSessionData` retained for API compatibility. */
export type SearchSession = SearchSessionData;

/** Flight itinerary model. Prices are in major currency units; timestamps are local ISO without offset; additive fields are optional. */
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
  baggage?: { carryOnKg?: number; checkedKg?: number; pieces?: number } | null;
  fareBreakdown?: FareBreakdown;
  price: { amount: number; currency: string };
  totalPrice: { amount: number; currency: string };
  // Additive parity fields; older responses omit them.
  searchId?: string;
  expiresAt?: string;
  segments?: Segment[];
  legs?: ItineraryLeg[];
  fareFamilies?: FareFamily[];
  seatsLeft?: number;
  refundableLabel?: string;
  fareId?: string;
};

/** Cabin classes supported by the search form. */
export type CabinClass = "economy" | "premium_economy" | "business" | "first";
/** Simple trip types (multi-city is added inline on `SearchQuery`). */
export type TripType = "one_way" | "round_trip";

/** Canonical flight search query shared by URL, storage and API. Codes are uppercase; dates use strict `YYYY-MM-DD` (empty allowed before validation); traveller counts are validated separately. */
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
  fareType?: FareType;
  preferredAirline?: string;
  legs?: SearchLeg[];
};

/** Query block echoed by `/api/flights/search` responses; `return` is null unless round-trip and `legs` is present for multi-city searches. */
export type SearchResultsQuery = {
  from: string;
  to: string;
  depart: string;
  return: string | null;
  tripType: SearchQuery["tripType"];
  adults: number;
  children: number;
  infants: number;
  cabin: CabinClass;
  fareType?: FareType;
  preferredAirline?: string;
  legs?: SearchLeg[];
};

/** Flight search results response. `return_itineraries` is empty for one-way trips; `sampleData` marks mock/sample content; facets/status/search metadata are optional. */
export type SearchResultsData = {
  query: SearchResultsQuery;
  currency: string;
  itineraries: Itinerary[];
  return_itineraries: Itinerary[];
  sampleData?: boolean;
  searchId?: string;
  expiresAt?: string;
  totalCount?: number;
  filters?: Facets;
  status?: SearchSessionStatus;
};

/** One day in the fare calendar: date (`YYYY-MM-DD`), optional lowest total in major units and availability flag. */
export type FareCalendarDay = { date: string; minTotal?: number; available: boolean };

/** Fare calendar response for a route; `days` are calendar entries and amounts are in `currency`. */
export type FareCalendarData = {
  from: string;
  to: string;
  currency: string;
  days: FareCalendarDay[];
  sampleData?: boolean;
};

/** Result of revalidating a fare: prices in major units, `changed` when the total differs and `expiresAt` as an ISO timestamp. */
export type FareRevalidateResult = {
  fareId: string;
  price: Money;
  totalPrice: Money;
  changed: boolean;
  expiresAt: string;
};

/** Authenticated user profile as stored in the session. `email` is always present and trimmed; optional profile fields are omitted when absent. */
export type AuthUser = {
  email: string;
  title?: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  accountType?: "agency" | "individual";
  emailVerified?: boolean;
};

/** OTP/second-factor challenge issued by login. */
export type LoginChallenge = {
  challengeId: string;
  type: "otp" | string;
  expiresAt: string;
  note?: string;
};

/** Login response data: token fields (`access_token`, optional refresh/expiry) and/or a challenge; `user` is optional when a challenge requires verification. */
export type LoginData = {
  access_token?: string;
  token_type?: string;
  expires_at?: string | number;
  refresh_token?: string;
  user?: AuthUser;
  challenge?: LoginChallenge;
  [key: string]: unknown;
};

/** Snake-case auth session token payload used in API responses. */
export type AuthSession = {
  access_token: string;
  token_type?: string;
  expires_at?: string | number;
  refresh_token?: string;
  user?: AuthUser;
};

/** `GET /api/auth/session` response with user and ISO issue/expiry timestamps. */
export type SessionResponse = {
  user: AuthUser;
  expiresAt: string;
  issuedAt: string;
};

/** Password reset completion payload (token plus new password confirmation). */
export type ResetPasswordPayload = {
  token: string;
  password: string;
  confirmPassword: string;
};

/** Forgot-password request payload. */
export type ForgotPasswordPayload = { email: string };

/** OTP verification payload for signup/login/reset flows. */
export type VerifyOtpPayload = {
  email: string;
  otp: string;
  purpose?: "signup" | "login" | "reset";
};

/** OTP resend request payload. */
export type OtpResendPayload = {
  email: string;
  purpose: "signup" | "login" | "reset";
};

/** Login OTP challenge verification payload. */
export type LoginOtpVerifyPayload = {
  challengeId: string;
  otp: string;
  rememberDevice?: boolean;
};

/** Individual account registration payload (camelCase form fields). */
export type IndividualRegisterPayload = {
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  password: string;
  termsAccepted: boolean;
  termsVersion: string;
};

/** Account profile response: base user plus optional contact, address, geo and agency details. */
export type AccountProfile = {
  user: AuthUser;
  mobile?: string;
  address?: string;
  geo?: { division: string; district: string; zone: string; zip: string };
  agency?: {
    tradeLicenseNumber?: string;
    civilAviationLicenseNumber?: string;
    iataNumber?: string;
    currency?: string;
  };
  createdAt?: string;
};

/** Passenger/traveller payload. Dates are `YYYY-MM-DD`; passport details are optional; `wheelchair` accepts a boolean or free-text detail. */
export type Passenger = {
  type: "adult" | "child" | "infant";
  title: "MR" | "MRS" | "MS" | "DR";
  firstName: string;
  lastName: string;
  gender?: "M" | "F" | "O" | "X";
  dateOfBirth: string;
  nationality: string;
  mobile?: string;
  passport?: {
    number: string;
    expiry: string;
    issueCountry: string;
    issuePlace?: string;
    fileId?: string;
  };
  frequentFlyer?: string | { airline?: string; number?: string; [key: string]: unknown };
  meal?: string;
  wheelchair?: boolean | string;
  seatPreference?: string;
};

/** Booking contact details; `countryCode` is the dial-code value selected in the form. */
export type Contact = {
  email: string;
  mobile: string;
  countryCode: string;
};

/** Purchasable booking add-on with price in major units and ISO currency. */
export type BookingAddOn = {
  code: string;
  label: string;
  type: string;
  price: number;
  currency: string;
};

/** Booking price breakdown in major units: components plus total and ISO currency. */
export type BookingPrice = {
  base: number;
  tax: number;
  addOns: number;
  fees: number;
  discount: number;
  total: number;
  currency: string;
};

/** Booking lifecycle status values. */
export type BookingStatus =
  | "DRAFT"
  | "AWAITING_PAYMENT"
  | "CONFIRMED"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED";

/** Payment intent lifecycle status values. */
export type PaymentIntentStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED";

/** Supported payment method identifiers (APIs may return other strings). */
export type PaymentMethod = "card" | "bkash" | "nagad" | "rocket" | "bank" | "emi";

/** Payment intent returned for a booking; `expiresAt` is an ISO timestamp and redirect URL/instructions are optional. */
export type PaymentIntent = {
  paymentId: string;
  bookingId: string;
  status: PaymentIntentStatus;
  method: PaymentMethod | string;
  amount: number;
  currency: string;
  redirectUrl?: string;
  instructions?: string;
  expiresAt: string;
};

/** Booking confirmation details: PNR, ticket numbers, invoice, itinerary/return itinerary and baggage entitlements. */
export type Confirmation = {
  pnr: string;
  ticketNumbers: string[];
  invoice: {
    id: string;
    number: string;
    issuedAt: string;
    total: number;
    currency: string;
  };
  itinerary: Itinerary;
  returnItinerary?: Itinerary | null;
  passengers: Passenger[];
  baggage: {
    passengerIndex: number;
    segmentIndex: number;
    checkedKg: number;
    pieces: number;
  }[];
};

/** Booking record. Timestamps are ISO strings; `holdExpiresAt`/`expiresAt` are hold deadlines; optional payment and confirmation appear as booking progresses. */
export type Booking = {
  bookingId: string;
  status: BookingStatus;
  searchId: string;
  itinerary: Itinerary;
  returnItinerary?: Itinerary | null;
  returnItineraryId?: string;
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
  sampleData?: boolean;
};

/** Compact booking row for account lists; `status` may be an unknown server string. */
export type BookingSummary = {
  bookingId: string;
  pnr?: string;
  status: BookingStatus | string;
  route: { from: string; to: string };
  departAt: string;
  airline: { code: string; name: string };
  total: Money;
  createdAt: string;
};

/** Alias of `BookingSummary` used by account responses. */
export type AccountBookingSummary = BookingSummary;

/** Saved traveller profile: `Passenger` plus server id and creation timestamp. */
export type Traveller = Passenger & {
  travellerId: string;
  createdAt: string;
};

/** Feature flags advertised by `/api/meta`; `fareTypes` lists enabled fare types and `fareFamilies` is optional. */
export type Capabilities = {
  search: boolean;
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
  fareTypes: FareType[];
  fareFamilies?: boolean;
};

/** Public `/api/meta` metadata: name, mode, availability flags and optional capabilities/version/dataVersion. */
export type MetaData = {
  name: string;
  mode?: "live" | "mock";
  loginAvailable: boolean;
  resetAvailable: boolean;
  capabilities?: Capabilities;
  version?: string;
  dataVersion?: string;
};

/** City master record with airport membership, airport count and selectability. */
export type CityNode = {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  airportCodes: string[];
  airportCount: number;
  isSelectable: boolean;
};

/** Country geo record with ISO codes, dial code, region and optional flag. */
export type GeoCountry = {
  code: string;
  name: string;
  iso3: string;
  dialCode: string;
  region?: string;
  flag?: string;
};

/** City geo record linked to a country code. */
export type GeoCity = {
  id: string;
  name: string;
  countryCode: string;
  region?: string;
  lat?: number;
  lon?: number;
};

/** Promotional offer content item with optional validity window and CTA. */
export type Offer = {
  id: string;
  slug?: string;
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

/** Homepage banner slide with image, target URL, alt text and placement key. */
export type HomeBanner = {
  id: string;
  imageUrl: string;
  targetUrl: string;
  alt: string;
  placement: string;
};

/** Homepage destination card; `fromPrice` in optional currency plus link `href`. */
export type HomeDestination = {
  code: string;
  city: string;
  country: string;
  fromPrice?: number;
  currency?: string;
  imageUrl?: string;
  href: string;
};

/** Homepage hot-deal teaser with title, optional body and CTA label. */
export type HomeHotDeal = {
  id: string;
  title: string;
  body?: string;
  cta: string;
};

/** Homepage content bundle: banners, offers, destinations, top airlines, deals, trust/licence info and sample-data flag. */
export type HomeContent = {
  version: string;
  generatedAt: string;
  banners: HomeBanner[];
  offers: Offer[];
  destinations: HomeDestination[];
  topAirlines: { code: string; name: string; logoUrl?: string }[];
  hotDeals: HomeHotDeal[];
  trust: { licences: { label: string; number: string }[]; paymentMethods: string[] };
  sampleData?: boolean;
};

/** Shared listing shape for hotels, tours and visas; prices are in major units and `nights`/`rating` are optional. */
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

/** Hotel listing extending `VerticalListing` (kind `hotel`) with star/guest ratings, images and facilities. */
export type Hotel = VerticalListing & {
  kind: "hotel";
  starRating?: number;
  guestRating?: number;
  reviewCount?: number;
  address?: string;
  distanceKm?: number;
  images?: string[];
  facilities?: string[];
};

/** Tour/holiday listing extending `VerticalListing` (kind `tour`) with duration, Umrah flag and highlights. */
export type Tour = VerticalListing & {
  kind: "tour";
  durationDays?: number;
  durationNights?: number;
  isUmrah?: boolean;
  highlights?: string[];
};

/** Visa listing extending `VerticalListing` (kind `visa`) with visa type, processing/stay/validity days and requirements. */
export type Visa = VerticalListing & {
  kind: "visa";
  visaType?: string;
  processingDays?: number;
  stayDays?: number;
  validityDays?: number;
  requirements?: string[];
};

/** Paginated vertical listings response (`page` is 1-based, `limit` is page size, amounts in `currency`). */
export type VerticalListingsData = {
  items: VerticalListing[];
  total: number;
  page: number;
  limit: number;
  currency: string;
  sampleData?: boolean;
};
