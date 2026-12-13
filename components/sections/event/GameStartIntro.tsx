"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "@/lib/gsap";
import { duration, ease, stagger } from "@/lib/motion";
import { sfx } from "@/lib/sound";
import styles from "./game-start.module.css";

/**
 * Beats of the GAME START entrance, in seconds from the start. Short on purpose (under a
 * second): the card is dealt onto the table, the name rises into place, then the facts
 * and the Register box settle. Built from the motion tokens.
 */
const BEAT = {
  card: 0,
  title: stagger.lines,
  rise: stagger.lines * 2.5,
  panel: stagger.lines * 3.5,
} as const;

/**
 * User input that finishes the entrance. Raw "scroll" is left out on purpose: the router's
 * own scroll-to-top on navigation would skip it every time. Wheel, touch, keys and
 * pointer (scrollbar drag) cover every way a person scrolls.
 */
const SKIP_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * Plays the GAME START entrance once on mount over server-rendered content marked with
 * data-gs="card | title | rise | panel". Any click, key, wheel or
 * touch (every way to scroll) finishes it instantly. Reduced motion (or a late hydration where the
 * CSS failsafe already showed the content): no animation at all.
 */
export function GameStartIntro({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const all = q("[data-gs]");
      const done = () => {
        el.dataset.heroState = "done";
      };
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Content already visible (failsafe ran, or reduced motion): never hide it again.
      if (reduce || all.length === 0 || getComputedStyle(all[0]).opacity !== "0") {
        done();
        return;
      }

      const card = q('[data-gs="card"]');
      const title = q('[data-gs="title"]');
      const rise = q('[data-gs="rise"]');
      const panel = q('[data-gs="panel"]');

      const tl = gsap.timeline({
        defaults: { ease: ease.settle },
        onComplete: () => {
          gsap.set(all, { clearProps: "all" });
          done();
          removeSkip();
        },
      });

      // Arriving through the card morph (components/layout/CardMorph): the flying card
      // is the entrance, so the card only needs to be visible when the morph lands.
      if (document.documentElement.dataset.cardMorph)
        tl.set(card, { autoAlpha: 1 }, BEAT.card);
      else
        tl.fromTo(
          card,
          { autoAlpha: 0, y: 32, rotation: -4, scale: 0.94 },
          { autoAlpha: 1, y: 0, rotation: 0, scale: 1, duration: duration.reveal },
          BEAT.card,
        );
      if (title.length)
        tl.fromTo(
          title,
          { autoAlpha: 1, yPercent: 30, clipPath: "inset(100% -5% -25% -5%)" },
          {
            yPercent: 0,
            clipPath: "inset(-25% -5% -25% -5%)",
            duration: duration.revealFast,
          },
          BEAT.title,
        );
      const settle = (targets: Element[], at: number) => {
        if (targets.length === 0) return;
        tl.fromTo(
          targets,
          { autoAlpha: 0, y: 12 },
          { autoAlpha: 1, y: 0, duration: duration.revealFast, stagger: stagger.items },
          at,
        );
      };
      settle(rise, BEAT.rise);
      settle(panel, BEAT.panel);

      // Inline from-states are applied above, so the CSS pending rule can go.
      el.dataset.heroState = "playing";
      // GAME START sting (silent unless the visitor turned sound on)
      tl.call(() => sfx.play("start"), [], BEAT.title);

      // Skippable: any user input jumps to the end state.
      const skip = () => {
        if (tl.isActive() || tl.progress() < 1) tl.progress(1);
      };
      const opts: AddEventListenerOptions = { passive: true, capture: true };
      SKIP_EVENTS.forEach((type) => window.addEventListener(type, skip, opts));
      function removeSkip() {
        SKIP_EVENTS.forEach((type) => window.removeEventListener(type, skip, opts));
      }
      return () => {
        removeSkip();
        // Unmounted mid-entrance (or StrictMode's dev re-run): context revert restores
        // the inline from-states, so hand hiding back to CSS for the next run.
        if (el.dataset.heroState === "playing") el.dataset.heroState = "pending";
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} data-hero-state="pending" className={`${styles.intro} ${className}`}>
      <noscript>
        <style>{`[data-hero-state] [data-gs]{opacity:1!important;animation:none!important}`}</style>
      </noscript>
      {children}
    </div>
  );
}
