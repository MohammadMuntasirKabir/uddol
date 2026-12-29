import type { Itinerary, SearchQuery } from "./types";

export type Selection = {
  query: SearchQuery;
  outbound: Itinerary;
  returning?: Itinerary | null;
};

const KEY = "uddol.selection";

export function saveSelection(selection: Selection): void {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(selection));
  } catch {
    // Session storage can be unavailable in private modes; the book page handles a missing selection.
  }
}

export function readSelection(): Selection | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Selection;
    return parsed && parsed.outbound && parsed.query ? parsed : null;
  } catch {
    return null;
  }
}
