import { PageHeader } from "@/components/page-header";
import { TourExplorer } from "@/components/verticals/trips/tour-explorer";
import { TripTabs } from "@/components/verticals/trips/trip-tabs";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("umrah");

export default function UmrahPage() {
  return (
    <>
      <PageHeader
        eyebrow="Umrah · sample catalogue"
        title={
          <>
            Umrah, with the details <em className="italic text-clay">looked after.</em>
          </>
        }
        lead="Makkah and Madinah packages with guided rituals, hotels near the Haramayn and departures from Dhaka. Every package, date and price is sample data: nothing is bookable yet, and an enquiry cannot be submitted."
      />

      <section className="wrap py-10 md:py-14">
        <TripTabs active="umrah" />
        <div className="mt-7">
          <TourExplorer category="umrah" />
        </div>
      </section>
    </>
  );
}
