import Image from "next/image";
import type { Sponsor } from "@/lib/data";
import { PlaceholderBadge } from "@/components/ui/PlaceholderBadge";

interface LogoPlateProps {
  sponsor: Sponsor;
  /** Responsive `sizes` hint for the logo image. */
  sizes: string;
  className?: string;
}

/**
 * One sponsor logo on a neutral white plate, so brand colours are shown exactly as
 * supplied (no theme filters). Links to the sponsor in a new tab when a URL exists.
 * With no logo file yet it renders an empty, dashed slot carrying the sponsor's name.
 */
export function LogoPlate({ sponsor, sizes, className = "" }: LogoPlateProps) {
  const { name, logo, url, placeholder } = sponsor;

  if (!logo) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center gap-2 border border-dashed border-ink-950/25 p-5 text-center ${className}`}
      >
        <span className="text-small font-medium text-ink-950/70">{name}</span>
        <span className="text-small text-ink-950/55">Logo coming soon</span>
        {placeholder && <PlaceholderBadge className="mt-1" />}
      </div>
    );
  }

  const plate = (
    <>
      <Image
        src={logo}
        alt={name}
        fill
        sizes={sizes}
        loading="lazy"
        className="object-contain p-[12%]"
      />
      {placeholder && <PlaceholderBadge className="absolute top-2 right-2" />}
    </>
  );

  const plateCls = `relative block border border-ink-950/10 bg-white ${className}`;

  if (!url) return <div className={plateCls}>{plate}</div>;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${name} (opens in a new tab)`}
      className={`${plateCls} transition-[border-color,transform] duration-200 ease-(--ease-settle) hover:-translate-y-0.5 hover:border-ink-950/40 motion-reduce:transition-none motion-reduce:hover:translate-y-0`}
    >
      {plate}
    </a>
  );
}
