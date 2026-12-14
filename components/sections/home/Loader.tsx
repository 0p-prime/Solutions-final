"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { useLoadState } from "@/lib/intro/store";
import { useLenis } from "@/lib/smooth-scroll";

/** Katana drawn as one ink outline: pommel, handle, tsuba, blade spine, tip, edge back. */
const KATANA_PATH =
  "M 14 44 L 14 36 L 106 34 L 106 22 Q 110 20 114 22 L 114 33 L 520 32 Q 560 33 590 41 L 530 46 L 114 47 L 114 58 Q 110 60 106 58 L 106 46 L 14 44 Z";

const MIN_SECONDS = 0.6; // the ink needs at least a moment to read; never longer than real progress

/**
 * Black loader: a katana drawn as an ink outline whose length is the real load progress
 * (docs/04). At 100% a quick diagonal slash splits the screen and reveals the site.
 */
export function Loader({ onDone }: { onDone: () => void }) {
  const { progress, ready } = useLoadState();
  const lenis = useLenis();
  const root = useRef<HTMLDivElement>(null);
  const pathEl = useRef<SVGPathElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const target = useRef(0);
  const doneRef = useRef(onDone);

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    target.current = ready ? 1 : Math.min(progress, 0.97);
  }, [progress, ready]);

  useEffect(() => {
    lenis?.stop();
    const html = document.documentElement;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = "";
      lenis?.start();
    };
  }, [lenis]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = performance.now();
    const t0 = last;
    let shown = 0;
    let revealing = false;
    let killed = false;

    const reveal = () => {
      const el = root.current;
      if (!el) return;
      const done = () => {
        if (killed) return;
        document.documentElement.style.overflow = "";
        lenis?.start();
        doneRef.current();
      };
      if (reduced) {
        gsap.to(el, { autoAlpha: 0, duration: 0.2, onComplete: done });
        return;
      }
      const tl = gsap.timeline({ onComplete: done });
      tl.to(el.querySelector("[data-l=content]"), {
        autoAlpha: 0,
        duration: 0.18,
        ease: "power2.out",
      })
        .fromTo(
          el.querySelector("[data-l=cut]"),
          { scaleX: 0, autoAlpha: 1 },
          { scaleX: 1, duration: 0.16, ease: "blade" },
          "<0.05",
        )
        .to(
          el.querySelector("[data-l=a]"),
          { xPercent: -62, yPercent: -62, duration: 0.5, ease: "expo.inOut" },
          ">0.04",
        )
        .to(
          el.querySelector("[data-l=b]"),
          { xPercent: 62, yPercent: 62, duration: 0.5, ease: "expo.inOut" },
          "<",
        )
        .to(el.querySelector("[data-l=cut]"), { autoAlpha: 0, duration: 0.3 }, "<0.1");
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const cap = (now - t0) / 1000 / MIN_SECONDS;
      // ease toward real progress; once the scene is ready, close quickly
      const rate = target.current >= 1 ? 14 : 4;
      shown = Math.min(shown + (target.current - shown) * Math.min(1, dt * rate), cap);
      if (pathEl.current) pathEl.current.style.strokeDashoffset = String(1 - shown);
      if (label.current)
        label.current.textContent = `Loading ${Math.round(shown * 100)}%`;
      if (!revealing && target.current >= 1 && shown >= 0.985) {
        revealing = true;
        if (pathEl.current) pathEl.current.style.strokeDashoffset = "0";
        if (label.current) label.current.textContent = "Loading 100%";
        reveal();
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // safety net: never trap a visitor behind the loader
    const bail = window.setTimeout(() => {
      target.current = 1;
    }, 12000);

    return () => {
      killed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(bail);
    };
  }, [lenis]);

  return (
    <div
      ref={root}
      role="status"
      aria-live="polite"
      aria-label="Loading Solutions 2K27"
      className="fixed inset-0 z-[10000] overflow-hidden"
    >
      <div
        data-l="a"
        className="absolute inset-0 bg-ink-950"
        style={{ clipPath: "polygon(0 0, 100% 0, 0 100%)" }}
      />
      <div
        data-l="b"
        className="absolute inset-0 bg-ink-950"
        style={{ clipPath: "polygon(100% 0, 100% 100%, 0 100%)" }}
      />
      <div
        data-l="cut"
        aria-hidden="true"
        className="invisible absolute top-1/2 left-1/2 h-[3px] w-[160vmax] origin-center -translate-x-1/2 -translate-y-1/2 -rotate-[35deg] bg-blood-500 shadow-[0_0_24px_6px_rgba(200,16,46,0.8)]"
      />
      <div
        data-l="content"
        className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6"
      >
        <svg
          viewBox="0 0 600 80"
          className="w-[min(86vw,34rem)]"
          aria-hidden="true"
          fill="none"
        >
          <path
            d={KATANA_PATH}
            stroke="rgba(245,245,247,0.12)"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            ref={pathEl}
            d={KATANA_PATH}
            pathLength={1}
            stroke="#f5f5f7"
            strokeWidth="1.8"
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray="1 1"
            strokeDashoffset="1"
            style={{ filter: "drop-shadow(0 0 6px rgba(200,16,46,0.8))" }}
          />
        </svg>
        <span ref={label} className="text-small text-ash-400 tabular-nums">
          Loading 0%
        </span>
      </div>
    </div>
  );
}
