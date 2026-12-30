import { BookingView } from "@/components/flights/booking-view";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("flightsBook");

export default function BookPage() {
  return <BookingView />;
}
