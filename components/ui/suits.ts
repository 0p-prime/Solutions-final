import type { Suit } from "@/lib/data";

/** Static class lookups: Tailwind needs full class names, so no string building. */
export const SUIT_META: Record<
  Suit,
  {
    glyph: string;
    label: string;
    text: string;
    border: string;
    borderSoft: string;
    stance: string;
  }
> = {
  spades: {
    glyph: "♠",
    label: "Spades",
    text: "text-suit-spades",
    border: "border-suit-spades",
    borderSoft: "border-suit-spades/50",
    stance: "Stone",
  },
  hearts: {
    glyph: "♥",
    label: "Hearts",
    text: "text-suit-hearts",
    border: "border-suit-hearts",
    borderSoft: "border-suit-hearts/50",
    stance: "Moon",
  },
  diamonds: {
    glyph: "♦",
    label: "Diamonds",
    text: "text-suit-diamonds",
    border: "border-suit-diamonds",
    borderSoft: "border-suit-diamonds/50",
    stance: "Water",
  },
  clubs: {
    glyph: "♣",
    label: "Clubs",
    text: "text-suit-clubs",
    border: "border-suit-clubs",
    borderSoft: "border-suit-clubs/50",
    stance: "Wind",
  },
};

export const SUIT_ORDER: Suit[] = ["spades", "hearts", "diamonds", "clubs"];
