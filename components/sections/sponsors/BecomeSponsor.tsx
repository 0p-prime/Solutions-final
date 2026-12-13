import type { SiteData } from "@/lib/data";
import { Button } from "@/components/ui/Button";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { buttonVariants } from "@/components/primitives/button";
import { cn } from "@/lib/cn";

interface BecomeSponsorProps {
  email: string | null;
  deckUrl: string | null;
  placeholder: boolean;
  /** Last edition's confirmed numbers (site.json stats), shown as reach. */
  stats: SiteData["stats"];
}

const fmt = (v: string | number) =>
  typeof v === "number" ? new Intl.NumberFormat("en-IN").format(v) : v;

/**
 * "Become a sponsor": why (last edition's reach, as plain large figures) and how (email,
 * deck) in two tiles. A null email or deck renders a plain "coming soon" line, never a
 * dead link.
 */
export function BecomeSponsor({
  email,
  deckUrl,
  placeholder,
  stats,
}: BecomeSponsorProps) {
  const reach = stats.items.filter((s) => !s.placeholder);
  const tile = "relative flex flex-col rounded-tile bg-ink-900 p-7 sm:p-10";

  return (
    <section aria-labelledby="become-sponsor">
      <h2 id="become-sponsor" className="headline text-h1 text-balance text-paper-100">
        Become a sponsor
      </h2>
      <p className="mt-5 max-w-[38rem] text-lead text-pretty text-ash-400">
        Put your brand in front of the students who build, code and compete at Solutions.
      </p>

      {reach.length > 0 && (
        <figure className="mt-14 md:mt-20">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            {reach.map((s) => (
              <div key={s.id} className="flex flex-col-reverse">
                <dt className="mt-2 text-ash-400">{s.label}</dt>
                <dd className="headline text-h2 text-paper-100 tabular-nums">
                  {fmt(s.value)}
                </dd>
              </div>
            ))}
          </dl>
          <figcaption className="mt-8 text-small text-ash-400">
            Figures from {stats.source}.
          </figcaption>
        </figure>
      )}

      <div className="mt-14 grid gap-3 md:mt-20 md:grid-cols-2 md:gap-4">
        <div className={tile}>
          <h3 className="headline text-h3 text-paper-100">Talk to the team</h3>
          <p className="mt-2 break-words text-ash-400">
            {email ?? "The sponsorship contact will be shared here soon."}
          </p>
          {email && (
            <Button href={`mailto:${email}`} variant="light" className="mt-8 self-start">
              Email the team
            </Button>
          )}
          {placeholder && <PlaceholderBadge className="absolute top-5 right-5" />}
        </div>
        <div className={tile}>
          <h3 className="headline text-h3 text-paper-100">Sponsorship deck</h3>
          <p className="mt-2 text-ash-400">
            {deckUrl
              ? "Tiers, benefits and audience in one PDF."
              : "The deck with tiers, benefits and audience is coming soon."}
          </p>
          {deckUrl && (
            <a
              href={deckUrl}
              download
              className={cn(buttonVariants({ variant: "outline" }), "mt-8 self-start")}
            >
              Download the deck
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
