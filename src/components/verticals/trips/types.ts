import type { VerticalListing } from "@/lib/types";

export type TourListing = VerticalListing & { kind: "tour" };
export type VisaListing = VerticalListing & { kind: "visa" };

export type TourListData = {
  items: TourListing[];
  total: number;
  page: number;
  limit: number;
  currency: string;
  sampleData?: boolean;
};

export type VisaListData = {
  items: VisaListing[];
  total: number;
  page: number;
  limit: number;
  currency: string;
  sampleData?: boolean;
};

export type TourItineraryDay = { day: number; title: string; description: string };

export type TourDeparture = { date: string; price: number; seatsLeft?: number };

export type TourDetail = {
  id: string;
  title: string;
  category: "holiday" | "umrah" | string;
  country: string;
  city?: string | null;
  nights: number;
  days: number;
  priceFrom: { amount: number; currency: string };
  rating?: number | null;
  reviewCount?: number | null;
  description?: string | null;
  tags?: string[];
  itinerary?: TourItineraryDay[];
  inclusions?: string[];
  exclusions?: string[];
  departures?: TourDeparture[];
  sampleData?: boolean;
};

export type VisaDetail = {
  id: string;
  title: string;
  country: string;
  countryCode: string;
  visaType: string;
  entryType: string;
  stayDays: number;
  validityDays: number;
  processingDays: number;
  price: { amount: number; currency: string };
  fees: { service: number; government: number };
  requirements?: string[];
  steps?: string[];
  documents?: string[];
  description?: string | null;
  sampleData?: boolean;
};

export type VisaInquiryReceipt = {
  inquiryId: string;
  receivedAt: string;
  sampleData?: boolean;
};
