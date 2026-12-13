import type { Metadata } from "next";
import { getFaq, getSite } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers, contact details and the venue for Solutions 2K27.",
};

export default function FaqPage() {
  const items = getFaq();
  const { contact } = getSite();
  return (
    <PageMain>
      <SectionHeader as="h1" label="Questions" title="FAQ" kanji="問">
        Placeholder layout. Final answers, contact and the venue map are still to come.
      </SectionHeader>

      <div className="mt-section-sm divide-y divide-ink-700 border-y border-ink-700">
        {items.map((q) => (
          <details key={q.id} className="group py-1">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-display text-h3 font-bold marker:hidden [&::-webkit-details-marker]:hidden">
              {q.question}
              <span
                aria-hidden="true"
                className="text-blood-500 transition-transform group-open:rotate-45 motion-reduce:transition-none"
              >
                +
              </span>
            </summary>
            <p className="pb-4 text-ash-400">{q.answer}</p>
          </details>
        ))}
      </div>

      {contact.address && (
        <section aria-labelledby="venue" className="mt-section-sm">
          <h2 id="venue" className="label text-gold-400">
            Venue
          </h2>
          <p className="mt-3">{contact.address}</p>
        </section>
      )}
    </PageMain>
  );
}
