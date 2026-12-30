export const OFFER_TYPES = ["flight", "hotel", "tour", "visa", "bank"] as const;

export type OfferType = (typeof OFFER_TYPES)[number];

export type OfferFilter = "all" | OfferType;

export type Offer = {
  id: string;
  slug?: string;
  type: OfferType;
  title: string;
  body?: string;
  promoCode?: string;
  validFrom?: string;
  validUntil?: string;
  imageUrl?: string;
  cta?: { label: string; href: string };
  terms?: string;
  sampleData?: boolean;
};

export type OffersPayload = {
  offers: Offer[];
  total: number;
  page?: number;
  limit?: number;
  sampleData?: boolean;
};

export const OFFER_FILTERS: { value: OfferFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "flight", label: "Flights" },
  { value: "hotel", label: "Stays" },
  { value: "tour", label: "Holidays" },
  { value: "visa", label: "Visa" },
  { value: "bank", label: "Banking" },
];

export const OFFER_TYPE_LABELS: Record<OfferType, string> = {
  flight: "Flights",
  hotel: "Stays",
  tour: "Holidays",
  visa: "Visa",
  bank: "Banking",
};

export function isOfferType(value: string): value is OfferType {
  return (OFFER_TYPES as readonly string[]).includes(value);
}

function isOffer(value: unknown): value is Offer {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    typeof record.title !== "string" ||
    typeof record.type !== "string" ||
    !isOfferType(record.type)
  ) {
    return false;
  }
  if (record.cta !== undefined) {
    if (!record.cta || typeof record.cta !== "object") return false;
    const cta = record.cta as Record<string, unknown>;
    if (typeof cta.label !== "string" || typeof cta.href !== "string") return false;
  }
  return true;
}

export function normalizeOffersPayload(value: unknown): OffersPayload | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.offers)) return null;
  const offers = record.offers.filter(isOffer);
  return {
    offers,
    total: typeof record.total === "number" ? record.total : offers.length,
    page: typeof record.page === "number" ? record.page : 1,
    limit: typeof record.limit === "number" ? record.limit : offers.length,
    sampleData: record.sampleData === true,
  };
}
