import type { Rank, Suit } from "@/lib/data";
import eventsJson from "@/data/events.json";
import siteJson from "@/data/site.json";
import { SEAL_SPADE } from "./Seal";

/**
 * Printed art for the playing card (components/ui/PlayingCard), docs/02 "Playing cards".
 * Original work only: the engraved plates are renders of the site's own 3D world turned
 * into ink prints (scripts/cards/render_card_art.py + engrave_card_art.py); the pips,
 * indices and the back are drawn here.
 *
 * Inks: the corner rank is printed in RANK_RED on every suit (large bold text, 4.0:1 on
 * the darkest stained stock, above the 3:1 large-text minimum), the pip under it in
 * CARD_INK (9.6:1). Checked by scripts/cards/make_card_textures.py.
 */
export const CARD_INK = "#1f1b17";
export const RANK_RED = "#b0141f";

/** Court plates (k/q/j) and number plates (n<rank>) in public/images/cards/art/. */
const NUMBER_PLATES = new Set([
  "n10_spades",
  "n10_hearts",
  "n10_diamonds",
  "n10_clubs",
  "n9_spades",
  "n9_hearts",
  "n9_diamonds",
  "n9_clubs",
  "n8_diamonds",
  "n7_diamonds",
  "n6_diamonds",
]);

export function isCourt(rank: Rank): rank is "K" | "Q" | "J" {
  return rank === "K" || rank === "Q" || rank === "J";
}

/** The engraved plate for a card; ranks without their own plate use their suit's ten. */
export function plateFor(rank: Rank, suit: Suit): string {
  if (isCourt(rank)) return `${rank.toLowerCase()}_${suit}`;
  const key = `n${rank}_${suit}`;
  return NUMBER_PLATES.has(key) ? key : `n10_${suit}`;
}

/** Plate widths on disk (engrave_card_art.py writes <plate>-360.webp and <plate>.webp). */
export function plateSrc(plate: string) {
  const base = `/images/cards/art/${plate}`;
  return { src: `${base}-360.webp`, srcSet: `${base}-360.webp 360w, ${base}.webp 540w` };
}

/**
 * Border inscriptions of the number cards, from the site's data (never invented): the
 * suit's meaning along the top of the frame, the fest down the left margin, the theme up
 * the right.
 */
const SUITS = eventsJson.suits as Record<Suit, { meaning: string; rule: string }>;
export const INSCRIPTION = {
  suit: (suit: Suit) => SUITS[suit].meaning,
  fest: `${eventsJson.fest.name} ${eventsJson.fest.edition}`,
  theme: siteJson.theme,
};

/** Suit pip in a 24-unit box centred on (cx, cy), `size` units wide; flipped = upside down. */
function Pip({
  suit,
  cx,
  cy,
  size,
  flip = false,
}: {
  suit: Suit;
  cx: number;
  cy: number;
  size: number;
  flip?: boolean;
}) {
  const s = size / 24;
  const t = `translate(${cx} ${cy})${flip ? " rotate(180)" : ""} scale(${s}) translate(-12 -12)`;
  return (
    <g transform={t}>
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
    </g>
  );
}

/** A pip in an HTML context (corner indices, the pip row), sized by CSS. */
export function PipIcon({
  suit,
  className = "",
  flip = false,
}: {
  suit: Suit;
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <Pip suit={suit} cx={12} cy={12} size={24} flip={flip} />
    </svg>
  );
}

/** Pip count printed along the foot of a number card's frame (an ace prints one). */
export function pipCount(rank: Rank): number {
  if (rank === "A") return 1;
  const n = Number(rank);
  return Number.isFinite(n) ? n : 0;
}

/** Back motif (original): the Solutions spade, cut clean through by one blade stroke. */
export function BackMotif() {
  return (
    <svg viewBox="0 0 64 64" className="size-full" aria-hidden="true" focusable="false">
      <path d={SEAL_SPADE} fill="#b08a4e" />
      <path d="M2 50.6L62 24.6" stroke="#2a060b" strokeWidth="2.6" />
      <path
        d="M4 49.2L60 24.9"
        stroke="#eadcc0"
        strokeWidth="0.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
