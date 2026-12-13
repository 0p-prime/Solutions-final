/**
 * Pixel ratio for a full-screen WebGL canvas: the device ratio up to `max`, but never more
 * than `budget` drawn pixels (default ~1080p). A 175% laptop at 1463x800 CSS px would
 * otherwise draw 2.6 MP per frame; the 3D layer is soft anyway (bloom, fog), the HTML text
 * above it stays sharp.
 */
export function canvasDpr(max: number, budget = 2.1e6): number {
  if (typeof window === "undefined") return 1;
  const css = window.innerWidth * window.innerHeight;
  const fit = Math.sqrt(budget / Math.max(css, 1));
  return Math.max(1, Math.min(max, window.devicePixelRatio || 1, fit));
}
