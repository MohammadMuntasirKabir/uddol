import { VerticalPlaceholder } from "@/components/vertical-placeholder";
import { verticals } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("visa");

export default function VisaPage() {
  return <VerticalPlaceholder info={verticals.visa} />;
}
