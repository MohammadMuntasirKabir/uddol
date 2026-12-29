import { LegalPage } from "@/components/legal-page";
import { terms } from "@/content/pages";

export const metadata = { title: "Terms & conditions" };

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={terms.title}
      updated={terms.updated}
      sections={terms.sections}
    />
  );
}
