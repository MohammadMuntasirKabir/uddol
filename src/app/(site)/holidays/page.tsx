import { VerticalPlaceholder } from "@/components/vertical-placeholder";
import { verticals } from "@/content/pages";

export const metadata = { title: "Holidays" };

export default function HolidaysPage() {
  return <VerticalPlaceholder info={verticals.holidays} />;
}
