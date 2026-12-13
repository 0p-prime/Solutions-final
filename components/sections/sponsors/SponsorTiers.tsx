import type { Sponsor } from "@/lib/data";
import { LogoPlate } from "./LogoPlate";

type Tier = Exclude<Sponsor["tier"], "title">;

/** Each tier steps down in tile size: gold two across, silver three, partners four. */
const TIER_STYLE: Record<
  Tier,
  { heading: string; grid: string; tile: string; sizes: string }
> = {
  gold: {
    heading: "Gold sponsors",
    grid: "grid-cols-1 sm:grid-cols-2",
    tile: "aspect-[2/1] rounded-tile text-body",
    sizes: "(min-width: 640px) 45vw, 90vw",
  },
  silver: {
    heading: "Silver sponsors",
    grid: "grid-cols-2 md:grid-cols-3",
    tile: "aspect-[3/2] text-small",
    sizes: "(min-width: 768px) 28vw, 45vw",
  },
  partner: {
    heading: "Partners",
    grid: "grid-cols-2 md:grid-cols-4",
    tile: "aspect-[3/2] text-small",
    sizes: "(min-width: 768px) 20vw, 45vw",
  },
};

interface SponsorTiersProps {
  tiers: Sponsor["tier"][];
  sponsors: Sponsor[];
}

/** Gold, silver and partners on the page's black, as tiles that get smaller down the tiers. */
export function SponsorTiers({ tiers, sponsors }: SponsorTiersProps) {
  const rows = tiers
    .filter((t): t is Tier => t !== "title")
    .map((tier) => ({ tier, list: sponsors.filter((s) => s.tier === tier) }))
    .filter((r) => r.list.length > 0);

  if (rows.length === 0) return null;

  return (
    <div className="space-y-16 md:space-y-24">
      {rows.map(({ tier, list }) => {
        const s = TIER_STYLE[tier];
        return (
          <section key={tier} aria-labelledby={`tier-${tier}`}>
            <h2 id={`tier-${tier}`} className="headline text-h3 text-paper-100">
              {s.heading}
            </h2>
            <ul className={`mt-6 grid gap-3 md:mt-8 md:gap-4 ${s.grid}`}>
              {list.map((sponsor) => (
                <li key={sponsor.id}>
                  <LogoPlate
                    sponsor={sponsor}
                    sizes={s.sizes}
                    className={`w-full ${s.tile}`}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
