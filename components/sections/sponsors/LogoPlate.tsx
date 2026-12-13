import Image from "next/image";
import type { Sponsor } from "@/lib/data";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";
import { cn } from "@/lib/cn";

interface LogoPlateProps {
  sponsor: Sponsor;
  /** Responsive `sizes` hint for the logo image. */
  sizes: string;
  /** Size, aspect and radius come from the caller (tiles get smaller down the tiers). */
  className?: string;
}

/**
 * One sponsor as a quiet dark tile. A supplied logo sits on a small light inset plate, so
 * brand colours show exactly as supplied whatever the artwork. With no logo yet the tile
 * carries the sponsor's name and "Logo coming soon". Links out in a new tab when a URL
 * exists. Text sizes are relative (em), so the caller's font size scales the whole tile.
 */
export function LogoPlate({ sponsor, sizes, className }: LogoPlateProps) {
  const { name, logo, url, placeholder } = sponsor;
  const tile = cn(
    "relative flex flex-col items-center justify-center overflow-hidden rounded-tile-sm bg-ink-900 p-[1.25em] text-center text-small",
    className,
  );

  const body = logo ? (
    <span className="absolute inset-[12%] rounded-[0.625rem] bg-paper-100">
      <Image
        src={logo}
        alt={name}
        fill
        sizes={sizes}
        loading="lazy"
        className="object-contain p-[10%]"
      />
    </span>
  ) : (
    <>
      <span className="font-medium text-balance text-paper-100">{name}</span>
      <span className="mt-1 text-[0.875em] text-ash-400">Logo coming soon</span>
    </>
  );
  const badge = placeholder && <PlaceholderBadge className="absolute top-3 right-3" />;

  if (!url)
    return (
      <div className={tile}>
        {body}
        {badge}
      </div>
    );

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${name} (opens in a new tab)`}
      className={cn(
        tile,
        "transition-colors duration-200 hover:bg-ink-800 motion-reduce:transition-none",
      )}
    >
      {body}
      {badge}
    </a>
  );
}
