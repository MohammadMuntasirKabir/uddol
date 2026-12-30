"use client";

import { useEffect, useState } from "react";

export function useCooldown() {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  const start = (seconds: number) => {
    setSecondsLeft(Math.max(1, Math.ceil(seconds)));
  };

  const reset = () => setSecondsLeft(0);

  return { secondsLeft, active: secondsLeft > 0, start, reset };
}

export function retryAfterSeconds(result: { retryAfter?: number; retry_after?: unknown }, fallback = 60): number {
  if (typeof result.retryAfter === "number" && result.retryAfter > 0) return result.retryAfter;
  if (typeof result.retry_after === "number" && result.retry_after > 0) return result.retry_after;
  return fallback;
}
