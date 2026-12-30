"use client";

import { useEffect, useState } from "react";

import { apiFetch } from "@/lib/api";
import type { MetaData } from "@/lib/types";

export type MetaCapabilities = NonNullable<MetaData["capabilities"]> & {
  registrationOpen?: boolean;
};

export type MetaWithRegistration = Omit<MetaData, "capabilities"> & {
  capabilities?: MetaCapabilities;
};

export function useMeta(): MetaWithRegistration | null {
  const [meta, setMeta] = useState<MetaWithRegistration | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<MetaWithRegistration>("/api/meta").then((res) => {
      if (!cancelled && res.status && res.data) setMeta(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return meta;
}

/** Registration is paused only when the server explicitly says so (absent = legacy open). */
export function isRegistrationPaused(meta: MetaWithRegistration | null): boolean {
  return meta?.capabilities?.registrationOpen === false;
}
