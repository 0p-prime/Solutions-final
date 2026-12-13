import Image from "next/image";
import type { Sponsor } from "@/lib/data";
import { Button } from "@/components/ui/Button";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { cn } from "@/lib/cn";

interface TitleSponsorCardProps {
  sponsor: Sponsor;
  /** "Solutions 2K27", for the "presented by" line. */
  festName: string;
}

/**
 * The title sponsor as the page's one big tile: "presented by" line, the name set large,
 * and the logo on a light inset plate when one exists. The largest tile on the page, so
 * the tiers below read as smaller steps.
 */
export function TitleSponsorCard({ sponsor, festName }: TitleSponsorCardProps) {
  const { name, logo, url, placeholder } = sponsor;
  return (
    <div
      className={cn(
        "relative grid gap-10 overflow-hidden rounded-tile bg-ink-900 p-7 sm:p-10 md:min-h-[24rem] md:p-14",
        logo && "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
      )}
    >
      <div className="flex flex-col justify-between gap-10">
        <p className="text-lead text-ash-400">{festName} is presented by</p>
        <div>
          <h2
            id="title-sponsor"
            className="max-w-[16ch] headline text-h1 text-balance text-paper-100"
          >
            {name}
          </h2>
          {placeholder && <PlaceholderBadge className="mt-3" />}
          {url ? (
            <Button href={url} variant="ghost" className="mt-6 text-lead">
              Visit {name}
            </Button>
          ) : (
            <p className="mt-5 max-w-[30rem] text-pretty text-ash-400">
              {logo
                ? "Thank you for backing the fest."
                : "The title partner will be announced here."}
            </p>
          )}
        </div>
      </div>

      {logo && (
        <div className="relative aspect-[16/10] self-center rounded-tile-sm bg-paper-100 md:aspect-auto md:h-full">
          <Image
            src={logo}
            alt={`${name} logo`}
            fill
            sizes="(min-width: 768px) 40vw, 90vw"
            className="object-contain p-[12%]"
          />
        </div>
      )}
    </div>
  );
}
