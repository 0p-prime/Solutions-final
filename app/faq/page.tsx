import type { Metadata } from "next";
import { getFaq, getSite } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { FaqAccordion } from "@/components/sections/faq/FaqAccordion";
import { ContactBlock } from "@/components/sections/faq/ContactBlock";
import { VenueBlock } from "@/components/sections/faq/VenueBlock";

export const metadata: Metadata = {
  title: "FAQ and contact",
  description:
    "Answers to common questions about Solutions 2K27, how to contact the team, and how to reach the venue at AIT Pune.",
};

export default function FaqPage() {
  const items = getFaq();
  const { contact, socials, venue } = getSite();
  return (
    <PageMain>
      <SectionHeader as="h1" label="Questions" title="FAQ" kanji="問">
        <p>
          Answers to the questions participants ask most. If yours is not here, contact
          the team using the details on this page.
        </p>
      </SectionHeader>

      <div className="mt-14 grid gap-12 md:mt-20 lg:grid-cols-12 lg:gap-10">
        <section aria-labelledby="questions" className="lg:col-span-8">
          <h2 id="questions" className="sr-only">
            Frequently asked questions
          </h2>
          <FaqAccordion items={items} />
        </section>
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-28">
            <ContactBlock contact={contact} socials={socials} />
          </div>
        </div>
      </div>

      {venue && (
        <div className="mt-section-sm md:mt-section-md">
          <VenueBlock venue={venue} />
        </div>
      )}
    </PageMain>
  );
}
