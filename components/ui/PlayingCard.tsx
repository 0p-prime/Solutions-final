"use client";

import { useId, useState, type CSSProperties, type PointerEvent } from "react";
import type { Rank, Suit } from "@/lib/data";
import { SuitIcon } from "./SuitIcon";
import { SUIT_META } from "./suits";

interface PlayingCardProps {
  rank: Rank;
  suit: Suit;
  /** Event name shown on the front. */
  name: string;
  /** Mono label above the name. */
  label?: string;
  /** Start face-down (shows the seal). */
  defaultFlipped?: boolean;
  className?: string;
}

const MAX_TILT = 10; // degrees (docs/04)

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
    <div
      className={`absolute flex flex-col items-center leading-none ${
        flip ? "right-[7%] bottom-[5%] rotate-180" : "top-[5%] left-[7%]"
      }`}
    >
      <span className="font-display text-[11cqw] font-bold text-gold-400">{rank}</span>
      <SuitIcon suit={suit} size="8cqw" className="mt-[1.5cqw]" />
    </div>
  );
}

/**
 * Playing card, 2.5:3.5, 12px radius. CSS-3D tilt toward the pointer (max 10 degrees) with a
 * specular gleam, flip on click / Enter / Space. Tilt is skipped for touch pointers and
 * reduced motion; flip then becomes an instant swap. Width comes from the parent.
 */
export function PlayingCard({
  rank,
  suit,
  name,
  label = "Game",
  defaultFlipped = false,
  className = "",
}: PlayingCardProps) {
  const [flipped, setFlipped] = useState(defaultFlipped);
  const meta = SUIT_META[suit];

  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width; // 0..1
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${((0.5 - py) * 2 * MAX_TILT).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${((px - 0.5) * 2 * MAX_TILT).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
    el.style.setProperty("--gl", "1");
  };
  const onLeave = (e: PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--gl", "0");
  };

  const face = "absolute inset-0 overflow-hidden rounded-card backface-hidden";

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
        aria-label={`${name}, ${rank} of ${meta.label}. ${flipped ? "Showing the back" : "Showing the front"}. Press to flip.`}
        className="relative block size-full cursor-pointer rounded-card transition-transform duration-150 ease-out transform-3d active:scale-[0.98] motion-reduce:transition-none"
        style={
          {
            transform: "rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))",
          } as CSSProperties
        }
      >
        <span
          className="absolute inset-0 block transition-transform duration-[650ms] ease-(--ease-settle) transform-3d motion-reduce:transition-none"
          style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          {/* Front */}
          <span
            className={`${face} border bg-ink-900 ${meta.borderSoft}`}
            style={{
              backgroundImage:
                "radial-gradient(120% 80% at 50% 0%, rgb(237 234 227 / 0.07), transparent 60%)",
            }}
          >
            <Corner rank={rank} suit={suit} />
            <Corner rank={rank} suit={suit} flip />
            <span className="absolute inset-x-[16%] top-[27%] flex flex-col items-center text-center">
              <SuitIcon suit={suit} size="34cqw" />
              <span className="mt-[6cqw] label text-[3.4cqw] text-neon-cyan">
                {label}
              </span>
              <span className="mt-[2cqw] font-display text-[8.4cqw] leading-[1.1] font-bold text-paper-100">
                {name}
              </span>
            </span>
            <span className="card-gleam" />
          </span>
          {/* Back */}
          <span
            className={`${face} border border-gold-400/40`}
            style={{ transform: "rotateY(180deg)" }}
          >
            <CardBack />
            <span className="card-gleam" />
          </span>
        </span>
      </button>
    </div>
  );
}
