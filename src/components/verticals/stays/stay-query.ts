import { addDays, dayOffset, isStrictIsoDate } from "@/lib/format";

import type { StayDetailContext, StayQuery } from "./types";

export type RawStayParams = Record<string, string | string[] | undefined>;

export const STAY_HORIZON_DAYS = 330;
export const STAY_MAX_GUESTS = 8;
export const STAY_MAX_GUESTS_API = 20;

export function firstStayParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : "";
  return typeof value === "string" ? value : "";
}

export function dhakaToday(): string {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

export function stayHorizonEnd(today: string): string {
  const end = addDays(today, STAY_HORIZON_DAYS);
  return end || today;
}

export function defaultStayQuery(today: string): StayQuery {
  const checkIn = addDays(today, 1) || today;
  const checkOut = addDays(checkIn, 2) || checkIn;
  return { city: "", checkIn, checkOut, guests: 2 };
}

export function parseStaySearchParams(raw: RawStayParams, today: string): StayQuery {
  const defaults = defaultStayQuery(today);
  const horizon = stayHorizonEnd(today);

  const city = firstStayParam(raw.city).trim().slice(0, 80);

  const guestsRaw = Number.parseInt(firstStayParam(raw.guests), 10);
  const guests = Number.isFinite(guestsRaw)
    ? Math.min(STAY_MAX_GUESTS, Math.max(1, guestsRaw))
    : defaults.guests;

  const checkInRaw = firstStayParam(raw.checkIn);
  let checkIn =
    isStrictIsoDate(checkInRaw) && checkInRaw >= today && checkInRaw <= horizon
      ? checkInRaw
      : defaults.checkIn;

  const checkOutRaw = firstStayParam(raw.checkOut);
  let checkOut =
    isStrictIsoDate(checkOutRaw) && checkOutRaw > checkIn ? checkOutRaw : addDays(checkIn, 1);

  if (!checkOut) checkOut = defaults.checkOut;
  if (checkOut > horizon && checkIn < horizon) {
    // Keep the range inside the published horizon.
    checkOut = horizon;
    if (checkOut <= checkIn) {
      checkIn = defaults.checkIn;
      checkOut = defaults.checkOut;
    }
  }

  return { city, checkIn, checkOut, guests };
}

export function parseStayDetailParams(raw: RawStayParams): StayDetailContext {
  const city = firstStayParam(raw.city).trim().slice(0, 80);

  const checkInRaw = firstStayParam(raw.checkIn);
  const checkOutRaw = firstStayParam(raw.checkOut);
  const checkIn = isStrictIsoDate(checkInRaw) ? checkInRaw : null;
  const checkOut = isStrictIsoDate(checkOutRaw) ? checkOutRaw : null;
  const validRange = Boolean(checkIn && checkOut && checkIn < checkOut);
  const nights = validRange && checkIn && checkOut ? Math.max(1, dayOffset(checkIn, checkOut)) : null;

  const guestsRaw = Number.parseInt(firstStayParam(raw.guests), 10);
  const guests =
    Number.isFinite(guestsRaw) && guestsRaw >= 1 && guestsRaw <= STAY_MAX_GUESTS_API
      ? guestsRaw
      : null;

  return {
    city,
    checkIn: validRange ? checkIn : null,
    checkOut: validRange ? checkOut : null,
    nights,
    guests,
  };
}

export function staysSearchHref(query: StayQuery): string {
  const params = new URLSearchParams();
  if (query.city) params.set("city", query.city);
  params.set("checkIn", query.checkIn);
  params.set("checkOut", query.checkOut);
  params.set("guests", String(query.guests));
  return `/stays?${params.toString()}`;
}

export function stayDetailHref(baseHref: string | undefined, id: string, query: StayQuery): string {
  const safeBase =
    baseHref && baseHref.startsWith("/stays/") ? baseHref.split("?")[0] : `/stays/${encodeURIComponent(id)}`;
  const params = new URLSearchParams();
  if (query.city) params.set("city", query.city);
  params.set("checkIn", query.checkIn);
  params.set("checkOut", query.checkOut);
  params.set("guests", String(query.guests));
  return `${safeBase}?${params.toString()}`;
}

export function guestsLabel(guests: number): string {
  return `${guests} ${guests === 1 ? "guest" : "guests"}`;
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!isStrictIsoDate(checkIn) || !isStrictIsoDate(checkOut) || checkOut <= checkIn) return 1;
  return Math.max(1, dayOffset(checkIn, checkOut));
}
