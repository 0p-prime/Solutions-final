import { LogoPlate } from "@/components/sections/sponsors/LogoPlate";
import { Button } from "@/components/ui";
import type { Sponsor } from "@/lib/data";

/**
 * Sponsors teaser (docs/03 home §6): the title and gold partners on a paper strip, and a
 * link to /sponsors. Placeholder slots stay honest ("Logo coming soon").
 */
export function SponsorsTeaser({ sponsors }: { sponsors: Sponsor[] }) {
  return (
    <section
      aria-labelledby="sponsors-teaser-heading"
      className="relative z-10 bg-paper-50 py-section-sm text-ink-950 md:py-section-md"
    >
      <div className="mx-auto max-w-content px-5 md:px-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="label text-blood-500">Backed by</p>
            <h2
              id="sponsors-teaser-heading"
              className="mt-3 font-display text-h2 font-bold text-ink-950"
            >
              The houses behind the game
            </h2>
          </div>
          <Button href="/sponsors" arrow className="self-start md:self-auto">
            All sponsors
          </Button>
        </div>
        {sponsors.length > 0 && (
          <ul className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6">
            {sponsors.map((s) => (
              <li key={s.id} className="flex aspect-[5/3] bg-white">
                <LogoPlate
                  sponsor={s}
                  sizes="(min-width: 768px) 30vw, 45vw"
                  className="h-full w-full"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
