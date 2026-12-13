import type { Metadata } from "next";
import { getSite, getSponsors } from "@/lib/data";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TitleSponsorCard } from "@/components/sections/sponsors/TitleSponsorCard";
import { SponsorTiers } from "@/components/sections/sponsors/SponsorTiers";
import { BecomeSponsor } from "@/components/sections/sponsors/BecomeSponsor";

export const metadata: Metadata = {
  title: "Sponsors",
  description:
    "The sponsors and partners backing Solutions 2K27, and how your company can sponsor the fest.",
};

export default function SponsorsPage() {
  const { tiers, sponsors, becomeSponsor } = getSponsors();
  const site = getSite();
  const festName = `${site.name} ${site.edition}`;
  const title = tiers.includes("title")
    ? sponsors.find((s) => s.tier === "title")
    : undefined;
  const allPending = sponsors.every((s) => s.placeholder);

  return (
    <main className="pt-28 md:pt-40">
      <div className="mx-auto w-full max-w-content px-5 md:px-10">
        <SectionHeader as="h1" label="Backers" title="Sponsors" kanji="盟">
          <p>
            {allPending
              ? `The companies backing ${festName} will be announced here soon.`
              : `The companies and partners who make ${festName} possible.`}
          </p>
        </SectionHeader>
      </div>

      {title && (
        <section
          aria-labelledby="title-sponsor"
          className="mx-auto mt-14 w-full max-w-content px-5 md:mt-20 md:px-10"
        >
          <TitleSponsorCard sponsor={title} festName={festName} />
        </section>
      )}

      <div className="mt-section-sm md:mt-section-md">
        <SponsorTiers tiers={tiers} sponsors={sponsors} />
      </div>

      <BecomeSponsor
        email={becomeSponsor.email}
        deckUrl={becomeSponsor.deckUrl}
        placeholder={becomeSponsor.placeholder}
        stats={site.stats}
      />
    </main>
  );
}
