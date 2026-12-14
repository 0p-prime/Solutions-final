"use client";

import Link from "next/link";
import { useState, type CSSProperties, type PointerEvent } from "react";
import type { Rank, Suit } from "@/lib/data";
import { BackMotif, CardCentre, PipIcon, SUIT_INK } from "./card-art";
import { SUIT_META } from "./suits";

type CardMode = "online" | "offline" | "hybrid";

interface PlayingCardProps {
  rank: Rank;
  suit: Suit;
  /** Event name, printed as the card's caption. */
  name: string;
  /** Optional small line above the name (none by default). */
  label?: string;
  /** Start face-down (shows the back). Ignored when `href` is set. */
  defaultFlipped?: boolean;
  className?: string;
  /**
   * Makes the card a link (e.g. to `/events/[slug]`) instead of a flip button. Tilt
   * stays; there is no flip on the page (the card morph turns it over on the way out).
   */
  href?: string;
  /** Event slug, set as `data-event-slug` on the link (hook for the card-to-event morph). */
  slug?: string;
  /** Pre-formatted prize (e.g. "₹15,000"). Printed at the foot when set. */
  prize?: string | null;
  /** Event mode, printed at the foot when set. */
  mode?: CardMode | null;
  /** Style for the front face element (`[data-card-face]`). */
  faceStyle?: CSSProperties;
}

const MAX_TILT = 8; // degrees (docs/04)
/** How far (px) the stacked card edge slides out from under the face at full tilt. */
const EDGE_TRAVEL = 18;

const RANK_NAME: Partial<Record<Rank, string>> = {
  A: "Ace",
  K: "King",
  Q: "Queen",
  J: "Jack",
};

/** Full wording for screen readers; the printed card uses the short form. */
const MODE_TEXT: Record<CardMode, string> = {
  online: "Online",
  offline: "Offline",
  hybrid: "Online + offline",
};
const MODE_PRINT: Record<CardMode, string> = {
  online: "Online",
  offline: "Offline",
  hybrid: "Hybrid",
};

/** Stable small hash so each card gets its own wear (3 textures x 4 orientations). */
function wearOf(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  h >>>= 0;
  return { wear: (h % 3) + 1, turn: (h >>> 3) % 4 };
}

/** Caption size steps down for long names so they stay on at most three lines. */
function captionSize(name: string) {
  const n = name.length;
  if (n <= 12) return "text-[7.2cqw]";
  if (n <= 20) return "text-[6.4cqw]";
  if (n <= 30) return "text-[5.6cqw]";
  return "text-[5cqw]";
}

function Index({ rank, suit, flip }: { rank: Rank; suit: Suit; flip?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute flex w-[12cqw] flex-col items-center leading-none ${
        flip ? "right-[2.2cqw] bottom-[4cqw] rotate-180" : "top-[4cqw] left-[2.2cqw]"
      }`}
      style={{ color: SUIT_INK[suit] }}
    >
      <span
        className={`font-display text-[12.5cqw] leading-[0.95] font-bold ${
          rank === "10" ? "scale-x-[0.8] -tracking-[0.06em]" : ""
        }`}
      >
        {rank}
      </span>
      <PipIcon suit={suit} className="mt-[1cqw] size-[7cqw]" />
    </span>
  );
}

interface FaceProps {
  rank: Rank;
  suit: Suit;
  name: string;
  label?: string;
  prize?: string | null;
  mode?: CardMode | null;
  style?: CSSProperties;
  wear: number;
  turn: number;
}

/**
 * The front: one element ([data-card-face]) so the card morph can clone it. Ivory stock,
 * indices in two corners, a ruled frame holding the pips (or court panel) and a caption
 * plate with the game's name, like a printed card. The wear layer sits over the ink.
 */
function Face({ rank, suit, name, label, prize, mode, style, wear, turn }: FaceProps) {
  const hasMeta = Boolean(prize) || Boolean(mode);
  return (
    <span data-card-face="" className="pc-face" style={style}>
      <Index rank={rank} suit={suit} />
      <Index rank={rank} suit={suit} flip />
      {/* printed frame: a rule and a hairline */}
      <span aria-hidden="true" className="pc-frame">
        <span className="absolute inset-x-[3cqw] top-[2.6cqw] aspect-[100/150]">
          <CardCentre rank={rank} suit={suit} />
        </span>
        <span className="pc-plate">
          {label && (
            <span className="mb-[1cqw] text-[max(0.5625rem,3.8cqw)] font-medium opacity-75">
              {label}
            </span>
          )}
          <span
            className={`my-auto line-clamp-3 font-display leading-[1.08] font-bold text-balance ${captionSize(name)}`}
          >
            {name}
          </span>
          {hasMeta && (
            <span className="flex w-full items-baseline justify-between gap-[2cqw] pt-[1.2cqw] font-display text-[max(0.5625rem,4.4cqw)] leading-none font-medium">
              <span className="text-[#654813] tabular-nums">{prize}</span>
              {mode && <span className="opacity-80">{MODE_PRINT[mode]}</span>}
            </span>
          )}
        </span>
      </span>
      <span aria-hidden="true" className="pc-wear" data-wear={wear} data-turn={turn} />
    </span>
  );
}

/** The back: ivory margin, printed oxblood field, the cut-spade motif; same wear on top. */
function Back({ wear, turn }: { wear: number; turn: number }) {
  return (
    <span data-card-back="" aria-hidden="true" className="pc-back">
      <span className="absolute top-1/2 left-1/2 size-[34cqw] -translate-1/2">
        <BackMotif />
      </span>
      <span className="pc-wear" data-wear={wear} data-turn={(turn + 2) % 4} />
    </span>
  );
}

/**
 * The card's thickness for 3D views (flip, the morph clone): four side walls plus a core
 * that fills the rounded corners. Not drawn for flat link cards (CSS), which fake the edge
 * with a stacked shadow that slides with the tilt.
 */
function Slab() {
  return (
    <>
      <span aria-hidden="true" className="pc-core" />
      <span aria-hidden="true" className="pc-side pc-side-l" />
      <span aria-hidden="true" className="pc-side pc-side-r" />
      <span aria-hidden="true" className="pc-side pc-side-t" />
      <span aria-hidden="true" className="pc-side pc-side-b" />
    </>
  );
}

/**
 * A real printed playing card, 5:7. CSS-3D tilt toward the pointer (max 8 degrees); the
 * card edge slides out from under the face as it tilts. Without `href` it flips on click
 * / Enter / Space and shows the card back and its edge mid-turn; with `href` it is a link
 * carrying `data-event-slug` (CardMorph clones its body for the open-a-world transition).
 * Tilt is skipped for touch pointers and reduced motion; flip then becomes an instant swap.
 * Width comes from the parent.
 */
export function PlayingCard({
  rank,
  suit,
  name,
  label,
  defaultFlipped = false,
  className = "",
  href,
  slug,
  prize,
  mode,
  faceStyle,
}: PlayingCardProps) {
  const [flipped, setFlipped] = useState(defaultFlipped);
  const meta = SUIT_META[suit];
  const { wear, turn } = wearOf(`${suit}${rank}${name}`);

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width; // 0..1
    const py = (e.clientY - r.top) / r.height;
    const rx = (0.5 - py) * 2 * MAX_TILT;
    const ry = (px - 0.5) * 2 * MAX_TILT;
    const rad = Math.PI / 180;
    el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    // the side turning away from the viewer shows its edge
    el.style.setProperty("--ex", `${(-Math.sin(ry * rad) * EDGE_TRAVEL).toFixed(2)}px`);
    el.style.setProperty("--ey", `${(Math.sin(rx * rad) * EDGE_TRAVEL).toFixed(2)}px`);
  };
  const onLeave = (e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    for (const p of ["--rx", "--ry"]) el.style.setProperty(p, "0deg");
    for (const p of ["--ex", "--ey"]) el.style.setProperty(p, "0px");
  };

  const tilt: CSSProperties = {
    transform: "rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))",
  };
  const interactive =
    "group pc-card relative block size-full cursor-pointer rounded-[5.5cqw] transition-transform duration-150 ease-out transform-3d active:scale-[0.98] motion-reduce:transition-none";
  const rankName = RANK_NAME[rank] ?? rank;
  const face = (
    <Face
      rank={rank}
      suit={suit}
      name={name}
      label={label}
      prize={prize}
      mode={mode}
      style={faceStyle}
      wear={wear}
      turn={turn}
    />
  );

  if (href) {
    const parts = [name, `${rankName} of ${meta.label}`];
    if (prize) parts.push(`prize ${prize}`);
    if (mode) parts.push(MODE_TEXT[mode]);
    return (
      <div
        className={`@container w-full [perspective:900px] ${className}`}
        style={{ aspectRatio: "5 / 7" }}
      >
        <Link
          href={href}
          data-event-slug={slug}
          data-suit={suit}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          aria-label={parts.join(", ")}
          className={interactive}
          style={tilt}
        >
          {/* flat on the page; CardMorph clones this body and turns it 3D */}
          <span data-card-body="" className="pc-body">
            <Slab />
            {face}
            <Back wear={wear} turn={turn} />
          </span>
        </Link>
      </div>
    );
  }

  return (
    <div
      className={`@container w-full [perspective:900px] ${className}`}
      style={{ aspectRatio: "5 / 7" }}
    >
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        aria-pressed={flipped}
        aria-label={`${name}, ${rankName} of ${meta.label}. ${flipped ? "Showing the back" : "Showing the front"}. Press to flip.`}
        className={interactive}
        style={tilt}
      >
        <span
          data-card-body=""
          data-3d=""
          className="pc-body transition-transform duration-[650ms] ease-(--ease-settle) motion-reduce:transition-none"
          style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          <Slab />
          {face}
          <Back wear={wear} turn={turn} />
        </span>
      </button>
    </div>
  );
}
