"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";
import { duration, ease, stagger } from "@/lib/motion";

/**
 * Wraps the 404 content: a thin red laser line drops from the top of the screen to the
 * heading, then the items appear. Items marked data-go="item". Reduced motion: all static.
 */
export function GameOverLaser({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const items = gsap.utils.toArray<HTMLElement>("[data-go='item']");
        gsap.set(items, { autoAlpha: 0, y: 12 });
        gsap
          .timeline()
          .fromTo(
            "[data-go='laser']",
            { scaleY: 0, transformOrigin: "50% 0%" },
            { scaleY: 1, duration: duration.reveal, ease: ease.blade },
          )
          .to(
            "[data-go='laser']",
            { autoAlpha: 0.0, duration: duration.microSlow },
            ">0.1",
          )
          .to(
            items,
            {
              autoAlpha: 1,
              y: 0,
              duration: duration.revealFast,
              ease: ease.settle,
              stagger: stagger.items,
            },
            "<",
          );
      });
    },
    { scope },
  );

  return (
    <div ref={scope} className="relative flex flex-col items-center">
      <span
        data-go="laser"
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-1/2 h-[45dvh] w-px -translate-x-1/2 bg-blood-500 shadow-[0_0_12px_2px_var(--color-blood-500)] motion-reduce:hidden"
      />
      {children}
    </div>
  );
}
