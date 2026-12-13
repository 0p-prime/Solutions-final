"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";
import { Button, VisaTimer } from "@/components/ui";
import type { HomeData, StatData } from "./types";

const REDUCED = "(prefers-reduced-motion: reduce)";

/** "INR 8 lakh+" -> prefix "INR ", number 8, suffix " lakh+". Non-numeric values stay as text. */
function parseStat(value: string | number) {
  const text = String(value);
  const m = /^(\D*)(\d[\d,]*)(.*)$/.exec(text);
  if (!m) return null;
  return { prefix: m[1], n: Number(m[2].replace(/,/g, "")), suffix: m[3] };
}

function Stat({ stat }: { stat: StatData }) {
  const parsed = parseStat(stat.value);
  const num = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = num.current;
      if (!el || !parsed) return;
      if (window.matchMedia(REDUCED).matches) return;
      const o = { v: 0 };
      el.textContent = `${parsed.prefix}0${parsed.suffix}`;
      gsap.to(o, {
        v: parsed.n,
        duration: 1.6,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
        onUpdate: () => {
          el.textContent = `${parsed.prefix}${Math.round(o.v).toLocaleString("en-IN")}${parsed.suffix}`;
        },
        onComplete: () => {
          el.textContent = String(stat.value);
        },
      });
    },
    { dependencies: [stat.value] },
  );

  return (
    <div className="border-t border-paper-100/15 pt-5">
      <p className="font-mono text-[clamp(1.5rem,0.9rem+2.4vw,2.5rem)] leading-none font-medium text-paper-100 tabular-nums">
        <span ref={num}>{String(stat.value)}</span>
      </p>
      <p className="mt-3 label text-ash-400">{stat.label}</p>
    </div>
  );
}

/** Key numbers (read from data/site.json) that roll up once. */
export function VisaStrip({ data }: { data: HomeData }) {
  return (
    <section
      aria-labelledby="numbers-heading"
      className="relative z-10 bg-ink-950 py-section-sm md:py-section-md"
    >
      <div className="mx-auto max-w-content px-5 md:px-10">
        <p className="label text-neon-cyan">Last edition &middot; {data.statsSource}</p>
        <h2
          id="numbers-heading"
          className="mt-3 max-w-[22ch] font-display text-h1 leading-[1.02] font-bold text-paper-100"
        >
          The game has been played before.
        </h2>
        <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 md:mt-14 md:grid-cols-4 md:gap-x-10">
          {data.stats.map((s) => (
            <Stat key={s.id} stat={s} />
          ))}
        </div>
      </div>
    </section>
  );
}

/** Closing call to action with the visa countdown. */
export function FinalCta({ data }: { data: HomeData }) {
  return (
    <section
      aria-labelledby="final-heading"
      className="relative z-10 overflow-hidden bg-ink-950 py-section-md md:py-section-lg"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(ellipse_at_50%_100%,rgba(200,16,46,0.4),rgba(139,10,31,0.12)_45%,transparent_72%)]"
      />
      <div className="relative mx-auto flex max-w-content flex-col items-center px-5 text-center md:px-10">
        <h2
          id="final-heading"
          className="font-display text-[clamp(2.75rem,8vw,7rem)] leading-[0.98] font-bold tracking-[-0.02em] text-paper-100"
        >
          Your visa is <span className="text-blood-500">running out.</span>
        </h2>
        <div className="mt-10">
          <VisaTimer target={data.visaTarget} label="Visa expires in" />
        </div>
        <div className="mt-10">
          <Button href={data.registerUrl} size="lg" arrow>
            Register
          </Button>
        </div>
        <p className="mt-6 label text-ash-400">{data.datesLabel}</p>
      </div>
    </section>
  );
}
