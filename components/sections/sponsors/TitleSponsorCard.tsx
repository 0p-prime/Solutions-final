import type { Sponsor } from "@/lib/data";
import { Button } from "@/components/ui/Button";
import { HudFrame } from "@/components/ui/HudFrame";
import { InkReveal } from "@/components/ui/InkReveal";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { Seal } from "@/components/ui/Seal";
import { LogoPlate } from "./LogoPlate";

interface TitleSponsorCardProps {
  sponsor: Sponsor;
  /** "Solutions 2K27", for the "presented by" line. */
  festName: string;
}

/** Hero card for the title sponsor: name on the left, the logo on a large paper plate. */
export function TitleSponsorCard({ sponsor, festName }: TitleSponsorCardProps) {
  const pending = !sponsor.logo;
  return (
    <HudFrame label="Title sponsor" tone="paper" className="p-3! md:p-4!">
      <div className="grid border border-ink-700 bg-ink-900 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="flex flex-col justify-between gap-8 p-6 md:p-10">
          <div>
            <p className="text-small text-ash-400">{festName} is presented by</p>
            <h2
              id="title-sponsor"
              className="mt-3 font-display text-h2 font-bold text-balance text-paper-100"
            >
              {sponsor.name}
            </h2>
            {sponsor.placeholder && <PlaceholderBadge className="mt-3" />}
          </div>
          {sponsor.url ? (
            <Button href={sponsor.url} variant="secondary" className="self-start">
              Visit {sponsor.name}
            </Button>
          ) : (
            <div className="flex items-center gap-3 text-small text-ash-400">
              <Seal size="1.75rem" />
              <span>
                {pending
                  ? "The title partner will be announced here."
                  : "Thank you for backing the fest."}
              </span>
            </div>
          )}
        </div>

        <InkReveal className="border-t border-ink-700 bg-paper-50 p-4 md:border-t-0 md:border-l md:p-6">
          <LogoPlate
            sponsor={sponsor}
            sizes="(min-width: 768px) 55vw, 100vw"
            className="aspect-[16/9] w-full"
          />
        </InkReveal>
      </div>
    </HudFrame>
  );
}
