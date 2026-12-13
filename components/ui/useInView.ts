"use client";

import { useEffect, useRef } from "react";

/**
 * Marks an element with data-in-view once it first scrolls into view (observed once).
 * CSS does the animating off that attribute, so there is no React state and no re-render.
 * Under no-JS the CSS reveal states are neutralised by a <noscript> rule in app/layout.tsx.
 */
export function useInView<T extends HTMLElement>(threshold = 0.2) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.dataset.inView = "true";
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.inView = "true";
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return ref;
}
