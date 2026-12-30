"use client";

import { useEffect, useState } from "react";

import { selectClass } from "@/components/ui/styles";
import { apiFetch } from "@/lib/api";
import type { Airline } from "@/lib/types";

const AIRLINE_CODE_RE = /^[A-Z0-9]{2}$/;

export function AirlinePreference({
  id,
  value,
  onChange,
  invalid = false,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (code: string) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [airlines, setAirlines] = useState<Airline[]>([]);

  useEffect(() => {
    let cancelled = false;
    void apiFetch<{ airlines: Airline[] }>("/api/catalog/airlines").then((res) => {
      if (cancelled) return;
      if (res.status && Array.isArray(res.data?.airlines)) {
        setAirlines(
          res.data.airlines.filter(
            (airline) =>
              typeof airline.code === "string" &&
              AIRLINE_CODE_RE.test(airline.code.toUpperCase()) &&
              typeof airline.name === "string",
          ),
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const known = value !== "" && !airlines.some((airline) => airline.code.toUpperCase() === value);

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1.5 block text-[12.5px] font-semibold leading-snug text-ink-soft"
      >
        Preferred airline <span className="font-medium text-ink-mute">(optional)</span>
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={`${selectClass} ${invalid ? "border-clay" : ""}`}
      >
        <option value="">Any airline</option>
        {known && <option value={value}>{value}</option>}
        {airlines.map((airline) => (
          <option key={airline.code} value={airline.code.toUpperCase()}>
            {airline.name} ({airline.code.toUpperCase()})
          </option>
        ))}
      </select>
    </div>
  );
}
