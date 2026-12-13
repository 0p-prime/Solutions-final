/**
 * Resolves on the first animation frame after the page has not been scrolled (wheel, touch
 * or keyboard scroll) for `quietMs`. For one-off heavy work (mounting a canvas, GPU uploads)
 * that should land while the visitor is still rather than mid-scroll.
 */
let lastScroll = 0;
if (typeof window !== "undefined") {
  const mark = () => (lastScroll = performance.now());
  for (const type of ["scroll", "wheel", "touchmove"] as const) {
    window.addEventListener(type, mark, { passive: true });
  }
}

export function whenScrollQuiet(
  quietMs = 450,
  isCancelled: () => boolean = () => false,
  /** Stop waiting (resolve on the next frame) once this returns true. */
  isUrgent: () => boolean = () => false,
) {
  return new Promise<void>((resolve) => {
    const tick = () => {
      if (isCancelled()) return;
      if (isUrgent() || performance.now() - lastScroll >= quietMs) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
