"use client";

import { useRef } from "react";
import { gsap } from "@/lib/gsap";
import { duration, ease } from "@/lib/motion";

const DEMOS = [
  {
    name: "blade",
    ease: ease.blade,
    duration: duration.revealFast,
    note: "Very fast out. Slashes and cuts.",
  },
  {
    name: "breath",
    ease: ease.breath,
    duration: duration.breath,
    note: "Slow in-out. Camera drifts, fog.",
  },
  {
    name: "settle",
    ease: ease.settle,
    duration: duration.reveal,
    note: "Expo-out feel. UI entering.",
  },
] as const;

export function EaseDemo() {
  const root = useRef<HTMLDivElement>(null);

  const play = (name: string, e: string, d: number) => {
    const box = root.current?.querySelector<HTMLElement>(`[data-box="${name}"]`);
    if (!box) return;
    gsap.killTweensOf(box);
    const track = box.parentElement;
    const travel = track ? track.clientWidth - box.clientWidth : 0;
    gsap.fromTo(box, { x: 0 }, { x: travel, duration: d, ease: e });
  };

  return (
    <div ref={root} className="space-y-4">
      <p className="max-w-2xl text-ash-400">Click a row to play the ease.</p>
      {DEMOS.map((d) => (
        <button
          key={d.name}
          type="button"
          onClick={() => play(d.name, d.ease, d.duration)}
          className="block w-full border border-ink-700 bg-ink-900 p-4 text-left transition-colors duration-200 hover:border-blood-500"
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-mono text-small text-paper-100">
              {d.name} · {d.duration}s
            </span>
            <span className="text-small text-ash-400">{d.note}</span>
          </div>
          <div className="relative h-8 border-y border-ink-700">
            <div
              data-box={d.name}
              className="absolute top-1 left-0 h-6 w-6 bg-blood-500"
            />
          </div>
        </button>
      ))}
    </div>
  );
}
