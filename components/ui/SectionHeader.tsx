"use client";

import type { ReactNode } from "react";
import { useInView } from "./useInView";
import { useSplitReveal } from "./useSplitReveal";

interface SectionHeaderProps {
  /** Mono label above the title, e.g. "01 · Games". */
  label: string;
  title: string;
  /** Giant faint kanji behind the heading (decorative). */
  kanji?: string;
  /** "h1" for a page's main heading, "h2" for sections. */
  as?: "h1" | "h2";
  align?: "left" | "center";
  children?: ReactNode;
  className?: string;
}

/** Kanji watermark + mono label + display title + brush underline that draws in. */
export function SectionHeader({
  label,
  title,
  kanji,
  as: Heading = "h2",
  align = "left",
  children,
  className = "",
}: SectionHeaderProps) {
  const ref = useInView<HTMLElement>(0.3);
  const heading = useSplitReveal<HTMLHeadingElement>();
  const center = align === "center";
  return (
    <header
      ref={ref}
      className={`relative isolate ${center ? "text-center" : ""} ${className}`}
    >
      {kanji && (
        <span
          aria-hidden="true"
          className={`kanji-mark pointer-events-none absolute -top-[0.3em] -z-10 font-kanji text-[9rem] leading-none text-paper-100 select-none md:text-[14rem] ${
            center ? "left-1/2 -translate-x-1/2" : "-left-2 md:-left-6"
          }`}
        >
          {kanji}
        </span>
      )}
      <p className="rise label text-neon-cyan">{label}</p>
      <Heading
        ref={heading}
        className={`rise mt-3 font-display font-bold text-paper-100 ${
          Heading === "h2" ? "text-h2" : "text-h1"
        }`}
        style={{ transitionDelay: "0.08s" }}
      >
        {title}
      </Heading>
      <svg
        viewBox="0 0 300 12"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
        className={`mt-4 h-3 w-48 text-blood-500 md:w-64 ${center ? "mx-auto" : ""}`}
      >
        <path
          pathLength={1}
          d="M2 7C45 2 95 10 150 5S250 9 298 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          className="brush-path"
        />
        <path
          pathLength={1}
          d="M30 10C90 8 170 11 240 8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.6"
          className="brush-path"
        />
      </svg>
      {children && (
        <div
          className="rise mt-5 max-w-2xl text-ash-400"
          style={{ transitionDelay: "0.16s" }}
        >
          {children}
        </div>
      )}
    </header>
  );
}
