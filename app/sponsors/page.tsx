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
    <main className="mx-auto w-full max-w-content px-5 pt-28 pb-section-md md:px-10 md:pt-40 md:pb-section-lg">
      <SectionHeader as="h1" title="Sponsors">
        <p>
          {allPending
            ? `The companies backing ${festName} will be announced here soon.`
            : `The companies and partners who make ${festName} possible.`}
        </p>
      </SectionHeader>

      {title && (
        <section aria-labelledby="title-sponsor" className="mt-14 md:mt-20">
          <TitleSponsorCard sponsor={title} festName={festName} />
        </section>
      )}

      <div className="mt-section-sm md:mt-section-md">
        <SponsorTiers tiers={tiers} sponsors={sponsors} />
      </div>

      <div className="mt-section-md md:mt-section-lg">
        <BecomeSponsor
          email={becomeSponsor.email}
          deckUrl={becomeSponsor.deckUrl}
          placeholder={becomeSponsor.placeholder}
          stats={site.stats}
        />
      </div>
    </main>
  );
}
