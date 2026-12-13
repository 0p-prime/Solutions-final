"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "@/lib/gsap";

const LenisContext = createContext<Lenis | null>(null);

/** The active Lenis instance, or null (reduced motion, SSR, not yet mounted). */
export function useLenis(): Lenis | null {
  return useContext(LenisContext);
}

const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * Lenis smooth scroll driven by the shared GSAP ticker and synced to ScrollTrigger
 * (docs/04). Disabled entirely under prefers-reduced-motion (native scroll).
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    const mq = window.matchMedia(REDUCED);
    let instance: Lenis | null = null;
    let tick: ((time: number) => void) | null = null;

    const start = () => {
      if (instance) return;
      instance = new Lenis({ autoRaf: false, anchors: true });
      instance.on("scroll", ScrollTrigger.update);
      tick = (time: number) => instance?.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      setLenis(instance);
    };

    const stop = () => {
      if (!instance) return;
      if (tick) gsap.ticker.remove(tick);
      instance.destroy();
      instance = null;
      tick = null;
      gsap.ticker.lagSmoothing(500, 33); // restore GSAP default
      setLenis(null);
    };

    const sync = () => (mq.matches ? stop() : start());
    sync();
    mq.addEventListener("change", sync);

    return () => {
      mq.removeEventListener("change", sync);
      stop();
    };
  }, []);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
