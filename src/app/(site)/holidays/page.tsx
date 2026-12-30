import { PageHeader } from "@/components/page-header";
import { TourExplorer } from "@/components/verticals/trips/tour-explorer";
import { TripTabs } from "@/components/verticals/trips/trip-tabs";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("holidays");

export default function HolidaysPage() {
  return (
    <>
      <PageHeader
        eyebrow="Holidays · sample catalogue"
        title={
          <>
            Small-group trips, <em className="italic text-clay">planned properly.</em>
          </>
        }
        lead="Short breaks across Bangladesh and longer itineraries abroad, with transport, stays and a local host gathered into one package. Everything here is sample data: dates and prices are illustrative, nothing is bookable yet, and an enquiry cannot be submitted."
      />

      <section className="wrap py-10 md:py-14">
        <TripTabs active="holiday" />
        <div className="mt-7">
          <TourExplorer category="holiday" />
        </div>
      </section>
    </>
  );
}
