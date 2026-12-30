import { PageHeader } from "@/components/page-header";
import { VisaExplorer } from "@/components/verticals/trips/visa-explorer";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("visa");

export default function VisaPage() {
  return (
    <>
      <PageHeader
        eyebrow="Visa · sample catalogue"
        title={
          <>
            Paperwork, without the <em className="italic text-clay">headache.</em>
          </>
        }
        lead="Document checklists, fees and processing times for popular destinations, laid out before you apply. Every visa product here is sample content: you can send an inquiry to the sample service, but no application is filed and no payment is taken."
      />

      <section className="wrap py-10 md:py-14">
        <VisaExplorer />
      </section>
    </>
  );
}
