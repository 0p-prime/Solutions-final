import { useId } from "react";

interface SealProps {
  /** CSS size of the square seal. */
  size?: string;
  className?: string;
  /** Set a title to expose the seal to screen readers; decorative otherwise. */
  title?: string;
}

/** Spade outline (64×64 box), original drawing. */
export const SEAL_SPADE =
  "M32 11C27 20 15 26 15 36.5C15 43.5 22.5 47 28 42.5L25.5 52H38.5L36 42.5C41.5 47 49 43.5 49 36.5C49 26 37 20 32 11Z";
/** The blade cut: lower-left to upper-right through the spade. */
const CUT_A = "M0 64L0 51.6L64 23.6L64 64Z"; // below the cut (1.6 gap)
const CUT_B = "M0 0L64 0L64 20.4L0 48.4Z"; // above the cut

/**
 * The Solutions hanko seal (original design): a red stamp holding a spade sliced clean
 * through by one blade stroke, the upper half slipping along the cut. Used as the logo,
 * favicon and on the card back.
 */
export function Seal({ size = "2.5rem", className = "", title }: SealProps) {
  const id = `seal${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={`inline-block shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={`${id}a`}>
          <path d={CUT_A} />
        </clipPath>
        <clipPath id={`${id}b`}>
          <path d={CUT_B} />
        </clipPath>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="5" className="fill-blood-500" />
      <rect
        x="7"
        y="7"
        width="50"
        height="50"
        rx="2"
        fill="none"
        strokeWidth="1.5"
        className="stroke-paper-50/80"
      />
      <path d={SEAL_SPADE} clipPath={`url(#${id}a)`} className="fill-paper-50" />
      <g transform="translate(2.8 -1.2)">
        <path d={SEAL_SPADE} clipPath={`url(#${id}b)`} className="fill-paper-50" />
      </g>
    </svg>
  );
}
