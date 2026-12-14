import type { Rank, Suit } from "@/lib/data";
import { SEAL_SPADE } from "./Seal";

/**
 * Printed art for the playing card (components/ui/PlayingCard). Original drawings: a
 * four-colour deck (black spades, red hearts, blue diamonds, green clubs) so each suit
 * keeps its identity while reading as ink on card stock. Inks are dark enough for 4.5:1
 * on the darkest stained stock (checked by scripts/cards/make_card_textures.py).
 */
export const CARD_INK = "#1f1b17";
export const SUIT_INK: Record<Suit, string> = {
  spades: "#1f1b17",
  hearts: "#9a1428",
  diamonds: "#184c80",
  clubs: "#175a3b",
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

/** A pip in an HTML context (corner indices), sized by CSS. */
export function PipIcon({ suit, className = "" }: { suit: Suit; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={SUIT_INK[suit]}
      aria-hidden="true"
      focusable="false"
    >
      <Pip suit={suit} cx={12} cy={12} size={24} />
    </svg>
  );
}

// Pip field is a 100 x 150 box. Classic positions: three columns, rows top to bottom;
// pips below the middle print upside down, as on a real card.
const L = 26;
const C = 50;
const R = 74;
const TOP = 20;
const BOT = 130;
const MID = 75;
const R4 = [20, 56.67, 93.33, 130];

const LAYOUT: Partial<Record<Rank, [number, number][]>> = {
  "2": [
    [C, TOP],
    [C, BOT],
  ],
  "3": [
    [C, TOP],
    [C, MID],
    [C, BOT],
  ],
  "4": [
    [L, TOP],
    [R, TOP],
    [L, BOT],
    [R, BOT],
  ],
  "5": [
    [L, TOP],
    [R, TOP],
    [C, MID],
    [L, BOT],
    [R, BOT],
  ],
  "6": [
    [L, TOP],
    [R, TOP],
    [L, MID],
    [R, MID],
    [L, BOT],
    [R, BOT],
  ],
  "7": [
    [L, TOP],
    [R, TOP],
    [C, 47.5],
    [L, MID],
    [R, MID],
    [L, BOT],
    [R, BOT],
  ],
  "8": [
    [L, TOP],
    [R, TOP],
    [C, 47.5],
    [L, MID],
    [R, MID],
    [C, 102.5],
    [L, BOT],
    [R, BOT],
  ],
  "9": [
    ...R4.flatMap(
      (y) =>
        [
          [L, y],
          [R, y],
        ] as [number, number][],
    ),
    [C, MID],
  ],
  "10": [
    ...R4.flatMap(
      (y) =>
        [
          [L, y],
          [R, y],
        ] as [number, number][],
    ),
    [C, 38.33],
    [C, 111.67],
  ],
};

const PIP_SIZE: Partial<Record<Rank, number>> = {
  "2": 30,
  "3": 28,
  "4": 28,
  "5": 28,
  "6": 26,
  "7": 25,
  "8": 25,
  "9": 23,
  "10": 22,
};

/** Diagonal engraving hatch inside a rectangle, as one path (no pattern ids to collide). */
function hatch(x0: number, y0: number, x1: number, y1: number, step: number) {
  const d: string[] = [];
  const w = x1 - x0;
  const h = y1 - y0;
  for (let c = step; c < w + h; c += step) {
    // line x + y = c (local), clipped to the box
    const ax = Math.min(c, w);
    const ay = c - ax;
    const by = Math.min(c, h);
    const bx = c - by;
    d.push(
      `M${(x0 + ax).toFixed(1)} ${(y0 + ay).toFixed(1)}L${(x0 + bx).toFixed(1)} ${(y0 + by).toFixed(1)}`,
    );
  }
  return d.join("");
}
const COURT_HATCH = hatch(9, 7, 91, 143, 3.2);

/** Court emblems (original): K a five-point crown, Q a coronet, J a katana. Centred on 0,0. */
function Emblem({ rank }: { rank: "K" | "Q" | "J" }) {
  if (rank === "K")
    return (
      <g>
        <path d="M-16 8L-16-5L-12 1L-8-8L-4 1L0-11L4 1L8-8L12 1L16-5L16 8Z" />
        <circle cx="-16" cy="-6.4" r="1.6" />
        <circle cx="-8" cy="-9.4" r="1.6" />
        <circle cx="0" cy="-12.6" r="1.8" />
        <circle cx="8" cy="-9.4" r="1.6" />
        <circle cx="16" cy="-6.4" r="1.6" />
        <path d="M-15 4.2H15" stroke="#ebe2ce" strokeWidth="0.9" />
      </g>
    );
  if (rank === "Q")
    return (
      <g>
        <path d="M-14 8L-14 0Q-10-2-7 2Q-3-8 0-10Q3-8 7 2Q10-2 14 0L14 8Q0 4.5-14 8Z" />
        <circle cx="0" cy="-12" r="1.9" />
        <circle cx="-14" cy="-1.6" r="1.4" />
        <circle cx="14" cy="-1.6" r="1.4" />
        <path
          d="M-12.5 5.2Q0 2.4 12.5 5.2"
          stroke="#ebe2ce"
          strokeWidth="0.8"
          fill="none"
        />
      </g>
    );
  // J: a katana laid flat, edge down, with tsuba and a wrapped hilt
  return (
    <g transform="translate(3 0)">
      <path d="M-15 0.6Q2-1.6 20-4.4L21.5-3Q3 1.4-15 3.2Z" />
      <ellipse cx="-16.2" cy="1.9" rx="1.5" ry="4.2" />
      <path d="M-26.5 0.7H-17.6V3.1H-26.5Z" />
      <path
        d="M-25.5 0.9L-24 2.9M-23.2 0.9L-21.7 2.9M-20.9 0.9L-19.4 2.9"
        stroke="#ebe2ce"
        strokeWidth="0.55"
      />
    </g>
  );
}

/**
 * The centre of the face: the pip layout for 2-10, one large framed pip for the ace, and a
 * double-ended court panel for K/Q/J (emblem over pip, mirrored below a ruled divider).
 */
export function CardCentre({ rank, suit }: { rank: Rank; suit: Suit }) {
  const ink = SUIT_INK[suit];
  if (rank === "K" || rank === "Q" || rank === "J") {
    const half = (
      <g>
        <g transform="translate(50 29) scale(1.15)" fill={CARD_INK}>
          <Emblem rank={rank} />
        </g>
        <g fill={ink}>
          <Pip suit={suit} cx={50} cy={55} size={30} />
        </g>
      </g>
    );
    return (
      <svg
        viewBox="0 0 100 150"
        className="size-full"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="6"
          y="4"
          width="88"
          height="142"
          rx="2.5"
          fill={ink}
          fillOpacity="0.07"
        />
        <path d={COURT_HATCH} stroke={ink} strokeOpacity="0.16" strokeWidth="0.45" />
        <rect
          x="6"
          y="4"
          width="88"
          height="142"
          rx="2.5"
          fill="none"
          stroke={CARD_INK}
          strokeOpacity="0.6"
          strokeWidth="0.5"
        />
        {half}
        <g transform="rotate(180 50 75)">{half}</g>
        <path d="M14 75H44M56 75H86" stroke={CARD_INK} strokeWidth="0.6" />
        <path d="M50 71.5L53.5 75L50 78.5L46.5 75Z" fill={ink} />
      </svg>
    );
  }
  if (rank === "A") {
    return (
      <svg
        viewBox="0 0 100 150"
        className="size-full"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="50" cy="75" r="37" fill="none" stroke={CARD_INK} strokeWidth="0.8" />
        <circle
          cx="50"
          cy="75"
          r="40"
          fill="none"
          stroke={CARD_INK}
          strokeOpacity="0.5"
          strokeWidth="0.35"
        />
        {[
          [50, 33],
          [50, 117],
          [8, 75],
          [92, 75],
        ].map(([x, y]) => (
          <path
            key={`${x}-${y}`}
            d={`M${x} ${y - 2.6}L${x + 2.6} ${y}L${x} ${y + 2.6}L${x - 2.6} ${y}Z`}
            fill={ink}
          />
        ))}
        <g fill={ink}>
          <Pip suit={suit} cx={50} cy={75} size={50} />
        </g>
      </svg>
    );
  }
  const pips = LAYOUT[rank] ?? [];
  const size = PIP_SIZE[rank] ?? 24;
  return (
    <svg
      viewBox="0 0 100 150"
      className="size-full"
      aria-hidden="true"
      focusable="false"
      fill={ink}
    >
      {pips.map(([x, y]) => (
        <Pip
          key={`${x}-${y}`}
          suit={suit}
          cx={x}
          cy={y}
          size={size}
          flip={y > MID + 0.1}
        />
      ))}
    </svg>
  );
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
