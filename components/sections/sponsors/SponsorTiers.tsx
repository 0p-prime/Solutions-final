import type { Sponsor } from "@/lib/data";
import { LogoPlate } from "./LogoPlate";

type Tier = Sponsor["tier"];

/** Tier name, marker colour, grid and plate proportions for the light logo wall. */
const TIER_STYLE: Record<
  Exclude<Tier, "title">,
  { label: string; marker: string; grid: string; plate: string; sizes: string }
> = {
  gold: {
    label: "Gold",
    marker: "bg-gold-400",
    grid: "grid-cols-1 sm:grid-cols-2",
    plate: "aspect-[2/1]",
    sizes: "(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw",
  },
  silver: {
    label: "Silver",
    marker: "bg-suit-spades",
    grid: "grid-cols-2 md:grid-cols-3",
    plate: "aspect-[3/2]",
    sizes: "(min-width: 768px) 20vw, 45vw",
  },
  partner: {
    label: "Partners",
    marker: "bg-ink-700",
    grid: "grid-cols-2 md:grid-cols-4",
    plate: "aspect-[3/2]",
    sizes: "(min-width: 768px) 15vw, 45vw",
  },
};

interface SponsorTiersProps {
  tiers: Tier[];
  sponsors: Sponsor[];
}

/**
 * Gold, Silver and Partners on a rice-paper band. Each tier is a row: its name on the
 * left, a logo grid on the right (plates get smaller as the tier goes down).
 */
export function SponsorTiers({ tiers, sponsors }: SponsorTiersProps) {
  const rows = tiers
    .filter((t): t is Exclude<Tier, "title"> => t !== "title")
    .map((tier) => ({ tier, list: sponsors.filter((s) => s.tier === tier) }))
    .filter((r) => r.list.length > 0);

  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby="sponsor-tiers"
      className="relative bg-paper-50 py-section-sm text-ink-950 md:py-section-md"
    >
      <div className="mx-auto w-full max-w-content px-5 md:px-10">
        <h2
          id="sponsor-tiers"
          className="font-display text-h2 font-bold text-balance text-ink-950"
        >
          Sponsors and partners
        </h2>

        <div className="mt-10 border-t border-ink-950/15 md:mt-14">
          {rows.map(({ tier, list }) => {
            const s = TIER_STYLE[tier];
            return (
              <div
                key={tier}
                className="grid gap-5 border-b border-ink-950/15 py-8 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-10 md:py-12"
              >
                <h3 className="flex items-center gap-3 self-start font-display text-h3 font-bold md:pt-2">
                  <span aria-hidden="true" className={`size-2.5 rotate-45 ${s.marker}`} />
                  {s.label}
                </h3>
                <ul className={`grid gap-3 md:gap-5 ${s.grid}`}>
                  {list.map((sponsor) => (
                    <li key={sponsor.id}>
                      <LogoPlate
                        sponsor={sponsor}
                        sizes={s.sizes}
                        className={`w-full ${s.plate}`}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
