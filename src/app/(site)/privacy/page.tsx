import { LegalPage } from "@/components/legal-page";
import { privacy } from "@/content/pages";

export const metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={privacy.title}
      updated={privacy.updated}
      sections={privacy.sections}
    />
  );
}
