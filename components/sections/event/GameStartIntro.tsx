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
 * Arriving through the card (components/layout/CardMorph): the screen has just been the
 * card's back, so the page comes out of it quickly. The hero card settles out of the
 * zoom, then name, facts and panel follow on a tighter stagger.
 */
const BEAT_MORPH = {
  card: 0,
  title: 0.08,
  rise: 0.18,
  panel: 0.26,
} as const;
/** If the morph never signals the reveal (it always should), play anyway. */
const MORPH_FAILSAFE_MS = 4500;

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

      // Arriving through the card morph: build the entrance now (from-states hide the
      // content under the overlay) and play it when the morph opens onto the page.
      const morph = document.documentElement.dataset.cardMorph;
      const beat = morph ? BEAT_MORPH : BEAT;
      const tl = gsap.timeline({
        paused: Boolean(morph) && morph !== "reveal",
        defaults: { ease: ease.settle },
        onComplete: () => {
          gsap.set(all, { clearProps: "all" });
          done();
          removeSkip();
        },
      });

      // Through the morph the card settles out of the zoom, slightly turned toward us.
      if (morph)
        tl.fromTo(
          card,
          {
            autoAlpha: 0,
            scale: 1.16,
            y: -18,
            rotationY: -14,
            transformPerspective: 900,
          },
          { autoAlpha: 1, scale: 1, y: 0, rotationY: 0, duration: duration.revealFast },
          beat.card,
        );
      else
        tl.fromTo(
          card,
          { autoAlpha: 0, y: 32, rotation: -4, scale: 0.94 },
          { autoAlpha: 1, y: 0, rotation: 0, scale: 1, duration: duration.reveal },
          beat.card,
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
          beat.title,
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
      settle(rise, beat.rise);
      settle(panel, beat.panel);

      // Inline from-states are applied above, so the CSS pending rule can go.
      el.dataset.heroState = "playing";
      // GAME START sting (silent unless the visitor turned sound on)
      tl.call(() => sfx.play("start"), [], beat.title);

      const play = () => {
        if (tl.paused() && tl.progress() === 0) tl.play();
      };
      window.addEventListener("cardmorph:reveal", play);
      const failsafe = tl.paused() ? window.setTimeout(play, MORPH_FAILSAFE_MS) : 0;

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
        window.removeEventListener("cardmorph:reveal", play);
        window.clearTimeout(failsafe);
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
