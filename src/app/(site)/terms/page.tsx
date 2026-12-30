import { LegalPage } from "@/components/legal-page";
import { terms } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("terms");

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={terms.title}
      updated={terms.updated}
      sections={terms.sections}
      related={[
        { label: "Cancellation, refund & rescheduling policy (draft)", href: "/policies/cancellation" },
        { label: "Privacy policy (draft)", href: "/privacy" },
      ]}
    />
  );
}
