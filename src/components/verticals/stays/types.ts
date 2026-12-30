import type { Money } from "@/lib/types";

export type StayListing = {
  id: string;
  kind: "hotel";
  title: string;
  city: string;
  country: string;
  nights?: number;
  rating?: number;
  reviewCount?: number;
  priceFrom: Money;
  imageUrl?: string | null;
  href: string;
  tags: string[];
};

export type StayListData = {
  items: StayListing[];
  total: number;
  page: number;
  limit: number;
  currency: string;
  sampleData?: boolean;
};

export type StayPolicies = {
  checkIn: string;
  checkOut: string;
  cancellation: string;
};

export type StayRoom = {
  id: string;
  name: string;
  description: string;
  maxGuests: number;
  price: Money;
  breakfastIncluded: boolean;
  refundable: boolean;
};

export type StayDetail = {
  id: string;
  kind?: "hotel";
  title: string;
  city: string;
  country: string;
  address?: string;
  rating?: number;
  reviewCount?: number;
  amenities: string[];
  description: string;
  policies: StayPolicies;
  rooms: StayRoom[];
  sampleData?: boolean;
};

export type StayQuery = {
  city: string;
  checkIn: string;
  checkOut: string;
  guests: number;
};

export type StayDetailContext = {
  city: string;
  checkIn: string | null;
  checkOut: string | null;
  nights: number | null;
  guests: number | null;
};
