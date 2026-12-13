"use client";

import type { CSSProperties, ElementType, ReactNode } from "react";
import { useInView } from "./useInView";

interface InkRevealProps {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  /** Seconds to wait after entering view. */
  delay?: number;
}

/**
 * Reveals its children with a soft-edged ink-mask wipe once scrolled into view.
 * Reduced motion: a plain fade. No layout shift: the element keeps its box throughout.
 */
export function InkReveal({
  children,
  as: Tag = "div",
  className = "",
  delay = 0,
}: InkRevealProps) {
  const ref = useInView<HTMLElement>(0.15);
  return (
    <Tag
      ref={ref}
      data-ink=""
      data-reveal=""
      className={className}
      style={{ "--ink-delay": `${delay}s` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
