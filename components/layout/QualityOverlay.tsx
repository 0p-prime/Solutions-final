"use client";

import { useEffect, useRef } from "react";
import { useQuality } from "@/lib/quality-provider";

/** Dev-only HUD: current tier, why, and live FPS. Renders nothing in production. */
export function QualityOverlay() {
  if (process.env.NODE_ENV !== "development") return null;
  return <Overlay />;
}

function Overlay() {
  const { tier, ready, reason, detection, steppedDown } = useQuality();
  const fpsRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const loop = (t: number) => {
      frames++;
      if (t - last >= 500) {
        if (fpsRef.current)
          fpsRef.current.textContent = String(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const s = detection?.signals;
  return (
    <div
      data-testid="quality-overlay"
      className="pointer-events-none fixed right-2 bottom-2 z-[9999] max-w-[calc(100vw-1rem)] border border-ink-700 bg-ink-900/90 px-3 py-2 label text-[11px] leading-snug tracking-wider text-paper-100"
    >
      <div>
        <span className="text-ash-400">TIER </span>
        <span data-testid="quality-tier" className="text-neon-cyan">
          {ready ? tier.toUpperCase() : "…"}
        </span>
        <span className="text-ash-400"> · FPS </span>
        <span ref={fpsRef} data-testid="quality-fps" className="text-gold-400">
          --
        </span>
      </div>
      <div className="text-ash-400">
        {reason}
        {steppedDown ? " ↓" : ""}
      </div>
      {s && (
        <div className="text-ash-400">
          {s.width}px · {s.coarsePointer ? "touch" : "mouse"} · {s.cores ?? "?"}c ·{" "}
          {s.memoryGB ?? "?"}GB{s.saveData ? " · saveData" : ""}
        </div>
      )}
    </div>
  );
}
