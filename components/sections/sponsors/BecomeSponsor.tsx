import type { SiteData } from "@/lib/data";
import { Button } from "@/components/ui/Button";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { SectionHeader } from "@/components/ui/SectionHeader";

interface BecomeSponsorProps {
  email: string | null;
  deckUrl: string | null;
  placeholder: boolean;
  /** Last edition's confirmed numbers (site.json stats), shown as reach. */
  stats: SiteData["stats"];
}

const formatStat = (v: string | number) =>
  typeof v === "number" ? new Intl.NumberFormat("en-IN").format(v) : v;

/**
 * "Become a sponsor": why (last edition's reach) and how (email, deck). Null email or
 * deck renders a plain "coming soon" line, never a dead link.
 */
export function BecomeSponsor({
  email,
  deckUrl,
  placeholder,
  stats,
}: BecomeSponsorProps) {
  const reach = stats.items.filter((s) => !s.placeholder);
  const rowCls =
    "flex flex-col gap-4 border-t border-ink-700 py-6 first:border-t-0 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between";

  return (
    <section
      aria-label="Become a sponsor"
      className="mx-auto grid w-full max-w-content gap-12 px-5 py-section-sm md:px-10 md:py-section-md lg:grid-cols-12 lg:gap-10"
    >
      <div className="lg:col-span-6">
        <SectionHeader label="Partner with us" title="Become a sponsor" kanji="縁">
          <p>
            Put your brand in front of the students who build, code and compete at
            Solutions.
          </p>
        </SectionHeader>

        {reach.length > 0 && (
          <div className="mt-10">
            <p className="text-small text-ash-400">{stats.source} in numbers</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:grid-cols-2">
              {reach.map((s) => (
                <div key={s.id} className="border-l border-ink-700 pl-4">
                  <dt className="text-small text-ash-400">{s.label}</dt>
                  <dd className="mt-1 font-display text-h3 font-bold text-paper-100 tabular-nums">
                    {formatStat(s.value)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>

      <div className="relative self-end border border-ink-700 bg-ink-900 p-6 md:p-8 lg:col-span-5 lg:col-start-8">
        {placeholder && <PlaceholderBadge className="absolute top-3 right-3" />}
        <div className={rowCls}>
          <div className="min-w-0">
            <h3 className="font-display text-h3 font-bold text-paper-100">
              Talk to the team
            </h3>
            <p className="mt-1 text-small break-words text-ash-400">
              {email ?? "Sponsorship contact coming soon."}
            </p>
          </div>
          {email && (
            <Button href={`mailto:${email}`} className="shrink-0">
              Email the team
            </Button>
          )}
        </div>
        <div className={rowCls}>
          <div className="min-w-0">
            <h3 className="font-display text-h3 font-bold text-paper-100">
              Sponsorship deck
            </h3>
            <p className="mt-1 text-small text-ash-400">
              {deckUrl
                ? "Tiers, benefits and audience in one PDF."
                : "The sponsorship deck is coming soon."}
            </p>
          </div>
          {deckUrl && (
            <a
              href={deckUrl}
              download
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xs border border-paper-100/40 px-5 text-[0.9375rem] font-semibold tracking-wide text-paper-100 transition-[background-color,border-color] duration-200 hover:border-paper-100 hover:bg-paper-100/10 motion-reduce:transition-none"
            >
              Download deck
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
