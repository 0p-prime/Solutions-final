import type { Metadata } from "next";
import { getSponsors } from "@/lib/data";
import { PageMain } from "@/components/layout/PageMain";
import { SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Sponsors",
  description: "The partners backing Solutions 2K27.",
};

const TIER_LABEL = {
  title: "Title",
  gold: "Gold",
  silver: "Silver",
  partner: "Partners",
} as const;

export default function SponsorsPage() {
  const { tiers, sponsors } = getSponsors();
  return (
    <PageMain>
      <SectionHeader as="h1" label="Backers" title="Sponsors" kanji="盟">
        Placeholder layout. Sponsors and tiers are still to be confirmed by the club.
      </SectionHeader>
      <div className="mt-section-sm space-y-12">
        {tiers.map((tier) => {
          const list = sponsors.filter((s) => s.tier === tier);
          if (list.length === 0) return null;
          return (
            <section key={tier} aria-labelledby={`tier-${tier}`}>
              <h2 id={`tier-${tier}`} className="label text-gold-400">
                {TIER_LABEL[tier]}
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((s) => (
                  <li
                    key={s.id}
                    className="flex min-h-32 items-center justify-center border border-dashed border-ink-700 bg-ink-900 p-6 text-center text-ash-400"
                  >
                    {s.name}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </PageMain>
  );
}
