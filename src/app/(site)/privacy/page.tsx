import { LegalPage } from "@/components/legal-page";
import { privacy } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("privacy");

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={privacy.title}
      updated={privacy.updated}
      sections={privacy.sections}
      related={[
        { label: "Terms & conditions (draft)", href: "/terms" },
        { label: "Cancellation, refund & rescheduling policy (draft)", href: "/policies/cancellation" },
      ]}
    />
  );
}
