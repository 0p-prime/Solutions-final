"use client";

/**
 * Single place where GSAP plugins and custom eases are registered (doc 06).
 * Import { gsap, ScrollTrigger, ... } from "@/lib/gsap" and never from "gsap" directly in
 * components, so registration is guaranteed and happens exactly once, client-side only.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";
import { Flip } from "gsap/Flip";

let registered = false;

export function registerGsap(): void {
  if (registered || typeof window === "undefined") return;
  registered = true;

  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase, Flip);

  // docs/04: stillness, then strike.
  // blade: very fast out, for slashes and cuts.
  CustomEase.create("blade", "M0,0 C0.05,0.7 0.1,1 1,1");
  // breath: slow in-out (power2.inOut feel), for camera drifts and fog.
  CustomEase.create("breath", "M0,0 C0.455,0.03 0.515,0.955 1,1");
  // settle: expo.out feel, for UI entering.
  CustomEase.create("settle", "M0,0 C0.16,1 0.3,1 1,1");
  // strike: hold, then a decisive snap (docs/reference/video-1), for snaps between states.
  CustomEase.create("strike", "M0,0 C0.7,0 0.2,1 1,1");

  // Dev only: lets Playwright tests slow motion down (gsap.globalTimeline.timeScale).
  if (process.env.NODE_ENV !== "production") {
    (window as unknown as { __gsap?: typeof gsap }).__gsap = gsap;
  }
}

registerGsap();

export { gsap, ScrollTrigger, SplitText, CustomEase, Flip };
