"use client";

import { useEffect, useRef, useState } from "react";

import { apiFetch } from "@/lib/api";
import type { Airline } from "@/lib/types";

const FALLBACK: Airline[] = [
  { code: "BG", name: "Biman Bangladesh Airlines", color: "#1F6F4A" },
  { code: "BS", name: "US-Bangla Airlines", color: "#C8102E" },
  { code: "2A", name: "Air Astra", color: "#0B7FAB" },
  { code: "VQ", name: "Novoair", color: "#C98A00" },
  { code: "EK", name: "Emirates", color: "#C8102E" },
  { code: "QR", name: "Qatar Airways", color: "#5C0632" },
  { code: "SQ", name: "Singapore Airlines", color: "#B8860B" },
  { code: "TK", name: "Turkish Airlines", color: "#B01E28" },
  { code: "MH", name: "Malaysia Airlines", color: "#0B4F8A" },
  { code: "TG", name: "Thai Airways", color: "#4B2A7B" },
];

export function AirlineStrip() {
  const [airlines, setAirlines] = useState<Airline[]>(FALLBACK);
  const [running, setRunning] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ airlines: Airline[] }>("/api/catalog/airlines").then((res) => {
      if (!cancelled && res.status && res.data?.airlines?.length) {
        setAirlines(res.data.airlines);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const node = stripRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setRunning(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => setRunning(entries[0]?.isIntersecting ?? false),
      { rootMargin: "120px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={stripRef}
      className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]"
    >
      <div
        className="drift flex w-max gap-3 py-1"
        style={{ animationPlayState: running ? "running" : "paused" }}
      >
        {[0, 1].map((copy) => (
          <div key={copy} className="flex gap-3" aria-hidden={copy === 1 || undefined}>
            {airlines.map((airline) => (
              <div
                key={`${copy}-${airline.code}`}
                className="flex items-center gap-2.5 rounded-full border border-line bg-paper-soft py-2 pr-4 pl-2"
              >
                <span
                  className="flex h-8 w-9 items-center justify-center rounded-full text-[11px] font-extrabold tracking-wide text-white"
                  style={{ backgroundColor: airline.color }}
                >
                  {airline.code}
                </span>
                <span className="whitespace-nowrap text-[13px] font-semibold text-ink-soft">
                  {airline.name}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
