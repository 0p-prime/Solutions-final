"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";

/** "INR 8 lakh+" -> prefix "INR ", number 8, suffix " lakh+". Non-numeric values stay as text. */
export function parseStat(value: string | number) {
  const text = typeof value === "number" ? fmt(value) : value;
  const m = /^(\D*)(\d[\d,]*)(.*)$/.exec(text);
  if (!m) return null;
  return { prefix: m[1], n: Number(m[2].replace(/,/g, "")), suffix: m[3] };
}

const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(n);

/** The value as displayed: numbers get Indian digit grouping (11,491). */
export const formatStat = (value: string | number) =>
  typeof value === "number" ? fmt(value) : value;

/**
 * A stat that rolls up once when it scrolls into view (docs/04 "counters"). The server
 * HTML holds the final value (SEO, no-JS). It only counts when it starts below the fold,
 * so a number already on screen never flashes to 0; reduced motion shows it as is.
 */
export function CountUp({
  value,
  className,
  scrub = false,
}: {
  value: string | number;
  className?: string;
  /** Count with the scroll position (rolls back when scrolling up) instead of once. */
  scrub?: boolean;
}) {
  const el = useRef<HTMLSpanElement>(null);
  const final = formatStat(value);

  useGSAP(
    () => {
      const node = el.current;
      const parsed = parseStat(value);
      if (!node || !parsed) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const write = (v: number) => {
        node.textContent = `${parsed.prefix}${fmt(Math.round(v))}${parsed.suffix}`;
      };
      if (scrub) {
        const o = { v: 0 };
        gsap.to(o, {
          v: parsed.n,
          ease: "power1.out",
          scrollTrigger: { trigger: node, start: "top 95%", end: "top 45%", scrub: 0.5 },
          onUpdate: () => write(o.v),
        });
        write(o.v);
        return () => {
          node.textContent = final;
        };
      }
      if (node.getBoundingClientRect().top < window.innerHeight * 0.92) return;
      const o = { v: 0 };
      node.textContent = `${parsed.prefix}0${parsed.suffix}`;
      gsap.to(o, {
        v: parsed.n,
        duration: 1.6,
        ease: "power3.out",
        scrollTrigger: { trigger: node, start: "top 88%", once: true },
        onUpdate: () => {
          node.textContent = `${parsed.prefix}${fmt(Math.round(o.v))}${parsed.suffix}`;
        },
        onComplete: () => {
          node.textContent = final;
        },
      });
      return () => {
        node.textContent = final;
      };
    },
    { dependencies: [value, scrub] },
  );

  return (
    <span ref={el} className={className}>
      {final}
    </span>
  );
}
