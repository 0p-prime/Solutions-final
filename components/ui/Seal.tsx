interface SealProps {
  /** CSS size of the square seal. */
  size?: string;
  className?: string;
  /** Set a title to expose the seal to screen readers; decorative otherwise. */
  title?: string;
}

/**
 * The Solutions hanko seal (original design): a red stamp holding a circle cut by one
 * diagonal blade stroke. Used as the logo and on the card back.
 */
export function Seal({ size = "2.5rem", className = "", title }: SealProps) {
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
      <circle
        cx="32"
        cy="32"
        r="13"
        fill="none"
        strokeWidth="3"
        className="stroke-paper-50"
      />
      <path
        d="M13 51L51 13"
        strokeWidth="4.5"
        strokeLinecap="butt"
        className="stroke-blood-500"
      />
      <path d="M15 49L49 15" strokeWidth="2" className="stroke-ink-950" />
    </svg>
  );
}
