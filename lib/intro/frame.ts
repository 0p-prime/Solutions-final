/**
 * Per-frame derived values, computed once by the scene Driver (components/three/Driver.tsx)
 * and read by every scene component in its own useFrame. Plain mutable object: no React state.
 */
export const frame = {
  /** Intro progress, raw. */
  p: 0,
  /** Chapter scroll position in viewport heights. */
  x: 0,
  /** Scene time in seconds (slows during the time-freeze). */
  time: 0,
  /** 1 normally, ~0.15 right after the slash. */
  timeScale: 1,
  /** Leaf / fog wind strength. */
  wind: 0.5,
  /** 0..1 the slash stroke head position (blade ease). */
  strike: 0,
  /** 0..1 how far the card halves have separated. */
  split: 0,
  /** 0..1 impact flash that decays right after the strike. */
  hit: 0,
  /** Gleam position along the blade 0..1 (-1 = off). */
  gleam: -1,
  /** Card centre in aspect-corrected NDC (x * aspect, y). */
  cardNdc: { x: 0, y: 0 },
  aspect: 16 / 9,
  /** Bloom intensity target (peaks during the draw). */
  bloom: 0.8,
  /** Chromatic aberration amount (slash only). */
  aberration: 0,
};
