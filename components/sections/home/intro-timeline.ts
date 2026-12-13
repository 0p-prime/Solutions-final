import { gsap } from "@/lib/gsap";
import { scrub } from "@/lib/motion";
import { introStore } from "@/lib/intro/store";
import { BEAT_LABELS } from "@/lib/intro/timeline";

export type IntroMode = "scrub3d" | "lite";

/**
 * One master timeline of length 1, scrubbed by the intro scroll range (ScrollTrigger scrub).
 * - 3D tiers: tweens introStore.intro 0 -> 1 (the R3F Driver reads it in useFrame).
 * - Lite tier: also scrubs the 2.5D layers (parallax, card split, katana, SVG slash).
 * - Both: DOM overlay (labels, title, CTAs) follows the storyboard in docs/04.
 */
export function buildIntroTimeline(
  root: HTMLElement,
  trigger: HTMLElement,
  mode: IntroMode,
): () => void {
  const q = gsap.utils.selector(root);
  const beat = root.querySelector<HTMLElement>("[data-i=beat]");
  const rail = root.querySelector<HTMLElement>("[data-i=rail]");
  let lastBeat = -1;

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger,
      start: "top top",
      end: "bottom bottom",
      scrub,
      onUpdate: (self) => {
        const p = self.progress;
        if (rail) rail.style.transform = `scaleY(${p})`;
        let idx = 0;
        for (let i = 0; i < BEAT_LABELS.length; i++) if (p >= BEAT_LABELS[i].at) idx = i;
        if (idx !== lastBeat && beat) {
          lastBeat = idx;
          beat.textContent = BEAT_LABELS[idx].label;
        }
      },
    },
  });

  if (mode === "scrub3d") {
    tl.fromTo(introStore, { intro: 0 }, { intro: 1, duration: 1 }, 0);
  }

  /* ---- DOM overlay ---- */
  tl.fromTo(q("[data-i=label]"), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.04 }, 0.06)
    .fromTo(q("[data-i=cue]"), { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.03 }, 0.015)
    .fromTo(
      q("[data-i=flash]"),
      { autoAlpha: 0 },
      { autoAlpha: 0.55, duration: 0.004, ease: "power1.out" },
      0.689,
    )
    .to(q("[data-i=flash]"), { autoAlpha: 0, duration: 0.03, ease: "power2.out" }, 0.693)
    // starts at 1%, not hidden: a hidden layer is first rasterised when it appears, and its
    // gradient shader build was a ~200 ms stall mid-scroll (Edge, iGPU)
    .fromTo(q("[data-i=scrim]"), { opacity: 0.01 }, { opacity: 1, duration: 0.06 }, 0.76)
    .fromTo(
      q("[data-i=theme]"),
      { autoAlpha: 0, y: 14 },
      { autoAlpha: 1, y: 0, duration: 0.04, ease: "power2.out" },
      0.78,
    )
    .fromTo(
      q("[data-i=t1]"),
      { yPercent: 118 },
      { yPercent: 0, duration: 0.07, ease: "power3.out" },
      0.8,
    )
    .fromTo(
      q("[data-i=t2]"),
      { yPercent: 118 },
      { yPercent: 0, duration: 0.07, ease: "power3.out" },
      0.83,
    )
    .fromTo(
      q("[data-i=tagline]"),
      { autoAlpha: 0, y: 16 },
      { autoAlpha: 1, y: 0, duration: 0.05, ease: "power2.out" },
      0.88,
    )
    .fromTo(
      q("[data-i=ctas]"),
      { autoAlpha: 0, y: 18 },
      { autoAlpha: 1, y: 0, duration: 0.05, ease: "power2.out" },
      0.92,
    )
    .fromTo(
      q("[data-i=hud]"),
      { autoAlpha: 0.9 },
      { autoAlpha: 0.35, duration: 0.05 },
      0.78,
    );

  /* ---- 2.5D layers (Lite) ---- */
  if (mode === "lite") {
    const L = (name: string) => q(`[data-lite=${name}]`);
    const set = (targets: gsap.TweenTarget, vars: gsap.TweenVars) =>
      gsap.set(targets, vars);
    set(L("far"), { transformOrigin: "50% 100%" });
    set(L("mid"), { transformOrigin: "50% 100%" });
    set(L("near"), { transformOrigin: "50% 100%" });
    set(L("katana"), {
      transformOrigin: "100% 50%",
      rotation: -35.8,
      x: "-126vw",
      y: "60vh",
    });
    set(L("airship"), { x: "-70vw" });

    tl.fromTo(L("sky"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1 }, 0)
      .fromTo(
        L("moon"),
        { autoAlpha: 0, y: "14vh" },
        { autoAlpha: 1, y: 0, duration: 0.14, ease: "power2.out" },
        0,
      )
      .to(L("moon"), { scale: 1.12, duration: 0.5 }, 0.1)
      .fromTo(L("stars"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1 }, 0.02)
      .fromTo(
        L("far"),
        { autoAlpha: 0, y: "6%" },
        { autoAlpha: 1, y: 0, duration: 0.1, ease: "power2.out" },
        0.02,
      )
      .fromTo(
        L("mid"),
        { autoAlpha: 0, y: "10%" },
        { autoAlpha: 1, y: 0, duration: 0.1, ease: "power2.out" },
        0.04,
      )
      .fromTo(
        L("near"),
        { autoAlpha: 0, y: "14%" },
        { autoAlpha: 1, y: 0, duration: 0.1, ease: "power2.out" },
        0.06,
      )
      .fromTo(L("neon"), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 0.1)
      // camera glides into the city: nearer layers scale more
      .to(L("far"), { scale: 1.12, duration: 0.55 }, 0.08)
      .to(L("mid"), { scale: 1.3, duration: 0.55 }, 0.08)
      .to(L("near"), { scale: 1.8, y: "6%", duration: 0.55 }, 0.08)
      .to(L("airship"), { x: "112vw", y: "6vh", duration: 0.7 }, 0.08)
      // the card descends in front of the moon
      .fromTo(
        L("card"),
        { autoAlpha: 0, y: "-95vh", rotation: -9 },
        { autoAlpha: 1, y: 0, rotation: 0, duration: 0.12, ease: "power3.out" },
        0.3,
      )
      // samurai silhouette
      .fromTo(
        L("samurai"),
        { autoAlpha: 0, y: 24 },
        { autoAlpha: 1, y: 0, duration: 0.08, ease: "power2.out" },
        0.42,
      )
      // the draw
      .to(
        L("katana"),
        { autoAlpha: 1, x: "-46vw", y: 0, duration: 0.05, ease: "power2.out" },
        0.55,
      )
      .to(
        q("[data-lite=sheath]"),
        { xPercent: 118, autoAlpha: 0, duration: 0.06, ease: "power2.inOut" },
        0.605,
      )
      .fromTo(
        q("[data-lite=gleam]"),
        { x: 0, opacity: 0 },
        { x: 430, opacity: 1, duration: 0.07 },
        0.6,
      )
      .to(q("[data-lite=gleam]"), { opacity: 0, duration: 0.01 }, 0.675)
      // the strike: the katana runs the cut line, ink follows
      .to(L("katana"), { x: "74vw", y: "-87vw", duration: 0.035, ease: "blade" }, 0.68)
      .fromTo(
        q("[data-lite=slash-path]"),
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.035, ease: "blade" },
        0.68,
      )
      .to(
        q("[data-lite=slash-path]"),
        { strokeWidth: 0.9, opacity: 0.8, duration: 0.1 },
        0.72,
      )
      .to(L("katana"), { autoAlpha: 0, duration: 0.005 }, 0.716)
      // the card splits along the cut, red light in the gap
      .to(
        L("card-left"),
        { x: "-17vw", y: "-8vh", rotation: -6, duration: 0.1, ease: "power3.out" },
        0.7,
      )
      .to(
        L("card-right"),
        { x: "17vw", y: "8vh", rotation: 6, duration: 0.1, ease: "power3.out" },
        0.7,
      )
      .fromTo(L("gap"), { opacity: 0 }, { opacity: 1, duration: 0.02 }, 0.7)
      .to(L("gap"), { opacity: 0.55, duration: 0.1 }, 0.74)
      .to([L("card"), L("samurai")], { opacity: 0.5, duration: 0.1 }, 0.8);
  }

  return () => {
    tl.scrollTrigger?.kill();
    tl.kill();
  };
}
