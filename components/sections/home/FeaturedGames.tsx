"use client";

import { useEffect, useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";
import { PlayingCard, SectionHeader } from "@/components/ui";
import type { FeaturedGame } from "./types";

/** Resting arc of the fanned hand (desktop). Index 0..3, left to right. */
const ARC = [
  { rotation: -7, y: 28 },
  { rotation: -2.5, y: 0 },
  { rotation: 2.5, y: 0 },
  { rotation: 7, y: 28 },
];

/**
 * Featured games (docs/03 home §4): the K of each suit as large playing cards. On desktop
 * they start stacked in the centre like a closed hand and fan out into an arc as the
 * section scrolls through (scrubbed). Phones get a 2×2 grid that rises in; reduced motion
 * and no-JS show the open hand at rest.
 */
export function FeaturedGames({ games }: { games: FeaturedGame[] }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const cards = gsap.utils.toArray<HTMLElement>("[data-fan]", el);
      const mm = gsap.matchMedia();
      mm.add(
        {
          desk: "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
          phone: "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
        },
        (ctx) => {
          if (ctx.conditions?.desk) {
            const hand = el.querySelector<HTMLElement>("[data-hand]")!;
            const mid = hand.getBoundingClientRect();
            const cx = mid.left + mid.width / 2;
            gsap.fromTo(
              cards,
              {
                x: (_, c: HTMLElement) => {
                  const r = c.getBoundingClientRect();
                  return cx - (r.left + r.width / 2);
                },
                y: 60,
                rotation: (i) => (i - 1.5) * 3,
              },
              {
                x: 0,
                y: (i) => ARC[i]?.y ?? 0,
                rotation: (i) => ARC[i]?.rotation ?? 0,
                ease: "none",
                stagger: 0.04,
                scrollTrigger: {
                  trigger: hand,
                  start: "top 85%",
                  end: "center 55%",
                  scrub: 0.6,
                  invalidateOnRefresh: true,
                },
              },
            );
          } else {
            gsap.from(cards, {
              y: 48,
              autoAlpha: 0,
              duration: 0.8,
              ease: "settle",
              stagger: 0.08,
              scrollTrigger: { trigger: el, start: "top 75%", once: true },
            });
          }
        },
      );
      return () => mm.revert();
    },
    { scope: root },
  );

  // Get the fan ready while the page is idle, long before it scrolls in: decode its
  // engraved plates, then paint one card once, tiny and almost transparent, for a few
  // frames. That first raster compiles the GPU pipelines a printed card needs (images in
  // rounded clips, its type, its pips), which otherwise all land in the single frame where
  // the fan first appears (measured 167-233 ms there on a Radeon 780M; ~100 ms warmed).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let warm: HTMLElement | null = null;
    let timer = 0;
    const run = () => {
      const decodes = [...el.querySelectorAll<HTMLImageElement>("img")].map((img) => {
        img.loading = "eager";
        return img.decode().catch(() => {});
      });
      const body = el.querySelector("[data-card-body]");
      if (!body) return;
      void Promise.all(decodes).then(() => {
        warm = document.createElement("div");
        warm.setAttribute("aria-hidden", "true");
        warm.inert = true;
        warm.style.cssText =
          "position:fixed;left:0;bottom:0;width:40px;height:56px;opacity:0.02;pointer-events:none;z-index:1;container-type:inline-size";
        warm.appendChild(body.cloneNode(true));
        document.body.appendChild(warm);
        timer = window.setTimeout(() => warm?.remove(), 200);
      });
    };
    let cancel: () => void;
    // Safari has no requestIdleCallback (the DOM types say it always exists)
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 5000 });
      cancel = () => window.cancelIdleCallback(id);
    } else {
      const t = setTimeout(run, 2000);
      cancel = () => clearTimeout(t);
    }
    return () => {
      cancel();
      clearTimeout(timer);
      warm?.remove();
    };
  }, []);

  if (games.length === 0) return null;

  return (
    <section
      ref={root}
      aria-labelledby="featured-heading"
      className="relative z-10 overflow-hidden py-section-lg"
    >
      <div className="mx-auto max-w-content px-5 md:px-10">
        <div id="featured-heading">
          <SectionHeader title="Four suits. Four kinds of game.">
            <p>
              Spades test the body, hearts the mind, diamonds your wits and clubs your
              team. The higher the card, the harder the game, so each King is its
              suit&rsquo;s toughest problem and largest prize.
            </p>
          </SectionHeader>
        </div>

        <ul
          data-hand
          className="mt-14 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-20 md:grid-cols-4 md:gap-x-6 lg:gap-x-10"
        >
          {games.map((g, i) => (
            <li
              key={g.slug}
              data-fan
              // own layer on desktop: the fan is scrubbed every scroll frame, so the
              // printed card is composited instead of repainted
              className="md:[transform:rotate(var(--r))_translateY(var(--y))] md:will-change-transform"
              style={
                {
                  "--r": `${ARC[i]?.rotation ?? 0}deg`,
                  "--y": `${ARC[i]?.y ?? 0}px`,
                  zIndex: i === 1 || i === 2 ? 2 : 1,
                } as React.CSSProperties
              }
            >
              <PlayingCard
                href={`/events/${g.slug}`}
                slug={g.slug}
                rank={g.rank}
                suit={g.suit}
                name={g.name}
                prize={g.prize}
                mode={g.mode}
                artSizes="(min-width: 1280px) 200px, (min-width: 768px) 15vw, 32vw"
              />
              <p className="mt-4 text-center text-small text-ash-400">{g.kind}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
