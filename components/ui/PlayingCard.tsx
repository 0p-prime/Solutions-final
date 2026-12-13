"use client";

import Link from "next/link";
import { useId, useState, type CSSProperties, type PointerEvent } from "react";
import type { Rank, Suit } from "@/lib/data";
import { SuitIcon } from "./SuitIcon";
import { SUIT_META } from "./suits";

type CardMode = "online" | "offline" | "hybrid";

interface PlayingCardProps {
  rank: Rank;
  suit: Suit;
  /** Event name shown on the front. */
  name: string;
  /** Optional small line above the name (none by default). */
  label?: string;
  /** Start face-down (shows the seal). Ignored when `href` is set. */
  defaultFlipped?: boolean;
  className?: string;
  /**
   * Makes the card a link (e.g. to `/events/[slug]`) instead of a flip button. Tilt
   * stays; there is no flip, so the front face is the only face rendered.
   */
  href?: string;
  /** Event slug, set as `data-event-slug` on the link (hook for the card-to-detail morph). */
  slug?: string;
  /** Pre-formatted prize (e.g. "₹15,000"). Shown on the front when set; null/undefined hides it. */
  prize?: string | null;
  /** Event mode, shown on the front when set. */
  mode?: CardMode | null;
  /**
   * Style for the front face element (`[data-card-face]`), e.g. a `viewTransitionName`
   * for the shared-element morph.
   */
  faceStyle?: CSSProperties;
}

const MAX_TILT = 8; // degrees (docs/04)

const RANK_NAME: Partial<Record<Rank, string>> = {
  A: "Ace",
  K: "King",
  Q: "Queen",
  J: "Jack",
};

const MODE_TEXT: Record<CardMode, string> = {
  online: "Online",
  offline: "Offline",
  hybrid: "Online + offline",
};

/** Shippo (seven treasures) rings tile seamlessly; blood-700 on ink-900 reads as a seal field. */
function CardBack() {
  const id = useId();
  const pid = `shippo-${id.replace(/:/g, "")}`;
  return (
    <svg
      viewBox="0 0 250 350"
      className="absolute inset-0 size-full"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id={pid} width="28" height="28" patternUnits="userSpaceOnUse">
          <g fill="none" className="stroke-blood-700" strokeWidth="1">
            <circle cx="0" cy="0" r="14" />
            <circle cx="28" cy="0" r="14" />
            <circle cx="0" cy="28" r="14" />
            <circle cx="28" cy="28" r="14" />
            <circle cx="14" cy="14" r="14" />
          </g>
        </pattern>
      </defs>
      <rect width="250" height="350" className="fill-ink-900" />
      <rect width="250" height="350" fill={`url(#${pid})`} opacity="0.7" />
      <rect
        x="14"
        y="14"
        width="222"
        height="322"
        rx="6"
        fill="none"
        strokeWidth="1.5"
        className="stroke-gold-400/70"
      />
      <rect x="62" y="112" width="126" height="126" rx="8" className="fill-ink-900" />
      <svg x="70" y="120" width="110" height="110" viewBox="0 0 64 64">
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
        <path d="M13 51L51 13" strokeWidth="4.5" className="stroke-blood-500" />
        <path d="M15 49L49 15" strokeWidth="2" className="stroke-ink-950" />
      </svg>
    </svg>
  );
}

function Corner({ rank, suit, flip }: { rank: Rank; suit: Suit; flip?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute flex w-[12cqw] flex-col items-center leading-none ${
        flip ? "right-[6%] bottom-[4.5%] rotate-180" : "top-[4.5%] left-[6%]"
      }`}
    >
      <span className="font-display text-[12cqw] font-bold tracking-[-0.04em] text-paper-100">
        {rank}
      </span>
      <SuitIcon suit={suit} size="7.5cqw" className="mt-[1.5cqw]" />
    </span>
  );
}

interface FrontProps {
  rank: Rank;
  suit: Suit;
  name: string;
  label?: string;
  prize?: string | null;
  mode?: CardMode | null;
  style?: CSSProperties;
}

/**
 * The front face: one element ([data-card-face]) so the card morph can clone it. A real
 * card: rank and pip in the corners, one large pip, the game's name set in the display
 * face. Prize and mode sit quietly at the foot when given.
 */
function Front({ rank, suit, name, label, prize, mode, style }: FrontProps) {
  const hasMeta = Boolean(prize) || Boolean(mode);
  return (
    <span
      data-card-face=""
      className="absolute inset-0 overflow-hidden rounded-card border border-paper-100/12 bg-ink-900 transition-[border-color] duration-200 backface-hidden group-hover:border-paper-100/30 motion-reduce:transition-none"
      style={style}
    >
      <Corner rank={rank} suit={suit} />
      <Corner rank={rank} suit={suit} flip />
      <span
        className={`absolute inset-x-[16%] flex flex-col items-center justify-center text-center ${
          hasMeta ? "top-[14%] bottom-[28%]" : "top-[16%] bottom-[16%]"
        }`}
      >
        <SuitIcon suit={suit} size={hasMeta ? "26cqw" : "32cqw"} />
        {label && (
          <span className="mt-[5cqw] text-[max(0.625rem,3.6cqw)] font-medium text-ash-400">
            {label}
          </span>
        )}
        <span
          className={`${label ? "mt-[1.5cqw]" : "mt-[6cqw]"} line-clamp-4 font-display text-[max(1rem,8.4cqw)] leading-[1.1] font-bold text-balance text-paper-100`}
        >
          {name}
        </span>
      </span>
      {hasMeta && (
        <span className="absolute bottom-[6%] left-[7%] flex max-w-[64%] flex-col items-start gap-[1.8cqw] leading-none">
          {prize && (
            <span className="text-[max(0.8125rem,5.6cqw)] font-semibold tracking-[-0.01em] text-gold-400 tabular-nums">
              {prize}
            </span>
          )}
          {mode && (
            <span className="text-[max(0.6875rem,3.8cqw)] font-medium text-ash-400">
              {MODE_TEXT[mode]}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/**
 * Playing card, 2.5:3.5, 12px radius. CSS-3D tilt toward the pointer (max 8 degrees).
 * Without `href` it flips on click / Enter / Space; with `href` it is a link
 * (no flip) carrying `data-event-slug`. Tilt is skipped for touch pointers and reduced
 * motion; flip then becomes an instant swap. Width comes from the parent.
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

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width; // 0..1
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${((0.5 - py) * 2 * MAX_TILT).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${((px - 0.5) * 2 * MAX_TILT).toFixed(2)}deg`);
  };
  const onLeave = (e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  const tilt: CSSProperties = {
    transform: "rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))",
  };
  const interactive =
    "group relative block size-full cursor-pointer rounded-card transition-transform duration-150 ease-out transform-3d active:scale-[0.98] motion-reduce:transition-none";
  const rankName = RANK_NAME[rank] ?? rank;
  const front = (
    <Front
      rank={rank}
      suit={suit}
      name={name}
      label={label}
      prize={prize}
      mode={mode}
      style={faceStyle}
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
          onPointerMove={onMove}
          onPointerLeave={onLeave}
          aria-label={parts.join(", ")}
          className={interactive}
          style={tilt}
        >
          {front}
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
          className="absolute inset-0 block transition-transform duration-[650ms] ease-(--ease-settle) transform-3d motion-reduce:transition-none"
          style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          {front}
          {/* Back */}
          <span
            className="absolute inset-0 overflow-hidden rounded-card border border-gold-400/40 backface-hidden"
            style={{ transform: "rotateY(180deg)" }}
          >
            <CardBack />
          </span>
        </span>
      </button>
    </div>
  );
}
