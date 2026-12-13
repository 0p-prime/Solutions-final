"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { gsap } from "@/lib/gsap";
import { duration, ease } from "@/lib/motion";
import { useLenis } from "@/lib/smooth-scroll";
import { sfx } from "@/lib/sound";

/**
 * Card-to-event morph (docs/reference/video-3, the Flip/clone path): clicking an event
 * card on /events lifts a fixed clone of its face over an ink backdrop while the detail
 * route loads, then flies the clone onto the detail page's hero card
 * ([data-event-hero=slug]) in one hard move and hands over. While it lands,
 * <html data-card-morph> tells GameStartIntro to skip its own card entrance.
 * Reduced motion, modified clicks and touch-and-hold all fall back to plain navigation.
 */
const MAX_WAIT_MS = 4000;

export function CardMorph() {
  const router = useRouter();
  const pathname = usePathname();
  const lenis = useLenis();
  const pathRef = useRef(pathname);
  const lenisRef = useRef(lenis);
  const busy = useRef(false);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;

    const waitFor = (slug: string) =>
      new Promise<HTMLElement | null>((resolve) => {
        const t0 = performance.now();
        const poll = () => {
          const el = document.querySelector<HTMLElement>(
            `[data-event-hero="${CSS.escape(slug)}"]`,
          );
          if (el && el.getBoundingClientRect().width > 0) resolve(el);
          else if (performance.now() - t0 > MAX_WAIT_MS) resolve(null);
          else requestAnimationFrame(poll);
        };
        poll();
      });

    const run = async (link: HTMLAnchorElement, slug: string, href: string) => {
      const face = link.querySelector<HTMLElement>("[data-card-face]");
      if (!face) return router.push(href);
      busy.current = true;
      const from = link.getBoundingClientRect();

      const backdrop = document.createElement("div");
      backdrop.className = "card-morph-backdrop";
      const clone = document.createElement("div");
      clone.className = "card-morph-clone @container";
      Object.assign(clone.style, {
        width: `${from.width}px`,
        height: `${from.height}px`,
        transform: `translate3d(${from.left}px, ${from.top}px, 0)`,
      });
      const faceCopy = face.cloneNode(true) as HTMLElement;
      faceCopy.style.viewTransitionName = "none";
      clone.appendChild(faceCopy);
      document.body.append(backdrop, clone);
      link.style.visibility = "hidden";
      root.dataset.cardMorph = slug;
      sfx.play("flip");

      // stillness, then a small lift while the route loads
      gsap.to(backdrop, { opacity: 1, duration: duration.microFast, ease: ease.out });
      gsap.to(clone, {
        scale: 1.04,
        rotation: -2,
        duration: duration.microFast,
        ease: ease.settle,
        transformOrigin: "50% 50%",
      });

      router.push(href);
      const hero = await waitFor(slug);
      lenisRef.current?.scrollTo(0, { immediate: true, force: true });
      window.scrollTo(0, 0);
      await new Promise((r) => requestAnimationFrame(() => r(null)));

      if (hero) {
        const to = hero.getBoundingClientRect();
        const s = to.width / from.width;
        // clone's transform origin is its centre: aim the centre at the hero's centre
        const x = to.left + to.width / 2 - from.width / 2;
        const y = to.top + to.height / 2 - from.height / 2;
        gsap.set(hero, { autoAlpha: 0 });
        await gsap
          .to(clone, {
            x,
            y,
            scale: s,
            rotation: 0,
            duration: duration.routeUncover,
            ease: ease.settle,
          })
          .then();
        gsap.set(hero, { autoAlpha: 1, clearProps: "visibility,opacity" });
      }
      await gsap
        .timeline()
        .to(clone, { autoAlpha: 0, duration: duration.microFast, ease: ease.out })
        .to(backdrop, { opacity: 0, duration: duration.microFast, ease: ease.out }, 0)
        .then();
      clone.remove();
      backdrop.remove();
      link.style.visibility = "";
      delete root.dataset.cardMorph;
      busy.current = false;
    };

    const onClick = (e: MouseEvent) => {
      if (reduce.matches || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (pathRef.current !== "/events") return;
      const link = (e.target as Element | null)?.closest<HTMLAnchorElement>(
        "a[data-event-slug]",
      );
      const slug = link?.dataset.eventSlug;
      if (!link || !slug) return;
      e.preventDefault();
      if (busy.current) return;
      const url = new URL(link.href);
      void run(link, slug, url.pathname + url.search);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [router]);

  return null;
}
