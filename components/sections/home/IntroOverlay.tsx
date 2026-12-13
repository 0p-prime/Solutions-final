"use client";

import type { ReactNode } from "react";
import { preload } from "react-dom";
import { Button } from "@/components/ui";
import type { HomeData } from "./types";

/** Hero title size: the condensed title face can run larger than the old serif did. */
const TITLE_SIZE = "text-[clamp(3.5rem,min(18vw,22svh),11rem)]";
/** Same as the chapter titles in Chapters.tsx (kept in step for the raster warm-up). */
const CHAPTER_TITLE_SIZE = "text-[clamp(3rem,-0.5rem+7.2vw,5.5rem)]";

/** One glyph of rust lettering, painted the way the revealed titles are (own GPU layer,
 * fractional offset, inside an overflow clip). See the warm-up block below. */
function RustWarmGlyph({ tone, size }: { tone: string; size: string }) {
  return (
    <span className={`block overflow-hidden ${size}`}>
      <span
        className={`display-rust ${tone} block [transform:translate3d(0,0.3px,0)] will-change-transform`}
      >
        I
      </span>
    </span>
  );
}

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
  // the rust lettering textures: fetched with the CSS, not after style calc finds them
  preload("/images/type/rust-iron.webp", { as: "image", type: "image/webp" });
  preload("/images/type/rust-blood.webp", { as: "image", type: "image/webp" });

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
          <div
            data-i="flash"
            aria-hidden="true"
            className="pointer-events-none invisible absolute inset-0 bg-paper-50 mix-blend-screen"
          />
          {/* GPU raster warm-up for the rust lettering (display-rust): the title lines and the
              chapter titles are hidden until revealed mid-scroll, and the first draw of a
              textured, clipped text layer built two GPU pipelines on the spot (~180 ms stall
              at the title reveal; Edge, Radeon 780M). One glyph per size and tone, at 1%
              opacity in the corner, builds them behind the loader instead. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 leading-[0.92] uppercase opacity-[0.01] select-none"
          >
            <RustWarmGlyph tone="rust-iron" size={TITLE_SIZE} />
            <RustWarmGlyph tone="" size={TITLE_SIZE} />
            <RustWarmGlyph tone="rust-iron" size={CHAPTER_TITLE_SIZE} />
          </div>
        </>
      )}

      {/* title block */}
      <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
        <p data-i="theme" className="mb-4 text-body text-paper-100/80 md:mb-6">
          {data.theme}
        </p>
        <h1 className={`${TITLE_SIZE} leading-[0.92] uppercase`}>
          <span className="block overflow-hidden pb-[0.06em]">
            <span data-i="t1" className="display-rust block rust-iron">
              {data.name}
            </span>
          </span>
          <span className="block overflow-hidden pb-[0.06em]">
            <span data-i="t2" className="display-rust block">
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
