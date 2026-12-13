"use client";

import type { ReactNode } from "react";
import { useInView } from "./useInView";

interface HudFrameProps {
  children: ReactNode;
  /** Small mono label pinned to the top-left bracket, e.g. "SECTOR 07 · SHIBUYA". */
  label?: string;
  className?: string;
  /** Bracket colour. Cyan is the HUD default; use "paper" on busy backgrounds. */
  tone?: "cyan" | "paper" | "blood";
}

const TONE = {
  cyan: "text-neon-cyan",
  paper: "text-paper-100/70",
  blood: "text-blood-500",
} as const;

const CORNERS = [
  "top-0 left-0",
  "top-0 right-0 -scale-x-100",
  "bottom-0 left-0 -scale-y-100",
  "right-0 bottom-0 -scale-100",
] as const;

/** Corner brackets that draw in when the frame scrolls into view. */
export function HudFrame({ children, label, className = "", tone = "cyan" }: HudFrameProps) {
  const ref = useInView<HTMLDivElement>(0.25);
  return (
    <div ref={ref} className={`relative p-5 md:p-7 ${className}`}>
      {CORNERS.map((pos) => (
        <span
          key={pos}
          aria-hidden="true"
          className={`hud-corner ${TONE[tone]} ${pos}`}
        />
      ))}
      {label && (
        <span
          className={`label absolute -top-2.5 left-6 bg-ink-950 px-2 ${TONE[tone]}`}
        >
          {label}
        </span>
      )}
      {children}
    </div>
  );
}
