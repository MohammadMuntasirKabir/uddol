"use client";

import { useSyncExternalStore } from "react";

import { todayISO } from "./format";

const subscribeNothing = () => () => {};
const serverSnapshot = () => "";

/**
 * Client hook returning today's `YYYY-MM-DD` date in the browser's local time
 * zone. Returns `""` for the server snapshot, so consumers must handle an empty
 * value before hydration.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribeNothing, todayISO, serverSnapshot);
}
