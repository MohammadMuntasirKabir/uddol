export const BOOKING_DRAFT_KEY = "uddol.booking.draft";

export type StoredBookingDraft = {
  bookingId: string;
  searchId: string;
  itineraryId: string;
  fareId?: string;
  returnItineraryId?: string;
  returnFareId?: string;
  ownerEmail?: string;
  step?: number;
  updatedAt?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function clearBookingDraft(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(BOOKING_DRAFT_KEY);
  } catch {
    // Session storage can be unavailable; nothing else to clean up.
  }
}

export function readBookingDraft(): StoredBookingDraft | null {
  const storage = getStorage();
  if (!storage) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(BOOKING_DRAFT_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    clearBookingDraft();
    return null;
  }
  if (
    !isRecord(parsed) ||
    typeof parsed.bookingId !== "string" ||
    !parsed.bookingId.trim() ||
    typeof parsed.searchId !== "string" ||
    !parsed.searchId.trim() ||
    typeof parsed.itineraryId !== "string" ||
    !parsed.itineraryId.trim()
  ) {
    clearBookingDraft();
    return null;
  }
  const draft: StoredBookingDraft = {
    bookingId: parsed.bookingId,
    searchId: parsed.searchId,
    itineraryId: parsed.itineraryId,
  };
  if (typeof parsed.fareId === "string" && parsed.fareId.trim()) draft.fareId = parsed.fareId;
  if (typeof parsed.returnItineraryId === "string" && parsed.returnItineraryId.trim()) {
    draft.returnItineraryId = parsed.returnItineraryId;
  }
  if (typeof parsed.returnFareId === "string" && parsed.returnFareId.trim()) {
    draft.returnFareId = parsed.returnFareId;
  }
  if (typeof parsed.ownerEmail === "string" && parsed.ownerEmail.trim()) {
    draft.ownerEmail = parsed.ownerEmail;
  }
  if (
    typeof parsed.step === "number" &&
    Number.isInteger(parsed.step) &&
    parsed.step >= 1 &&
    parsed.step <= 4
  ) {
    draft.step = parsed.step;
  }
  if (typeof parsed.updatedAt === "string") draft.updatedAt = parsed.updatedAt;
  return draft;
}

export function writeBookingDraft(draft: StoredBookingDraft): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // The booking stays usable in memory if session storage is unavailable.
  }
}
