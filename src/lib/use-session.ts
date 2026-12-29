"use client";

import { useSyncExternalStore } from "react";

import { getSession, subscribeSession, type Session } from "./session";

const subscribeNothing = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const serverSession = () => null;

export function useSession(): { session: Session | null; ready: boolean } {
  const session = useSyncExternalStore(subscribeSession, getSession, serverSession);
  const ready = useSyncExternalStore(subscribeNothing, clientReady, serverReady);
  return { session, ready };
}
