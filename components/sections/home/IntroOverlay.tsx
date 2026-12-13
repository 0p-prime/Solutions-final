"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import type { HomeData } from "./types";

/**
 * The HTML layer of the pinned intro: labels, HUD brackets, the title block and CTAs. All of
 * it is in the DOM from the first paint (SEO, no-JS); GSAP drives it from the scroll timeline.
 * `final` renders the title state directly (static tier, skipped intro).
 */
export function IntroOverlay({
  data,
  final,
  backdrop,
}: {
  data: HomeData;
  final: boolean;
  backdrop?: ReactNode;
}) {
  return (
    <div className="sticky top-0 h-dvh w-full overflow-hidden">
      {backdrop}

      {/* readability scrim behind the title */}
      <div
        data-i="scrim"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(7,8,11,0.78)_0%,rgba(7,8,11,0.42)_42%,transparent_74%)]"
      />

      {/* GPU raster warm-up: paints the chapter scrims' gradient kind (near-zero alpha, 8 px)
          from the first frame, so the browser builds its raster shader behind the loader
          instead of in a ~200 ms stall when the first chapter nears (Edge, Radeon 780M). */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 size-2 bg-gradient-to-r from-ink-950/[0.02] via-ink-950/[0.01] to-transparent"
      />

      {/* (the HUD brackets and rail were retired with the redesign; the timeline still fades this layer) */}
      <div
        data-i="hud"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      />

      {!final && (
        <>
          <p
            data-i="label"
            className="absolute top-[46%] left-1/2 -translate-x-1/2 text-center text-body whitespace-nowrap text-paper-100/80"
          >
            Entering Borderland&hellip;
          </p>
          <div
            data-i="cue"
            aria-hidden="true"
            className="absolute bottom-16 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2"
          >
            <span className="text-small text-ash-400">Scroll</span>
            <span className="h-8 w-px bg-gradient-to-b from-paper-100/60 to-transparent" />
          </div>
          <p
            data-i="beat"
            aria-hidden="true"
            className="absolute bottom-6 left-1/2 -translate-x-1/2 text-small text-ash-400 tabular-nums"
          >
            01 / Fog
          </p>
          <div
            data-i="flash"
            aria-hidden="true"
            className="pointer-events-none invisible absolute inset-0 bg-paper-50 mix-blend-screen"
          />
        </>
      )}

      {/* title block */}
      <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
        <p data-i="theme" className="mb-4 text-body text-paper-100/80 md:mb-6">
          {data.theme}
        </p>
        <h1 className="font-display text-[clamp(3.1rem,13.2vw,10rem)] leading-[0.92] font-bold tracking-[-0.02em] text-paper-100 uppercase [text-shadow:0_4px_40px_rgba(7,8,11,0.85)]">
          <span className="block overflow-hidden pb-[0.06em]">
            <span data-i="t1" className="block">
              {data.name}
            </span>
          </span>
          <span className="block overflow-hidden pb-[0.06em]">
            <span data-i="t2" className="block text-blood-500">
              {data.edition}
            </span>
          </span>
        </h1>
        <p
          data-i="tagline"
          className="mt-5 max-w-[32rem] text-lead text-paper-100/90 [text-shadow:0_2px_24px_rgba(0,0,0,0.9)] md:mt-8"
        >
          {data.tagline}
        </p>
        <div
          data-i="ctas"
          className="mt-8 flex flex-wrap items-center justify-center gap-3 md:mt-10 md:gap-4"
        >
          <Button href={data.registerUrl} size="lg">
            Register
          </Button>
          <Button href="/events" variant="secondary" size="lg">
            See the games
          </Button>
        </div>
      </div>
    </div>
  );
}
