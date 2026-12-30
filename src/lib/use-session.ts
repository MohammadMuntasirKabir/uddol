"use client";

import { useSyncExternalStore } from "react";

import { getSession, subscribeSession, type Session } from "./session";

const subscribeNothing = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const serverSession = () => null;

/**
 * Client hook subscribing to the browser session store.
 *
 * Returns the current `Session` (or `null`) plus a `ready` flag that is
 * `false` during SSR/hydration and `true` after the client mounts, so callers
 * can avoid rendering signed-in/out UI until storage has been read. Updates on
 * same-tab session events and cross-tab storage events.
 */
export function useSession(): { session: Session | null; ready: boolean } {
  const session = useSyncExternalStore(subscribeSession, getSession, serverSession);
  const ready = useSyncExternalStore(subscribeNothing, clientReady, serverReady);
  return { session, ready };
}
