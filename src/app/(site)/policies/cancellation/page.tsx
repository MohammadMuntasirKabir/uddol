import { LegalPage } from "@/components/legal-page";
import { cancellation } from "@/content/pages";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("cancellation");

export default function CancellationPolicyPage() {
  return (
    <LegalPage
      eyebrow="Legal · Policies"
      title={cancellation.title}
      updated={cancellation.updated}
      sections={cancellation.sections}
      related={[
        { label: "Terms & conditions", href: "/terms" },
        { label: "Privacy policy", href: "/privacy" },
      ]}
    />
  );
}
