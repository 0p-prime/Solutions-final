"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { gsap } from "@/lib/gsap";
import { useLenis } from "@/lib/smooth-scroll";
import { sfx } from "@/lib/sound";

/**
 * Card opens a world (docs/reference/video-3, docs/04). Clicking any event card
 * (a[data-event-slug], on the home fan, /events or anywhere else) plays one move of about
 * a second, "stillness, then strike":
 *   1. wind-up  (0-140 ms)   a 3D clone of the card lifts and tilts toward the viewer;
 *                            the other cards in view fall away, an ink veil comes down.
 *   2. strike   (140-460 ms) the card flies to the centre and turns over: its edge
 *                            passes, then the lacquered back faces the viewer. The route
 *                            is pushed at 260 ms under the opaque veil (prefetched on
 *                            hover / focus / touch); if the page is not mounted yet the
 *                            card holds still until it is.
 *   3. dive     (240 ms)     the back grows past the viewport as if you pass through it;
 *                            the suit's colour floods in.
 *   4. reveal   (280 ms)     card and veil dissolve outward; GameStartIntro plays the
 *                            detail page's entrance on the `cardmorph:reveal` event.
 * The clone is built at 2x size and scaled down, so it stays crisp when it fills the
 * screen. Transforms and opacity only: no filters, no backdrop-filter.
 * Not used: reduced motion (plain navigation), modified / middle clicks, new-tab links.
 * The listener is on window in the capture phase, so it runs before SlashTransition's.
 */
const MAX_WAIT_MS = 4000;
/** The clone is rendered this many times larger, then scaled down (crisp at full screen). */
const OVERSIZE = 2;
const FLOOD: Record<string, string> = {
  spades: "#9aa3ae",
  hearts: "#e2475a",
  diamonds: "#3ea6f0",
  clubs: "#5fbf8f",
};
const PRELOAD = [
  "/images/cards/stock.webp",
  "/images/cards/back.webp",
  "/images/cards/wear-1.webp",
  "/images/cards/wear-2.webp",
  "/images/cards/wear-3.webp",
];

/** Sum of the 2D rotations of the card's ancestors (the home fan rotates its <li>s). */
function ancestorAngle(el: Element | null): number {
  let angle = 0;
  for (let i = 0; el && el !== document.body && i < 6; i++, el = el.parentElement) {
    const t = getComputedStyle(el).transform;
    if (t && t !== "none") {
      const m = new DOMMatrixReadOnly(t);
      angle += (Math.atan2(m.b, m.a) * 180) / Math.PI;
    }
  }
  return angle;
}

const inView = (r: DOMRect) =>
  r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;

export function CardMorph() {
  const router = useRouter();
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  const busy = useRef(false);

  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const prefetched = new Set<string>();

    // Decode the card textures early: the turn never shows a blank back, and cards that
    // scroll into view mid-scroll do not decode on the spot.
    const idle =
      window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600));
    const idleId = idle(() => {
      for (const src of PRELOAD) {
        const img = new Image();
        img.src = src;
        img.decode().catch(() => {});
      }
    });

    const hrefOf = (a: HTMLAnchorElement) => {
      const url = new URL(a.href, window.location.href);
      return url.pathname + url.search;
    };
    const prefetch = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>(
        "a[data-event-slug]",
      );
      if (!a) return;
      const href = hrefOf(a);
      if (prefetched.has(href)) return;
      prefetched.add(href);
      router.prefetch(href);
    };

    /** Resolves when the event page has mounted (its hero card is in the DOM). */
    const waitFor = (slug: string, path: string) =>
      new Promise<boolean>((resolve) => {
        const t0 = performance.now();
        const poll = () => {
          const hero = document.querySelector(`[data-event-hero="${CSS.escape(slug)}"]`);
          const elapsed = performance.now() - t0;
          if (
            hero &&
            window.location.pathname.replace(/\/$/, "") === path.replace(/\/$/, "")
          )
            resolve(true);
          else if (elapsed > MAX_WAIT_MS) resolve(false);
          else requestAnimationFrame(poll);
        };
        poll();
      });

    const run = async (link: HTMLAnchorElement, slug: string, href: string) => {
      const body = link.querySelector<HTMLElement>("[data-card-body]");
      if (!body) return router.push(href);
      busy.current = true;
      // opened from the keyboard: hand focus to the new page when it shows
      const viaKeyboard =
        document.activeElement === link && link.matches(":focus-visible");
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = link.offsetWidth;
      const h = link.offsetHeight;
      const r = link.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const angle = ancestorAngle(link.parentElement);
      const rx = parseFloat(link.style.getPropertyValue("--rx")) || 0;
      const ry = parseFloat(link.style.getPropertyValue("--ry")) || 0;

      // --- build the overlay: veil, 3D clone (2x size), suit flood
      const veil = document.createElement("div");
      veil.className = "card-morph-backdrop";
      const flood = document.createElement("div");
      flood.className = "card-morph-flood";
      flood.style.background = FLOOD[link.dataset.suit ?? ""] ?? FLOOD.spades;
      // box: positioned size container (cqw units of the card); card: the 3D-transformed
      // element. Kept apart because containment on the transformed element flattens 3D.
      const box = document.createElement("div");
      box.className = "card-morph-box @container";
      const clone = document.createElement("div");
      clone.className = "card-morph-clone";
      Object.assign(box.style, {
        width: `${w * OVERSIZE}px`,
        height: `${h * OVERSIZE}px`,
        left: `${cx - (w * OVERSIZE) / 2}px`,
        top: `${cy - (h * OVERSIZE) / 2}px`,
      });
      const copy = body.cloneNode(true) as HTMLElement;
      copy.dataset["3d"] = "";
      copy.removeAttribute("style");
      copy.querySelectorAll("[data-card-face]").forEach((f) => {
        (f as HTMLElement).style.viewTransitionName = "none";
      });
      clone.appendChild(copy);
      box.appendChild(clone);
      document.body.append(veil, box, flood);

      // the cards still on screen, nearest first, fall away
      const others = Array.from(
        document.querySelectorAll<HTMLElement>("a[data-event-slug]"),
      )
        .filter((a) => a !== link && inView(a.getBoundingClientRect()))
        .map((a) => a.parentElement as HTMLElement)
        .sort((a, b) => {
          const d = (el: HTMLElement) => {
            const q = el.getBoundingClientRect();
            return Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy);
          };
          return d(a) - d(b);
        });

      const s0 = 1 / OVERSIZE;
      gsap.set(clone, {
        transformPerspective: 1100,
        transformOrigin: "50% 50%",
        scale: s0,
        rotation: angle,
        rotationX: rx,
        rotationY: ry,
        force3D: true,
      });
      link.style.visibility = "hidden";
      root.dataset.cardMorph = slug;
      sfx.play("flip");

      // where the card turns over: centred, about 62% of the viewport tall
      const sMid = Math.min((vh * 0.62) / h, (vw * 0.8) / w) * s0;
      // big enough that the printed field of the back covers the whole viewport
      const sCover = Math.max(vw / (w * 0.8), vh / (h * 0.86)) * 1.25 * s0;
      const tx = vw / 2 - cx;
      const ty = vh / 2 - cy;

      const tl = gsap.timeline();
      // 1. wind-up: still, then the card lifts toward the viewer
      tl.to(clone, {
        scale: s0 * 1.08,
        y: -14,
        rotationX: 12,
        rotationY: -16,
        rotation: angle - 4,
        duration: 0.14,
        ease: "power2.out",
      });
      // fully opaque before the route swaps underneath
      tl.to(veil, { opacity: 1, duration: 0.24, ease: "power1.out" }, 0);
      if (others.length)
        tl.to(
          others,
          {
            y: 56,
            rotation: (i) => (i % 2 ? 5 : -5),
            autoAlpha: 0,
            duration: 0.24,
            ease: "power2.in",
            stagger: 0.015,
          },
          0,
        );
      // 2. strike: to the centre, turning over (the edge passes, the back arrives)
      tl.to(
        clone,
        {
          x: tx,
          y: ty,
          scale: sMid,
          rotationX: 6,
          rotationY: 180,
          rotation: 0,
          duration: 0.32,
          ease: "power3.inOut",
        },
        0.14,
      );
      tl.call(() => router.push(href), [], 0.26);

      // The page mounts under the veil. If that takes longer than the flight, the card
      // waits, still, its back to the viewer; the commit's long frame never lands mid-dive.
      const [, ready] = await Promise.all([tl.then(), waitFor(slug, href.split("?")[0])]);
      // land at the top of the event page before it shows
      lenisRef.current?.scrollTo(0, { immediate: true, force: true });
      window.scrollTo(0, 0);
      await new Promise((r) => requestAnimationFrame(() => r(null)));

      // 3. dive: through the back, the suit colour floods in
      await gsap
        .timeline()
        .to(clone, {
          scale: sCover,
          rotationX: 0,
          rotation: 2,
          duration: 0.24,
          ease: "power3.in",
        })
        .to(flood, { opacity: 0.32, duration: 0.16, ease: "power1.in" }, 0.08)
        .then();
      if (ready) {
        root.dataset.cardMorph = "reveal";
        window.dispatchEvent(new CustomEvent("cardmorph:reveal"));
      }
      // 4. reveal: the world opens out of the card
      await gsap
        .timeline()
        // fade the box, not the 3D card (opacity on the card would flatten it)
        .to(clone, { scale: sCover * 1.3, duration: 0.28, ease: "power2.out" }, 0)
        .to(box, { autoAlpha: 0, duration: 0.28, ease: "power2.out" }, 0)
        .to(veil, { opacity: 0, duration: 0.28, ease: "power2.out" }, 0.02)
        .to(flood, { opacity: 0, duration: 0.32, ease: "power1.out" }, 0)
        .then();

      box.remove();
      veil.remove();
      flood.remove();
      // if the old page is still mounted (kept in the router cache), put it back as it was
      link.style.visibility = "";
      gsap.set(others, { clearProps: "transform,opacity,visibility" });
      delete root.dataset.cardMorph;
      if (viaKeyboard && ready)
        document.getElementById("main-content")?.focus({ preventScroll: true });
      busy.current = false;
    };

    const onClick = (e: MouseEvent) => {
      if (reduce.matches || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest<HTMLAnchorElement>(
        "a[data-event-slug]",
      );
      const slug = link?.dataset.eventSlug;
      if (!link || !slug) return;
      if (link.target && link.target !== "_self") return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      if (busy.current) return;
      void run(link, slug, url.pathname + url.search);
    };

    window.addEventListener("click", onClick, { capture: true });
    document.addEventListener("pointerover", prefetch, { passive: true });
    document.addEventListener("focusin", prefetch);
    document.addEventListener("touchstart", prefetch, { passive: true });
    return () => {
      window.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("pointerover", prefetch);
      document.removeEventListener("focusin", prefetch);
      document.removeEventListener("touchstart", prefetch);
      if (window.cancelIdleCallback && typeof idleId === "number")
        window.cancelIdleCallback(idleId);
    };
  }, [router]);

  return null;
}
