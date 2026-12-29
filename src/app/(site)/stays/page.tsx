import { VerticalPlaceholder } from "@/components/vertical-placeholder";
import { verticals } from "@/content/pages";

export const metadata = { title: "Stays" };

export default function StaysPage() {
  return <VerticalPlaceholder info={verticals.stays} />;
}
