"use client";

import { useInView } from "@/components/ui/useInView";
import type { EventItem } from "@/lib/data";
import { duration, stagger } from "@/lib/motion";

/** Each connector starts drawing a beat after the previous one. */
const STEP = stagger.lines * 2;

/** Hand-drawn vertical brush stroke between two rounds (pathLength 1 for the draw-in). */
const BRUSH = "M6 2C4.5 18 7.5 34 5.5 52S7 82 5 98";
const BRUSH_THIN = "M8 10C7 30 9 50 7.5 70S8.5 86 7 94";

/**
 * Rounds as a vertical timeline. Each node is the round number in a ring; the connectors
 * are ink-brush SVG strokes that draw in once the list scrolls into view (global
 * .brush-path rule; instant under reduced motion, already drawn without JS).
 */
export function RoundsTimeline({ rounds }: { rounds: EventItem["rounds"] }) {
  const ref = useInView<HTMLOListElement>(0.2);
  return (
    <ol ref={ref} className="relative">
      {rounds.map((round, i) => {
        const last = i === rounds.length - 1;
        return (
          <li key={`${i}-${round.name}`} className="grid grid-cols-[3rem_1fr] gap-x-5">
            <div className="flex flex-col items-center">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border border-blood-500/70 bg-ink-950 font-mono text-small text-paper-100 tabular-nums">
                <span className="sr-only">Round </span>
                {String(i + 1).padStart(2, "0")}
              </span>
              {!last && (
                <svg
                  viewBox="0 0 12 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  focusable="false"
                  className="my-2 min-h-6 w-3 flex-1 text-blood-500"
                >
                  <path
                    pathLength={1}
                    d={BRUSH}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    className="brush-path"
                    style={{ transitionDelay: `${duration.microSlow + i * STEP}s` }}
                  />
                  <path
                    pathLength={1}
                    d={BRUSH_THIN}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    strokeLinecap="round"
                    opacity="0.5"
                    className="brush-path"
                    style={{
                      transitionDelay: `${duration.microSlow + stagger.lines + i * STEP}s`,
                    }}
                  />
                </svg>
              )}
            </div>
            <div className={last ? "pt-2.5" : "pt-2.5 pb-10"}>
              <h3 className="font-display text-h3 font-bold text-paper-100">
                {round.name}
              </h3>
              {round.description && (
                <p className="mt-2 max-w-prose text-pretty text-paper-100/80">
                  {round.description}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
