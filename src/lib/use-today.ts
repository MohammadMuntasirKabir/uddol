"use client";

import { useSyncExternalStore } from "react";

import { todayISO } from "./format";

const subscribeNothing = () => () => {};
const serverSnapshot = () => "";

export function useToday(): string {
  return useSyncExternalStore(subscribeNothing, todayISO, serverSnapshot);
}
