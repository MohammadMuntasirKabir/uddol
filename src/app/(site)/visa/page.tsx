import { VerticalPlaceholder } from "@/components/vertical-placeholder";
import { verticals } from "@/content/pages";

export const metadata = { title: "Visa" };

export default function VisaPage() {
  return <VerticalPlaceholder info={verticals.visa} />;
}
