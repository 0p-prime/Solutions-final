"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/** Entry poses for `ScrollRise` items (transform and opacity only). */
const FROM = {
  rise: { y: 70, autoAlpha: 0 },
  /** a tile settling into place: up, a touch small */
  tile: { y: 90, scale: 0.92, autoAlpha: 0 },
  /** a big line arriving from the front: larger and faint */
  zoom: { scale: 1.35, autoAlpha: 0, transformOrigin: "50% 60%" },
} as const;

/**
 * Children marked `data-rise` move into place as the block scrolls in, tied to the scroll
 * position (scrubbed, so they reverse on the way back). The server HTML is the final layout;
 * reduced motion leaves it as is.
 */
export function ScrollRise({
  children,
  className,
  from = "rise",
  start = "top 88%",
  end = "top 40%",
  stagger = 0.12,
}: {
  children: ReactNode;
  className?: string;
  from?: keyof typeof FROM;
  start?: string;
  end?: string;
  stagger?: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const items = el.querySelectorAll("[data-rise]");
        if (!items.length) return;
        gsap.from(items, {
          ...FROM[from],
          ease: "power2.out",
          stagger,
          scrollTrigger: { trigger: el, start, end, scrub: 0.6 },
        });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [from, start, end, stagger] },
  );
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}

/**
 * A paragraph that lights up word by word as it scrolls through the viewport (the words
 * start dim and reach full strength in reading order). Plain text for readers and search;
 * reduced motion shows it at full strength.
 */
export function ScrollWords({
  text,
  className,
  start = "top 85%",
  end = "bottom 50%",
}: {
  text: string;
  className?: string;
  start?: string;
  end?: string;
}) {
  const root = useRef<HTMLParagraphElement>(null);
  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          el.querySelectorAll("[data-w]"),
          { opacity: 0.16 },
          {
            opacity: 1,
            ease: "none",
            stagger: 0.1,
            scrollTrigger: { trigger: el, start, end, scrub: 0.4 },
          },
        );
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [text, start, end] },
  );
  const words = text.split(/(\s+)/);
  return (
    <p ref={root} className={className}>
      {words.map((w, i) =>
        /^\s+$/.test(w) ? (
          w
        ) : (
          <span key={i} data-w>
            {w}
          </span>
        ),
      )}
    </p>
  );
}
