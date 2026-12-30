import { PageHeader } from "@/components/page-header";
import { StaysExplorer } from "@/components/verticals/stays/stays-explorer";
import {
  dhakaToday,
  parseStaySearchParams,
  type RawStayParams,
} from "@/components/verticals/stays/stay-query";
import { metadataFor } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = metadataFor("stays");

export default async function StaysPage({
  searchParams,
}: {
  searchParams: Promise<RawStayParams>;
}) {
  const today = dhakaToday();
  const initial = parseStaySearchParams(await searchParams, today);

  return (
    <>
      <PageHeader
        eyebrow="Stays · sample inventory"
        title={
          <>
            Places to sleep, <em className="italic text-clay">plainly described.</em>
          </>
        }
        lead="Search hand-picked hotels, resorts and quiet guesthouses from the sample inventory. Every rate is illustrative and hotel booking is not connected yet — you can browse rooms and policies, but nothing can be reserved."
      />
      <StaysExplorer
        initialCity={initial.city}
        initialCheckIn={initial.checkIn}
        initialCheckOut={initial.checkOut}
        initialGuests={initial.guests}
        today={today}
      />
    </>
  );
}
