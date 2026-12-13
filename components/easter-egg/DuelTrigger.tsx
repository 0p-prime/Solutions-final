"use client";

import { lazy, Suspense, useEffect, useState } from "react";

const Duel = lazy(() => import("./Duel"));

const WORD = "duel";
const TAPS = 5;
const TAP_WINDOW_MS = 2500;

/**
 * "The Hidden Duel" trigger (docs/04): typing `duel` anywhere outside a text field, or
 * tapping the seal logo 5 times. The game itself is lazy-loaded only when triggered.
 */
export function DuelTrigger() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let typed = "";
    let taps: number[] = [];

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      typed = (typed + e.key.toLowerCase()).slice(-WORD.length);
      if (typed === WORD) {
        typed = "";
        setOpen(true);
      }
    };

    const onClick = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.closest("[data-duel-seal]")) return;
      const now = performance.now();
      taps = [...taps.filter((t) => now - t < TAP_WINDOW_MS), now];
      // the first tap is a normal "home" click; quick repeats stay put and count
      if (taps.length > 1) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (taps.length >= TAPS) {
        taps = [];
        setOpen(true);
      }
    };

    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick, { capture: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick, { capture: true });
    };
  }, []);

  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <Duel onClose={() => setOpen(false)} />
    </Suspense>
  );
}
