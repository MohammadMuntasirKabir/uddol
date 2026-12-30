import { VerticalPlaceholder } from "@/components/vertical-placeholder";
import { verticals } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("stays");

export default function StaysPage() {
  return <VerticalPlaceholder info={verticals.stays} />;
}
