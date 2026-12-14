"use client";

import Link from "next/link";
import { useState, type CSSProperties, type PointerEvent } from "react";
import type { Rank, Suit } from "@/lib/data";
import {
  BackMotif,
  CARD_INK,
  INSCRIPTION,
  PipIcon,
  RANK_RED,
  isCourt,
  pipCount,
  plateFor,
  plateSrc,
} from "./card-art";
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
  /**
   * `sizes` for the engraved plate (the art panel is 72% of the card's width). Callers
   * pass their layout so the browser picks the 300w or 540w file (displayed size x DPR).
   */
  artSizes?: string;
  /** Load the plate eagerly (the event page's own card, above the fold). */
  priority?: boolean;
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

/** Caption size steps down for long names so they stay on at most two lines. */
function captionSize(name: string) {
  const n = name.length;
  if (n <= 14) return "text-[max(0.6875rem,5.6cqw)]";
  if (n <= 24) return "text-[max(0.625rem,5cqw)]";
  return "text-[max(0.625rem,4.4cqw)]";
}

/** Corner index: a big red serif rank with a big black pip under it (bottom: turned). */
function Index({ rank, suit, flip }: { rank: Rank; suit: Suit; flip?: boolean }) {
  return (
    <span aria-hidden="true" className={`pc-index ${flip ? "pc-index-flip" : ""}`}>
      <span
        className={`pc-rank ${rank === "10" ? "pc-rank-10" : ""}`}
        style={{ color: RANK_RED }}
      >
        {rank}
      </span>
      <PipIcon suit={suit} className="pc-index-pip" />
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
  artSizes: string;
  priority: boolean;
}

/**
 * The front: one element ([data-card-face]) so the card morph can clone it. Ivory stock;
 * a big engraved plate filling the card between the two corner indices (courts: a
 * woodcut portrait; numbers: a scene set in an engraved frame, with the suit's meaning
 * along the top, the pips along the foot and inscriptions down the margins); the event's
 * name in small type under the plate. The wear layer sits over everything.
 */
function Face({
  rank,
  suit,
  name,
  label,
  prize,
  mode,
  style,
  wear,
  turn,
  artSizes,
  priority,
}: FaceProps) {
  const court = isCourt(rank);
  const { src, srcSet } = plateSrc(plateFor(rank, suit));
  const pips = pipCount(rank);
  const hasMeta = Boolean(prize) || Boolean(mode);
  return (
    <span data-card-face="" className="pc-face" style={style}>
      <Index rank={rank} suit={suit} />
      <Index rank={rank} suit={suit} flip />
      <span aria-hidden="true" className={`pc-art ${court ? "" : "pc-art-n"}`}>
        {/* decoding async: a card scrolled into view never holds up a frame for its art.
            Plain <img>: static export, and the plates are pre-sized (srcset 360w/540w). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          srcSet={srcSet}
          sizes={artSizes}
          alt=""
          width={540}
          height={840}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          draggable={false}
          className="pc-plate-img"
        />
        {!court && (
          <>
            <span className="pc-inscr-top">{INSCRIPTION.suit(suit)}</span>
            <span className="pc-pips" style={{ color: CARD_INK }}>
              {Array.from({ length: pips }, (_, i) => (
                <PipIcon key={i} suit={suit} className="pc-pip" />
              ))}
            </span>
          </>
        )}
      </span>
      {!court && (
        <>
          <span aria-hidden="true" className="pc-vert pc-vert-l">
            {INSCRIPTION.fest}
          </span>
          <span aria-hidden="true" className="pc-vert pc-vert-r">
            {INSCRIPTION.theme}
          </span>
        </>
      )}
      <span className="pc-caption">
        {label && <span className="pc-caption-label">{label}</span>}
        <span
          className={`line-clamp-2 font-display leading-[1.05] font-bold text-balance ${captionSize(name)}`}
        >
          {name}
        </span>
        {hasMeta && (
          <span className="pc-caption-meta">
            <span className="text-[#654813] tabular-nums">{prize}</span>
            {mode && <span className="opacity-80">{MODE_PRINT[mode]}</span>}
          </span>
        )}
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
  artSizes = "(min-width: 768px) 180px, 45vw",
  priority = false,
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
      artSizes={artSizes}
      priority={priority}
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
