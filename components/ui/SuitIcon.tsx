import type { Suit } from "@/lib/data";
import { SUIT_META } from "./suits";

interface SuitIconProps {
  suit: Suit;
  /** CSS size of the square icon, e.g. "1.5rem". Defaults to 1em so it follows text size. */
  size?: string;
  className?: string;
  /** Pass a title to expose the icon to screen readers; otherwise it is decorative. */
  title?: string;
}

/** Crisp original SVG suit pictograms, filled with the suit colour (docs/02). */
export function SuitIcon({ suit, size = "1em", className = "", title }: SuitIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={`inline-block shrink-0 ${SUIT_META[suit].text} ${className}`}
    >
      {suit === "spades" && (
        <path d="M12 2C12 2 4 8.5 4 13.5a4 4 0 0 0 7 2.6C10.8 18.5 10 20 8.5 22h7c-1.5-2-2.3-3.5-2.5-5.9a4 4 0 0 0 7-2.6C20 8.5 12 2 12 2z" />
      )}
      {suit === "hearts" && (
        <path d="M12 21C12 21 3 14.5 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 14.5 12 21 12 21z" />
      )}
      {suit === "diamonds" && (
        <path d="M12 2C13 6 17 9.5 20 12c-3 2.5-7 6-8 10-1-4-5-7.5-8-10 3-2.5 7-6 8-10z" />
      )}
      {suit === "clubs" && (
        <>
          <circle cx="12" cy="7.2" r="4.4" />
          <circle cx="7" cy="14" r="4.4" />
          <circle cx="17" cy="14" r="4.4" />
          <path d="M12 12c0 5-1 7.5-3.5 10h7C13 19.5 12 17 12 12z" />
        </>
      )}
    </svg>
  );
}
