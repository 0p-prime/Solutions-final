/**
 * Named durations (seconds) and eases. No inline magic numbers for motion (doc 06).
 * Eases "blade", "breath" and "settle" are registered in lib/gsap.ts, so import that
 * module before using them in a tween.
 */
export const duration = {
  /** UI micro-interactions: 150-250ms */
  microFast: 0.15,
  micro: 0.2,
  microSlow: 0.25,
  /** Section and element reveals: 600-900ms */
  reveal: 0.75,
  revealFast: 0.6,
  revealSlow: 0.9,
  /** Route transitions: 700ms total at most */
  routeCover: 0.3,
  routeUncover: 0.35,
  routeMax: 0.7,
  /** Camera drifts and fog: 1.2-2s */
  breath: 1.6,
  breathMin: 1.2,
  breathMax: 2,
} as const;

export const ease = {
  blade: "blade",
  breath: "breath",
  settle: "settle",
  /** Hold, then a decisive snap (snapping between states) */
  strike: "strike",
  /** Plain built-ins for micro-interactions */
  out: "power2.out",
  inOut: "power2.inOut",
  linear: "none",
} as const;

export const stagger = {
  chars: 0.02,
  words: 0.06,
  lines: 0.1,
  items: 0.08,
} as const;

/** ScrollTrigger scrub smoothing (seconds of catch-up) for scrubbed story moments. */
export const scrub = 1;

export type EaseName = keyof typeof ease;
