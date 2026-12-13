"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, SplitText } from "@/lib/gsap";
import { duration, ease, stagger } from "@/lib/motion";

/**
 * SplitText heading reveal (docs/04): lines rise out of a mask, one after another, the
 * first time the heading scrolls into view. Lines re-split when fonts or widths change.
 * The text stays real text for screen readers (SplitText keeps aria-label on the parent).
 * Reduced motion: nothing happens and the heading's CSS fade (.rise) carries on alone.
 */
export function useSplitReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useGSAP(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // the line mask replaces the CSS rise for this element
    // (plain inline styles: gsap.set would adopt the CSS translate as its own transform)
    const prev = el.style.cssText;
    el.style.opacity = "1";
    el.style.transform = "none";
    el.style.transition = "none";
    let played = false;
    const split = SplitText.create(el, {
      type: "lines",
      mask: "lines",
      autoSplit: true,
      linesClass: "split-line",
      onSplit(self) {
        if (played) return;
        return gsap.from(self.lines, {
          yPercent: 110,
          duration: duration.reveal,
          ease: ease.settle,
          stagger: stagger.lines,
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
          onComplete: () => {
            played = true;
          },
        });
      },
    });
    return () => {
      split.revert();
      el.style.cssText = prev;
    };
  });

  return ref;
}
