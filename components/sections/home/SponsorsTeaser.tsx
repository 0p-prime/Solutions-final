import { LogoPlate } from "@/components/sections/sponsors/LogoPlate";
import { Button, ScrollRise } from "@/components/ui";
import type { Sponsor } from "@/lib/data";

/**
 * Sponsors teaser (docs/03 home §6): the title and gold partners as quiet tiles on the page,
 * and a link to /sponsors. Placeholder slots stay honest ("Logo coming soon").
 */
export function SponsorsTeaser({ sponsors }: { sponsors: Sponsor[] }) {
  return (
    <section
      aria-labelledby="sponsors-teaser-heading"
      className="relative z-10 py-section-lg"
    >
      <div className="mx-auto max-w-content px-5 md:px-10">
        <ScrollRise className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2
            id="sponsors-teaser-heading"
            data-rise
            className="headline text-h2 text-paper-100"
          >
            The houses behind the game.
          </h2>
          <div data-rise className="self-start md:self-auto">
            <Button href="/sponsors" variant="ghost">
              All sponsors
            </Button>
          </div>
        </ScrollRise>
        {sponsors.length > 0 && (
          <ScrollRise from="tile" start="top 95%" end="top 50%" stagger={0.08}>
            <ul className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
              {sponsors.map((s) => (
                <li
                  key={s.id}
                  data-rise
                  className="flex aspect-[5/3] overflow-hidden rounded-tile-sm bg-ink-900"
                >
                  <LogoPlate
                    sponsor={s}
                    sizes="(min-width: 768px) 30vw, 45vw"
                    className="h-full w-full"
                  />
                </li>
              ))}
            </ul>
          </ScrollRise>
        )}
      </div>
    </section>
  );
}
