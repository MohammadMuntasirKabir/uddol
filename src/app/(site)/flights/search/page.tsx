import { Suspense } from "react";

import { FlightResults, ResultsLoading } from "@/components/flights/flight-results";

export const metadata = { title: "Flight results" };

export default function FlightSearchPage() {
  return (
    <Suspense fallback={<ResultsLoading />}>
      <FlightResults />
    </Suspense>
  );
}
