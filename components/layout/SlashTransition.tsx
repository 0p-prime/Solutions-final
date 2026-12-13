"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { duration, ease } from "@/lib/motion";
import { useLenis } from "@/lib/smooth-scroll";

/**
 * Route transition (docs/04): a red blade line draws along the diagonal, two ink halves
 * close over it (≈300 ms), the new route mounts, then the halves split apart along the cut
 * (≈350 ms). Internal link clicks are intercepted in the capture phase (Next's Link skips
 * clicks that are already default-prevented), so the cover plays before navigation.
 *
 * Not used: with reduced motion (instant navigation), for modified/new-tab/external/hash
 * links, for links marked `data-transition="none"`, and for /events → /events/[slug],
 * which uses the card morph instead (docs/reference/video-3).
 */
const MAX_WAIT_MS = 4000;
const EVENT_DETAIL = /^\/events\/[^/]+\/?$/;

function shouldSlash(a: HTMLAnchorElement, e: MouseEvent, from: string): URL | null {
  if (e.defaultPrevented || e.button !== 0) return null;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  if (a.target && a.target !== "_self") return null;
  if (a.hasAttribute("download") || a.dataset.transition === "none") return null;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  if (url.pathname === window.location.pathname) return null; // same page / hash / query
  if (from === "/events" && EVENT_DETAIL.test(url.pathname)) return null;
  return url;
}

export function SlashTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const lenis = useLenis();
  const root = useRef<HTMLDivElement>(null);
  const waiting = useRef<(() => void) | null>(null);
  const busy = useRef(false);
  const lenisRef = useRef(lenis);
  const pathRef = useRef(pathname);

  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  // the new route committed: let the uncover run
  useEffect(() => {
    pathRef.current = pathname;
    waiting.current?.();
    waiting.current = null;
  }, [pathname]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const a = el.querySelector<HTMLElement>("[data-half='a']")!;
    const b = el.querySelector<HTMLElement>("[data-half='b']")!;
    const wrap = el.querySelector<HTMLElement>("[data-blade-wrap]")!;
    const line = el.querySelector<HTMLElement>("[data-blade]")!;

    const run = async (url: URL) => {
      busy.current = true;
      const href = url.pathname + url.search + url.hash;
      router.prefetch(href);
      gsap.set(el, { autoAlpha: 1 });
      gsap.set(a, { xPercent: -100, yPercent: -100 });
      gsap.set(b, { xPercent: 100, yPercent: 100 });
      // the blade runs corner to corner: bottom-left to top-right
      const w = window.innerWidth;
      const h = window.innerHeight;
      gsap.set(wrap, {
        width: Math.hypot(w, h) + 40,
        xPercent: -50,
        yPercent: -50,
        rotation: (-Math.atan2(h, w) * 180) / Math.PI,
      });
      gsap.set(line, { scaleX: 0, opacity: 1 });

      // cover: blade draws, halves strike shut over it
      await gsap
        .timeline()
        .to(line, { scaleX: 1, duration: duration.microFast, ease: ease.blade })
        .to(
          [a, b],
          { xPercent: 0, yPercent: 0, duration: duration.routeCover - 0.06, ease: ease.blade },
          0.06,
        )
        .then();

      const arrived = new Promise<void>((resolve) => {
        waiting.current = resolve;
        setTimeout(resolve, MAX_WAIT_MS);
      });
      router.push(href);
      await arrived;
      if (!url.hash) {
        lenisRef.current?.scrollTo(0, { immediate: true, force: true });
        window.scrollTo(0, 0);
      }
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      ScrollTrigger.refresh();

      // uncover: the halves split apart along the cut
      await gsap
        .timeline()
        .to(line, { opacity: 0, duration: duration.microFast, ease: ease.out })
        .to(
          a,
          { xPercent: -100, yPercent: -100, duration: duration.routeUncover, ease: ease.settle },
          0,
        )
        .to(
          b,
          { xPercent: 100, yPercent: 100, duration: duration.routeUncover, ease: ease.settle },
          0,
        )
        .then();
      gsap.set(el, { autoAlpha: 0 });
      busy.current = false;
    };

    const onClick = (e: MouseEvent) => {
      if (reduce.matches) return;
      const anchor = (e.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      const url = shouldSlash(anchor, e, pathRef.current);
      if (!url) return;
      e.preventDefault();
      if (!busy.current) void run(url);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [router]);

  return (
    <div ref={root} className="slash-transition" aria-hidden="true">
      <div data-half="a" className="slash-half slash-half-a" />
      <div data-half="b" className="slash-half slash-half-b" />
      <div data-blade-wrap className="slash-blade-wrap">
        <div data-blade className="slash-blade" />
      </div>
    </div>
  );
}
