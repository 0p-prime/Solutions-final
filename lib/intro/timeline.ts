import { gsap } from "@/lib/gsap";

/** Storyboard beats on intro progress 0..1 (docs/04). */
export const BEAT = {
  fog: [0, 0.08],
  city: [0.08, 0.3],
  card: [0.3, 0.42],
  standoff: [0.42, 0.55],
  draw: [0.55, 0.68],
  slash: [0.68, 0.78],
  title: [0.78, 1],
} as const;

export const BEAT_LABELS: { at: number; label: string }[] = [
  { at: 0, label: "01 / Fog" },
  { at: 0.08, label: "02 / The empty city" },
  { at: 0.3, label: "03 / The card" },
  { at: 0.42, label: "04 / The standoff" },
  { at: 0.55, label: "05 / The draw" },
  { at: 0.68, label: "06 / The cut" },
  { at: 0.78, label: "07 / Borderland" },
];

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const smoothSeg = (x: number, a: number, b: number) => smooth(seg(x, a, b));
export const easeOut3 = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

let bladeFn: ((t: number) => number) | null = null;
/** The custom `blade` ease (registered in lib/gsap.ts) as a plain function. */
export function blade(t: number): number {
  bladeFn ??= gsap.parseEase("blade") as (t: number) => number;
  return bladeFn(clamp01(t));
}

/** Piecewise-linear lookup through [x, y] keys. */
export function keyed(x: number, keys: readonly (readonly [number, number])[]): number {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) {
      const [x0, y0] = keys[i - 1];
      const [x1, y1] = keys[i];
      return lerp(y0, y1, (x - x0) / (x1 - x0));
    }
  }
  return keys[keys.length - 1][1];
}

/** Card cut line: bottom-left to top-right (asset contract), in card space. */
export const CUT_ANGLE = Math.atan2(1.8, 2.5);
