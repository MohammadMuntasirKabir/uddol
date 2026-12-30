import { VerticalPlaceholder } from "@/components/vertical-placeholder";
import { verticals } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("holidays");

export default function HolidaysPage() {
  return <VerticalPlaceholder info={verticals.holidays} />;
}
